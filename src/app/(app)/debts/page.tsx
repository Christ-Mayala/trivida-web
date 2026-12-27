'use client';

import React, { useMemo, useState } from 'react';
import { Check, HandCoins, Plus, Trash2 } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Badge, Card, EmptyState, ErrorBox, Field, Modal, PageHeader } from '@/components/ui';
import { formatAmount, formatDate, fromDateInput } from '@/lib/format';
import type { Debt, DebtType } from '@/lib/types';

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;

export default function DebtsPage() {
  const { collections, add, update, remove } = useData();
  const debts = collections.debt;
  const [filter, setFilter] = useState<'all' | DebtType>('all');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<DebtType>('owe_me');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const isDebtPaid = (d: Debt) => d.status === 'paid' || (d.status as string) === 'settled';
  const pending = debts.filter((d) => !isDebtPaid(d));
  const stats = useMemo(
    () => ({
      oweMe: pending.filter((d) => d.type === 'owe_me').reduce((s, d) => s + d.amount, 0),
      iOwe: pending.filter((d) => d.type === 'i_owe').reduce((s, d) => s + d.amount, 0),
      oweMeCount: pending.filter((d) => d.type === 'owe_me').length,
      iOweCount: pending.filter((d) => d.type === 'i_owe').length,
    }),
    [pending],
  );

  const visible = debts
    .filter((d) => filter === 'all' || d.type === filter)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const repaidFor = (debtId: string) =>
    collections.transaction
      .filter((t) => t.moduleType === 'debt' && t.linkedId === debtId && (t.type === 'loan_repayment_sent' || t.type === 'loan_repayment_received'))
      .reduce((s, t) => s + t.amount, 0);

  const openCreate = () => {
    setEditingId(null);
    setType('owe_me');
    setContactName('');
    setContactPhone('');
    setAmount('');
    setDueDate('');
    setNotes('');
    setError('');
    setOpen(true);
  };

  const openEdit = (d: Debt) => {
    setEditingId(d.id);
    setType(d.type);
    setContactName(d.contactName);
    setContactPhone(d.contactPhone || '');
    setAmount(String(d.initialAmount ?? d.amount));
    setDueDate(d.dueDate ? new Date(d.dueDate).toISOString().slice(0, 10) : '');
    setNotes(d.notes || '');
    setError('');
    setOpen(true);
  };

  /** Règle mobile (AddDebtScreen) : la dette crée une transaction loan_in / loan_out. */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(',', '.'));
    if (!contactName.trim() || !value || value <= 0) return setError('Veuillez remplir le nom et le montant');
    const transType = type === 'i_owe' ? 'loan_in' : 'loan_out';
    const label = type === 'i_owe' ? 'Emprunt reçu' : 'Prêt accordé';
    const dueDateMs = dueDate ? fromDateInput(dueDate) : undefined;

    if (editingId) {
      const existing = debts.find((d) => d.id === editingId);
      const repaid = repaidFor(editingId);
      const remaining = Math.max(0, value - repaid);
      update('debt', editingId, {
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim() || undefined,
        amount: remaining,
        initialAmount: value,
        type,
        notes: notes.trim() || undefined,
        dueDate: dueDateMs,
      });
      const principal = collections.transaction.find(
        (t) => t.moduleType === 'debt' && t.linkedId === editingId && (t.type === 'loan_in' || t.type === 'loan_out'),
      );
      if (principal) {
        update('transaction', principal.id, { amount: value, type: transType, description: `${label} - ${contactName.trim()}` });
      }
      if (existing && existing.type !== type) {
        collections.transaction
          .filter((t) => t.moduleType === 'debt' && t.linkedId === editingId && (t.type === 'loan_repayment_sent' || t.type === 'loan_repayment_received'))
          .forEach((t) =>
            update('transaction', t.id, {
              type: t.type === 'loan_repayment_sent' ? 'loan_repayment_received' : 'loan_repayment_sent',
            }),
          );
      }
    } else {
      const debt = add('debt', {
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim() || undefined,
        amount: value,
        initialAmount: value,
        type,
        status: 'pending',
        dueDate: dueDateMs,
        notes: notes.trim() || undefined,
      });
      add('transaction', {
        type: transType,
        category: 'Dette',
        amount: value,
        date: Date.now(),
        description: `${label} - ${contactName.trim()}`,
        moduleType: 'debt',
        linkedId: debt.id,
      });
    }
    setError('');
    setOpen(false);
  };

  const settle = (debtId: string) => {
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) return;
    update('debt', debt.id, { status: 'paid', amount: 0 });
    add('transaction', {
      type: debt.type === 'owe_me' ? 'loan_repayment_received' : 'loan_repayment_sent',
      category: 'Dette',
      amount: debt.amount,
      date: Date.now(),
      description: `Remboursement - ${debt.contactName}`,
      moduleType: 'debt',
      linkedId: debt.id,
    });
  };

  return (
    <div className="dt-page">
      <PageHeader
        title="Dettes"
        subtitle="Ce que l'on vous doit et ce que vous devez"
        action={
          <button className="btn" data-tour="debt_add_btn" onClick={openCreate}>
            <Plus size={16} /> Ajouter une dette
          </button>
        }
      />

      <div className="dt-kpis">
        <Card className="dt-kpi dt-kpi--owe">
          <span className="dt-kpi-icon" aria-hidden="true">
            <HandCoins size={18} />
          </span>
          <div className="dt-kpi-body">
            <span className="dt-kpi-label">On me doit</span>
            <strong className="dt-kpi-value">{formatAmount(stats.oweMe, false)}</strong>
            <span className="dt-kpi-hint">
              {stats.oweMeCount ? plural(stats.oweMeCount, 'prêt en cours', 'prêts en cours') : 'Personne ne vous doit rien'}
            </span>
          </div>
        </Card>
        <Card className="dt-kpi dt-kpi--owed">
          <span className="dt-kpi-icon" aria-hidden="true">
            <HandCoins size={18} />
          </span>
          <div className="dt-kpi-body">
            <span className="dt-kpi-label">Je dois</span>
            <strong className="dt-kpi-value">{formatAmount(stats.iOwe, false)}</strong>
            <span className="dt-kpi-hint">
              {stats.iOweCount ? plural(stats.iOweCount, 'dette en cours') : 'Aucune dette en cours'}
            </span>
          </div>
        </Card>
      </div>

      <Card className="dt-list-card">
        <div className="dt-list-head">
          <div className="dt-list-title">
            <span className="dt-list-icon">
              <HandCoins size={17} />
            </span>
            <div>
              <strong>Suivi des dettes</strong>
              <span className="dt-list-sub">Prêts accordés et emprunts reçus</span>
            </div>
          </div>
          <span className="dt-count">{plural(visible.length, 'dette')}</span>
        </div>

        <div className="chip-row dt-filter" data-tour="debt_filter_tabs">
          {[
            { value: 'all', label: 'Toutes' },
            { value: 'owe_me', label: 'On me doit' },
            { value: 'i_owe', label: 'Je dois' },
          ].map((f) => (
            <button
              key={f.value}
              type="button"
              className={`chip ${filter === f.value ? 'active' : ''}`}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value as 'all' | DebtType)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={<HandCoins size={32} />}
            title="Aucune dette enregistrée"
            subtitle="Suivez les prêts accordés et les emprunts reçus."
            action={<button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Ajouter une dette</button>}
          />
        ) : (
          <div className="dt-list">
            {visible.map((d) => {
              const paid = isDebtPaid(d);
              const repaid = repaidFor(d.id);
              const isOweMe = d.type === 'owe_me';
              return (
                <div key={d.id} className={`list-item dt-row ${paid ? 'is-paid' : ''}`}>
                  <span className={`dt-row-icon ${isOweMe ? 'is-income' : 'is-expense'}`} aria-hidden="true">
                    <HandCoins size={18} />
                  </span>
                  <div className="dt-row-main">
                    <div className="dt-row-title">
                      <strong>{d.contactName}</strong>
                      <Badge variant={isOweMe ? 'success' : 'danger'}>{isOweMe ? 'On me doit' : 'Je dois'}</Badge>
                      {paid && <Badge>Réglée</Badge>}
                    </div>
                    <div className="dt-row-meta">
                      <span>{d.dueDate ? `Échéance ${formatDate(d.dueDate)}` : 'Sans échéance'}</span>
                      {d.notes && <><span className="dt-row-sep" aria-hidden="true">·</span><span className="dt-row-note ellipsis">{d.notes}</span></>}
                      {!paid && repaid > 0 && <><span className="dt-row-sep" aria-hidden="true">·</span><span>Remboursé {formatAmount(repaid, false)}</span></>}
                    </div>
                  </div>
                  <span className={`mono-amount dt-row-amount ${paid ? 'is-paid' : isOweMe ? 'is-income' : 'is-expense'}`}>
                    {formatAmount(paid ? d.initialAmount || 0 : d.amount, false)}
                  </span>
                  <div className="dt-row-actions">
                    {!paid && (
                      <button
                        className="icon-btn dt-action dt-action-settle"
                        aria-label="Marquer comme réglée"
                        title="Marquer comme réglée"
                        onClick={() => settle(d.id)}
                      >
                        <Check size={17} />
                      </button>
                    )}
                    <button className="btn btn-sm btn-outline dt-edit" onClick={() => openEdit(d)}>Modifier</button>
                    <button
                      className="icon-btn dt-action dt-action-danger"
                      aria-label="Supprimer"
                      title="Supprimer"
                      onClick={() => { if (window.confirm('Supprimer cette dette ?')) remove('debt', d.id); }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'Modifier la dette' : 'Ajouter une dette'}>
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit}>
          <Field label="Type">
            <div className="chip-row">
              <button type="button" className={`chip ${type === 'owe_me' ? 'active' : ''}`} onClick={() => setType('owe_me')}>ON ME DOIT</button>
              <button type="button" className={`chip ${type === 'i_owe' ? 'active' : ''}`} onClick={() => setType('i_owe')}>JE DOIS</button>
            </div>
          </Field>
          <Field label="Nom du contact">
            <input className="input" data-tour="debt_contact_input" placeholder="Ex. Jean" value={contactName} onChange={(e) => setContactName(e.target.value)} />
          </Field>
          <Field label="Téléphone (optionnel)">
            <input className="input" type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          </Field>
          <Field label="Montant (XAF)">
            <input className="input" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Échéance (optionnel)">
            <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Notes (optionnel)">
            <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block dt-submit">{editingId ? 'Enregistrer' : 'Enregistrer'}</button>
        </form>
      </Modal>
    </div>
  );
}
