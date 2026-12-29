import { CURRENCY, TRANSACTION_TYPES } from './constants';
import { storage } from './storage';
import type { SavingsGoal, Transaction } from './types';

/** Symbole de la devise choisie dans le profil (XAF par défaut, comme le mobile). */
export const getCurrencySymbol = () => {
  const code = storage.get('currency');
  if (!code) return CURRENCY;
  return ['EUR', 'USD', 'GBP', 'CHF', 'CAD'].includes(code) ? ({ EUR: '€', USD: '$', GBP: '£', CHF: 'CHF', CAD: 'CA$' } as Record<string, string>)[code] : code;
};

/** Formate un montant dans la devise choisie (compact au-delà de 10 000). */
export const formatCurrency = (amount: number, isCompact = true, symbol: string = getCurrencySymbol()) => {
  const num = amount || 0;
  const isNegative = num < 0;
  const exact = Math.abs(num);
  let formatted = '';
  if (isCompact) {
    if (exact >= 1_000_000) {
      formatted = `${(exact / 1_000_000).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}M ${symbol}`;
    } else if (exact >= 10_000) {
      formatted = `${(exact / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}K ${symbol}`;
    }
  }
  if (!formatted) {
    formatted = `${exact.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ${symbol}`;
  }
  return isNegative ? `-${formatted}` : formatted;
};

export const formatAmount = (amount: number, isCompact = true) => formatCurrency(amount, isCompact);

export const formatTransactionAmount = (amount: number, symbol: string = getCurrencySymbol()) =>
  `${(amount || 0).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ${symbol}`;

export const formatDate = (timestamp: number | string) =>
  new Date(timestamp).toLocaleDateString('fr-FR');

export const formatDateTime = (timestamp: number | string) =>
  new Date(timestamp).toLocaleString('fr-FR');

export const toDateInput = (timestamp?: number) =>
  timestamp ? new Date(timestamp).toISOString().slice(0, 10) : '';

export const fromDateInput = (value: string) => {
  if (!value) return Date.now();
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getTime();
};

export interface FortuneBreakdown {
  /** Fortune totale = revenus + emprunts/remboursements reçus − dépenses hors Épargne − prêts/remboursements versés (Business inclus). */
  total: number;
  /** Épargne nette = dépôts catégorie Épargne (montants > 0) − retraits `retrait_epargne`. */
  savings: number;
  /** Disponible = fortune totale − épargne (peut être négatif si endettement). */
  available: number;
  personalTotal: number;
  businessTotal: number;
  personalSavings: number;
  businessSavings: number;
  personalAvailable: number;
  businessAvailable: number;
}

interface FortuneAccumulator {
  in: number;
  out: number;
  savingsDeposits: number;
  savingsWithdrawals: number;
}

/**
 * Calcul canonique de la fortune, partagé avec le mobile (useTransactions.calculateCurrentBalance).
 * L'épargne n'est pas une dépense : elle reste dans la fortune totale mais est retirée du disponible.
 * L'épargne vaut au moins la somme des objectifs actifs (même règle que le mobile).
 */
export const calculateFortune = (transactions: Transaction[], goals: SavingsGoal[] = []): FortuneBreakdown => {
  const personal: FortuneAccumulator = { in: 0, out: 0, savingsDeposits: 0, savingsWithdrawals: 0 };
  const business: FortuneAccumulator = { in: 0, out: 0, savingsDeposits: 0, savingsWithdrawals: 0 };

  for (const t of transactions) {
    const rawAmount = Number(t.amount) || 0;
    const amount = Math.abs(rawAmount);
    const bucket = Number(t.isBusiness) ? business : personal;
    switch (t.type) {
      case TRANSACTION_TYPES.REVENUE:
      case TRANSACTION_TYPES.LOAN_IN:
      case TRANSACTION_TYPES.LOAN_REPAYMENT_RECEIVED:
        bucket.in += amount;
        break;
      case TRANSACTION_TYPES.EXPENSE:
        if (t.category === 'Épargne') {
          // Les anciennes lignes Épargne à montant négatif (bug historique) sont ignorées.
          if (rawAmount > 0) bucket.savingsDeposits += rawAmount;
        } else {
          bucket.out += amount;
        }
        break;
      case TRANSACTION_TYPES.LOAN_OUT:
      case TRANSACTION_TYPES.LOAN_REPAYMENT_SENT:
        bucket.out += amount;
        break;
      case TRANSACTION_TYPES.SAVINGS_WITHDRAWAL:
        bucket.savingsWithdrawals += amount;
        break;
      default:
        break;
    }
  }

  const personalTotal = personal.in - personal.out;
  const businessTotal = business.in - business.out;
  const rawPersonalSavings = personal.savingsDeposits - personal.savingsWithdrawals;
  const businessSavings = business.savingsDeposits - business.savingsWithdrawals;
  // Épargne = max(flux net d'épargne, somme des objectifs actifs) : un ancien
  // retrait hors objectif ne doit pas masquer l'argent rangé dans les objectifs.
  const goalsTotal = (goals || [])
    .filter((g) => g && g.status !== 'archived')
    .reduce((s, g) => s + Math.max(0, Number(g.currentAmount) || 0), 0);
  const personalSavings =
    rawPersonalSavings + Math.max(0, goalsTotal - (rawPersonalSavings + businessSavings));
  const personalAvailable = personalTotal - personalSavings;
  const businessAvailable = businessTotal - businessSavings;
  const total = personalTotal + businessTotal;
  const savings = personalSavings + businessSavings;

  return {
    total,
    savings,
    available: total - savings,
    personalTotal,
    businessTotal,
    personalSavings,
    businessSavings,
    personalAvailable,
    businessAvailable,
  };
};

export const getMonthDateRange = (monthOffset = 0) => {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 0, 23, 59, 59, 999);
  return {
    start: firstDay.getTime(),
    end: lastDay.getTime(),
    label: firstDay.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
  };
};

export const getPeriodDateRange = (periodMode: string, periodOffset = 0) => {
  const now = new Date();
  const ref = new Date(now);
  let start: Date;
  let end: Date;
  switch (periodMode) {
    case 'today':
      ref.setDate(ref.getDate() + periodOffset);
      start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 0, 0, 0, 0);
      end = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 23, 59, 59, 999);
      break;
    case '7days':
      ref.setDate(ref.getDate() + periodOffset * 7);
      start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - ((ref.getDay() + 6) % 7), 0, 0, 0, 0);
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
      break;
    case '30days':
      ref.setDate(ref.getDate() + periodOffset * 30);
      start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 29, 0, 0, 0, 0);
      end = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 23, 59, 59, 999);
      break;
    case '3months':
      start = new Date(now.getFullYear(), now.getMonth() + periodOffset * 3 - 2, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + periodOffset * 3 + 1, 0, 23, 59, 59, 999);
      break;
    case 'year':
      start = new Date(now.getFullYear() + periodOffset, 0, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear() + periodOffset, 11, 31, 23, 59, 59, 999);
      break;
    case 'all':
      start = new Date(2000, 0, 1, 0, 0, 0, 0);
      end = new Date();
      break;
    default:
      start = new Date(now.getFullYear(), now.getMonth() + periodOffset, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + periodOffset + 1, 0, 23, 59, 59, 999);
  }
  const dateLabel = (date: Date, withYear = false) =>
    date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
  const current = periodOffset === 0;
  let label: string;
  if (periodMode === 'today') {
    label = current ? "Aujourd'hui" : periodOffset === -1 ? 'Hier' : dateLabel(start, true);
  } else if (periodMode === '7days' || periodMode === '30days') {
    const range = `${dateLabel(start)} – ${dateLabel(end)}`;
    label = periodMode === '7days'
      ? `${current ? 'Cette semaine' : 'Semaine'} · ${range}`
      : `${current ? '30 derniers jours' : '30 jours'} · ${range}`;
  } else if (periodMode === '3months') {
    label = `${current ? '3 derniers mois' : '3 mois'}`;
  } else if (periodMode === 'year') {
    label = current ? 'Cette année' : String(start.getFullYear());
  } else if (periodMode === 'all') {
    label = "Tout l'historique";
  } else {
    label = start.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }
  return { start: start.getTime(), end: end.getTime(), label };
};

export const getCategoryColor = (category: string, isDarkMode = false) => {
  const cat = (category || '').toLowerCase();
  const palette = isDarkMode
    ? ['#5DCAA5', '#85B7EB', '#F0997B', '#EF9F27', '#ED93B1', '#B4B2A9', '#2ECC71', '#5DADE2']
    : ['#1D9E75', '#378ADD', '#D85A30', '#BA7517', '#D4537E', '#888780', '#27AE60', '#1F618D'];
  if (/alimentation|repas|resto/.test(cat)) return palette[2];
  if (/transport|essence|taxi|car/.test(cat)) return palette[1];
  if (/salaire|revenu|business/.test(cat)) return palette[0];
  if (/loyer|maison|logement/.test(cat)) return palette[3];
  if (/santé|médicament|hopital/.test(cat)) return palette[4];
  if (/éducation|école/.test(cat)) return palette[7];
  if (/loisir|divertissement/.test(cat)) return palette[6];
  if (/épargne|tontine/.test(cat)) return palette[5];
  if (/facture/.test(cat)) return palette[1];
  if (/assurance/.test(cat)) return palette[4];
  let hash = 0;
  for (let i = 0; i < cat.length; i++) hash = cat.charCodeAt(i) + ((hash << 5) - hash);
  return palette[Math.abs(hash) % palette.length];
};

export const generateInvoiceNumber = (existing: string[] = [], year = new Date().getFullYear()) => {
  const prefix = `FAC-${year}-`;
  const max = existing
    .filter((n) => n.startsWith(prefix))
    .map((n) => parseInt(n.slice(prefix.length), 10) || 0)
    .reduce((a, b) => Math.max(a, b), 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
};
