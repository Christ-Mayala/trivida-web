import type { Metadata } from 'next';

export const origin = 'https://trivida.site';

export const pages = {
  '/': {
    title: 'Trivida | Budget personnel et gestion d’activité en francs CFA (XAF)',
    description: 'Suivez vos dépenses, vos revenus et votre épargne en XAF. Gérez aussi vos factures et votre stock sur mobile et ordinateur, même hors connexion.',
  },
  '/guides/budget-mensuel': {
    title: 'Faire son budget mensuel en francs CFA (XAF) | Trivida',
    description: 'Exemple de budget avec 250 000 F CFA de revenus. Répartissez les dépenses, calculez le disponible et suivez un objectif d’épargne.',
  },
  '/guides/suivi-factures': {
    title: 'Suivre les factures et les acomptes en XAF | Trivida Business',
    description: 'Suivez une vente à crédit, un acompte et plusieurs règlements en francs CFA. Exemple de calcul du reste à encaisser pour une boutique.',
  },
  '/pricing': {
    title: 'Tarifs Trivida | Budget personnel et gestion commerciale',
    description: 'Comparez les offres de Trivida et les fonctions incluses pour suivre un budget, gérer vos dettes ou piloter votre activité.',
  },
  '/contact': {
    title: 'Contacter l’assistance Trivida',
    description: 'Contactez l’équipe Trivida pour recevoir de l’aide sur votre compte, l’installation, la synchronisation ou les offres.',
  },
  '/privacy': {
    title: 'Politique de confidentialité de Trivida',
    description: 'Découvrez comment Trivida collecte, utilise, stocke et protège vos données personnelles et financières.',
  },
  '/installation': {
    title: 'Installer Trivida sur iPhone, iPad, Android et ordinateur',
    description: 'Ajoutez Trivida à l’écran d’accueil depuis Safari, installez l’application Android ou utilisez Trivida sur ordinateur.',
  },
};

export function publicMetadata(path: keyof typeof pages): Metadata {
  const { title, description } = pages[path];
  const url = new URL(path, origin);
  const images = [{ url: origin + '/preview-desktop.webp', alt: 'Tableau de bord de Trivida' }];
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large' } },
    openGraph: { type: 'website', siteName: 'Trivida', title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}
