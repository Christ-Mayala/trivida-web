'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, authenticatedFetch, TOKEN_KEYS } from '@/lib/api';
import { storage } from '@/lib/storage';
import { clearCollections, syncService } from '@/lib/sync';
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
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (name: string, email: string, password: string, telephone: string, referralCode?: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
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

const saveSession = (token: string, refreshToken: string, user: AppUser) => {
  storage.set(TOKEN_KEYS.ACCESS, token);
  storage.set(TOKEN_KEYS.REFRESH, refreshToken);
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
    const token = storage.get(TOKEN_KEYS.ACCESS);
    const savedUser = storage.getJSON<AppUser | null>(TOKEN_KEYS.USER, null);
    if (token && savedUser) setUser(savedUser);
    setIsGuest(storage.get('guest_mode') === 'true');
    setLoading(false);

    // Vérification du profil en arrière-plan, sans bloquer l'affichage.
    if (token && savedUser) {
      authApi
        .profile()
        .then((fresh) => {
          if (fresh) {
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

  const afterAuth = useCallback((token: string, refreshToken: string, nextUser: AppUser, email: string) => {
    saveSession(token, refreshToken, nextUser);
    storage.remove('guest_mode');
    storage.set('last_email', email);
    setUser(nextUser);
    setIsGuest(false);
    setSessionExpired(false);
    // Synchronisation initiale des données du compte.
    void syncService.sync();
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const data = await authApi.login(email.trim(), password);
        if (!data?.token) return { success: false, error: 'Réponse invalide du serveur' };
        afterAuth(data.token, data.refreshToken, data.user, data.user?.email || email);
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
        const data = await authApi.register(name.trim(), email.trim(), password, telephone.trim());
        if (!data?.token) return { success: false, error: "Réponse invalide du serveur" };
        afterAuth(data.token, data.refreshToken, data.user, data.user?.email || email);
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
    storage.set(TOKEN_KEYS.ACCESS, token);
    if (refreshToken) storage.set(TOKEN_KEYS.REFRESH, refreshToken);
    try {
      const fresh = await authApi.profile();
      if (fresh) {
        storage.setJSON(TOKEN_KEYS.USER, fresh);
        setUser(fresh);
        setIsGuest(false);
        storage.remove('guest_mode');
        void syncService.sync();
        return true;
      }
    } catch {
      /* session invalide */
    }
    clearSession();
    clearCollections();
    setUser(null);
    return false;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (storage.get(TOKEN_KEYS.ACCESS)) {
        await syncService.sync().catch(() => false);
        await authApi.logout();
      }
    } finally {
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
    }
  }, []);

  const enterGuestMode = useCallback(() => {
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
