'use client';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Navigation, Footer } from '../PublicLayout';
import s from '../landing.module.css';
import styles from './pricing.module.css';
import OfferCards from './OfferCards';

export default function PricingPage() {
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
        <OfferCards />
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
