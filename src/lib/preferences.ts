'use client';

import { authenticatedFetch } from './api';
import { storage } from './storage';
import { getSettings, saveSettings } from './settings';

export interface VatCountry {
  code: string;
  name: string;
  flag: string;
  rate: number;
  totalRate?: number;
  currency: string | null;
  breakdown?: string;
}

/** Liste des pays et taux de TVA reprise de `src/utils/vatRates.js` du mobile. */
export const VAT_COUNTRIES: VatCountry[] = [
  { code: 'AO', name: 'Angola', flag: '🇦🇴', rate: 14, currency: 'AOA' },
  { code: 'DZ', name: 'Algérie', flag: '🇩🇿', rate: 19, currency: 'DZD' },
  { code: 'BF', name: 'Burkina Faso', flag: '🇧🇫', rate: 18, currency: 'XOF' },
  { code: 'BJ', name: 'Bénin', flag: '🇧🇯', rate: 18, currency: 'XOF' },
  { code: 'BW', name: 'Botswana', flag: '🇧🇼', rate: 14, currency: 'BWP' },
  { code: 'CD', name: 'Congo (Kinshasa)', flag: '🇨🇩', rate: 16, currency: 'CDF' },
  { code: 'CF', name: 'République centrafricaine', flag: '🇨🇫', rate: 19, currency: 'XAF' },
  { code: 'CG', name: 'Congo (Brazzaville)', flag: '🇨🇬', rate: 18, totalRate: 18.9, currency: 'XAF', breakdown: 'TVA 18 % + 5 % de centimes' },
  { code: 'CI', name: "Côte d'Ivoire", flag: '🇨🇮', rate: 18, currency: 'XOF' },
  { code: 'CM', name: 'Cameroun', flag: '🇨🇲', rate: 19.25, currency: 'XAF', breakdown: 'TVA 17,5 % + 10 % de centimes' },
  { code: 'EG', name: 'Égypte', flag: '🇪🇬', rate: 14, currency: 'EGP' },
  { code: 'SZ', name: 'Eswatini', flag: '🇸🇿', rate: 15, currency: 'SZL' },
  { code: 'ET', name: 'Éthiopie', flag: '🇪🇹', rate: 15, currency: 'ETB' },
  { code: 'GA', name: 'Gabon', flag: '🇬🇦', rate: 18, currency: 'XAF' },
  { code: 'GH', name: 'Ghana', flag: '🇬🇭', rate: 15, currency: 'GHS' },
  { code: 'GQ', name: 'Guinée équatoriale', flag: '🇬🇶', rate: 15, currency: 'XAF' },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪', rate: 16, currency: 'KES' },
  { code: 'LS', name: 'Lesotho', flag: '🇱🇸', rate: 15, currency: 'LSL' },
  { code: 'MA', name: 'Maroc', flag: '🇲🇦', rate: 20, currency: 'MAD' },
  { code: 'ML', name: 'Mali', flag: '🇲🇱', rate: 18, currency: 'XOF' },
  { code: 'MU', name: 'Maurice', flag: '🇲🇺', rate: 15, currency: 'MUR' },
  { code: 'MZ', name: 'Mozambique', flag: '🇲🇿', rate: 16, currency: 'MZN' },
  { code: 'NA', name: 'Namibie', flag: '🇳🇦', rate: 15, currency: 'NAD' },
  { code: 'NE', name: 'Niger', flag: '🇳🇪', rate: 19, currency: 'XOF' },
  { code: 'NG', name: 'Nigeria', flag: '🇳🇬', rate: 7.5, currency: 'NGN' },
  { code: 'RW', name: 'Rwanda', flag: '🇷🇼', rate: 18, currency: 'RWF' },
  { code: 'SN', name: 'Sénégal', flag: '🇸🇳', rate: 18, currency: 'XOF' },
  { code: 'ZA', name: 'Afrique du Sud', flag: '🇿🇦', rate: 15, currency: 'ZAR' },
  { code: 'TD', name: 'Tchad', flag: '🇹🇩', rate: 17.5, currency: 'XAF' },
  { code: 'TG', name: 'Togo', flag: '🇹🇬', rate: 18, currency: 'XOF' },
  { code: 'TN', name: 'Tunisie', flag: '🇹🇳', rate: 19, currency: 'TND' },
  { code: 'TZ', name: 'Tanzanie', flag: '🇹🇿', rate: 18, currency: 'TZS' },
  { code: 'UG', name: 'Ouganda', flag: '🇺🇬', rate: 18, currency: 'UGX' },
  { code: 'ZM', name: 'Zambie', flag: '🇿🇲', rate: 16, currency: 'ZMW' },
  { code: 'OTHER', name: 'Autre pays', flag: '🌍', rate: 0, currency: null },
];

export const DEFAULT_COUNTRY_CODE = 'CG';

const CURRENCY_LABELS: Record<string, string> = {
  AOA: 'Kwanza', DZD: 'Dinar algérien', XOF: 'Franc CFA (BCEAO)', BWP: 'Pula',
  CDF: 'Franc congolais', XAF: 'Franc CFA (BEAC)', EGP: 'Livre égyptienne', SZL: 'Lilangeni',
  ETB: 'Birr éthiopien', GHS: 'Cedi ghanéen', KES: 'Shilling kényan', LSL: 'Loti',
  MAD: 'Dirham marocain', MUR: 'Roupie mauricienne', MZN: 'Metical', NAD: 'Dollar namibien',
  NGN: 'Naira nigérian', RWF: 'Franc rwandais', ZAR: 'Rand', TND: 'Dinar tunisien',
  TZS: 'Shilling tanzanien', UGX: 'Shilling ougandais', ZMW: 'Kwacha zambien',
};

export interface CurrencyInfo {
  code: string;
  label: string;
  symbol: string;
}

const EXTRA_CURRENCIES: CurrencyInfo[] = [
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'USD', label: 'Dollar américain', symbol: '$' },
  { code: 'GBP', label: 'Livre sterling', symbol: '£' },
  { code: 'CHF', label: 'Franc suisse', symbol: 'CHF' },
  { code: 'CAD', label: 'Dollar canadien', symbol: 'CA$' },
];

export const CURRENCIES: CurrencyInfo[] = (() => {
  const seen = new Set<string>();
  const list: CurrencyInfo[] = [];
  for (const country of VAT_COUNTRIES) {
    if (!country.currency || seen.has(country.currency)) continue;
    seen.add(country.currency);
    const name = CURRENCY_LABELS[country.currency];
    list.push({
      code: country.currency,
      label: name ? `${country.currency} — ${name}` : country.currency,
      symbol: country.currency,
    });
  }
  for (const extra of EXTRA_CURRENCIES) {
    if (!seen.has(extra.code)) list.push(extra);
  }
  return list;
})();

export const getVatCountry = (code?: string | null): VatCountry =>
  VAT_COUNTRIES.find((c) => c.code === code)
  || VAT_COUNTRIES.find((c) => c.code === DEFAULT_COUNTRY_CODE)!;

export const getCurrencyInfo = (code?: string | null): CurrencyInfo =>
  CURRENCIES.find((c) => c.code === code) || CURRENCIES.find((c) => c.code === 'XAF')!;

export const getVatRatesForCountry = (code?: string | null) => {
  const country = getVatCountry(code);
  const rates: { label: string; value: number; includesSurcharge?: boolean }[] = [{ label: `${country.rate}%`, value: country.rate }];
  if (country.totalRate) rates.push({ label: `${country.totalRate}%`, value: country.totalRate, includesSurcharge: true });
  if (country.rate !== 0) rates.push({ label: '0%', value: 0 });
  return { country, rates };
};

export const getDefaultVatRate = (code?: string | null) => {
  const country = getVatCountry(code);
  return country.totalRate || country.rate;
};

/** Préférences locales (mêmes clés que le mobile : trivida_country, trivida_currency…). */
export const getStoredCountryCode = () => getSettings().country || storage.get('country') || DEFAULT_COUNTRY_CODE;
export const getStoredCurrency = () => storage.get('currency') || 'XAF';
export const getStoredApiKey = () => storage.get('api_key') || '';

export const setStoredCountry = (code: string) => {
  storage.set('country', code);
  saveSettings({ country: code });
  const country = getVatCountry(code);
  if (country.currency) {
    storage.set('currency', country.currency);
    storage.set('currency_manual', '1');
  }
};

export const setStoredCurrency = (code: string) => {
  storage.set('currency', code);
  storage.set('currency_manual', '1');
};

export interface ServerPreferences {
  country?: string | null;
  currency?: string | null;
  monthlyBudget?: number | null;
  language?: string;
  theme?: string;
  notifications?: boolean;
  badges?: { id: string; earnedAt?: number }[];
  hasApiKey?: boolean;
  apiKey?: string | null;
  stats?: { streak?: number; healthScore?: number };
}

/** GET /intel/preferences — même route et même payload que le mobile (ProfileSync). */
export const fetchPreferences = async (): Promise<ServerPreferences | null> => {
  try {
    const res = await authenticatedFetch('/intel/preferences', { silent: true });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.success) return null;
    return body.data as ServerPreferences;
  } catch {
    return null;
  }
};

/** POST /intel/preferences — accepte country, currency, monthlyBudget, apiKey, badges. */
export const pushPreferences = async (patch: Partial<ServerPreferences>): Promise<ServerPreferences | null> => {
  try {
    const res = await authenticatedFetch('/intel/preferences', {
      method: 'POST',
      silent: true,
      body: JSON.stringify(patch),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.success) return null;
    return body.data as ServerPreferences;
  } catch {
    return null;
  }
};

/** Applique les préférences du compte (source de vérité) au stockage local. */
export const applyServerPreferences = (prefs: ServerPreferences | null): void => {
  if (!prefs) return;
  if (prefs.country) {
    storage.set('country', prefs.country);
    saveSettings({ country: prefs.country });
  }
  if (prefs.currency) {
    storage.set('currency', prefs.currency);
    storage.set('currency_manual', '1');
  }
  if (Number(prefs.monthlyBudget) > 0) {
    saveSettings({ monthlyBudget: Number(prefs.monthlyBudget) });
  }
  if (typeof prefs.apiKey === 'string' && prefs.apiKey.trim()) {
    storage.set('api_key', prefs.apiKey.trim());
  }
};
