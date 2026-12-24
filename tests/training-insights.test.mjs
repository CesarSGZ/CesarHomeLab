import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, coverage, fillers, findingKey, liftReport, patterns, trusted, SIDE } from '../control/training-insights.js';
import { addDays } from '../control/health-model.js';

const T = '2026-06-30'; let n = 0;
const row = (fecha, ej, serie, reps, kg, { rpe = 9, musc = 'Pecho', origen = 'app', nota = '' } = {}) => [fecha, 1, ej, musc, serie, reps, kg, rpe, nota, origen, `r${n++}`];
const session = (fecha, ej, reps, kg, o) => [1, 2, 3, 4].map(s => row(fecha, ej, s, reps, kg, o));

test('Muscles: helpers count half, warm-ups and old spreadsheets do not count', () => {
  const rows = [...session('2026-06-28', 'Bench Press · Barra', 5, 100), row('2026-06-28', 'Bench Press · Barra', 0, 10, 40), ...session('2026-06-29', 'Bench Press · Barra', 5, 100, { origen: 'Excel' })];
  const by = Object.fromEntries(coverage(rows, T).map(m => [m.id, m]));
  assert.equal(by.pecho.sets, 4); assert.equal(by.triceps.sets, 2); assert.equal(by.pecho.days, 2); assert.equal(by.gemelo.sets, 0);
});
test('The filler is the known lift that covers most of what is missing', () => {
  const rows = [...session('2026-06-01', 'Bíceps Curl', 8, 30, { musc: 'Bíceps' }), ...session('2026-06-01', 'Remo T', 8, 70, { musc: 'Espalda' })];
  assert.equal(fillers(rows, T)[0].name, 'Remo T');
});
test('Next step: more load with room, a rep near the limit, lighter after a stall or a break', () => {
  const week = i => addDays(T, -7 * i), run = l => liftReport(l.flatMap(([i, reps, kg, rpe]) => session(week(i), 'Bench Press', reps, kg, { rpe })), 'Bench Press', T);
  assert.deepEqual([run([[2, 5, 100, 7]]).next.kind, run([[2, 5, 100, 7]]).next.kg], ['kilos', 102.5]);
  assert.deepEqual([run([[2, 5, 100, 9]]).next.kind, run([[2, 5, 100, 9]]).next.reps], ['repes', 6]);
  const stuck = run([[5, 5, 100, 10], [4, 5, 100, 10], [3, 5, 100, 10], [2, 5, 100, 10], [1, 5, 100, 10]]);
  assert.deepEqual([stuck.state, stuck.next.kind, stuck.next.kg], ['estancado', 'descarga', 90]);
  assert.equal(run([[12, 5, 100, 9]]).state, 'parado');
  const up = run([[5, 5, 90, 9], [4, 5, 92.5, 9], [3, 5, 95, 9], [2, 5, 97.5, 9], [1, 5, 100, 9]]);
  assert.equal(up.state, 'sube'); assert.ok(up.goal.target > up.best && up.goal.date > T); assert.equal(up.byKg, 4);
  assert.equal(liftReport([], 'Bench Press', T), null);
});
test('A pattern needs sessions on both sides, and noise is not one', () => {
  const day = (i, sleep, force) => ({ fecha: addDays(T, -i), force, sets: 15, pace: null, sleep, energy: null, hrv: null, rhr: null, kcal: null, prot: null, steps: null, rest: null, hour: null, walk: 0 });
  const find = l => patterns(l).find(p => p.factor === 'sleep' && p.outcome === 'force');
  const real = Array.from({ length: 24 }, (_, i) => day(i, i % 2 ? 480 + i : 360 + i, (i % 2 ? 3 : -1) + (i % 5) / 5));
  assert.equal(find(real).level, 'claro'); assert.ok(find(real).diff > 3);
  assert.equal(find(real.slice(0, 2 * SIDE - 2)).level, 'faltan');
  assert.equal(find(Array.from({ length: 24 }, (_, i) => day(i, 360 + i * 5, (i * 7) % 5))).level, 'nada');
});
test('Odd records: found with the fix from his own note, left out until reviewed', () => {
  const at = i => `2024-0${i}-10`, rows = [1, 2, 3, 4, 5, 6].flatMap(i => session(at(i), 'Belt Squat', 8, i === 3 ? 210 : 70 + i, { nota: i === 3 ? '8x210 (8x70 en realidad)' : '', musc: 'Cuádriceps', origen: 'Excel' }));
  const found = audit(rows, T); assert.equal(found.length, 1); assert.deepEqual(found[0].fix, { reps: 8, kg: 70 });
  assert.equal(trusted(rows, found).length, rows.length - 4); assert.equal(audit(rows, T, [findingKey(found[0])]).length, 0);
});
test('One gym written in two ways, or left out of a name', () => {
  const rows = [...session('2026-05-01', 'Lat Pulldown · Impulse', 8, 40), ...session('2026-05-02', 'Lat Pulldown · Impulse · Vivagym Calle Inventada', 8, 40), ...session('2026-05-02', 'Abs · Impulse · Vivagym Inventada', 8, 40)];
  assert.deepEqual(audit(rows, T).map(f => f.kind).sort(), ['gimnasio', 'nombre']);
});
