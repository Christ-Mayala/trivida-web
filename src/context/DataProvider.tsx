'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { inspect, type DraftRow } from '@/lib/intelBatch.mjs';
import { createId } from '@/lib/storage';
import {
  Collections,
  EMPTY_COLLECTIONS,
  loadCollections,
  saveCollections,
  syncService,
} from '@/lib/sync';
import type { Debt, EntityMap, EntityName, SavingsGoal, Transaction } from '@/lib/types';

interface DataContextValue {
  collections: Collections;
  ready: boolean;
  commitBatch: (request: { rows: DraftRow[]; acceptDuplicates: boolean } | { undo: Transaction[] }) => Transaction[];
  add: <K extends EntityName>(entity: K, data: Omit<EntityMap[K], 'id'> & { id?: string }) => EntityMap[K];
  update: <K extends EntityName>(entity: K, id: string, patch: Partial<EntityMap[K]>) => void;
  remove: (entity: EntityName, id: string) => void;
}

const DataContext = createContext<DataContextValue | null>(null);

const isSavingsDeposit = (t: Transaction) => t.type === 'depense' && t.category === 'Épargne' && !t.isBusiness;
const isSavingsWithdrawal = (t: Transaction) => t.type === 'retrait_epargne' && !t.isBusiness;
const isRepayment = (t: Transaction) => t.type === 'loan_repayment_sent' || t.type === 'loan_repayment_received';
const isPrincipalLoan = (t: Transaction) => t.type === 'loan_in' || t.type === 'loan_out';

/** Recalcule le solde d'un objectif à partir de ses transactions liées (règle mobile useTransactions). */
function recalcGoalBalance(goalId: string, transactions: Transaction[]): number {
  return Math.max(
    0,
    transactions
      .filter((t) => t.moduleType === 'savings' && String(t.linkedId) === String(goalId))
      .reduce((sum, t) => {
        if (isSavingsDeposit(t)) return sum + Math.abs(t.amount || 0);
        if (isSavingsWithdrawal(t)) return sum - Math.abs(t.amount || 0);
        return sum;
      }, 0),
  );
}

/**
 * Effets de bord d'une suppression de transaction — reprise de `useTransactions.deleteTransaction` (mobile) :
 * - prêt principal (loan_in / loan_out) lié à une dette → supprime la dette et toutes ses transactions ;
 * - remboursement lié à une dette → rend le montant à la dette et repasse une dette réglée en attente ;
 * - recette d'activité → supprime la recette liée ;
 * - mouvement d'épargne → recalcule le solde de l'objectif.
 */
function applyTransactionDelete(current: Collections, tx: Transaction): { next: Collections; extraOps: { entity: EntityName; op: 'UPDATE' | 'DELETE'; record: { id: string } & Record<string, unknown> }[] } {
  const next: Collections = {
    ...current,
    transaction: current.transaction.filter((t) => String(t.id) !== String(tx.id)),
  } as Collections;
  const extraOps: { entity: EntityName; op: 'UPDATE' | 'DELETE'; record: { id: string } & Record<string, unknown> }[] = [];

  if (tx.moduleType === 'debt' && tx.linkedId) {
    const debtId = String(tx.linkedId);
    if (isPrincipalLoan(tx)) {
      const linked = current.transaction.filter((t) => t.moduleType === 'debt' && String(t.linkedId) === debtId);
      next.transaction = next.transaction.filter((t) => !(t.moduleType === 'debt' && String(t.linkedId) === debtId));
      next.debt = current.debt.filter((d) => String(d.id) !== debtId);
      linked
        .filter((t) => String(t.id) !== String(tx.id))
        .forEach((t) => extraOps.push({ entity: 'transaction', op: 'DELETE', record: { id: String(t.id) } }));
      extraOps.push({ entity: 'debt', op: 'DELETE', record: { id: debtId } });
    } else {
      const debt = current.debt.find((d) => String(d.id) === debtId);
      if (debt) {
        const initialAmount = debt.initialAmount || debt.amount || 0;
        const canRestore = Math.max(0, initialAmount - (debt.amount || 0));
        const toRestore = Math.min(Math.abs(tx.amount || 0), canRestore);
        const updated: Debt = {
          ...debt,
          amount: (debt.amount || 0) + toRestore,
          status: debt.status === 'paid' || (debt.status as string) === 'settled' ? 'pending' : debt.status,
          updatedAt: Date.now(),
        };
        next.debt = current.debt.map((d) => (String(d.id) === debtId ? updated : d));
        extraOps.push({ entity: 'debt', op: 'UPDATE', record: updated as unknown as { id: string } & Record<string, unknown> });
      }
    }
  } else if (tx.moduleType === 'activity_recette' && tx.linkedId) {
    const recetteId = String(tx.linkedId);
    next.activity_recette = current.activity_recette.filter((r) => String(r.id) !== recetteId);
    extraOps.push({ entity: 'activity_recette', op: 'DELETE', record: { id: recetteId } });
  }

  if ((isSavingsDeposit(tx) || isSavingsWithdrawal(tx)) && tx.moduleType === 'savings' && tx.linkedId) {
    const goalId = String(tx.linkedId);
    const goal = next.savings_goal.find((g) => String(g.id) === goalId);
    if (goal) {
      const updated: SavingsGoal = {
        ...goal,
        currentAmount: recalcGoalBalance(goalId, next.transaction),
        updatedAt: Date.now(),
      };
      next.savings_goal = next.savings_goal.map((g) => (String(g.id) === goalId ? updated : g));
      extraOps.push({ entity: 'savings_goal', op: 'UPDATE', record: updated as unknown as { id: string } & Record<string, unknown> });
    }
  }

  return { next, extraOps };
}

/**
 * Effets de bord d'une modification de transaction — reprise de `useTransactions.updateTransaction` (mobile) :
 * - mouvement d'épargne : ré-ancre le solde de l'objectif (delta sur la même cible) ;
 * - dette liée : met à jour le montant/statut de la dette (principal ou remboursement).
 */
function applyTransactionUpdate(
  current: Collections,
  oldTx: Transaction,
  updated: Transaction,
): { next: Collections; extraOps: { entity: EntityName; op: 'UPDATE' | 'DELETE'; record: { id: string } & Record<string, unknown> }[] } {
  let next: Collections = {
    ...current,
    transaction: current.transaction.map((t) => (String(t.id) === String(updated.id) ? updated : t)),
  } as Collections;
  const extraOps: { entity: EntityName; op: 'UPDATE' | 'DELETE'; record: { id: string } & Record<string, unknown> }[] = [];

  // ── Épargne ──
  const oldDep = isSavingsDeposit(oldTx);
  const newDep = isSavingsDeposit(updated);
  const oldW = isSavingsWithdrawal(oldTx);
  const newW = isSavingsWithdrawal(updated);
  if (oldDep || newDep || oldW || newW) {
    const touched = new Set<string>();
    const sameTarget = String(oldTx.linkedId || '') === String(updated.linkedId || '');
    if (sameTarget && oldTx.linkedId) {
      const goalId = String(oldTx.linkedId);
      const goal = current.savings_goal.find((g) => String(g.id) === goalId);
      if (goal) {
        let delta = 0;
        if (oldDep && newDep) delta = Math.abs(updated.amount || 0) - Math.abs(oldTx.amount || 0);
        else if (oldW && newW) delta = -(Math.abs(updated.amount || 0) - Math.abs(oldTx.amount || 0));
        if (delta !== 0) {
          const value = Math.max(0, (goal.currentAmount || 0) + delta);
          next.savings_goal = next.savings_goal.map((g) =>
            String(g.id) === goalId ? { ...g, currentAmount: value, updatedAt: Date.now() } : g,
          );
          touched.add(goalId);
        }
      }
    } else {
      // Changement de cible ou de nature : ré-ancre les objectifs concernés depuis les transactions.
      if (oldTx.linkedId) touched.add(String(oldTx.linkedId));
      if (updated.linkedId) touched.add(String(updated.linkedId));
      next.savings_goal = next.savings_goal.map((g) => {
        if (!touched.has(String(g.id))) return g;
        return { ...g, currentAmount: recalcGoalBalance(String(g.id), next.transaction), updatedAt: Date.now() };
      });
    }
    touched.forEach((goalId) => {
      const goal = next.savings_goal.find((g) => String(g.id) === goalId);
      if (goal) extraOps.push({ entity: 'savings_goal', op: 'UPDATE', record: goal as unknown as { id: string } & Record<string, unknown> });
    });
  }

  // ── Dette liée ──
  if (updated.moduleType === 'debt' && updated.linkedId && oldTx.moduleType === 'debt' && oldTx.linkedId) {
    const debtId = String(updated.linkedId);
    const debt = current.debt.find((d) => String(d.id) === debtId);
    if (debt) {
      if (isPrincipalLoan(updated)) {
        const repaid = next.transaction
          .filter((t) => t.moduleType === 'debt' && String(t.linkedId) === debtId && isRepayment(t))
          .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
        const principal = Math.abs(updated.amount || 0);
        const updatedDebt: Debt = {
          ...debt,
          amount: Math.max(0, principal - repaid),
          initialAmount: principal,
          type: updated.type === 'loan_in' ? 'i_owe' : 'owe_me',
          status: principal - repaid <= 0 && repaid > 0 ? 'paid' : 'pending',
          updatedAt: Date.now(),
        };
        next.debt = current.debt.map((d) => (String(d.id) === debtId ? updatedDebt : d));
        extraOps.push({ entity: 'debt', op: 'UPDATE', record: updatedDebt as unknown as { id: string } & Record<string, unknown> });
        // Direction changée : on re-signale les remboursements comme le mobile (AddDebtScreen).
        if (oldTx.type !== updated.type) {
          next.transaction = next.transaction.map((t) => {
            if (t.moduleType !== 'debt' || String(t.linkedId) !== debtId) return t;
            if (t.type === 'loan_repayment_sent') return { ...t, type: 'loan_repayment_received' as const, updatedAt: Date.now() };
            if (t.type === 'loan_repayment_received') return { ...t, type: 'loan_repayment_sent' as const, updatedAt: Date.now() };
            return t;
          });
          next.transaction
            .filter((t) => t.moduleType === 'debt' && String(t.linkedId) === debtId && isRepayment(t))
            .forEach((t) => extraOps.push({ entity: 'transaction', op: 'UPDATE', record: t as unknown as { id: string } & Record<string, unknown> }));
        }
      } else if (isRepayment(updated)) {
        const repaid = next.transaction
          .filter((t) => t.moduleType === 'debt' && String(t.linkedId) === debtId && isRepayment(t))
          .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
        const initial = debt.initialAmount || debt.amount || 0;
        const remaining = Math.max(0, initial - repaid);
        const updatedDebt: Debt = {
          ...debt,
          amount: remaining,
          status: remaining <= 0 ? 'paid' : 'pending',
          updatedAt: Date.now(),
        };
        next.debt = current.debt.map((d) => (String(d.id) === debtId ? updatedDebt : d));
        extraOps.push({ entity: 'debt', op: 'UPDATE', record: updatedDebt as unknown as { id: string } & Record<string, unknown> });
      }
    }
  }

  return { next, extraOps };
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [collections, setCollections] = useState<Collections>(() => {
    try {
      return loadCollections();
    } catch {
      return EMPTY_COLLECTIONS;
    }
  });
  const [ready, setReady] = useState(true);

  useEffect(() => {
    syncService.setOnRemoteChanges((next) => setCollections(next));
  }, []);

  const persist = useCallback((next: Collections) => {
    saveCollections(next);
    setCollections(next);
  }, []);

  const add = useCallback<DataContextValue['add']>(
    (entity, data) => {
      const now = Date.now();
      const record = { ...data, ...(entity === 'intel_note' ? { clientUpdatedAt: now } : {}), id: data.id || createId(), createdAt: (data as { createdAt?: number }).createdAt ?? now } as EntityMap[typeof entity];
      const current = loadCollections();
      const next = { ...current, [entity]: [record, ...current[entity]] } as Collections;
      persist(next);
      syncService.enqueue(entity, 'INSERT', record as unknown as { id: string } & Record<string, unknown>);
      return record;
    },
    [persist],
  );

  const update = useCallback<DataContextValue['update']>(
    (entity, id, patch) => {
      const current = loadCollections();
      const list = (current[entity] as unknown as Record<string, unknown>[]).map((item) =>
        String(item.id) === String(id) ? { ...item, ...patch, ...(entity === 'intel_note' ? { clientUpdatedAt: Date.now() } : {}), updatedAt: Date.now() } : item,
      );
      let next = { ...current, [entity]: list } as Collections;
      const updated = list.find((item) => String(item.id) === String(id));
      if (!updated) return;

      if (entity === 'transaction') {
        const oldTx = current.transaction.find((t) => String(t.id) === String(id));
        if (oldTx) {
          const result = applyTransactionUpdate(current, oldTx, updated as unknown as Transaction);
          next = result.next;
          persist(next);
          syncService.enqueue(entity, 'UPDATE', updated as { id: string } & Record<string, unknown>);
          result.extraOps.forEach((op) => syncService.enqueue(op.entity, op.op, op.record));
          return;
        }
      }

      persist(next);
      syncService.enqueue(entity, 'UPDATE', updated as { id: string } & Record<string, unknown>);
    },
    [persist],
  );

  const remove = useCallback<DataContextValue['remove']>(
    (entity, id) => {
      const current = loadCollections();
      if (entity === 'transaction') {
        const tx = current.transaction.find((t) => String(t.id) === String(id));
        if (tx) {
          const result = applyTransactionDelete(current, tx);
          persist(result.next);
          syncService.enqueue('transaction', 'DELETE', { id: String(id) });
          result.extraOps.forEach((op) => syncService.enqueue(op.entity, op.op, op.record));
          return;
        }
      }
      const list = (current[entity] as unknown as Record<string, unknown>[]).filter(
        (item) => String(item.id) !== String(id),
      );
      const next = { ...current, [entity]: list } as Collections;
      persist(next);
      syncService.enqueue(entity, 'DELETE', { id: String(id) });
    },
    [persist],
  );

  const commitBatch = useCallback<DataContextValue['commitBatch']>((request) => {
    const current = loadCollections();
    const debts: Debt[] = [];
    const goals = new Map<string,SavingsGoal>();
    function adjustGoal(t:Omit<Transaction,'id'>,direction:number) {
      if(t.moduleType!=='savings') return;
      const id=String(t.linkedId);
      const goal=goals.get(id) || current.savings_goal.find(g=>String(g.id)===id);
      if(!goal || goal.status==='archived' || t.description!=='Objectif · '+goal.name ||
         Number(goal.currentAmount)+direction*t.amount<0) throw Error('Vérifie le versement et son objectif.');
      goals.set(id,{...goal,currentAmount:Number(goal.currentAmount)+direction*t.amount,updatedAt:Date.now()});
    }
    const updatedGoals=()=>current.savings_goal.map(g=>goals.get(String(g.id)) || g);
    if ('undo' in request) {
      const fields = (t: Transaction) => JSON.stringify([t.type,t.category,Number(t.amount),Number(t.date),t.description,t.linkedId,t.moduleType,Number(t.isBusiness || 0)]);
      const ids = new Set(request.undo.map(t => t.id));
      for (const row of request.undo) {
        adjustGoal(row,-1);
        const found = current.transaction.find(t => t.id === row.id);
        if (!found || fields(found) !== fields(row)) throw Error('Une opération a changé. Annulation groupée interrompue.');
        if (row.moduleType === 'debt') {
          const debt = current.debt.find(d => d.id === row.linkedId);
          const related = current.transaction.some(t => t.moduleType === 'debt' && t.linkedId === row.linkedId && t.id !== row.id);
          if (!debt || related || debt.status !== 'pending' || debt.amount !== row.amount || debt.initialAmount !== row.amount ||
              debt.contactName !== row.description || debt.type !== (row.type === 'loan_in' ? 'i_owe' : 'owe_me') ||
              debt.dueDate || debt.notes || debt.contactPhone) throw Error('Une dette a changé. Annulation interrompue.');
          debts.push(debt);
        }
      }
      const next = {...current,savings_goal:updatedGoals(), debt:current.debt.filter(d => !debts.some(saved => saved.id === d.id)), transaction:current.transaction.filter(t => !ids.has(t.id))};
      syncService.commitTransactions(next,request.undo,'DELETE',debts,[...goals.values()]);
      setCollections(next);
      return request.undo;
    }
    const check = inspect(request.rows,current.transaction);
    if (!check.valid || (check.warnings.length && !request.acceptDuplicates)) throw Error('Vérifie les lignes et les doublons avant de confirmer.');
    const records: Transaction[] = check.transactions.map(t => {
      adjustGoal(t,1);
      const tx = {...t,id:createId(),createdAt:Date.now()};
      if (t.moduleType !== 'debt') return tx;
      const debt: Debt = {id:createId(),contactName:t.description || '',amount:t.amount,initialAmount:t.amount,
        status:'pending',type:t.type === 'loan_in' ? 'i_owe' : 'owe_me',createdAt:t.date};
      debts.push(debt);
      return {...tx,linkedId:debt.id};
    });
    const next = {...current,savings_goal:updatedGoals(),debt:[...debts,...current.debt],transaction:[...records,...current.transaction]};
    syncService.commitTransactions(next,records,'INSERT',debts,[...goals.values()]);
    setCollections(next);
    return records;
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({ collections, ready, add, update, remove, commitBatch }),
    [collections, ready, add, update, remove, commitBatch],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData doit être utilisé dans DataProvider');
  return ctx;
}
