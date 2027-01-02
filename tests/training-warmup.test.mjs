import test from 'node:test';
import assert from 'node:assert/strict';
import { isWarmup, nextWarmup } from '../control/training-model.js';
import { workouts, patterns } from '../control/training-insights.js';
import { activity } from '../functions/_lib/carlitos.js';
import { CESAR_COLUMNS, summarize } from '../functions/_lib/rivalry.js';

const row = (fecha, serie, reps, kg, nota = '') => [fecha, 1, 'Press banca', 'Pecho', serie, reps, kg, '', nota, 'app', `${fecha}-${serie}-${nota}`];

test('only sets marked as warm-up are warm-ups', () => {
  assert.equal(isWarmup(row('2026-11-10', 1, 10, 40, 'Calentamiento')), true);
  assert.equal(isWarmup(row('2026-11-10', 1, 10, 40, 'Calentamiento. Hombro raro')), true);
  assert.equal(isWarmup(row('2026-11-10', 1, 10, 40, 'sin calentamiento')), false);
  assert.equal(isWarmup(row('2026-11-10', 1, 10, 40)), false);
});
test('warm-ups climb towards the working weight, in steps of the machine', () => {
  assert.deepEqual([0, 1, 2, 3].map(n => nextWarmup(100, n, 2.5)), [{ kg: 50, reps: 10 }, { kg: 70, reps: 5 }, { kg: 85, reps: 3 }, { kg: 85, reps: 3 }]);
  assert.deepEqual(nextWarmup(0, 0), { kg: 0, reps: 10 });
});
test('a warm-up changes nothing in the weekly summary nor in the day activity, not even as the only thing done', () => {
  const sets = [row('2026-10-06', 1, 8, 80), row('2026-11-09', 1, 8, 90)], warm = [row('2026-11-09', 1, 10, 200, 'Calentamiento'), row('2026-11-10', 1, 10, 40, 'Calentamiento')];
  assert.deepEqual(summarize([...sets, ...warm], CESAR_COLUMNS, '2026-11-10'), summarize(sets, CESAR_COLUMNS, '2026-11-10'));
  assert.deepEqual(activity([...sets, ...warm], CESAR_COLUMNS), activity(sets, CESAR_COLUMNS));
});
test('the warm-up pattern only looks at workouts since the first one logged', () => {
  const days = ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-08'], rows = days.map(d => row(d, 1, 8, 80));
  assert.deepEqual(workouts(rows, null, '2026-11-10').map(w => w.warm), [null, null, null, null]);
  const list = workouts(rows, null, '2026-11-10', [row('2026-11-04', 1, 10, 40, 'Calentamiento'), row('2026-11-08', 1, 10, 40, 'Calentamiento')]);
  assert.deepEqual(list.map(w => w.warm), [null, 1, 0, 1]);
  assert.equal(patterns(list).find(p => p.factor === 'warm').level, 'faltan');
});
