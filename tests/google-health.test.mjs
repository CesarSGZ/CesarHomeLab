// Invented data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays, applyOps, emptyDoc, isFresh, pulseReport } from '../control/health-model.js';
import { FOOD_SCOPE, SCOPES, TYPES, readDays, readHours, readMoves, readPulse, requestFor } from '../control/google-health.js';
import { F, sessionTimes } from '../control/training-model.js';
import { onRequest as back } from '../functions/api/google-health.js';
import { onRequest as page } from '../functions/control/api/training/health.js';
import { madridToday } from '../functions/_lib/rivalry.js';

const T = madridToday(), type = id => TYPES.find(t => t.id === id), D = iso => { const [year, month, day] = iso.split('-').map(Number); return { year, month, day }; };
const night = (day, over = {}) => ({ sleep: { interval: { startTime: `${addDays(day, -1)}T22:30:00Z`, endTime: `${day}T06:30:00Z`, endUtcOffset: '3600s' }, type: 'STAGES', summary: { minutesAsleep: '450', minutesAwake: '30', stagesSummary: [{ type: 'DEEP', minutes: '80' }, { type: 'REM', minutes: '100' }, { type: 'LIGHT', minutes: '270' }, { type: 'AWAKE', minutes: '30' }] }, ...over } });

test('Each type is read from the shapes Google documents', () => {
  assert.deepEqual(readDays(type('sleep'), [night('2026-11-20')]), { '2026-11-20': { sleep: 450, bed: -30, wake: 450, deep: 80, rem: 100, awake: 30 } });
  assert.deepEqual(readDays(type('steps'), [{ civilStartTime: { date: D('2026-11-20'), time: {} }, steps: { countSum: '3822' } }, { civilStartTime: { date: D('2026-11-19') } }]), { '2026-11-20': { steps: 3822 } });
  assert.deepEqual(readDays(type('daily-heart-rate-variability'), [{ dailyHeartRateVariability: { date: D('2026-11-20'), averageHeartRateVariabilityMilliseconds: 61.4 } }]), { '2026-11-20': { hrv: 61.4 } });
  assert.deepEqual(readDays(type('weight'), [80200, 80600].map(weightGrams => ({ weight: { weightGrams, sampleTime: { physicalTime: '2026-11-19T23:30:00Z', utcOffset: '3600s' } } }))), { '2026-11-20': { weight: 80.4 } });
  assert.deepEqual(readDays(type('nutrition-log'), [{ civilStartTime: { date: D('2026-11-20') }, nutritionLog: { energy: { kcalSum: 2400 }, totalCarbohydrate: { gramsSum: 250 }, totalFat: { gramsSum: 70 }, nutrients: [{ nutrient: 'PROTEIN', quantity: { gramsSum: 160 } }] } }]), { '2026-11-20': { kcal: 2400, prot: 160, carb: 250, lip: 70 } });
});
test('Naps do not count as the night, a night in two pieces adds up and one without stages has none', () => {
  assert.deepEqual(readDays(type('sleep'), [night(T, { metadata: { nap: true } })]), { [T]: { nap: 450 } });
  assert.equal(readDays(type('sleep'), [night(T), night(T, { summary: { minutesAsleep: '60' } })])[T].sleep, 510);
  const stages = [{ type: 'ASLEEP', startTime: `${T}T00:00:00Z`, endTime: `${T}T05:00:00Z` }];
  assert.deepEqual(readDays(type('sleep'), [night(T, { summary: undefined, stages })]), { [T]: { sleep: 300, bed: -30, wake: 450 } });
});
test('Requests: closed-open dates, and never a longer range than Google allows', () => {
  const r = requestFor(type('steps'), '2026-11-19', '2026-11-20', addDays);
  assert.deepEqual(r.body.range.end.date, D('2026-11-21')); assert.match(r.path, /steps\/dataPoints:dailyRollUp$/);
  assert.match(decodeURIComponent(requestFor(type('sleep'), '2026-11-19', '2026-11-20', addDays).path).replaceAll('+', ' '), /sleep\.interval\.civil_end_time >= "2026-11-19" AND sleep\.interval\.civil_end_time < "2026-11-21"/);
  assert.equal(type('total-calories').span, 14);
});
test('Google figures replace the day, keep what it does not bring and drop old stages and nonsense', () => {
  const doc = { ...emptyDoc(), days: { [T]: { sleep: 400, deep: 70, rem: 60, awake: 5, prot: 120, steps: 9 } } };
  const next = applyOps(doc, [{ op: 'google', today: T, now: 'x', kinds: ['sleep', 'steps'], days: { [T]: { sleep: 430, steps: 5000, rhr: 900 }, nope: { steps: 1 } } }]);
  assert.deepEqual(next.days, { [T]: { sleep: 430, prot: 120, steps: 5000 } }); assert.deepEqual(next.sources, { sleep: T, steps: T });
});
test('Pulse: gaps stay empty, each set gets its peak and how much it drops in a minute', () => {
  const from = Date.parse('2026-11-20T18:00:00Z'), n = 120, at = i => new Date(from + i * 15e3).toISOString(), set = [20, 40, 60, 80, 100], bpm = i => { const s = set.find(x => i >= x - 3 && i <= x + 12); return s === undefined ? 95 : i <= s ? 150 : Math.max(95, 150 - (i - s) * 8); };
  const points = Array.from({ length: n }, (_, i) => i).filter(i => i < 70 || i > 75).map(i => ({ startTime: at(i), heartRate: { beatsPerMinuteAvg: bpm(i) } })), p = readPulse(points, from, from + n * 15e3);
  assert.equal(p.bpm.length, n); assert.equal(p.bpm[72], null);
  const r = pulseReport(p, set.map(i => ({ t: from + i * 15e3, name: 'Remo' })));
  assert.equal(r.max, 150); assert.deepEqual(r.sets.map(s => s.peak), [150, 150, 150, 150, 150]); assert.ok(r.drop >= 30 && r.drop <= 40); assert.equal(r.lifts[0].n, 5);
  assert.equal(readPulse([], from, from + 6e5), null);
});
test('Set times come from the ids of the main sitting', () => {
  const row = t => { const r = []; r[F.FECHA] = T; r[F.EJ] = 'Remo'; r[F.ID] = `a${t.toString(36)}abcde`; return r; }, t0 = Date.parse(`${T}T10:00:00Z`);
  assert.deepEqual(sessionTimes([0, 3, 6, 200].map(m => row(t0 + m * 6e4)), T).map(x => (x.t - t0) / 6e4), [0, 3, 6]); assert.equal(sessionTimes([row(t0)], T), null);
});
test('Fresh needs a good night and a week of his own normal', () => {
  const days = { [T]: { sleep: 480, hrv: 75, rhr: 50 } }; assert.equal(isFresh({ ...emptyDoc(), days }, T), false);
  for (let i = 1; i < 9; i++) days[addDays(T, -i)] = { sleep: 440, hrv: 60, rhr: 54 };
  assert.equal(isFresh({ ...emptyDoc(), days }, T), true); days[T] = { sleep: 280, hrv: 45, rhr: 62 }; assert.equal(isFresh({ ...emptyDoc(), days }, T), false);
});

// ---------- The whole way, against a pretend Google ----------
function database() {
  const rows = new Map();
  return { rows, prepare: sql => ({ bind: (...a) => ({ first: async () => (rows.has(a[0]) ? { ...rows.get(a[0]) } : null), run: async () => {
    if (/^UPDATE/.test(sql)) { const r = rows.get(a[2]); if (r?.updated_at !== a[3]) return { meta: { changes: 0 } }; rows.set(a[2], { payload: a[0], updated_at: a[1] }); return { meta: { changes: 1 } }; }
    if (/^DELETE/.test(sql)) return { meta: { changes: +rows.delete(a[0]) } };
    if (/OR IGNORE/.test(sql) && rows.has(a[0])) return { meta: { changes: 0 } };
    rows.set(a[0], { payload: a[1], updated_at: a[2] }); return { meta: { changes: 1 } }; } }) }) };
}
const at = 'https://example.test', owner = { user: { username: 'CesarVapor' }, csrfToken: 'test-token' };
const ask = async (env, body, session = owner) => (await page({ env, data: { session }, request: new Request(`${at}/control/api/training/health`, body ? { method: 'POST', headers: { 'x-csrf-token': 'test-token' }, body: JSON.stringify(body) } : {}) })).json();
const comeBack = (env, q) => back({ env, request: new Request(`${at}/api/google-health?${new URLSearchParams(q)}`) });
const make = () => ({ CONTROL_DB: database(), GOOGLE_HEALTH_CLIENT_ID: 'test-client', GOOGLE_HEALTH_CLIENT_SECRET: 'invented-secret-of-more-than-32-characters' });
function pretend(t, { scope = SCOPES.join(' '), grant = 200, api = 200 } = {}) {
  const calls = [], real = globalThis.fetch, set = { grant, api }; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (url, init = {}) => {
    url = String(url); calls.push({ url, init });
    if (url.includes('/revoke')) return new Response('{}');
    if (url.includes('oauth2.googleapis.com/token')) return Response.json(set.grant === 200 ? { access_token: 'invented-access', refresh_token: 'invented-refresh', scope } : { error: 'invalid_grant' }, { status: set.grant });
    assert.equal(init.headers.authorization, 'Bearer invented-access');
    if (set.api !== 200) return Response.json({}, { status: set.api });
    if (url.includes('/sleep/')) return Response.json({ dataPoints: [night(T)] });
    if (url.includes('/steps/')) return Response.json({ rollupDataPoints: [{ civilStartTime: { date: D(T) }, steps: { countSum: '7000' } }] });
    if (url.includes('/heart-rate/')) { const { startTime } = JSON.parse(init.body).range; return Response.json({ rollupDataPoints: Array.from({ length: 40 }, (_, i) => ({ startTime: new Date(Date.parse(startTime) + i * 15e3).toISOString(), heartRate: { beatsPerMinuteAvg: 110 } })) }); }
    return Response.json({});
  };
  return { calls, set };
}
const connect = async (env, food) => { const { url } = await ask(env, { action: 'google-start', food }), q = new URL(url).searchParams; return { q, answer: await comeBack(env, { state: q.get('state'), code: 'invented-code' }) }; };

test('Connect, read, and disconnect: the permission is stored encrypted and never reaches the page', async t => {
  const env = make(), { calls } = pretend(t), before = await ask(env);
  assert.deepEqual([before.google.ready, before.google.connected, before.google.callback], [true, false, `${at}/api/google-health`]);
  const { q, answer } = await connect(env);
  assert.equal(answer.status, 200); assert.equal(q.get('access_type'), 'offline'); assert.equal(q.get('code_challenge_method'), 'S256'); assert.ok(!q.get('scope').includes('writeonly')); assert.ok(!q.get('scope').includes(FOOD_SCOPE));
  const now = Date.now(), done = await ask(env, { action: 'google-sync', workouts: [{ day: T, from: now - 20 * 6e4, to: now - 5 * 6e4 }, { day: 'x', from: 1, to: 2 }] });
  assert.equal(done.health.days[T].sleep, 450); assert.equal(done.health.days[T].steps, 7000); assert.ok(done.health.pulse[T].bpm.includes(110)); assert.ok(done.google.synced); assert.equal(done.google.error, null);
  const stored = [...env.CONTROL_DB.rows.values()].map(r => r.payload).join(''), text = JSON.stringify(done);
  for (const s of ['invented-refresh', 'invented-access', 'invented-secret']) { assert.ok(!stored.includes(s)); assert.ok(!text.includes(s)); }
  assert.ok(calls.some(c => c.url.endsWith('/token') && c.init.body.get('code_verifier')));
  const n = calls.length; await ask(env, { action: 'google-sync' }); assert.equal(calls.length, n, 'not again so soon');
  const end = await ask(env, { action: 'google-end' }); assert.equal(end.google.connected, false); assert.equal(end.health.days[T].steps, 7000); assert.ok(calls.some(c => c.url.includes('/revoke')));
});
test('A state works once, an invented one never, and saying no changes nothing', async t => {
  const env = make(); pretend(t);
  assert.equal((await comeBack(env, { state: 'invented', code: 'x' })).status, 400);
  const { q } = await connect(env); assert.equal((await comeBack(env, { state: q.get('state'), code: 'x' })).status, 400); assert.equal((await ask(env)).google.connected, true);
  const again = new URL((await ask(env, { action: 'google-start' })).url).searchParams; assert.equal((await comeBack(env, { state: again.get('state'), error: 'access_denied' })).status, 400); assert.equal((await ask(env)).google.connected, true);
});
test('A partial permission, an expired one and an API still off are told apart', async t => {
  const env = make(), g = pretend(t, { scope: SCOPES[2] }); await connect(env);
  const part = await ask(env, { action: 'google-sync' }); assert.deepEqual(part.google.missing, ['activity_and_fitness', 'health_metrics_and_measurements']); assert.equal(part.health.days[T].sleep, 450); assert.ok(!g.calls.some(c => c.url.includes('/steps/')));
  const later = () => { const r = env.CONTROL_DB.rows.get('cesar-google-health'), p = JSON.parse(r.payload); p.tried = null; r.payload = JSON.stringify(p); };
  later(); g.set.api = 403; assert.equal((await ask(env, { action: 'google-sync' })).google.error, 'google_forbidden');
  later(); g.set.grant = 400; const out = await ask(env, { action: 'google-sync' }); assert.equal(out.google.error, 'google_expired'); assert.equal(out.health.days[T].sleep, 450);
});
test('Hours fall on his own clock, workouts keep what they bring, and every new metric is read', () => {
  assert.deepEqual(readHours([['2026-11-19T22:00:00Z', 99], ['2026-11-19T23:00:00Z', 52.4], ['2026-11-20T22:00:00Z', 60], ['2026-11-20T23:00:00Z', 70]].map(([startTime, v]) => ({ startTime, heartRate: { beatsPerMinuteAvg: v } })), '2026-11-20', '2026-11-20'), { '2026-11-20': [52, ...Array(22).fill(null), 60] });
  const m = readMoves([{ exercise: { interval: { startTime: '2026-11-20T17:00:00Z', endTime: '2026-11-20T17:40:00Z', startUtcOffset: '3600s' }, exerciseType: 'WALKING', activeDuration: '2100s', metricsSummary: { caloriesKcal: 150, averageHeartRateBeatsPerMinute: '104', distanceMillimeters: 3100000 } } }]);
  const doc = applyOps(emptyDoc(), [{ op: 'google', today: T, now: 'x', kinds: ['exercise'], moves: m, hours: { '2026-11-20': Array(24).fill(61), nope: [], '2026-11-21': [1] } }]);
  assert.deepEqual(doc.moves['2026-11-20'], [{ kind: 'WALKING', name: '', at: 1080, min: 35, kcal: 150, hr: 104, km: 3.1 }]); assert.deepEqual(Object.keys(doc.hours), ['2026-11-20']);
  const roll = (id, value) => readDays(type(id), [{ civilStartTime: { date: D('2026-11-20') }, ...value }])['2026-11-20'];
  assert.deepEqual(roll('heart-rate-day', { heartRate: { beatsPerMinuteMin: 48, beatsPerMinuteAvg: 66, beatsPerMinuteMax: 151 } }), { hrmin: 48, hravg: 66, hrmax: 151 });
  assert.deepEqual(roll('active-zone-minutes', { activeZoneMinutes: { sumInCardioHeartZone: '20', sumInFatBurnHeartZone: '11' } }), { azm: 31 }); assert.deepEqual(roll('distance', { distance: { millimetersSum: '6200000' } }), { dist: 6.2 });
  assert.deepEqual(roll('sedentary-period', { sedentaryPeriod: { durationSum: '36000s' } }), { sed: 600 }); assert.equal(roll('active-zone-minutes', {}), undefined);
  assert.deepEqual(readDays(type('daily-vo2-max'), [{ dailyVo2Max: { date: D('2026-11-20'), vo2Max: 44.2 } }]), { '2026-11-20': { vo2: 44.2 } });
});
test('The whole history comes in stretches, once, and each call stays small', async t => {
  const env = make(), real = globalThis.fetch, start = addDays(T, -800); let calls = 0; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (url, init = {}) => {
    url = String(url); calls++;
    if (url.includes('/token')) return Response.json({ access_token: 'a', refresh_token: 'b', scope: SCOPES.join(' ') });
    if (url.includes('/floors/')) return Response.json({}, { status: 403 });
    if (url.includes('/distance/') && calls % 3 === 0) return Response.json({}, { status: 500 });
    if (url.includes(':rollUp')) { const r = JSON.parse(init.body).range; assert.ok((Date.parse(r.endTime) - Date.parse(r.startTime)) / 864e5 <= 14, 'Google refuses more than 14 days'); return Response.json({}); }
    if (!url.includes('/steps/')) return Response.json({});
    const { range } = JSON.parse(init.body), iso = d => `${d.date.year}-${String(d.date.month).padStart(2, '0')}-${String(d.date.day).padStart(2, '0')}`, rollupDataPoints = [];
    assert.ok((Date.parse(iso(range.end)) - Date.parse(iso(range.start))) / 864e5 <= 90);
    for (let d = iso(range.start); d < iso(range.end); d = addDays(d, 1)) if (d >= start) rollupDataPoints.push({ civilStartTime: { date: D(d) }, steps: { countSum: '6000' } });
    return Response.json({ rollupDataPoints });
  };
  await connect(env); let r = await ask(env, { action: 'google-sync' }), rounds = 0; assert.equal(r.google.past.done, false);
  while (!r.google.past.done && rounds < 60) { calls = 0; r = await ask(env, { action: 'google-past' }); rounds++; assert.ok(calls <= 45, `${calls} requests in one call`); }
  assert.equal(r.google.past.done, true); assert.equal(r.google.past.base, start); assert.equal(Object.keys(r.health.days).length, 801); assert.equal(r.health.sources.steps, T);
  calls = 0; await ask(env, { action: 'google-past' }); assert.equal(calls, 0, 'never again');
});
test('Without keys there is no link; guests never get in; the way back is routed', async () => {
  const env = { CONTROL_DB: database() }; assert.equal((await ask(env)).google.ready, false); assert.equal((await ask(env, { action: 'google-start' })).error, 'google_not_ready');
  assert.equal((await ask(make(), { action: 'google-start' }, { user: { username: 'guest' }, csrfToken: 'test-token' })).error, 'not_authorised');
  assert.ok(JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url))).include.includes('/api/google-health'));
});
