/**
 * Moteurs de calcul déterministes portés depuis trivida-v2/src/engines/financialEngines.js.
 * Chaque résultat explique ses hypothèses et renvoie `available: false` + `reason`
 * quand les données manquent.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

const finite = (value: any) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const abs = (value: any) => Math.abs(finite(value));
const DAY_MS = 24 * 60 * 60 * 1000;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round = (value: number, decimals = 0) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export const classifyExpense = (transaction: any) => {
  const type = String(transaction?.type || '').toLowerCase();
  if (['revenu', 'revenue', 'income'].includes(type)) return { flow: 'income', expenseKind: null, inferred: false };
  if (!['depense', 'expense'].includes(type)) return { flow: 'other', expenseKind: null, inferred: false };

  const explicit = String(transaction?.expenseKind || transaction?.expenseType || '').toLowerCase();
  const validKinds = ['fixed', 'variable', 'exceptional', 'discretionary'];
  if (validKinds.includes(explicit)) return { flow: 'expense', expenseKind: explicit, inferred: false };
  if (transaction?.recurring === true) return { flow: 'expense', expenseKind: 'fixed', inferred: true };

  const category = String(transaction?.category || '').toLowerCase();
  const has = (list: string[]) => list.some((item) => category.includes(item));
  let expenseKind = 'unclassified';
  if (has(['loyer', 'électricité', 'electricite', 'eau', 'internet', 'forfait', 'salaire', 'assurance', 'impôt', 'impot', 'taxe', 'abonnement'])) expenseKind = 'fixed';
  else if (has(['restaurant', 'loisirs', 'shopping', 'divertissement', 'sortie', 'vacance'])) expenseKind = 'discretionary';
  else if (has(['courses', 'transport', 'carburant', 'santé', 'sante', 'téléphone', 'telephone', 'data', 'pharmacie', 'école', 'ecole'])) expenseKind = 'variable';
  return { flow: 'expense', expenseKind, inferred: true };
};

export const calculateBudget = ({
  income = 0,
  fixedCharges = 0,
  plannedExpenses = 0,
  savingsTarget = 0,
  debtPayments = 0,
  actualExpenses = 0,
  budgetLimit,
  categoryBudgets = [],
  actualByCategory = {},
}: any = {}) => {
  const totalIncome = abs(income);
  const allocations = abs(fixedCharges) + abs(plannedExpenses) + abs(savingsTarget) + abs(debtPayments);
  const plannedAvailable =
    budgetLimit !== undefined && budgetLimit !== null && Number.isFinite(Number(budgetLimit))
      ? finite(budgetLimit)
      : totalIncome - allocations;
  const categories = categoryBudgets.map(({ category, amount }: any) => {
    const planned = abs(amount);
    const actual = abs(actualByCategory[category]);
    return { category, planned, actual, remaining: planned - actual, variance: actual - planned };
  });
  const spent = abs(actualExpenses);
  return {
    currency: 'XAF',
    income: totalIncome,
    allocated: allocations,
    budgetLimit: plannedAvailable,
    plannedAvailable,
    actualExpenses: spent,
    remaining: plannedAvailable - spent,
    overBudget: spent > plannedAvailable,
    categories,
    assumptions: ['Les montants absents sont considérés comme 0.', 'Le budget disponible est calculé après les enveloppes renseignées.'],
  };
};

export const calculateVariance = ({ planned, actual }: any = {}) => {
  const plan = finite(planned);
  const real = finite(actual);
  const difference = real - plan;
  return {
    planned: plan,
    actual: real,
    difference,
    percentage: plan === 0 ? null : (difference / Math.abs(plan)) * 100,
    direction: difference === 0 ? 'on_plan' : difference > 0 ? 'above_plan' : 'below_plan',
    percentageUnavailable: plan === 0,
  };
};

const isIncomeFlow = (flow: any) => ['income', 'revenu', 'revenue'].includes(String(flow?.type || '').toLowerCase());

const inferVarianceCause = ({ current, previous }: any) => {
  if (!current || !previous) return { cause: null, reason: 'insufficient_history' };
  const ticketUp = current.averageTicket > 0 && previous.averageTicket > 0 ? (current.averageTicket - previous.averageTicket) / previous.averageTicket : null;
  const volumeUp = previous.count > 0 ? (current.count - previous.count) / previous.count : null;

  if (ticketUp !== null && Math.abs(ticketUp) >= 0.15) {
    return { cause: 'price', detail: `Panier moyen ${ticketUp > 0 ? 'en hausse' : 'en baisse'} de ${Math.abs(Math.round(ticketUp * 100))} %`, evidence: { ticketChange: ticketUp } };
  }
  if (volumeUp !== null && Math.abs(volumeUp) >= 0.2) {
    return { cause: 'quantity', detail: `${volumeUp > 0 ? 'Plus' : 'Moins'} d'achats (${current.count} contre ${previous.count})`, evidence: { volumeChange: volumeUp } };
  }
  if (ticketUp !== null) {
    return { cause: 'price', detail: `Panier moyen en variation de ${Math.round(ticketUp * 100)} %`, evidence: { ticketChange: ticketUp } };
  }
  if (volumeUp !== null) {
    return { cause: 'volume', detail: `Nombre d'achats en variation de ${Math.round(volumeUp * 100)} %`, evidence: { volumeChange: volumeUp } };
  }
  return { cause: null, reason: 'no_significant_change' };
};

export const analyzeSpendingVariance = ({
  plannedByCategory = {},
  actualByCategory = {},
  historyByCategory = {},
  budgetLimit = null,
  goalImpact = null,
}: any = {}) => {
  const planned = plannedByCategory || {};
  const actual = actualByCategory || {};
  const categories = [...new Set([...Object.keys(planned), ...Object.keys(actual)])].map((category) => {
    const hasPlan = planned[category] !== undefined && planned[category] !== null;
    const variance = calculateVariance({ planned: planned[category], actual: actual[category] });
    const history = historyByCategory?.[category] || {};
    const current = history.current;
    const previous = history.previous;
    const { cause, detail, reason, evidence }: any =
      variance.difference === 0 ? { cause: null, detail: null, reason: 'on_plan', evidence: null } : inferVarianceCause({ current, previous });
    return { category, hasPlan, ...variance, cause, causeDetail: detail, causeUnavailableReason: reason || null, evidence };
  });

  const totalPlanned = Object.values(planned).reduce((sum: number, value: any) => sum + abs(value), 0);
  const totalActual = Object.values(actual).reduce((sum: number, value: any) => sum + abs(value), 0);
  const overall = calculateVariance({ planned: totalPlanned, actual: totalActual });
  const hasLimit = budgetLimit !== undefined && budgetLimit !== null && Number.isFinite(Number(budgetLimit));
  const limit = hasLimit ? finite(budgetLimit) : null;
  const overBudget = limit !== null && totalActual > limit;
  const over = categories.filter((c) => c.difference > 0 && c.hasPlan).sort((a, b) => b.difference - a.difference);
  const under = categories.filter((c) => c.difference < 0 && c.hasPlan).sort((a, b) => a.difference - b.difference);
  const unbudgeted = categories.filter((c) => !c.hasPlan && abs(c.actual) > 0).sort((a, b) => b.actual - a.actual);

  return {
    available: true,
    currency: 'XAF',
    categories,
    overall,
    budgetLimit: limit,
    overBudget,
    remaining: limit === null ? null : limit - totalActual,
    topOverspends: over.slice(0, 3),
    topSavings: under.slice(0, 3),
    unbudgeted: unbudgeted.slice(0, 3),
    impact: {
      budget: limit === null ? null : { consumedPercentage: limit > 0 ? (totalActual / limit) * 100 : null },
      goals: goalImpact || null,
    },
    actions: [
      over.length > 0
        ? `Tu as dépassé « ${over[0].category} » de ${Math.round(over[0].difference)}.`
        : unbudgeted.length > 0
          ? `Tu as dépensé ${Math.round(unbudgeted[0].actual)} en « ${unbudgeted[0].category} » sans avoir fixé de limite.`
          : 'Rien à signaler : tu n’as pas dépassé.',
      limit !== null && overBudget ? `Il faudrait retirer ${Math.ceil(totalActual - limit)} de dépenses pour rester sous ta limite.` : null,
    ].filter(Boolean) as string[],
    assumptions: [
      'Les catégories sans budget déclaré ne sont pas considérées comme dépassées : seul l’écart chiffré est signalé.',
      'La cause d’un écart exige un historique suffisant ; en son absence, l’écart est affiché sans explication.',
    ],
  };
};

export const computeFinancialKpis = ({
  income = 0,
  expenses = 0,
  savings = 0,
  debts = 0,
  goalProgress = null,
  cashRunwayDays = null,
  budgetAccuracy = null,
  incomeStability = null,
  emergencyFundMonths = null,
  spendingVolatility = null,
}: any = {}) => {
  const revenue = abs(income);
  const spend = abs(expenses);
  const saved = abs(savings);
  const debt = abs(debts);
  const net = revenue - spend;
  const kpis = [
    { id: 'savings_rate', label: 'Part de tes revenus que tu gardes', value: revenue > 0 ? (saved / revenue) * 100 : null, unit: '%', unavailableReason: revenue > 0 ? null : 'no_income' },
    { id: 'expense_rate', label: 'Part de tes revenus que tu dépenses', value: revenue > 0 ? (spend / revenue) * 100 : null, unit: '%', unavailableReason: revenue > 0 ? null : 'no_income' },
    { id: 'debt_ratio', label: 'Part de tes revenus dépensés en dettes', value: revenue > 0 ? (debt / revenue) * 100 : null, unit: '%', unavailableReason: revenue > 0 ? null : 'no_income' },
    { id: 'budget_accuracy', label: 'À quelle tu as suivi ton budget', value: budgetAccuracy, unit: '%', unavailableReason: budgetAccuracy === null ? 'no_budget_comparison' : null },
    { id: 'goal_progress', label: 'Où tu en es de tes objectifs', value: goalProgress, unit: '%', unavailableReason: goalProgress === null ? 'no_goal' : null },
    { id: 'cash_runway', label: 'Jours que tu tiendrais sans revenu', value: cashRunwayDays, unit: ' jours', unavailableReason: cashRunwayDays === null ? 'no_recurring_expense' : null },
    { id: 'emergency_fund', label: 'Mois d’épargne que tu as gardés', value: emergencyFundMonths, unit: ' mois', unavailableReason: emergencyFundMonths === null ? 'missing_monthly_burn' : null },
    { id: 'income_stability', label: 'Si tes revenus changent chaque mois', value: incomeStability, unit: '%', unavailableReason: incomeStability === null ? 'insufficient_history' : null },
    { id: 'spending_volatility', label: 'Si tes dépenses changent beaucoup d’un mois à l’autre', value: spendingVolatility, unit: '%', unavailableReason: spendingVolatility === null ? 'insufficient_history' : null },
  ];
  return { available: true, currency: 'XAF', net, kpis, byId: kpis.reduce((acc: any, kpi) => ({ ...acc, [kpi.id]: kpi }), {}) };
};

export const computeFinancialHealthScore = ({
  kpis: _kpis,
  savingsRate = null,
  expenseRate = null,
  debtRatio: _debtRatio = null,
  emergencyFundMonths = null,
  budgetAccuracy = null,
}: any = {}) => {
  const components: any[] = [];
  const add = (id: string, label: string, ratio: number | null, weight: number, reason: string) => {
    if (ratio === null || !Number.isFinite(ratio)) {
      components.push({ id, label, score: null, weight, reason: reason || 'insufficient_data' });
      return;
    }
    components.push({ id, label, score: Math.round(Math.max(0, Math.min(1, ratio)) * 100), weight, reason: null });
  };
  add('savings', 'Épargne', savingsRate === null ? null : Math.max(0, Math.min(1, savingsRate / 30)), 35, 'no_income');
  add('expenses', 'Maîtrise des dépenses', expenseRate === null ? null : Math.max(0, Math.min(1, (100 - Math.min(100, expenseRate)) / 50)), 30, 'no_income');
  add('emergency', 'Fonds de secours', emergencyFundMonths === null ? null : Math.max(0, Math.min(1, emergencyFundMonths / 6)), 20, 'missing_monthly_burn');
  add('budget', 'Respect du budget', budgetAccuracy === null ? null : Math.max(0, Math.min(1, budgetAccuracy / 100)), 15, 'no_budget_comparison');

  const scored = components.filter((component) => component.score !== null);
  const totalWeight = scored.reduce((sum, component) => sum + component.weight, 0);
  const score = totalWeight > 0 ? Math.round(scored.reduce((sum, component) => sum + component.score * component.weight, 0) / totalWeight) : null;

  return {
    available: score !== null,
    label: 'Ta situation financière, sur 100',
    disclaimer: 'Indicateur interne Trivida, calculé sur tes données locales. Ce n’est pas un score de crédit bancaire.',
    score,
    components,
    coveredWeight: totalWeight,
    totalWeight: components.reduce((sum, component) => sum + component.weight, 0),
    unavailableReason: score === null ? 'insufficient_data' : null,
  };
};

export const detectSpendingAnomalies = ({ byCategory = {}, thresholdPercentage = 30, minimumBaseline = 1 }: any = {}) => {
  const anomalies: any[] = [];
  for (const [category, entry] of Object.entries(byCategory || {}) as [string, any][]) {
    const baseline = abs(entry.baseline);
    const current = abs(entry.current);
    if (baseline < minimumBaseline) continue;
    const change = (current - baseline) / baseline;
    if (Math.abs(change * 100) < thresholdPercentage) continue;
    anomalies.push({
      category,
      current,
      baseline,
      changePercentage: change * 100,
      direction: change > 0 ? 'above_baseline' : 'below_baseline',
      message:
        change > 0
          ? `Tes dépenses de ${category} sont ${Math.round(change * 100)} % au-dessus de ta moyenne habituelle.`
          : `Tes dépenses de ${category} sont ${Math.round(Math.abs(change) * 100)} % en dessous de ta moyenne habituelle.`,
    });
  }
  return {
    available: anomalies.length > 0,
    anomalies: anomalies.sort((a, b) => Math.abs(b.changePercentage) - Math.abs(a.changePercentage)),
    assumptions:
      anomalies.length > 0
        ? [`Seuil de détection : ${thresholdPercentage} % d’écart par rapport à ta propre base.`]
        : ['Aucun écart notable par rapport à ton historique sur la période analysée.'],
  };
};

const civilDay = (value: number) => {
  const d = new Date(value);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;
};

const addMonthsCivil = (dayNumber: number, count: number) => {
  const d = new Date(dayNumber * DAY_MS);
  const anchorDay = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + count);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(anchorDay, lastDay));
  return d.getTime() / DAY_MS;
};

const addYearsCivil = (dayNumber: number, count: number) => {
  const d = new Date(dayNumber * DAY_MS);
  const anchorDay = d.getUTCDate();
  const anchorMonth = d.getUTCMonth();
  d.setUTCDate(1);
  d.setUTCFullYear(d.getUTCFullYear() + count);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), anchorMonth + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(anchorDay, lastDay));
  return d.getTime() / DAY_MS;
};

const occursOn = (flow: any, dayNumber: number) => {
  const anchor = new Date(flow.nextDate);
  if (!Number.isFinite(anchor.getTime())) return false;
  const anchorDay = civilDay(anchor.getTime());
  if (dayNumber < anchorDay) return false;

  const frequency = String(flow.frequency || '').toLowerCase();
  if (frequency === 'daily' || frequency === 'quotidien') return true;
  if (frequency === 'weekly' || frequency === 'hebdomadaire') return (dayNumber - anchorDay) % 7 === 0;
  if (frequency === 'monthly' || frequency === 'mensuel') {
    const anchorMonthIndex = anchor.getUTCFullYear() * 12 + anchor.getUTCMonth();
    const target = new Date(dayNumber * DAY_MS);
    const currentMonthIndex = target.getUTCFullYear() * 12 + target.getUTCMonth();
    return dayNumber === addMonthsCivil(anchorDay, currentMonthIndex - anchorMonthIndex);
  }
  if (frequency === 'yearly' || frequency === 'annuel') {
    return dayNumber === addYearsCivil(anchorDay, new Date(dayNumber * DAY_MS).getUTCFullYear() - anchor.getUTCFullYear());
  }
  return false;
};

export const forecastCash = ({ openingBalance, recurringFlows = [], futureEvents = [], horizonDays = 30, asOf = Date.now() }: any = {}) => {
  if (openingBalance === undefined || openingBalance === null || !Number.isFinite(Number(openingBalance))) {
    return { available: false, reason: 'missing_opening_balance', points: [], assumptions: [] };
  }
  const validFlows = (Array.isArray(recurringFlows) ? recurringFlows : []).filter((flow: any) => flow && Number.isFinite(new Date(flow.nextDate).getTime()));
  const normalizedEvents = (Array.isArray(futureEvents) ? futureEvents : [])
    .filter((event: any) => event && Number.isFinite(new Date(event.date).getTime()))
    .map((event: any) => ({ ...event, amount: finite(event.amount) }));

  if (validFlows.length === 0 && normalizedEvents.length === 0) {
    return {
      available: false,
      reason: 'no_recurring_flow',
      points: [],
      assumptions: ['Aucun revenu ni charge récurrente n’est enregistré : la trésorerie future ne peut pas être estimée.'],
    };
  }

  const horizon = Math.max(1, Math.min(90, Math.floor(finite(horizonDays)) || 30));
  const startDay = civilDay(asOf);
  const points: { date: string; balance: number }[] = [];
  let balance = finite(openingBalance);
  let firstShortfallDate: string | null = null;
  let shortfallDays = 0;

  for (let day = 0; day < horizon; day += 1) {
    const dayNumber = startDay + day;
    const date = new Date(dayNumber * DAY_MS);
    normalizedEvents
      .filter((event: any) => civilDay(event.date) === dayNumber)
      .forEach((event: any) => {
        balance += event.amount;
      });
    validFlows
      .filter((flow: any) => occursOn(flow, dayNumber))
      .forEach((flow: any) => {
        balance += isIncomeFlow(flow) ? abs(flow.amount) : -abs(flow.amount);
      });

    if (balance < 0) {
      shortfallDays += 1;
      if (firstShortfallDate === null) firstShortfallDate = date.toISOString().slice(0, 10);
    }
    points.push({ date: date.toISOString().slice(0, 10), balance });
  }

  const dailyBurn = validFlows
    .filter((flow: any) => !isIncomeFlow(flow))
    .reduce((sum: number, flow: any) => {
      const frequency = String(flow.frequency || '').toLowerCase();
      const perPeriod =
        frequency === 'daily' || frequency === 'quotidien'
          ? 1
          : frequency === 'weekly' || frequency === 'hebdomadaire'
            ? 7
            : frequency === 'monthly' || frequency === 'mensuel'
              ? 30
              : frequency === 'yearly' || frequency === 'annuel'
                ? 365
                : 0;
      return sum + (perPeriod ? abs(flow.amount) / perPeriod : 0);
    }, 0);
  const projectedEndingBalance = points[points.length - 1]?.balance ?? finite(openingBalance);
  const rawRunway = dailyBurn > 0 ? Math.max(0, Math.floor(finite(openingBalance) / dailyBurn)) : null;

  return {
    available: true,
    currency: 'XAF',
    openingBalance: finite(openingBalance),
    horizonDays: horizon,
    points,
    projectedEndingBalance,
    firstShortfallDate,
    shortfallDays,
    tension: firstShortfallDate ? { startDate: firstShortfallDate, days: shortfallDays } : null,
    trend: projectedEndingBalance > finite(openingBalance) ? 'up' : projectedEndingBalance < finite(openingBalance) ? 'down' : 'flat',
    cashRunwayDays: rawRunway === null ? null : Math.min(rawRunway, horizon),
    cashRunwayExceedsHorizon: rawRunway !== null && rawRunway > horizon,
    evidence: { recurringFlowCount: validFlows.length, futureEventCount: normalizedEvents.length, dailyBurn, historyDays: horizon },
    assumptions: [
      'Les montants récurrents sont appliqués une seule fois par période, à la date anniversaire de la première occurrence.',
      'Aucune tendance historique ni saisonnalité n’est extrapolée.',
    ],
  };
};

export const calculateGoalImpact = ({
  purchaseAmount,
  currentSavings = 0,
  targetAmount = 0,
  monthlyContribution = 0,
  fundingSource = 'available',
  availableCash = null,
}: any = {}) => {
  const purchase = abs(purchaseAmount);
  const savings = abs(currentSavings);
  const target = abs(targetAmount);
  const monthly = abs(monthlyContribution);
  const cashKnown = availableCash !== null && availableCash !== undefined && Number.isFinite(Number(availableCash));
  const cash = cashKnown ? abs(availableCash) : null;

  const normalizedSource = ['available', 'savings', 'auto'].includes(fundingSource) ? fundingSource : 'available';
  let fromSavings = 0;
  let fromAvailable = purchase;
  if (normalizedSource === 'savings') {
    fromSavings = purchase;
    fromAvailable = 0;
  } else if (normalizedSource === 'auto') {
    fromAvailable = cash === null ? 0 : Math.min(cash, purchase);
    fromSavings = purchase - fromAvailable;
  }

  const savingsAfter = Math.max(0, savings - fromSavings);
  const remainingBefore = Math.max(0, target - savings);
  const remainingAfter = Math.max(0, target - savingsAfter);
  const monthsBefore = monthly > 0 ? Math.ceil(remainingBefore / monthly) : 0;
  const monthsAfter = monthly > 0 ? Math.ceil(remainingAfter / monthly) : 0;
  const monthsDelayed = fromSavings > 0 && monthly > 0 ? Math.max(0, monthsAfter - monthsBefore) : 0;
  const monthsIfSavedInstead = monthly > 0 ? Math.ceil(purchase / monthly) : null;

  return {
    purchaseAmount: purchase,
    fundingSource: normalizedSource,
    fundingResolved: { fromAvailable, fromSavings, fullyFunded: fromSavings <= savings, availableCashKnown: cashKnown },
    savingsBefore: savings,
    savingsAfter,
    goalTarget: target,
    goalProgressBefore: target > 0 ? Math.min(100, (savings / target) * 100) : null,
    goalProgressAfter: target > 0 ? Math.min(100, (savingsAfter / target) * 100) : null,
    direct: { affected: fromSavings > 0, amountRemovedFromGoal: fromSavings, monthsDelayed, delayDays: monthsDelayed * 30, delayUnavailable: fromSavings > 0 && monthly <= 0 },
    capacity: {
      amountNotSaved: purchase,
      monthsIfSavedInstead,
      delayDaysIfSavedInstead: monthsIfSavedInstead === null ? null : monthsIfSavedInstead * 30,
      monthlyContributionSmallerThanPurchase: monthly > 0 && monthly < purchase,
    },
    monthsDelayed,
    delayUnavailable: fromSavings > 0 && monthly <= 0,
  };
};

export const projectGoalScenarios = ({ targetAmount, currentAmount, monthlyContribution, monthlyExpenses = 0, reductionRates = [0, 0.1, 0.15, 0.25], asOf = Date.now() }: any = {}) => {
  const target = abs(targetAmount);
  const current = abs(currentAmount);
  const contribution = abs(monthlyContribution);
  if (target <= current) return { available: true, reason: 'goal_reached', scenarios: [], assumptions: [] };
  if (contribution <= 0) {
    return {
      available: false,
      reason: 'insufficient_savings_history',
      scenarios: [],
      assumptions: ['Aucun versement exploitable sur la période observée : aucune date d’atteinte ne peut être estimée.'],
    };
  }
  const remaining = target - current;
  const baseMonths = Math.ceil(remaining / contribution);
  const scenarios = reductionRates.map((rate: number) => {
    const pct = Math.max(0, Math.min(1, finite(rate)));
    const monthlySaving = contribution + abs(monthlyExpenses) * pct;
    const months = Math.ceil(remaining / monthlySaving);
    const date = new Date(asOf);
    date.setMonth(date.getMonth() + months);
    return { reductionRate: pct, monthlyContribution: monthlySaving, months, monthsSaved: Math.max(0, baseMonths - months), estimatedDate: date.toISOString().slice(0, 10) };
  });
  return {
    available: true,
    remaining,
    baseMonths,
    monthsSavedBest: Math.max(...scenarios.map((item: any) => item.monthsSaved)),
    scenarios,
    assumptions: ['Le rythme d’épargne observé est supposé se poursuivre sans interruption.', 'Les réductions s’appliquent aux dépenses mensuelles observées, sans saisonnalité.'],
  };
};

export const simulatePurchase = ({
  amount,
  balance,
  availableBudget = null,
  currentSavings = 0,
  goalTarget = 0,
  goalName = null,
  monthlyContribution = 0,
  fundingSource = 'available',
}: any = {}) => {
  const price = abs(amount);
  const cash = finite(balance);
  const budget = Number.isFinite(Number(availableBudget)) && Number(availableBudget) > 0 ? finite(availableBudget) : null;
  const monthly = abs(monthlyContribution);
  const goalImpact = calculateGoalImpact({ purchaseAmount: price, currentSavings, targetAmount: goalTarget, monthlyContribution: monthly, fundingSource, availableCash: cash });
  const goalImpactCheaper = calculateGoalImpact({ purchaseAmount: price * 0.8, currentSavings, targetAmount: goalTarget, monthlyContribution: monthly, fundingSource, availableCash: cash });

  const cheaperPrice = Math.round(price * 0.8);
  const waitMonths = monthly > 0 ? Math.ceil(price / monthly) : null;

  return {
    decision: 'purchase',
    currency: 'XAF',
    amount: price,
    goalName,
    balanceBefore: cash,
    balanceAfter: cash - price,
    balanceAfterFunding: cash - goalImpact.fundingResolved.fromAvailable,
    budgetImpact: {
      remainingBefore: budget,
      remainingAfter: budget === null ? null : budget - price,
      percentage: budget === null ? null : (price / budget) * 100,
      exceeded: budget !== null && price > budget,
    },
    budgetImpactPercentage: budget === null ? null : (price / budget) * 100,
    budgetImpactUnavailable: budget === null,
    goalImpact,
    scenarios: [
      { name: 'buy_now', label: 'Acheter maintenant', amount: price, balanceAfter: cash - goalImpact.fundingResolved.fromAvailable, monthsDelayed: goalImpact.monthsDelayed, delayDays: goalImpact.direct.delayDays },
      { name: 'wait_and_save', label: 'Reporter en épargnant', amount: price, balanceAfter: cash, waitMonths, affordable: waitMonths === null ? null : monthly * waitMonths >= price, monthsDelayed: 0, delayDays: 0 },
      { name: 'buy_20_percent_cheaper', label: 'Acheter 20 % moins cher', amount: cheaperPrice, balanceAfter: cash - goalImpactCheaper.fundingResolved.fromAvailable, monthsDelayed: goalImpactCheaper.monthsDelayed, delayDays: goalImpactCheaper.direct.delayDays },
    ],
    assumptions: [
      'Le scénario « reporter » suppose un rythme d’épargne identique chaque mois et ne prévoit aucun revenu supplémentaire.',
      'Le prix réduit est une hypothèse de négociation, pas une offre disponible.',
      fundingSource === 'auto'
        ? 'L’achat est supposé prélevé sur le disponible ; la cagnotte ne complète qu’en cas d’insuffisance.'
        : fundingSource === 'savings'
          ? 'L’achat est supposé prélevé sur l’épargne affectée à l’objectif.'
          : 'L’achat est supposé prélevé sur le disponible : la cagnotte n’est pas débitée.',
    ],
  };
};

function payback(initial: number, annualNet: number) {
  if (annualNet <= 0) return null;
  return Math.round((initial / annualNet) * 10) / 10;
}

export const simulateInvestment = ({
  initialInvestment = 0,
  expectedAnnualReturn = 0,
  annualReturnVariation = 0,
  annualCosts = 0,
  years = 3,
  financingCostRate = 0,
}: any = {}) => {
  const initial = abs(initialInvestment);
  const base = abs(expectedAnnualReturn);
  const variation = abs(annualReturnVariation);
  const costs = abs(annualCosts);
  const duration = Math.max(1, Math.floor(finite(years)) || 1);
  const financing = abs(financingCostRate);
  if (initial <= 0) return { available: false, reason: 'missing_investment_amount' };

  const build = (label: string, annualReturn: number) => {
    let value = initial;
    const trajectory = [value];
    for (let year = 0; year < duration; year += 1) {
      value = value * (1 + annualReturn) - costs;
      trajectory.push(value);
    }
    const gain = value - initial;
    const annualNetCashFlow = initial * annualReturn - costs - initial * financing;
    return { name: label, annualReturnRate: annualReturn * 100, finalValue: value, gain, roi: (gain / initial) * 100, trajectory, paybackYears: payback(initial, annualNetCashFlow) };
  };

  const scenarios = [build('prudent', Math.max(0, base - variation)), build('central', base), build('favorable', base + variation)];
  return {
    available: true,
    initialInvestment: initial,
    years: duration,
    scenarios,
    best: scenarios[2],
    worst: scenarios[0],
    assumptions: [
      'Les rendements sont supposés composés annuellement et constants sur la période.',
      financing > 0 ? `Un coût de financement annuel de ${financing * 100} % est appliqué sur le capital immobilisé.` : 'Aucun coût de financement n’est appliqué.',
    ],
  };
};

export const optimizeSpending = ({ categories = [], reductionRate = 0.15, minimumMonthly = 0 }: any = {}) => {
  const rate = clamp(finite(reductionRate) || 0.15, 0.01, 1);
  const opportunities = (Array.isArray(categories) ? categories : [])
    .map((entry: any) => ({
      category: entry.category || entry.name || 'Sans nom',
      monthly: abs(entry.monthly ?? entry.amount),
      kind: String(entry.kind || entry.expenseKind || '').toLowerCase(),
      patternShare: entry.patternShare ?? null,
      patternLabel: entry.patternLabel || null,
    }))
    .filter((entry: any) => entry.monthly >= finite(minimumMonthly) && entry.monthly > 0)
    .filter((entry: any) => entry.kind !== 'fixed')
    .sort((a: any, b: any) => b.monthly - a.monthly);

  if (opportunities.length === 0) return { available: false, reason: 'no_optimizable_spending', opportunities: [], assumptions: [] };
  const detailed = opportunities.map((entry: any) => {
    const potentialSaving = entry.monthly * rate;
    return {
      category: entry.category,
      monthly: round(entry.monthly, 0),
      reductionRate: rate,
      potentialSaving: round(potentialSaving, 0),
      annualSaving: round(potentialSaving * 12, 0),
      pattern: null,
      message: `En réduisant ${entry.category} de ${Math.round(rate * 100)} %, tu économiserais environ ${Math.round(potentialSaving)} /mois.`,
    };
  });
  const totalMonthlySaving = detailed.reduce((sum: number, entry: any) => sum + entry.potentialSaving, 0);
  return {
    available: true,
    currency: 'XAF',
    reductionRate: rate,
    opportunities: detailed,
    topOpportunity: detailed[0],
    totalMonthlySaving: round(totalMonthlySaving, 0),
    totalAnnualSaving: round(totalMonthlySaving * 12, 0),
    assumptions: [
      'Les économies sont des estimations basées sur ton historique ; elles ne sont pas garanties.',
      'Seules les dépenses non fixes sont proposées : un loyer ne se « réduit » pas comme un loisir.',
    ],
  };
};

export const simulateDebt = ({ debtAmount = 0, annualInterestRate = 0, monthlyPayment = 0, monthlyIncome = 0, availableBudget = null, accelerationRate = 0.2 }: any = {}) => {
  const principal = abs(debtAmount);
  if (principal <= 0) return { available: false, reason: 'missing_debt_amount' };
  const payment = abs(monthlyPayment);
  if (payment <= 0) return { available: false, reason: 'missing_monthly_payment' };
  const monthlyRate = abs(annualInterestRate) / 12;
  const income = abs(monthlyIncome);
  const budget = availableBudget !== null && availableBudget !== undefined && Number.isFinite(Number(availableBudget)) ? abs(availableBudget) : null;

  const build = (label: string, monthly: number) => {
    let balance = principal;
    let totalInterest = 0;
    let months = 0;
    const schedule: any[] = [];
    while (balance > 0.5 && months < 600) {
      const interest = balance * monthlyRate;
      const principalPaid = monthly - interest;
      if (principalPaid <= 0) return null;
      balance -= principalPaid;
      totalInterest += interest;
      months += 1;
      schedule.push({ month: months, interest: round(interest, 0), principal: round(principalPaid, 0), balance: round(Math.max(0, balance), 0) });
    }
    return { name: label, monthlyPayment: round(monthly, 0), months, totalPaid: round(principal + totalInterest, 0), totalInterest: round(totalInterest, 0), schedule };
  };

  const base = build('current', payment);
  if (!base) {
    return { available: false, reason: 'payment_below_interest', monthlyPayment: payment, message: 'Ce remboursement ne couvre même pas les intérêts : il faut l’augmenter.' };
  }
  const accelerated = build('accelerated', payment * (1 + clamp(finite(accelerationRate) || 0.2, 0.01, 2)));

  return {
    available: true,
    currency: 'XAF',
    debtAmount: round(principal, 0),
    monthlyRate,
    scenarios: [base, accelerated].filter(Boolean),
    months: base.months,
    totalPaid: base.totalPaid,
    totalInterest: base.totalInterest,
    interestShare: base.totalPaid > 0 ? (base.totalInterest / base.totalPaid) * 100 : null,
    budgetImpact: {
      percentage: income > 0 ? (payment / income) * 100 : null,
      remainingAfterPayment: budget === null ? null : budget - payment,
      affordable: budget === null ? null : payment <= budget,
    },
    assumptions: ['Le remboursement est supposé constant jusqu’au solde ; aucun frais de dossier n’est ajouté.', 'Le taux est appliqué sur le capital restant, mensualité par mensualité.'],
  };
};

export const simulateSavings = ({ currentSavings = 0, monthlySavings = null, expectedMonthlyIncome = null, plannedMonthlyExpenses = null, months = 12, annualReturnRate = 0 }: any = {}) => {
  const horizon = clamp(Math.floor(finite(months)) || 12, 1, 120);
  const current = abs(currentSavings);
  let monthly: number | null = monthlySavings === null || monthlySavings === undefined ? null : finite(monthlySavings);
  if (monthly === null && expectedMonthlyIncome !== null && plannedMonthlyExpenses !== null) {
    monthly = finite(expectedMonthlyIncome) - finite(plannedMonthlyExpenses);
  }
  if (monthly === null) return { available: false, reason: 'missing_monthly_savings', message: 'Renseigne combien tu mets de côté par mois pour projeter ton épargne.' };
  if (monthly === 0 && current <= 0) return { available: false, reason: 'no_savings_flow', message: 'Sans épargne de départ ni versement mensuel, il n’y a rien à projeter.' };
  const rate = abs(annualReturnRate) / 12;
  const build = (adjust: number) => {
    let value = current;
    const points: any[] = [];
    for (let month = 1; month <= horizon; month += 1) {
      value = value * (1 + rate) + monthly * adjust;
      points.push({ month, value: round(value, 0) });
    }
    return { points, ending: round(value, 0), contributed: round(monthly * adjust * horizon, 0) };
  };
  const central = build(1);
  const prudent = build(0.8);
  const favorable = build(1.2);
  return {
    available: true,
    currency: 'XAF',
    months: horizon,
    monthlySavings: round(monthly, 0),
    currentSavings: round(current, 0),
    projectedEnding: central.ending,
    totalContributed: central.contributed,
    growth: round(central.ending - current - central.contributed, 0),
    scenarios: [
      { name: 'prudent', ending: prudent.ending, points: prudent.points },
      { name: 'central', ending: central.ending, points: central.points },
      { name: 'favorable', ending: favorable.ending, points: favorable.points },
    ],
    assumptions: ['L’épargne mensuelle est supposée régulière sur toute la période.', 'Les scénarios prudent/favorable font varier à ±20 % l’effort d’épargne mensuel.'],
  };
};

const seriesMean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);

const mulberry32 = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const normalRandom = (random: () => number) => {
  const u = Math.max(1e-9, random());
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

export const runMonteCarlo = ({ initialValue = 0, expectedAnnualReturn = 0, annualVolatility = 0, annualCosts = 0, years = 3, iterations = 1000, seed = 42 }: any = {}) => {
  const initial = abs(initialValue);
  if (initial <= 0) return { available: false, reason: 'missing_initial_value' };
  const rounds = clamp(Math.floor(finite(iterations)) || 1000, 100, 10000);
  const duration = clamp(Math.floor(finite(years)) || 3, 1, 40);
  const mean = finite(expectedAnnualReturn);
  const volatility = abs(annualVolatility);
  const costs = abs(annualCosts);
  const random = mulberry32(seed);
  const outcomes: number[] = [];
  for (let i = 0; i < rounds; i += 1) {
    let value = initial;
    for (let year = 0; year < duration; year += 1) {
      value = value * (1 + (mean + volatility * normalRandom(random))) - costs;
    }
    outcomes.push(value);
  }
  outcomes.sort((a, b) => a - b);
  const percentile = (p: number) => outcomes[clamp(Math.floor(p * outcomes.length), 0, outcomes.length - 1)];
  return {
    available: true,
    currency: 'XAF',
    iterations: rounds,
    years: duration,
    initialValue: round(initial, 0),
    meanOutcome: round(seriesMean(outcomes), 0),
    percentiles: { p5: round(percentile(0.05), 0), p50: round(percentile(0.5), 0), p95: round(percentile(0.95), 0) },
    bestCase: round(outcomes[outcomes.length - 1], 0),
    worstCase: round(outcomes[0], 0),
    lossProbability: round((outcomes.filter((value) => value < initial).length / outcomes.length) * 100, 1),
    seed,
    assumptions: [
      'Rendements tirés aléatoirement autour de la moyenne avec la volatilité saisie ; ce sont des scénarios, pas des certitudes.',
      `Graine fixe (${seed}) : le résultat est reproductible.`,
    ],
  };
};

export { isIncomeFlow, DAY_MS };
