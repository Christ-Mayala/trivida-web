'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { storage } from '@/lib/storage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPromptOutcome = 'accepted' | 'dismissed' | 'unavailable';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
let listening = false;

const notify = () => listeners.forEach((fn) => fn());

function ensureListeners() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    notify();
  });
  if (window.matchMedia?.('(display-mode: standalone)').matches) installed = true;
}

/** Indique si le navigateur propose l'installation directe de l'application. */
export function canInstallApp(): boolean {
  ensureListeners();
  return !installed && !!deferredPrompt;
}

/** Indique si l'application est déjà ouverte en mode installé (standalone). */
export function isAppInstalled(): boolean {
  ensureListeners();
  return installed;
}

/** S'abonne aux changements d'état d'installation (invite disponible, app installée). */
export function subscribeInstallState(listener: () => void): () => void {
  ensureListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Déclenche l'invite d'installation native si elle est disponible. */
export async function promptAppInstall(): Promise<InstallPromptOutcome> {
  ensureListeners();
  if (!deferredPrompt) return 'unavailable';
  await deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
  deferredPrompt = null;
  notify();
  return choice.outcome;
}

/** Invite d'installation discrète : n'apparaît que si le navigateur la propose. */
export function InstallPrompt({ variant = 'sidebar' }: { variant?: 'sidebar' | 'mobile' }) {
  const [, setTick] = useState(0);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    ensureListeners();
    setDismissed(storage.get('pwa_install_dismissed') === 'true');
    const update = () => setTick((n) => n + 1);
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  if (dismissed || installed || !deferredPrompt) return null;

  const install = async () => {
    await promptAppInstall();
  };

  const dismiss = () => {
    storage.set('pwa_install_dismissed', 'true');
    setDismissed(true);
  };

  if (variant === 'mobile') {
    return (
      <div className="install-chip">
        <button type="button" className="install-chip-btn" onClick={install}>
          <Download size={14} /> Installer Trivida
        </button>
        <button type="button" className="install-chip-close" aria-label="Masquer l’invite d’installation" onClick={dismiss}>
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="install-sidebar">
      <button type="button" className="install-sidebar-btn" onClick={install}>
        <Download size={17} />
        <span className="nav-label">Installer l’application</span>
      </button>
      <button type="button" className="install-sidebar-close" aria-label="Masquer l’invite d’installation" onClick={dismiss}>
        <X size={13} />
      </button>
    </div>
  );
}
