'use client';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Layers,
  Building2,
  Zap,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import styles from './pricing.module.css';
import { useAuth } from '@/context/AuthProvider';
import { PLANS } from '@/lib/subscriptionPlans';

const offers = [
  {
    id: 'free',
    name: 'Gratuit',
    monthly: 0,
    features: [
      'Suivi des revenus et dépenses',
      'Budget mensuel',
      'Suivi des dettes et prêts',
      'Saisie hors connexion',
    ],
  },
  PLANS.premium,
  PLANS.business,
];

export default function OfferCards({ preview = false }: { preview?: boolean }) {
  const { user } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-shown', '');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    root.current.querySelectorAll('article').forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={root} className={styles.grid} data-preview={preview}>
      {offers.map((plan) => {
        const Heading = preview ? "h3" : "h2";
      const premium = plan.id === 'premium';
        const Icon = premium
          ? Zap
          : plan.id === 'business'
          ? Building2
          : Layers;
        const free = plan.monthly === 0;
        return (
          <article
            key={plan.id}
            id={preview ? undefined : 'offre-' + plan.id}
            className={styles.offer}
            data-pro={premium}
          >
            <div className={styles.head}>
              <span>
                <Icon size={22} />
              </span>
              <Heading>{plan.name}</Heading>
              {premium && (
                <small>
                  <Sparkles size={14} /> Populaire
                </small>
              )}
            </div>
            <div className={styles.price}>
              {plan.monthly.toLocaleString('fr-FR')} XAF <span>/ mois</span>
            </div>
            <Link
              href={
                preview ? '/pricing#offre-' + plan.id : user ? (free ? '/dashboard' : '/subscription') : '/register'
              }
              className={styles.action}
            >
              {preview ? 'Découvrir ' + plan.name : user
                ? free
                  ? 'Accéder au tableau de bord'
                  : 'Voir les abonnements'
                : free
                ? 'Commencer gratuitement'
                : 'Choisir ' + plan.name}
              <ArrowRight size={18} />
            </Link>
            <ul>
              {plan.features.slice(0, preview ? 3 : undefined).map((feature) => (
                <li key={feature}>
                  <Check size={17} />
                  {feature}
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
    );
}
