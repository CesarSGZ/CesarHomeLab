import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../control/health-model.js';
import { history } from '../control/health-insights.js';
import { afterTraining, against, beforeTraining, loadOf, reasons, summary, trainingDays } from '../control/health-days.js';

const T = '2026-12-30', noise = i => { const x = Math.sin(i * 127.1 + 3) * 43758.5453; return x - Math.floor(x) - 0.5; };
const row = (fecha, name, serie, reps, kg, origen = 'app') => [fecha, 1, name, '', serie, reps, kg, '', '', origen, `${fecha}${name}${serie}`];

test('any stretch can be seen by days, weeks or months, if they fit', () => {
  const days = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [addDays(T, -i), { sleep: 400 + i % 7 }]));
  assert.deepEqual([30, 182, 365].map(n => [history(days, 'sleep', n, T).by, history(days, 'sleep', n, T).can.join()]), [['day', 'day,week'], ['week', 'day,week,month'], ['month', 'week,month']]);
  assert.equal(history(days, 'sleep', 182, T, { by: 'day' }).list.length, 182);
  assert.equal(history(days, 'sleep', 365, T, { by: 'day' }).by, 'month');
  const nov = history(days, 'sleep', 30, T, { until: '2026-11-30' });
  assert.deepEqual([nov.from, nov.end, nov.n], ['2026-11-01', '2026-11-30', 30]);
  assert.equal(history(days, 'sleep', 30, T, { until: '2027-05-01' }).end, T);
});
test('the strength of a workout is measured against his last three times, old sheet included', () => {
  const rows = ['2026-11-01', '2026-11-08', '2026-11-15'].flatMap(d => [row(d, 'Bench Press', 1, 8, 100, 'Excel'), row(d, 'Leg Curl', 1, 8, 50, 'Excel')]);
  const g = trainingDays([...rows, row('2026-11-22', 'Bench Press', 1, 8, 110), row('2026-11-22', 'Leg Curl', 1, 8, 50), row('2026-11-22', 'Caminadora', 1, 30, 5)]);
  assert.equal(g['2026-11-01'].force, null); assert.equal(Math.round(g['2026-11-22'].force * 10) / 10, 5); assert.equal(g['2026-11-22'].sets, 2);
  assert.deepEqual(g['2026-11-22'].lifts.find(l => l.name === 'Bench Press').kg, 110);
});
test('a workout is long or short only against his own', () => {
  const g = Object.fromEntries([20, 20, 20, 20, 30, 10, 20].map((sets, i) => [addDays('2026-11-01', i * 3), { sets }]));
  assert.deepEqual([4, 5, 6].map(i => loadOf(g, addDays('2026-11-01', i * 3))), ['fuerte', 'suave', 'normal']); assert.equal(loadOf(g, '2026-11-02'), null);
});
test('reasons: what his data know comes first, the rest is only a coincidence, and a normal day has none', () => {
  const days = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [addDays(T, -i), { sleep: 450 + noise(i) * 20, bed: noise(i * 3) * 20, steps: 8000 + noise(i * 5) * 800 }]));
  Object.assign(days[T], { sleep: 330, bed: 110 }); days[addDays(T, -1)].steps = 2000;
  const l = reasons(days, 'sleep', T, [{ x: 'steps', y: 'sleep', level: 'claro', diff: 20 }]);
  assert.deepEqual(l.map(r => [r.x, r.known]), [['steps', true], ['bed', false]]);
  // His data say the opposite, or that there is nothing: not a reason.
  assert.deepEqual(reasons(days, 'sleep', T, [{ x: 'steps', y: 'sleep', level: 'claro', diff: -20 }, { x: 'bed', y: 'sleep', level: 'nada' }]), []);
  Object.assign(days[addDays(T, -5)], { sleep: 452 }); assert.deepEqual(reasons(days, 'sleep', addDays(T, -5), []), []);
  assert.equal(against(days, 'hrv', T), null);
});
const season = effect => { const days = {}, gym = {}; for (let i = 0; i < 120; i++) { const d = addDays(T, -i); days[d] = { sleep: 430 + noise(i) * 80 }; if (i % 3 === 0) gym[d] = { sets: 15, force: effect * Math.sign(days[d].sleep - 430) + noise(i * 7) * 3 }; } for (const d of Object.keys(gym)) { const n = addDays(d, 1); if (days[n]) days[n].hrv = 50; } for (const d of Object.keys(days)) days[d].hrv = (gym[addDays(d, -1)] ? 60 - 4 * effect : 60) + noise(+d.slice(8) * 9 + +d.slice(5, 7)) * 6; return [days, gym]; };
test('sleep and strength: found when it is there, and not when it is not', () => {
  const [d, g] = season(2), yes = beforeTraining(d, g, 'sleep', T), [d0, g0] = season(0), no = beforeTraining(d0, g0, 'sleep', T);
  assert.equal(yes.level, 'claro'); assert.ok(yes.diff > 2); assert.equal(no.level, 'nada');
  assert.equal(beforeTraining(d, Object.fromEntries(Object.entries(g).slice(0, 10)), 'sleep', T).level, 'faltan'); assert.equal(beforeTraining(d, g, 'weight', T), null);
});
test('the night after training, against the nights around it', () => {
  const [d, g] = season(2), a = afterTraining(d, g, 'hrv', T), [d0, g0] = season(0);
  assert.equal(a.level, 'claro'); assert.ok(a.diff < -4); assert.equal(afterTraining(d0, g0, 'hrv', T).level, 'nada');
  assert.equal(afterTraining(d, {}, 'hrv', T).level, 'faltan');
});
test('a week in numbers', () => {
  const s = summary({ '2026-12-01': { sleep: 400 }, '2026-12-02': { sleep: 500, hrv: 50 }, '2026-12-09': { sleep: 100 } }, { '2026-12-02': { sets: 12, force: 1 } }, '2026-12-01', '2026-12-07');
  assert.deepEqual([s.metrics.sleep.v, s.metrics.sleep.n, s.metrics.hrv.n, s.workouts, s.force], [450, 2, 1, 1, null]);
});
