'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Mail, KeyRound, Lock, ArrowRight, Sparkles, Cloud, WifiOff, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { ErrorBox, Field, NoticeBox } from '@/components/ui';
import { AuthShell } from '@/components/AuthShell';

const FEATURES = [
  { icon: Sparkles, label: 'Assistant financier IA' },
  { icon: Cloud, label: 'Synchronisation cloud' },
  { icon: WifiOff, label: 'Fonctionne hors ligne' },
  { icon: Shield, label: 'Données sécurisées' },
];

const STEPS = [
  { id: 'email', label: 'Email' },
  { id: 'code', label: 'Code' },
  { id: 'password', label: 'Nouveau mot de passe' },
] as const;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { user, requestPasswordReset, verifyResetCode, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const handleRequestReset = async () => {
    if (!email || !email.includes('@')) {
      setError('Veuillez saisir un email valide');
      return;
    }
    setLoading(true);
    setError('');
    const result = await requestPasswordReset(email);
    setLoading(false);
    if (result.success) {
      setNotice('Un code de réinitialisation a été envoyé à votre adresse email.');
      setStep('code');
    } else {
      setError(result.error || "Impossible d'envoyer le code");
    }
  };

  const handleVerifyReset = async () => {
    if (!/^\d{6}$/.test(code)) {
      setError('Veuillez saisir le code reçu par email');
      return;
    }
    setLoading(true);
    setError('');
    const result = await verifyResetCode(email, code);
    setLoading(false);
    if (result.success) {
      setStep('password');
    } else {
      setError(result.error || 'Code invalide');
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères');
      return;
    }
    setLoading(true);
    setError('');
    const result = await resetPassword(email, code, newPassword);
    setLoading(false);
    if (result.success) {
      setNotice('Mot de passe réinitialisé. Vous pouvez maintenant vous connecter.');
      setStep('email');
      setCode('');
      setNewPassword('');
    } else {
      setError(result.error || 'Impossible de réinitialiser le mot de passe');
    }
  };

  const currentStep = STEPS.findIndex((s) => s.id === step);

  return (
    <AuthShell
      tagline="Retrouvez votre accès en trois étapes, depuis votre boîte mail."
      features={FEATURES}
      title="Mot de passe oublié"
      subtitle="Réinitialisez votre mot de passe en trois étapes simples"
    >
      <ol className="auth-steps" aria-label="Étapes de réinitialisation">
        {STEPS.map((s, index) => {
          const state = index < currentStep ? 'done' : index === currentStep ? 'active' : '';
          return (
            <li key={s.id} className={`auth-step ${state}`} aria-current={state === 'active' ? 'step' : undefined}>
              <span className="auth-step-bar" aria-hidden="true" />
              <span className="auth-step-label">{s.label}</span>
            </li>
          );
        })}
      </ol>

      <ErrorBox message={error} />
      {notice && <NoticeBox>{notice}</NoticeBox>}

      {step === 'email' && (
        <form onSubmit={(e) => { e.preventDefault(); void handleRequestReset(); }} className="auth-form">
          <Field label="Email du compte">
            <div className="input-icon-wrap">
              <Mail size={16} className="input-icon" aria-hidden="true" />
              <input className="input input-with-icon" type="email" autoComplete="email" placeholder="vous@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </Field>
          <button className="btn btn-primary btn-block btn-lg" type="submit" aria-busy={loading} disabled={loading}>
            {loading ? 'Envoi…' : 'Envoyer le code'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={(e) => { e.preventDefault(); void handleVerifyReset(); }} className="auth-form">
          <Field label="Code reçu par email">
            <div className="input-icon-wrap">
              <KeyRound size={16} className="input-icon" aria-hidden="true" />
              <input className="input input-with-icon" autoComplete="one-time-code" inputMode="numeric" placeholder="Code à 6 chiffres" value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} />
            </div>
          </Field>
          <button className="btn btn-primary btn-block btn-lg" type="submit" aria-busy={loading} disabled={loading}>
            {loading ? 'Vérification…' : 'Vérifier le code'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      )}

      {step === 'password' && (
        <form onSubmit={(e) => { e.preventDefault(); void handleResetPassword(); }} className="auth-form">
          <Field label="Nouveau mot de passe">
            <div className="input-icon-wrap">
              <Lock size={16} className="input-icon" aria-hidden="true" />
              <input
                className="input input-with-icon"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimum 8 caractères"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
          <button className="btn btn-primary btn-block btn-lg" type="submit" aria-busy={loading} disabled={loading}>
            {loading ? 'Réinitialisation…' : 'Réinitialiser le mot de passe'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      )}

      <div className="auth-form-footer">
        <span>
          Vous avez déjà un compte ?{' '}
          <Link href="/login" className="link">Retour à la connexion</Link>
        </span>
      </div>
    </AuthShell>
  );
}
