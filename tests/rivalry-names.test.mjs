import test from 'node:test';
import assert from 'node:assert/strict';
import { MARIA_COLUMNS, summarize, summarizeMaria } from '../functions/_lib/rivalry.js';

const today = '2026-11-10';
const set = (date, name, kg, id) => [date, 1, name, 'Piernas', 1, 8, kg, '', 'app', id];
const routine = (date, body) => [date, 0, 'Nota', '', '', '', '', typeof body === 'string' ? body : JSON.stringify({ dias: [{ d: 1, n: 'A', e: [] }], ...body }), 'app', `rutina-${date}`];
const sets = later => [set('2026-09-01', 'Búlgaras', 20, 'a1'), set('2026-11-09', later, 24, 'a2')];

test('a renamed exercise keeps its records and its two sides', () => {
  const before = summarize(sets('Búlgaras'), MARIA_COLUMNS, today);
  const after = summarizeMaria([...sets('La nueva'), routine('2026-11-08', { nombres: { 'Búlgaras': 'La nueva' }, raiz: { 'La nueva': 'Búlgaras' } })], today);
  assert.equal(before.records.length, 1);
  assert.deepEqual(after.records, [{ ...before.records[0], ejercicio: 'La nueva' }]);
  assert.equal(after.tonnage.week, before.tonnage.week);
  assert.equal(after.tonnage.top.ejercicio, 'La nueva');
});
test('the routine row is never a workout and an unreadable or older one does not win', () => {
  const good = routine('2026-11-08', { nombres: { 'Búlgaras': 'La nueva' }, raiz: { 'La nueva': 'Búlgaras' } });
  const s = summarizeMaria([good, routine('2026-11-10', '{broken'), routine('2026-11-01', {}), ...sets('La nueva')], today);
  assert.equal(s.records.length, 1);
  assert.equal(s.trainedToday, false);
  assert.deepEqual(summarizeMaria(sets('Búlgaras'), today), summarize(sets('Búlgaras'), MARIA_COLUMNS, today));
});
test('two exercises joined under one name count as one', () => {
  const s = summarizeMaria([set('2026-09-01', 'Remo T', 60, 'b1'), set('2026-11-09', 'Remo en máquina', 50, 'b2'), routine('2026-11-08', { nombres: { 'Remo T': 'Remo en máquina' }, raiz: {} })], today);
  assert.equal(s.records.length, 0);
});
