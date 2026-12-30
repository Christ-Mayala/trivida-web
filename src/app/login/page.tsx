'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Mail, Lock, ArrowRight, Sparkles, Cloud, WifiOff, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { storage } from '@/lib/storage';
import { startGoogleAuth } from '@/lib/googleAuth';
import { ErrorBox, Field } from '@/components/ui';
import { AuthShell } from '@/components/AuthShell';
import { GoogleIcon } from '@/components/GoogleIcon';

const FEATURES = [
  { icon: Sparkles, label: 'Assistant financier IA' },
  { icon: Cloud, label: 'Synchronisation cloud' },
  { icon: WifiOff, label: 'Fonctionne hors ligne' },
  { icon: Shield, label: 'Données sécurisées' },
];

export default function LoginPage() {
  const router = useRouter();
  const { login, user } = useAuth();
  const [email, setEmail] = useState('');
  const [remember, setRemember] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState('');

  useEffect(() => {
    if (storage.get('expired')) setError('Session expirée. Reconnectez-vous pour retrouver vos modifications locales.');
    const lastEmail = storage.get('last_email');
    if (lastEmail) setEmail(lastEmail);
  }, []);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Veuillez remplir tous les champs');
      return;
    }
    setLoading(true);
    setError('');
    const result = await login(email.trim(), password, remember);
    setLoading(false);
    if (result.success) router.replace('/dashboard');
    else setError(result.error || 'Une erreur est survenue');
  };

  const handleGoogle = async () => {
    setGoogleError('');
    setGoogleBusy(true);
    const res = await startGoogleAuth();
    setGoogleBusy(false);
    if (!res.ok && res.error) setGoogleError(res.error);
  };

  return (
    <AuthShell
      tagline="Vos finances personnelles et votre activité, au même endroit."
      features={FEATURES}
      title="Connexion"
      subtitle="Accédez à votre espace financier"
    >
      <ErrorBox message={error} />
      <form onSubmit={handleLogin} className="auth-form">
        <Field label="Email">
          <div className="input-icon-wrap">
            <Mail size={16} className="input-icon" aria-hidden="true" />
            <input
              className="input input-with-icon"
              type="email"
              autoComplete="email"
              placeholder="vous@exemple.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </Field>
        <Field label="Mot de passe">
          <div className="input-icon-wrap">
            <Lock size={16} className="input-icon" aria-hidden="true" />
            <input
              className="input input-with-icon"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="icon-suffix"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>
        <label className="row" style={{ cursor: 'pointer', marginBlock: 12 }}>
          <input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />
          Rester connecté sur cet appareil
        </label>
        <button className="btn btn-primary btn-block btn-lg" type="submit" aria-busy={loading} disabled={loading}>
          {loading ? 'Connexion…' : 'Se connecter'} <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>

      <div className="divider"><span>ou</span></div>
      <button type="button" className="btn btn-outline btn-block auth-oauth-btn" onClick={handleGoogle} aria-busy={googleBusy} disabled={googleBusy || loading}>
        <GoogleIcon /> {googleBusy ? 'Connexion…' : 'Continuer avec Google'}
      </button>
      {googleError && <div className="auth-inline-error"><ErrorBox message={googleError} /></div>}

      <div className="auth-form-footer">
        <Link href="/forgot-password" className="link">Mot de passe oublié ?</Link>
        <span>
          Pas de compte ?{' '}
          <Link href="/register" className="link">S&apos;inscrire</Link>
        </span>
      </div>
    </AuthShell>
  );
}
