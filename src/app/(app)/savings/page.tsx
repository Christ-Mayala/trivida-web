'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, PiggyBank, Pencil, Plus, Target, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, EmptyState, ErrorBox, Field, Modal, PageHeader } from '@/components/ui';
import { calculateSavingsBreakdown, formatAmount, formatDate, fromDateInput, toDateInput } from '@/lib/format';
import type { SavingsGoal } from '@/lib/types';

export default function SavingsPage() {
  const { collections, add, update, remove } = useData();
  const goals = useMemo(() => collections.savings_goal.filter(g => g.status !== 'archived'), [collections.savings_goal]);
  const savingsBreakdown = useMemo(
    () => calculateSavingsBreakdown(collections.transaction, goals),
    [collections.transaction, goals],
  );
  const [showForm, setShowForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState(toDateInput(Date.now() + 30 * 86400000));
  const [depositAmount, setDepositAmount] = useState('');
  const [error, setError] = useState('');

  const totals = useMemo(() => {
    const target = goals.reduce((s, g) => s + g.targetAmount, 0);
    const goalSaved = goals.reduce((s, g) => s + (g.currentAmount || 0), 0);
    const saved = savingsBreakdown.total;
    const done = goals.filter((g) => g.targetAmount > 0 && (g.currentAmount || 0) >= g.targetAmount).length;
    return { target, saved, pct: target > 0 ? (goalSaved / target) * 100 : 0, done };
  }, [goals, savingsBreakdown.total]);

  const openCreate = () => {
    setEditingGoal(null);
    setName('');
    setTargetAmount('');
    setCurrentAmount('');
    setTargetDate(toDateInput(Date.now() + 30 * 86400000));
    setError('');
    setShowForm(true);
  };

  const openEdit = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setName(goal.name || '');
    setTargetAmount(String(goal.targetAmount ?? ''));
    setCurrentAmount(String(goal.currentAmount ?? ''));
    setTargetDate(toDateInput(goal.targetDate || Date.now() + 30 * 86400000));
    setError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount.replace(',', '.'));
    if (!name.trim() || !target || target <= 0) return setError('Nom et montant cible obligatoires');
    const current = parseFloat(currentAmount.replace(',', '.') || '0') || 0;
    if (current < 0) return setError('Le montant épargné doit être positif ou nul.');
    if (editingGoal) {
      const oldAmount = Number(editingGoal.currentAmount || 0);
      update('savings_goal', editingGoal.id, {
        name: name.trim(),
        targetAmount: target,
        currentAmount: current,
        targetDate: fromDateInput(targetDate),
      });
      // Même règle que updateSavingsGoal du mobile : un écart de montant épargné crée
      // une transaction d'ajustement liée à l'objectif.
      const diff = current - oldAmount;
      if (diff !== 0) {
        add('transaction', {
          type: diff < 0 ? 'retrait_epargne' : 'depense',
          category: diff < 0 ? 'Retrait Épargne' : 'Épargne',
          amount: Math.abs(diff),
          date: Date.now(),
          description: diff < 0 ? `Ajustement Épargne (retrait): ${name.trim()}` : `Ajustement Épargne: ${name.trim()}`,
          moduleType: 'savings',
          linkedId: editingGoal.id,
        });
      }
    } else {
      const goal = add('savings_goal', {
        name: name.trim(),
        targetAmount: target,
        currentAmount: current,
        targetDate: fromDateInput(targetDate),
        status: 'active',
      });
      if (current > 0) {
        add('transaction', {
          type: 'depense', category: 'Épargne', amount: current, date: Date.now(),
          description: `Initialisation Épargne: ${goal.name}`, moduleType: 'savings', linkedId: goal.id,
        });
      }
    }
    setName('');
    setTargetAmount('');
    setCurrentAmount('');
    setError('');
    setEditingGoal(null);
    setShowForm(false);
  };

  const handleDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositGoal) return;
    const value = parseFloat(depositAmount.replace(',', '.'));
    if (!value) return;
    if (value < -Number(depositGoal.currentAmount || 0)) return setError('Retrait supérieur au solde de cet objectif.');
    update('savings_goal', depositGoal.id, {
      currentAmount: Math.max(0, (depositGoal.currentAmount || 0) + value),
    });
    // Mouvement d'épargne dans les transactions (catégorie « Épargne »).
    add('transaction', {
      type: value < 0 ? 'retrait_epargne' : 'depense',
      category: value < 0 ? 'Retrait Épargne' : 'Épargne',
      amount: Math.abs(value),
      date: Date.now(),
      description: value > 0 ? `Épargne · ${depositGoal.name}` : `Retrait épargne · ${depositGoal.name}`,
      moduleType: 'savings',
      linkedId: depositGoal.id,
    });
    setDepositGoal(null);
    setDepositAmount('');
  };

  const heroPct = Math.max(0, Math.min(100, totals.pct));

  return (
    <div className="sv-page">
      <PageHeader
        title="Épargne"
        subtitle="Vos objectifs d'épargne"
        action={
          <button className="btn" data-tour="savings_fab" onClick={openCreate}>
            <Plus size={16} /> Nouvel objectif
          </button>
        }
      />

      <Card hero className="sv-hero">
        <div className="sv-hero-glow" aria-hidden="true" />
        <div className="sv-hero-main">
          <div className="sv-hero-label">
            <PiggyBank size={15} /> Total épargné
          </div>
          <div className="sv-hero-amount">{formatAmount(totals.saved, false)}</div>
          <div className="sv-hero-meta">
            <span className="sv-hero-chip">
              <Target size={13} /> sur un objectif total de {formatAmount(totals.target, false)}
            </span>
          </div>
          <div
            className="sv-hero-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(heroPct)}
            aria-label="Progression globale de l'épargne"
          >
            <div style={{ width: `${heroPct}%` }} />
          </div>
        </div>
        <div className="sv-hero-stats">
          <div className="sv-hero-stat">
            <span className="sv-hero-stat-icon is-goal">
              <Target size={16} />
            </span>
            <div className="sv-hero-stat-body">
              <span className="sv-hero-stat-label">Objectifs</span>
              <span className="sv-hero-stat-value">{goals.length}</span>
            </div>
          </div>
          <div className="sv-hero-stat">
            <span className="sv-hero-stat-icon is-rate">
              <TrendingUp size={16} />
            </span>
            <div className="sv-hero-stat-body">
              <span className="sv-hero-stat-label">Progression</span>
              <span className="sv-hero-stat-value">{Math.round(totals.pct)} %</span>
            </div>
          </div>
          <div className="sv-hero-stat">
            <span className="sv-hero-stat-icon is-done">
              <CheckCircle2 size={16} />
            </span>
            <div className="sv-hero-stat-body">
              <span className="sv-hero-stat-label">Atteints</span>
              <span className="sv-hero-stat-value">{totals.done}</span>
            </div>
          </div>
        </div>
      </Card>

      <Card className="sv-free-card">
        <div className="sv-free-main">
          <span className="sv-free-icon"><Wallet size={18} /></span>
          <div>
            <strong>Épargne libre</strong>
            <span>Argent mis de côté sans objectif précis</span>
          </div>
        </div>
        <strong className="sv-free-amount">{formatAmount(savingsBreakdown.free, false)}</strong>
      </Card>

      {goals.length === 0 ? (
        <Card className="sv-empty">
          <EmptyState
            icon={<Target size={32} />}
            title="Aucun objectif d'épargne"
            subtitle="Définissez un objectif et suivez votre progression."
            action={<button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouvel objectif</button>}
          />
        </Card>
      ) : (
        <div className="sv-grid">
          {goals.map((g) => {
            const pct = g.targetAmount > 0 ? ((g.currentAmount || 0) / g.targetAmount) * 100 : 0;
            const done = pct >= 100;
            const remaining = Math.max(0, g.targetAmount - (g.currentAmount || 0));
            const barPct = Math.max(0, Math.min(100, pct));
            return (
              <Card key={g.id} className={`sv-goal ${done ? 'is-done' : ''}`}>
                <div className="sv-goal-head">
                  <span className="sv-goal-icon" aria-hidden="true">
                    <PiggyBank size={18} />
                  </span>
                  <div className="sv-goal-title">
                    <strong>{g.name}</strong>
                    <span>{g.targetDate ? `Échéance : ${formatDate(g.targetDate)}` : 'Sans échéance'}</span>
                  </div>
                  <span className={`badge sv-goal-badge ${done ? 'badge-success' : ''}`}>
                    {done ? 'Objectif atteint' : `${Math.round(pct)}%`}
                  </span>
                </div>

                <div className="sv-goal-figures">
                  <span className="sv-goal-amount">{formatAmount(g.currentAmount || 0, false)}</span>
                  <span className="sv-goal-target">/ {formatAmount(g.targetAmount, false)}</span>
                </div>
                <div
                  className="sv-goal-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(barPct)}
                  aria-label={`Progression de ${g.name}`}
                >
                  <div style={{ width: `${barPct}%` }} />
                </div>

                <div className="sv-goal-foot">
                  <span className={`sv-goal-hint ${done ? 'is-done' : ''}`}>
                    {done ? 'Objectif atteint' : `Il reste ${formatAmount(remaining, false)}`}
                  </span>
                  <div className="sv-goal-actions">
                    <button className="btn btn-sm" onClick={() => { setDepositGoal(g); setDepositAmount(''); setError(''); }}>
                      <Wallet size={14} /> Épargner
                    </button>
                    <button
                      className="icon-btn"
                      aria-label="Modifier"
                      title="Modifier"
                      onClick={() => openEdit(g)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-btn sv-danger"
                      aria-label="Supprimer"
                      title="Supprimer"
                      onClick={() => { if (window.confirm('Supprimer cet objectif ?')) remove('savings_goal', g.id); }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={showForm} onClose={() => { setShowForm(false); setEditingGoal(null); }} title={editingGoal ? "Modifier l'objectif d'épargne" : "Nouvel objectif d'épargne"}>
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit}>
          <Field label="Nom de l'objectif">
            <input className="input" data-tour="goal_name_input" placeholder="Ex. Fonds d'urgence" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Montant cible">
            <input className="input" inputMode="decimal" placeholder="0" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} />
          </Field>
          <Field label="Montant déjà épargné (optionnel)">
            <input className="input" inputMode="decimal" placeholder="0" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} />
          </Field>
          <Field label="Date cible">
            <input className="input" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block sv-submit">{editingGoal ? 'Enregistrer' : "Créer l'objectif"}</button>
        </form>
      </Modal>

      <Modal open={Boolean(depositGoal)} onClose={() => setDepositGoal(null)} title={`Épargner · ${depositGoal?.name || ''}`}>
        <form onSubmit={handleDeposit}>
          <Field label="Montant (négatif pour un retrait)">
            <ErrorBox message={error} />
            <input className="input sv-deposit-input" inputMode="decimal" placeholder="0" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} autoFocus />
          </Field>
          <button type="submit" className="btn btn-block sv-submit">Valider</button>
        </form>
      </Modal>
    </div>
  );
}
