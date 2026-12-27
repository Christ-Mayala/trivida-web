import { CURRENCY, TRANSACTION_TYPES } from './constants';
import { storage } from './storage';
import type { Transaction } from './types';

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

export const calculateBalance = (transactions: Transaction[]) =>
  transactions.reduce((balance, t) => {
    switch (t.type) {
      case TRANSACTION_TYPES.REVENUE:
      case TRANSACTION_TYPES.LOAN_IN:
      case TRANSACTION_TYPES.LOAN_REPAYMENT_RECEIVED:
        return balance + t.amount;
      case TRANSACTION_TYPES.EXPENSE:
      case TRANSACTION_TYPES.LOAN_OUT:
      case TRANSACTION_TYPES.LOAN_REPAYMENT_SENT:
      case TRANSACTION_TYPES.SAVINGS_WITHDRAWAL:
        return balance - t.amount;
      default:
        return balance;
    }
  }, 0);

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
