// Muelle 9: what a shelf is worth, the labels, the robots, the saves, the abandoned stores and the server's side (saves, neighbours, tips and the order of the day).
import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs';
import * as M from '../control/almacen-model.js'; import { Game } from '../control/almacen/sim.js';
import { onRequest as partida } from '../functions/control/api/almacen/partida.js'; import { onRequest as vecinos } from '../functions/control/api/almacen/vecinos.js'; import { onRequest as dia } from '../functions/control/api/almacen/dia.js';

const th = (c, k, n) => ({ i: 0, c, k, n, f: 0, b: 0 }), ids = r => r.hits.map(h => h.id).sort(), run = (g, secs) => { const ev = []; for (let t = 0; t < secs; t += 0.2) { g.step(0.2); ev.push(...g.ev); g.ev = []; } return ev; };
test('every table has its words, its prices and no repeated ids', () => {
  for (const l of [M.ROOMS, M.TECH, M.PERKS, M.STARS, M.LAWS, M.MEDALS, M.FEATS, M.SHIPS]) { assert.equal(new Set(l.map(q => q.id)).size, l.length); for (const q of l) assert.ok(q.name && !/undefined|NaN/.test(JSON.stringify(q)), q.id); }
  for (const r of M.ROOMS) assert.equal(r.kinds.length, 8, r.id); for (const m of M.MEDALS) assert.doesNotMatch(m.text, /\b1 (Obras|Espejos|reliquias|veces|almacenes|pedidos|naves|cosas|estaciones)\b/, m.text); assert.equal(M.RELICS.length, 48); for (const k in M.LOOKS) assert.ok(M.LOOKS[k].length >= 5);
  assert.ok(M.FEATS.length >= 40, 'plenty of odd challenges'); for (const f of M.FEATS) assert.ok(M.FEAT_SETS[f.set], f.id);
});
test('a shelf is worth what it says: colour, kind and numbers, one of each', () => {
  assert.deepEqual(ids(M.judge([0, 1, 2, 3, 4].map(i => th(2, i, 7)))), ['mono', 'obra', 'sort', 'twin']); assert.deepEqual(ids(M.judge([0, 1, 2, 3, 4].map(i => th(i, 1, i + 1)))).includes('rain'), true);
  const poor = M.judge([th(0, 0, 9), th(2, 0, 1), th(1, 1, 5), th(4, 2, 2), th(0, 3, 8)]), rich = M.judge([1, 2, 3, 4, 5].map(n => th(0, 0, n))); assert.ok(rich.mult > poor.mult * 10); assert.ok(poor.mult >= 1);
  assert.ok(M.judge([1, 2, 3, 4, 5].map(n => th(0, 0, n)), '', { mono: 5 }).mult > rich.mult, 'practice pays');
});
test('by hand: pick up, put down, swap and be paid once the shelf is full', () => {
  const g = new Game(M.newSave(3)), R = g.S.rooms.muelle; run(g, 60); assert.ok(R.q.length >= 5); const n = R.q.length, q = R.q[0]; assert.ok(g.place('muelle', 0, 0, 2)); assert.equal(R.sh[0][2], q); assert.equal(R.q.length, n - 1); assert.equal(g.place('muelle', 0, 0, 2), false, 'taken');
  assert.equal(g.place('muelle', 0, 99, 0), false); assert.equal(g.place('muelle', 999, 0, 0), false); assert.ok(g.move('muelle', 0, 2, 1, 0)); assert.equal(R.sh[1][0], q); assert.ok(g.back('muelle', 1, 0)); assert.equal(R.sh[1][0], null); g.ev = [];
  while (R.sh[0].some(x => !x) && g.S.st.ship === 0) { if (!R.q.length) run(g, 5); g.place('muelle', 0, 0, R.sh[0].indexOf(null)); } assert.equal(g.S.st.ship, 1); assert.ok(g.S.cr > 0 && R.sh[0].every(x => !x));
});
test('what is carried is not touched by robots or by the shredder', () => {
  const g = new Game(M.newSave(5)), S = g.S; S.cr = 1e9; for (const k of ['arms', 'arms', 'bin', 'quick', 'quick']) assert.ok(g.buy('muelle', k)); g.tag('muelle', 0, { c: 0, k: '', n: '', e: 0 }); g.tag('muelle', 1, { c: 1, k: '', n: '', e: 0 }); g.tag('muelle', 2, { c: 2, k: '', n: '', e: 0 }); const R = S.rooms.muelle; g.hold = R.q.slice(0, 2).map(q => q.i); const had = [...g.hold];
  const ev = run(g, 240); assert.ok(S.st.ship > 0, 'robots do finish shelves'); for (const i of had) assert.ok(R.q.some(q => q.i === i)); assert.ok(!ev.some(e => (e.k === 'put' || e.k === 'bin') && had.includes(e.q.i)));
});
test('it goes on by itself: robots, time away and nothing that is not a number', () => {
  const g = new Game(M.newSave(8)), S = g.S; S.cr = 1e12; for (const k of ['arms', 'arms', 'quick', 'belt', 'val']) g.buy('muelle', k); for (let s = 0; s < 3; s++) g.tag('muelle', s, { c: s, k: '', n: '', e: 0 }); run(g, 300); const was = S.tot, rep = g.away(3600 * 5); assert.ok(rep && S.tot > was); assert.ok(Object.values(S).every(v => typeof v !== 'number' || Number.isFinite(v)));
  S.tot = 1e12; const n = g.sealsNow(); assert.ok(n > 0); S.rel[3] = 1; assert.notEqual(g.settle('manos'), false); assert.equal(S.seals, n); assert.equal(S.rel[3], 1, 'relics stay'); assert.equal(S.law, 'manos'); assert.equal(g.size(S.rooms.muelle).arms, 0); run(g, 30);
});
test('a save comes back the same, and odd ones are put right or refused', () => {
  const g = new Game(M.newSave(4)); g.S.cr = 1e6; g.open('biblioteca'); run(g, 50); const a = JSON.parse(JSON.stringify(g.S)), b = M.cleanSave(a); assert.deepEqual(M.cleanSave(JSON.parse(JSON.stringify(b))), b); assert.deepEqual([b.cr, b.name, Object.keys(b.rooms)], [a.cr, a.name, Object.keys(a.rooms)]); assert.equal(b.rooms.muelle.q.length, a.rooms.muelle.q.length);
  for (const bad of [null, [], {}, { v: 99, rooms: {}, st: {} }, 'x']) assert.equal(M.cleanSave(bad), null); const odd = M.cleanSave({ v: 1, rooms: { muelle: { q: [{ k: 99 }], sh: 'x', up: { rows: 1e9, val: NaN } }, nope: {} }, st: {}, cr: Infinity, name: '<b>hola</b>', feats: ['nope'], look: { floor: 99, top: [5] } }); assert.ok(odd); new Game(odd).step(1); assert.ok(Number.isFinite(odd.cr) && !/[<>]/.test(odd.name) && !odd.feats.length && odd.rooms.muelle.up.rows <= 6);
});
test('every abandoned store has an answer, and three stars can be had', () => {
  for (const n of [0, 1, 2, 5, 13, 40, 77, 160, 400]) { const Q = M.rescue(n), sh = Q.sh.map(l => [...l]), goal = [...sh.flat()].sort((a, b) => a.i - b.i); let moves = 0; for (let i = 0; i < goal.length; i++) { const s = Math.floor(i / Q.W), x = i % Q.W; if (sh[s][x] !== goal[i]) moves++; sh[s][x] = goal[i]; } sh.forEach((l, s) => assert.ok(M.meets(l, Q.tags[s]), `${n}: ${s}`)); assert.ok(moves <= Q.par, `${n}: ${moves} > ${Q.par}`); }
});
test('the order of the day is the same for all, and only what can be done is counted', () => {
  assert.deepEqual(M.dayCargo('2027-01-01'), M.dayCargo('2027-01-01')); assert.notDeepEqual(M.dayCargo('2027-01-01').list, M.dayCargo('2027-01-02').list); assert.equal(M.dayPlay('2027-01-01', []).score, 0);
  const five = [0, 1, 2, 3, 4].map(x => [0, 0, x]); assert.ok(M.dayPlay('2027-01-01', five).score > 0); for (const bad of [null, [[0, 0, 0], [0, 0, 0]], [[99, 0, 0]], [[0, 9, 0]], [[0, 0, 9]], [[0, 0, '0']], ['x'], Array(99).fill([0, -1])]) assert.equal(M.dayPlay('2027-01-01', bad), null);
});

const db = () => { const q = new DatabaseSync(':memory:'), st = (sql, a = []) => ({ bind: (...b) => st(sql, b), run: async () => ({ meta: { changes: Number(q.prepare(sql).run(...a).changes) } }), first: async () => q.prepare(sql).get(...a) || null, all: async () => ({ results: q.prepare(sql).all(...a) }) }); return { prepare: sql => st(sql) }; };
const user = (id, name = id) => ({ user: { id, username: name }, csrfToken: 'k' }), call = async (f, env, session, path, body, csrf = 'k') => { const r = await f({ env, data: { session }, request: new Request(`https://x.test/control/api/almacen/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify(body) }) }); return [r.status, await r.json()]; };
test('the server keeps one warehouse for each and never lets an old page write over a new one', async () => {
  const env = { CONTROL_DB: db() }, a = user('a', 'Ana'), save = M.newSave(1); assert.equal((await call(partida, env, null, 'partida'))[0], 401); let [st, r] = await call(partida, env, a, 'partida'); assert.deepEqual([st, r.save, r.version], [200, null, 0]);
  assert.equal((await call(partida, env, a, 'partida', { save, version: 0 }, 'mal'))[0], 403); assert.equal((await call(partida, env, a, 'partida', { save: { v: 1 }, version: 0 }))[0], 400); [st, r] = await call(partida, env, a, 'partida', { save, version: 0 }); assert.deepEqual([st, r.version], [200, 1]);
  assert.equal((await call(partida, env, a, 'partida', { save, version: 0 }))[0], 409); save.cr = 77; assert.equal((await call(partida, env, a, 'partida', { save, version: 1 }))[1].version, 2); [, r] = await call(partida, env, a, 'partida'); assert.deepEqual([r.save.cr, r.version], [77, 2]); assert.equal((await call(partida, env, user('b'), 'partida'))[1].save, null);
});
test('neighbours are visited and tipped, once a day and never oneself', async () => {
  const env = { CONTROL_DB: db() }, a = user('a', 'Ana'), b = user('b', 'Beto'); for (const u of [a, b]) await call(partida, env, u, 'partida', { save: { ...M.newSave(2), name: `Casa ${u.user.username}` }, version: 0 });
  let [, r] = await call(vecinos, env, a, 'vecinos'); assert.equal(r.list.length, 2); assert.equal(r.list.find(q => q.you).user, 'Ana'); [, r] = await call(vecinos, env, a, 'vecinos?de=b'); assert.equal(r.save.name, 'Casa Beto'); assert.equal((await call(vecinos, env, a, 'vecinos?de=zz'))[0], 404);
  assert.equal((await call(vecinos, env, a, 'vecinos', { tip: 'a' }))[0], 400); assert.equal((await call(vecinos, env, a, 'vecinos', { tip: 'b' }))[0], 200); assert.equal((await call(vecinos, env, a, 'vecinos', { tip: 'b' }))[0], 409); [, r] = await call(partida, env, b, 'partida'); assert.deepEqual(r.tips, ['Ana']);
  await call(partida, env, b, 'partida', { save: r.save, version: r.version, tips: 1 }); assert.deepEqual((await call(partida, env, b, 'partida'))[1].tips, []);
});
test('the order of the day: three tries, the best one counts and the score is worked out here', async () => {
  const env = { CONTROL_DB: db() }, a = user('a', 'Ana'), day = M.dayOf(Date.now()), good = [0, 1, 2, 3, 4].map(x => [0, 0, x]), send = moves => call(dia, env, a, 'dia', { day, moves, score: 999999 }); assert.equal((await call(dia, env, a, 'dia', { day: '2020-01-01', moves: good }))[0], 409); assert.equal((await send([[99, 0, 0]]))[0], 400);
  const want = M.dayPlay(day, good).score; let [, r] = await send(good); assert.deepEqual([r.score, r.best, r.tries], [want, want, 1]); [, r] = await send([]); assert.deepEqual([r.score, r.best, r.tries], [0, want, 2]); assert.equal((await send([]))[0], 200); assert.equal((await send(good))[0], 409); [, r] = await call(dia, env, a, 'dia'); assert.deepEqual([r.tries, r.best, r.top.length], [3, want, 1]);
});
test('the door knows the game', () => { const s = readFileSync('control/deriva.js', 'utf8'); for (const t of ["id: 'almacen'", './almacen/juego.js', '/control/almacen.css', 'almacen.dispose()']) assert.ok(s.includes(t), t); });

test('every scanned thing, wall and floor a room asks for is there, and none is too heavy', async () => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs'); const dir = new URL('../control/almacen/m/', import.meta.url), have = new Set(readdirSync(dir)), src = readFileSync(new URL('../control/almacen/room.js', import.meta.url), 'utf8');
  const { SCANS, LOOK } = await import('../control/almacen/room.js'); assert.deepEqual(Object.keys(SCANS), M.ROOMS.map(r => r.id)); assert.deepEqual(Object.keys(LOOK), M.ROOMS.map(r => r.id));
  for (const id in SCANS) { assert.equal(SCANS[id].length, 8, id); for (const k of SCANS[id]) if (Array.isArray(k)) for (const l of k) assert.ok(have.has(`${l[0]}.m9`), l[0]); }
  for (const [, id] of src.matchAll(/'(d_[a-z0-9]+)'/g)) assert.ok(have.has(`${id}.m9`), id); for (const [, id] of src.matchAll(/S\('([a-z0-9_]+)'/g)) for (const k of 'cnm') assert.ok(have.has(`${id}_${k}.webp`), id);
  assert.ok(have.has('small_hangar_01.webp')); for (const f of have) assert.ok(statSync(new URL(f, dir)).size < 1.8e6, f);
});

test('the window: every world has its pictures, and what is seen outside is remembered', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), have = new Set(readdirSync(new URL('../control/almacen/m/', import.meta.url))), { WORLD } = await import('../control/almacen/space.js'), { FLEET, CAST, LOST } = await import('../control/almacen/fleet.js'), life = readFileSync(new URL('../control/almacen/life.js', import.meta.url), 'utf8');
  assert.equal(new Set(WORLD.map(w => w.id)).size, 7); for (const w of [...WORLD.map(w => w.id), 'cielo', 'luna']) assert.ok(have.has(`p_${w}_c.webp`), String(w));
  for (const s of M.SHIPS) assert.ok(FLEET[s.id], s.id); assert.ok(CAST.length > M.CLIENTS.length, 'a suit for each client, and the rich one');
  assert.deepEqual(M.newSave(1).eggs, []); for (const e of M.EGGS) assert.ok(e.name && (FLEET[e.id] || LOST[e.id]) && life.length, e.id); assert.equal(new Set(M.EGGS.map(e => e.id)).size, M.EGGS.length);
  assert.deepEqual(M.cleanSave({ ...M.newSave(1), eggs: ['pato', 'pato', 'nada', 7] }).eggs, ['pato']); const old = M.newSave(1); delete old.eggs; assert.deepEqual(M.cleanSave(old).eggs, []);
});

test('the pages say the truth: the bonus shown is the one applied, and the advice can be paid', () => {
  const S = M.newSave(1), g = new Game(S), base = g.m.all; assert.equal(M.bonusOf(S).all, 1); S.rel = { 0: 2, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }; S.cat = { muelle0: 3 }; S.med = ['bal0']; S.feats = ['pelo1']; g.mods(); const b = M.bonusOf(S);
  assert.ok(Math.abs(g.m.all / base - b.rel * b.cat * b.med) < 1e-9); assert.ok(Math.abs(b.rel - 1.28 * 1.5) < 1e-9); assert.ok(Math.abs(b.cat - 1.02) < 1e-9);
  assert.equal(M.bestPlan(S).can, false); S.pl = 50; S.pat = { mono: 30, asc: 1 }; const p = M.bestPlan(S, g.m.plv); assert.ok(p.can && p.cost <= S.pl); S.tech.precio = 12; const q = M.bestPlan(S, g.m.plv); assert.deepEqual([q.id, q.tab], ['mono', 0]);
});
