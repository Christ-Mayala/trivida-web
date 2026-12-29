import type { Metadata } from 'next';
import Landing from './Landing';

export const metadata: Metadata = {
  title: 'Trivida | Budget personnel et gestion d’activité en XAF',
  description:
    'Suivez vos dépenses, préparez vos projets et gérez vos factures avec Trivida sur ordinateur et mobile, même hors connexion.',
};

export default function Home() {
  return <Landing />;
}
