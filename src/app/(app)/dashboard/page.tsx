'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calculator,
  FileWarning,
  HandCoins,
  PiggyBank,
  Plus,
  ReceiptText,
  Scale,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { DashboardInstall } from '@/components/InstallPrompt';
import { useAuth } from '@/context/AuthProvider';
import { useTheme } from '@/context/ThemeProvider';
import { PageHeader, Card } from '@/components/ui';
import { formatAmount, formatDate, getMonthDateRange, calculateFortune, periodBalance, getCategoryColor } from '@/lib/format';
import { TRANSACTION_TYPE_LABELS, DEFAULT_MONTHLY_BUDGET } from '@/lib/constants';
import { getSettings } from '@/lib/settings';
import { storage } from '@/lib/storage';
import {
  AI_DRAFT_KEY,
  AI_SUGGESTIONS,
  DASHBOARD_SUGGESTION_IDS,
  type AiSuggestionIcon,
} from '@/lib/aiSuggestions';

const SUGGESTION_ICONS: Record<AiSuggestionIcon, React.ComponentType<{ size?: number }>> = {
  chart: BarChart3,
  piggy: PiggyBank,
  target: Target,
  alert: TriangleAlert,
  receipt: ReceiptText,
};

/** Pluriel simple pour les libellés d'aide. */
const plural = (count: number, singular: string, pluralForm = `${singular}s`) =>
  `${count} ${count > 1 ? pluralForm : singular}`;

export default function DashboardPage() {
  const { collections } = useData();
  const { user, isGuest } = useAuth();
  const { isDark } = useTheme();
  const transactions = collections.transaction;

  const month = getMonthDateRange(0);
  const monthTx = useMemo(
    () => transactions.filter((t) => t.date >= month.start && t.date <= month.end),
    [transactions, month.start, month.end],
  );

  const fortune = useMemo(() => calculateFortune(transactions, collections.savings_goal), [transactions, collections.savings_goal]);
  const hasBusiness = useMemo(
    () => transactions.some((t) => Boolean(Number(t.isBusiness))),
    [transactions],
  );
  const income = monthTx.filter((t) => t.type === 'revenu').reduce((s, t) => s + t.amount, 0);
  const spent = monthTx.filter((t) => t.type === 'depense' && t.category !== 'Épargne').reduce((s, t) => s + t.amount, 0);
  const saved = monthTx.reduce((sum, transaction) => {
    if (transaction.type === 'depense' && transaction.category === 'Épargne') {
      return sum + (Number(transaction.amount) > 0 ? Math.abs(Number(transaction.amount) || 0) : 0);
    }
    if (transaction.type === 'retrait_epargne') return sum - Math.abs(Number(transaction.amount) || 0);
    return sum;
  }, 0);
  const net = periodBalance(monthTx);
  const savingsRate = income > 0 ? Math.round((saved / income) * 100) : 0;

  const savingsGoals = collections.savings_goal.filter(g => g.status !== 'archived');
  const totalSavedGoals = savingsGoals.reduce((s, g) => s + (g.currentAmount || 0), 0);
  const goalsTarget = savingsGoals.reduce((s, g) => s + (g.targetAmount || 0), 0);
  const goalsPct = goalsTarget > 0 ? Math.min(100, Math.round((totalSavedGoals / goalsTarget) * 100)) : 0;

  const debts = collections.debt.filter((d) => d.status !== 'paid' && (d.status as string) !== 'settled');
  const oweMeList = debts.filter((d) => d.type === 'owe_me');
  const iOweList = debts.filter((d) => d.type === 'i_owe');
  const oweMe = oweMeList.reduce((s, d) => s + d.amount, 0);
  const iOwe = iOweList.reduce((s, d) => s + d.amount, 0);

  const unpaidInvoices = collections.invoice.filter((i) => !['payée', 'payé', 'paid'].includes(String(i.status || '')));
  const unpaidAmount = unpaidInvoices.reduce((s, i) => s + i.amount, 0);

  const [monthlyBudget, setMonthlyBudget] = useState(DEFAULT_MONTHLY_BUDGET);
  useEffect(() => {
    const savedBudget = getSettings().monthlyBudget;
    if (typeof savedBudget === 'number' && savedBudget > 0) setMonthlyBudget(savedBudget);
  }, []);

  const budgetPct = monthlyBudget > 0 ? (spent / monthlyBudget) * 100 : 0;
  const budgetOver = budgetPct >= 100;
  const budgetTight = !budgetOver && budgetPct >= 80;
  const budgetRemaining = Math.max(0, monthlyBudget - spent);
  const budgetOverage = Math.max(0, spent - monthlyBudget);

  const topCategories = useMemo(() => {
    const map: Record<string, number> = {};
    monthTx
      .filter((t) => t.type === 'depense')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [monthTx]);
  const topTotal = topCategories.reduce((s, c) => s + c.amount, 0);

  const recent = useMemo(() => [...transactions].sort((a, b) => b.date - a.date).slice(0, 5), [transactions]);

  const kpis = [
    {
      href: '/savings',
      label: 'Épargne personnelle',
      value: formatAmount(fortune.personalSavings, false),
      hint: savingsGoals.length
        ? `${plural(savingsGoals.length, 'objectif')}${goalsTarget > 0 ? ` · ${goalsPct} % atteint` : ''}`
        : 'Épargne libre',
      icon: PiggyBank,
      tone: 'primary' as const,
    },
    {
      href: '/debts',
      label: 'On me doit',
      value: formatAmount(oweMe),
      hint: oweMeList.length ? plural(oweMeList.length, 'prêt en cours', 'prêts en cours') : 'Personne ne vous doit rien',
      icon: HandCoins,
      tone: 'income' as const,
    },
    {
      href: '/debts',
      label: 'Je dois',
      value: formatAmount(iOwe),
      hint: iOweList.length ? plural(iOweList.length, 'dette en cours') : 'Aucune dette en cours',
      icon: ArrowDownRight,
      tone: 'expense' as const,
    },
    {
      href: '/invoices',
      label: 'Factures impayées',
      value: formatAmount(unpaidAmount),
      hint: unpaidInvoices.length ? plural(unpaidInvoices.length, 'facture à encaisser') : 'Toutes les factures sont payées',
      icon: FileWarning,
      tone: unpaidInvoices.length ? ('expense' as const) : ('primary' as const),
    },
  ];

  const aiShortcuts = DASHBOARD_SUGGESTION_IDS
    .map((icon) => AI_SUGGESTIONS.find((s) => s.icon === icon))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <div className="dash">
      <PageHeader
        title={`Bonjour${user?.name ? `, ${user.name.split(' ')[0]}` : ''}`}
        subtitle={`Aperçu de ${month.label}`}
        action={
          <>
            <Link href="/calculator" className="btn btn-outline" aria-label="Calculatrice" title="Calculatrice">
              <Calculator size={16} /> Calculatrice
            </Link>
            <Link href="/transactions/new" className="btn" data-tour="add_btn">
              <Plus size={16} /> Ajouter
            </Link>
          </>
        }
      />

      {isGuest && (
        <div className="notice-box">
          Mode invité : vos données sont stockées uniquement sur cet appareil. Créez un compte gratuit pour les sauvegarder.
        </div>
      )}

      <Card hero className="finance-card dash-hero" data-tour="finance_card">
        <div className="dash-hero-glow" aria-hidden="true" />
        <div className="dash-hero-main">
          <div className="dash-hero-label">
            <Wallet size={15} /> Fortune totale
          </div>
          <div className="dash-hero-amount">{formatAmount(fortune.total, false)}</div>
          <div className="dash-hero-breakdown">
            <span className="dash-hero-chip">
              <PiggyBank size={13} /> Épargne <strong>{formatAmount(fortune.savings, false)}</strong>
            </span>
            <span className="dash-hero-chip">
              <Wallet size={13} /> Disponible <strong>{formatAmount(fortune.available, false)}</strong>
            </span>
          </div>
          {hasBusiness && (
            <div className="dash-hero-split">
              <span>
                Personnel <strong>{formatAmount(fortune.personalTotal, false)}</strong> · disponible{' '}
                {formatAmount(fortune.personalAvailable, false)}
              </span>
              <span>
                Business <strong>{formatAmount(fortune.businessTotal, false)}</strong> · disponible{' '}
                {formatAmount(fortune.businessAvailable, false)}
              </span>
            </div>
          )}
          <div className="dash-hero-meta">
            <span className={`dash-hero-trend ${net >= 0 ? 'is-up' : 'is-down'}`}>
              {net >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              Solde du mois {net >= 0 ? '+' : '−'}
              {formatAmount(Math.abs(net))}
            </span>
            {income > 0 && (
              <span className="dash-hero-trend is-neutral">
                <PiggyBank size={14} /> Taux d’épargne {savingsRate} %
              </span>
            )}
          </div>
        </div>
        <div className="dash-hero-stats">
          {(income > 0 || spent > 0) && (
            <div className="monthly-comparison" aria-hidden="true">
              {[income, spent].map((value, index) => (
                <span key={index} style={{ width: Math.max(0, value) / Math.max(income, spent) * 100 + '%' }} />
              ))}
            </div>
          )}
          <div className="dash-hero-stat">
            <span className="dash-hero-stat-icon is-in">
              <ArrowUpRight size={16} />
            </span>
            <div className="dash-hero-stat-body">
              <span className="dash-hero-stat-label">Revenus du mois</span>
              <strong className="dash-hero-stat-value">{formatAmount(income)}</strong>
            </div>
          </div>
          <div className="dash-hero-stat">
            <span className="dash-hero-stat-icon is-out">
              <ArrowDownRight size={16} />
            </span>
            <div className="dash-hero-stat-body">
              <span className="dash-hero-stat-label">Dépenses du mois</span>
              <strong className="dash-hero-stat-value">{formatAmount(spent)}</strong>
            </div>
          </div>
          <div className="dash-hero-stat">
            <span className="dash-hero-stat-icon is-save">
              <PiggyBank size={16} />
            </span>
            <div className="dash-hero-stat-body">
              <span className="dash-hero-stat-label">Épargne nette du mois</span>
              <strong className="dash-hero-stat-value">{formatAmount(saved)}</strong>
            </div>
          </div>
        </div>
      </Card>
      {user && !isGuest && <DashboardInstall key={user._id || user.id} account={user._id || user.id || 'local'} />}

      <div className="dash-kpis">
        {kpis.map(({ href, label, value, hint, icon: Icon, tone }) => (
          <Link key={label} href={href} className={`card dash-kpi dash-kpi--${tone}`}>
            <span className="dash-kpi-icon">
              <Icon size={18} />
            </span>
            <span className="dash-kpi-body">
              <span className="dash-kpi-label">{label}</span>
              <strong className="dash-kpi-value">{value}</strong>
              <span className="dash-kpi-hint">{hint}</span>
            </span>
            <ArrowUpRight size={15} className="dash-kpi-arrow" aria-hidden="true" />
          </Link>
        ))}
      </div>

      <div className="dash-grid">
        <Card className="dash-panel dash-budget">
          <div className="dash-panel-head">
            <div className="dash-panel-title">
              <span className="dash-panel-icon">
                <Scale size={17} />
              </span>
              <div>
                <strong>Budget mensuel</strong>
                <span className="dash-panel-sub">Dépenses hors épargne</span>
              </div>
            </div>
            <span className={`dash-pill ${budgetOver ? 'is-danger' : budgetTight ? 'is-warning' : 'is-ok'}`}>
              {budgetOver ? 'Dépassé' : budgetTight ? 'Presque atteint' : 'Dans les limites'}
            </span>
          </div>

          <div className="dash-budget-figures">
            <div>
              <span className="dash-figure-label">Dépensé</span>
              <strong className="dash-figure-value">{formatAmount(spent, false)}</strong>
            </div>
            <div className="dash-figure-right">
              <span className="dash-figure-label">Budget</span>
              <strong className="dash-figure-value is-muted">{formatAmount(monthlyBudget, false)}</strong>
            </div>
          </div>

          <div
            className={`dash-budget-bar ${budgetOver ? 'is-danger' : budgetTight ? 'is-warning' : ''}`}
            role="progressbar"
            aria-label="Budget mensuel consommé"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(100, Math.max(0, budgetPct)))}
          >
            <div style={{ width: `${Math.min(100, Math.max(0, budgetPct))}%` }} />
          </div>

          <div className="dash-budget-foot">
            <span className={budgetOver ? 'is-danger' : ''}>
              {budgetOver
                ? `Dépassement de ${formatAmount(budgetOverage, false)}`
                : `Il reste ${formatAmount(budgetRemaining, false)}`}
            </span>
            <span className="muted">{Math.round(budgetPct)} % utilisé</span>
          </div>

          <Link href="/budget" className="dash-link">
            Voir les écarts de budget <ArrowRight size={14} />
          </Link>
        </Card>

        <Card className="dash-panel dash-cats">
          <div className="dash-panel-head">
            <div className="dash-panel-title">
              <span className="dash-panel-icon">
                <BarChart3 size={17} />
              </span>
              <div>
                <strong>Principales catégories</strong>
                <span className="dash-panel-sub">Dépenses du mois en cours</span>
              </div>
            </div>
            {topCategories.length > 0 && <span className="dash-pill is-neutral">Top {topCategories.length}</span>}
          </div>

          {topCategories.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon">
                <BarChart3 size={20} />
              </span>
              <span>Aucune dépense enregistrée ce mois-ci.</span>
            </div>
          ) : (
            <div className="dash-cat-list">
              {topCategories.map(({ category, amount }) => {
                const share = topTotal > 0 ? (amount / topTotal) * 100 : 0;
                const color = getCategoryColor(category, isDark);
                return (
                  <div key={category} className="dash-cat-row">
                    <div className="dash-cat-top">
                      <span className="dash-cat-name">
                        <span className="dash-cat-dot" style={{ background: color }} aria-hidden="true" />
                        {category}
                      </span>
                      <span className="dash-cat-figures">
                        <span className="dash-cat-pct">{Math.round(share)} %</span>
                        <strong className="mono-amount">{formatAmount(amount)}</strong>
                      </span>
                    </div>
                    <div className="dash-cat-track" aria-hidden="true">
                      <div style={{ width: `${Math.max(4, share)}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="card dash-ai">
        <div className="dash-ai-lead">
          <span className="dash-ai-icon">
            <Sparkles size={18} />
          </span>
          <div>
            <strong>Une question sur vos finances&nbsp;?</strong>
            <p className="small muted">
              L’assistant analyse vos données réelles et vous répond, sans rien inventer.
            </p>
          </div>
        </div>
        <div className="dash-ai-chips">
          {aiShortcuts.map((s) => {
            const Icon = SUGGESTION_ICONS[s.icon];
            return (
              <Link
                key={s.id}
                href="/ai"
                className="dash-ai-chip"
                onClick={() => storage.set(AI_DRAFT_KEY, s.question)}
              >
                <Icon size={14} /> {s.label}
              </Link>
            );
          })}
        </div>
      </div>

      <Card className="dash-panel dash-recent">
        <div className="dash-panel-head">
          <div className="dash-panel-title">
            <span className="dash-panel-icon">
              <ReceiptText size={17} />
            </span>
            <div>
              <strong>Transactions récentes</strong>
              <span className="dash-panel-sub">Vos {recent.length > 1 ? `${recent.length} derniers mouvements` : 'dernier mouvement'}</span>
            </div>
          </div>
          <Link href="/transactions" className="dash-link is-inline">
            Tout voir <ArrowRight size={14} />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="dash-empty is-column">
            <span className="dash-empty-icon">
              <Wallet size={22} />
            </span>
            <strong>Aucune transaction</strong>
            <span className="small muted">Ajoutez votre première dépense ou votre premier revenu.</span>
            <Link href="/transactions/new" className="btn btn-sm">
              <Plus size={14} /> Ajouter une transaction
            </Link>
          </div>
        ) : (
          <div className="dash-tx-list">
            {recent.map((t) => {
              const meta = TRANSACTION_TYPE_LABELS[t.type] || TRANSACTION_TYPE_LABELS.depense;
              const isIncome = t.type === 'revenu' || t.type === 'loan_in' || t.type === 'loan_repayment_received';
              const color = getCategoryColor(t.category, isDark);
              return (
                <div key={t.id} className="dash-tx">
                  <span
                    className="dash-tx-icon"
                    style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}
                  >
                    {isIncome ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
                  </span>
                  <div className="dash-tx-main">
                    <span className="dash-tx-category">{t.category}</span>
                    <span className="dash-tx-meta ellipsis">
                      {t.description || meta.label} · {formatDate(t.date)}
                    </span>
                  </div>
                  <span className={`dash-tx-amount mono-amount ${isIncome ? 'is-income' : 'is-expense'}`}>
                    {isIncome ? '+' : '−'}
                    {formatAmount(t.amount, false)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
