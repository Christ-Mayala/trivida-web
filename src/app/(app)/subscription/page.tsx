'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, CreditCard, Crown, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { senepayApi } from '@/lib/api';
import { Badge, PageHeader } from '@/components/ui';

type PlanId = 'premium' | 'business';
type BillingMode = 'monthly' | 'annual';

interface Plan {
  id: PlanId;
  name: string;
  monthly: number;
  annual: number;
  description: string;
  features: string[];
}

const PLANS: Record<PlanId, Plan> = {
  premium: {
    id: 'premium',
    name: 'Premium',
    monthly: 2000,
    annual: 18000,
    description: 'Pour les particuliers qui veulent un suivi complet et des rapports avancés.',
    features: [
      'Assistant IA quotidien',
      'Objectifs d’épargne illimités',
      'Rapports avancés et exports',
      '3 appareils',
      'Module Business activé',
    ],
  },
  business: {
    id: 'business',
    name: 'Business',
    monthly: 8000,
    annual: 72000,
    description: 'Pour les activités et les équipes qui ont besoin de collaboration et de fonctions étendues.',
    features: [
      'Tout le plan Premium',
      'Collaboration et espaces Business',
      'Jusqu’à 3 membres inclus',
      'Fonctions avancées de décision et de prévision',
      '3 appareils',
    ],
  },
};

const BILLING_LABEL: Record<BillingMode, string> = {
  monthly: 'Mensuel',
  annual: 'Annuel',
};

function formatAmount(value: number) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'XAF',
    maximumFractionDigits: 0,
  }).format(value);
}

function displayPlan(user?: {
  plan?: string;
  premiumPlan?: string;
  isPremium?: boolean;
  premiumUntil?: string | null;
} | null) {
  const raw = user?.premiumPlan || user?.plan;
  if (raw === 'premium') return 'Premium';
  if (raw === 'business') return 'Business';
  if (raw === 'free' || raw === 'basic' || raw === 'starter' || !raw) return 'Gratuit';
  return raw;
}

export default function SubscriptionPage() {
  const { user, refreshUser } = useAuth();
  const [planId, setPlanId] = useState<PlanId>('premium');
  const [billingMode, setBillingMode] = useState<BillingMode>('monthly');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const handledRef = useRef(false);

  const current = displayPlan(user);
  const activePlan = user?.premiumPlan === 'premium' || user?.premiumPlan === 'business'
    ? user.premiumPlan
    : user?.plan === 'premium' || user?.plan === 'business'
      ? user.plan
      : 'free';
  const hasActivePaidPlan = activePlan !== 'free';
  const billingApiMode: BillingMode = billingMode;

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('sessionToken') || params.get('token') || params.get('session');
    if (!token) {
      if (params.get('canceled') === '1') {
        setMessage('Paiement annulé. Tu peux réessayer quand tu veux.');
      }
      return;
    }

    let active = true;
    setBusy('activating');
    senepayApi.activateCheckout(token)
      .then(async (result) => {
        if (!active) return;
        if (result.activated || result.duplicate) {
          await refreshUser();
          setMessage(result.duplicate
            ? 'Ce paiement était déjà enregistré. Ton abonnement est à jour.'
            : 'Paiement confirmé. Ton abonnement est maintenant actif.');
          setError('');
        } else {
          setMessage(`Paiement reçu, activation en attente (${result.status || 'statut inconnu'}).`);
          setError('');
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Impossible de confirmer le paiement.');
      })
      .finally(() => {
        if (active) setBusy(null);
      });

    return () => {
      active = false;
    };
  }, [refreshUser]);

  const startCheckout = async (targetId: PlanId) => {
    setPlanId(targetId);
    setBusy('checkout');
    setMessage('');
    setError('');
    try {
      const targetPlan = PLANS[targetId];
      const targetAmount = billingMode === 'monthly' ? targetPlan.monthly : targetPlan.annual;
      const successUrl = `${window.location.origin}/subscription?success=1`;
      const cancelUrl = `${window.location.origin}/subscription?canceled=1`;
      const session = await senepayApi.createCheckoutSession({
        amount: targetAmount,
        currency: 'XAF',
        country: 'CG',
        description: `Trivida ${targetPlan.name} — ${BILLING_LABEL[billingMode]}`,
        successUrl,
        cancelUrl,
        plan: targetId,
        billingMode: billingApiMode,
      });
      if (session.checkoutUrl) {
        window.location.assign(session.checkoutUrl);
        return;
      }
      setError('Le prestataire n’a pas renvoyé d’URL de paiement.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer la session de paiement.');
    } finally {
      setBusy(null);
    }
  };

  if (!user) {
    return (
      <div className="sub-page">
        <PageHeader title="Abonnement" subtitle="Choisis un plan pour activer les fonctions complètes de Trivida." />
        <div className="card sub-login-card">
          <span className="sub-login-icon" aria-hidden="true"><LockKeyhole size={20} /></span>
          <p className="muted">Connecte-toi pour voir et gérer ton abonnement.</p>
          <Link className="btn btn-sm" href="/login">Se connecter</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sub-page subscription-page">
      <PageHeader
        title="Abonnement"
        subtitle="Prix affichés en XAF. Le montant exact est validé par le serveur avant la création de la session de paiement."
        action={<Badge variant={hasActivePaidPlan ? 'success' : 'default'}>{current}</Badge>}
      />

      {message && <div className="notice-box" role="status">{message}</div>}
      {error && <div className="error-box" role="alert">{error}</div>}

      <section className={`sub-current ${hasActivePaidPlan ? 'is-paid' : ''}`}>
        <div className="sub-current-glow" aria-hidden="true" />
        <div className="sub-current-main">
          <span className="sub-current-label">Ton plan actuel</span>
          <strong className="sub-current-name">{current}</strong>
          {user?.premiumUntil && (
            <span className="sub-current-until">
              Valide jusqu’au {new Date(user.premiumUntil).toLocaleDateString('fr-FR')}
            </span>
          )}
        </div>
        <div className="sub-current-badge">
          <span className="sub-current-icon" aria-hidden="true"><CreditCard size={18} /></span>
          <span>SenePay</span>
        </div>
      </section>

      <div className="sub-billing" role="group" aria-label="Période de facturation">
        <button
          type="button"
          className={`sub-billing-btn ${billingMode === 'monthly' ? 'is-active' : ''}`}
          onClick={() => setBillingMode('monthly')}
          aria-pressed={billingMode === 'monthly'}
        >
          Mensuel
        </button>
        <button
          type="button"
          className={`sub-billing-btn ${billingMode === 'annual' ? 'is-active' : ''}`}
          onClick={() => setBillingMode('annual')}
          aria-pressed={billingMode === 'annual'}
        >
          Annuel
          <span className="badge badge-success sub-billing-badge">Économise</span>
        </button>
      </div>

      <div className="sub-grid subscription-grid">
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const plan = PLANS[id];
          const isSelected = planId === id;
          const planAmount = billingMode === 'monthly' ? plan.monthly : plan.annual;
          const isCurrent = id === current;
          return (
            <article key={id} className={`card sub-plan subscription-card ${isSelected ? 'subscription-card-selected is-selected' : ''} ${id === 'business' ? 'is-business' : ''}`}>
              <div className="sub-plan-head">
                <div className="sub-plan-title">
                  <span className={`sub-plan-icon ${id === 'business' ? 'is-business' : ''}`} aria-hidden="true">
                    {id === 'business' ? <Crown size={18} /> : <Sparkles size={18} />}
                  </span>
                  <div>
                    <h2>{plan.name}</h2>
                    {isCurrent && <Badge variant="success">Actuel</Badge>}
                  </div>
                </div>
              </div>
              <p className="sub-plan-desc">{plan.description}</p>
              <div className="sub-plan-price">
                <strong>{formatAmount(planAmount)}</strong>
                <span> / {billingMode === 'monthly' ? 'mois' : 'an'}</span>
              </div>
              {billingMode === 'annual' ? (
                <div className="sub-plan-eq">
                  Soit environ {formatAmount(Math.round(plan.annual / 12))}/mois.
                </div>
              ) : (
                <div className="sub-plan-eq is-soft">Facturé chaque mois, sans engagement.</div>
              )}
              <ul className="sub-plan-features subscription-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <span className="sub-feature-check" aria-hidden="true"><Check size={12} /></span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`btn sub-plan-cta subscription-cta ${id === 'business' ? 'is-business' : ''}`}
                onClick={() => {
                  void startCheckout(id);
                }}
                disabled={busy !== null}
              >
                <span>{busy === 'checkout' && planId === id ? 'Redirection…' : `Choisir ${plan.name}`}</span>
                <ArrowRight size={16} />
              </button>
            </article>
          );
        })}
      </div>

      <div className="sub-note">
        <span className="sub-note-icon" aria-hidden="true"><ShieldCheck size={17} /></span>
        <span>
          <strong>Paiement sécurisé via SenePay.</strong> Trivida ne stocke pas tes données bancaires. Si tu es déjà payé,
          la confirmation est idempotente : un double clic ou un rechargement ne doublera pas l’activation.
        </span>
      </div>

      <div className="sub-footnote">
        <LockKeyhole size={15} aria-hidden="true" />
        <span>
          Un plan gratuit reste disponible. Les limites du plan gratuit s’appliquent jusqu’au changement de plan.
        </span>
      </div>
    </div>
  );
}
