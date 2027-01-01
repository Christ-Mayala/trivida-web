import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Isoler le stockage du navigateur et rejouer les décisions sur un compte fictif.
const source = readFileSync('src/lib/useIntelActions.ts', 'utf8');
const body = stripTypeScriptTypes(source.slice(source.indexOf('const LOG_KEY')).replace('export function', 'function').split('export type {')[0]);
let enabled = false;
let log = [];
const transactions = [];
const goal = { id: '7', currentAmount: 0, name: 'Téléphone' };
const ctx = {
  useCallback: fn => fn,
  syncPrivacy: async () => true,
  getSettings: () => ({ intelSensitiveActionsEnabled: enabled }),
  storage: { get: () => 'test', getJSON: () => log, setJSON: (_, entries) => { log = entries; } },
  INTEL_ACTIONS: { allocate_free_savings: { category: 'sensitive' } },
  calculateSavingsBreakdown: () => ({ free: 25000 }),
  useData: () => ({
    collections: { savings_goal: [goal], transaction: transactions },
    add: (_, t) => { const row = { ...t, id: String(transactions.length + 1) }; transactions.push(row); return row; },
    update: (_, id, patch) => Object.assign(goal, patch),
    remove: (_, id) => transactions.splice(transactions.findIndex(t => t.id === id), 1),
  }),
};
const { execute, undoLast } = new Function(...Object.keys(ctx), body + ';return useIntelActions()')(...Object.values(ctx));
const action = { action: 'allocate_free_savings', payload: { goalId: '7', amount: 20000 }, idempotencyKey: 'demande-1', confirmed: true };
const once = { ...action, authorizedOnceFor: action.idempotencyKey };
assert.equal((await execute(action)).status, 'permission_denied');
assert.equal((await execute({ ...once, confirmed: false })).status, 'permission_denied');
assert.equal(transactions.length, 0);
assert.equal((await execute(once)).status, 'executed');
assert.equal((await execute(once)).status, 'idempotent');
assert.equal(goal.currentAmount, 20000);
assert.deepEqual(transactions.map(t => t.type), ['retrait_epargne', 'depense']);
assert.equal((await execute({ ...once, idempotencyKey: 'demande-2' })).status, 'permission_denied');
assert.equal((await undoLast()).status, 'executed');
assert.equal(transactions.length, 0);
assert.equal(goal.currentAmount, 0);
enabled = true;
assert.equal((await execute({ ...action, confirmed: false })).status, 'confirmation_required');
assert.equal((await execute({ ...action, idempotencyKey: 'demande-3' })).status, 'executed');
