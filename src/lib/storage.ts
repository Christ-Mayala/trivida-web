'use client';

/** Accès localStorage sûr (côté client uniquement). */
const PREFIX = 'trivida_';
const isBrowser = () => typeof window !== 'undefined';

export const storage = {
  get(key: string): string | null {
    if (!isBrowser()) return null;
    try {
      return window.localStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    if (!isBrowser()) return;
    try {
      window.localStorage.setItem(PREFIX + key, value);
    } catch {
      /* quota / mode privé */
    }
  },
  remove(key: string) {
    if (!isBrowser()) return;
    try {
      window.localStorage.removeItem(PREFIX + key);
    } catch {
      /* ignore */
    }
  },
  getJSON<T>(key: string, fallback: T): T {
    const raw = this.get(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
  setJSON(key: string, value: unknown) {
    this.set(key, JSON.stringify(value));
  },
};

/**
 * Identifiant local numérique croissant, comme les id SQLite du mobile.
 * L'API de synchronisation attend un localId convertible en nombre.
 */
let lastNumericId = 0;
export const createId = () => {
  const base = Date.now() * 1000;
  lastNumericId = Math.max(base, lastNumericId + 1);
  return String(lastNumericId);
};

export const createUuid = () => {
  if (isBrowser() && typeof window.crypto !== 'undefined' && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

export const getOrCreateDeviceId = () => {
  let deviceId = storage.get('device_id');
  if (!deviceId) {
    deviceId = createUuid();
    storage.set('device_id', deviceId);
  }
  return deviceId;
};
