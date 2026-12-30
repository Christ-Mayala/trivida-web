import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { monthlyScenario, projectSavings } from '../src/lib/intelConsultation.ts';
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './intelConsultation' ? specifier + '.ts' : specifier, context);
  },
});
const { isIntelWriteRequest, parseIntelIntent, describeIntelAction } = await import('../src/lib/intelActions.ts');
hooks.deregister();
const question = "Si j'épargne 10 000 XAF de plus chaque mois, quand atteindrai-je mon objectif d'épargne ?";
for (const q of [
  question, "Si j’épargne 10 000 francs de plus chaque mois, quand atteindrai-je mon objectif d’épargne ?",
  "Si je retire 5000 de mon objectif voyage", "Peux-tu simuler un retrait de 5000 sur mon objectif ?",
  "Comment ajouter 5000 à mon objectif ?", "Combien me reste-t-il à verser sur mon objectif de 150000 ?",
  "Ne modifie pas mon budget de 50000", "Calcule mon budget si je diminue mes dépenses de 20 %"
]) assert.equal(isIntelWriteRequest(q), false, q);
for (const q of ["Ajoute 20000 à mon objectif téléphone", "Peux-tu ajouter 5000 à mon objectif voyage ?", "Crée un objectif montre de 50000", "Enregistre une dépense de 10000"]) {
  assert.equal(isIntelWriteRequest(q), true, q);
  assert.equal(monthlyScenario(q, 'XAF'), null);
}
assert.equal(monthlyScenario(question, 'XAF'), 10000);
assert.equal(monthlyScenario('Si je retire 10 000 XAF chaque mois, quand atteindrai-je mon objectif ?', 'XAF'), null);
assert.equal(monthlyScenario(question.replace('de plus', 'de moins'), 'XAF'), null);
assert.equal(monthlyScenario(question.replace('XAF', 'francs'), 'XAF'), 10000);
assert.equal(monthlyScenario(question.replace('XAF', 'EUR'), 'XAF'), null);
assert.equal(monthlyScenario(question.replace('10 000', '0'), 'XAF'), null);
const goals = Object.freeze([
  Object.freeze({ name: 'Téléphone', targetAmount: 100000, currentAmount: 75000 }),
  Object.freeze({ name: 'Voyage', targetAmount: 250000, currentAmount: 250000 }),
  Object.freeze({ name: 'Ancien', status: 'archived', targetAmount: 120000, currentAmount: 0 }),
]);
const result = projectSavings(question, 10000, goals, 'XAF', new Date(2026, 11, 31));
assert.match(result, /3 mois/);
assert.match(result, /mars 2027/);
assert.match(result, /déjà atteint/);
assert.doesNotMatch(result, /Ancien/);
assert.doesNotMatch(projectSavings(question + ' Téléphone', 10000, goals, 'XAF'), /Voyage/);
assert.match(projectSavings(question, 10000, [], 'XAF'), /120\s000/);
console.log('Consultations, simulations et demandes explicites validées');
assert.equal(parseIntelIntent(question, {}).status, 'not_action');

const data = { savings_goal: [{ id: '7', name: 'Téléphone' }] };
const request = 'Tu peux rajouter 20000 dans mon objectif telephone ?';
assert.equal(isIntelWriteRequest(request), true);
const payment = parseIntelIntent(request, data);
assert.equal(payment.action, 'add_savings_contribution');
assert.equal(payment.category, 'sensitive');
assert.equal(payment.payload.amount, 20000);
assert.match(describeIntelAction(payment.action, payment.payload), /Téléphone/);
assert.equal(parseIntelIntent('Affecte 5000 de mon épargne libre à mon objectif téléphone', data).action, 'allocate_free_savings');
