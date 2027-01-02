import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAGS, cleanFlags, contextReport, daysOut, fairEnds, fairWorkouts } from '../control/training-context.js';
import { applyOps, emptyDoc } from '../control/health-model.js';
import { liftReport } from '../control/training-insights.js';
import { idealRest } from '../control/training-rest.js';

const S = { '2026-11-10': ['prisa'], '2026-11-12': ['dolor'], '2026-11-14': ['movil'], '2026-11-16': ['flojo'] };
const w = (fecha, force = 1, sets = 20, pace = 4) => ({ fecha, force, sets, pace, pause: 3 });

test('the marks of a day are kept, replaced and taken away, and only known shapes get in', () => {
  let d = applyOps(emptyDoc(), [{ op: 'session', day: '2026-11-10', flags: ['prisa', 'movil', 'prisa', '<b>', 7] }]);
  assert.deepEqual(d.sessions, { '2026-11-10': ['prisa', 'movil'] });
  d = applyOps(d, [{ op: 'session', day: '2026-11-10', flags: ['dolor'] }]); assert.deepEqual(d.sessions['2026-11-10'], ['dolor']);
  assert.deepEqual(applyOps(d, [{ op: 'session', day: '2026-11-10', flags: [] }]).sessions, {});
  assert.throws(() => applyOps(d, [{ op: 'session', day: 'ayer', flags: ['prisa'] }]), /invalid_day/);
  assert.deepEqual(applyOps({ days: {} }, [{ op: 'session', day: '2026-11-10', flags: ['lleno'] }]).sessions, { '2026-11-10': ['lleno'] });
  assert.deepEqual(cleanFlags(['otra', 'prisa']), ['prisa']); assert.ok(Object.keys(FLAGS).every(f => /^[a-z]{2,12}$/.test(f)));
});
test('each mark only takes the day out of where it would be unfair', () => {
  const f = Object.fromEntries(fairWorkouts([...Object.keys(S), '2026-11-18'].map(d => w(d)), S).map(x => [x.fecha, [x.force, x.sets, x.pace, x.pause]]));
  assert.deepEqual(f, { '2026-11-10': [null, null, null, null], '2026-11-12': [null, null, 4, 3], '2026-11-14': [1, 20, null, null], '2026-11-16': [1, 20, 4, 3], '2026-11-18': [1, 20, 4, 3] });
  assert.deepEqual([...daysOut(S, 'rest')], ['2026-11-10', '2026-11-14']); assert.deepEqual([...daysOut(undefined, 'rest')], []);
});
test('a proposal left short in a hurry is forgotten; one that was met counts', () => {
  const e = [{ fecha: '2026-11-10', result: 'corta' }, { fecha: '2026-11-10', result: 'hecha' }, { fecha: '2026-11-18', result: 'corta' }];
  assert.deepEqual(fairEnds(e, S), e.slice(1));
});
test('marked days are compared with the normal ones only when there are enough', () => {
  const days = ['01', '03', '05', '07', '09', '11', '13'].map(d => `2026-12-${d}`), s = { [days[0]]: ['movil'], [days[2]]: ['movil'], [days[4]]: ['movil'], [days[6]]: ['dolor'] }, list = days.map((d, i) => (i % 2 ? w(d, 2, 20, 4) : w(d, -1, 16, 6)));
  const r = contextReport(list, s); assert.deepEqual(r.map(x => [x.flag, x.n, x.force, x.sets, x.pace]), [['movil', 3, -3, -4, 2], ['dolor', 1, null, null, null]]);
  assert.deepEqual(contextReport(list, {}), []);
});
test('a bad day in a hurry does not make a lift look stuck, and a good one still counts', () => {
  const row = (fecha, kg) => [fecha, 1, 'Bench Press', '', 1, 8, kg, 9, '', 'app', `x${fecha}`], days = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22', '2026-10-29', '2026-11-05'];
  const rows = [90, 95, 100, 98, 90, 98].map((kg, i) => row(days[i], kg)), at = excused => liftReport(rows, 'Bench Press', '2026-11-08', { excused }).state;
  assert.equal(at(new Set()), 'estancado'); assert.notEqual(at(new Set([days[4]])), 'estancado');
  const good = liftReport([...rows, row('2026-11-07', 110)], 'Bench Press', '2026-11-08', { excused: new Set(['2026-11-07']) }); assert.equal(good.since, 0); assert.equal(Math.round(good.best), Math.round(good.last.rm));
});
test('a distracted day teaches about rest but is not how he usually rests', () => {
  const s = [['2026-11-10', 600], ['2026-11-12', 180], ['2026-11-13', 200]].map(([fecha, rest]) => ({ fecha, name: 'Bench Press', rest, effort: 8, change: 0 }));
  assert.equal(idealRest(s, 'Bench Press', 8, new Set(['2026-11-10'])).usual, 190); assert.equal(idealRest(s, 'Bench Press', 8, new Set(['2026-11-10'])).n, 3);
});
