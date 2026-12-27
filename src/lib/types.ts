export type TransactionType =
  | 'revenu'
  | 'depense'
  | 'loan_in'
  | 'loan_out'
  | 'loan_repayment_sent'
  | 'loan_repayment_received'
  | 'retrait_epargne';

export type DebtType = 'owe_me' | 'i_owe';
export type DebtStatus = 'pending' | 'paid' | 'settled' | 'cancelled';

/** Fréquences stockées par le mobile et l'API ; les anciennes valeurs françaises restent acceptées. */
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'quotidien' | 'hebdomadaire' | 'mensuel' | 'annuel';

export interface BaseRecord {
  id: string;
  createdAt?: number;
  updatedAt?: number;
  spaceId?: string;
}

export interface Transaction extends BaseRecord {
  type: TransactionType;
  category: string;
  amount: number;
  date: number;
  description?: string;
  items?: string;
  activityId?: string;
  linkedId?: string;
  moduleType?: string;
  isBusiness?: number;
  expenseKind?: string;
}

export interface SavingsGoal extends BaseRecord {
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: number;
  status?: string;
}

export interface Debt extends BaseRecord {
  contactName: string;
  contactPhone?: string;
  amount: number;
  initialAmount?: number;
  type: DebtType;
  status: DebtStatus;
  dueDate?: number;
  notes?: string;
}

export interface Customer extends BaseRecord {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  totalDebt?: number;
  activityId?: string;
}

export interface Invoice extends BaseRecord {
  invoiceNumber: string;
  customerId: string;
  amount: number;
  /** Le mobile écrit « payé » ; l'API accepte payée/payé/paid et impayée/impayé/unpaid/en attente. */
  status: string;
  date: number;
  dueDate?: number;
  notes?: string;
}

export interface Activity extends BaseRecord {
  name: string;
  type: 'boutique' | 'taxi' | 'maison' | 'autre';
  manager?: string;
  description?: string;
}

export interface ActivityRecette extends BaseRecord {
  activityId: string;
  customerId?: string;
  amount: number;
  date: number;
  notes?: string;
  invoiceId?: string;
}

export interface Stock extends BaseRecord {
  name: string;
  quantity: number;
  price: number;
  activityId: string;
  minThreshold: number;
  barcode?: string;
}

export interface RecurringFlow extends BaseRecord {
  label: string;
  type: 'revenu' | 'depense';
  amount: number;
  frequency: RecurringFrequency;
  category?: string;
  nextDate: number;
  endDate?: number;
  isActive: number;
  spaceId?: string;
}

export interface Note extends BaseRecord {
  kind: string;
  title: string;
  content: string;
  remindAt?: number;
  status?: string;
  clientUpdatedAt?: number;
}

export interface ProductCatalog extends BaseRecord {
  name: string;
  price_suggested?: number;
  barcode?: string;
  activityId?: string;
}

export interface BusinessProfile extends BaseRecord {
  businessName?: string;
  address?: string;
  phone?: string;
  email?: string;
  niu?: string;
  rccm?: string;
  paymentMethods?: string;
  terms?: string;
  logo?: string;
}

export interface AppUser {
  _id?: string;
  id?: string;
  name?: string;
  email?: string;
  telephone?: string;
  avatar?: string;
  plan?: string;
  premiumPlan?: string;
  premiumUntil?: string | null;
  isPremium?: boolean;
  createdAt?: string;
}

export interface EntityMap {
  transaction: Transaction;
  savings_goal: SavingsGoal;
  debt: Debt;
  customer: Customer;
  invoice: Invoice;
  activity: Activity;
  activity_recette: ActivityRecette;
  stock: Stock;
  recurring_flow: RecurringFlow;
  intel_note: Note;
  business_profile: BusinessProfile;
  product_catalog: ProductCatalog;
}

export type EntityName = keyof EntityMap;
