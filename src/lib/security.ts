'use client';

import { storage } from './storage';

/** Sécurité web : code PIN (haché SHA-256 + sel), verrouillage progressif, code de récupération. */
const PIN_KEY = 'pin';
const RECOVERY_KEY = 'pin_recovery';
const FAILURES_KEY = 'pin_failures';

export const PIN_RULES = {
  LOCK_THRESHOLD_1: 3,
  LOCK_DURATION_1: 30 * 1000,
  LOCK_THRESHOLD_2: 5,
  LOCK_DURATION_2: 5 * 60 * 1000,
};

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const sha256 = async (value: string) => {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return toHex(hash);
};

const randomHex = (bytes = 16) => {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return toHex(arr.buffer);
};

export const generateRecoveryCode = () => {
  let code = 'TRV-';
  for (let i = 0; i < 8; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
};

interface StoredHash {
  v: number;
  salt: string;
  hash: string;
}

interface FailureState {
  count: number;
  lockedUntil: number;
}

const getFailures = (): FailureState => storage.getJSON<FailureState>(FAILURES_KEY, { count: 0, lockedUntil: 0 });

export const securityService = {
  isPinEnabled: () => Boolean(storage.get(PIN_KEY)),

  async setPin(pin: string) {
    const salt = randomHex();
    const hash = await sha256(`${salt}:${pin}`);
    storage.setJSON(PIN_KEY, { v: 1, salt, hash } satisfies StoredHash);
  },

  async verifyPin(pin: string): Promise<boolean> {
    const stored = storage.getJSON<StoredHash | null>(PIN_KEY, null);
    if (!stored) return false;
    const hash = await sha256(`${stored.salt}:${pin}`);
    return hash === stored.hash;
  },

  removePin() {
    storage.remove(PIN_KEY);
    storage.remove(RECOVERY_KEY);
    storage.remove(FAILURES_KEY);
  },

  getLockRemainingMs(): number {
    const f = getFailures();
    return Math.max(0, f.lockedUntil - Date.now());
  },

  async verifyPinGuarded(pin: string): Promise<{ ok: boolean; locked?: boolean; remaining?: number }> {
    const failures = getFailures();
    if (failures.lockedUntil > Date.now()) {
      return { ok: false, locked: true, remaining: failures.lockedUntil - Date.now() };
    }
    const ok = await this.verifyPin(pin);
    if (ok) {
      storage.remove(FAILURES_KEY);
      return { ok: true };
    }
    const count = failures.count + 1;
    let lockedUntil = 0;
    if (count >= PIN_RULES.LOCK_THRESHOLD_2) lockedUntil = Date.now() + PIN_RULES.LOCK_DURATION_2;
    else if (count >= PIN_RULES.LOCK_THRESHOLD_1) lockedUntil = Date.now() + PIN_RULES.LOCK_DURATION_1;
    storage.setJSON(FAILURES_KEY, { count, lockedUntil });
    if (lockedUntil > Date.now()) {
      return { ok: false, locked: true, remaining: lockedUntil - Date.now() };
    }
    return { ok: false };
  },

  async setRecoveryCode(code: string) {
    const salt = randomHex();
    const hash = await sha256(`${salt}:${code}`);
    storage.setJSON(RECOVERY_KEY, { v: 1, salt, hash } satisfies StoredHash);
  },

  hasRecoveryCode: () => Boolean(storage.get(RECOVERY_KEY)),

  async verifyRecoveryCode(code: string): Promise<boolean> {
    const stored = storage.getJSON<StoredHash | null>(RECOVERY_KEY, null);
    if (!stored) return false;
    const hash = await sha256(`${stored.salt}:${code}`);
    return hash === stored.hash;
  },

  async verifyRecoveryCodeGuarded(code: string): Promise<{ ok: boolean; locked?: boolean; remaining?: number }> {
    const failures = getFailures();
    if (failures.lockedUntil > Date.now()) {
      return { ok: false, locked: true, remaining: failures.lockedUntil - Date.now() };
    }
    const ok = await this.verifyRecoveryCode(code.trim().toUpperCase());
    if (ok) {
      storage.remove(FAILURES_KEY);
      return { ok: true };
    }
    const count = failures.count + 1;
    let lockedUntil = 0;
    if (count >= PIN_RULES.LOCK_THRESHOLD_2) lockedUntil = Date.now() + PIN_RULES.LOCK_DURATION_2;
    else if (count >= PIN_RULES.LOCK_THRESHOLD_1) lockedUntil = Date.now() + PIN_RULES.LOCK_DURATION_1;
    storage.setJSON(FAILURES_KEY, { count, lockedUntil });
    if (lockedUntil > Date.now()) {
      return { ok: false, locked: true, remaining: lockedUntil - Date.now() };
    }
    return { ok: false };
  },
};

export const lockedMessage = (remainingMs: number) => {
  const totalMinutes = Math.ceil(Math.max(0, remainingMs) / 60000);
  if (totalMinutes >= 60) return `Trop de tentatives. Réessayez dans ${Math.ceil(totalMinutes / 60)} h.`;
  if (totalMinutes >= 2) return `Trop de tentatives. Réessayez dans ${totalMinutes} min.`;
  return 'Trop de tentatives. Patientez quelques secondes.';
};
