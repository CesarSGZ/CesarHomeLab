import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyse, applyOps, emptyDoc, localDay, mealIdeas, parseCsv, publicDoc, readiness, addDays } from '../control/health-model.js';
import { onRequest as door } from '../functions/api/entreno-salud.js';
import { onRequest as page } from '../functions/control/api/training/health.js';

const T = '2026-11-20', send = (doc, body, today = T) => applyOps(doc, [{ op: 'ingest', body, today, now: `${today}T10:00:00Z` }]);
const step = (id, day, count, from = 'phone', h = 10) => ({ start_time: `${day}T${h}:00:00+01:00`, end_time: `${day}T${h}:30:00+01:00`, count, metadata: { id, data_origin: from } });

test('Steps: a record sent twice counts once, a corrected one replaces it, and two devices are not added together', () => {
  let doc = send(emptyDoc(), { steps: [step('a', T, 3000), step('b', T, 1000), step('w', T, 4500, 'watch')] });
  assert.equal(doc.days[T].steps, 4500);
  doc = send(doc, { steps: [step('a', T, 3000), step('b', T, 2500)] });
  assert.equal(doc.days[T].steps, 5500);
  doc = send(doc, { deleted: [{ type: 'steps', id: 'b' }] });
  assert.equal(doc.days[T].steps, 4500);
});
test('A late piece of an old day never makes its total smaller', () => {
  let doc = send(emptyDoc(), { steps: [step('a', T, 9000)] });
  doc = send(doc, { steps: [step('z', '2026-11-28', 10)] }, '2026-11-28');
  assert.equal(doc.raw[T], undefined);
  doc = send(doc, { steps: [step('late', T, 200)] }, '2026-11-28');
  assert.equal(doc.days[T].steps, 9000);
});
test('Both bridge apps: food, sleep by stages on the morning it ends, pulse and weight', () => {
  const night = stage => ({ start_time: '2026-11-19T23:30:00+01:00', session_end_time: '2026-11-20T07:30:00+01:00', duration_seconds: 28800, stages: [{ stage: stage('LIGHT', 4), duration_seconds: 18000 }, { stage: stage('DEEP', 5), duration_seconds: 5400 }, { stage: stage('AWAKE', 1), duration_seconds: 5400 }], metadata: { id: 's' } });
  const one = send(emptyDoc(), { sleep: [night(a => a)], nutrition: [{ start_time: `${T}T14:00:00+01:00`, kilocalories: 700, protein_g: 45, carbs_g: 80, fat_g: 20 }, { start_time: `${T}T21:00:00+01:00`, kilocalories: 600, protein_g: 40, carbs_g: 50, fat_g: 25 }], resting_heart_rate: [{ time: `${T}T07:00:00+01:00`, bpm: 55 }], weight: [{ time: `${T}T08:00:00+01:00`, kilograms: 80.25 }] });
  assert.deepEqual(one.days[T], { sleep: 390, deep: 90, rem: 0, awake: 90, kcal: 1300, prot: 85, carb: 130, lip: 45, rhr: 55, weight: 80.25 });
  const two = send(emptyDoc(), { timezone: 'UTC', sleep: [night((a, n) => n)], nutrition: [{ start_time: '2026-11-19T23:30:00Z', calories: 300, protein_grams: 20 }], active_calories: [{ start_time: `${T}T10:00:00Z`, calories: 250 }] });
  assert.equal(two.days[T].sleep, 390); assert.equal(two.days[T].kcal, 300); assert.equal(two.days[T].active, 250);
  assert.equal(localDay('2026-11-19T23:30:00Z', 'Asia/Kolkata'), '2026-11-20'); assert.equal(localDay('2026-11-19T23:30:00-05:00'), '2026-11-19');
});
test('Broken values are dropped and the page never receives the raw pieces', () => {
  const doc = send(emptyDoc(), { weight: [{ time: `${T}T08:00:00Z`, kilograms: 900 }], steps: [{ start_time: 'x', count: 5 }, { start_time: `${T}T09:00:00Z`, count: -4 }], unknown: [{ a: 1 }] });
  assert.deepEqual(doc.days[T] || {}, {}); assert.equal(publicDoc(doc).raw, undefined);
  assert.throws(() => applyOps(doc, [{ op: 'days', days: { ayer: { weight: 80 } } }]), /invalid_day/);
  assert.deepEqual(applyOps(emptyDoc(), [{ op: 'days', days: { [T]: { weight: 80, nope: 3, energy: 9 } } }]).days, { [T]: { weight: 80 } });
});
test('CSV from Libra and from MyFitnessPal', () => {
  assert.deepEqual(parseCsv('#Version: 6\n#Units: kg\n\n#date;weight;weight trend;body fat\n2026-11-19T08:00:00.000Z;80.4;80.6;\n2026-11-20T08:00:00.000Z;80.2;80.5;18.5'), { '2026-11-19': { weight: 80.4 }, '2026-11-20': { weight: 80.2, fat: 18.5 } });
  assert.deepEqual(parseCsv('Date,Meal,Calories,Fat (g),Saturated Fat,Carbohydrates (g),Protein (g)\n2026-11-20,Breakfast,"1,200.5",20,5,60,40\n2026-11-20,Dinner,800,30,9,70,55'), { [T]: { kcal: 2001, lip: 50, carb: 130, prot: 95 } });
  assert.throws(() => parseCsv('hola\nque tal'), /csv_header/);
});
test('Maintenance comes from the scale once there is enough food logged; before, from the formula', () => {
  const days = {}; for (let i = 0; i < 28; i++) days[addDays(T, -i - 1)] = { kcal: 2800, prot: 150, steps: 8000, weight: 80 - i * 0.05 };
  const base = { ...emptyDoc(), profile: { age: 30, height: 180 }, goal: { kind: 'keep' } };
  const a = analyse({ ...base, days }, { today: T, trained: [] });
  assert.ok(Math.abs(a.line.week - 0.35) < 0.02); assert.ok(Math.abs(a.measured - (2800 - 0.05 * 7700)) < 20); assert.equal(a.confidence, 'alta');
  const b = analyse({ ...base, days: { [T]: { weight: 80 } } }, { today: T });
  assert.equal(b.confidence, 'baja'); assert.equal(b.eats, null); assert.ok(b.target > 2000 && b.target < 3200); assert.equal(b.protTarget, 145);
  assert.equal(analyse(emptyDoc(), { today: T }).target, null);
});
test('Meals fit what is left', () => {
  const ideas = mealIdeas({ kcal: 700, prot: 50, carb: 80, lip: 18 });
  assert.equal(ideas.length, 4);
  for (const m of ideas) { assert.ok(Math.abs(m.kcal - 700) < 90, m.name); assert.ok(Math.abs(m.prot * 4 + m.carb * 4 + m.lip * 9 - m.kcal) < m.kcal * 0.12, `${m.name} adds up`); }
  assert.deepEqual(mealIdeas({ kcal: 20, prot: 0, carb: 0, lip: 0 }), []);
});
test('How he arrives: nothing without data, and less sleep is less', () => {
  assert.equal(readiness(emptyDoc(), T), null);
  const s = sleep => readiness({ ...emptyDoc(), days: { [T]: { sleep, energy: 3 } } }, T).score;
  assert.ok(s(480) > s(300));
});

function database() {
  const rows = new Map();
  return { rows, prepare: sql => ({ bind: (...a) => ({
    first: async () => (rows.has(a[0]) ? { ...rows.get(a[0]) } : null),
    run: async () => {
      if (/^UPDATE/.test(sql)) { const r = rows.get(a[2]); if (r?.updated_at !== a[3]) return { meta: { changes: 0 } }; rows.set(a[2], { payload: a[0], updated_at: a[1] }); return { meta: { changes: 1 } }; }
      if (/^DELETE/.test(sql)) return { meta: { changes: +rows.delete(a[0]) } };
      if (/OR IGNORE/.test(sql) && rows.has(a[0])) return { meta: { changes: 0 } };
      rows.set(a[0], { payload: a[1], updated_at: a[2] }); return { meta: { changes: 1 } };
    } }) }) };
}
const owner = { user: { username: 'CesarVapor' }, csrfToken: 'test-token' }, at = 'https://example.test';
const ask = (env, body, session = owner, csrf = 'test-token') => page({ env, data: { session }, request: new Request(`${at}/control/api/training/health`, body ? { method: 'POST', headers: { 'x-csrf-token': csrf }, body: JSON.stringify(body) } : {}) });
const post = (env, body, key) => door({ env, request: new Request(`${at}/api/entreno-salud`, { method: 'POST', headers: key ? { authorization: `Bearer ${key}` } : {}, body: typeof body === 'string' ? body : JSON.stringify(body) }) });

test('The door opens only with the key made on the page, and the page only with a session', async () => {
  const env = { CONTROL_DB: database() }, body = { weight: [{ time: '2026-11-20T08:00:00+01:00', kilograms: 80, metadata: { id: 'w' } }] };
  assert.equal((await post(env, body)).status, 401); assert.equal((await post(env, body, 'entreno_nope')).status, 401);
  assert.equal((await ask(env, null, null)).status, 401); assert.equal((await ask(env, { action: 'new-key' }, owner, 'bad')).status, 403);
  assert.equal((await ask(env, null, { user: { username: 'guest', role: 'guest' }, csrfToken: 'x' })).status, 403);
  const { secret } = await (await ask(env, { action: 'new-key' })).json();
  assert.ok(![...env.CONTROL_DB.rows.values()].some(r => r.payload.includes(secret)), 'only the hash is stored');
  const sent = await post(env, body, secret); assert.equal(sent.status, 200); assert.deepEqual(await sent.json(), { ok: true, records: 1, days: 1 });
  const seen = await (await ask(env)).json(); assert.equal(seen.health.days['2026-11-20'].weight, 80); assert.equal(seen.health.raw, undefined); assert.ok(seen.key);
  assert.equal((await post(env, 'no json', secret)).status, 400); assert.equal((await ask(env, { ops: [{ op: 'ingest', body: {} }] })).status, 400);
  await ask(env, { action: 'revoke-key' }); assert.equal((await post(env, body, secret)).status, 401);
});
test('The door is routed to Functions', () => assert.ok(JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url))).include.includes('/api/entreno-salud')));
