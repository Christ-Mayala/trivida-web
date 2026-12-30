import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Résoudre les imports locaux sans serveur ni génération de fichiers.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/lib/format.ts') && ['./constants', './storage'].includes(specifier)) {
      return next(specifier + '.ts', context);
    }
    return next(specifier, context);
  },
});
const { calculateFortune, calculateSavingsBreakdown, periodBalance } = await import('../src/lib/format.ts');
hooks.deregister();

const deposit = (date, amount, linkedId) => ({
  id: String(date), date, type: 'depense', category: 'Épargne', amount,
  moduleType: linkedId ? 'savings' : 'personal', linkedId,
});
const withdraw = (date, amount) => ({ id: String(date), date, type: 'retrait_epargne', amount });
const goal = { id: '1', name: 'Voyage', currentAmount: 20000 };
const entries = [
  deposit(3, 5000), deposit(2, 20000, '1'),
  { id: '1', date: 1, type: 'revenu', amount: 100000 },
];

test('épargne libre et projet sont comptés une seule fois', () => {
  const result = calculateFortune(entries, [goal]);
  assert.equal(result.savings, 25000);
  assert.equal(result.available, 75000);
  assert.equal(periodBalance(entries), 75000);
  assert.equal(entries[0].date, 3);
});

test('un retrait ancien ne consomme pas les dépôts futurs', () => {
  const result = calculateSavingsBreakdown([withdraw(4, 2000), ...entries, withdraw(0, 30000)], [goal]);
  assert.deepEqual(result, { total: 23000, allocated: 20000, free: 3000 });
});

test('affecter une somme libre ne modifie ni la fortune ni le solde mensuel', () => {
  const moved = [withdraw(4, 3000), deposit(5, 3000, '1'), ...entries];
  const result = calculateSavingsBreakdown(moved, [{ ...goal, currentAmount: 23000 }]);
  assert.deepEqual(result, { total: 25000, allocated: 23000, free: 2000 });
  assert.equal(periodBalance(moved), 75000);
  assert.equal(calculateFortune(moved, [{ ...goal, currentAmount: 23000 }]).available, 75000);
});
