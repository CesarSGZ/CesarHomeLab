import test from 'node:test';
import assert from 'node:assert/strict';
import { clock, idealRest, kindOf, restReport, restSamples } from '../control/training-rest.js';
import { patterns } from '../control/training-insights.js';

const T0 = Date.UTC(2026, 10, 10, 17);
let k = 0;
const set = (seconds, name, serie, reps, kg, rpe = '', nota = '', fecha = '2026-11-10', from = T0) => [fecha, 1, name, '', serie, reps, kg, rpe, nota, 'app', `a${(from + seconds * 1000).toString(36)}${String(k++).padStart(5, '0')}`];

test('a rest is the gap between two sets of the same lift, without the time under the bar', () => {
  const l = restSamples([set(0, 'Bench Press', 1, 8, 100), set(204, 'Bench Press', 2, 8, 100), set(500, 'Leg Curl', 1, 10, 50), set(700, 'Leg Curl', 2, 10, 50)]);
  assert.deepEqual(l.map(x => [x.name, x.rest]), [['Bench Press', 180], ['Leg Curl', 170]]);
  assert.equal(l[0].change, 0);
});
test('sets typed in together, long stops and old rows are not rests', () => {
  assert.equal(restSamples([set(0, 'Bench Press', 1, 8, 100), set(600, 'Bench Press', 2, 8, 100), set(605, 'Bench Press', 3, 8, 100), set(611, 'Bench Press', 4, 8, 100)]).length, 0);
  assert.equal(restSamples([set(0, 'Bench Press', 1, 8, 100), set(1500, 'Bench Press', 2, 8, 100)]).length, 0);
  assert.equal(restSamples([['2022-01-01', 1, 'Bench Press', '', 1, 8, 100, '', '', 'excel', 'x1'], ['2022-01-01', 1, 'Bench Press', '', 2, 8, 100, '', '', 'excel', 'x2']]).length, 0);
});
test('a dropset or a big change of weight says nothing about strength', () => {
  const l = restSamples([set(0, 'Bench Press', 1, 8, 100), set(200, 'Bench Press', 2, 8, 70), set(400, 'Bench Press', 3, 8, 68, '', 'Dropset')]);
  assert.deepEqual(l.map(x => x.change), [null, null]);
});
test('without data, the reference depends on the kind of lift', () => {
  assert.deepEqual(['Bench Press', 'Leg Curl', 'Lateral Raise', 'Sentadilla'].map(n => kindOf(n)), ['grande', 'aislado', 'aislado', 'grande']);
  assert.equal(kindOf('Bench Press', 4), 'fuerte');
  const r = idealRest([], 'Bench Press', 8);
  assert.equal(r.seconds, 180); assert.ok(r.sure < 0.01); assert.equal(r.usual, null);
});
// Someone whose real need is known: the estimate moves from the reference towards it as sets come in, whatever he rests.
const person = (need, n) => { let s = 7; const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; return Array.from({ length: n }, (_, i) => { const rest = 70 + u() * 250, effort = 7 + u() * 3; return { name: `Press ${i % 4}`, rest, effort, change: -0.75 * Math.exp((need - rest) / 75) - (effort - 8.5) * 0.8 + (u() + u() + u() - 1.5) * 4 }; }); };
test('it learns the real need, and the doubt shrinks', () => {
  for (const need of [90, 270]) {
    const few = idealRest(person(need, 20), 'Press 0'), many = idealRest(person(need, 800), 'Press 0');
    assert.ok(Math.abs(many.seconds - need) <= 30, `${need}: ${many.seconds}`);
    assert.ok(Math.abs(many.seconds - need) <= Math.abs(few.seconds - need)); assert.ok(many.sure > few.sure);
  }
});
test('one odd set does not move the ideal much nor count as knowing him', () => {
  const base = person(180, 12), before = idealRest(base, 'Press 0'), after = idealRest([...base, { name: 'Press 0', rest: 35, effort: 9, change: -12 }], 'Press 0');
  assert.ok(Math.abs(after.seconds - before.seconds) <= 30, `${before.seconds} -> ${after.seconds}`); assert.equal(after.stage, 'referencia');
});
test('the report needs ten rests and never leaves the sensible range', () => {
  assert.equal(restReport([set(0, 'Bench Press', 1, 8, 100), set(200, 'Bench Press', 2, 8, 100)]), null);
  const rows = Array.from({ length: 12 }, (_, i) => set(i * 224, 'Bench Press', i + 1, 8, 100, 9));
  const r = restReport(rows);
  assert.equal(r.n, 11); assert.equal(r.usual, 200); assert.ok(r.lifts[0].seconds >= 60 && r.lifts[0].seconds <= 300);
  assert.equal(clock(125), '2:05');
});
test('the rest pattern is not compared with the pace, which already contains it', () => {
  assert.deepEqual(patterns([]).filter(p => p.factor === 'pause').map(p => p.outcome), ['force', 'sets']);
});
