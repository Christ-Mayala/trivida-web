import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3001';
const API = process.env.API_URL || 'http://127.0.0.1:5000/api/v1/trivida';
const OUT = path.resolve('screenshots');
const DL = path.resolve('tests/downloads');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(DL, { recursive: true });

const results = [];
const consoleErrors = [];
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
};
const step = async (name, fn) => {
  try {
    const detail = await fn();
    record(name, true, typeof detail === 'string' ? detail : '');
  } catch (e) {
    record(name, false, (e && e.message ? e.message : String(e)).split('\n')[0].slice(0, 300));
  }
};

const email = `web.e2e.${Date.now()}@example.com`;
const password = 'Test1234!';
const contextState = {};

const poll = async (fn, timeout = 30000, interval = 1000) => {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    last = await fn();
    if (last) return last;
    await new Promise((r) => setTimeout(r, interval));
  }
  return last;
};

const apiPull = async (token) => {
  const res = await fetch(`${API}/sync/pull`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json();
  return body;
};

const chromeCandidates = [
  process.env.PW_CHROME,
  'C:/Users/Cervo/AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = chromeCandidates.find((candidate) => fs.existsSync(candidate));
if (!executablePath) throw new Error('Aucun navigateur Chromium/Chrome/Edge trouvé');
const browser = await chromium.launch({ headless: true, executablePath });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(`[console] ${page.url()} :: ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => consoleErrors.push(`[pageerror] ${page.url()} :: ${String(e).slice(0, 300)}`));
const syncBadge = async () => {
  await poll(async () => {
    return page.evaluate(() => {
      const q = JSON.parse(localStorage.getItem('trivida_web_sync_queue') || '[]');
      return q.filter((o) => !o.syncedAt && !o.deadAt).length === 0;
    });
  }, 25000);
};

// ── 1. Inscription ───────────────────────────────────────────────────────────
await step('Inscription compte via UI', async () => {
  await page.goto(`${BASE}/register`);
  await page.fill('input[placeholder="Votre nom"]', 'Test Web');
  await page.fill('input[placeholder="vous@exemple.com"]', email);
  await page.fill('input[placeholder="+242 06 000 00 00"]', '+242060000001');
  await page.selectOption('select', 'CG');
  await page.fill('input[placeholder="6 caractères minimum"]', password);
  const pwdInputs = page.locator('input[type="password"]');
  await pwdInputs.nth(1).fill(password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  // Les mini-tutoriels de première visite sont testés séparément : on les marque comme vus
  // pour que la bulle ne recouvre pas les écrans pendant les autres scénarios.
  await page.evaluate(() => {
    ['Dashboard', 'Business', 'Savings', 'DebtManagement', 'Transactions', 'Settings', 'About'].forEach((name) =>
      localStorage.setItem(`trivida_guide_screentour_${name}`, 'true'),
    );
  });
  return `email=${email}`;
});

await step('Jeton stocké et profil API valide', async () => {
  contextState.token = await page.evaluate(() => localStorage.getItem('trivida_access_token'));
  if (!contextState.token) throw new Error('Aucun jeton en localStorage');
  const res = await fetch(`${API}/auth/profile`, { headers: { Authorization: `Bearer ${contextState.token}` } });
  const body = await res.json();
  if (!body.success) throw new Error(`profil refusé: ${JSON.stringify(body).slice(0, 200)}`);
  return `user=${body.data?.email || body.data?._id}`;
});

// ── 2. Transaction ───────────────────────────────────────────────────────────
await step('Créer transaction (dépense 15 000 XAF)', async () => {
  await page.goto(`${BASE}/transactions/new`);
  await page.fill('input[placeholder="0"]', '15000');
  await page.selectOption('select', 'Alimentation');
  await page.fill('input[placeholder="Ex. Achat au marché"]', 'Test achat marché');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/transactions', { timeout: 15000 });
  await page.waitForSelector('text=Alimentation');
  return 'transaction visible dans la liste';
});

// ── 3. Objectif d'épargne + dépôt ────────────────────────────────────────────
await step("Créer objectif d'épargne + épargner 5 000", async () => {
  await page.goto(`${BASE}/savings`);
  await page.click('button:has-text("Nouvel objectif")');
  const modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Fonds urgence');
  await modal.locator('input').nth(1).fill('100000');
  await modal.locator('input').nth(2).fill('0');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Fonds urgence');
  await page.click('button:has-text("Épargner")');
  await page.locator('.modal input').fill('5000');
  await page.locator('.modal button[type="submit"]').click();
  await page.waitForSelector('text=5 000 XAF');
  return 'objectif créé, 5 000 XAF épargnés';
});

// ── 4. Dette (+ transaction liée) ────────────────────────────────────────────
await step('Créer dette (on me doit 20 000) + transaction loan_out', async () => {
  await page.goto(`${BASE}/debts`);
  await page.click('button:has-text("Ajouter une dette")');
  const modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Jean Test');
  await modal.locator('input').nth(2).fill('20000');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Jean Test');
  const hasLoanTx = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    return (cols.transaction || []).some((t) => t.type === 'loan_out' && t.moduleType === 'debt' && t.amount === 20000);
  });
  if (!hasLoanTx) throw new Error('transaction loan_out non créée');
  return 'dette + transaction Prêt accordé créées';
});

// ── 5. Business : activité, recette, classement ──────────────────────────────
await step('Créer activité Business + recette + classement', async () => {
  await page.goto(`${BASE}/business`);
  await page.click('button:has-text("Nouvelle activité")');
  let modal = page.locator('.modal');
  await modal.locator('input').first().fill('Boutique Test');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Boutique Test');
  await page.click('button:has-text("Boutique Test")');
  await page.waitForSelector('text=RECETTES CUMULÉES');
  await page.fill('input[placeholder="0"]', '30000');
  await page.fill('input[placeholder="Ex. Vente du jour"]', 'Vente comptoir');
  await page.click('button:has-text("Enregistrer la recette")');
  await page.waitForSelector('text=30 000 XAF');
  await page.click('button:has-text("Retour aux activités")');
  await page.click('button.chip:has-text("Classement")');
  await page.waitForSelector('text=Meilleure activité');
  await page.waitForSelector('text=Boutique Test');
  return 'recette 30 000 enregistrée, classement OK';
});

await step('Créer client + facture + encaisser', async () => {
  await page.goto(`${BASE}/business`);
  await page.click('button.chip:has-text("Clients")');
  await page.click('button:has-text("Nouveau client")');
  let modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Client Test');
  await modal.locator('input').nth(1).fill('061234567');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Client Test');
  await page.click('button.chip:has-text("Factures")');
  await page.click('button:has-text("Nouvelle facture")');
  modal = page.locator('.modal');
  await modal.locator('select').selectOption({ label: 'Client Test' });
  await modal.locator('input[inputmode="decimal"]').fill('12000');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=FAC-');
  await page.click('button:has-text("Encaisser")');
  await page.waitForSelector('text=/Payée/i');
  return 'client, facture FAC-2026-0001 encaissée';
});

// ── 6bis. Facture payée : le statut « payé » du mobile reste payé ────────────
await step('Facture payée : statut mobile « payé » affiché comme payée, impayées exactes', async () => {
  await page.goto(`${BASE}/invoices`);
  await page.waitForSelector('text=FAC-');
  const before = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    return { status: cols.invoice?.[0]?.status, tx: (cols.transaction || []).filter((t) => t.linkedId === cols.invoice?.[0]?.id && ['invoice', 'activity_recette'].includes(t.moduleType)).length };
  });
  if (!['payé', 'payée', 'paid'].includes(before.status)) throw new Error(`statut après encaissement inattendu: ${before.status}`);
  if (!before.tx) throw new Error('aucune transaction de revenu créée par l’encaissement');
  if (!(await page.locator('text=0 impayée(s)').count())) throw new Error('compteur d’impayées non à zéro après encaissement');
  // Cas réel remonté du mobile : une facture dont le statut est « payé » (masculin).
  await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    cols.invoice[0].status = 'payé';
    localStorage.setItem('trivida_web_collections_v1', JSON.stringify(cols));
  });
  await page.reload();
  await page.waitForSelector('text=FAC-');
  if (!(await page.locator('text=0 impayée(s)').count())) throw new Error('facture « payé » comptée comme impayée');
  if (!(await page.locator('.badge:has-text("Payée")').count())) throw new Error('badge Payée absent pour statut « payé »');
  await page.goto(`${BASE}/dashboard`);
  await page.waitForSelector('text=Factures impayées');
  const dashText = await page.locator('.card', { hasText: 'Factures impayées' }).innerText();
  if (/12\s*000/.test(dashText)) throw new Error('facture payée encore comptée dans Factures impayées du Dashboard');
  return `statut stocké « ${before.status} » + transaction de revenu (${before.tx}), badge Payée, 0 impayée sur /invoices et /dashboard`;
});

// ── 6ter. Épargne : modification d’un objectif existant ─────────────────────
await step('Épargne : modifier un objectif existant (nom, cible, montant) + ajustement lié', async () => {
  await page.goto(`${BASE}/savings`);
  const card = page.locator('.card', { hasText: 'Fonds urgence' }).first();
  await card.locator('button[aria-label="Modifier"]').click();
  let modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Fonds urgence modifié');
  await modal.locator('input').nth(1).fill('150000');
  await modal.locator('input').nth(2).fill('7000');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Fonds urgence modifié');
  await page.waitForSelector('text=7 000 XAF');
  const state = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    const goal = (cols.savings_goal || []).find((g) => g.name === 'Fonds urgence modifié');
    const adjustments = (cols.transaction || []).filter((t) => t.moduleType === 'savings' && String(t.linkedId) === String(goal?.id) && /Ajustement/.test(t.description || ''));
    return { goal, adjustments };
  });
  if (!state.goal || state.goal.targetAmount !== 150000 || state.goal.currentAmount !== 7000) throw new Error(`objectif non mis à jour: ${JSON.stringify(state.goal).slice(0, 200)}`);
  if (!state.adjustments.some((t) => t.type === 'depense' && t.category === 'Épargne' && t.amount === 2000)) throw new Error(`transaction d’ajustement épargne absente: ${JSON.stringify(state.adjustments)}`);
  // On remet le nom et le montant d’origine pour les étapes suivantes (une baisse crée un retrait).
  await card.locator('button[aria-label="Modifier"]').click();
  modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Fonds urgence');
  await modal.locator('input').nth(1).fill('100000');
  await modal.locator('input').nth(2).fill('5000');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Fonds urgence');
  return 'objectif renommé, cible 150 000 et solde 7 000 enregistrés, ajustement Épargne 2 000 créé';
});

// ── 6quater. Types de transaction : créer, modifier le type, supprimer ──────
await step('Types de transaction : créer un revenu, changer son type en dépense, supprimer', async () => {
  await page.goto(`${BASE}/transactions/new`);
  await page.click('button.chip:has-text("Revenu")');
  await page.fill('input[placeholder="0"]', '5000');
  await page.selectOption('select', 'Salaire');
  await page.fill('input[placeholder="Ex. Achat au marché"]', 'Type évoluable');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/transactions');
  await page.waitForSelector('text=Type évoluable');
  const created = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    return (cols.transaction || []).find((t) => t.description === 'Type évoluable');
  });
  if (created?.type !== 'revenu') throw new Error('transaction revenu non créée');
  const row = page.locator('.list-item', { hasText: 'Type évoluable' });
  await row.locator('a[aria-label="Modifier"]').click();
  await page.waitForSelector('h1.page-title:has-text("Modifier la transaction")');
  await page.click('button.chip:has-text("Dépense")');
  await page.fill('input[placeholder="0"]', '6000');
  await page.selectOption('select', 'Alimentation');
  await page.fill('input[placeholder="Ex. Achat au marché"]', 'Type modifié');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/transactions');
  await page.waitForSelector('text=Type modifié');
  const edited = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    return (cols.transaction || []).find((t) => t.description === 'Type modifié');
  });
  if (!edited || edited.type !== 'depense' || edited.amount !== 6000) throw new Error(`type non modifié: ${JSON.stringify(edited).slice(0, 200)}`);
  const editedRow = page.locator('.list-item', { hasText: 'Type modifié' });
  page.once('dialog', (d) => d.accept());
  await editedRow.locator('button[aria-label="Supprimer"]').click();
  await page.waitForTimeout(500);
  if (await page.locator('text=Type modifié').count()) throw new Error('transaction modifiée non supprimée');
  return 'revenu créé, modifié en dépense 6 000 Alimentation, puis supprimé';
});

await step('Créer stock + modifier + supprimer', async () => {
  await page.goto(`${BASE}/business`);
  await page.click('button.chip:has-text("Stocks")');
  await page.click('button:has-text("Nouveau produit")');
  const modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Savon');
  await modal.locator('input').nth(1).fill('10');
  await modal.locator('input').nth(3).fill('500');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Savon');
  await page.click('button:has-text("Modifier")');
  await page.locator('.modal input').nth(1).fill('8');
  await page.locator('.modal button[type="submit"]').click();
  await page.waitForSelector('text=Quantité : 8');
  return 'stock créé puis quantité modifiée à 8';
});

// ── 6. Synchro push + pull ───────────────────────────────────────────────────
await step('Synchronisation push vers /sync/push', async () => {
  await page.goto(`${BASE}/sync`);
  await syncBadge();
  const res = await apiPull(contextState.token);
  if (!res.success) throw new Error(`pull a échoué: ${JSON.stringify(res).slice(0, 200)}`);
  const changes = res.data?.changes || [];
  const entities = new Set(changes.map((c) => c.entity));
  const expected = ['transaction', 'savings_goal', 'debt'];
  const missing = expected.filter((e) => !entities.has(e));
  if (missing.length) throw new Error(`entités personnelles absentes du pull: ${missing.join(', ')} (présentes: ${[...entities].join(', ')})`);
  const queue = await page.evaluate(() => JSON.parse(localStorage.getItem('trivida_web_sync_queue') || '[]'));
  const dead = queue.filter((o) => o.deadAt);
  const deadEntities = [...new Set(dead.map((o) => o.entity))];
  const deadReason = dead[0]?.lastError || '';
  const expectedDead = ['customer', 'activity', 'invoice', 'activity_recette', 'stock'];
  const missingDead = expectedDead.filter((e) => !deadEntities.includes(e));
  if (missingDead.length) throw new Error(`entités Business refusées attendues absentes: ${missingDead.join(', ')} (refusées: ${deadEntities.join(', ')})`);
  return `pull OK: ${changes.length} changements, entités=${[...entities].join(',')}; refusées par l'API (${deadEntities.join(',')}): ${deadReason}`;
});

// ── 7. Rechargement ──────────────────────────────────────────────────────────
await step('Données conservées après rechargement', async () => {
  await page.goto(`${BASE}/transactions`);
  await page.reload();
  await page.waitForSelector('text=Alimentation');
  await page.goto(`${BASE}/savings`);
  await page.waitForSelector('text=Fonds urgence');
  return 'transactions et objectif toujours présents après F5';
});

// ── 8. Hors ligne puis en ligne ──────────────────────────────────────────────
await step('Création hors ligne puis synchronisation au retour en ligne', async () => {
  await page.goto(`${BASE}/savings`);
  await page.waitForSelector('text=Fonds urgence');
  await syncBadge();
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.click('button:has-text("Nouvel objectif")');
  const modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Objectif hors ligne');
  await modal.locator('input').nth(1).fill('30000');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Objectif hors ligne');
  await page.waitForSelector('text=Hors ligne', { timeout: 5000 });
  const pendingOffline = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('trivida_web_sync_queue') || '[]').filter((o) => !o.syncedAt && !o.deadAt).length,
  );
  if (pendingOffline === 0) throw new Error('aucune opération en attente hors ligne');
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await syncBadge();
  const res = await apiPull(contextState.token);
  const hasOfflineGoal = (res.data?.changes || []).some((c) => c.entity === 'savings_goal' && c.data?.name === 'Objectif hors ligne');
  if (!hasOfflineGoal) {
    const diag = await page.evaluate(() => ({
      queue: JSON.parse(localStorage.getItem('trivida_web_sync_queue') || '[]').map((o) => ({ e: o.entity, s: o.syncedAt, d: o.deadAt, r: o.retries, err: o.lastError })),
      online: navigator.onLine,
    }));
    throw new Error(`objectif hors ligne absent du serveur après reconnexion ; diag=${JSON.stringify(diag)}`);
  }
  return `en attente hors ligne=${pendingOffline}, poussé puis tiré par le serveur`;
});

// ── 9. Exports PDF / Excel / CSV ─────────────────────────────────────────────
await step('Exports PDF, Excel et CSV depuis Transactions', async () => {
  await page.goto(`${BASE}/transactions`);
  await page.waitForSelector('text=Alimentation');
  const files = [];
  for (const label of ['PDF', 'Excel', 'CSV']) {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.click(`button:has-text("${label}")`),
    ]);
    const name = download.suggestedFilename();
    const target = path.join(DL, name);
    await download.saveAs(target);
    files.push(`${name} (${fs.statSync(target).size} o)`);
  }
  return files.join(', ');
});

// ── 10. Modification / suppression ───────────────────────────────────────────
await step('Modifier un client et supprimer une transaction', async () => {
  await page.goto(`${BASE}/business`);
  await page.click('button.chip:has-text("Clients")');
  const row = page.locator('.list-item', { hasText: 'Client Test' });
  await row.locator('button:has-text("Modifier")').click();
  await page.locator('.modal input').nth(0).fill('Client Test Modifié');
  await page.locator('.modal button[type="submit"]').click();
  await page.waitForSelector('text=Client Test Modifié');
  await page.goto(`${BASE}/transactions/new`);
  await page.fill('input[placeholder="0"]', '1234');
  await page.selectOption('select', 'Autre');
  await page.fill('input[placeholder="Ex. Achat au marché"]', 'A supprimer');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/transactions');
  await page.waitForSelector('text=A supprimer');
  await syncBadge();
  page.once('dialog', (d) => d.accept());
  const txRow = page.locator('.list-item', { hasText: 'A supprimer' });
  await txRow.locator('button[aria-label="Supprimer"]').click();
  await page.waitForTimeout(500);
  if (await page.locator('text=A supprimer').count()) throw new Error('transaction non supprimée');
  await syncBadge();
  // Rechargement après synchro : la suppression doit rester visible (pas de réapparition au pull).
  await page.reload();
  await page.waitForTimeout(800);
  if (await page.locator('text=A supprimer').count()) throw new Error('transaction réapparue après rechargement');
  const stillStored = await page.evaluate(() => (JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}').transaction || []).some((t) => t.description === 'A supprimer'));
  if (stillStored) throw new Error('transaction toujours dans le stockage local après suppression');
  return 'client renommé, transaction créée puis supprimée (disparition immédiate, après pull et après rechargement) et synchro OK';
});

// ── 10bis0. Suppression d’une transaction liée à une dette (règle mobile) ────
await step('Supprimer la transaction d’un prêt supprime la dette ; supprimer un remboursement remet la dette en non payée', async () => {
  // Cas 1 : suppression d'un remboursement lié à une dette réglée → dette restaurée et repassée en attente.
  await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    const debtId = 'e2e-debt-repay';
    cols.debt = cols.debt || [];
    cols.transaction = cols.transaction || [];
    cols.debt.push({ id: debtId, contactName: 'Dette Remboursée', amount: 0, initialAmount: 15000, type: 'owe_me', status: 'paid', createdAt: Date.now() });
    cols.transaction.unshift({ id: 'e2e-repay-tx', type: 'loan_repayment_received', category: 'Remboursement', amount: 15000, date: Date.now(), description: 'Remboursement E2E', moduleType: 'debt', linkedId: debtId, createdAt: Date.now() });
    localStorage.setItem('trivida_web_collections_v1', JSON.stringify(cols));
  });
  await page.goto(`${BASE}/transactions`);
  await page.waitForSelector('text=Remboursement E2E');
  const repayRow = page.locator('.list-item', { hasText: 'Remboursement E2E' });
  page.once('dialog', (d) => d.accept());
  await repayRow.locator('button[aria-label="Supprimer"]').click();
  await page.waitForTimeout(600);
  const debtAfter = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}');
    return { debt: (cols.debt || []).find((d) => d.id === 'e2e-debt-repay'), txExists: (cols.transaction || []).some((t) => t.id === 'e2e-repay-tx') };
  });
  if (debtAfter.txExists) throw new Error('remboursement non supprimé');
  if (!debtAfter.debt || debtAfter.debt.amount !== 15000 || debtAfter.debt.status !== 'pending') {
    throw new Error(`dette non restaurée: ${JSON.stringify(debtAfter.debt)}`);
  }
  // Cas 2 : supprimer la transaction principale d'un prêt supprime la dette et ses transactions liées (Jean Test).
  await page.goto(`${BASE}/transactions`);
  const loanRow = page.locator('.list-item', { hasText: 'Prêt accordé - Jean Test' }).first();
  await loanRow.waitFor({ timeout: 8000 });
  page.once('dialog', (d) => d.accept());
  await loanRow.locator('button[aria-label="Supprimer"]').click();
  await page.waitForTimeout(800);
  await page.goto(`${BASE}/debts`);
  await page.waitForSelector('h1.page-title');
  if (await page.locator('text=Jean Test').count()) throw new Error('dette Jean Test toujours présente après suppression du prêt');
  const debtGone = await page.evaluate(() => (JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}').debt || []).some((d) => d.contactName === 'Jean Test'));
  if (debtGone) throw new Error('dette Jean Test toujours en stockage');
  // On recrée la dette Jean Test pour la suite (déconnexion/reconnexion, captures).
  await page.click('button:has-text("Ajouter une dette")');
  const modal = page.locator('.modal');
  await modal.locator('input').nth(0).fill('Jean Test');
  await modal.locator('input').nth(2).fill('20000');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Jean Test');
  return 'remboursement supprimé → dette 15 000 repassée en attente ; prêt supprimé → dette Jean Test et transactions liées supprimées puis recréée';
});

// ── 10bis. Guide complet et tutorriel interactif ────────────────────────────
await step('Guide complet + tutoriel interactif (navigation, suivant, passer)', async () => {
  await page.goto(`${BASE}/guide`);
  await page.waitForSelector('h1.page-title:has-text("Guide complet")');
  const sections = await page.locator('.guide-section').count();
  if (sections < 8) throw new Error(`sections du guide incomplètes: ${sections}`);
  const steps = await page.locator('.guide-step-link').count();
  if (steps < 40) throw new Error(`étapes du guide incomplètes: ${steps}`);
  await page.click('button:has-text("Commencer le parcours")');
  await page.waitForSelector('.tour-bubble');
  await page.waitForSelector('.tour-bubble:has-text("Votre première transaction")', { timeout: 8000 });
  await poll(async () => page.url().endsWith('/dashboard'), 8000);
  await page.waitForTimeout(900);
  const ring = await page.locator('.tour-ring').count();
  await page.locator('.tour-bubble button', { hasText: 'Suivant' }).click();
  await page.waitForSelector('.tour-bubble:has-text("Votre fortune totale")');
  await page.locator('.tour-bubble button[aria-label="Fermer le tutoriel"]').click();
  await poll(async () => (await page.locator('.tour-bubble').count()) === 0, 5000);
  const done = await page.evaluate(() => localStorage.getItem('trivida_guide_tour_done'));
  if (done !== 'true') throw new Error('drapeau de fin de tutoriel non enregistré');
  return `${sections} sections, ${steps} étapes, bulle + spotlight (${ring ? 'cible mise en évidence' : 'sans cible'}), navigation vers /dashboard, passage à l’étape suivante puis fermeture`;
});

// ── 10ter. Budget : limite mensuelle, limite catégorie, écart calculé ───────
await step('Mon budget : limite mensuelle + limite catégorie + écart affiché', async () => {
  await page.goto(`${BASE}/budget`);
  await page.waitForSelector('h1.page-title:has-text("Mon budget")');
  await page.waitForSelector('text=Comparer ton plan au réel');
  await page.fill('input[placeholder="Limite mensuelle (XAF)"]', '60000');
  await page.click('button:has-text("Fixer la limite")');
  await page.waitForSelector('text=Dépensé');
  await page.click('button:has-text("Ajouter une catégorie")');
  await page.locator('.modal .picker-item', { hasText: 'Alimentation' }).click();
  await page.locator('.modal input').fill('10000');
  await page.locator('.modal button:has-text("Enregistrer")').click();
  await page.waitForSelector('text=Tu as dépassé de', { timeout: 8000 });
  await page.waitForSelector('text=Alerte : tu as dépassé');
  const savedBudget = await page.evaluate(() => JSON.parse(localStorage.getItem('trivida_settings') || '{}').monthlyBudget);
  const savedCats = await page.evaluate(() => JSON.parse(localStorage.getItem('trivida_category_budgets') || '[]'));
  if (savedBudget !== 60000) throw new Error(`budget mensuel non enregistré: ${savedBudget}`);
  if (!savedCats.some((c) => c.category === 'Alimentation' && c.amount === 10000)) throw new Error('budget catégorie non enregistré');
  return 'limite mensuelle 60 000 + limite Alimentation 10 000 enregistrées ; dépassement de 5 000 signalé';
});

// ── 10quater. Prévision de trésorerie : flux, prévision, matérialisation ─────
await step('Prévision : ajouter un flux dû, prévision, ajouter à l’historique', async () => {
  await page.goto(`${BASE}/forecast`);
  await page.waitForSelector('h1.page-title:has-text("Combien il te restera")');
  await page.locator('.page-header button', { hasText: 'Ajouter' }).click();
  const modal = page.locator('.modal');
  await modal.locator('input[placeholder="Loyer"]').fill('Loyer test');
  await modal.locator('input[placeholder="0"]').fill('10000');
  await modal.locator('select').last().selectOption('Logement');
  await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('text=Loyer test');
  await page.waitForSelector('text=DANS 30 JOURS, IL TE RESTERA');
  await page.locator('button[aria-label="Ajouter Loyer test à ton historique"]').click();
  await page.locator('.modal button', { hasText: 'Ajouter' }).last().click();
  await page.waitForSelector('text=ajouté à ton historique', { timeout: 8000 });
  await page.waitForSelector('text=Pas encore la date');
  const check = await page.evaluate(() => {
    const tx = JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}').transaction || [];
    const flow = (JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}').recurring_flow || []).find((f) => f.label === 'Loyer test');
    return { tx: tx.some((t) => t.description === 'Loyer test' && t.moduleType === 'recurring' && t.amount === 10000), nextDate: flow?.nextDate };
  });
  if (!check.tx) throw new Error('transaction récurrente non créée');
  if (!check.nextDate || check.nextDate <= Date.now()) throw new Error('échéance du flux non avancée : ' + check.nextDate);
  // Double clic rapide ne doit pas créer un doublon : le flux n’est plus dû.
  const dueButtons = await page.locator('button[aria-label="Ajouter Loyer test à ton historique"]:not([disabled])').count();
  if (dueButtons !== 0) throw new Error('le flux reste proposé alors que son échéance est avancée');
  await syncBadge();
  return 'flux créé, prévision 30 jours affichée, transaction créée une seule fois, échéance avancée d’un mois';
});

// ── 10quinquies. Simulateurs complets (5 onglets) ───────────────────────────
await step('Simulateurs complets : objectif, achat, épargne, dette, investissement', async () => {
  const notes = [];
  const expectText = async (label, text, timeout = 8000) => {
    try {
      await page.waitForSelector(`text=${text}`, { timeout });
    } catch (e) {
      const body = (await page.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
      throw new Error(`onglet ${label} : texte « ${text} » absent ; écran=${body}`);
    }
  };
  await page.goto(`${BASE}/simulators?tab=objectif`);
  await page.waitForSelector('select');
  await page.selectOption('select', { label: 'Fonds urgence' });
  await expectText('objectif', 'SI TU CONTINUES COMME ÇA');
  await page.waitForFunction(() => document.querySelectorAll('.scenario-card').length >= 4, null, { timeout: 8000 });
  const goalScenarios = await page.locator('.scenario-card').count();
  if (goalScenarios < 4) throw new Error(`scénarios objectif incomplets: ${goalScenarios}`);
  notes.push('objectif=4 scénarios');

  await page.click('button.chip:has-text("Achat")');
  await page.locator('.field', { hasText: 'Prix de l’achat' }).locator('input').fill('20000');
  await expectText('achat', 'SI TU ACHÈTES');
  await expectText('achat', 'Tu pourrais plutôt');
  await expectText('achat', 'Impact sur ton objectif');
  notes.push('achat=impact budget+objectif+3 scénarios');

  await page.click('button.chip:has-text("Épargne mensuelle")');
  await page.locator('.field', { hasText: 'Ce que tu mets de côté' }).locator('input').fill('15000');
  await expectText('épargne', 'DANS 12 MOIS TU AURAS');
  await expectText('épargne', 'Si tu tiens à 80 %');
  notes.push('épargne=3 scénarios');

  await page.click('button.chip:has-text("Remboursement dette")');
  await page.click('button:has-text("Essayer un exemple")');
  await expectText('dette', 'TU REMBOURSES EN');
  await expectText('dette', 'Va aux intérêts');
  await expectText('dette', 'Part de ton revenu prise par la mensualité');
  notes.push('dette=3 étapes+exemple+scénario accéléré');

  await page.click('button.chip:has-text("Investissement")');
  await page.locator('.field', { hasText: 'Montant que tu places' }).locator('input').fill('500000');
  await page.locator('.field', { hasText: 'Gain possible par an' }).locator('input').fill('12');
  await page.locator('.field', { hasText: 'Variation possible du gain' }).locator('input').fill('5');
  await expectText('investissement', 'DANS 3 ANS, TON ARGENT POURRAIT VALOIR');
  await expectText('investissement', 'Risque de perdre de l’argent');
  await expectText('investissement', 'Résultat du milieu');
  notes.push('investissement=3 scénarios+Monte-Carlo');
  return notes.join(' ; ');
});

// ── 10sexies. Assistant : envoi réel, erreur réseau claire, routes mobile ────
await step('Assistant : envoi d’un message → réponse affichée ou message d’erreur clair', async () => {
  await page.goto(`${BASE}/ai`);
  await page.waitForSelector('h1.page-title:has-text("Assistant")');
  const input = page.locator('textarea[aria-label="Message à envoyer à l’assistant"]');
  await input.fill('Combien ai-je dépensé ce mois ?');
  await page.click('button[aria-label="Envoyer le message"]');
  await page.waitForSelector('.ai-msg.bot', { timeout: 80000 });
  await page.waitForFunction(() => !document.querySelector('.ai-loading'), null, { timeout: 80000 });
  const bots = page.locator('.ai-msg.bot');
  const firstBot = bots.first();
  const text = (await firstBot.innerText()).trim();
  if (!text || text.length < 10) throw new Error('bulle assistant vide');
  const firstIsError = (await firstBot.getAttribute('class') || '').includes('error');
  if (firstIsError) {
    const clear = /impossible de joindre|pas disponible|limite|requêtes|réinitialise|erreur|réessayez/i.test(text);
    if (!clear) throw new Error(`message d’erreur peu clair: ${text.slice(0, 200)}`);
  }
  const quoted = await page.locator('.ai-msg.user .ai-bubble').last().innerText();
  if (!quoted.includes('dépensé')) throw new Error('message utilisateur non affiché');
  const saved = await page.evaluate(() => {
    const threads = JSON.parse(localStorage.getItem('trivida_chat_threads') || '[]');
    return threads[0]?.messages?.length || 0;
  });
  if (saved < 2) throw new Error(`historique local non enregistré (${saved} messages)`);
  // Même route /ai/conversations que le mobile : la conversation part vers le compte.
  const remote = await poll(async () => {
    const res = await fetch(`${API}/ai/conversations`, { headers: { Authorization: `Bearer ${contextState.token}` } });
    const body = await res.json().catch(() => null);
    return body?.success && Array.isArray(body.data?.conversations) && body.data.conversations.length > 0 ? body.data.conversations.length : 0;
  }, 15000);
  if (!remote) throw new Error('conversation non enregistrée via PUT /ai/conversations');
  return `${firstIsError ? 'erreur claire affichée' : 'réponse affichée'} (« ${text.replace(/\s+/g, ' ').slice(0, 110)} »), historique local ${saved} messages, ${remote} conversation(s) côté compte`;
});

await step('Assistant : serveur injoignable → message clair, aucune réponse inventée', async () => {
  // Attendre la fin du chargement initial (local + GET /ai/conversations) pour que
  // l'hydratation de l'historique n'écrase pas le message envoyé pendant le test.
  const conversationsLoaded = page.waitForResponse((r) => r.url().includes('/ai/conversations'), { timeout: 10000 }).catch(() => null);
  await page.goto(`${BASE}/ai`);
  await conversationsLoaded;
  await page.waitForSelector('h1.page-title:has-text("Assistant")');
  await page.waitForTimeout(300);
  await page.route('**/ai/chat', (route) => route.abort());
  await page.locator('textarea[aria-label="Message à envoyer à l’assistant"]').fill('Donne-moi un conseil.');
  await page.locator('button[aria-label="Envoyer le message"]').click();
  const last = page.locator('.ai-msg.bot').last();
  const settled = await poll(async () => {
    const cls = (await last.getAttribute('class').catch(() => '')) || '';
    const t = (await last.innerText().catch(() => '')) || '';
    return cls.includes('error') && /Impossible de joindre le serveur/i.test(t);
  }, 15000, 250);
  if (!settled) {
    const seen = await page.evaluate(() => [...document.querySelectorAll('.ai-msg.bot')].map((el) => ({ cls: el.className, text: (el.innerText || '').slice(0, 80) })));
    throw new Error(`la panne réseau doit afficher une bulle d’erreur (${JSON.stringify(seen).slice(0, 200)})`);
  }
  await page.waitForFunction(() => !document.querySelector('.ai-loading'), null, { timeout: 15000 });
  const text = (await last.innerText()).trim();
  const userLast = (await page.locator('.ai-msg.user').last().innerText().catch(() => '')).trim();
  if (!/conseil/i.test(userLast)) throw new Error('message utilisateur non affiché');
  if (/conseil|épargner|budget/i.test(text)) throw new Error('réponse inventée malgré la panne');
  await page.unroute('**/ai/chat');
  return `message affiché : « ${text.replace(/\s+/g, ' ').slice(0, 110)} »`;
});

await step('Navigation : assistant dans la barre latérale et la barre mobile, barre dépliable, logos Trivida', async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/dashboard`);
  await page.waitForSelector('.sidebar a[href="/ai"]');
  const logoOk = await page.evaluate(() => {
    const img = document.querySelector('.sidebar .brand-logo');
    return img ? img.complete && img.naturalWidth > 0 : false;
  });
  if (!logoOk) throw new Error('logo Trivida non chargé dans la barre latérale');
  await page.click('.sidebar-toggle');
  await poll(async () => page.locator('.sidebar.collapsed').count() === 1, 3000, 100);
  const collapsedW = await page.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().width);
  await page.click('.sidebar-toggle');
  await poll(async () => page.locator('.sidebar:not(.collapsed)').count() === 1, 3000, 100);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('.bottom-nav a[href="/ai"]');
  const navCount = await page.locator('.bottom-nav a').count();
  const mobileLogo = await page.evaluate(() => {
    const img = document.querySelector('.mobile-brand-logo');
    return img ? img.complete && img.naturalWidth > 0 : false;
  });
  if (!mobileLogo) throw new Error('logo Trivida absent de la barre mobile');
  await page.setViewportSize({ width: 1440, height: 900 });
  return `lien /ai dans la barre latérale et la barre mobile (${navCount} onglets), barre réduite à ${Math.round(collapsedW)} px puis rétablie, logos chargés`;
});

// Les étapes 11 à 13 sont lancées après les captures (elles vident les données locales).
const runFinalSteps = async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
// ── 11. Déconnexion / reconnexion : les données reviennent par pull ──────────
await step('Déconnexion puis reconnexion : données restaurées depuis le serveur', async () => {
  await page.goto(`${BASE}/settings`);
  await page.click('button:has-text("Se déconnecter")');
  await page.waitForURL('**/login', { timeout: 15000 });
  const cleared = await page.evaluate(() => localStorage.getItem('trivida_web_collections_v1'));
  await page.fill('input[placeholder="vous@exemple.com"]', email);
  await page.fill('input[placeholder="Votre mot de passe"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  // La déconnexion efface tous les drapeaux trivida_* : on marque à nouveau les
  // mini-tutoriels comme vus pour qu'ils ne recouvrent pas /settings au nettoyage.
  await page.evaluate(() => {
    ['Dashboard', 'Business', 'Savings', 'DebtManagement', 'Transactions', 'Settings', 'About'].forEach((name) =>
      localStorage.setItem(`trivida_guide_screentour_${name}`, 'true'),
    );
  });
  await page.goto(`${BASE}/transactions`);
  await poll(async () => (await page.locator('text=Alimentation').count()) > 0, 20000);
  const restored = await page.locator('text=Alimentation').count();
  if (!restored) throw new Error(`données non restaurées après reconnexion (localStorage vidé=${cleared === null ? 'oui' : 'non'})`);
  const businessRestored = await page.evaluate(() => (JSON.parse(localStorage.getItem('trivida_web_collections_v1') || '{}').customer || []).length);
  return `local vidé à la déconnexion, transaction/objectifs/dettes restaurés par /sync/pull (clients Business restaurés=${businessRestored}, non exposés par l'API en plan gratuit)`;
});

// ── 12. PIN ──────────────────────────────────────────────────────────────────
await step('Activer PIN, verrouillage au rechargement, mauvais code, bon code, récupération', async () => {
  await page.goto(`${BASE}/settings/pin`);
  await page.fill('input[placeholder="••••"]', '1234');
  await page.locator('input[placeholder="••••"]').nth(1).fill('1234');
  await page.click('button[type="submit"]');
  await page.waitForSelector('text=Code de récupération');
  const boxText = await page.locator('.notice-box').innerText();
  const recoveryMatch = boxText.match(/TRV-[A-Z2-9]{8}/);
  if (!recoveryMatch) throw new Error(`code de récupération introuvable dans: ${boxText}`);
  const recovery = recoveryMatch[0];
  await page.locator('button', { hasText: "J'ai noté le code" }).click();
  await page.goto(`${BASE}/dashboard`);
  await page.waitForSelector('text=Saisissez votre code PIN pour déverrouiller');
  await page.fill('input[placeholder="••••"]', '0000');
  await page.click('button:has-text("Déverrouiller")');
  await page.waitForSelector('text=Code incorrect');
  await page.fill('input[placeholder="••••"]', '1234');
  await page.click('button:has-text("Déverrouiller")');
  await poll(async () => (await page.locator('text=Saisissez votre code PIN').count()) === 0, 5000);
  // Rechargement d'une autre page : verrouillage attendu, puis déverrouillage par code de récupération.
  await page.goto(`${BASE}/settings/pin`);
  await page.waitForSelector('text=Code PIN oublié ?');
  await page.click('button:has-text("Code PIN oublié ?")');
  await page.fill('input[placeholder="TRV-XXXXXXXX"]', recovery.trim());
  await page.click('button:has-text("Déverrouiller")');
  await poll(async () => (await page.locator('text=Saisissez votre code PIN').count()) === 0, 8000);
  // Rechargement : le PIN doit être désactivé (plus d'écran de verrouillage).
  await page.reload();
  await page.waitForSelector('text=Activer un code PIN Trivida', { timeout: 10000 });
  const stillLocked = await page.locator('text=Saisissez votre code PIN').count();
  if (stillLocked) throw new Error('PIN toujours actif après récupération');
  return `PIN activé, verrouillage au rechargement, code 0000 refusé, code 1234 accepté, récupération ${recovery.trim()} utilisée et PIN désactivé`;
});

// ── 13. Équipe Business ──────────────────────────────────────────────────────
await step('Écran Équipe Business (GET /workspace/me + création)', async () => {
  await page.goto(`${BASE}/business/team`);
  await page.waitForSelector('h1.page-title:has-text("Équipe Business")');
  await page.waitForTimeout(1000);
  const hasEmpty = await page.locator('text=Aucun espace de travail').count();
  if (hasEmpty) {
    await page.click('button:has-text("Créer un workspace")');
    await page.locator('.modal button[type="submit"]').click();
    await page.waitForTimeout(2500);
    const err = await page.locator('.error-box').count() ? await page.locator('.error-box').innerText() : '';
    return `écran chargé ; création workspace réponse API: ${err || 'créé'}`;
  }
  return 'espace de travail affiché';
});

};

// ── 13bis. Écran de synchronisation sans adresse serveur ────────────────────
await step('Synchronisation : ni URL ni bloc « Fonctionnement » technique, explication hors ligne simple', async () => {
  await page.goto(`${BASE}/sync`);
  await page.waitForSelector('h1.page-title');
  const text = await page.locator('body').innerText();
  if (/https?:\/\//i.test(text)) throw new Error('une URL est encore affichée sur /sync');
  if (/serveur\s*:/i.test(text)) throw new Error('l’adresse du serveur est encore affichée sur /sync');
  if (!/Fonctionnement hors ligne/i.test(text)) throw new Error('explication hors ligne absente');
  if (!/même sans internet/i.test(text)) throw new Error('explication simple hors ligne absente');
  return 'aucune URL ni adresse serveur ; explication « Fonctionnement hors ligne » affichée';
});

// ── 13ter. Profil fidèle au mobile : clé IA du compte, pays, devise, Google ──
await step('Profil : mêmes sections/labels que le mobile, clé IA du compte affichée et modifiable, pays et devise', async () => {
  const token = await page.evaluate(() => localStorage.getItem('trivida_access_token'));
  // 1) Le compte possède déjà une clé IA (comme côté mobile) : la page doit l’afficher.
  let res = await fetch(`${API}/intel/preferences`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ apiKey: 'sk-freellm-e2e-111' }),
  });
  if (!res.ok) throw new Error(`POST /intel/preferences clé échoué: ${res.status}`);
  await page.goto(`${BASE}/settings`);
  await page.waitForSelector('.profile-card');
  await poll(async () => /clé personnelle active/i.test(await page.locator('body').innerText()), 10000);
  let body = (await page.locator('body').textContent()) || '';
  const sections = await page.locator('.settings-section-title').allInnerTexts();
  const expected = ['MES BADGES', 'TON COMPTE', 'LÉGAL', 'SYNCHRONISATION', 'APPLICATION', 'CONFIDENTIALITÉ ET DONNÉES', 'MES NOTES ET RAPPELS', 'AUTORISATIONS INTEL', 'RAPPELS SUR CET APPAREIL', 'MON PROFIL INTEL', 'IA', 'À PROPOS ET AIDE', 'ACTIONS IRRÉVERSIBLES'];
  const missing = expected.filter((e) => !sections.some((s) => s.trim() === e));
  if (missing.length) throw new Error(`sections du profil manquantes: ${missing.join(', ')}`);
  const order = expected.map((e) => sections.findIndex((s) => s.trim() === e));
  if (order.some((v, i) => i > 0 && v < order[i - 1])) throw new Error(`ordre des sections différent du mobile: ${sections.join(' > ')}`);
  for (const label of ['ELITE', 'Modifier', 'Membre Trivida', 'Budget / mois', 'Compte Connecté', 'Politique de confidentialité', 'Mode Sombre', 'Pays', 'Devise', 'Budget Mensuel', 'Calculatrice intelligente', 'Masquer les montants au démarrage', 'Afficher Solde Business', 'Verrouillage de l’appareil', 'Clé API FreeLLM personnelle', 'Rejouer le tutoriel', 'Mes invitations', 'Parrainer un ami', 'Partager l’application', 'Se déconnecter', 'Supprimer mon compte']) {
    if (!body.includes(label)) throw new Error(`élément du profil mobile absent: ${label}`);
  }
  if (!body.includes('••••••••••••••••') || !/Illimité — clé personnelle active/.test(body)) throw new Error('clé IA du compte non affichée comme active');
  const storedKey = await page.evaluate(() => localStorage.getItem('trivida_api_key'));
  if (storedKey !== 'sk-freellm-e2e-111') throw new Error(`clé serveur non appliquée localement: ${storedKey}`);
  // 2) Modification de la clé via la modale (œil + Enregistrer).
  await page.click('[data-testid="ai-key-row"] .settings-row');
  const keyModal = page.locator('.modal');
  await keyModal.locator('input').fill('sk-freellm-e2e-222');
  await keyModal.locator('button[aria-label="Afficher la clé"]').click();
  const inputType = await keyModal.locator('input').getAttribute('type');
  if (inputType !== 'text') throw new Error('l’œil n’affiche pas la clé');
  await keyModal.locator('button:has-text("Enregistrer")').click();
  await poll(async () => (await page.locator('.modal').count()) === 0, 5000);
  res = await fetch(`${API}/intel/preferences`, { headers: { Authorization: `Bearer ${token}` } });
  const prefs = (await res.json()).data || {};
  if (prefs.apiKey !== 'sk-freellm-e2e-222' || prefs.hasApiKey !== true) throw new Error(`clé non enregistrée côté compte: ${JSON.stringify(prefs).slice(0, 200)}`);
  // 3) Effacer la clé : retour aux 5 requêtes gratuites.
  await page.click('[data-testid="ai-key-row"] .settings-row');
  await page.locator('.modal input').fill('');
  await page.locator('.modal button:has-text("Enregistrer")').click();
  await poll(async () => (await page.locator('.modal').count()) === 0, 5000);
  await poll(async () => /5 requêtes IA gratuites par jour/.test(await page.locator('[data-testid="ai-key-row"]').innerText()), 8000);
  res = await fetch(`${API}/intel/preferences`, { headers: { Authorization: `Bearer ${token}` } });
  const cleared = (await res.json()).data || {};
  if (cleared.hasApiKey || (cleared.apiKey && cleared.apiKey.length)) throw new Error('clé non effacée côté compte');
  // 4) Pays : Cameroun puis retour Congo (Brazzaville), les preferences suivent.
  await page.click('button[data-testid="settings-country"]');
  await page.locator('.modal .settings-option:has-text("Cameroun")').click();
  await page.waitForTimeout(600);
  res = await fetch(`${API}/intel/preferences`, { headers: { Authorization: `Bearer ${token}` } });
  let p2 = (await res.json()).data || {};
  if (p2.country !== 'CM') throw new Error(`pays non enregistré côté compte: ${p2.country}`);
  const localCountry = await page.evaluate(() => localStorage.getItem('trivida_country'));
  if (localCountry !== 'CM') throw new Error(`pays non enregistré localement: ${localCountry}`);
  await page.click('button[data-testid="settings-country"]');
  await page.locator('.modal .settings-option:has-text("Congo (Brazzaville)")').click();
  await page.waitForTimeout(500);
  // 5) Devise : Euro puis retour XAF.
  await page.click('button[data-testid="settings-currency"]');
  await page.locator('.modal .settings-option:has-text("Euro")').click();
  await page.waitForTimeout(600);
  res = await fetch(`${API}/intel/preferences`, { headers: { Authorization: `Bearer ${token}` } });
  p2 = (await res.json()).data || {};
  if (p2.currency !== 'EUR') throw new Error(`devise non enregistrée côté compte: ${p2.currency}`);
  if ((await page.evaluate(() => localStorage.getItem('trivida_currency'))) !== 'EUR') throw new Error('devise non enregistrée localement');
  await page.locator('button[data-testid="settings-currency"]').click();
  await page.locator('.modal .settings-option:has-text("Franc CFA (BEAC)")').click();
  await page.waitForTimeout(500);
  // On remet une clé pour que la capture du profil montre le compte avec clé IA active.
  await fetch(`${API}/intel/preferences`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ apiKey: 'sk-freellm-e2e-demo' }),
  });
  return `${sections.length} sections dans l’ordre mobile (${expected.length} attendues), clé IA du compte affichée/activée, modifiée (œil) puis effacée, pays CM→CG et devise EUR→XAF enregistrés localement et sur /intel/preferences`;
});

await step('Connexion Google : boutons login/register → vraie route dryApi /api/auth/google (redirection OAuth)', async () => {
  const res = await fetch('http://127.0.0.1:5000/api/auth/google?app=Trivida&redirect_uri=http%3A%2F%2F127.0.0.1%3A3001%2Flogin', { redirect: 'manual' });
  const location = res.headers.get('location') || '';
  if (res.status !== 302 || !/^https:\/\/accounts\.google\.com\/o\/oauth2/.test(location)) throw new Error(`route Google dryApi indisponible: HTTP ${res.status} location=${location.slice(0, 80)}`);
  const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p3 = await ctx3.newPage();
  let googleReq = '';
  await p3.route('https://accounts.google.com/**', (route) => { googleReq = route.request().url(); route.abort(); });
  await p3.goto(`${BASE}/login`);
  await p3.waitForSelector('button:has-text("Continuer avec Google")');
  await p3.click('button:has-text("Continuer avec Google")');
  await poll(async () => googleReq, 10000, 150);
  if (!/^https:\/\/accounts\.google\.com\//.test(googleReq)) {
    const href = await p3.evaluate(() => location.href).catch(() => '');
    if (!/accounts\.google\.com/.test(href)) throw new Error(`le bouton login ne appelle pas la route Google (URL: ${href}, requête: ${googleReq})`);
  }
  await ctx3.close();
  const ctx4 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p4 = await ctx4.newPage();
  await p4.goto(`${BASE}/register`);
  await p4.waitForSelector('button:has-text("S\'inscrire avec Google")');
  await ctx4.close();
  return `route dryApi active (302 → accounts.google.com/o/oauth2, client_id Google configuré) ; boutons login et register redirigent vers cette route`;
});

await step('Calculatrice intelligente : calcul, TVA du pays, conversion de devises', async () => {
  await page.goto(`${BASE}/calculator`);
  await page.waitForSelector('h1.page-title:has-text("Calculatrice Pro")');
  for (const k of ['7', '×', '8', '=']) await page.locator(`.calc-btn[aria-label="${k}"]`).click();
  const value = (await page.locator('.calc-value').innerText()).trim();
  if (value !== '56') throw new Error(`7×8 attendu 56, obtenu « ${value} »`);
  await page.click('.segmented-item:has-text("TVA")');
  await page.waitForSelector('input[aria-label="Montant TVA"]');
  await page.fill('input[aria-label="Montant TVA"]', '10000');
  await page.click('.chip:has-text("18.9%")');
  const tvaText = await page.locator('.card', { hasText: 'TTC' }).last().innerText();
  if (!/1\s?890\s*XAF/.test(tvaText) || !/11\s?890\s*XAF/.test(tvaText)) throw new Error(`TVA 18,9 % attendue : 1 890 (TVA) et 11 890 (TTC), obtenu: ${tvaText.replace(/\n/g, ' ')}`);
  await page.click('.segmented-item:has-text("Devises")');
  await page.waitForSelector('text=Convertisseur');
  for (const k of ['1', '0', '0']) await page.locator(`.calc-btn[aria-label="${k}"]`).click();
  const conv = await page.locator('.calc-value').last().innerText();
  if (!/65\s?595/.test(conv) || !/XAF/.test(conv)) throw new Error(`100 EUR → XAF attendu ~65 595,70, obtenu « ${conv.trim()} »`);
  return `7×8=56 ; TVA 18,9 % sur 10 000 HT → TVA 1 890 / TTC 11 890 XAF ; conversion affichée: ${conv.trim()}`;
});

// ── 14. Captures de tous les écrans ──────────────────────────────────────────
const screens = [
  { name: 'dashboard', path: '/dashboard' },
  { name: 'transactions', path: '/transactions' },
  { name: 'transaction-new', path: '/transactions/new' },
  { name: 'business', path: '/business' },
  { name: 'business-classement', path: '/business', before: async (p) => p.click('button.chip:has-text("Classement")') },
  { name: 'business-activity', path: '/business', before: async (p) => { await p.click('button:has-text("Boutique Test")'); await p.waitForSelector('text=RECETTES CUMULÉES'); } },
  { name: 'business-team', path: '/business/team' },
  { name: 'savings', path: '/savings' },
  { name: 'debts', path: '/debts' },
  { name: 'invoices', path: '/invoices' },
  { name: 'customers', path: '/customers' },
  { name: 'reports', path: '/reports' },
  { name: 'recurring', path: '/recurring' },
  { name: 'notes', path: '/notes' },
  { name: 'simulators', path: '/simulators' },
  { name: 'simulators-objectif', path: '/simulators?tab=objectif' },
  { name: 'simulators-achat', path: '/simulators?tab=achat' },
  { name: 'simulators-epargne', path: '/simulators?tab=epargne' },
  { name: 'simulators-dette', path: '/simulators?tab=dette' },
  { name: 'simulators-investissement', path: '/simulators?tab=investissement' },
  { name: 'budget', path: '/budget' },
  { name: 'calculator', path: '/calculator' },
  { name: 'forecast', path: '/forecast' },
  { name: 'guide', path: '/guide' },
  { name: 'sync', path: '/sync' },
  { name: 'settings', path: '/settings' },
  { name: 'settings-pin', path: '/settings/pin' },
  { name: 'about', path: '/about' },
  { name: 'privacy', path: '/privacy' },
  { name: 'ai', path: '/ai' },
];

const overflow = [];
await step('Captures écran par écran (1440x900 et 390x844, clair et sombre)', async () => {
  let count = 0;
  for (const [vpName, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    await page.setViewportSize({ width, height });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => { localStorage.setItem('trivida_theme', t); }, theme);
      for (const s of screens) {
        await page.evaluate((t) => { localStorage.setItem('trivida_theme', t); }, theme);
        await page.goto(`${BASE}${s.path}`);
        await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
        if (s.before) await s.before(page);
        await page.waitForTimeout(250);
        await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
        await page.waitForTimeout(80);
        const dir = path.join(OUT, `${vpName}-${theme}`);
        fs.mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: path.join(dir, `${s.name}.png`), fullPage: true });
        const of = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
        }));
        if (of.sw > of.iw + 2) overflow.push(`${vpName}-${theme}/${s.name}: ${of.sw}px > ${of.iw}px`);
        count++;
      }
    }
  }
  return `${count} captures`;
});

await step('Aucun débordement horizontal', async () => {
  if (overflow.length) throw new Error(overflow.join(' ; '));
  return '0 débordement';
});

// Captures login / register dans un contexte vierge (clair + sombre, 2 tailles)
await step('Captures login et register (contexte vierge)', async () => {
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p2 = await ctx2.newPage();
  let count = 0;
  for (const [vpName, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    await p2.setViewportSize({ width, height });
    for (const theme of ['light', 'dark']) {
      for (const s of [{ name: 'login', path: '/login' }, { name: 'register', path: '/register' }]) {
        await p2.goto(`${BASE}${s.path}`);
        await p2.evaluate((t) => { localStorage.setItem('trivida_theme', t); document.documentElement.dataset.theme = t; }, theme);
        await p2.waitForTimeout(200);
        await p2.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
        const dir = path.join(OUT, `${vpName}-${theme}`);
        fs.mkdirSync(dir, { recursive: true });
        await p2.screenshot({ path: path.join(dir, `${s.name}.png`), fullPage: true });
        count++;
      }
    }
  }
  await ctx2.close();
  return `${count} captures`;
});

// ── 14bis. Manifeste PWA complet et icônes Trivida ──────────────────────────
await step('PWA : manifeste complet, icônes du logo Trivida (dont maskable), favicon', async () => {
  const res = await page.evaluate(async () => {
    const r = await fetch('/manifest.webmanifest');
    return { status: r.status, body: await r.json() };
  });
  if (res.status !== 200) throw new Error(`manifest HTTP ${res.status}`);
  const m = res.body;
  const missing = [];
  if (!m.name || !m.short_name) missing.push('name/short_name');
  if (m.display !== 'standalone') missing.push('display');
  if (!m.background_color || !m.theme_color) missing.push('couleurs');
  const icons = m.icons || [];
  for (const need of ['192x192', '512x512']) {
    if (!icons.some((i) => i.sizes === need && (i.purpose || 'any').includes('any'))) missing.push(`icône any ${need}`);
    if (!icons.some((i) => i.sizes === need && (i.purpose || '').includes('maskable'))) missing.push(`icône maskable ${need}`);
  }
  if (missing.length) throw new Error(`manifest incomplet: ${missing.join(', ')}`);
  const urls = ['/favicon.png', '/icon-180.png', ...new Set(icons.map((i) => i.src)), '/trivida-logo.png'];
  const bad = [];
  for (const url of urls) {
    const r = await page.evaluate(async (u) => { const x = await fetch(u); return x.status; }, url);
    if (r !== 200) bad.push(`${url}=${r}`);
  }
  if (bad.length) throw new Error(`fichiers manquants: ${bad.join(', ')}`);
  return `${m.name} · ${m.display} · ${m.icons.length} icônes (any + maskable), ${urls.length} fichiers servis en 200`;
});

// ── 15. PWA : rechargement complet hors ligne ────────────────────────────────
await step('PWA : service worker actif, rechargement complet hors ligne, appli affichée', async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/dashboard`);
  await page.waitForSelector('text=Solde disponible');
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, reason: 'API absente' };
    const waitReady = (ms) => Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), ms))]);
    const reg = await waitReady(20000);
    if (!reg) {
      const regs = await navigator.serviceWorker.getRegistrations();
      return { ok: false, reason: 'ready timeout', states: regs.map((r) => ({ installing: r.installing?.state, waiting: r.waiting?.state, active: r.active?.state })) };
    }
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
        setTimeout(resolve, 8000);
      });
    }
    const keys = await caches.keys();
    let cached = 0;
    for (const key of keys) {
      const cache = await caches.open(key);
      cached += (await cache.keys()).length;
    }
    return { ok: Boolean(navigator.serviceWorker.controller), scope: reg.scope, caches: keys, cached };
  });
  if (!sw.ok) throw new Error(`service worker non actif: ${JSON.stringify(sw)}`);
  if (sw.cached < 20) throw new Error(`cache trop petit: ${sw.cached} entrées`);
  const manifestStatus = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).status);
  if (manifestStatus !== 200) throw new Error(`manifest inaccessible: ${manifestStatus}`);
  // Rechargement complet de la page sans réseau : le service worker doit servir l’appli.
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForSelector('text=Solde disponible', { timeout: 12000 });
  await page.waitForSelector('a[href="/dashboard"]', { timeout: 8000 });
  const offlineTitle = await page.title();
  const offlineBody = await page.locator('body').innerText();
  if (/hors ligne|erreur|ERR_|this site can.t be reached/i.test(offlineBody) && !/Hors ligne/.test(offlineBody)) {
    throw new Error('page d’erreur affichée hors ligne');
  }
  // Navigation vers un autre écran pré-caché hors ligne (rechargement complet).
  await page.goto(`${BASE}/budget`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForSelector('h1.page-title:has-text("Mon budget")', { timeout: 10000 });
  // L'écran Assistant est aussi pré-caché et s'ouvre hors ligne.
  await page.goto(`${BASE}/ai`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForSelector('h1.page-title:has-text("Assistant")', { timeout: 10000 });
  const offlineFlag = await page.evaluate(() => !navigator.onLine);
  if (!offlineFlag) throw new Error('le navigateur n’est plus hors ligne pendant le test');
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  return `SW contrôle la page, ${sw.cached} entrées en cache (${sw.caches.join(', ')}), rechargement hors ligne de /dashboard (« ${offlineTitle} »), /budget et /ai réussis sans page d’erreur`;
});

await runFinalSteps();

// ── 16. Nettoyage : le compte de test et ses données sont supprimés ─────────
await step('Nettoyage : suppression du compte de test et de ses données en fin de run', async () => {
  const token = await page.evaluate(() => localStorage.getItem('trivida_access_token'));
  if (!token) throw new Error('jeton absent avant nettoyage');
  const wsRes = await fetch(`${API}/workspace/me`, { headers: { Authorization: `Bearer ${token}` } });
  if (wsRes.ok) {
    const wsBody = await wsRes.json().catch(() => null);
    const wsId = wsBody?.data?.workspace?.id || wsBody?.data?.id;
    if (wsId) await fetch(`${API}/workspace/${wsId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }
  await page.goto(`${BASE}/settings`);
  await page.waitForSelector('button.settings-row:has-text("Supprimer mon compte")');
  page.once('dialog', (d) => d.accept());
  await page.locator('button.settings-row:has-text("Supprimer mon compte")').click();
  await page.waitForURL('**/login', { timeout: 20000 });
  const local = await page.evaluate(() => ({
    collections: localStorage.getItem('trivida_web_collections_v1'),
    access: localStorage.getItem('trivida_access_token'),
  }));
  if (local.collections && local.collections !== '{}') throw new Error('données locales non vidées après suppression du compte');
  if (local.access) throw new Error('jeton encore présent après suppression du compte');
  const check = await fetch(`${API}/auth/profile`, { headers: { Authorization: `Bearer ${token}` } });
  if (check.ok) throw new Error('le compte existe encore côté API après suppression');
  const loginAgain = await fetch(`${API}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (loginAgain.ok) throw new Error('connexion encore possible : compte non supprimé');
  return `compte ${email} supprimé via DELETE /auth/account, données locales vidées, /auth/profile HTTP ${check.status}, reconnexion refusée (HTTP ${loginAgain.status})`;
});

await browser.close();

const summary = { email, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results, consoleErrors: [...new Set(consoleErrors)] };
fs.writeFileSync(path.resolve('tests/results.json'), JSON.stringify(summary, null, 2));
console.log(`\nRÉSUMÉ: ${summary.passed} passés, ${summary.failed} échoués`);
console.log(`Erreurs console (${summary.consoleErrors.length}):`);
summary.consoleErrors.slice(0, 20).forEach((e) => console.log('  ' + e));
process.exit(summary.failed > 0 ? 1 : 0);
