/**
 * Questions suggérées pour l'assistant financier.
 * Partagées entre le tableau de bord (raccourcis) et l'écran Assistant (écran d'accueil
 * et suggestions rapides), pour garder un seul libellé par intention.
 */

export type AiSuggestionIcon = 'chart' | 'piggy' | 'target' | 'alert' | 'receipt';

export interface AiSuggestion {
  id: string;
  label: string;
  hint: string;
  question: string;
  icon: AiSuggestionIcon;
}

/** Clé de brouillon transmise du tableau de bord vers /ai (stockage local `trivida_`). */
export const AI_DRAFT_KEY = 'ai_draft';

export const AI_SUGGESTIONS: AiSuggestion[] = [
  {
    id: 'analyse',
    label: 'Analyse du mois',
    hint: 'Dépenses, revenus et tendances',
    question: 'Analyse détaillée de mes finances ce mois — dépenses, revenus, tendances.',
    icon: 'chart',
  },
  {
    id: 'epargne',
    label: 'Conseil épargne',
    hint: 'Des pistes adaptées à votre situation',
    question: 'Comment puis-je améliorer mon épargne selon ma situation actuelle ?',
    icon: 'piggy',
  },
  {
    id: 'objectif',
    label: 'Simuler un objectif',
    hint: 'Projetez votre épargne dans le temps',
    question: "Si j'épargne 10 000 XAF de plus chaque mois, quand atteindrai-je mon objectif d'épargne ?",
    icon: 'target',
  },
  {
    id: 'alertes',
    label: 'Points d’alerte',
    hint: 'Risques et points de vigilance',
    question: 'Quels sont les risques ou alertes dans mes finances actuelles ?',
    icon: 'alert',
  },
  {
    id: 'top',
    label: 'Top dépenses',
    hint: 'Vos 3 postes les plus lourds',
    question: 'Quelles sont mes 3 plus grosses catégories de dépenses ce mois ?',
    icon: 'receipt',
  },
];

/** Raccourcis affichés sur le tableau de bord (sous-ensemble des suggestions). */
export const DASHBOARD_SUGGESTION_IDS: AiSuggestionIcon[] = ['chart', 'piggy', 'alert'];
