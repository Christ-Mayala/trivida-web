/**
 * Registre et extraction locale des actions Intel pour le web.
 *
 * Le web n'a pas de route dédiée d'intention : la validation et l'exécution
 * restent côté client, avec les mêmes garde-fous que le mobile (permissions,
 * confirmation, idempotence, journal d'annulation). Aucune action n'est
 * exécutée sans permission explicite et, pour les actions sensibles, sans
 * confirmation utilisateur.
 */

export type IntelAction =
  | 'create_savings_goal'
  | 'update_savings_goal'
  | 'set_savings_goal_status'
  | 'add_savings_contribution'
  | 'withdraw_from_savings_goal'
  | 'allocate_free_savings'
  | 'set_budget'
  | 'archive_budget'
  | 'create_transaction_batch'
  | 'create_transaction'
  | 'update_transaction'
  | 'create_debt'
  | 'add_debt_repayment'
  | 'create_note'
  | 'update_note'
  | 'archive_note'
  | 'create_reminder'
  | 'update_reminder'
  | 'archive_reminder'
  | 'undo_last_intel_action';

export type IntelCategory = 'simple' | 'sensitive';

interface IntelIntentBase {
  payload?: Record<string, unknown>;
  question?: string;
}

export type IntelIntent =
  | ({ status: 'action'; action: IntelAction; category: IntelCategory } & IntelIntentBase)
  | ({ status: 'clarification' | 'unsupported' | 'not_action' } & IntelIntentBase);

export interface IntelActionDefinition {
  category: IntelCategory;
  label: string;
}

export const INTEL_ACTIONS: Record<IntelAction, IntelActionDefinition> = {
  create_savings_goal: { category: 'simple', label: 'Créer un objectif' },
  create_note: { category: 'simple', label: 'Créer une note' },
  create_reminder: { category: 'simple', label: 'Créer un rappel' },
  update_savings_goal: { category: 'sensitive', label: 'Modifier un objectif' },
  set_savings_goal_status: { category: 'sensitive', label: 'Changer le statut d’un objectif' },
  add_savings_contribution: { category: 'sensitive', label: 'Ajouter une contribution' },
  withdraw_from_savings_goal: { category: 'sensitive', label: 'Retirer d’un objectif' },
  allocate_free_savings: { category: 'sensitive', label: 'Affecter l’épargne libre' },
  set_budget: { category: 'sensitive', label: 'Définir un budget' },
  archive_budget: { category: 'sensitive', label: 'Archiver un budget' },
  create_transaction_batch: { category: 'sensitive', label: 'Enregistrer des opérations' },
  create_transaction: { category: 'sensitive', label: 'Enregistrer une transaction' },
  update_transaction: { category: 'sensitive', label: 'Modifier une transaction' },
  create_debt: { category: 'sensitive', label: 'Créer une dette' },
  add_debt_repayment: { category: 'sensitive', label: 'Enregistrer un remboursement' },
  update_note: { category: 'sensitive', label: 'Modifier une note' },
  archive_note: { category: 'sensitive', label: 'Archiver une note' },
  update_reminder: { category: 'sensitive', label: 'Modifier un rappel' },
  archive_reminder: { category: 'sensitive', label: 'Archiver un rappel' },
  undo_last_intel_action: { category: 'sensitive', label: 'Annuler la dernière action Intel' },
};

const WRITE_VERB =
  /\b(?:cr[ée]e\w*|ajout\w*|enregistr\w*|constitue\w*|pr[ée]par\w*|fix\w*|modifi\w*|corrige\w*|augment\w*|diminu\w*|port\w*|archiv\w*|supprim\w*|termin\w*|suspend\w*|reprend\w*|vers\w*|contribu\w*|rappel\w*|retire\w*|retrait\w*|affect\w*|rembourse\w*|annule\w*|paie\w*|pay[ée]\w*|planifi\w*|cl[oô]ture\w*)\b|[ée]conomis\w*|mets? de c[oô]t[ée]/i;

const TOPIC =
  /(objectif|budget|transaction|d[ée]pense|revenu|[ée]pargne|dette|pr[êe]t|remboursement|rappel|note|facture|action|op[ée]ration)/i;

import { isConsultation } from './intelConsultation';

export const isIntelWriteRequest = (text: string): boolean => {
  const value = String(text || '');
  if (isConsultation(value)) return false;
  if (WRITE_VERB.test(value) && TOPIC.test(value)) return true;
  if (/\bobjectifs?\b/i.test(value) && /\d/.test(value)) return true;
  return /(?:met|mets|mettre|mettez)\b[^.!?]{0,40}\bde\s+c[oô]t[ée]?/i.test(value) && /\d/.test(value);
};

const normalize = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const cleanAmountText = (value: string): string =>
  value.replace(/[^\d.,-]/g, '');

const parseAmount = (value: string): number | null => {
  const raw = cleanAmountText(value).replace(/\s|\u00A0|'|’/g, '');
  if (!raw) return null;
  let normalized = raw;
  if (normalized.includes(',') && normalized.includes('.')) {
    const lastComma = normalized.lastIndexOf(',');
    const lastDot = normalized.lastIndexOf('.');
    normalized = lastComma > lastDot
      ? normalized.replace(/\./g, '').replace(',', '.')
      : normalized.replace(/,/g, '');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '');
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
};

const firstAmount = (text: string): number | null => {
  const matches = text.match(/\d[\d\s\u00A0'’.,]*/g) || [];
  for (const match of matches) {
    const value = parseAmount(match);
    if (value && value !== 2026 && value !== 2025 && value !== 2024 && value !== 2027) return value;
  }
  return null;
};

const extractDate = (text: string): number | undefined => {
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    const ts = new Date(y, m - 1, d, 12).getTime();
    return Number.isNaN(ts) ? undefined : ts;
  }
  const friendly = text.match(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/);
  if (friendly) {
    const [d, m, y] = [Number(friendly[1]), Number(friendly[2]), Number(friendly[3])];
    const ts = new Date(y, m - 1, d, 12).getTime();
    return Number.isNaN(ts) ? undefined : ts;
  }
  const now = new Date();
  if (/aujourd['’]?hui|today/i.test(text)) return now.setHours(12, 0, 0, 0);
  if (/demain|tomorrow/i.test(text)) {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.setHours(12, 0, 0, 0);
  }
  return undefined;
};

const futureDate = (text: string): number | null => {
  const ts = extractDate(text);
  if (ts == null) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return ts >= today.getTime() ? ts : null;
};

const ask = (question: string): IntelIntent => ({ status: 'clarification', question });

const findGoal = (
  collections: { savings_goal: { id: string; name: string }[] },
  reference: string,
): { id: string; name: string } | null => {
  const ref = normalize(reference);
  if (!ref) return null;
  const byId = collections.savings_goal.find((goal) => String(goal.id) === ref);
  if (byId) return byId;
  const matches = collections.savings_goal.filter((goal) => normalize(goal.name) === ref);
  return matches.length === 1 ? matches[0] : null;
};

const findNote = (
  notes: { id: string; title: string; kind: string }[],
  reference: string,
): { id: string; title: string; kind: string } | null => {
  const ref = normalize(reference);
  if (!ref) return null;
  const byId = notes.find((note) => String(note.id) === ref);
  if (byId) return byId;
  const matches = notes.filter((note) => normalize(note.title) === ref);
  return matches.length === 1 ? matches[0] : null;
};

const findDebt = (
  debts: { id: string; contactName: string }[],
  reference: string,
): { id: string; contactName: string } | null => {
  const ref = normalize(reference);
  if (!ref) return null;
  const byId = debts.find((debt) => String(debt.id) === ref);
  if (byId) return byId;
  const matches = debts.filter((debt) => normalize(debt.contactName) === ref);
  return matches.length === 1 ? matches[0] : null;
};

const findTransaction = (
  transactions: { id: string; description?: string }[],
  reference: string,
): { id: string; description?: string } | null => {
  const ref = normalize(reference);
  if (!ref) return null;
  const byId = transactions.find((tx) => String(tx.id) === ref);
  if (byId) return byId;
  const matches = transactions.filter((tx) => normalize(tx.description) === ref);
  return matches.length === 1 ? matches[0] : null;
};

const goalReference = (text: string): string => {
  const direct = text.match(/\b(?:objectif|goal)\s+(?:n°|#)?\s*(\d+)\b/i);
  if (direct) return direct[1];
  const named = text.match(/(?:objectif|goal)\s+(?:pour\s+)?(.+?)(?=\s+\d|$)/i);
  return named ? named[1].replace(/[.!?]+$/, '').trim() : text;
};

const noteReference = (text: string): string => {
  const direct = text.match(/\b(?:note|rappel)\s+(?:n°|#)?\s*(\d+)\b/i);
  if (direct) return direct[1];
  const named = text.match(/(?:note|rappel)\s+(?:pour\s+)?(.+?)(?=\s+(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{4})|$)/i);
  return named ? named[1] : text;
};

const transactionReference = (text: string): string => {
  const direct = text.match(/\btransaction\s+(?:n°|#)?\s*(\d+)\b/i);
  if (direct) return direct[1];
  return text;
};

const debtReference = (text: string): string => {
  const direct = text.match(/\b(?:dette|pr[êe]t|emprunt)\s+(?:n°|#)?\s*(\d+)\b/i);
  if (direct) return direct[1];
  const named = text.match(/(?:dette|pr[êe]t|emprunt)\s+(?:aupr?s? de\s+)?(.+?)(?=\s+\d|$)/i);
  return named ? named[1] : text;
};

const amountNear = (text: string, patterns: RegExp[]): number | null => {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const value = firstAmount(match[1] || text);
      if (value) return value;
    }
  }
  return firstAmount(text);
};

const goalNameFrom = (text: string): string | null => {
  const fromPurpose = text.match(/(?:pour|vers|sur|c[ôo]t[ée]|cote)\s+(?:un|une|le|la|des|les)?\s*([^.!?\n]+)$/i);
  if (fromPurpose) {
    const value = fromPurpose[1]
      .replace(/\b(?:montant|cible|objectif|épargne|économiser|épargner)\b/gi, '')
      .replace(/\d[\d\s.,]*/g, '')
      .trim();
    if (value.length >= 2) return value.slice(0, 80);
  }
  const direct = text.match(/\b(?:cr[ée]e|cr[ée]er|ouvrir|nouvel|nouvelle)\s+(?:objectif|d[ée]pense|objectif d’[ée]pargne)\s+(?:pour\s+)?(.+?)(?=\s+\d|$)/i);
  if (direct) return direct[1].trim().slice(0, 80);
  const bare = text.match(/\bobjectif\s+(?:pour\s+)?(.+?)(?=\s+\d|$)/i);
  return bare ? bare[1].trim().slice(0, 80) : null;
};

const transactionCategoryFrom = (text: string): string | null => {
  const explicit = text.match(/\b(?:cat[ée]gorie|categorie)\s*[:\-]?\s*([^.!?\n]+)/i);
  if (explicit) return explicit[1].trim().slice(0, 40);
  return null;
};

const debtContactFrom = (text: string): string | null => {
  const explicit = text.match(/(?:aupr?s? de|contact)\s*[:\-]?\s*([^.!?\n]+)/i);
  if (explicit) return explicit[1].trim().slice(0, 80);
  const afterAmount = text.match(/\d[\d\s.,]*\s*(?:de\s+)?(?:aupr?s? de\s+)?([^.!?\n]{2,80})$/i);
  return afterAmount ? afterAmount[1].trim().slice(0, 80) : null;
};

export const parseIntelIntent = (
  text: string,
  collections: { savings_goal: { id: string; name: string }[]; debt: { id: string; contactName: string }[]; intel_note: { id: string; title: string; kind: string }[]; transaction: { id: string; description?: string }[] },
): IntelIntent => {
  const value = String(text || '').trim();
  if (isConsultation(value)) return { status: 'not_action' };
  const lower = value.toLowerCase();

  if (/annule(?:\s+la)?\s+derni(?:ere|ère)\s+action|undo\s+last/i.test(value)) {
    return { status: 'action', action: 'undo_last_intel_action', category: 'sensitive', payload: {} };
  }

  if (/objectif|épargn|économis/i.test(value) && /\d/.test(value)) {
    if (/suspendu|suspend|actif|termin[ée]|archiv[ée]/i.test(value) && /(objectif|épargn)/i.test(value)) {
      const status = /suspendu|suspend/i.test(value) ? 'suspended'
        : /termin[ée]/i.test(value) ? 'completed'
          : /archiv[ée]/i.test(value) ? 'archived' : 'active';
      const ref = goalReference(value);
      const goal = findGoal({ savings_goal: collections.savings_goal }, ref);
      if (!goal) return ask('Quel objectif d’épargne veux-tu modifier ? Donne son nom exact.');
      return { status: 'action', action: 'set_savings_goal_status', category: 'sensitive', payload: { goalId: goal.id, status } };
    }
    if (/modif|chang|corrige|edit|update/i.test(value)) {
      const ref = goalReference(value);
      const goal = findGoal({ savings_goal: collections.savings_goal }, ref);
      if (!goal) return ask('Quel objectif d’épargne veux-tu modifier ? Donne son nom exact.');
      const changes: Record<string, unknown> = {};
      const amount = amountNear(value, [/(?:montant|cible|target)[^0-9]{0,20}(\d[\d\s.,]*)/i]);
      const name = /nom/.test(value) ? goalNameFrom(value) : null;
      const date = futureDate(value);
      if (amount) changes.targetAmount = amount;
      if (name) changes.name = name;
      if (date) changes.targetDate = date;
      if (Object.keys(changes).length === 0) return ask('Quelle information veux-tu modifier : le nom, le montant cible ou l’échéance ?');
      return { status: 'action', action: 'update_savings_goal', category: 'sensitive', payload: { goalId: goal.id, changes } };
    }
    const allocation = /affect|[ée]pargne libre/i.test(value);
    const deposit = /contribu|verse|ajout/i.test(value) && !/ajout\w*\s+(?:un |l['’])?objectif/i.test(value);
    if ((deposit || allocation) && !/retir|retrait/i.test(value)) {
      const amount = amountNear(value, [/(\d[\d\s.,]*)/]);
      const ref = goalReference(value);
      const goal = findGoal({ savings_goal: collections.savings_goal }, ref);
      if (!goal) return ask('Quel objectif d’épargne concerne ce versement ? Donne son nom exact.');
      if (!amount) return ask('Quel montant veux-tu ajouter à cet objectif ?');
      return {
        status: 'action', action: allocation ? 'allocate_free_savings' : 'add_savings_contribution',
        category: 'sensitive', payload: { goalId: goal.id, goalName: goal.name, amount },
      };
    }
    if (/retir|retrait/i.test(value)) {
      const amount = amountNear(value, [/(\d[\d\s.,]*)/]);
      const ref = goalReference(value);
      const goal = findGoal({ savings_goal: collections.savings_goal }, ref);
      if (!goal) return ask('Quel objectif d’épargne veux-tu retraiter ? Donne son nom exact.');
      if (!amount) return ask('Quel montant veux-tu retirer de cet objectif ?');
      return { status: 'action', action: 'withdraw_from_savings_goal', category: 'sensitive', payload: { goalId: goal.id, goalName: goal.name, amount } };
    }
    const amount = amountNear(value, [/(\d[\d\s.,]*)/]);
    const name = goalNameFrom(value);
    if (!amount) return ask('Quel montant cible pour cet objectif ?');
    if (!name) return ask('Quel est l’objet de l’objectif (par exemple “Téléphone”) ?');
    return { status: 'action', action: 'create_savings_goal', category: 'simple', payload: { name, targetAmount: amount, targetDate: futureDate(value) ?? null } };
  }

  if (/budget/.test(lower) && /archive|supprim|retire/i.test(value)) {
    const category = (value.match(/\bbudget\s+(?:pour\s+)?([^.!?\n]+)/i)?.[1] || '').trim();
    return { status: 'action', action: 'archive_budget', category: 'sensitive', payload: { category: category || null } };
  }

  if (/budget/.test(lower) && /\d/.test(value)) {
    const amount = firstAmount(value);
    if (!amount) return ask('Quel montant pour ce budget ?');
    const category = (value.match(/\bbudget\s+(?:pour\s+)?([^.!?\n]*)$/i)?.[1] || '').trim();
    return { status: 'action', action: 'set_budget', category: 'sensitive', payload: { category: category || null, amount } };
  }

  if (/dette|pr[êe]t|emprunt/i.test(value) && /\d/.test(value)) {
    const amount = firstAmount(value);
    const contact = debtContactFrom(value);
    if (!amount) return ask('Quel montant pour cette dette ?');
    if (!contact) return ask('Contre qui est cette dette (nom du contact) ?');
    const type = /(on me doit|on me doit|on vous doit)/i.test(value) ? 'owe_me' : 'i_owe';
    return { status: 'action', action: 'create_debt', category: 'sensitive', payload: { contactName: contact, amount, type, dueDate: futureDate(value) ?? null } };
  }

  if (/rembourse|rembours|paie|pay[ée]/i.test(value) && /dette|pr[êe]t|emprunt/i.test(value)) {
    const amount = firstAmount(value);
    const ref = debtReference(value);
    const debt = findDebt(collections.debt, ref);
    if (!debt) return ask('Quelle dette veux-tu rembourser ? Donne le nom du contact ou le numéro de dette.');
    if (!amount) return ask('Quel montant veux-tu enregistrer comme remboursement ?');
    return { status: 'action', action: 'add_debt_repayment', category: 'sensitive', payload: { debtId: debt.id, amount } };
  }

  if (/modif|chang|corrige|edit|update/i.test(value) && /transaction|op[ée]ration/.test(value)) {
    const ref = transactionReference(value);
    const tx = findTransaction(collections.transaction, ref);
    if (!tx) return ask('Quelle transaction veux-tu modifier ? Donne son identifiant ou sa description.');
    const changes: Record<string, unknown> = {};
    const amount = amountNear(value, [/(?:montant|amount)[^0-9]{0,20}(\d[\d\s.,]*)/i]);
    if (amount) changes.amount = amount;
    const category = transactionCategoryFrom(value);
    if (category) changes.category = category;
    const description = value.match(/(?:description|libell[ée]|mot\s+cl[ée])\s*[:\-]\s*(.+)/i)?.[1]?.trim();
    if (description) changes.description = description.slice(0, 200);
    if (Object.keys(changes).length === 0) return ask('Quelle information veux-tu modifier : le montant, la catégorie ou la description ?');
    return { status: 'action', action: 'update_transaction', category: 'sensitive', payload: { transactionId: tx.id, changes } };
  }

  if (/d[ée]pense|revenu|salaire|cash/i.test(value) && /\d/.test(value)) {
    const amount = firstAmount(value);
    if (!amount) return ask('Quel montant pour cette opération ?');
    const type = /(revenu|salaire|income|entran)/i.test(value) ? 'revenu' : 'depense';
    const category = transactionCategoryFrom(value);
    if (!category) return ask('Quelle catégorie pour cette opération (par exemple “Alimentation”) ?');
    return { status: 'action', action: 'create_transaction', category: 'sensitive', payload: { type, category, amount, description: '', date: futureDate(value) ?? Date.now() } };
  }

  if (/rappel/i.test(value)) {
    const date = futureDate(value);
    if (!date) return ask('Quand veux-tu être rappelé ? Donne une date ou “demain”.');
    const title = (value.match(/\brappel\s+(?:pour\s+)?(.+?)(?=\s+\d|$)/i)?.[1] || '').trim();
    if (!title) return ask('Quel est le titre du rappel ?');
    return { status: 'action', action: 'create_reminder', category: 'simple', payload: { title, remindAt: date, content: '' } };
  }

  if (/note|notes/.test(lower) && !/notes et rappels/.test(lower)) {
    const title = (value.match(/\bnote\s+(?:pour\s+)?(.+?)(?=\s+\d|$)/i)?.[1] || '').trim();
    if (!title) return ask('Quel est le titre de la note ?');
    return { status: 'action', action: 'create_note', category: 'simple', payload: { title, content: '' } };
  }

  if (/modif|chang|corrige|edit|update/i.test(value) && /(note|rappel)/.test(lower)) {
    const ref = noteReference(value);
    const note = findNote(collections.intel_note, ref);
    if (!note) return ask('Quelle note ou quel rappel veux-tu modifier ? Donne son titre ou son identifiant.');
    const changes: Record<string, unknown> = {};
    const title = value.match(/(?:titre|title)\s*[:\-]\s*(.+)/i)?.[1]?.trim();
    const content = value.match(/(?:contenu|content)\s*[:\-]\s*(.+)/i)?.[1]?.trim();
    if (title) changes.title = title.slice(0, 120);
    if (content) changes.content = content.slice(0, 1000);
    const date = futureDate(value);
    if (date) changes.remindAt = date;
    if (Object.keys(changes).length === 0) return ask('Quelle information veux-tu modifier : le titre, le contenu ou la date du rappel ?');
    return { status: 'action', action: note.kind === 'reminder' ? 'update_reminder' : 'update_note', category: 'sensitive', payload: { noteId: note.id, changes } };
  }

  if (/archiv|supprim|retire|delete|remove/i.test(value) && /(note|rappel)/.test(lower)) {
    const ref = noteReference(value);
    const note = findNote(collections.intel_note, ref);
    if (!note) return ask('Quelle note ou quel rappel veux-tu archiver ? Donne son titre ou son identifiant.');
    return { status: 'action', action: note.kind === 'reminder' ? 'archive_reminder' : 'archive_note', category: 'sensitive', payload: { noteId: note.id } };
  }

  if (/archiv|supprim|retire|delete|remove/i.test(value) && /(note|rappel)/.test(lower)) {
    const ref = noteReference(value);
    const note = findNote(collections.intel_note, ref);
    if (!note) return ask('Quelle note ou quel rappel veux-tu archiver ? Donne son titre ou son identifiant.');
    return { status: 'action', action: note.kind === 'reminder' ? 'archive_reminder' : 'archive_note', category: 'sensitive', payload: { noteId: note.id } };
  }

  return { status: 'not_action' };
};

export const describeIntelAction = (action: IntelAction, payload: Record<string, unknown>, currency = 'XAF'): string => {
  const goalLabel = payload.goalName ? '« ' + String(payload.goalName) + ' »' : '#' + String(payload.goalId || '');
  const amount = (value: unknown) => `${Number(value).toLocaleString('fr-FR')} ${currency}`;
  const date = (value: unknown) =>
    value ? new Date(Number(value)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  switch (action) {
    case 'create_savings_goal':
      return `Objectif « ${String(payload.name || '')} »\nCible : ${amount(payload.targetAmount)}${payload.targetDate ? `\nÉchéance : ${date(payload.targetDate)}` : ''}`;
    case 'update_savings_goal': {
      const changes = payload.changes as Record<string, unknown> | undefined;
      const lines = [`Objectif #${String(payload.goalId || '')}`];
      if (changes?.name) lines.push(`Nouveau nom : ${String(changes.name)}`);
      if (changes?.targetAmount !== undefined) lines.push(`Nouvelle cible : ${amount(changes.targetAmount)}`);
      if (changes?.targetDate !== undefined) lines.push(changes.targetDate ? `Nouvelle échéance : ${date(changes.targetDate)}` : 'Échéance supprimée');
      return lines.join('\n');
    }
    case 'set_savings_goal_status':
      return `Objectif #${String(payload.goalId || '')}\nNouveau statut : ${String(payload.status || '')}`;
    case 'add_savings_contribution':
      return `Ajouter ${amount(payload.amount)} à l’objectif ${goalLabel}`;
    case 'withdraw_from_savings_goal':
      return `Retirer ${amount(payload.amount)} de l’objectif ${goalLabel}`;
    case 'allocate_free_savings':
      return `Affecter ${amount(payload.amount)} de l’épargne libre à l’objectif ${goalLabel}`;
    case 'set_budget':
      return payload.category
        ? `Budget « ${String(payload.category)} » : ${amount(payload.amount)}`
        : `Budget mensuel global : ${amount(payload.amount)}`;
    case 'archive_budget':
      return payload.category ? `Archiver le budget « ${String(payload.category)} »` : 'Archiver le budget mensuel global';
    case 'create_transaction':
      return `${payload.type === 'revenu' ? 'Revenu' : 'Dépense'} : ${amount(payload.amount)}\nCatégorie : ${String(payload.category || '')}`;
    case 'update_transaction':
      if (payload.expectedAmount != null) return String(payload.label) + ' · ' + amount(payload.expectedAmount) + ' → ' + amount((payload.changes as {amount:number}).amount);
      return `Modifier la transaction #${String(payload.transactionId || '')}`;
    case 'create_debt':
      return `Dette ${payload.type === 'i_owe' ? 'que tu dois' : 'qu’on te doit'}\nContact : ${String(payload.contactName || '')}\nMontant : ${amount(payload.amount)}`;
    case 'add_debt_repayment':
      return `Remboursement de ${amount(payload.amount)} pour la dette #${String(payload.debtId || '')}`;
    case 'create_note':
      return `Note « ${String(payload.title || '')} »`;
    case 'create_reminder':
      return `Rappel « ${String(payload.title || '')} »\nDate : ${date(payload.remindAt)}`;
    case 'update_note':
    case 'update_reminder':
      return `${action === 'update_note' ? 'Modifier la note' : 'Modifier le rappel'} #${String(payload.noteId || '')}`;
    case 'archive_note':
      return `Archiver la note #${String(payload.noteId || '')}`;
    case 'archive_reminder':
      return `Archiver le rappel #${String(payload.noteId || '')}`;
    case 'undo_last_intel_action':
      if (payload.summary) return 'Annuler cette action ?\n' + String(payload.summary);
      return 'Annuler la dernière action Intel contre laquelle une annulation est possible';
    default:
      return action;
  }
};
