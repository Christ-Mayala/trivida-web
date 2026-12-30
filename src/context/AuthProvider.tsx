'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, authenticatedFetch, expiresSoon, refreshAccessToken, sessionRequest, TOKEN_KEYS, type AuthPayload } from '@/lib/api';
import { storage, createUuid } from '@/lib/storage';
import { clearCollections, syncService, loadQueue } from '@/lib/sync';
import type { AppUser } from '@/lib/types';

interface AuthResult {
  success: boolean;
  error?: string;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  login: (email: string, password: string, remember?: boolean) => Promise<AuthResult>;
  register: (name: string, email: string, password: string, telephone: string, referralCode?: string) => Promise<AuthResult>;
  logout: (all?: boolean) => Promise<void>;
  enterGuestMode: () => void;
  completeOAuth: (token: string, refreshToken: string) => Promise<boolean>;
  updateProfile: (payload: Partial<AppUser>) => Promise<AuthResult>;
  refreshUser: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  verifyResetCode: (email: string, code: string) => Promise<AuthResult>;
  resetPassword: (email: string, code: string, password: string) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const assertOwner = (email: string) => {
  const previous = storage.getJSON<AppUser | null>(TOKEN_KEYS.USER, null);
  if (!previous || previous.email?.toLowerCase() === email.trim().toLowerCase()) return;
  if (loadQueue().some(item => !item.syncedAt)) throw new Error('Reconnectez le compte précédent pour synchroniser les modifications en attente.');
};

const saveSession = (token: string, remember: boolean, user: AppUser) => {
  const previous = storage.getJSON<AppUser | null>(TOKEN_KEYS.USER, null);
  if (previous && (previous._id || previous.id || previous.email) !== (user._id || user.id || user.email)) {
    if (loadQueue().some(item => !item.syncedAt)) throw new Error('Synchronisez le compte précédent avant de changer de compte.');
    clearCollections();
    for (const key of Object.keys(localStorage)) if (key.startsWith('trivida_')) localStorage.removeItem(key);
  }
  storage.remove('expired');
  storage.remove(TOKEN_KEYS.REFRESH);
  storage.set('remember', String(remember));
  storage.set('session_id', createUuid());
  sessionStorage.setItem('trivida_validated', storage.get('session_id') || '');
  storage.set(TOKEN_KEYS.ACCESS, token);

  storage.setJSON(TOKEN_KEYS.USER, user);
};

const clearSession = () => {
  storage.remove(TOKEN_KEYS.ACCESS);
  storage.remove(TOKEN_KEYS.REFRESH);
  storage.remove(TOKEN_KEYS.USER);
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    const expire = () => {
      setUser(null);
      setIsGuest(false);
      setSessionExpired(true);
      setLoading(false);
      if (window.location.pathname !== '/login') window.location.replace('/login');
    };
    const changed = (e: StorageEvent) => {
      if (e.key === 'trivida_session_id' || (e.key === 'trivida_access_token' && !e.newValue)) window.location.reload();
    };
    const maintain = () => {
      const current = storage.get(TOKEN_KEYS.ACCESS);
      if (current && navigator.onLine && expiresSoon(current)) void refreshAccessToken(current);
    };
    const timer = setInterval(maintain, 30000);
    window.addEventListener('storage', changed);
    window.addEventListener('focus', maintain);
    window.addEventListener('trivida-expired', expire);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', changed);
      window.removeEventListener('focus', maintain);
      window.removeEventListener('trivida-expired', expire);
    };
  }, []);

  useEffect(() => {
    const token = storage.get(TOKEN_KEYS.ACCESS);
    const savedUser = storage.getJSON<AppUser | null>(TOKEN_KEYS.USER, null);
    const verify = !!token && !!savedUser && (
      (storage.get('remember') === 'false' && sessionStorage.getItem('trivida_validated') !== storage.get('session_id')) ||
      !!storage.get(TOKEN_KEYS.REFRESH)
    );
    if (verify && (navigator.onLine || storage.get('remember') === 'false')) {
      void refreshAccessToken(token).then(ok => {
        if (ok) {
          sessionStorage.setItem('trivida_validated', storage.get('session_id') || '');
          setUser(savedUser);
        }
        else if (storage.get(TOKEN_KEYS.ACCESS)) setSessionExpired(true);
        setLoading(false);
      });
      return;
    }
    if (token && savedUser) setUser(savedUser);
    setIsGuest(storage.get('guest_mode') === 'true');
    setLoading(false);

    // Vérification du profil en arrière-plan, sans bloquer l'affichage.
    if (token && savedUser) {
      authApi
        .profile()
        .then((fresh) => {
          if (fresh && storage.get(TOKEN_KEYS.ACCESS)) {
            const merged = { ...savedUser, ...fresh };
            storage.setJSON(TOKEN_KEYS.USER, merged);
            setUser(merged);
          }
        })
        .catch(() => {
          /* session locale conservée hors ligne */
        });
    }
  }, []);

  const afterAuth = useCallback((token: string, remember: boolean, nextUser: AppUser, email: string) => {
    saveSession(token, remember, nextUser);
    storage.remove('guest_mode');
    storage.set('last_email', email);
    setUser(nextUser);
    setIsGuest(false);
    setSessionExpired(false);
    // Synchronisation initiale des données du compte.
    void syncService.sync();
  }, []);

  const login = useCallback(
    async (email: string, password: string, remember = false): Promise<AuthResult> => {
      try {
        assertOwner(email);
        const data = await authApi.login(email.trim(), password, remember);
        if (!data?.token) return { success: false, error: 'Réponse invalide du serveur' };
        afterAuth(data.token, data.remember, data.user, data.user?.email || email);
        return { success: true };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : 'Erreur de connexion' };
      }
    },
    [afterAuth],
  );

  const register = useCallback(
    async (name: string, email: string, password: string, telephone: string, referralCode?: string): Promise<AuthResult> => {
      try {
        assertOwner(email);
        const data = await authApi.register(name.trim(), email.trim(), password, telephone.trim());
        if (!data?.token) return { success: false, error: "Réponse invalide du serveur" };
        afterAuth(data.token, data.remember, data.user, data.user?.email || email);
        // Code de parrainage optionnel : validé après la création du compte (route /referral/validate).
        if (referralCode?.trim()) {
          authenticatedFetch('/referral/validate', {
            method: 'POST',
            body: JSON.stringify({ code: referralCode.trim().toUpperCase() }),
          }).catch(() => {});
        }
        return { success: true };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Erreur lors de l'inscription" };
      }
    },
    [afterAuth],
  );

  const completeOAuth = useCallback(async (token: string, refreshToken: string): Promise<boolean> => {
    if (!token) return false;
    try {
      const result = await sessionRequest<AuthPayload>('migrate', { refreshToken });
      const profile = await fetch((await import('@/lib/api')).API_BASE_URL + '/auth/profile', {
        headers: { Authorization: 'Bearer ' + result.token },
      });
      const fresh = (await profile.json()).data;
      if (profile.ok && fresh) {
        afterAuth(result.token, result.remember, fresh, fresh.email);
        return true;
      }
    } catch { /* Le compte local reste intact si le retour externe échoue. */ }
    clearSession();
    setUser(null);
    return false;
  }, [afterAuth]);

  const logout = useCallback(async (all = false) => {
    if (storage.get(TOKEN_KEYS.ACCESS)) {
      await syncService.sync().catch(() => false);
      if (!storage.get(TOKEN_KEYS.ACCESS)) return;
      if (loadQueue().some(item => !item.syncedAt) && !window.confirm('Des modifications restent à synchroniser. Les abandonner et se déconnecter ?')) return;
      await authApi.logout(all);
    }
    clearSession();
    clearCollections();
    // Purge complète du navigateur.
    if (typeof window !== 'undefined') {
      try { window.sessionStorage.clear(); } catch { /* ignore */ }
      try {
        for (let i = window.localStorage.length - 1; i >= 0; i--) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith('trivida_')) window.localStorage.removeItem(key);
        }
      } catch { /* ignore */ }
      if ('caches' in window) {
        caches.keys().then((keys) => keys.forEach((key) => caches.delete(key))).catch(() => {});
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
      }
    }
    setUser(null);
    setIsGuest(false);
    if (typeof window !== 'undefined') window.location.replace('/login');
  }, []);

  const enterGuestMode = useCallback(() => {
    if (storage.get(TOKEN_KEYS.USER)) return;
    storage.set('guest_mode', 'true');
    setIsGuest(true);
  }, []);

  const updateProfile = useCallback(async (payload: Partial<AppUser>): Promise<AuthResult> => {
    try {
      const fresh = await authApi.updateProfile(payload);
      setUser((prev) => {
        const merged = { ...(prev || {}), ...(fresh || payload) };
        storage.setJSON(TOKEN_KEYS.USER, merged);
        return merged;
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Erreur' };
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const fresh = await authApi.profile();
      if (!fresh) return;
      setUser((prev) => {
        const merged = { ...(prev || {}), ...fresh };
        storage.setJSON(TOKEN_KEYS.USER, merged);
        return merged;
      });
    } catch {
      /* session locale conservée hors ligne */
    }
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string): Promise<AuthResult> => {
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Erreur' };
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    try {
      await authApi.requestPasswordReset(email);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Erreur' };
    }
  }, []);

  const verifyResetCode = useCallback(async (email: string, code: string): Promise<AuthResult> => {
    try {
      await authApi.verifyResetCode(email, code);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Code invalide' };
    }
  }, []);

  const resetPassword = useCallback(async (email: string, code: string, password: string): Promise<AuthResult> => {
    try {
      await authApi.resetPassword(email, code, password);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Erreur' };
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isGuest,
      sessionExpired,
      clearSessionExpired: () => setSessionExpired(false),
      login,
      register,
      logout,
      enterGuestMode,
      completeOAuth,
      updateProfile,
      refreshUser,
      changePassword,
      requestPasswordReset,
      verifyResetCode,
      resetPassword,
    }),
    [user, loading, isGuest, sessionExpired, login, register, logout, enterGuestMode, completeOAuth, updateProfile, refreshUser, changePassword, requestPasswordReset, verifyResetCode, resetPassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
