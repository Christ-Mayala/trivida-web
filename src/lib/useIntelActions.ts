'use client';

import { singleImpact, impact, inspect, summaryOf, type DraftRow } from '@/lib/intelBatch.mjs';
import { calculateSavingsBreakdown } from '@/lib/format';
import { useCallback } from 'react';
import { useData } from '@/context/DataProvider';
import { syncPrivacy } from '@/lib/webPrivacy';
import { getSettings, saveSettings, setCategoryBudget } from '@/lib/settings';
import { storage } from '@/lib/storage';
import type { Debt, Note, SavingsGoal, Transaction } from '@/lib/types';
import {
  INTEL_ACTIONS,
  type IntelAction,
  type IntelCategory,
  type IntelIntent,
} from '@/lib/intelActions';

const LOG_KEY = 'trivida_intel_action_log_v1';
const MAX_LOG = 200;

type UndoPlan =
  | { action: 'delete_savings_goal'; goalId: string }
  | { action: 'restore_goal'; goalId: string; previous: Partial<SavingsGoal> }
  | { action: 'restore_goal_status'; goalId: string; previous: string | undefined }
  | { action: 'reverse_savings_contribution'; freeWithdrawalId?: string; goalId: string; transactionId: string; previousAmount: number }
  | { action: 'reverse_savings_withdrawal'; goalId: string; transactionId: string; amount: number; previousAmount: number }
  | { action: 'restore_category_budget'; category: string | null; previousAmount: number }
  | { action: 'restore_monthly_budget'; previous: number }
  | { action: 'delete_batch'; records: Transaction[] }
  | { action: 'delete_transaction'; transactionId: string }
  | { action: 'restore_transaction'; transactionId: string; previous: Partial<Transaction> }
  | { action: 'delete_debt'; debtId: string; transactionId: string }
  | { action: 'reverse_debt_repayment'; debtId: string; transactionId: string; previousAmount: number; previousStatus: Debt['status'] }
  | { action: 'restore_note'; noteId: string; previous: Partial<Note> }
  | { action: 'delete_note'; noteId: string };

interface LogEntry {
  actionId: string;
  action: IntelAction;
  category: IntelCategory;
  summary: string;
  entityId?: string;
  undo?: UndoPlan;
  createdAt: number;
  status: 'executed' | 'undone';
  undoneAt?: number;
}

interface ExecuteOptions {
  action: IntelAction;
  payload: Record<string, unknown>;
  confirmed: boolean;
  authorizedOnceFor?: string;
  allowDirectSimpleAction: boolean;
  idempotencyKey: string;
}

export type ExecuteResult =
  | { status: 'executed'; summary: string; entityId?: string; idempotent?: boolean; undoAvailable: boolean }
  | { status: 'permission_denied' }
  | { status: 'confirmation_required' }
  | { status: 'idempotent'; summary: string }
  | { status: 'error'; message: string };

const readLog = (): LogEntry[] => storage.getJSON<LogEntry[]>(LOG_KEY, []).filter((entry) => entry && typeof entry.actionId === 'string');
const writeLog = (entries: LogEntry[]) => storage.setJSON(LOG_KEY, entries.slice(-MAX_LOG));

const numberOr = (value: unknown, fallback = 0): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const stringOr = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);

export function useIntelActions() {
  const { collections, add, update, remove, commitBatch } = useData();

  const latestBatch = (thread: string) => {
    const entry = readLog().reverse().find(r => r.action === 'create_transaction_batch' && r.status === 'executed' && r.actionId.startsWith('ai-'+thread+'-'));
    return entry?.undo?.action === 'delete_batch' ? entry.undo.records : [];
  };

  const undoIntent = (thread: string, onlyBatch: boolean): IntelIntent => {
    const last = readLog().filter(item => item.status === 'executed' && item.undo).sort((a,b)=>b.createdAt-a.createdAt)[0];
    if (!last || (onlyBatch && (last.action !== 'create_transaction_batch' || !last.actionId.startsWith('ai-'+thread+'-')))) {
      return {status:'clarification',question:'Aucune saisie correspondante à annuler. Rien n’a changé.'};
    }
    return {status:'action',action:'undo_last_intel_action',category:'sensitive',payload:{expectedActionId:last.actionId,summary:last.summary}};
  };

  const undoLast = useCallback(async (expectedActionId?: unknown): Promise<ExecuteResult> => {
    const entries = readLog().filter((entry) => entry.status === 'executed' && entry.undo);
    const entry = entries.sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!entry?.undo) return { status: 'error', message: 'Aucune action Intel annulable dans cet espace.' };

    if (expectedActionId && entry.actionId !== expectedActionId) return {status:'error',message:'La dernière action a changé. Vérifie son récapitulatif.'};
    const undo = entry.undo;
    try {
      switch (undo.action) {
        case 'delete_savings_goal': {
          const goal = collections.savings_goal.find((item) => String(item.id) === undo.goalId);
          if (!goal) return { status: 'error', message: 'Objectif introuvable : annulation impossible.' };
          if (numberOr(goal.currentAmount) > 0.01) return { status: 'error', message: 'Cet objectif contient déjà de l’argent : corrige-le au lieu de l’annuler.' };
          remove('savings_goal', goal.id);
          break;
        }
        case 'restore_goal':
          update('savings_goal', undo.goalId, undo.previous);
          break;
        case 'restore_goal_status':
          update('savings_goal', undo.goalId, { status: undo.previous || 'active' });
          break;
        case 'reverse_savings_contribution':
          if (undo.freeWithdrawalId) remove('transaction', undo.freeWithdrawalId);
          remove('transaction', undo.transactionId);
          update('savings_goal', undo.goalId, { currentAmount: undo.previousAmount });
          break;
        case 'reverse_savings_withdrawal': {
          add('transaction', {
            type: 'depense',
            category: 'Épargne',
            amount: undo.amount,
            date: Date.now(),
            description: 'Annulation du retrait d’épargne',
            moduleType: 'savings',
            linkedId: undo.goalId,
          });
          update('savings_goal', undo.goalId, { currentAmount: undo.previousAmount });
          break;
        }
        case 'restore_category_budget':
          if (undo.category == null) saveSettings({ monthlyBudget: undo.previousAmount });
          else setCategoryBudget(undo.category, undo.previousAmount);
          break;
        case 'restore_monthly_budget':
          saveSettings({ monthlyBudget: undo.previous });
          break;
        case 'delete_batch':
          commitBatch({undo:undo.records});
          break;
        case 'delete_transaction':
          remove('transaction', undo.transactionId);
          break;
        case 'restore_transaction':
          update('transaction', undo.transactionId, undo.previous);
          break;
        case 'delete_debt':
          remove('transaction', undo.transactionId);
          remove('debt', undo.debtId);
          break;
        case 'reverse_debt_repayment':
          remove('transaction', undo.transactionId);
          update('debt', undo.debtId, { amount: undo.previousAmount, status: undo.previousStatus });
          break;
        case 'restore_note':
          update('intel_note', undo.noteId, undo.previous);
          break;
        case 'delete_note':
          remove('intel_note', undo.noteId);
          break;
      }
      writeLog(readLog().map((item) => (item.actionId === entry.actionId ? { ...item, status: 'undone', undoneAt: Date.now() } : item)));
      return { status: 'executed', summary: `Annulation de : ${entry.summary}`, undoAvailable: false };
    } catch (error) {
      return { status: 'error', message: error instanceof Error ? error.message : 'Annulation impossible.' };
    }
  }, [add, remove, update, collections, commitBatch]);

  const execute = useCallback(
    async ({ action, payload, confirmed, allowDirectSimpleAction, idempotencyKey, authorizedOnceFor }: ExecuteOptions): Promise<ExecuteResult> => {
      const session = storage.get('session_id');
      if (!(await syncPrivacy())) return { status: 'error', message: 'Impossible de vérifier les autorisations.' };
      if (session !== storage.get('session_id')) return {status:'error',message:'Session modifiée. Renvoie ta demande.'};
      const settings = getSettings();
      // La fenêtre ne donne son accord que pour la demande affichée, sans écrire dans les préférences.
      const authorizedOnce = confirmed === true && typeof authorizedOnceFor === 'string'
        && authorizedOnceFor === idempotencyKey;
      const permissions = {
        simple: settings.intelSimpleActionsEnabled === true,
        sensitive: settings.intelSensitiveActionsEnabled === true || authorizedOnce,
      };
      const definition = INTEL_ACTIONS[action];
      if (!definition) return { status: 'error', message: 'Action inconnue.' };

      if (definition.category === 'sensitive' && permissions.sensitive !== true) {
        return { status: 'permission_denied' };
      }
      if (definition.category === 'sensitive') {
        if (!confirmed) return { status: 'confirmation_required' };
      } else if (!confirmed && !allowDirectSimpleAction) {
        return { status: 'confirmation_required' };
      }
      if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8 || idempotencyKey.length > 160) {
        return { status: 'error', message: 'Identifiant d’action invalide.' };
      }

      const entries = readLog();
      const previous = entries.find((entry) => entry.actionId === idempotencyKey && entry.status === 'executed');
      if (previous) return { status: 'idempotent', summary: previous.summary };

      try {
        let summary = '';
        let entityId: string | undefined;
        let undo: UndoPlan | undefined;

        switch (action) {
          case 'create_savings_goal': {
            const goal = add('savings_goal', {
              name: stringOr(payload.name).trim(),
              targetAmount: numberOr(payload.targetAmount),
              currentAmount: 0,
              targetDate: payload.targetDate == null ? undefined : numberOr(payload.targetDate),
              status: 'active',
            });
            entityId = goal.id;
            summary = `Objectif « ${goal.name} » créé.`;
            undo = { action: 'delete_savings_goal', goalId: goal.id };
            break;
          }
          case 'update_savings_goal': {
            const goalId = stringOr(payload.goalId);
            const goal = collections.savings_goal.find((item) => String(item.id) === goalId);
            if (!goal) return { status: 'error', message: 'Objectif introuvable.' };
            const changes = (payload.changes ?? {}) as Partial<SavingsGoal>;
            update('savings_goal', goalId, changes);
            summary = `Objectif « ${goal.name} » modifié.`;
            undo = {
              action: 'restore_goal',
              goalId,
              previous: { name: goal.name, targetAmount: goal.targetAmount, targetDate: goal.targetDate },
            };
            entityId = goalId;
            break;
          }
          case 'set_savings_goal_status': {
            const goalId = stringOr(payload.goalId);
            const goal = collections.savings_goal.find((item) => String(item.id) === goalId);
            if (!goal) return { status: 'error', message: 'Objectif introuvable.' };
            const status = stringOr(payload.status);
            if (!['suspended', 'active', 'completed', 'archived'].includes(status)) {
              return { status: 'error', message: 'Statut d’objectif invalide.' };
            }
            update('savings_goal', goalId, { status });
            summary = `Statut de l’objectif « ${goal.name} » modifié.`;
            undo = { action: 'restore_goal_status', goalId, previous: goal.status };
            entityId = goalId;
            break;
          }
          case 'add_savings_contribution': {
            const goalId = stringOr(payload.goalId);
            const goal = collections.savings_goal.find((item) => String(item.id) === goalId);
            if (!goal) return { status: 'error', message: 'Objectif introuvable.' };
            const previousAmount = numberOr(goal.currentAmount);
            const amount = numberOr(payload.amount);
            if (amount <= 0) return { status: 'error', message: 'Montant invalide.' };
            const tx = add('transaction', {
              type: 'depense',
              category: 'Épargne',
              amount,
              date: Date.now(),
              description: `Contribution épargne · ${goal.name}`,
              moduleType: 'savings',
              linkedId: goalId,
            });
            update('savings_goal', goalId, { currentAmount: previousAmount + amount });
            summary = `Contribution de ${amount.toLocaleString('fr-FR')} XAF ajoutée à « ${goal.name} ».`;
            undo = { action: 'reverse_savings_contribution', goalId, transactionId: tx.id, previousAmount };
            entityId = goalId;
            break;
          }
          case 'withdraw_from_savings_goal': {
            const goalId = stringOr(payload.goalId);
            const goal = collections.savings_goal.find((item) => String(item.id) === goalId);
            if (!goal) return { status: 'error', message: 'Objectif introuvable.' };
            const amount = numberOr(payload.amount);
            if (amount <= 0) return { status: 'error', message: 'Montant invalide.' };
            if (amount > numberOr(goal.currentAmount) + 0.01) return { status: 'error', message: 'Solde d’épargne insuffisant.' };
            const tx = add('transaction', {
              type: 'retrait_epargne',
              category: 'Retrait Épargne',
              amount,
              date: Date.now(),
              description: `Retrait épargne · ${goal.name}`,
              moduleType: 'savings',
              linkedId: goalId,
            });
            update('savings_goal', goalId, { currentAmount: numberOr(goal.currentAmount) - amount });
            summary = `Retrait de ${amount.toLocaleString('fr-FR')} XAF effectué sur « ${goal.name} ».`;
            undo = { action: 'reverse_savings_withdrawal', goalId, transactionId: tx.id, amount, previousAmount: numberOr(goal.currentAmount) + amount };
            entityId = goalId;
            break;
          }
          case 'allocate_free_savings': {
            const goalId = stringOr(payload.goalId);
            const goal = collections.savings_goal.find((item) => String(item.id) === goalId);
            if (!goal) return { status: 'error', message: 'Objectif introuvable.' };
            const previousAmount = numberOr(goal.currentAmount);
            const amount = numberOr(payload.amount);
            if (amount <= 0) return { status: 'error', message: 'Montant invalide.' };
            const { free } = calculateSavingsBreakdown(collections.transaction, collections.savings_goal);
            if (amount > free) return { status: 'error', message: 'Épargne libre insuffisante.' };
            // Le transfert diminue la réserve libre du même montant que le versement au projet.
            const date = Date.now();
            const withdrawal = add('transaction', {
              type: 'retrait_epargne', category: 'Retrait Épargne', amount, date,
              description: 'Affectation vers ' + goal.name, moduleType: 'savings',
            });
            const tx = add('transaction', {
              type: 'depense',
              category: 'Épargne',
              amount,
              date,
              description: `Affectation épargne libre · ${goal.name}`,
              moduleType: 'savings',
              linkedId: goalId,
            });
            update('savings_goal', goalId, { currentAmount: previousAmount + amount });
            summary = `Affectation de ${amount.toLocaleString('fr-FR')} XAF à « ${goal.name} ».`;
            undo = { action: 'reverse_savings_contribution', goalId, transactionId: tx.id, freeWithdrawalId: withdrawal.id, previousAmount };
            entityId = goalId;
            break;
          }
          case 'set_budget': {
            const amount = numberOr(payload.amount);
            if (amount <= 0) return { status: 'error', message: 'Montant de budget invalide.' };
            const category = payload.category == null ? null : stringOr(payload.category).trim() || null;
            if (category == null) {
              const previous = numberOr(getSettings().monthlyBudget);
              saveSettings({ monthlyBudget: amount });
              summary = `Budget mensuel global défini à ${amount.toLocaleString('fr-FR')} XAF.`;
              undo = { action: 'restore_monthly_budget', previous };
            } else {
              const previous = numberOr(loadCategoryBudgetAmount(category));
              setCategoryBudget(category, amount);
              summary = `Budget « ${category} » défini à ${amount.toLocaleString('fr-FR')} XAF.`;
              undo = { action: 'restore_category_budget', category, previousAmount: previous };
            }
            break;
          }
          case 'archive_budget': {
            const category = payload.category == null ? null : stringOr(payload.category).trim() || null;
            if (category == null) {
              const previous = numberOr(getSettings().monthlyBudget);
              saveSettings({ monthlyBudget: 0 });
              summary = 'Budget mensuel global archivé.';
              undo = { action: 'restore_monthly_budget', previous };
            } else {
              const previous = numberOr(loadCategoryBudgetAmount(category));
              setCategoryBudget(category, 0);
              summary = `Budget « ${category} » archivé.`;
              undo = { action: 'restore_category_budget', category, previousAmount: previous };
            }
            break;
          }
          case 'create_transaction_batch': {
            const rows = payload.rows as DraftRow[];
            const check = inspect(rows);
            if (!check.valid) throw Error('Liste incomplète.');
            const forecast=impact(check,collections?.transaction||[],storage.getJSON('category_budgets',[]),String(payload.currency||'XAF'));
            const records = commitBatch({ rows, acceptDuplicates:payload.acceptDuplicates === true });
            undo = {action:'delete_batch',records};
            summary = records.length + (records.length > 1 ? ' opérations enregistrées' : ' opération enregistrée')
              + '\n' + summaryOf(check,String(payload.currency || 'XAF')) + (forecast?'\n'+forecast:'');
            break;
          }
          case 'create_transaction': {
            const category = stringOr(payload.category).trim();
            if (!category) return { status: 'error', message: 'Catégorie invalide.' };
            const tx = add('transaction', {
              type: payload.type === 'revenu' ? 'revenu' : 'depense',
              category,
              amount: numberOr(payload.amount),
              date: numberOr(payload.date, Date.now()),
              description: stringOr(payload.description).slice(0, 200),
            });
            summary = `${tx.type === 'revenu' ? 'Revenu' : 'Dépense'} de ${tx.amount.toLocaleString('fr-FR')} XAF enregistré.`;
            if(collections?.transaction){
              const outlook=singleImpact(tx,collections.transaction,storage.getJSON('category_budgets',[]),storage.get('currency')||'XAF');
              if(outlook) summary+='\n'+outlook;
            }
            undo = { action: 'delete_transaction', transactionId: tx.id };
            entityId = tx.id;
            break;
          }
          case 'update_transaction': {
            const transactionId = stringOr(payload.transactionId);
            const oldTx = collections.transaction.find((item) => String(item.id) === transactionId);
            if (!oldTx) return { status: 'error', message: 'Transaction introuvable.' };
            if (payload.expectedAmount != null && (Number(oldTx.amount) !== payload.expectedAmount || oldTx.description !== payload.label)) {
              throw Error('La transaction a déjà changé. Vérifie-la dans Transactions.');
            }
            const changes = (payload.changes ?? {}) as Partial<Transaction>;
            update('transaction', transactionId, changes);
            summary = 'Transaction modifiée.';
            undo = { action: 'restore_transaction', transactionId, previous: oldTx };
            entityId = transactionId;
            break;
          }
          case 'create_debt': {
            const debt = add('debt', {
              contactName: stringOr(payload.contactName).trim(),
              amount: numberOr(payload.amount),
              initialAmount: numberOr(payload.amount),
              type: payload.type === 'i_owe' ? 'i_owe' : 'owe_me',
              status: 'pending',
              dueDate: payload.dueDate == null ? undefined : numberOr(payload.dueDate),
            });
            const tx = add('transaction', {
              type: debt.type === 'i_owe' ? 'loan_in' : 'loan_out',
              category: 'Dette',
              amount: debt.amount,
              date: Date.now(),
              description: `${debt.type === 'i_owe' ? 'Emprunt reçu' : 'Prêt accordé'} - ${debt.contactName}`,
              moduleType: 'debt',
              linkedId: debt.id,
            });
            summary = `Dette « ${debt.contactName} » de ${debt.amount.toLocaleString('fr-FR')} XAF créée.`;
            undo = { action: 'delete_debt', debtId: debt.id, transactionId: tx.id };
            entityId = debt.id;
            break;
          }
          case 'add_debt_repayment': {
            const debtId = stringOr(payload.debtId);
            const debt = collections.debt.find((item) => String(item.id) === debtId);
            if (!debt) return { status: 'error', message: 'Dette introuvable.' };
            const amount = numberOr(payload.amount);
            if (amount <= 0) return { status: 'error', message: 'Montant invalide.' };
            const repaid = collections.transaction
              .filter((tx) => tx.moduleType === 'debt' && String(tx.linkedId) === debtId && (tx.type === 'loan_repayment_sent' || tx.type === 'loan_repayment_received'))
              .reduce((sum, tx) => sum + numberOr(tx.amount), 0);
            const remaining = Math.max(0, numberOr(debt.initialAmount ?? debt.amount) - repaid - amount);
            update('debt', debtId, { amount: remaining, status: remaining <= 0 ? 'paid' : 'pending' });
            const tx = add('transaction', {
              type: debt.type === 'i_owe' ? 'loan_repayment_sent' : 'loan_repayment_received',
              category: 'Dette',
              amount,
              date: Date.now(),
              description: `Remboursement - ${debt.contactName}`,
              moduleType: 'debt',
              linkedId: debtId,
            });
            summary = `Remboursement de ${amount.toLocaleString('fr-FR')} XAF enregistré pour ${debt.contactName}.`;
            undo = { action: 'reverse_debt_repayment', debtId, transactionId: tx.id, previousAmount: numberOr(debt.amount), previousStatus: debt.status };
            entityId = debtId;
            break;
          }
          case 'create_note': {
            const note = add('intel_note', { kind: 'note', title: stringOr(payload.title).trim(), content: stringOr(payload.content).trim(), status: 'active', clientUpdatedAt: Date.now() });
            summary = `Note « ${note.title} » créée.`;
            undo = { action: 'delete_note', noteId: note.id };
            entityId = note.id;
            break;
          }
          case 'create_reminder': {
            const note = add('intel_note', {
              kind: 'reminder',
              title: stringOr(payload.title).trim(),
              content: stringOr(payload.content).trim(),
              remindAt: numberOr(payload.remindAt),
              status: 'active',
              clientUpdatedAt: Date.now(),
            });
            summary = `Rappel « ${note.title} » créé pour le ${new Date(numberOr(payload.remindAt)).toLocaleDateString('fr-FR')}.`;
            undo = { action: 'delete_note', noteId: note.id };
            entityId = note.id;
            break;
          }
          case 'update_note':
          case 'update_reminder': {
            const noteId = stringOr(payload.noteId);
            const oldNote = collections.intel_note.find((item) => String(item.id) === noteId);
            if (!oldNote) return { status: 'error', message: 'Note ou rappel introuvable.' };
            const changes = (payload.changes ?? {}) as Partial<Note>;
            update('intel_note', noteId, changes);
            summary = `${oldNote.kind === 'reminder' ? 'Rappel' : 'Note'} #${noteId} modifié.`;
            undo = { action: 'restore_note', noteId, previous: oldNote };
            entityId = noteId;
            break;
          }
          case 'archive_note':
          case 'archive_reminder': {
            const noteId = stringOr(payload.noteId);
            const oldNote = collections.intel_note.find((item) => String(item.id) === noteId);
            if (!oldNote) return { status: 'error', message: 'Note ou rappel introuvable.' };
            update('intel_note', noteId, { status: 'archived' });
            summary = `${oldNote.kind === 'reminder' ? 'Rappel' : 'Note'} #${noteId} archivé.`;
            undo = { action: 'restore_note', noteId, previous: { ...oldNote, status: oldNote.status || 'active' } };
            entityId = noteId;
            break;
          }
          case 'undo_last_intel_action':
            return undoLast(payload.expectedActionId);
        }

        const entry: LogEntry = {
          actionId: idempotencyKey,
          action,
          category: definition.category,
          summary,
          entityId,
          undo,
          createdAt: Date.now(),
          status: 'executed',
        };
        writeLog([...entries, entry]);
        return { status: 'executed', summary, entityId, undoAvailable: Boolean(undo) };
      } catch (error) {
        return { status: 'error', message: error instanceof Error ? error.message : 'Action impossible.' };
      }
    },
    [collections, undoLast, commitBatch],
  );

  return { execute, undoLast, latestBatch, undoIntent };
};

function loadCategoryBudgetAmount(category: string): number {
  try {
    const rows = storage.getJSON<{ category: string; amount: number }[]>('category_budgets', []);
    return rows.find((row) => row.category === category)?.amount ?? 0;
  } catch {
    return 0;
  }
}

export type { IntelIntent };
