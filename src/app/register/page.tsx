'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Mail, Lock, User, Phone, MapPin, ArrowRight, Sparkles, Cloud, WifiOff, Shield, Gift } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { startGoogleAuth } from '@/lib/googleAuth';
import { ErrorBox, Field } from '@/components/ui';
import { AuthShell } from '@/components/AuthShell';
import { GoogleIcon } from '@/components/GoogleIcon';

const FEATURES = [
  { icon: Sparkles, label: 'Gratuit pour commencer' },
  { icon: Cloud, label: 'Synchronisation cloud' },
  { icon: WifiOff, label: 'Fonctionne hors ligne' },
  { icon: Shield, label: 'Données sécurisées' },
];

const XAF_COUNTRIES = [
  { code: 'CG', label: 'Congo' },
  { code: 'CM', label: 'Cameroun' },
  { code: 'GA', label: 'Gabon' },
  { code: 'TD', label: 'Tchad' },
  { code: 'CF', label: 'République centrafricaine' },
  { code: 'GQ', label: 'Guinée équatoriale' },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [country, setCountry] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState('');

  const handleGoogle = async () => {
    setGoogleError('');
    setGoogleBusy(true);
    const res = await startGoogleAuth();
    setGoogleBusy(false);
    if (!res.ok && res.error) setGoogleError(res.error);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Veuillez entrer votre nom');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Veuillez entrer un email valide');
    if (password.length < 6) return setError('Le mot de passe doit contenir au moins 6 caractères');
    if (password !== confirmPassword) return setError('Les mots de passe ne correspondent pas');
    if (!country) return setError('Choisis ton pays pour définir ta devise (XAF)');

    setLoading(true);
    const result = await register(name, email, password, telephone, referralCode);
    setLoading(false);
    if (result.success) router.replace('/dashboard');
    else setError(result.error || "Erreur lors de l'inscription");
  };

  return (
    <AuthShell
      tagline="Un premier budget, un projet à financer. Commencez à votre rythme."
      features={FEATURES}
      title="Créer un compte"
      subtitle="Sauvegardez vos données et retrouvez-les sur tous vos appareils."
      wide
    >
      <ErrorBox message={error} />
      <form onSubmit={handleRegister} className="auth-form">
        <Field label="Nom complet">
          <div className="input-icon-wrap">
            <User size={16} className="input-icon" aria-hidden="true" />
            <input className="input input-with-icon" autoComplete="name" placeholder="Votre nom" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </Field>
        <Field label="Email">
          <div className="input-icon-wrap">
            <Mail size={16} className="input-icon" aria-hidden="true" />
            <input className="input input-with-icon" type="email" autoComplete="email" placeholder="vous@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </Field>
        <Field label="Téléphone (optionnel)">
          <div className="input-icon-wrap">
            <Phone size={16} className="input-icon" aria-hidden="true" />
            <input className="input input-with-icon" type="tel" autoComplete="tel" placeholder="+242 06 000 00 00" value={telephone} onChange={(e) => setTelephone(e.target.value)} />
          </div>
        </Field>
        <Field label="Code de parrainage (optionnel)">
          <div className="input-icon-wrap">
            <Gift size={16} className="input-icon" aria-hidden="true" />
            <input className="input input-with-icon" autoComplete="off" placeholder="Ex. TRV12345" value={referralCode} onChange={(e) => setReferralCode(e.target.value)} />
          </div>
        </Field>
        <Field label="Pays">
          <div className="input-icon-wrap">
            <MapPin size={16} className="input-icon" aria-hidden="true" />
            <select className="select input-with-icon" value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">Choisis ton pays</option>
              {XAF_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.label} (XAF)</option>
              ))}
            </select>
          </div>
        </Field>
        <Field label="Mot de passe">
          <div className="input-icon-wrap">
            <Lock size={16} className="input-icon" aria-hidden="true" />
            <input
              className="input input-with-icon"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="6 caractères minimum"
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
        <Field label="Confirmer le mot de passe">
          <div className="input-icon-wrap">
            <Lock size={16} className="input-icon" aria-hidden="true" />
            <input
              className="input input-with-icon"
              type="password"
              autoComplete="new-password"
              placeholder="Confirmez votre mot de passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </Field>
        <button className="btn btn-primary btn-block btn-lg" type="submit" aria-busy={loading} disabled={loading}>
          {loading ? 'Création…' : "S'inscrire"} <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>

      <div className="divider"><span>ou</span></div>
      <button type="button" className="btn btn-outline btn-block auth-oauth-btn" onClick={handleGoogle} aria-busy={googleBusy} disabled={googleBusy || loading}>
        <GoogleIcon /> {googleBusy ? 'Inscription…' : "S'inscrire avec Google"}
      </button>
      {googleError && <div className="auth-inline-error"><ErrorBox message={googleError} /></div>}

      <div className="auth-form-footer">
        <span>
          Déjà un compte ?{' '}
          <Link href="/login" className="link">Se connecter</Link>
        </span>
      </div>
    </AuthShell>
  );
}
