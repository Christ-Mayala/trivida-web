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
import { Navigation, Footer } from '../PublicLayout';
import s from '../landing.module.css';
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

export default function PricingPage() {
  const { user } = useAuth();
  return (
    <div className={s.site} id="top">
      <Navigation />
      <main className={styles.pricing} id="tarifs">
        <header>
          <h1>
            Les offres <em>Trivida</em>
          </h1>
          <p>
            Choisissez votre formule pour gérer vos finances personnelles ou
            votre activité.
          </p>
        </header>
        <div className={styles.grid}>
          {offers.map((plan) => {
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
                className={styles.offer}
                data-pro={premium}
              >
                <div className={styles.head}>
                  <span>
                    <Icon size={22} />
                  </span>
                  <h2>{plan.name}</h2>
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
                    user ? (free ? '/dashboard' : '/subscription') : '/register'
                  }
                  className={styles.action}
                >
                  {user
                    ? free
                      ? 'Accéder au tableau de bord'
                      : 'Voir les abonnements'
                    : free
                    ? 'Commencer gratuitement'
                    : 'Choisir ' + plan.name}
                  <ArrowRight size={18} />
                </Link>
                <ul>
                  {plan.features.map((feature) => (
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
        <div className={styles.help}>
          Une question sur les offres ?{' '}
          <Link href="/contact">
            Contactez-nous <ArrowRight size={16} />
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
