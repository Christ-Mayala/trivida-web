'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useOnboarding } from '@/context/OnboardingProvider';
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
  const ios = navigator as Navigator & { standalone?: boolean };
  installed = !!ios.standalone || window.matchMedia('(display-mode: standalone)').matches;
}

export function isAppleMobile() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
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
  const event = deferredPrompt;
  deferredPrompt = null;
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return 'unavailable';
  } finally {
    notify();
  }
}

/** Propose le guide Safari sur iOS et l’invite native sur les navigateurs compatibles. */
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

  if (dismissed || installed || (!deferredPrompt && !isAppleMobile())) return null;

  const install = async () => {
    if (await promptAppInstall() === 'unavailable') window.location.assign('/installation');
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

const week = 7 * 24 * 60 * 60 * 1000;

export function DashboardInstall({ account }: { account: string }) {
  const router = useRouter();
  const { tourActive, screenTourActive } = useOnboarding();
  const key = 'install_after_' + account;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (tourActive || screenTourActive) {
      setVisible(false);
      return;
    }
    const sync = () => {
      setVisible(!isAppInstalled() && Number(storage.get(key) || 0) <= Date.now());
    };
    // Laisser le tutoriel du tableau de bord démarrer avant de proposer l’installation.
    const timer = window.setTimeout(sync, 2000);
    const unsubscribe = subscribeInstallState(sync);
    window.addEventListener('storage', sync);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('storage', sync);
    };
  }, [key, tourActive, screenTourActive]);

  function postpone() {
    storage.set(key, String(Date.now() + week));
    setVisible(false);
  }

  async function install() {
    const outcome = await promptAppInstall();
    postpone();
    if (outcome === 'unavailable') {
      const section = isAppleMobile() ? 'apple' : /Android/i.test(navigator.userAgent) ? 'android' : 'ordinateur';
      router.push('/installation#' + section);
    }
  }

  if (!visible || tourActive || screenTourActive) return null;
  return (
    <aside className="dashboard-install" aria-label="Installation de Trivida">
      <div>
        <strong>Gardez Trivida à portée de main</strong>
        <p>{isAppleMobile() ? 'Ajoutez Trivida à votre écran d’accueil.' : 'Ouvrez votre tableau de bord en un clic.'}</p>
      </div>
      <div className="dashboard-install-actions">
        <button type="button" className="btn" onClick={install}>
          <Download size={16} /> Installer Trivida
        </button>
        <button type="button" className="btn btn-outline" onClick={postpone}>Plus tard</button>
      </div>
    </aside>
  );
}
