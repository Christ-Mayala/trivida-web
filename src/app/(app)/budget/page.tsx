'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  PiggyBank,
  Plus,
  Scale,
  Tag,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, Field, Modal, PageHeader, Progress } from '@/components/ui';
import { DataQualityNotice, PlainLanguageGuide } from '@/components/guide';
import {
  analyzeSpendingVariance,
  calculateBudget,
  classifyExpense,
  computeFinancialHealthScore,
  computeFinancialKpis,
  detectSpendingAnomalies,
} from '@/lib/engines';
import { getSettings, loadCategoryBudgets, saveSettings, setCategoryBudget, type CategoryBudget } from '@/lib/settings';
import { EXPENSE_CATEGORIES } from '@/lib/constants';
import { formatAmount } from '@/lib/format';

const KIND_LABELS: Record<string, string> = {
  fixed: 'Obligatoire',
  variable: 'Change chaque mois',
  exceptional: 'Exception',
  discretionary: 'Optionnel',
  unclassified: 'Je ne sais pas',
};

const KPI_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  savings_rate: PiggyBank,
  expense_rate: CreditCard,
  debt_ratio: Scale,
  budget_accuracy: Target,
};

const isPersonalExpense = (t: { type: string; category?: string; isBusiness?: number }) =>
  t.type === 'depense' && t.category !== 'Épargne' && t.category !== 'Retrait Épargne' && !t.isBusiness;

function aggregateByCategory(txs: { category: string; amount: number }[]) {
  const map: Record<string, { total: number; count: number; averageTicket: number }> = {};
  txs.forEach((t) => {
    const amount = Math.abs(t.amount || 0);
    if (!map[t.category]) map[t.category] = { total: 0, count: 0, averageTicket: 0 };
    map[t.category].total += amount;
    map[t.category].count += 1;
  });
  Object.values(map).forEach((row) => {
    row.averageTicket = row.count > 0 ? row.total / row.count : 0;
  });
  return map;
}

const monthBounds = (offset = 0) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1).getTime();
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1).getTime();
  return { start, end };
};

export default function BudgetPage() {
  const { collections } = useData();
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>([]);
  const [monthlyLimit, setMonthlyLimit] = useState<number | null>(null);
  const [limitDraft, setLimitDraft] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setCategoryBudgets(loadCategoryBudgets());
    const settings = getSettings();
    setMonthlyLimit(typeof settings.monthlyBudget === 'number' && settings.monthlyBudget > 0 ? settings.monthlyBudget : null);
  }, []);

  const intel = useMemo(() => {
    const current = monthBounds(0);
    const previous = monthBounds(-1);
    const threeMonthsAhead = monthBounds(-3);

    const personalTx = collections.transaction.filter((t) => !t.isBusiness);
    const curTx = personalTx.filter((t) => t.date >= current.start && t.date < current.end);
    const prevTx = personalTx.filter((t) => t.date >= previous.start && t.date < previous.end);
    const baselineTx = personalTx.filter((t) => t.date >= threeMonthsAhead.start && t.date < current.start);

    const curExpenses = curTx.filter(isPersonalExpense);
    const prevExpenses = prevTx.filter(isPersonalExpense);
    const baselineExpenses = baselineTx.filter(isPersonalExpense);

    const actualAgg = aggregateByCategory(curExpenses);
    const prevAgg = aggregateByCategory(prevExpenses);
    const baseAgg = aggregateByCategory(baselineExpenses);

    const actualByCategory: Record<string, number> = {};
    Object.entries(actualAgg).forEach(([cat, row]) => { actualByCategory[cat] = row.total; });

    const plannedByCategory: Record<string, number> = {};
    categoryBudgets.forEach((row) => { plannedByCategory[row.category] = row.amount; });

    const historyByCategory: Record<string, { current: unknown; previous: unknown }> = {};
    const categories = new Set([...Object.keys(actualByCategory), ...Object.keys(plannedByCategory)]);
    categories.forEach((cat) => {
      historyByCategory[cat] = {
        current: actualAgg[cat] || null,
        previous: prevAgg[cat] || null,
      };
    });

    const income = curTx.filter((t) => t.type === 'revenu').reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
    const actualExpenses = Object.values(actualByCategory).reduce((sum, value) => sum + value, 0);

    const budget = calculateBudget({
      income,
      actualExpenses,
      budgetLimit: monthlyLimit,
      categoryBudgets,
    });
    const variance = analyzeSpendingVariance({
      plannedByCategory,
      actualByCategory,
      historyByCategory,
      budgetLimit: monthlyLimit,
    });

    const expenseKinds: Record<string, number> = { fixed: 0, variable: 0, exceptional: 0, discretionary: 0, unclassified: 0 };
    curExpenses.forEach((t) => {
      const kind = classifyExpense(t).expenseKind || 'unclassified';
      expenseKinds[kind] = (expenseKinds[kind] || 0) + Math.abs(t.amount || 0);
    });

    const pendingDebts = collections.debt.filter((d) => d.status !== 'paid').reduce((sum, d) => sum + Math.abs(d.amount || 0), 0);
    const totalSaved = collections.savings_goal.reduce((sum, g) => sum + Math.abs(g.currentAmount || 0), 0);
    const monthlyBurn = actualExpenses > 0 ? actualExpenses : prevExpenses.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
    const emergencyFundMonths = monthlyBurn > 0 ? totalSaved / monthlyBurn : null;
    const budgetAccuracy = monthlyLimit && monthlyLimit > 0
      ? Math.max(0, Math.min(100, 100 - Math.max(0, ((actualExpenses - monthlyLimit) / monthlyLimit) * 100)))
      : null;

    const kpis = computeFinancialKpis({
      income,
      expenses: actualExpenses,
      savings: Math.max(0, income - actualExpenses),
      debts: pendingDebts,
      goalProgress: null,
      cashRunwayDays: null,
      budgetAccuracy,
      incomeStability: null,
      emergencyFundMonths,
      spendingVolatility: null,
    });
    const kpiValue = (id: string) => (kpis.byId[id]?.value === null || kpis.byId[id]?.value === undefined ? null : kpis.byId[id].value / 100);
    const health = computeFinancialHealthScore({
      savingsRate: kpiValue('savings_rate'),
      expenseRate: kpiValue('expense_rate'),
      debtRatio: kpiValue('debt_ratio'),
      emergencyFundMonths,
      budgetAccuracy,
    });

    const anomalyInput: Record<string, { baseline: number; current: number }> = {};
    const monthsOfHistory = Math.max(1, Math.min(3, Math.round((current.start - threeMonthsAhead.start) / (30 * 24 * 3600 * 1000))));
    Object.entries(baseAgg).forEach(([cat, row]) => {
      anomalyInput[cat] = { baseline: row.total / monthsOfHistory, current: actualByCategory[cat] || 0 };
    });
    const anomalies = detectSpendingAnomalies({ byCategory: anomalyInput });

    return { budget, variance, kpis, health, anomalies, expenseKinds, current, monthlyBurn };
  }, [collections, categoryBudgets, monthlyLimit]);

  const { budget, variance, health, kpis, anomalies, expenseKinds } = intel;
  const categories = variance.categories || [];
  const overspends = categories.filter((c: { hasPlan: boolean; difference: number }) => c.hasPlan && c.difference > 0);
  const savingsList = categories.filter((c: { hasPlan: boolean; difference: number }) => c.hasPlan && c.difference < 0);
  const unbudgeted = variance.unbudgeted || [];
  const kindTotal = Object.values(expenseKinds).reduce((sum, value) => sum + value, 0);

  const plannedSet = new Set(categoryBudgets.map((row) => row.category));
  const pickableCategories = [...new Set<string>(EXPENSE_CATEGORIES)]
    .filter((category) => category !== 'Épargne' && !plannedSet.has(category))
    .sort((a, b) => a.localeCompare(b));

  const saveLimit = () => {
    const value = parseFloat(limitDraft.replace(',', '.'));
    if (!value || value <= 0) return;
    saveSettings({ monthlyBudget: value });
    setMonthlyLimit(value);
    setLimitDraft('');
  };

  const saveCategory = () => {
    if (!editingCategory) return;
    const value = Math.max(0, parseFloat(draftValue.replace(',', '.')) || 0);
    setCategoryBudgets(setCategoryBudget(editingCategory, value));
    setEditingCategory(null);
    setDraftValue('');
  };

  const removeCategory = (category: string) => {
    setCategoryBudgets(setCategoryBudget(category, 0));
  };

  const kpiCards = (['savings_rate', 'expense_rate', 'debt_ratio', 'budget_accuracy'] as const)
    .map((id) => kpis.byId[id])
    .filter(Boolean);

  const limitPct = monthlyLimit && monthlyLimit > 0 ? (budget.actualExpenses / monthlyLimit) * 100 : 0;
  const limitBarPct = Math.max(0, Math.min(100, limitPct));
  const healthScore = health.available && typeof health.score === 'number' ? health.score : null;
  const healthTone = healthScore === null ? 'is-neutral' : healthScore >= 70 ? 'is-ok' : healthScore >= 45 ? 'is-warn' : 'is-over';

  return (
    <div className="bd-page">
      <PageHeader
        title="Mon budget"
        subtitle="Écarts entre le prévu et le réel"
        action={
          <button className="btn" onClick={() => setPickerOpen(true)} disabled={pickableCategories.length === 0}>
            <Plus size={16} /> Ajouter une catégorie
          </button>
        }
      />

      <DataQualityNotice />
      <PlainLanguageGuide
        title="Comparer ton plan au réel"
        example="Tu avais prévu 20 000 XAF pour le transport et tu en as dépensé 17 000 : il te reste 3 000 XAF."
        icon={<Scale size={18} />}
      >
        Mets une limite par catégorie, puis note tes dépenses. Ici, tu vois ce qu’il te reste ou ce que tu as dépassé.
      </PlainLanguageGuide>

      {overspends.length > 0 && (
        <Card className="alert-card alert-danger bd-alert">
          <div className="bd-alert-head">
            <span className="bd-alert-icon"><AlertTriangle size={18} /></span>
            <div>
              <strong>Alerte : tu as dépassé</strong>
              <span>Certaines catégories ont dépassé leur limite ce mois-ci.</span>
            </div>
          </div>
          <div className="bd-alert-list">
            {overspends.slice(0, 3).map((c: { category: string; difference: number }) => (
              <div key={c.category} className="small">
                <span className="bd-dot" aria-hidden="true">•</span> {c.category} : {formatAmount(c.difference)} de trop
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="bd-top-grid">
        <Card className="bd-month-card">
          <div className="bd-panel-head">
            <div className="bd-panel-title">
              <span className="bd-panel-icon"><Wallet size={17} /></span>
              <div>
                <strong>Total du mois</strong>
                <span className="bd-panel-sub">Ce que tu as dépensé par rapport à ta limite</span>
              </div>
            </div>
            <span className={`bd-pill ${monthlyLimit === null ? 'is-neutral' : budget.overBudget ? 'is-danger' : 'is-ok'}`}>
              {monthlyLimit === null ? 'Sans limite' : budget.overBudget ? 'Dépassement' : 'Dans les limites'}
            </span>
          </div>

          {monthlyLimit === null ? (
            <>
              <div className="small muted">Tu n’as pas fixé de limite pour ce mois-ci. Fixe-la pour savoir si tu dépasses.</div>
              <div className="bd-limit-form">
                <input
                  className="input"
                  inputMode="decimal"
                  placeholder="Limite mensuelle (XAF)"
                  value={limitDraft}
                  onChange={(e) => setLimitDraft(e.target.value)}
                />
                <button className="btn" onClick={saveLimit}>Fixer la limite</button>
              </div>
            </>
          ) : (
            <>
              <div className="bd-month-figures">
                <div>
                  <span className="bd-figure-label">Dépensé ce mois</span>
                  <strong className="bd-figure-value">{formatAmount(budget.actualExpenses)}</strong>
                </div>
                <span className={`bd-month-diff ${budget.overBudget ? 'is-over' : 'is-ok'}`}>
                  {budget.overBudget ? `Dépassement de ${formatAmount(Math.abs(budget.remaining))}` : `Il reste ${formatAmount(budget.remaining)}`}
                </span>
              </div>
              <div className={`bd-bar ${budget.overBudget ? 'is-over' : limitPct >= 80 ? 'is-warn' : 'is-ok'}`}>
                <div style={{ width: `${limitBarPct}%` }} />
              </div>
              <div className="bd-month-foot">
                <span className="small muted">Dépensé {formatAmount(budget.actualExpenses)} sur {formatAmount(budget.budgetLimit)}</span>
                <button
                  className="link small"
                  onClick={() => { setLimitDraft(String(monthlyLimit)); setMonthlyLimit(null); }}
                >
                  Changer la limite mensuelle
                </button>
              </div>
            </>
          )}
        </Card>

        {health && (
          <Card className="bd-health-card">
            <div className="bd-panel-head">
              <div className="bd-panel-title">
                <span className="bd-panel-icon"><Scale size={17} /></span>
                <div>
                  <strong>Ton budget est-il équilibré ?</strong>
                  <span className="bd-panel-sub">Ce repère résume les informations disponibles. Ce n’est pas une note sur toi.</span>
                </div>
              </div>
              {healthScore !== null && (
                <div className={`bd-score ${healthTone}`}>
                  {healthScore}<span>/100</span>
                </div>
              )}
            </div>
            {health.available ? (
              <div className="bd-health-list">
                {health.components.map((component: { id: string; label: string; score: number | null; reason: string | null }) => (
                  <div key={component.id} className="health-component">
                    <div className="row-between small">
                      <span>{component.label}</span>
                      <strong>{component.score === null ? '—' : component.score}</strong>
                    </div>
                    <Progress value={component.score || 0} />
                    {component.score === null && (
                      <div className="assumption">
                        Non calculable : {component.reason === 'no_income' ? 'aucun revenu enregistré' : component.reason === 'missing_monthly_burn' ? 'dépenses mensuelles inconnues' : component.reason === 'no_budget_comparison' ? 'aucun budget déclaré' : 'données insuffisantes'}.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="small" style={{ marginTop: 8 }}>On ne peut pas encore te donner de note : il manque des données.</div>
            )}
            <div className="assumption">{health.disclaimer}</div>
          </Card>
        )}
      </div>

      {kpiCards.length > 0 && (
        <div className="bd-kpis">
          {kpiCards.map((kpi: { id: string; label: string; value: number | null; unit: string }) => {
            const Icon = KPI_ICONS[kpi.id] || TrendingUp;
            return (
              <Card key={kpi.id} className="bd-kpi">
                <span className="bd-kpi-icon" aria-hidden="true"><Icon size={17} /></span>
                <div className="bd-kpi-body">
                  <span className="bd-kpi-label">{kpi.label}</span>
                  <strong className="bd-kpi-value">
                    {kpi.value === null ? '—' : `${Math.round(kpi.value)}${kpi.unit === '%' ? ' %' : kpi.unit}`}
                  </strong>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {kindTotal > 0 && (
        <Card className="bd-kind-card">
          <div className="bd-panel-head">
            <div className="bd-panel-title">
              <span className="bd-panel-icon"><Tag size={17} /></span>
              <div>
                <strong>Par catégorie</strong>
                <span className="bd-panel-sub">Répartition de tes dépenses du mois</span>
              </div>
            </div>
          </div>
          <div className="bd-kinds">
            {Object.entries(expenseKinds).filter(([, value]) => value > 0).map(([kind, value]) => {
              const pct = Math.round((value / kindTotal) * 100);
              return (
                <div key={kind} className="bd-kind-row">
                  <span className="bd-kind-label">{KIND_LABELS[kind]}</span>
                  <div className="bd-kind-bar">
                    <div className={kind === 'discretionary' ? 'is-expense' : ''} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="bd-kind-value">{pct} %</span>
                </div>
              );
            })}
          </div>
          <div className="assumption">Les catégories optionnelles, ce sont celles que tu peux arrêter d’acheter sans que ça soit difficile.</div>
        </Card>
      )}

      <div className="bd-section-head">
        <div>
          <strong>Chaque catégorie</strong>
          <span className="small muted">Fixe une limite pour une catégorie. Si tu la dépasses, une alerte t’avertit, ici comme partout dans l’app.</span>
        </div>
        <span className="bd-pill is-neutral">{categories.length} {categories.length > 1 ? 'catégories' : 'catégorie'}</span>
      </div>

      {categories.length === 0 && (
        <div className="small muted">Tu n’as rien dépensé ce mois-ci pour l’instant.</div>
      )}

      <div className="bd-cats">
        {categories.map((category: { category: string; hasPlan: boolean; planned: number; actual: number; difference: number; causeDetail: string | null; causeUnavailableReason: string | null }) => {
          const over = category.hasPlan && category.difference > 0;
          const under = category.hasPlan && category.difference < 0;
          const pct = category.hasPlan && category.planned > 0 ? Math.min(100, (category.actual / category.planned) * 100) : 0;
          return (
            <Card key={category.category} className={`bd-cat ${over ? 'is-over' : category.hasPlan ? 'is-ok' : ''}`}>
              <div className="bd-cat-head">
                <span className={`bd-cat-icon ${over ? 'is-over' : category.hasPlan ? 'is-ok' : 'is-none'}`} aria-hidden="true">
                  <Tag size={16} />
                </span>
                <strong>{category.category}</strong>
                {!category.hasPlan ? (
                  <span className="badge">Aucune limite fixée</span>
                ) : (
                  <span className={`bd-cat-delta ${over ? 'is-over' : under ? 'is-ok' : 'is-even'}`}>
                    {over ? '+' : under ? '−' : ''}{formatAmount(Math.abs(category.difference))}
                  </span>
                )}
              </div>

              {!category.hasPlan ? (
                <div className="bd-cat-body">
                  <div className="small">Tu as dépensé {formatAmount(category.actual)}</div>
                  <div className="assumption">Tu n’as pas dit combien tu voulais mettre dans cette catégorie.</div>
                </div>
              ) : (
                <div className="bd-cat-body">
                  <div className="bd-cat-figures">
                    <span>Tu voulais mettre {formatAmount(category.planned)}</span>
                    <span>Tu as dépensé {formatAmount(category.actual)}</span>
                  </div>
                  <div className={`bd-bar ${over ? 'is-over' : 'is-ok'}`}>
                    <div style={{ width: `${pct}%` }} />
                  </div>
                  <div
                    className="budget-diff"
                    style={{ color: category.difference > 0 ? 'var(--error)' : category.difference < 0 ? 'var(--bd-income)' : 'var(--on-surface-variant)' }}
                  >
                    {category.difference > 0
                      ? `Tu as dépassé de ${formatAmount(category.difference)}`
                      : category.difference < 0
                        ? `Il te reste ${formatAmount(Math.abs(category.difference))}`
                        : 'Tu es pile sur ta limite'}
                  </div>
                </div>
              )}

              {category.causeDetail && <div className="assumption">Tu as dépensé plus que le mois dernier parce que {category.causeDetail.toLowerCase()}.</div>}
              {category.causeUnavailableReason === 'insufficient_history' && (
                <div className="assumption">On ne peut pas dire pourquoi : il faut un mois précédent dans cette catégorie.</div>
              )}

              <div className="bd-cat-foot">
                <button
                  className="btn btn-sm btn-outline"
                  onClick={() => { setEditingCategory(category.category); setDraftValue(category.hasPlan ? String(Math.round(category.planned)) : ''); }}
                >
                  {category.hasPlan ? 'Changer la limite' : 'Fixer une limite'}
                </button>
                {category.hasPlan && (
                  <button className="btn btn-sm btn-danger-outline" onClick={() => removeCategory(category.category)}>Supprimer</button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {savingsList.length > 0 && (
        <Card className="alert-card alert-success bd-saved">
          <div className="bd-saved-head">
            <span className="bd-saved-icon"><CheckCircle2 size={17} /></span>
            <strong>Tu as gardé</strong>
          </div>
          {savingsList.slice(0, 3).map((c: { category: string; difference: number }) => (
            <div key={c.category} className="small">
              <span className="bd-dot" aria-hidden="true">•</span> {c.category} : {formatAmount(Math.abs(c.difference))} en moins
            </div>
          ))}
        </Card>
      )}

      {unbudgeted.length > 0 && (
        <div className="assumption">
          Tu n’as pas fixé de limite pour {unbudgeted.length === 1 ? 'une catégorie' : `${unbudgeted.length} catégories`} : {unbudgeted.map((c: { category: string }) => c.category).join(', ')}.
        </div>
      )}

      {anomalies && anomalies.available && (
        <Card className="bd-note-card">
          <div className="bd-panel-head">
            <div className="bd-panel-title">
              <span className="bd-panel-icon"><TrendingUp size={17} /></span>
              <div>
                <strong>Ce qui change par rapport à d’habitude</strong>
                <span className="bd-panel-sub">Comparaison avec tes mois précédents</span>
              </div>
            </div>
          </div>
          <div className="bd-note-list">
            {anomalies.anomalies.map((anomaly: { category: string; direction: string; message: string }) => (
              <div key={anomaly.category} className={`small bd-note-line ${anomaly.direction === 'above_baseline' ? 'is-over' : ''}`}>
                <span className="bd-dot" aria-hidden="true">•</span> {anomaly.message}
              </div>
            ))}
          </div>
          {anomalies.assumptions.map((assumption: string) => (
            <div key={assumption} className="assumption">{assumption}</div>
          ))}
        </Card>
      )}

      {variance.actions && variance.actions.length > 0 && (
        <Card className="bd-note-card">
          <div className="bd-panel-head">
            <div className="bd-panel-title">
              <span className="bd-panel-icon"><Target size={17} /></span>
              <div>
                <strong>Ce que tu peux faire</strong>
                <span className="bd-panel-sub">Des pistes concrètes à partir de tes chiffres</span>
              </div>
            </div>
          </div>
          <div className="bd-note-list">
            {variance.actions.map((action: string) => (
              <div key={action} className="bd-action-line small">
                <ChevronRight size={14} aria-hidden="true" />
                <span>{action}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="bd-more-card">
        <div className="bd-more-copy">
          <strong>Aller plus loin</strong>
          <span className="small muted">Prévision de trésorerie et simulateurs utilisent tes chiffres réels.</span>
        </div>
        <div className="row wrap bd-more-actions">
          <Link href="/forecast" className="btn btn-sm btn-outline"><Calculator size={14} /> Prévision</Link>
          <Link href="/simulators" className="btn btn-sm btn-outline">Simulateurs <ChevronRight size={14} /></Link>
        </div>
      </Card>

      <Modal open={Boolean(editingCategory)} onClose={() => setEditingCategory(null)} title={`Combien pour ${editingCategory || ''} ?`}>
        <Field label="Montant mensuel (XAF)">
          <input className="input bd-modal-input" inputMode="decimal" value={draftValue} onChange={(e) => setDraftValue(e.target.value)} placeholder="0" autoFocus />
        </Field>
        <button className="btn btn-block bd-submit" onClick={saveCategory}>Enregistrer</button>
      </Modal>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Choisir une catégorie">
        <div className="small muted" style={{ marginBottom: 10 }}>Fixe une limite à une catégorie que tu n’as pas encore dépensée.</div>
        <div className="bd-picker">
          {pickableCategories.map((category) => (
            <button
              key={category}
              className="list-item picker-item bd-picker-item"
              onClick={() => { setEditingCategory(category); setDraftValue(''); setPickerOpen(false); }}
            >
              <div className="cat-icon bd-picker-icon"><Tag size={16} /></div>
              <div className="flex-1"><strong>{category}</strong></div>
              <ChevronRight size={16} className="muted" />
            </button>
          ))}
        </div>
        {pickableCategories.length === 0 && <div className="small muted">Toutes les catégories ont déjà une limite.</div>}
      </Modal>

    </div>
  );
}
