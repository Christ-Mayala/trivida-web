import type { ActivityRecette } from './types';

/** Règle de performance reprise de BusinessScreen.js du mobile. */
export const getPerformanceInfo = (revenue: number, debt: number) => {
  if (debt === 0 && revenue > 0) return { label: 'Élite / Sans Dette', color: '#4ADE80' };
  if (debt === 0 && revenue === 0) return { label: 'Activité Stable', color: '#4ADE80' };
  const ratio = debt / (revenue || 1);
  if (ratio < 0.25) return { label: 'Optimale', color: '#4ADE80' };
  if (ratio < 0.5) return { label: 'À Surveiller', color: '#F2994A' };
  return { label: 'Critique', color: '#EB5757' };
};

export const recettesTotalByActivity = (recettes: ActivityRecette[]) => {
  const totals: Record<string, number> = {};
  recettes.forEach((r) => {
    totals[r.activityId] = (totals[r.activityId] || 0) + r.amount;
  });
  return totals;
};

/** Classement des activités par recettes cumulées (décroissant). */
export const rankActivities = <T extends { id: string; name: string; type: string }>(
  activities: T[],
  totals: Record<string, number>,
) =>
  activities
    .map((activity) => ({
      activity,
      revenue: totals[activity.id] || 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
