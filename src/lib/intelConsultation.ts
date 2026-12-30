type Goal = { name: string; targetAmount: number; currentAmount: number; status?: string };

const normalizeQuestion = (text: string) => String(text || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").replace(/\s+/g, ' ').trim();

// Une hypothèse ou une demande d’explication reste en lecture seule, même avec un verbe d’action.
export const isConsultation = (text: string) => {
  const q = normalizeQuestion(text);
  if (/\b(si (?:je|j'|on|nous|tu|vous|mon|ma|mes|l'|le|la|les|un|une)|et si|fais une simulation|simul(?:e|er|ation|ez)|projection|hypothese|imagine|supposons|sans (?:modifier|enregistrer|ajouter)|ne (?:modifie|cree|ajoute|verse|retire) pas)\b/.test(q)) return true;
  if (/\b(?:combien|quand|comment|pourquoi|a quelle date|au bout de|dans quel delai|que se passerait|explique|calcule|montre-moi|compare)\b/.test(q)) return true;
  if (/^(?:analyse|estime|montre |quel(?:le)?s?|ou |qu[' ]|que |puis-je|dois-je|devrais-je|est-ce que je|est-ce que j')/.test(q)) return true;
  // Une demande polie peut explicitement demander une opération.
  return q.includes('?') && !/\b(?:peux[- ]tu|pourrais[- ]tu|pouvez[- ]vous|tu peux|vous pouvez|est-ce que tu peux)\b/.test(q);
};

export const monthlyScenario = (text: string, currency: string) => {
  const q = normalizeQuestion(text);
  if (!isConsultation(q) || !/objectif|epargn/.test(q) || !/attein|quand|combien de (?:temps|mois)|quelle date|quel delai/.test(q)) return null;
  // Les cas complexes (plusieurs montants, autre devise ou cadence) restent des questions au chat.
  if (/\b(?:retire|retrait|diminue|reduis|de moins|depense|perds|rembourse|emprunte|interets|rendement|inflation)\b/.test(q)) return null;
  if ((q.match(/\d+(?: \d{3})*/g) || []).length !== 1) return null;
  const match = q.match(/(?:epargne(?:r|rais|s)?|economise|verse|ajoute|rajoute|mets|de|avec|a) (\d+(?: \d{3})*) *(xaf|xof|fcfa|f cfa|francs?(?: cfa)?|eur|usd|€|\$)? *(?:de plus |supplementaires? |en plus )?(?:par mois|chaque mois|tous les mois|mensuels?|\/mois)\b/);
  if (!match) return null;
  const unit = match[2];
  if (unit && unit !== currency.toLowerCase() && !(/^f/.test(unit) && ['XAF', 'XOF'].includes(currency))) return null;
  const amount = Number(match[1].replace(/ /g, ''));
  return amount > 0 && Number.isSafeInteger(amount) ? amount : null;
};

export const projectSavings = (text: string, monthly: number, goals: Goal[], currency: string, now = new Date()) => {
  const q = normalizeQuestion(text);
  const money = (value: number) => value.toLocaleString('fr-FR') + ' ' + currency;
  const active = goals.filter(g => g.status !== 'archived' && Number(g.targetAmount) > 0);
  const named = active.filter(g => g.name && (' ' + q.replace(/[^\w]+/g, ' ') + ' ').includes(' ' + normalizeQuestion(g.name).replace(/[^\w]+/g, ' ') + ' '));
  const targets = named.length ? named : active.filter(g => g.status !== 'suspended');
  const extra = /de plus|supplementaire|en plus/.test(q);
  const intro = '## Simulation à ' + money(monthly) + ' par mois';
  const assumption = extra
    ? 'Je compte uniquement les **' + money(monthly) + ' supplémentaires**. Si tu verses déjà une somme fixe chaque mois, indique-la pour affiner la date.'
    : 'Je suppose un versement de **' + money(monthly) + '** chaque mois.';
  const rows = targets.map(g => {
    const remaining = Math.max(0, Number(g.targetAmount) - Number(g.currentAmount || 0));
    const months = Math.ceil(remaining / monthly);
    const title = '**' + g.name + '**';
    if (!months) return '- ' + title + ' est déjà atteint.';
    const date = new Date(now.getFullYear(), now.getMonth() + months, 1);
    const end = Number.isFinite(date.getTime()) ? ', en **' + date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) + '**' : '';
    return '- ' + title + ' — il reste ' + money(remaining) + '. Tu atteindrais la cible dans **' + months + ' mois**' + end + '.';
  });
  if (rows.length && targets.every(g => Number(g.currentAmount) >= Number(g.targetAmount))) return rows.join('\n');
  if (!rows.length) return [intro, 'En 6 mois, tu ajouterais **' + money(monthly * 6) + '**. En un an, **' + money(monthly * 12) + '**.', 'Quel est le montant cible, combien as-tu déjà mis de côté et combien verses-tu actuellement chaque mois ?'].join('\n\n');
  return [intro, ...rows, targets.length > 1 ? 'Chaque estimation suppose que tu consacres la totalité du versement à ce seul objectif.' : '', assumption, 'Premier versement le mois prochain, sans retrait ni intérêts.'].filter(Boolean).join('\n\n');
};
