import type { RecurringFlow, Transaction } from './types';
import { DAY_MS } from './engines';

export const FREQUENCY_LABELS: Record<string, string> = {
  daily: 'chaque jour',
  weekly: 'chaque semaine',
  monthly: 'chaque mois',
  yearly: 'chaque année',
  quotidien: 'chaque jour',
  hebdomadaire: 'chaque semaine',
  mensuel: 'chaque mois',
  annuel: 'chaque année',
};

export const FREQUENCY_OPTIONS = [
  { id: 'weekly', label: 'Chaque semaine' },
  { id: 'monthly', label: 'Chaque mois' },
  { id: 'yearly', label: 'Chaque année' },
] as const;

export const normalizeFrequency = (value?: string): 'daily' | 'weekly' | 'monthly' | 'yearly' => {
  const v = String(value || '').toLowerCase();
  if (v === 'daily' || v === 'quotidien') return 'daily';
  if (v === 'weekly' || v === 'hebdomadaire') return 'weekly';
  if (v === 'yearly' || v === 'annuel') return 'yearly';
  return 'monthly';
};

export const isIncomeType = (type?: string) => ['revenu', 'revenue', 'income'].includes(String(type || '').toLowerCase());

export const advanceDate = (timestamp: number, frequency: string): number => {
  const date = new Date(timestamp);
  const f = normalizeFrequency(frequency);
  if (f === 'daily') date.setDate(date.getDate() + 1);
  else if (f === 'weekly') date.setDate(date.getDate() + 7);
  else if (f === 'yearly') date.setFullYear(date.getFullYear() + 1);
  else date.setMonth(date.getMonth() + 1);
  return date.getTime();
};

/** Solde disponible hors épargne (revenus − dépenses personnelles). */
export const getOpeningBalance = (transactions: Transaction[]): number =>
  transactions.reduce((sum, t) => {
    if (t.isBusiness) return sum;
    if (t.type === 'revenu') return sum + Math.abs(t.amount || 0);
    if (t.type === 'depense' && t.category !== 'Épargne' && t.category !== 'Retrait Épargne') return sum - Math.abs(t.amount || 0);
    return sum;
  }, 0);

export const endOfToday = () => {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d.getTime();
};

export interface FlowSuggestion {
  type: string;
  category: string;
  amount: number;
  occurrences: number;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  nextDate: number;
  lastDate: number;
}

const DAYS_PER_FREQUENCY: Record<string, number> = { daily: 1, weekly: 7, monthly: 30, yearly: 365 };

/** Détecte les montants qui reviennent souvent dans l'historique (logique mobile useRecurringFlows.suggestFlows). */
export const suggestFlows = (transactions: Transaction[], lookbackDays = 120): FlowSuggestion[] => {
  const since = Date.now() - lookbackDays * DAY_MS;
  const groups = new Map<string, { type: string; category: string; amount: number; occurrences: number; firstDate: number; lastDate: number }>();
  transactions.forEach((t) => {
    if (t.type !== 'depense' && t.type !== 'revenu') return;
    if (!t.category || t.date < since) return;
    const amount = Math.abs(t.amount || 0);
    const key = `${t.type}|${t.category}|${amount}`;
    const g = groups.get(key);
    if (!g) groups.set(key, { type: t.type, category: t.category, amount, occurrences: 1, firstDate: t.date, lastDate: t.date });
    else {
      g.occurrences += 1;
      g.firstDate = Math.min(g.firstDate, t.date);
      g.lastDate = Math.max(g.lastDate, t.date);
    }
  });
  const isSavings = (category: string) =>
    /epargne/i.test(String(category || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  return [...groups.values()]
    .filter((row) => row.occurrences >= 3 && !isSavings(row.category))
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 50)
    .map((row) => {
      const spanDays = Math.max(1, (row.lastDate - row.firstDate) / DAY_MS);
      const gap = spanDays / Math.max(1, row.occurrences - 1);
      const frequency: FlowSuggestion['frequency'] =
        gap <= 2 && row.occurrences >= 5 ? 'daily' : gap <= 9 ? 'weekly' : gap <= 40 ? 'monthly' : 'yearly';
      return {
        type: row.type,
        category: row.category,
        amount: row.amount,
        occurrences: row.occurrences,
        frequency,
        nextDate: row.lastDate + (DAYS_PER_FREQUENCY[frequency] || 30) * DAY_MS,
        lastDate: row.lastDate,
      };
    });
};

export const flowIsDue = (flow: RecurringFlow, now = endOfToday()) => flow.nextDate <= now;

export const FLOW_CATEGORY_FALLBACK = (income: boolean) => (income ? 'Revenu récurrent' : 'Charge récurrente');
