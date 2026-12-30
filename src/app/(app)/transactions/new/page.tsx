'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowDownRight, ArrowUpRight, Check, Landmark, PiggyBank } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, PageHeader, Field, ErrorBox } from '@/components/ui';
import { EXPENSE_CATEGORIES, REVENUE_CATEGORIES, TRANSACTION_TYPE_LABELS } from '@/lib/constants';
import { calculateSavingsBreakdown, formatAmount, fromDateInput, toDateInput } from '@/lib/format';
import { getCurrencySymbol } from '@/lib/format';
import type { Transaction, TransactionType } from '@/lib/types';

type EditMode = TransactionType | 'pret';

const TYPE_OPTIONS: { value: EditMode; label: string; icon: React.ReactNode }[] = [
  { value: 'depense', label: 'Dépense', icon: <ArrowDownRight size={18} /> },
  { value: 'revenu', label: 'Revenu', icon: <ArrowUpRight size={18} /> },
  { value: 'pret', label: 'Prêt', icon: <Landmark size={18} /> },
  { value: 'retrait_epargne', label: 'Retrait épargne', icon: <PiggyBank size={18} /> },
];

const LOAN_TYPES: { value: TransactionType; label: string }[] = [
  { value: 'loan_out', label: 'Prêt accordé' },
  { value: 'loan_in', label: 'Prêt reçu' },
  { value: 'loan_repayment_sent', label: 'Remboursement envoyé' },
  { value: 'loan_repayment_received', label: 'Remboursement reçu' },
];

const isLoanType = (t: TransactionType) =>
  ['loan_out', 'loan_in', 'loan_repayment_sent', 'loan_repayment_received'].includes(t);

export default function AddTransactionPage() {
  const router = useRouter();
  const { add, update, collections, ready } = useData();
  const [editId, setEditId] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<EditMode>('depense');
  const [loanType, setLoanType] = useState<TransactionType>('loan_out');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(toDateInput(Date.now()));
  const [description, setDescription] = useState('');
  const [activityId, setActivityId] = useState('');
  const [error, setError] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('XAF');

  useEffect(() => {
    setCurrencySymbol(getCurrencySymbol());
    const params = new URLSearchParams(window.location.search);
    setEditId(params.get('edit') || '');
  }, []);

  // Préremplissage en mode modification (comme AddTransactionScreen du mobile avec initialData).
  useEffect(() => {
    if (!ready || hydrated) return;
    if (!editId) { setHydrated(true); return; }
    const tx = collections.transaction.find((t) => String(t.id) === String(editId));
    if (!tx) { setHydrated(true); return; }
    if (isLoanType(tx.type)) {
      setMode('pret');
      setLoanType(tx.type);
    } else {
      setMode(tx.type);
    }
    setAmount(String(tx.amount ?? ''));
    setCategory(tx.category || '');
    setDate(toDateInput(tx.date || Date.now()));
    setDescription(tx.description || '');
    setActivityId(tx.activityId || '');
    setHydrated(true);
  }, [ready, hydrated, editId, collections.transaction]);

  const editingTx: Transaction | undefined = editId
    ? collections.transaction.find((t) => String(t.id) === String(editId))
    : undefined;

  const categories = useMemo(() => {
    if (mode === 'revenu') return REVENUE_CATEGORIES;
    if (mode === 'pret' || mode === 'retrait_epargne') return ['Prêt'];
    return EXPENSE_CATEGORIES;
  }, [mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(',', '.'));
    if (!value || value <= 0) return setError('Veuillez saisir un montant valide');
    const finalType: TransactionType =
      mode === 'pret' ? loanType : mode === 'retrait_epargne' ? 'retrait_epargne' : mode;
    const finalCategory = mode === 'pret'
      ? (loanType.includes('repayment') ? 'Remboursement' : 'Prêt')
      : mode === 'retrait_epargne' ? 'Retrait Épargne' : category || categories[0];
    const freeSavings = !activityId && !editingTx?.linkedId &&
      (finalType === 'retrait_epargne' || (finalType === 'depense' && finalCategory === 'Épargne'));
    const transactionDate = editingTx && date === toDateInput(editingTx.date)
      ? editingTx.date : date === toDateInput(Date.now()) ? Date.now() : fromDateInput(date);
    if (freeSavings && finalType === 'retrait_epargne') {
      const history = collections.transaction.filter(t => t.id !== editingTx?.id && t.date <= transactionDate);
      const { free } = calculateSavingsBreakdown(history, collections.savings_goal);
      if (value > free) return setError('Retrait supérieur à l’épargne libre disponible à cette date.');
    }

    if (editingTx) {
      update('transaction', editingTx.id, {
        type: finalType,
        category: finalCategory,
        amount: value,
        date: transactionDate,
        description: description.trim() || undefined,
        activityId: activityId || undefined,
        isBusiness: activityId ? 1 : undefined,
        ...(freeSavings ? { moduleType: 'personal' } : {}),
        expenseKind: undefined,
      });
      router.push('/transactions');
      return;
    }

    const saved = add('transaction', {
      type: finalType,
      category: finalCategory,
      amount: value,
      date: transactionDate,
      description: description.trim() || undefined,
      activityId: activityId || undefined,
      isBusiness: activityId ? 1 : 0,
      moduleType: freeSavings ? 'personal' : undefined,
    });
    if (!saved) return;
    router.push('/transactions');
  };

  return (
    <div className="tx-form-page">
      <Link href="/transactions" className="tx-back">
        <ArrowLeft size={15} /> Retour aux transactions
      </Link>

      <PageHeader
        title={editingTx ? 'Modifier la transaction' : 'Nouvelle transaction'}
        subtitle={editingTx ? `Type actuel : ${TRANSACTION_TYPE_LABELS[editingTx.type]?.label || editingTx.type}` : 'Enregistrez une dépense, un revenu ou un prêt'}
      />

      <Card className="tx-form-card">
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit} className="tx-form">
          <Field label="Type d’opération">
            <div className="chip-row tx-type-row" role="group" aria-label="Type de transaction">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip tx-type-option ${mode === opt.value ? 'active' : ''}`}
                  data-mode={opt.value}
                  aria-pressed={mode === opt.value}
                  onClick={() => { setMode(opt.value); setCategory(''); }}
                >
                  <span className="tx-type-icon" aria-hidden="true">{opt.icon}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </Field>

          {mode === 'pret' && (
            <Field label="Nature du prêt">
              <select className="select" value={loanType} onChange={(e) => setLoanType(e.target.value as TransactionType)}>
                {LOAN_TYPES.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Montant">
            <div className="tx-amount-box">
              <input
                inputMode="decimal"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-label={`Montant en ${currencySymbol}`}
                autoFocus
              />
              <span className="tx-amount-currency">{currencySymbol}</span>
            </div>
          </Field>

          <div className="tx-form-grid">
            {mode !== 'pret' && mode !== 'retrait_epargne' && (
              <Field label="Catégorie">
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {category && !categories.includes(category) && <option value={category}>{category}</option>}
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Date">
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>

          <Field label="Description (optionnel)">
            <input className="input" placeholder="Ex. Achat au marché" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          {collections.activity.length > 0 && (
            <Field label="Activité commerciale (optionnel)">
              <select className="select" value={activityId} onChange={(e) => setActivityId(e.target.value)}>
                <option value="">Aucune (personnel)</option>
                {collections.activity.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
          )}

          {editingTx && (
            <div className="tx-edit-note">
              Montant actuel : <strong>{formatAmount(editingTx.amount, false)}</strong>
              <span aria-hidden="true">·</span>
              <span>{TRANSACTION_TYPE_LABELS[editingTx.type]?.label || editingTx.type}</span>
            </div>
          )}

          <button type="submit" className="btn btn-block tx-submit">
            <Check size={17} /> {editingTx ? 'Mettre à jour' : 'Enregistrer'}
          </button>
        </form>
      </Card>
    </div>
  );
}
