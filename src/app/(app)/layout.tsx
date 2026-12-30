'use client';

import './studio.css';
import { syncPrivacy } from '@/lib/webPrivacy';
import { getSettings } from '@/lib/settings';
import { authenticatedJson } from '@/lib/api';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { AppShell } from '@/components/AppShell';
import { lockedMessage, securityService } from '@/lib/security';
import { syncService } from '@/lib/sync';
import { Splash } from '@/components/Splash';

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [lockMs, setLockMs] = useState(0);
  const [useRecovery, setUseRecovery] = useState(false);

  useEffect(() => {
    setLockMs(securityService.getLockRemainingMs());
    const timer = setInterval(() => {
      const remaining = securityService.getLockRemainingMs();
      setLockMs(remaining);
      if (remaining <= 0) setError('');
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockMs > 0) return;
    if (useRecovery) {
      const res = await securityService.verifyRecoveryCodeGuarded(pin);
      if (res.ok) {
        securityService.removePin();
        onUnlock();
      } else if (res.locked) {
        setError(lockedMessage(res.remaining || 0));
        setLockMs(res.remaining || 0);
        setPin('');
      } else {
        setError('Code de récupération invalide.');
        setPin('');
      }
      return;
    }
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Le code doit contenir 4 à 6 chiffres.');
      return;
    }
    const res = await securityService.verifyPinGuarded(pin);
    if (res.ok) {
      onUnlock();
    } else if (res.locked) {
      setError(lockedMessage(res.remaining || 0));
      setLockMs(res.remaining || 0);
      setPin('');
    } else {
      setError('Code incorrect. Réessayez.');
      setPin('');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: 380, textAlign: 'center' }}>
        <div className="auth-logo" style={{ margin: '0 auto 14px' }}>
          {useRecovery ? <KeyRound size={28} /> : <Lock size={28} />}
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 6 }}>Trivida</h1>
        <p className="muted" style={{ marginBottom: 18 }}>
          {useRecovery ? 'Saisissez votre code de récupération (TRV-XXXXXXXX).' : 'Saisissez votre code PIN pour déverrouiller.'}
        </p>
        {error && <div className="error-box">{error}</div>}
        <form onSubmit={submit}>
          <input
            className="input"
            style={{ textAlign: 'center', fontSize: 20, letterSpacing: 6, marginBottom: 14 }}
            type={useRecovery ? 'text' : 'password'}
            inputMode={useRecovery ? 'text' : 'numeric'}
            maxLength={useRecovery ? 12 : 6}
            placeholder={useRecovery ? 'TRV-XXXXXXXX' : '••••'}
            value={pin}
            onChange={(e) => setPin(useRecovery ? e.target.value.toUpperCase() : e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            autoFocus
            disabled={lockMs > 0}
          />
          <button type="submit" className="btn btn-block" disabled={lockMs > 0}>
            {lockMs > 0 ? lockedMessage(lockMs) : 'Déverrouiller'}
          </button>
        </form>
        <button className="link small" style={{ marginTop: 16 }} onClick={() => { setUseRecovery((v) => !v); setPin(''); setError(''); }}>
          {useRecovery ? 'Utiliser le code PIN' : 'Code PIN oublié ? Code de récupération'}
        </button>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { loading, user, isGuest } = useAuth();
  const [locked, setLocked] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!loading && !user && !isGuest) {
      router.replace('/login');
    }
  }, [loading, user, isGuest, router]);

  useEffect(() => {
    if (securityService.isPinEnabled()) setLocked(true);
    setChecked(true);
  }, []);

  useEffect(() => {
    if (!user) return;
    const update = () => { void syncPrivacy(); };
    void syncPrivacy().then(ok => {
      if (ok && getSettings().analyticsEnabled && !sessionStorage.getItem('trivida_counted')) {
        sessionStorage.setItem('trivida_counted', '1');
        void authenticatedJson('/auth/web/visit', { method: 'POST', body: '{}' })
          .catch(() => sessionStorage.removeItem('trivida_counted'));
      }
    });
    window.addEventListener('focus', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('focus', update);
      window.removeEventListener('online', update);
    };
  }, [user]);

  useEffect(() => {
    let last = Date.now();
    const check = () => {
      if (Date.now() - last >= 5 * 60_000 && securityService.isPinEnabled()) setLocked(true);
    };
    const activity = () => { check(); last = Date.now(); };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    events.forEach(name => window.addEventListener(name, activity, true));
    window.addEventListener('focus', check);
    const timer = setInterval(check, 5000);
    return () => {
      clearInterval(timer);
      events.forEach(name => window.removeEventListener(name, activity, true));
      window.removeEventListener('focus', check);
    };
  }, []);

  // Synchronisation au retour de la connexion et périodique tant qu'un compte est connecté.
  useEffect(() => {
    if (!user) return;
    void syncService.sync();
    const onOnline = () => void syncService.sync();
    window.addEventListener('online', onOnline);
    const timer = setInterval(() => {
      if (navigator.onLine) void syncService.sync();
    }, 60_000);
    return () => {
      window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
  }, [user]);

  if (loading || (!user && !isGuest)) {
    return <Splash />;
  }

  if (!checked) return null;

  return (
    <>
      {!locked && <AppShell>{children}</AppShell>}
      {locked && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 500, background: 'var(--background)' }}>
          <LockScreen onUnlock={() => setLocked(false)} />
        </div>
      )}
    </>
  );
}
