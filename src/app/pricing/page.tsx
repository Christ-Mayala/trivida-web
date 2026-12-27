'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { API_BASE_URL } from '@/lib/api';

interface Plan {
  id: string;
  name: string;
  price: number | null;
  currency: string;
  interval: string;
  features: string[];
}

/** Repli local : mêmes données que GET /api/v1/billing/plans. */
const FALLBACK_PLANS: Plan[] = [
  {
    id: 'community',
    name: 'Community',
    price: 0,
    currency: 'eur',
    interval: 'month',
    features: ['API de base', '100 req/heure', 'Documentation Swagger', 'Support communautaire'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 99,
    currency: 'eur',
    interval: 'month',
    features: ['API complète', '1000 req/heure', 'Support prioritaire', 'Monitoring Prometheus', 'Multi-applications', 'Clés API illimitées', 'Export de données'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: null,
    currency: 'eur',
    interval: 'month',
    features: ['Tout Pro +', 'Reqêtes illimitées', 'SLA 99.9%', 'Support dédié 24/7', 'Déploiement personnalisé', 'Audit de sécurité', 'Formation équipe'],
  },
];

async function fetchPlans(): Promise<Plan[]> {
  // GET /api/v1/billing/plans (monté hors du préfixe /api/v1/trivida).
  const base = API_BASE_URL.replace(/\/api\/v1\/trivida$/, '');
  const url = base + '/api/v1/billing/plans';
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Erreur serveur');
    const body = await response.json();
    if (!body?.success || !Array.isArray(body.data)) throw new Error('Format inattendu');
    return body.data as Plan[];
  } catch {
    return FALLBACK_PLANS;
  }
}

export default function PricingPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>(FALLBACK_PLANS);

  useEffect(() => {
    let cancelled = false;
    void fetchPlans().then((data) => {
      if (!cancelled) setPlans(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="landing">
      {/* ── Navbar publique (simplifiée) ───────────────── */}
      <nav className="landing-nav">
        <div className="landing-nav-inner">
          <Link href="/" className="landing-brand">
            <img src="/trivida-logo.png" alt="Logo Trivida" className="landing-logo" />
            <span>Trivida</span>
          </Link>
          <div className="landing-nav-links">
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#intel">Trivida Intel</a>
            <a href="#tarifs">Tarifs</a>
          </div>
          <div className="landing-nav-actions">
            <Link href="/login" className="btn btn-ghost">Connexion</Link>
            <Link href="/register" className="btn btn-primary">Commencer gratuitement</Link>
          </div>
        </div>
      </nav>

      {/* ── Section tarification ─────────────────────── */}
      <section id="tarifs" className="landing-section landing-pricing">
        <div className="landing-container">
          <h2 className="landing-section-title">Tarification</h2>
          <p className="landing-section-subtitle">Choisissez le plan qui vous convient.</p>
          <div className="landing-grid landing-grid-3">
            {plans.map((plan) => {
              // Utilisateur connecté : les plans payants mènent vers /subscription
              const href = user && plan.price != null && plan.price > 0 ? '/subscription' : '/register';
              const isFeatured = plan.id === 'pro';
              return (
                <div key={plan.id} className={`landing-price-card ${isFeatured ? 'landing-price-featured' : ''}`}>
                  {isFeatured && <div className="landing-price-badge">Populaire</div>}
                  <h3>{plan.name}</h3>
                  <div className="landing-price">
                    {plan.price === null ? 'Sur devis' : `${plan.price} ${plan.currency}/${plan.interval}`}
                  </div>
                  <p className="landing-price-desc">Plan {plan.name} de l'API Trivida.</p>
                  <ul className="landing-price-features">
                    {plan.features.map((f) => (
                      <li key={f}><Check size={16} /> {f}</li>
                    ))}
                  </ul>
                  <Link href={href} className={`btn ${isFeatured ? 'btn-primary' : 'btn-outline'} btn-block`}>
                    {user && plan.price != null && plan.price > 0 ? 'Voir la subscription' : 'Commencer'}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Footer (même structure que la landing) ────── */}
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-grid">
            <div>
              <div className="landing-brand" style={{ marginBottom: 12 }}>
                <img src="/trivida-logo.png" alt="Logo Trivida" className="landing-logo" />
                <span>Trivida</span>
              </div>
              <p className="small muted">Le compagnon intelligent pour gérer votre argent et construire votre avenir.</p>
            </div>
            <div>
              <strong className="landing-footer-title">Navigation</strong>
              <a href="#fonctionnalites">Fonctionnalités</a>
              <a href="#intel">Trivida Intel</a>
              <a href="#tarifs">Tarifs</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <strong className="landing-footer-title">Compte</strong>
              <Link href="/login">Connexion</Link>
              <Link href="/register">Inscription</Link>
            </div>
            <div>
              <strong className="landing-footer-title">Légal</strong>
              <span>Confidentialité</span>
              <span>Conditions d'utilisation</span>
              <span>Contact</span>
            </div>
          </div>
          <div className="landing-footer-bottom">
            <span>© {new Date().getFullYear()} CyberFusion Group. Tous droits réservés.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
