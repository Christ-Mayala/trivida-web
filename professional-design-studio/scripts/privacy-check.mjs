// Local synthetic assertions only. Never print input values or channel names.
import {readFileSync} from 'node:fs';
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = n => Number.isSafeInteger(n) && n >= 0;
const check = condition => {if (!condition) throw Error('input')};
function run() {
  const input = readFileSync(0, 'utf8');
  check(input.length <= 2000000);
  const {forbiddenMarkers: markers, channels, effects} = JSON.parse(input);
  check(Array.isArray(markers) && markers.length > 0 && markers.length <= 100);
  check(markers.every(m => typeof m === 'string' && m.trim().length >= 6));
  check(record(channels) && Object.keys(channels).length > 0);
  check(record(effects) && Object.keys(effects).length > 0);
  for (const item of Object.values(effects)) {
    check(record(item) && count(item.expected) && count(item.observed));
  }
  const hasMarker = value => {
    const stack = [value];
    while (stack.length) {
      const v = stack.pop();
      if (typeof v === 'string' && markers.some(m => v.includes(m))) return true;
      if (v !== null && typeof v === 'object') {
        for (const [key, child] of Object.entries(v)) stack.push(key, child);
      }
    }
    return false;
  };
  const leaks = [], mismatches = [];
  Object.values(channels).forEach((v, i) => { if (hasMarker(v)) leaks.push(i + 1); });
  Object.values(effects).forEach(({expected, observed}, i) => {
    if (expected !== observed) mismatches.push(i + 1);
  });
  const ok = !leaks.length && !mismatches.length;
  console.log(JSON.stringify({ok, channelsWithMarkers:leaks, effectMismatches:mismatches}));
  return ok ? 0 : 1;
}
try { process.exitCode = run(); }
catch { console.error('Entrée de test invalide. Consulter le contrat du guide de sécurité.'); process.exitCode = 2; }
