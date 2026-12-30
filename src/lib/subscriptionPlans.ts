export type PlanId = 'premium' | 'business';

interface Plan {
  id: PlanId;
  name: string;
  monthly: number;
  annual: number;
  description: string;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  premium: {
    id: 'premium',
    name: 'Premium',
    monthly: 2000,
    annual: 18000,
    description:
      'Pour les particuliers qui veulent un suivi complet et des rapports avancés.',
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
    description:
      'Pour les activités et les équipes qui ont besoin de collaboration et de fonctions étendues.',
    features: [
      'Tout le plan Premium',
      'Collaboration et espaces Business',
      'Jusqu’à 3 membres inclus',
      'Fonctions avancées de décision et de prévision',
      '3 appareils',
    ],
  },
};

export function displayPlan(user?: {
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
