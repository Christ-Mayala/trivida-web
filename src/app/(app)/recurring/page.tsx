'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CalendarClock, Pause, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Badge, Card, EmptyState, ErrorBox, Field, Modal, PageHeader } from '@/components/ui';
import Link from 'next/link';
import { formatAmount, formatDate } from '@/lib/format';
import { RECURRING_FREQUENCIES, EXPENSE_CATEGORIES, REVENUE_CATEGORIES } from '@/lib/constants';
import { advanceDate, FLOW_CATEGORY_FALLBACK, isIncomeType, normalizeFrequency } from '@/lib/recurring';
import type { RecurringFlow } from '@/lib/types';

const monthlyEquivalent = (flow: RecurringFlow) => {
  const frequency = normalizeFrequency(flow.frequency);
  if (frequency === 'daily') return flow.amount * 30;
  if (frequency === 'weekly') return flow.amount * 4.33;
  if (frequency === 'yearly') return flow.amount / 12;
  return flow.amount;
};

export default function RecurringPage() {
  const { collections, add, update, remove } = useData();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<'revenu' | 'depense'>('depense');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('mensuel');
  const [nextDate, setNextDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');

  const flows = useMemo(
    () => [...collections.recurring_flow].sort((a, b) => a.nextDate - b.nextDate),
    [collections.recurring_flow],
  );
  const activeFlows = flows.filter((flow) => flow.isActive);
  const monthlyIncome = activeFlows.filter((flow) => isIncomeType(flow.type)).reduce((s, flow) => s + monthlyEquivalent(flow), 0);
  const monthlyExpense = activeFlows.filter((flow) => !isIncomeType(flow.type)).reduce((s, flow) => s + monthlyEquivalent(flow), 0);
  const categories = type === 'revenu' ? REVENUE_CATEGORIES : EXPENSE_CATEGORIES.filter((c) => c !== 'Épargne');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(',', '.'));
    if (!label.trim() || !value || value <= 0) return setError('Libellé et montant obligatoires');
    const d = new Date(`${nextDate}T00:00:00`);
    add('recurring_flow', {
      label: label.trim(),
      type,
      amount: value,
      frequency: normalizeFrequency(frequency),
      category: category || FLOW_CATEGORY_FALLBACK(type === 'revenu'),
      nextDate: Number.isFinite(d.getTime()) ? d.getTime() : Date.now(),
      isActive: 1,
    });
    setLabel(''); setAmount(''); setCategory(''); setError(''); setOpen(false);
  };

  const markDone = (flow: RecurringFlow) => {
    const income = isIncomeType(flow.type);
    add('transaction', {
      type: income ? 'revenu' : 'depense',
      category: flow.category || FLOW_CATEGORY_FALLBACK(income),
      amount: flow.amount,
      date: flow.nextDate,
      description: flow.label,
      moduleType: 'recurring',
      linkedId: flow.id,
    });
    update('recurring_flow', flow.id, { nextDate: advanceDate(flow.nextDate, flow.frequency) });
  };

  return (
    <div className="rc-page">
      <PageHeader
        title="Flux récurrents"
        subtitle="Revenus et charges prévisibles"
        action={
          <div className="rc-head-actions">
            <Link href="/forecast" className="btn btn-outline btn-sm"><CalendarClock size={15} /> Prévision</Link>
            <button className="btn btn-sm" onClick={() => setOpen(true)}><Plus size={15} /> Nouveau flux</button>
          </div>
        }
      />

      <div className="rc-kpis">
        <div className="rc-kpi is-revenue">
          <span className="rc-kpi-icon" aria-hidden="true"><ArrowUpRight size={18} /></span>
          <div className="rc-kpi-body">
            <span className="rc-kpi-label">Revenus / mois</span>
            <span className="rc-kpi-value">{formatAmount(monthlyIncome, false)}</span>
          </div>
        </div>
        <div className="rc-kpi is-expense">
          <span className="rc-kpi-icon" aria-hidden="true"><ArrowDownLeft size={18} /></span>
          <div className="rc-kpi-body">
            <span className="rc-kpi-label">Charges / mois</span>
            <span className="rc-kpi-value">{formatAmount(monthlyExpense, false)}</span>
          </div>
        </div>
        <div className="rc-kpi">
          <span className="rc-kpi-icon" aria-hidden="true"><Repeat size={18} /></span>
          <div className="rc-kpi-body">
            <span className="rc-kpi-label">Flux actifs</span>
            <span className="rc-kpi-value">{activeFlows.length}<small> / {flows.length}</small></span>
          </div>
        </div>
      </div>

      <Card className="rc-list-card">
        <div className="rc-list-head">
          <div className="rc-list-title">
            <span className="rc-list-icon" aria-hidden="true"><Repeat size={17} /></span>
            <div>
              <strong>Prochaines échéances</strong>
              <span className="rc-list-sub">Enregistre un flux pour créer la transaction et avancer la date</span>
            </div>
          </div>
          <span className="rc-count">{flows.length} flux</span>
        </div>

        {flows.length === 0 ? (
          <EmptyState
            icon={<Repeat size={32} />}
            title="Aucun flux récurrent"
            subtitle="Enregistrez vos abonnements, loyers et salaires pour anticiper votre trésorerie."
            action={<button className="btn btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Nouveau flux</button>}
          />
        ) : (
          <div className="rc-list">
            {flows.map((flow) => {
              const income = isIncomeType(flow.type);
              return (
                <div key={flow.id} className={`list-item rc-row ${flow.isActive ? '' : 'is-inactive'}`}>
                  <div className={`cat-icon rc-row-icon ${income ? 'is-revenue' : 'is-expense'}`} aria-hidden="true">
                    <Repeat size={18} />
                  </div>
                  <div className="rc-row-main">
                    <div className="rc-row-title">
                      <strong>{flow.label}</strong>
                      <Badge variant={income ? 'success' : 'danger'}>{income ? 'Revenu' : 'Dépense'}</Badge>
                      {!flow.isActive && <Badge>Inactif</Badge>}
                    </div>
                    <div className="rc-row-sub">
                      {RECURRING_FREQUENCIES.find((f) => f.value === normalizeFrequency(flow.frequency))?.label || 'Chaque mois'} · Prochaine le {formatDate(flow.nextDate)}
                    </div>
                  </div>
                  <div className={`mono-amount rc-row-amount ${income ? 'is-revenue' : 'is-expense'}`}>{formatAmount(flow.amount, false)}</div>
                  <div className="rc-row-actions">
                    <button className="btn btn-sm btn-outline rc-mark-btn" onClick={() => markDone(flow)}>Enregistrer</button>
                    <button
                      className="icon-btn rc-icon-btn"
                      aria-label="Activer/désactiver"
                      title={flow.isActive ? 'Désactiver' : 'Activer'}
                      onClick={() => update('recurring_flow', flow.id, { isActive: flow.isActive ? 0 : 1 })}
                    >
                      {flow.isActive ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    <button
                      className="icon-btn rc-icon-btn rc-danger"
                      aria-label="Supprimer"
                      title="Supprimer"
                      onClick={() => { if (window.confirm('Supprimer ce flux ?')) remove('recurring_flow', flow.id); }}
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

      <Modal open={open} onClose={() => setOpen(false)} title="Nouveau flux récurrent">
        <ErrorBox message={error} />
        <form onSubmit={handleCreate}>
          <Field label="C’est quoi ? (ex : Loyer)">
            <input className="input" placeholder="Loyer" value={label} onChange={(e) => setLabel(e.target.value)} />
          </Field>
          <Field label="Type">
            <div className="segment">
              <button type="button" className={`segment-btn ${type === 'depense' ? 'active' : ''}`} onClick={() => { setType('depense'); setCategory(''); }}>Dépense</button>
              <button type="button" className={`segment-btn ${type === 'revenu' ? 'active' : ''}`} onClick={() => { setType('revenu'); setCategory(''); }}>Revenu</button>
            </div>
          </Field>
          <Field label="Combien ? (XAF)">
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Ça revient quand ?">
            <select className="select" value={normalizeFrequency(frequency)} onChange={(e) => setFrequency(e.target.value)}>
              {RECURRING_FREQUENCIES.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Catégorie">
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{FLOW_CATEGORY_FALLBACK(type === 'revenu')}</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Prochaine date (par défaut aujourd’hui)">
            <input className="input" type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block">Créer le flux</button>
        </form>
      </Modal>
    </div>
  );
}
