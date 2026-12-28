// Invented data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, emptyDoc } from '../control/health-model.js';
import * as C from '../control/health-coach.js';
import { saveToSheet, sheetInfo, sheetTables } from '../functions/_lib/health-sheet.js';
import { libraConnect, libraInfo, libraSync, libraWrite } from '../functions/_lib/libra.js';
import { madridToday } from '../functions/_lib/rivalry.js';
import { readDoc, writeOps } from '../functions/_lib/training-health-store.js';
import { fakeSheet } from './helpers/fake-sheet.mjs';

const T = '2026-12-28', random = (s = 7) => () => (s = s * 16807 % 2147483647) / 2147483647 - 0.5, near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b} ± ${e}`);
const weights = (n, perWeek, noise, now = 70) => { const r = random(); return Array.from({ length: n }, (_, i) => [addDays(T, i - n + 1), now - perWeek / 7 * (n - 1 - i) + r() * noise]); };
const make = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(T, -i), f(i, new Date(`${addDays(T, -i)}T12:00:00Z`).getUTCDay())]));

test('Going down, up, still or not known; and when the goal comes, with its margin', () => {
  const s = C.weightStatus(weights(28, -0.4, 0.8), { kind: 'cut', weight: 67 }, T); assert.equal(s.kind, 'down'); near(s.week, -0.4, 0.12);
  assert.ok(s.soon < s.eta && s.eta < s.late); near(daysBetween(T, s.eta), 52, 16); assert.ok(s.extra <= 0);
  assert.equal(C.weightStatus(weights(28, 0.3, 0.8), null, T).kind, 'up'); assert.equal(C.weightStatus(weights(28, 0, 0.8), null, T).kind, 'flat');
  assert.equal(C.weightStatus(weights(12, 0.1, 5), null, T).kind, 'unsure'); assert.equal(C.weightStatus(weights(3, 0, 1), null, T).kind, 'few'); assert.equal(C.weightStatus([], null, T).last, null);
  const away = C.weightStatus(weights(28, 0.4, 0.8), { weight: 67 }, T); assert.equal(away.eta, null); assert.equal(away.toward, -1); assert.ok(away.extra < 0);
  assert.equal(C.weightStatus(weights(28, 0, 0.4), { weight: 70 }, T).there, true); assert.equal(C.weightStatus(weights(28, -1.2, 0.5), { weight: 60 }, T).hurry, true);
});
test('The scale says what he eats without writing it', () => {
  const s = C.weightStatus(weights(28, -0.5, 0.4), null, T), i = C.impliedIntake(s, {}, 2500, T); near(i.eats, 1950, 150); assert.ok(i.low < i.eats && i.eats < i.high); assert.equal(i.device, false);
  assert.equal(C.impliedIntake(s, make(30, () => ({ total: 2800, hravg: 70 })), 2500, T).burn, 2800); assert.equal(C.impliedIntake({ kind: 'few' }, {}, 2500, T), null);
});
test('Days without food: finds the extra when it is there, and only then', () => {
  const build = extra => { const r = random(3), days = make(80, (i, wd) => (wd === 6 || wd === 0 || wd === 3 ? {} : { kcal: 2100 + r() * 200, prot: 120 })); let w = 72; const points = []; for (let i = 79; i >= 0; i--) { const d = addDays(T, -i), y = addDays(d, -1); if (i < 79) w += days[y]?.kcal ? -0.12 : extra; points.push([d, w + r() * 0.3]); } return C.foodGaps({ ...emptyDoc(), days }, points, T, 2500); };
  const more = build(0.3); assert.equal(more.jump.level, 'claro'); assert.ok(more.jump.diff > 0.25); assert.ok(more.kcal.gap > more.kcal.logged); assert.equal(build(-0.12).jump.level, 'nada'); assert.equal(C.foodGaps(emptyDoc(), [], T), null);
});
test('Several signs at once are told; one alone is not', () => {
  const days = make(40, i => ({ rhr: 54 + (i % 3), hrv: 60 + (i % 5), resp: 14 + (i % 2) * 0.2, temp: (i % 3) * 0.1 })), last = days[T];
  assert.equal(C.heart(days, {}, T).strain.level, 'nada'); last.rhr = 66; assert.equal(C.heart(days, {}, T).strain.level, 'nada');
  last.resp = 16; assert.equal(C.heart(days, {}, T).strain.level, 'medio'); last.hrv = 35; assert.equal(C.heart(days, {}, T).strain.level, 'alto'); assert.deepEqual(C.heart({}, {}, T).walks, { n: 0, before: 0 });
  const moves = make(100, i => [{ kind: 'WALKING', km: 3, min: 35, hr: i < 42 ? 95 : 105 }]); near(C.heart({}, moves, T).walks.change, 0.105, 0.01);
});
test('Sleep: what is missing, when to go to bed, and the weekend shift', () => {
  const s = C.sleep(make(40, (i, wd) => ({ sleep: 400, awake: 20, bed: wd === 0 || wd === 6 ? 90 : -20, wake: wd === 0 || wd === 6 ? 510 : 400 })), T);
  assert.equal(s.need, 420); assert.equal(s.short, 20); assert.equal(s.tonight, 400 - 420 - 20); assert.equal(s.jetlag, 110); assert.equal(C.sleep({}, T).n, 0);
});
test('Tomorrow uses the weekday only when it helps, and says how much it misses', () => {
  const r = random(5), days = make(200, (i, wd) => ({ steps: 7000 + (wd === 2 ? 4000 : 0) + r() * 800 })), f = C.forecast(days, 'steps', T);
  assert.equal(f.day, addDays(T, 1)); assert.equal(f.week, true); near(f.v, 10700, 700); assert.ok(f.err < 700); assert.equal(C.forecast(make(20, () => ({ steps: 1 })), 'steps', T), null);
  const flat = C.forecast(make(200, () => ({ rhr: 50 + r() * 6 })), 'rhr', T); near(flat.v, 50, 1.5);
});
test('Findings: a change that stayed, a weekday, a streak, and nothing out of noise', () => {
  const r = random(9), days = make(300, (i, wd) => ({ steps: (i < 105 ? 9000 : 6000) + (wd === 0 ? -2500 : 0) + r() * 1500 })), t = C.turningPoint(days, 'steps', T); near(daysBetween(t.day, T), 105, 14); assert.ok(t.after - t.before > 2400);
  const h = C.weekHabit(days, 'steps', T); assert.equal(h.k, 6); assert.ok(h.share < -0.15);
  const noise = make(300, () => ({ steps: 7000 + r() * 4000 })); assert.equal(C.turningPoint(noise, 'steps', T), null); assert.equal(C.weekHabit(noise, 'steps', T), null);
  assert.equal(C.streak(make(100, i => ({ steps: i < 20 ? 9000 : i % 2 ? 9000 : 3000 })), 'steps', T).best, 19, 'today is not finished');
  assert.equal(C.lightestSince([...Array.from({ length: 20 }, (_, i) => [addDays(T, i - 900), 69]), ...Array.from({ length: 20 }, (_, i) => [addDays(T, i - 300), 75]), ...weights(28, 0, 0.2)], T).way, -1);
  assert.equal(C.strengthShift(['a', 'b', 'c', 'd'].flatMap(n => [[addDays(T, -5), n, 105, 5], [addDays(T, -60), n, 100, 5]]), T).change.toFixed(2), '0.05');
});
test('The Sheet gets everything once, then only what changes, and never loses a row', async t => {
  const rows = new Map(), env = { CONTROL_DB: { prepare: () => ({ bind: (...a) => ({ first: async () => (rows.has(a[0]) ? { payload: rows.get(a[0]) } : null), run: async () => { rows.set(a[0], a[1]); } }) }) } }, sheet = fakeSheet(), real = globalThis.fetch; let posts = 0, old = false; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (url, init) => { posts++; return new Response(old ? '{"ok":true}' : sheet.post(init.body)); };
  const doc = { ...emptyDoc(), days: make(500, i => ({ steps: 5000 + i, bed: -30, sleep: 400 })), hours: { [T]: Array(24).fill(60) }, moves: { [T]: [{ kind: 'WALKING', name: '=HACK()', at: 1080, min: 30, km: 2 }] } }, put = () => rows.set('cesar-salud', JSON.stringify(doc));
  put(); assert.deepEqual(await saveToSheet(env), { left: 0 }, 'without a Sheet nothing is sent'); rows.set('training-lab', JSON.stringify({ sheet: { url: 'https://script.google.com/x', key: 'invented-key-of-tests' }, bodyWeight: [{ date: `${T}T08:00:00`, weight: 70 }] }));
  old = true; assert.equal((await saveToSheet(env)).error, 'sheet_old'); old = false;
  let r = await saveToSheet(env); assert.equal(r.left, 352); const state = rows.get('cesar-salud-sheet'); rows.set('cesar-salud-sheet', JSON.stringify({ ...JSON.parse(state), busy: Date.now() })); assert.deepEqual(await saveToSheet(env), { left: 0 }, 'never two copies at once'); assert.equal(posts, 2); rows.set('cesar-salud-sheet', state); while (r.left) r = await saveToSheet(env); assert.deepEqual([r.left, r.error], [0, null]);
  const S = sheet.tabs.Salud, col = n => S[0].indexOf(n), row = d => S.find(x => x[0] === d); assert.equal(S.length, 501); assert.deepEqual([row(T)[col('Pasos')], row(T)[col('Hora de dormirte')], row(T)[col('Sueño (min)')], row(T)[col('Peso (kg)')]], [5000, '23:30', 400, 70]);
  assert.ok(S.slice(1).every((x, i, l) => !i || l[i - 1][0] < x[0]), 'in order'); assert.equal(sheet.tabs['Salud actividades'][1][2], 'HACK()'); assert.equal(sheet.tabs['Salud pulso por horas'][1].length, 25); assert.deepEqual(sheet.tabs.Registro, [['h']]);
  posts = 0; await saveToSheet(env); assert.equal(posts, 0, 'nothing new, nothing sent'); S[0].push('Mis notas'); row(T)[S[0].length - 1] = 'mío'; doc.days[T].steps = 9999; doc.days[addDays(T, -1)].weight = 71; put(); await saveToSheet(env); assert.equal(row(addDays(T, -1))[col('Peso (kg)')], 71); delete doc.days[addDays(T, -1)].weight; posts = 0; delete doc.days[addDays(T, -3)]; put(); await saveToSheet(env);
  assert.equal(posts, 1); assert.equal(S.length, 501); assert.equal(row(T)[col('Pasos')], 9999); assert.equal(row(T).at(-1), 'mío'); assert.equal(row(addDays(T, -1))[col('Peso (kg)')], null, 'a weight deleted is deleted there too'); assert.equal((await sheetInfo(env)).error, null); assert.equal(sheetTables(emptyDoc())[0].filas.length, 0);
});
test('Libra: reads it all, writes what he puts here, and follows what he deletes on either side', async t => {
  const today = madridToday(), rows = new Map(), env = { TOKEN_ENCRYPTION_SECRET: 'invented-secret-of-more-than-32-characters', CONTROL_DB: { prepare: sql => ({ bind: (...a) => ({ first: async () => (rows.has(a[0]) ? { ...rows.get(a[0]) } : null), run: async () => { if (/^UPDATE/.test(sql)) { if (rows.get(a[2])?.updated_at !== a[3]) return { meta: { changes: 0 } }; rows.set(a[2], { payload: a[0], updated_at: a[1] }); } else rows.set(a[0], { payload: a[1], updated_at: a[2] }); return { meta: { changes: 1 } }; } }) }) } };
  const book = new Map([[`${addDays(today, -400)}T07:00:00.000Z`, 80], [`${addDays(today, -2)}T07:00:00.000Z`, 71], [`${addDays(today, -2)}T19:00:00.000Z`, 72], [`${addDays(today, -1)}T07:00:00.000Z`, 70.5]]), real = globalThis.fetch; let down = false; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (url, init) => {
    if (down) throw new Error('offline'); const u = new URL(url), id = decodeURIComponent(u.pathname.replace('/values/weight', '').slice(1)); if (init.headers.authorization !== 'Bearer invented-token') return new Response('', { status: 401 });
    if (init.method === 'PUT') { book.set(id, JSON.parse(init.body).weight); return new Response('', { status: 201 }); } if (init.method === 'DELETE') { book.delete(id); return new Response('{}'); }
    if (id === 'latest') return Response.json({ weight: 1 }); const from = u.searchParams.get('from') || ''; return Response.json({ values: u.searchParams.has('modified_since') ? [] : [...book].filter(([d]) => d >= from).map(([date, weight]) => ({ date, weight, body_fat: null })) });
  };
  const days = async () => (await readDoc(env)).doc.days, write = async ops => { const before = (await readDoc(env)).doc; await writeOps(env, ops); await libraWrite(env, ops, before); }, put = (d, weight) => write([{ op: 'days', days: { [d]: { weight } } }]);
  await assert.rejects(libraConnect(env, 'another-token'), /libra_token/); assert.equal((await libraInfo(env)).connected, false); await libraConnect(env, ' Bearer invented-token ');
  assert.ok(!JSON.stringify([...rows]).includes('invented-token'), 'kept encrypted'); let d = await days(); assert.deepEqual([d[addDays(today, -400)].weight, d[addDays(today, -2)].weight, d[addDays(today, -1)].weight], [80, 72, 70.5]);
  await put(today, 70.2); assert.equal(book.size, 5); await put(today, 70.1); assert.equal(book.size, 5, 'corrected, not repeated'); assert.equal([...book.values()].at(-1), 70.1);
  await put(today, null); assert.equal(book.size, 4); assert.equal((await days())[today], undefined); await libraSync(env, { force: true }); assert.equal((await days())[today], undefined, 'it does not come back');
  book.delete(`${addDays(today, -1)}T07:00:00.000Z`); await libraSync(env, { force: true }); d = await days(); assert.equal(d[addDays(today, -1)], undefined); assert.equal(d[addDays(today, -400)].weight, 80, 'what is old and was not read again stays');
  down = true; await put(today, 69.9); assert.deepEqual([(await libraInfo(env)).waiting, (await libraInfo(env)).error, (await days())[today].weight], [1, 'libra_unavailable', 69.9]); down = false; await libraSync(env, { force: true }); assert.equal((await libraInfo(env)).waiting, 0); assert.ok([...book.values()].includes(69.9));
});
test('The balance of the week: fewer steps, smaller deficit; and what if', () => {
  const days = make(60, i => ({ steps: i <= 7 ? 5000 : 9000, kcal: 2100, prot: 130, gymsets: i % 2 ? 16 : 0, hravg: 70 })), good = Array.from({ length: 28 }, (_, i) => ({ day: addDays(T, -i - 1) })), a = { maintenance: 2500, weight: 80, steps28: 8000, good, goal: { kind: 'cut', weight: 76 }, pace: -0.4 };
  const b = C.balance(a, days, T); assert.equal(b.now.eats, 2100); near(b.change.steps, -192, 1); assert.ok(b.now.gap < b.last.gap && b.now.gap > 0); assert.ok(b.miss > 0 && b.missSteps > 0); assert.equal(b.change.device, false); assert.equal(C.balance({ weight: null }, days, T), null);
  const s = C.simulate(a, { steps: 8000, kcal: 2100, target: 76 }, T), more = C.simulate(a, { steps: 12000, kcal: 2100, target: 76 }, T); near(s.week, -0.36, 0.03); assert.ok(more.day < s.day && s.day > T); assert.equal(C.simulate(a, { steps: 8000, kcal: 2600, target: 76 }, T).day, null);
});
