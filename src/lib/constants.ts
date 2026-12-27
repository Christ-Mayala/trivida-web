import type { TransactionType } from './types';

export const CURRENCY = 'XAF';
export const DEFAULT_MONTHLY_BUDGET = 100000;

export const TRANSACTION_TYPES: Record<string, TransactionType> = {
  REVENUE: 'revenu',
  EXPENSE: 'depense',
  LOAN_IN: 'loan_in',
  LOAN_OUT: 'loan_out',
  LOAN_REPAYMENT_SENT: 'loan_repayment_sent',
  LOAN_REPAYMENT_RECEIVED: 'loan_repayment_received',
  SAVINGS_WITHDRAWAL: 'retrait_epargne',
};

export const REVENUE_CATEGORIES = [
  'Salaire', 'Mobile Money', 'Petit commerce', 'Prestation', 'Freelance',
  'Commission', 'Investissement', 'Production agricole', "Vente d'articles",
  'Cadeau reçu', 'Loyers perçus', 'Don', 'Banque', 'Autre',
];

export const EXPENSE_CATEGORIES = [
  'Alimentation', 'Transport', 'Mobile Money', 'Tontine', 'Logement',
  'Factures', 'Santé', 'Éducation', 'Communication', 'Divertissement',
  'Shopping', 'Vêtements', 'Restaurants', 'Assurance', 'Réparations',
  'Famille', 'Charité', 'Épargne', 'Autre',
];

export const ACTIVITY_TYPES = [
  { value: 'boutique', label: 'Boutiques' },
  { value: 'taxi', label: 'Transports' },
  { value: 'maison', label: 'Locations' },
  { value: 'autre', label: 'Autres' },
] as const;

export const RECURRING_FREQUENCIES = [
  { value: 'daily', label: 'Chaque jour' },
  { value: 'weekly', label: 'Chaque semaine' },
  { value: 'monthly', label: 'Chaque mois' },
  { value: 'yearly', label: 'Chaque année' },
] as const;

export const PERIODS = [
  { value: 'today', label: "Aujourd'hui" },
  { value: '7days', label: '7 jours' },
  { value: '30days', label: '30 jours' },
  { value: '3months', label: '3 mois' },
  { value: 'year', label: 'Cette année' },
  { value: 'all', label: "Tout l'historique" },
] as const;

export type PeriodMode = (typeof PERIODS)[number]['value'];

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, { label: string; color: string }> = {
  revenu: { label: 'Revenu', color: '#006B4D' },
  depense: { label: 'Dépense', color: '#FF5252' },
  loan_in: { label: 'Prêt reçu', color: '#FFB347' },
  loan_out: { label: 'Prêt accordé', color: '#FFB347' },
  loan_repayment_received: { label: 'Remboursement reçu', color: '#FFB347' },
  loan_repayment_sent: { label: 'Remboursement envoyé', color: '#FFB347' },
  retrait_epargne: { label: 'Retrait', color: '#F59E0B' },
};
