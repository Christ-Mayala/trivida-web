'use client';

/**
 * Assistant Trivida (écran IA web).
 * Repris de trivida-v2/src/context/AIContext.js + AIChatScreen.js :
 * mêmes routes API (/ai/chat, /ai/conversations), même résumé financier anonymisé,
 * mêmes règles de calcul et mêmes garde-fous. Aucun nom de fournisseur ni de modèle
 * n'est affiché à l'utilisateur.
 */

import { authenticatedFetch } from './api';
import { storage } from './storage';
import { getStoredApiKey } from './preferences';
import { getSettings } from './settings';
import type { Collections } from './sync';
import {
  analyzeSpendingVariance,
  calculateBudget,
  classifyExpense,
  computeFinancialHealthScore,
  computeFinancialKpis,
  detectSpendingAnomalies,
} from './engines';

export interface ChatMessage {
  id: string;
  text: string;
  isBot: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  date: string;
  remoteCopy?: boolean;
  deletedRemoteCopy?: boolean;
}

const THREADS_KEY = 'chat_threads'; // préfixé trivida_ → trivida_chat_threads, clé du mobile

// ─── Pays et TVA (repris de trivida-v2/src/utils/vatRates.js) ───────────────
interface VatCountry {
  code: string;
  name: string;
  rate: number;
  totalRate?: number;
  currency: string | null;
  breakdown?: string;
}

const VAT_COUNTRIES: VatCountry[] = [
  { code: 'AO', name: 'Angola', rate: 14, currency: 'AOA' },
  { code: 'DZ', name: 'Algérie', rate: 19, currency: 'DZD' },
  { code: 'BF', name: 'Burkina Faso', rate: 18, currency: 'XOF' },
  { code: 'BJ', name: 'Bénin', rate: 18, currency: 'XOF' },
  { code: 'BW', name: 'Botswana', rate: 14, currency: 'BWP' },
  { code: 'CD', name: 'Congo (Kinshasa)', rate: 16, currency: 'CDF' },
  { code: 'CF', name: 'République centrafricaine', rate: 19, currency: 'XAF' },
  { code: 'CG', name: 'Congo (Brazzaville)', rate: 18, totalRate: 18.9, currency: 'XAF', breakdown: 'TVA 18 % + 5 % de centimes' },
  { code: 'CI', name: "Côte d'Ivoire", rate: 18, currency: 'XOF' },
  { code: 'CM', name: 'Cameroun', rate: 19.25, currency: 'XAF', breakdown: 'TVA 17,5 % + 10 % de centimes' },
  { code: 'EG', name: 'Égypte', rate: 14, currency: 'EGP' },
  { code: 'SZ', name: 'Eswatini', rate: 15, currency: 'SZL' },
  { code: 'ET', name: 'Éthiopie', rate: 15, currency: 'ETB' },
  { code: 'GA', name: 'Gabon', rate: 18, currency: 'XAF' },
  { code: 'GH', name: 'Ghana', rate: 15, currency: 'GHS' },
  { code: 'GQ', name: 'Guinée équatoriale', rate: 15, currency: 'XAF' },
  { code: 'KE', name: 'Kenya', rate: 16, currency: 'KES' },
  { code: 'LS', name: 'Lesotho', rate: 15, currency: 'LSL' },
  { code: 'MA', name: 'Maroc', rate: 20, currency: 'MAD' },
  { code: 'ML', name: 'Mali', rate: 18, currency: 'XOF' },
  { code: 'MU', name: 'Maurice', rate: 15, currency: 'MUR' },
  { code: 'MZ', name: 'Mozambique', rate: 16, currency: 'MZN' },
  { code: 'NA', name: 'Namibie', rate: 15, currency: 'NAD' },
  { code: 'NE', name: 'Niger', rate: 19, currency: 'XOF' },
  { code: 'NG', name: 'Nigeria', rate: 7.5, currency: 'NGN' },
  { code: 'RW', name: 'Rwanda', rate: 18, currency: 'RWF' },
  { code: 'SN', name: 'Sénégal', rate: 18, currency: 'XOF' },
  { code: 'ZA', name: 'Afrique du Sud', rate: 15, currency: 'ZAR' },
  { code: 'TD', name: 'Tchad', rate: 17.5, currency: 'XAF' },
  { code: 'TG', name: 'Togo', rate: 18, currency: 'XOF' },
  { code: 'TN', name: 'Tunisie', rate: 19, currency: 'TND' },
  { code: 'TZ', name: 'Tanzanie', rate: 18, currency: 'TZS' },
  { code: 'UG', name: 'Ouganda', rate: 18, currency: 'UGX' },
  { code: 'ZM', name: 'Zambie', rate: 16, currency: 'ZMW' },
  { code: 'OTHER', name: 'Autre pays', rate: 0, currency: null },
];

const getVatCountry = (code?: string | null) =>
  VAT_COUNTRIES.find((c) => c.code === code) || VAT_COUNTRIES.find((c) => c.code === 'CG')!;

const currencyFor = (country: VatCountry) => country.currency || 'XAF';

// ─── Anonymisation (identique au mobile) ────────────────────────────────────
const redactSensitiveInfo = (text: string) => {
  if (typeof text !== 'string') return text;
  let redacted = text.replace(/(\+242|00242|0)\s?[0-9]\d\s?\d{3}\s?\d{2}\s?\d{2}/g, '[NUMÉRO]');
  redacted = redacted.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]');
  return redacted;
};

const categoryLabel = (name: string) => redactSensitiveInfo(name || 'Autre').replace(/\d+/g, '…').slice(0, 36);
const toAmountBracket = (amount: number, currency = 'XAF') => {
  if (!amount || amount <= 0) return `0 ${currency}`;
  if (amount < 5000) return `~${Math.round(amount / 1000)}k ${currency}`;
  if (amount < 50000) return `~${Math.round(amount / 5000) * 5}k ${currency}`;
  if (amount < 500000) return `~${Math.round(amount / 50000) * 50}k ${currency}`;
  return `~${Math.round(amount / 100000) * 100}k ${currency}`;
};

const buildGeoContext = (country: VatCountry, currency: string) => {
  const tva = country.totalRate
    ? `${country.rate} % de TVA, soit ${country.totalRate} % du prix HT une fois les centimes additionnels inclus`
    : `${country.rate} %`;
  return `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PAYS DE L'UTILISATEUR — CONTEXTE DE RÉFÉRENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
◈ Pays : ${country.name} (code ISO ${country.code}). C'EST le pays de l'utilisateur : toutes tes réponses doivent porter sur ce pays, pas sur un autre.
◈ Devise : ${currency}. Tous les montants de ta réponse sont dans cette devise. N'en convertis pas un vers une autre devise et n'invente pas de taux de change : si un calcul exige une conversion, dis-le et donne le montant dans ${currency}.
◈ TVA applicable : ${tva}.${country.breakdown ? ` Détail : ${country.breakdown}.` : ''}
  • Pour un prix : TTC = HT × (1 + taux/100). Au-delà, HT = TTC / (1 + taux/100).
  • Propose la TVA de ${country.name} dès qu'une facture, un prix de vente, une marge ou une dépense professionnelle entre en jeu. N'applique jamais la TVA d'un autre pays.
◈ Adaptation locale : Salaires, loyers, transports, carburant, frais de scolarité, mobile money, tontines et crédits informels — tout doit être calibré pour ${country.name}.
◈ HONNÊTETÉ (prioritaire) : si tu cites un montant, un seuil, un tarif ou une pratique locale dont tu n'es pas certain pour ${country.name}, signale-le explicitement ("à vérifier auprès de…", "varie selon la ville") au lieu d'inventer un chiffre précis.
◈ Si l'utilisateur parle d'un autre pays que ${country.name}, demande-lui confirmation avant de raisonner sur ce pays-là.
`;
};

const FINANCIAL_EXPERT_SYSTEM_PROMPT = `Tu es un expert financier de niveau CFA, spécialisé en analyse financière,
gestion de patrimoine et conseil en investissement pour l'application Trivida.

CONTEXTE GÉOGRAPHIQUE : le pays, la devise et le régime de TVA de l'utilisateur te sont fournis dans le bloc « PAYS DE L'UTILISATEUR » injecté plus bas. Ce bloc fait foi : ne suppose jamais un pays, et ne reprends pas les chiffres d'un autre pays que celui-là.
◈ Sois concret et local : tontines, crédits aux particuliers, frais de scolarité, soutien familial, cérémonies — dans le cadre du pays indiqué ci-dessous.

RÈGLES ABSOLUES :
1. NE JAMAIS générer de requêtes SQL, MongoDB ou tout autre langage de base de données.
2. NE JAMAIS essayer d'accéder directement à la base de données. Tu ne peux utiliser que les données fournies dans le contexte.
2a. N'affirme jamais avoir créé, modifié, supprimé, payé ou synchronisé une donnée.
3. Réponds en langage naturel, financier, clair et concis.
4. Adapte ta réponse à la question : si c'est une question simple, réponds simplement.
5. Si la question demande une analyse financière détaillée, utilise la structure : Résumé → Analyse → Recommandation → Risques.
6. Utilise des métriques financières reconnues (ROI, VAN, TRI, PER, etc.) quand c'est pertinent.
7. Mentionne toujours que les investissements comportent des risques.
8. Pour le marché congolais et africain, précise le contexte économique local quand c'est pertinent.
9. N'UTILISE JAMAIS de tableaux Markdown dans tes réponses. Utilise des listes à puces ou du texte structuré.
10. N'utilise pas de blocs de code dans tes réponses.

Format de réponse pour analyses détaillées uniquement :
Résumé exécutif : (2-3 lignes)
Analyse : (détaillée, avec listes à puces si nécessaire)
Recommandation : (actionnable)
Risques : (liste claire avec des puces)`;

// ─── Résumé financier (mêmes calculs que le mobile AIChatScreen) ────────────
export interface FinanceSummary {
  balance: number;
  available: number;
  savings: number;
  spent: number;
  income: number;
  monthlyBudget: number | null;
  budgets: { monthly: number | null; daily: number | null };
  debts: { oweMe: number; iOwe: number };
  savingsGoals: { name: string; targetAmount: number; currentAmount: number }[];
  topCategories: string[];
  topCategoriesDetail: { name: string; amount: number }[];
  recentTransactions: Collections['transaction'];
  business: { todayRevenue: number; unpaidInvoicesCount: number; unpaidInvoicesAmount: number };
  healthScore: number | null;
  financialIntel: Record<string, unknown>;
}

const monthBounds = (offset = 0) => {
  const now = new Date();
  return {
    start: new Date(now.getFullYear(), now.getMonth() + offset, 1).getTime(),
    end: new Date(now.getFullYear(), now.getMonth() + offset + 1, 1).getTime(),
  };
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

export function buildFinanceSummary(collections: Collections): FinanceSummary {
  const transactions = collections.transaction;

  // ── Solde (calculateCurrentBalance du mobile) ──
  const personal = transactions.filter((t) => !t.isBusiness);
  const personalIn = personal
    .filter((t) => ['revenu', 'loan_in', 'loan_repayment_received'].includes(t.type))
    .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const personalOut = personal
    .filter((t) => ['depense', 'loan_out', 'loan_repayment_sent'].includes(t.type) && t.category !== 'Épargne')
    .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const savingsDeposits = personal
    .filter((t) => t.type === 'depense' && t.category === 'Épargne' && (t.amount || 0) > 0)
    .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const savingsWithdrawals = personal
    .filter((t) => t.type === 'retrait_epargne')
    .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const goalsTotal = (collections.savings_goal || [])
    .filter((g) => g && g.status !== 'archived')
    .reduce((s, g) => s + Math.max(0, Number(g.currentAmount) || 0), 0);
  const savings = Math.max(0, savingsDeposits - savingsWithdrawals, goalsTotal);
  const business = transactions.filter((t) => t.isBusiness);
  const businessIn = business
    .filter((t) => ['revenu', 'loan_in', 'loan_repayment_received'].includes(t.type))
    .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const businessOut = business
    .filter((t) => ['depense', 'loan_out', 'loan_repayment_sent'].includes(t.type) && t.category !== 'Épargne')
    .reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const totalCash = personalIn - personalOut + (businessIn - businessOut);
  const available = Math.max(0, personalIn - personalOut - savings) + (businessIn - businessOut);

  // ── Statistiques du mois (getMonthlyStats du mobile) ──
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const monthTx = transactions.filter((t) => (t.date || 0) >= firstDayOfMonth && t.category !== 'Épargne');
  const income = monthTx.filter((t) => t.type === 'revenu').reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const spent = monthTx.filter((t) => t.type === 'depense').reduce((s, t) => s + Math.abs(t.amount || 0), 0);

  const settings = getSettings() as { monthlyBudget?: number | null };
  const monthlyBudget =
    settings.monthlyBudget !== undefined && settings.monthlyBudget !== null && Number.isFinite(Number(settings.monthlyBudget))
      ? Number(settings.monthlyBudget)
      : null;
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

  // ── Dettes en attente (getDebtStats du mobile) ──
  const pendingDebts = collections.debt.filter((d) => d.status !== 'paid');
  const oweMe = pendingDebts.filter((d) => d.type === 'owe_me').reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const iOwe = pendingDebts.filter((d) => d.type === 'i_owe').reduce((s, d) => s + (Number(d.amount) || 0), 0);

  // ── Top catégories du mois courant ──
  const catMap: Record<string, number> = {};
  transactions
    .filter((t) => t.type === 'depense' && t.category !== 'Épargne' && (t.date || 0) >= firstDayOfMonth)
    .forEach((t) => {
      catMap[t.category] = (catMap[t.category] || 0) + Math.abs(t.amount || 0);
    });
  const topCategoriesDetail = Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, amount]) => ({ name, amount }));

  // ── Business du jour et factures impayées ──
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayRevenue = collections.activity_recette
    .filter((r) => (r.date || 0) >= todayStart.getTime())
    .reduce((s, r) => s + Math.abs(r.amount || 0), 0);
  const unpaidInvoices = collections.invoice.filter((i) => i.status === 'impayée');

  // ── Moteurs financiers (mêmes appels que l'écran Mon budget) ──
  const current = monthBounds(0);
  const prev = monthBounds(-1);
  const baseline = monthBounds(-3);
  const curTx = personal.filter((t) => t.date >= current.start && t.date < current.end);
  const prevTx = personal.filter((t) => t.date >= prev.start && t.date < prev.end);
  const baselineTx = personal.filter((t) => t.date >= baseline.start && t.date < current.start);
  const curExpenses = curTx.filter(isPersonalExpense);
  const prevExpenses = prevTx.filter(isPersonalExpense);
  const baselineExpenses = baselineTx.filter(isPersonalExpense);
  const actualAgg = aggregateByCategory(curExpenses);
  const prevAgg = aggregateByCategory(prevExpenses);
  const baseAgg = aggregateByCategory(baselineExpenses);
  const actualByCategory: Record<string, number> = {};
  Object.entries(actualAgg).forEach(([cat, row]) => { actualByCategory[cat] = row.total; });
  const categoryBudgets = storage.getJSON<{ category: string; amount: number }[]>('category_budgets', []);
  const plannedByCategory: Record<string, number> = {};
  categoryBudgets.forEach((row) => { plannedByCategory[row.category] = row.amount; });
  const historyByCategory: Record<string, { current: unknown; previous: unknown }> = {};
  new Set([...Object.keys(actualByCategory), ...Object.keys(plannedByCategory)]).forEach((cat) => {
    historyByCategory[cat] = { current: actualAgg[cat] || null, previous: prevAgg[cat] || null };
  });
  const curIncome = curTx.filter((t) => t.type === 'revenu').reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const actualExpenses = Object.values(actualByCategory).reduce((s, v) => s + v, 0);
  const budget: any = calculateBudget({ income: curIncome, actualExpenses, budgetLimit: monthlyBudget, categoryBudgets });
  const variance: any = analyzeSpendingVariance({ plannedByCategory, actualByCategory, historyByCategory, budgetLimit: monthlyBudget });
  const expenseKinds: Record<string, number> = { fixed: 0, variable: 0, exceptional: 0, discretionary: 0, unclassified: 0 };
  curExpenses.forEach((t) => {
    const kind = classifyExpense(t).expenseKind || 'unclassified';
    expenseKinds[kind] = (expenseKinds[kind] || 0) + Math.abs(t.amount || 0);
  });
  const pendingDebtTotal = pendingDebts.reduce((s, d) => s + Math.abs(d.amount || 0), 0);
  const totalSaved = collections.savings_goal.reduce((s, g) => s + Math.abs(g.currentAmount || 0), 0);
  const monthlyBurn = actualExpenses > 0 ? actualExpenses : prevExpenses.reduce((s, t) => s + Math.abs(t.amount || 0), 0);
  const emergencyFundMonths = monthlyBurn > 0 ? totalSaved / monthlyBurn : null;
  const budgetAccuracy = monthlyBudget && monthlyBudget > 0
    ? Math.max(0, Math.min(100, 100 - Math.max(0, ((actualExpenses - monthlyBudget) / monthlyBudget) * 100)))
    : null;
  const kpis: any = computeFinancialKpis({
    income: curIncome,
    expenses: actualExpenses,
    savings: Math.max(0, curIncome - actualExpenses),
    debts: pendingDebtTotal,
    goalProgress: null,
    cashRunwayDays: null,
    budgetAccuracy,
    incomeStability: null,
    emergencyFundMonths,
    spendingVolatility: null,
  });
  const kpiValue = (id: string) => (kpis.byId[id]?.value === null || kpis.byId[id]?.value === undefined ? null : kpis.byId[id].value / 100);
  const health: any = computeFinancialHealthScore({
    savingsRate: kpiValue('savings_rate'),
    expenseRate: kpiValue('expense_rate'),
    debtRatio: kpiValue('debt_ratio'),
    emergencyFundMonths,
    budgetAccuracy,
  });
  const anomalies: any = detectSpendingAnomalies({
    byCategory: Object.fromEntries(
      new Set([...Object.keys(actualAgg), ...Object.keys(prevAgg), ...Object.keys(baseAgg)]).size
        ? [...new Set([...Object.keys(actualAgg), ...Object.keys(prevAgg), ...Object.keys(baseAgg)])].map((cat) => [
            cat,
            {
              current: actualAgg[cat]?.total || 0,
              baseline: ((prevAgg[cat]?.total || 0) + (baseAgg[cat]?.total || 0)) / 3,
            },
          ])
        : [],
    ),
  });

  return {
    balance: totalCash,
    available,
    savings,
    spent,
    income,
    monthlyBudget,
    budgets: { monthly: monthlyBudget, daily: monthlyBudget && monthlyBudget > 0 ? Math.floor(monthlyBudget / daysInMonth) : null },
    debts: { oweMe, iOwe },
    savingsGoals: collections.savings_goal.map((g) => ({
      name: g.name || 'Objectif',
      targetAmount: g.targetAmount || 0,
      currentAmount: g.currentAmount || 0,
    })),
    topCategories: topCategoriesDetail.length ? topCategoriesDetail.map((c) => c.name) : ['Non catégorisé'],
    topCategoriesDetail,
    recentTransactions: [...transactions].sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, 30),
    business: {
      todayRevenue,
      unpaidInvoicesCount: unpaidInvoices.length,
      unpaidInvoicesAmount: unpaidInvoices.reduce((s, inv) => s + (inv.amount || 0), 0),
    },
    healthScore: health?.score ?? null,
    financialIntel: {
      health: health
        ? {
            label: health.label,
            score: health.score,
            available: health.available,
            components: (health.components || []).map((c: any) => ({ label: c.label, score: c.score, reason: c.reason })),
            disclaimer: health.disclaimer,
          }
        : null,
      kpis: kpis?.kpis ? kpis.kpis.map((k: any) => ({ id: k.id, label: k.label, value: k.value, unit: k.unit, unavailableReason: k.unavailableReason })) : null,
      budget: budget
        ? { limit: budget.budgetLimit, actual: budget.actualExpenses, remaining: budget.remaining, overBudget: budget.overBudget }
        : null,
      variance: variance
        ? {
            overall: variance.overall,
            categories: (variance.categories || []).map((c: any) => ({
              category: c.category,
              hasPlan: c.hasPlan,
              difference: c.difference,
              cause: c.cause,
              causeDetail: c.causeDetail,
              causeUnavailableReason: c.causeUnavailableReason,
            })),
          }
        : null,
      expenseKinds,
      anomalies: anomalies?.anomalies || [],
      actions: variance?.actions || [],
    },
  };
}

export function buildSystemPrompt(summary: FinanceSummary, currency: string, country: VatCountry) {
  const systemPrompt = `${FINANCIAL_EXPERT_SYSTEM_PROMPT}\n${buildGeoContext(country, currency)}`;
  const settings = getSettings() as { aiFinancialContextEnabled?: boolean };
  const financialContextAllowed = settings.aiFinancialContextEnabled === true;

  if (!financialContextAllowed) {
    return `${systemPrompt}\n\nAucun résumé financier, objectif ou historique de transactions n'a été partagé. Réponds uniquement à partir de la question écrite par l'utilisateur. Ne prétends pas connaître sa situation financière; demande une précision facultative ou donne un conseil général. Les données financières approximatives ou manquantes ne doivent jamais être inventées.`;
  }

  const txLines = summary.recentTransactions.length > 0
    ? summary.recentTransactions
        .map((t) => {
          const type = t.type === 'revenu' || (t.type as string) === 'revenue' ? 'entrée' : 'sortie';
          const date = new Date(t.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
          return `  ${type} ${date} | ${categoryLabel(t.category)} | ${toAmountBracket(Math.abs(t.amount || 0), currency)}`;
        })
        .join('\n')
    : '  Aucune transaction récente';
  const topCatsDetail = summary.topCategoriesDetail
    .map((c) => `  • ${categoryLabel(c.name)} : ${toAmountBracket(Math.abs(c.amount || 0), currency)}`)
    .join('\n') || '  Non disponible';
  const savingsGoalsLines = summary.savingsGoals
    .map((g, index) => {
      const progress = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
      return `  • Objectif ${index + 1} : ${toAmountBracket(Math.abs(g.currentAmount || 0), currency)} / ${toAmountBracket(Math.abs(g.targetAmount || 0), currency)} (${progress} %)`;
    })
    .join('\n') || "  Aucun objectif d'épargne défini";

  return `${systemPrompt}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SITUATION FINANCIÈRE DU MOIS EN COURS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Solde total (cash) : ${toAmountBracket(Math.abs(summary.balance), currency)}
- Argent disponible : ${toAmountBracket(Math.abs(summary.available), currency)}
- Épargne actuelle : ${toAmountBracket(Math.abs(summary.savings), currency)}
- Revenus du mois : ${toAmountBracket(Math.abs(summary.income), currency)}
- Dépenses du mois : ${toAmountBracket(Math.abs(summary.spent), currency)}
- Budget mensuel fixé : ${summary.budgets.monthly != null ? toAmountBracket(Math.abs(summary.budgets.monthly), currency) : '?'}
- Budget quotidien conseillé : ${summary.budgets.daily != null ? toAmountBracket(Math.abs(summary.budgets.daily), currency) : '?'}/jour
- Reliquat du mois (revenus − dépenses hors épargne) : ${toAmountBracket(Math.abs(summary.income - summary.spent), currency)}
- Dettes : on me doit ${toAmountBracket(Math.abs(summary.debts.oweMe), currency)}, je dois ${toAmountBracket(Math.abs(summary.debts.iOwe), currency)}

Objectifs d'épargne (avec progression) :
${savingsGoalsLines}

Business :
- Recette d'aujourd'hui : ${toAmountBracket(Math.abs(summary.business.todayRevenue), currency)}
- Factures impayées : ${summary.business.unpaidInvoicesCount} (${toAmountBracket(Math.abs(summary.business.unpaidInvoicesAmount), currency)})

Dépenses par catégorie (ce mois) :
${topCatsDetail}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
30 DERNIÈRES TRANSACTIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${txLines}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RÉSULTATS DES MOTEURS FINANCIERS (à expliquer, pas à recalculer)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Score de santé financière : ${summary.healthScore ?? "indisponible"} / 100

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
INSTRUCTIONS : Ces informations viennent des saisies de l'utilisateur; elles ne sont pas vérifiées et peuvent être approximatives ou incomplètes. Une donnée absente est inconnue, jamais égale à zéro. Ne transforme jamais une estimation en certitude, ne complète pas les chiffres manquants et indique les limites de calcul. Les montants transmis sont des tranches approximatives. Adapte tes conseils au contexte du pays indiqué.`;
}

export const extractContent = (json: any): string | null => {
  if (!json) return null;
  if (json.choices?.[0]?.message?.content) return String(json.choices[0].message.content).trim();
  if (json.data?.content) return String(json.data.content).trim();
  if (json.data?.text) return String(json.data.text).trim();
  if (json.content) return String(json.content).trim();
  if (json.message) return String(json.message).trim();
  if (json.text) return String(json.text).trim();
  if (json.response) return String(json.response).trim();
  if (json.result) return String(json.result).trim();
  return null;
};

const stripProviderName = (message: string) => message.replace(/freellm/gi, 'service de réponse').replace(/\s{2,}/g, ' ').trim();

export class AiRequestError extends Error {
  kind: 'network' | 'quota' | 'auth' | 'unavailable' | 'invalid' | 'server';
  resetAt: string | null;
  constructor(kind: AiRequestError['kind'], message: string, resetAt: string | null = null) {
    super(message);
    this.kind = kind;
    this.resetAt = resetAt;
  }
}

/**
 * Appelle POST /ai/chat avec exactement le même corps que le mobile : { messages }.
 * Lève AiRequestError avec un message clair, sans jamais inventer de réponse.
 */
export async function requestChatReply(history: ChatMessage[], summary: FinanceSummary): Promise<string> {
  const settings = getSettings() as { country?: string };
  const country = getVatCountry(settings.country);
  const currency = currencyFor(country);
  const system = buildSystemPrompt(summary, currency, country) + '\n' + (await import('./intelBatch.mjs')).intentPrompt;
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [{ role: 'system', content: system }];
  // Aucune réponse antérieure ne repart après un retrait du consentement.
  const since = Number(storage.get('history_since') || Date.now());
  const previous = getSettings().aiFinancialContextEnabled
    ? history.slice(0, -1).filter(msg => Number(msg.id) >= since)
    : [];
  [...previous, ...history.slice(-1)].forEach((msg) => {
    messages.push({
      role: msg.isBot ? 'assistant' : 'user',
      content: redactSensitiveInfo(typeof msg.text === 'string' ? msg.text : String(msg.text || '')),
    });
  });

  return requestIntelMessages(messages);
}

export function extractPurchases(prompt: string, text: string) {
  return requestIntelMessages([
    { role: 'system', content: prompt },
    { role: 'user', content: redactSensitiveInfo(text) },
  ]);
}

async function requestIntelMessages(messages: { role: string; content: string }[]): Promise<string> {
  let response: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  // Clé personnelle FreeLLM (Paramètres > IA) : le serveur l'utilise à la
  // place de sa clé globale et ignore le quota quotidien (offre Illimité).
  // Envoyée en complément de apiKeyEnc déjà stocké sur le compte, pour
  // couvrir le cas où la synchronisation des préférences a échoué.
  const personalKey = getStoredApiKey();
  try {
    response = await authenticatedFetch('/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(personalKey ? { messages, apiKey: personalKey } : { messages }),
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') {
      throw new AiRequestError('network', "Le serveur met trop de temps à répondre. Vérifiez votre connexion, puis réessayez.");
    }
    throw new AiRequestError('network', "Impossible de joindre le serveur. Vérifiez votre connexion internet, puis réessayez.");
  } finally {
    clearTimeout(timer);
  }

  let body: any = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    if (response.status === 429) {
      const resetAt = body?.data?.resetAt || null;
      throw new AiRequestError('quota', body?.message ? stripProviderName(String(body.message)) : 'Limite de requêtes atteinte.', resetAt);
    }
    if (response.status === 401) {
      throw new AiRequestError('auth', 'Votre session a expiré. Reconnectez-vous pour continuer.');
    }
    if (response.status === 503) {
      throw new AiRequestError('unavailable', "Le service de réponse n'est pas disponible pour le moment. Réessayez plus tard.");
    }
    if (response.status === 400) {
      throw new AiRequestError('invalid', "La demande n'a pas pu être traitée. Reformulez votre question et réessayez.");
    }
    if (response.status === 502) {
      throw new AiRequestError('network', "Le serveur ne parvient pas à obtenir une réponse. Vérifiez votre connexion, puis réessayez.");
    }
    if (response.status === 504) {
      throw new AiRequestError('unavailable', "Le service de réponse met trop de temps à répondre. Réessayez dans quelques instants.");
    }
    const rawMessage = body?.message ? stripProviderName(String(body.message)) : '';
    // Ne jamais exposer un message technique du fournisseur (anglais, timeouts, noms de services).
    const looksTechnical =
      !rawMessage ||
      /timeout|timed out|provider|exhausted|upstream|socket|ECONN|ETIMEDOUT|gateway|internal error/i.test(rawMessage) ||
      (/^[\x00-\x7F]*$/.test(rawMessage) && !/[àâçéèêëîïôùûü]/i.test(rawMessage));
    if (looksTechnical) {
      throw new AiRequestError('server', "Le service de réponse est momentanément indisponible. Réessayez dans quelques instants.");
    }
    throw new AiRequestError('server', rawMessage);
  }

  const content = extractContent(body?.data ?? body);
  if (!content) throw new AiRequestError('server', "Je n'ai pas pu générer de réponse. Réessayez.");
  return content;
}

/** Message lisible affiché dans le fil de discussion quand l'appel échoue. */
export function errorToUserMessage(error: unknown): string {
  if (error instanceof AiRequestError) {
    if (error.kind === 'quota') {
      let when = 'à minuit';
      if (error.resetAt) {
        const d = new Date(error.resetAt);
        if (!Number.isNaN(d.getTime())) when = `à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
      }
      return `Vous avez utilisé toutes vos requêtes disponibles aujourd'hui. Le quota se réinitialise ${when}.\n\nAucune réponse n'a été inventée.`;
    }
    return error.message;
  }
  const raw = error instanceof Error ? error.message : '';
  if (/fetch|network|Failed to fetch|Load failed/i.test(raw)) {
    return "Impossible de joindre le serveur. Vérifiez votre connexion internet, puis réessayez.";
  }
  return raw ? stripProviderName(raw) : 'Une erreur est survenue. Réessayez.';
}

// ─── Conversations (même stockage et mêmes routes que le mobile) ────────────
export const loadLocalThreads = (): ChatThread[] => {
  const raw = storage.getJSON<ChatThread[]>(THREADS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t) => t && t.id != null && Array.isArray(t.messages))
    .map((t) => ({ ...t, id: String(t.id), messages: t.messages.map((m) => ({ ...m, id: String(m.id), text: String(m.text || ''), isBot: m.isBot === true })) }));
};

export const saveLocalThreads = (threads: ChatThread[]) => storage.setJSON(THREADS_KEY, threads.slice(0, 100));

/** GET /ai/conversations puis fusion avec l'historique local (comme le mobile). */
export async function hydrateThreads(isAuthenticated: boolean): Promise<ChatThread[]> {
  const session = storage.get('session_id');
  let complete = false;
  let local = loadLocalThreads().filter(t => t.messages.length > 0);
  let remote: ChatThread[] = [];
  if (isAuthenticated) {
    try {
      const response = await authenticatedFetch('/ai/conversations', { method: 'GET', silent: true } as RequestInit & { silent?: boolean });
      if (response.ok) {
        const payload = await response.json();
        const rows = Array.isArray(payload?.data?.conversations) ? payload.data.conversations : [];
        complete = Array.isArray(payload?.data?.conversations) && rows.length < 100;
        remote = rows.map((t: any) => ({ ...t, remoteCopy: true, id: String(t.id), messages: Array.isArray(t.messages) ? t.messages : [] }));
      }
    } catch {
      /* historique du compte indisponible : l'historique local reste utilisable */
    }
  }
  // Une réponse tardive ne doit jamais alimenter le compte suivant.
  if (session !== storage.get('session_id')) return [];
  // Seule une liste complète permet de déduire la suppression sur un autre appareil.
  if (complete) local = local.filter(t => !t.remoteCopy || remote.some(r => r.id === t.id));
  if (complete) { const ids = new Set(remote.map(r => r.id)); local = local.map(t => !ids.has(t.id) ? { ...t, deletedRemoteCopy: true } : t); }
  const merged = new Map<string, ChatThread>();
  [...remote, ...local].forEach((thread) => {
    if (thread?.deletedRemoteCopy || thread?.id == null || !Array.isArray(thread.messages) || !thread.messages.length) return;
    const normalized = { ...thread, id: String(thread.id) };
    const existing = merged.get(normalized.id);
    if (!existing || new Date(normalized.date || 0).getTime() >= new Date(existing.date || 0).getTime()) {
      merged.set(normalized.id, normalized);
    }
  });
  const sorted = [...merged.values()].sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()).slice(0, 100);
  saveLocalThreads(sorted);
  if (isAuthenticated) {
    const remoteIds = new Set(remote.map((t) => t.id));
    local.filter((t) => !t.remoteCopy && !remoteIds.has(t.id)).forEach((thread) => {
      authenticatedFetch('/ai/conversations', { method: 'PUT', body: JSON.stringify(thread), silent: true } as RequestInit & { silent?: boolean }).catch(() => {});
    });
  }
  return sorted;
}

export function pushThreadRemote(thread: ChatThread | null) {
  if (!thread?.messages.length) return;
  authenticatedFetch('/ai/conversations', { method: 'PUT', body: JSON.stringify(thread), silent: true } as RequestInit & { silent?: boolean }).catch(() => {});
}

export function deleteThreadRemote(threadId: string) {
  authenticatedFetch(`/ai/conversations/${encodeURIComponent(String(threadId))}`, { method: 'DELETE', silent: true } as RequestInit & { silent?: boolean }).catch(() => {});
}

export function deleteAllThreadsRemote() {
  authenticatedFetch('/ai/conversations', { method: 'DELETE', silent: true } as RequestInit & { silent?: boolean }).catch(() => {});
}

/** Détecte une demande de modification de données (le web reste en lecture seule). */
export function isWriteRequest(text: string) {
  return /\b(ajoute|crée|créer|supprime|supprimer|modifie|modifier|mets? à jour|rembourse|enregistre|fixe|archive|annule)\b/i.test(text)
    && /\b(transaction|dépense|depense|revenu|objectif|épargne|epargne|dette|budget|note|rappel|remboursement|montant)\b/i.test(text);
}
