// Invented data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../control/health-model.js';
import * as X from '../control/health-insights.js';

const T = '2026-12-28', wob = (i, a) => Math.sin(i * 2.3 + Math.cos(i * 1.7) * 3) * a, make = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(T, -i), f(i)]));

test('One record a day with the gym and the scale; an empty day is not a day without moving', () => {
  const days = X.joinDays({ days: { [T]: { steps: 0, sleep: 420 } } }, { gym: { [T]: { kg: 5000, sets: 18 } }, weights: [{ date: '2026-12-01T07:30:00', weight: 70 }, { date: '', weight: 60 }] });
  assert.deepEqual(days, { [T]: { sleep: 420, gymkg: 5000, gymsets: 18 }, '2026-12-01': { weight: 70 } });
});
test('History groups by day, week or month and leaves today out of what still grows', () => {
  const days = make(400, i => ({ steps: i ? 6000 : 50, rhr: 55 }));
  const m = X.history(days, 'steps', 30, T); assert.equal(m.by, 'day'); assert.equal(m.list.length, 30); assert.equal(m.avg, 6000); assert.equal(m.prev, 6000); assert.equal(m.list.at(-1).day, addDays(T, -1));
  assert.equal(X.history(days, 'rhr', 30, T).list.at(-1).day, T); assert.equal(X.history(days, 'steps', 182, T).by, 'week'); assert.equal(X.history(days, 'steps', 365, T).by, 'month');
  const all = X.history(days, 'steps', 0, T); assert.equal(all.n, 399); assert.equal(all.prev, null); assert.equal(X.history({}, 'steps', 30, T).n, 0);
});
test('A real change is told and noise is not', () => {
  const l = X.trends(make(60, i => ({ steps: (i <= 28 ? 9000 : 6500) + wob(i, 800), rhr: 55 + wob(i, 2) })), T);
  assert.deepEqual(l.map(x => [x.f, x.kind, x.tone]), [['steps', 'month', 1]]); assert.ok(Math.abs(l[0].diff - 2500) < 250);
  assert.deepEqual(X.trends(make(20, () => ({ steps: 5 })), T), []);
});
test('Going from the phone to the band is not walking more', () => {
  const l = band => X.trends(make(60, i => ({ steps: (i <= 28 ? 9000 : 6500) + wob(i, 800), ...(band(i) ? { hravg: 70 } : {}) })), T).length;
  assert.equal(l(i => i <= 28), 0); assert.equal(l(() => true), 1); assert.equal(l(() => false), 1);
});
test('A strange night stands out only with enough nights to compare', () => {
  const days = make(30, i => ({ rhr: 54 + Math.round(wob(i, 1)) })); days[T].rhr = 63;
  assert.deepEqual(X.alerts(days, T).map(a => [a.f, a.bad]), [['rhr', true]]); days[T].rhr = 54; assert.deepEqual(X.alerts(days, T), []);
  assert.deepEqual(X.alerts({ [T]: { rhr: 90 }, [addDays(T, -1)]: { rhr: 50 } }, T), []);
});
test('Links: finds the one that is there, not the ones that are not, and says when data is missing', () => {
  const days = make(150, i => ({ steps: 8000 + wob(i, 3000), sleep: 440 + wob(i + 1, 40) + wob(i * 3, 6), hrv: 60 + wob(i * 5 + 2, 6) })), l = X.links(days, T), get = (x, y, lag) => l.find(k => k.x === x && k.y === y && k.lag === lag);
  assert.equal(get('steps', 'sleep', 1).level, 'claro'); assert.ok(get('steps', 'sleep', 1).diff > 30); assert.equal(get('gym', 'sleep', 1).level, 'faltan'); assert.equal(get('kcal', 'hrv', 1).level, 'faltan');
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, noise = make(200, () => ({ steps: 5000 + rnd() * 6000, sleep: 400 + rnd() * 90, hrv: 50 + rnd() * 20, rhr: 50 + rnd() * 8, kcal: 2000 + rnd() * 900, bed: -60 + rnd() * 90, gymkg: 1, gymsets: rnd() > .5 ? 10 : 0 }));
  assert.equal(X.links(noise, T).filter(k => k.level === 'claro').length, 0);
});
test('A weekday habit does not pass for an effect of training', () => {
  const wd = i => new Date(`${addDays(T, -i)}T12:00:00Z`).getUTCDay(), habit = make(250, i => ({ steps: 7000 + (wd(i) === 6 ? 3000 : 0) + wob(i, 900), gymkg: 1, gymsets: wd(i) === 5 ? 12 : 0 }));
  assert.equal(X.links(habit, T).find(k => k.x === 'gym' && k.y === 'steps' && k.lag === 1).level, 'faltan');
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, on = Array.from({ length: 251 }, () => rnd() > .5), real = X.links(make(250, i => ({ hrv: 60 - (on[i + 1] ? 6 : 0) + rnd() * 6, gymkg: 1, gymsets: on[i] ? 12 : 0 })), T).find(k => k.x === 'gym' && k.y === 'hrv');
  assert.equal(real.level, 'claro'); assert.ok(real.diff < -4 && real.diff > -8);
});
test('The file has every metric that exists and Spanish decimals', () => {
  assert.equal(X.toCsv({ [T]: { steps: 9, dist: 1.5 }, '2026-12-27': { rhr: 50 } }), `fecha;steps;dist;rhr\r\n2026-12-27;;;50\r\n${T};9;1,5;`);
});
