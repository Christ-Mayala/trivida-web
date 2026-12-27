'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { completeOAuth } = useAuth();
  const [message, setMessage] = useState('Connexion en cours…');

  useEffect(() => {
    const token = searchParams.get('token');
    const refreshToken = searchParams.get('refreshToken') || '';
    (async () => {
      if (!token) {
        setMessage('Jeton manquant. Redirection vers la connexion…');
        router.replace('/login');
        return;
      }
      const ok = await completeOAuth(token, refreshToken);
      if (ok) {
        // Nettoie l'URL (retire les jetons) puis redirige.
        window.history.replaceState({}, '', '/dashboard');
        router.replace('/dashboard');
      } else {
        setMessage('Connexion Google échouée. Redirection…');
        router.replace('/login');
      }
    })();
  }, [searchParams, completeOAuth, router]);

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <p className="muted">{message}</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <React.Suspense fallback={<div className="auth-page"><div className="auth-card"><p className="muted">Chargement…</p></div></div>}>
      <CallbackContent />
    </React.Suspense>
  );
}
