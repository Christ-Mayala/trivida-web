import { storage } from './storage';

export interface AppSettings {
  monthlyBudget?: number | null;
  hideAmounts?: boolean;
  country?: string;
  /** Même règle que le mobile : le résumé financier n'est joint à l'assistant que si l'utilisateur l'autorise. */
  aiFinancialContextEnabled?: boolean;
  analyticsEnabled?: boolean;
  notifsEnabled?: boolean;
  intelSimpleActionsEnabled?: boolean;
  intelSensitiveActionsEnabled?: boolean;
  showBusinessBalance?: boolean;
}

const SETTINGS_KEY = 'settings'; // préfixé trivida_ → même clé que le mobile trivida_settings

export const getSettings = (): AppSettings => storage.getJSON<AppSettings>(SETTINGS_KEY, {});

export const saveSettings = (patch: Partial<AppSettings>): AppSettings => {
  const next = { ...getSettings(), ...patch };
  storage.setJSON(SETTINGS_KEY, next);
  return next;
};

export interface CategoryBudget {
  category: string;
  amount: number;
  createdAt?: number;
  updatedAt?: number;
}

const CATEGORY_BUDGETS_KEY = 'category_budgets';

export const loadCategoryBudgets = (): CategoryBudget[] =>
  storage.getJSON<CategoryBudget[]>(CATEGORY_BUDGETS_KEY, []).sort((a, b) => b.amount - a.amount);

export const saveCategoryBudgets = (rows: CategoryBudget[]) => storage.setJSON(CATEGORY_BUDGETS_KEY, rows);

export const setCategoryBudget = (category: string, value: number): CategoryBudget[] => {
  const amount = Math.abs(Number(value) || 0);
  const existing = loadCategoryBudgets().find((row) => row.category === category);
  const current = loadCategoryBudgets().filter((row) => row.category !== category);
  if (amount > 0) {
    current.push({ category, amount, createdAt: existing?.createdAt ?? Date.now(), updatedAt: Date.now() });
  }
  const next = current.sort((a, b) => b.amount - a.amount);
  saveCategoryBudgets(next);
  return next;
};
