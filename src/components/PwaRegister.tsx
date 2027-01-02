'use client';

import { useEffect } from 'react';
import { isAppInstalled } from './InstallPrompt';

/** Enregistre le service worker qui rend l'app disponible hors ligne. */
export function PwaRegister() {
  useEffect(() => {
    // Écouter l’invite native dès la page de connexion.
    isAppInstalled();
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* le service worker est un bonus : l'app reste utilisable sans lui */
      });
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register);
    return () => window.removeEventListener('load', register);
  }, []);
  return null;
}
