'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calculator, CreditCard, HelpCircle, Info, PiggyBank, Plus, Target, TrendingUp, Wallet } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, EmptyState, Field, PageHeader, Progress } from '@/components/ui';
import { formatAmount } from '@/lib/format';
import {
  projectGoalScenarios,
  runMonteCarlo,
  simulateDebt,
  simulateInvestment,
  simulatePurchase,
  simulateSavings,
} from '@/lib/engines';
import { getOpeningBalance } from '@/lib/recurring';
import { getSettings } from '@/lib/settings';
import { DAY_MS } from '@/lib/engines';

const TABS = [
  { value: 'objectif', label: 'Objectif épargne', icon: Target },
  { value: 'achat', label: 'Achat', icon: Calculator },
  { value: 'epargne', label: 'Épargne mensuelle', icon: PiggyBank },
  { value: 'dette', label: 'Remboursement dette', icon: CreditCard },
  { value: 'investissement', label: 'Investissement', icon: TrendingUp },
] as const;

type Tab = (typeof TABS)[number]['value'];
const TAB_VALUES = TABS.map((t) => t.value);

const num = (v: string) => Number(String(v || '').replace(',', '.')) || 0;

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="sim-row sm-row">
      <span className="sim-row-label">{label}</span>
      <span className={strong ? 'sim-row-value strong' : 'sim-row-value'}>{value}</span>
    </div>
  );
}

function Assumptions({ items }: { items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="assumptions sm-assumptions">
      {items.map((item) => (
        <div key={item}>• {item}</div>
      ))}
    </div>
  );
}

function SimHead({ icon, title, subtitle, action }: { icon: React.ReactNode; title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="sm-card-head">
      <span className="sm-card-icon" aria-hidden="true">{icon}</span>
      <div className="sm-card-head-text">
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>
      {action}
    </div>
  );
}

function HeroResult({ kicker, value, sub, note }: { kicker: string; value: string; sub?: React.ReactNode; note?: string }) {
  return (
    <section className="sm-hero">
      <div className="sm-hero-glow" aria-hidden="true" />
      <span className="sm-hero-kicker">{kicker}</span>
      <div className="sm-hero-value">{value}</div>
      {sub && <div className="sm-hero-sub">{sub}</div>}
      {note && <div className="sm-hero-note">{note}</div>}
    </section>
  );
}

function SimulatorsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { collections } = useData();
  const [tab, setTab] = useState<Tab>('objectif');

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param && (TAB_VALUES as string[]).includes(param)) setTab(param as Tab);
  }, [searchParams]);

  const selectTab = (next: Tab) => {
    setTab(next);
    router.replace(`/simulators?tab=${next}`, { scroll: false });
  };

  return (
    <div className="sm-page">
      <PageHeader title="Simulateurs" subtitle="Planifiez vos objectifs financiers en XAF" />

      <div className="chip-row sm-tabs" role="tablist" aria-label="Simulateurs">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`chip sm-tab ${active ? 'active' : ''}`}
              onClick={() => selectTab(t.value)}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="sm-panel">
        {tab === 'objectif' && <GoalSimulator />}
        {tab === 'achat' && <PurchaseSimulator />}
        {tab === 'epargne' && <SavingsSimulator />}
        {tab === 'dette' && <DebtSimulator />}
        {tab === 'investissement' && <InvestmentSimulator />}
      </div>
    </div>
  );
}

function useGoalStats(goalId: string | undefined) {
  const { collections } = useData();
  return useMemo(() => {
    const goal = collections.savings_goal.find((g) => g.id === goalId);
    if (!goal) return { goal: null, monthlyContribution: 0, monthlyExpenses: 0 };
    const since = Date.now() - 90 * DAY_MS;
    // Les versements d'épargne sont des transactions liées à l'objectif : soit marquées
    // `moduleType: savings` (mobile), soit simplement rangées en catégorie « Épargne »
    // avec un `linkedId` vers l'objectif (anciennes données web).
    const contributions = collections.transaction.filter(
      (t) =>
        t.date >= since &&
        t.linkedId !== undefined &&
        String(t.linkedId) === String(goal.id) &&
        (t.moduleType === 'savings' || t.category === 'Épargne' || t.type === 'retrait_epargne'),
    );
    const net = contributions.reduce((total, t) => {
      const value = Math.abs(t.amount || 0);
      return total + (t.type === 'retrait_epargne' ? -value : t.type === 'depense' ? value : 0);
    }, 0);
    const expenses = collections.transaction.filter(
      (t) => t.type === 'depense' && t.category !== 'Épargne' && !t.isBusiness && t.date >= since,
    );
    const monthlyExpenses = expenses.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0) / 3;
    return { goal, monthlyContribution: Math.max(0, net) / 3, monthlyExpenses };
  }, [collections, goalId]);
}

function GoalSimulator() {
  const { collections } = useData();
  const [goalId, setGoalId] = useState<string>('');

  useEffect(() => {
    if (!goalId && collections.savings_goal.length > 0) setGoalId(collections.savings_goal[0].id);
  }, [collections.savings_goal, goalId]);

  const { goal, monthlyContribution, monthlyExpenses } = useGoalStats(goalId || collections.savings_goal[0]?.id);

  const projection = useMemo(() => {
    if (!goal) return null;
    return projectGoalScenarios({
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      monthlyContribution,
      monthlyExpenses,
    }) as any;
  }, [goal, monthlyContribution, monthlyExpenses]);

  if (!goal) {
    return (
      <Card className="sm-card sm-empty-card">
        <EmptyState
          icon={<Target size={32} />}
          title="Tu n’as pas encore d’objectif"
          subtitle="Crée d’abord un objectif d’épargne, puis reviens ici pour voir à quelle date tu y arriveras."
          action={<Link href="/savings" className="btn btn-sm"><Plus size={14} /> Créer un objectif</Link>}
        />
      </Card>
    );
  }

  const progress = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const labels = ['Si tu ne changes rien', 'Si tu dépenses 10 % de moins', 'Si tu dépenses 15 % de moins', 'Si tu dépenses 25 % de moins'];
  const colors = ['#6B7280', '#10B981', '#F59E0B', '#EF4444'];
  const reached = goal.currentAmount >= goal.targetAmount;

  return (
    <>
      {collections.savings_goal.length > 1 && (
        <Card className="sm-card sm-select-card">
          <Field label="Objectif à simuler">
            <select className="select" value={goal.id} onChange={(e) => setGoalId(e.target.value)}>
              {collections.savings_goal.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </Field>
        </Card>
      )}

      <section className="sm-hero">
        <div className="sm-hero-glow" aria-hidden="true" />
        <div className="sm-hero-top">
          <span className="sm-hero-icon" aria-hidden="true"><Target size={18} /></span>
          <span className="sm-hero-kicker">{goal.name}</span>
        </div>
        <div className="sm-hero-split">
          <div>
            <span className="sm-hero-mini-label">TU AS DÉJÀ</span>
            <strong>{formatAmount(goal.currentAmount)}</strong>
          </div>
          <div>
            <span className="sm-hero-mini-label">IL TE FAUT</span>
            <strong>{formatAmount(goal.targetAmount)}</strong>
          </div>
        </div>
        <div className="sm-hero-progress">
          <Progress value={progress} />
          <div className="sm-hero-progress-meta">
            <span>{Math.round(progress)} % atteint</span>
            <span>Encore {formatAmount(remaining)} à économiser</span>
          </div>
        </div>
      </section>

      <div className="sm-section-label">SI TU CONTINUES COMME ÇA…</div>

      {reached ? (
        <Card className="sm-card sm-message-card">
          <span className="sm-message-icon" aria-hidden="true"><Target size={18} /></span>
          <strong>Objectif déjà atteint. Bravo.</strong>
        </Card>
      ) : !projection || !projection.available ? (
        <Card className="sm-card">
          <SimHead icon={<Info size={17} />} title="Projection indisponible" />
          <div className="sm-note-box">
            <div>{(projection && projection.assumptions && projection.assumptions[0]) || 'Aucune date d’atteinte ne peut être estimée pour le moment.'}</div>
            <div className="assumption">
              Le simulateur utilise tes versements d’épargne des 3 derniers mois ({formatAmount(monthlyContribution)} / mois observés). Ajoute des contributions à cet objectif pour obtenir une projection.
            </div>
          </div>
        </Card>
      ) : (
        <>
          <div className="sm-scenarios">
            {(projection.scenarios || []).map((scenario: { months: number; estimatedDate: string; monthsSaved: number; monthlyContribution: number }, index: number) => (
              <Card key={index} className={`card scenario-card sm-scenario-card ${index === 0 ? 'active' : ''}`}>
                <div className="sm-scenario-top">
                  <span className="scenario-dot sm-scenario-dot" style={{ background: `${colors[index]}22`, color: colors[index] }}>
                    <TrendingUp size={18} />
                  </span>
                  <div className="sm-scenario-main">
                    <strong>{labels[index]}</strong>
                    {scenario.monthsSaved > 0 && (
                      <span className="sm-scenario-boost" style={{ color: colors[index] }}>{scenario.monthsSaved} mois plus tôt</span>
                    )}
                  </div>
                  <div className="sm-scenario-date">
                    <strong>{new Date(scenario.estimatedDate).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</strong>
                    <span>{scenario.months} mois · {formatAmount(scenario.monthlyContribution)} / mois</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Assumptions items={projection.assumptions} />
        </>
      )}

      <Card className="sm-card sm-info-card">
        <div className="sm-info-row">
          <span className="sm-info-icon" aria-hidden="true"><HelpCircle size={16} /></span>
          <div className="small">
            Le calcul part de tes chiffres réels : versements observés sur 3 mois ({formatAmount(monthlyContribution)} / mois) et dépenses mensuelles ({formatAmount(monthlyExpenses)} / mois). Aucune simulation ne modifie tes données.
          </div>
        </div>
      </Card>
    </>
  );
}

function PurchaseSimulator() {
  const { collections } = useData();
  const [amount, setAmount] = useState('');
  const [fundingSource, setFundingSource] = useState<'available' | 'savings' | 'auto'>('available');

  const balance = useMemo(() => getOpeningBalance(collections.transaction), [collections.transaction]);
  const settings = useMemo(() => getSettings(), []);
  const budget = typeof settings.monthlyBudget === 'number' && settings.monthlyBudget > 0 ? settings.monthlyBudget : null;
  const firstGoal = collections.savings_goal[0];
  const { monthlyContribution, monthlyExpenses } = useGoalStats(firstGoal?.id);
  const price = num(amount);

  const result = useMemo(() => {
    if (price <= 0) return null;
    return simulatePurchase({
      amount: price,
      balance,
      availableBudget: budget,
      currentSavings: firstGoal?.currentAmount || 0,
      goalTarget: firstGoal?.targetAmount || 0,
      goalName: firstGoal?.name || null,
      monthlyContribution,
      fundingSource,
    }) as any;
  }, [price, balance, budget, firstGoal, monthlyContribution, fundingSource]);

  const goalImpact = result?.goalImpact;

  return (
    <>
      <Card className="sm-card">
        <SimHead icon={<Wallet size={17} />} title="Vérifier avant d’acheter" subtitle="Est-ce que ton argent suffit et quel impact sur ton budget ?" />
        <Field label="Prix de l’achat (XAF)">
          <input className="input sm-amount-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="500000" />
        </Field>
        <Field label="Tu payes avec quoi ?">
          <div className="chip-row">
            <button type="button" className={`chip ${fundingSource === 'available' ? 'active' : ''}`} onClick={() => setFundingSource('available')}>Argent disponible</button>
            <button type="button" className={`chip ${fundingSource === 'savings' ? 'active' : ''}`} onClick={() => setFundingSource('savings')}>Épargne de l’objectif</button>
            <button type="button" className={`chip ${fundingSource === 'auto' ? 'active' : ''}`} onClick={() => setFundingSource('auto')}>Automatique</button>
          </div>
        </Field>
        <div className="sm-context-note">
          Solde disponible pris en compte : <strong>{formatAmount(balance)}</strong> · budget mensuel : <strong>{budget ? formatAmount(budget) : 'non fixé'}</strong> · dépenses mensuelles observées : <strong>{formatAmount(monthlyExpenses)}</strong>.
        </div>
      </Card>

      {!result && (
        <Card className="sm-card sm-placeholder-card">
          <div className="sim-placeholder">Entre le prix de l’achat pour voir s’il est finançable et son impact sur ton objectif d’épargne.</div>
        </Card>
      )}

      {result && (
        <>
          <HeroResult
            kicker={`SI TU ACHÈTES À ${formatAmount(result.amount)}`}
            value={result.balanceAfterFunding >= 0 ? 'Ton argent disponible suffit' : `Il te manque ${formatAmount(Math.abs(result.balanceAfterFunding))}`}
            sub={`Solde disponible après achat : ${formatAmount(result.balanceAfterFunding)} · avant : ${formatAmount(result.balanceBefore)}`}
          />

          <Card className="sm-card">
            <SimHead icon={<Calculator size={17} />} title="Impact sur ton budget mensuel" />
            {result.budgetImpactUnavailable ? (
              <div className="sm-muted-box">Aucun budget mensuel fixé. Ajoute-le dans Profil ou dans Mon budget pour mesurer l’impact.</div>
            ) : (
              <>
                <Row label="Part du budget mensuel" value={`${Math.round(result.budgetImpact.percentage)} %`} />
                <Row label="Reste du budget après achat" value={formatAmount(result.budgetImpact.remainingAfter)} />
                {result.budgetImpact.exceeded && (
                  <div className="sm-alert">
                    Cet achat dépasse ton budget du mois de {formatAmount(result.amount - result.budgetImpact.remainingBefore)}.
                  </div>
                )}
              </>
            )}
          </Card>

          {goalImpact && (
            <Card className="sm-card">
              <SimHead icon={<Target size={17} />} title={`Impact sur ton objectif ${result.goalName ? `« ${result.goalName} »` : 'd’épargne'}`} />
              {goalImpact.direct.affected ? (
                <>
                  <Row label="Retiré de l’épargne de l’objectif" value={formatAmount(goalImpact.direct.amountRemovedFromGoal)} />
                  {goalImpact.delayUnavailable ? (
                    <div className="sm-muted-box">Impossible de calculer le retard : aucun versement mensuel observé sur cet objectif.</div>
                  ) : (
                    <Row label="Objectif retardé de" value={`${goalImpact.monthsDelayed} mois`} strong />
                  )}
                  <Row label="Progression de l’objectif après achat" value={`${Math.round(goalImpact.goalProgressAfter || 0)} %`} />
                </>
              ) : (
                <div className="sm-muted-box">Cet achat ne touche pas l’épargne de ton objectif avec la source de paiement choisie.</div>
              )}
            </Card>
          )}

          <Card className="sm-card">
            <SimHead icon={<LightbulbIcon />} title="Tu pourrais plutôt" />
            <div className="sm-alt-list">
              {result.scenarios.map((scenario: any) => (
                <div key={scenario.name} className="sim-scenario sm-alt-row">
                  <div className="sm-alt-top">
                    <strong>{scenario.label}</strong>
                    <span className="mono-amount sm-alt-amount">{formatAmount(scenario.amount)}</span>
                  </div>
                  <div className="sm-alt-sub">
                    {scenario.name === 'wait_and_save'
                      ? (scenario.waitMonths === null
                        ? 'Aucun versement mensuel observé : impossible d’estimer le délai d’épargne.'
                        : `Dans ${scenario.waitMonths} mois en épargnant ce montant chaque mois (solde conservé : ${formatAmount(scenario.balanceAfter)}).`)
                      : `Solde disponible après achat : ${formatAmount(scenario.balanceAfter)}${scenario.monthsDelayed > 0 ? ` · objectif retardé de ${scenario.monthsDelayed} mois` : ''}`}
                  </div>
                </div>
              ))}
            </div>
            <Assumptions items={result.assumptions} />
          </Card>
        </>
      )}
    </>
  );
}

function LightbulbIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2Z" />
    </svg>
  );
}

function SavingsSimulator() {
  const [current, setCurrent] = useState('');
  const [monthly, setMonthly] = useState('');
  const [months, setMonths] = useState('12');

  const result = useMemo(
    () =>
      simulateSavings({
        currentSavings: num(current),
        monthlySavings: monthly === '' ? null : num(monthly),
        months: num(months) || 12,
        annualReturnRate: 0,
      }) as any,
    [current, monthly, months],
  );

  return (
    <>
      <Card className="sm-card">
        <SimHead icon={<PiggyBank size={17} />} title="Ton plan d’épargne" subtitle="Dis combien tu mets de côté chaque mois." />
        <div className="sm-form-grid">
          <Field label="Épargne déjà de côté (XAF)">
            <input className="input" inputMode="decimal" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Ce que tu mets de côté / mois (XAF)">
            <input className="input" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="15000" />
          </Field>
          <Field label="Sur combien de mois">
            <input className="input" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} placeholder="12" />
          </Field>
        </div>
      </Card>

      {!result.available ? (
        <Card className="sm-card sm-placeholder-card">
          <div className="sim-placeholder">{result.message || 'Renseigne combien tu veux mettre de côté chaque mois.'}</div>
        </Card>
      ) : (
        <>
          <HeroResult
            kicker={`DANS ${result.months} MOIS TU AURAS`}
            value={formatAmount(result.projectedEnding)}
            sub={`dont ${formatAmount(result.totalContributed)} versés et ${formatAmount(Math.max(0, result.growth))} de gains d’intérêts.`}
          />
          <Card className="sm-card">
            <SimHead icon={<TrendingUp size={17} />} title="Selon ta régularité" />
            <Row label="Si tu tiens à 80 %" value={formatAmount(result.scenarios[0].ending)} />
            <Row label="Si tu tiens le rythme" value={formatAmount(result.scenarios[1].ending)} strong />
            <Row label="Si tu forces à 120 %" value={formatAmount(result.scenarios[2].ending)} />
            <Row label="Épargne déjà de côté" value={formatAmount(result.currentSavings)} />
            <Row label="Versements sur la période" value={formatAmount(result.totalContributed)} />
            <Assumptions items={result.assumptions} />
          </Card>
        </>
      )}
    </>
  );
}

function DebtSimulator() {
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState('');
  const [rate, setRate] = useState('');
  const [income, setIncome] = useState('');

  const result = useMemo(
    () =>
      simulateDebt({
        debtAmount: num(amount),
        annualInterestRate: num(rate) / 100,
        monthlyPayment: num(payment),
        monthlyIncome: num(income),
        availableBudget: num(income) > 0 ? num(income) : null,
      }) as any,
    [amount, payment, rate, income],
  );

  const hasInput = num(amount) > 0 && num(payment) > 0;
  const accelerated = result.available && result.scenarios[1] ? result.scenarios[1] : null;
  const incomeValue = num(income);
  const remainingAfter = incomeValue > 0 ? incomeValue - num(payment) : null;

  const fillExample = () => {
    setAmount('100000');
    setPayment('10000');
    setRate('10');
    setIncome('50000');
  };

  return (
    <>
      <div className="sm-intro">
        <span className="sm-info-icon" aria-hidden="true"><HelpCircle size={17} /></span>
        <span className="small">Deux questions simples : en combien de temps je rembourse ? et combien ça me coûte en plus ? Réponds aux 3 étapes ci-dessous.</span>
        <button className="btn btn-sm btn-outline sm-example-btn" onClick={fillExample}>Essayer un exemple</button>
      </div>

      <Card className="sm-card">
        <div className="field sm-step-field">
          <div className="sm-step-label"><span className="step-badge">1</span><label>Combien tu dois au total ?</label></div>
          <div className="input-suffix">
            <input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="100000" />
            <span>XAF</span>
          </div>
        </div>
        <div className="field sm-step-field">
          <div className="sm-step-label"><span className="step-badge">2</span><label>Combien tu peux payer chaque mois ?</label></div>
          <div className="input-suffix">
            <input className="input" inputMode="numeric" value={payment} onChange={(e) => setPayment(e.target.value)} placeholder="10000" />
            <span>XAF</span>
          </div>
        </div>
        <div className="field sm-step-field">
          <div className="sm-step-label"><span className="step-badge">3</span><label>Intérêts demandés par le prêteur (par an)</label></div>
          <div className="input-suffix">
            <input className="input" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0" />
            <span>%</span>
          </div>
          <div className="assumption">Mets 0 si le prêteur ne demande aucun intérêt.</div>
        </div>
        <div className="field sm-step-field">
          <div className="sm-step-label"><span className="step-badge">+</span><label>Ton revenu mensuel (facultatif)</label></div>
          <div className="input-suffix">
            <input className="input" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="50000" />
            <span>XAF</span>
          </div>
        </div>
      </Card>

      {!hasInput ? (
        <Card className="sm-card sm-placeholder-card">
          <div className="sim-placeholder">Renseigne le montant de la dette et ce que tu peux payer chaque mois pour voir combien de temps ça prendra.</div>
        </Card>
      ) : !result.available ? (
        <Card className="sm-card sm-message-card">
          <span className="sm-message-icon is-warning" aria-hidden="true"><Info size={18} /></span>
          <div className="small">
            {result.reason === 'payment_below_interest'
              ? result.message || 'Ce remboursement ne couvre même pas les intérêts : il faut l’augmenter.'
              : 'Vérifie le montant de la dette et la mensualité.'}
          </div>
        </Card>
      ) : (
        <>
          <HeroResult
            kicker="TU REMBOURSES EN"
            value={`${result.months} mois`}
            sub={`Tu rembourses ${formatAmount(result.monthlyPayment || num(payment))} chaque mois · au total ${formatAmount(result.totalPaid)} payés, dont ${formatAmount(result.totalInterest)} d’intérêts.`}
          />

          <Card className="sm-card">
            <SimHead icon={<Calculator size={17} />} title="Où va ton argent" />
            <div className="split-bar sm-split-bar">
              <div style={{ width: `${result.totalPaid > 0 ? (result.debtAmount / result.totalPaid) * 100 : 100}%`, background: 'var(--primary)' }} />
              <div style={{ width: `${result.totalPaid > 0 ? (result.totalInterest / result.totalPaid) * 100 : 0}%`, background: 'var(--warning)' }} />
            </div>
            <div className="sm-split-legend">
              <span><i className="is-debt" /> Réduit ta dette</span>
              <span><i className="is-interest" /> Va aux intérêts</span>
            </div>
            <Row label="Réduit ta dette" value={formatAmount(result.debtAmount)} />
            <Row label="Va aux intérêts" value={formatAmount(result.totalInterest)} />
            {result.interestShare !== null && <Row label="Part d’intérêts dans le total" value={`${Math.round(result.interestShare)} %`} />}
            {accelerated && (
              <Row
                label={`Si tu payes ${Math.round(accelerated.monthlyPayment)} / mois (+20 %)`}
                value={`${accelerated.months} mois · ${formatAmount(accelerated.totalPaid)}`}
              />
            )}
            <Assumptions items={result.assumptions} />
          </Card>

          {incomeValue > 0 && (
            <Card className="sm-card">
              <SimHead icon={<Wallet size={17} />} title="Par rapport à ton revenu" />
              <Row label="Part de ton revenu prise par la mensualité" value={result.budgetImpact.percentage === null ? '—' : `${Math.round(result.budgetImpact.percentage)} %`} />
              <Row
                label="Ce qui te reste pour vivre chaque mois"
                value={remainingAfter === null ? '—' : formatAmount(remainingAfter)}
                strong
              />
              {result.budgetImpact.affordable === false && (
                <div className="sm-alert">
                  La mensualité dépasse ce que ton revenu permet de supporter.
                </div>
              )}
              <div className="assumption">Repère indicatif : une mensualité est souvent considérée comme lourde au-delà d’un tiers du revenu.</div>
            </Card>
          )}
        </>
      )}
    </>
  );
}

function InvestmentSimulator() {
  const [amount, setAmount] = useState('');
  const [ret, setRet] = useState('');
  const [variation, setVariation] = useState('');
  const [costs, setCosts] = useState('');
  const [years, setYears] = useState('3');

  const params = useMemo(
    () => ({
      initialInvestment: num(amount),
      expectedAnnualReturn: num(ret) / 100,
      annualReturnVariation: num(variation) / 100,
      annualCosts: num(costs),
      years: num(years) || 3,
    }),
    [amount, ret, variation, costs, years],
  );
  const result: any = useMemo(() => simulateInvestment(params), [params]);
  const monteCarlo = useMemo(
    () =>
      runMonteCarlo({
        initialValue: params.initialInvestment,
        expectedAnnualReturn: params.expectedAnnualReturn,
        annualVolatility: params.annualReturnVariation,
        annualCosts: params.annualCosts,
        years: params.years,
      }) as any,
    [params],
  );

  return (
    <>
      <Card className="sm-card">
        <SimHead icon={<TrendingUp size={17} />} title="Ton investissement" subtitle="Estime ce que ton argent pourrait valoir plus tard." />
        <Field label="Montant que tu places (XAF)">
          <input className="input sm-amount-input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="500000" />
          <div className="assumption">L’argent que tu mets dans l’investissement.</div>
        </Field>
        <div className="sm-form-grid is-2">
          <Field label="Gain possible par an (%)">
            <input className="input" inputMode="numeric" value={ret} onChange={(e) => setRet(e.target.value)} placeholder="12" />
            <div className="assumption">Ton estimation de ce que le projet pourrait rapporter en une année.</div>
          </Field>
          <Field label="Variation possible du gain (%)">
            <input className="input" inputMode="numeric" value={variation} onChange={(e) => setVariation(e.target.value)} placeholder="5" />
            <div className="assumption">Le gain réel peut être plus bas ou plus haut. Mets 5 pour tester un écart de 5 % autour de ton estimation.</div>
          </Field>
          <Field label="Frais annuels (XAF)">
            <input className="input" inputMode="numeric" value={costs} onChange={(e) => setCosts(e.target.value)} placeholder="0" />
            <div className="assumption">Ce que l’investissement te coûte chaque année (gestion, entretien…).</div>
          </Field>
          <Field label="Durée (ans)">
            <input className="input" inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value)} placeholder="3" />
            <div className="assumption">Pendant combien d’années tu laisses l’argent placé.</div>
          </Field>
        </div>
      </Card>

      {!result.available ? (
        <Card className="sm-card sm-placeholder-card">
          <div className="sim-placeholder">Entre le montant que tu places pour projeter sa valeur dans le temps.</div>
        </Card>
      ) : (
        <>
          <HeroResult
            kicker={`DANS ${result.years} ANS, TON ARGENT POURRAIT VALOIR`}
            value={formatAmount(result.scenarios[1].finalValue)}
            sub={`Gain estimé : ${formatAmount(result.scenarios[1].gain)} (${Math.round(result.scenarios[1].roi)} %) · montant placé : ${formatAmount(result.initialInvestment)}`}
          />

          <Card className="sm-card">
            <SimHead icon={<TrendingUp size={17} />} title="Selon la performance réelle" />
            <Row label="Si ça va moins bien" value={formatAmount(result.scenarios[0].finalValue)} />
            <Row label="Comme prévu" value={formatAmount(result.scenarios[1].finalValue)} strong />
            <Row label="Si ça va très bien" value={formatAmount(result.scenarios[2].finalValue)} />
            {result.scenarios[1].paybackYears !== null && (
              <Row label="Temps pour rembourser le capital placé" value={`${result.scenarios[1].paybackYears} ans`} />
            )}
            <Assumptions items={result.assumptions} />
          </Card>

          {monteCarlo.available && (
            <Card className="sm-card">
              <SimHead icon={<SparkIcon />} title="Et si le rendement variait chaque année ?" />
              <div className="sm-muted-box">
                {monteCarlo.iterations} scénarios simulés sur {monteCarlo.years} ans (graine fixe {monteCarlo.seed}, donc résultat reproductible).
              </div>
              <Row label="Résultat prudent (5 % des essais étaient plus bas)" value={formatAmount(monteCarlo.percentiles.p5)} />
              <Row label="Résultat du milieu (la moitié au-dessus, la moitié en dessous)" value={formatAmount(monteCarlo.percentiles.p50)} strong />
              <Row label="Résultat favorable (95 % des essais étaient plus bas)" value={formatAmount(monteCarlo.percentiles.p95)} />
              <Row label="Risque de perdre de l’argent" value={`${monteCarlo.lossProbability} %`} />
              <Assumptions items={monteCarlo.assumptions} />
            </Card>
          )}
        </>
      )}
    </>
  );
}

function SparkIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v4" /><path d="M12 17v4" /><path d="M3 12h4" /><path d="M17 12h4" /><path d="m5.6 5.6 2.8 2.8" /><path d="m15.6 15.6 2.8 2.8" /><path d="m18.4 5.6-2.8 2.8" /><path d="m8.4 15.6-2.8 2.8" />
    </svg>
  );
}

export default function SimulatorsPage() {
  return (
    <Suspense fallback={<div className="small muted">Chargement…</div>}>
      <SimulatorsContent />
    </Suspense>
  );
}
