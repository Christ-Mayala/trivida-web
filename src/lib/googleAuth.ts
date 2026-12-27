'use client';

import { authApi } from './api';

/**
 * Connexion Google du mobile (`useGoogleAuth`) : le backend gère le handshake sur
 * `GET /api/auth/google?app=Trivida&redirect_uri=...` puis redirige vers Google.
 * La route existe sur dryApi (302 vers accounts.google.com) : on navigue directement,
 * comme le mobile qui ouvre cette URL.
 */
export const startGoogleAuth = async (): Promise<{ ok: boolean; error?: string }> => {
  try {
    window.location.href = authApi.googleAuthUrl(`${window.location.origin}/auth/callback`);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Impossible de lancer la connexion Google. Vérifiez votre connexion internet, puis réessayez.",
    };
  }
};
