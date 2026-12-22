import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import * as O from '../control/deriva-orbital.js';
import { onRequest as salas } from '../functions/control/api/deriva/salas.js';

const run = (S, n) => { for (let i = 0; i < n; i++) { S.ev = []; O.step(S); } return S; };
const two = (map = 'tantalo', bots = [null, null], wild = 0) => O.newGame({ map, seed: 11, wild, sides: bots.map((bot, i) => ({ name: `P${i}`, bot, team: i })) });
const at = (S, b, i = 0) => { const T = O.terrain(S.bodies[b]), l = []; for (let c = 0; c < T.n; c++) if (T.pass[c] === 1 && T.land[c] === T.main) l.push(c); return T.at(l[Math.floor(l.length * i)]); };
const cap = (S, s) => S.ents.find(e => e.k === 'capitana' && e.s === s);

test('the rules never use anything browsers round differently', () => {
  const src = readFileSync(new URL('../control/deriva-orbital.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  for (const bad of src.match(/Math\.\w+/g)) assert.ok(['Math.sqrt', 'Math.floor', 'Math.min', 'Math.max', 'Math.abs', 'Math.imul', 'Math.round', 'Math.ceil'].includes(bad), bad);
  assert.ok(!/\*\*|Date\.|performance|localeCompare/.test(src));
});
test('same seed and orders, same game; and a copy taken half way follows it exactly', () => {
  const a = two('tantalo', [2, 1], 1), b = two('tantalo', [2, 1], 1); run(a, 900); run(b, 900); assert.equal(O.check(a), O.check(b)); const c = O.unpack(O.pack(a)); run(a, 900); run(c, 900); assert.equal(O.check(a), O.check(c)); assert.ok(a.ents.length > 25, 'they build');
});
test('every piece can be made by somebody and says what it is', () => {
  for (const [k, u] of Object.entries(O.UNITS)) { assert.ok(u.name && u.hp > 0 && u.cost > 0, k); if (!u.wild && k !== 'capitana') { assert.ok(O.BUILDS[u.at], k); assert.ok(u.text, k); } }
  for (const [k, b] of Object.entries(O.BUILDS)) { if (b.wild) continue; assert.ok(b.text && b.by.length && Object.values(O.UNITS).some(u => b.by.includes(u.builds)), k); if (b.need) assert.ok(O.BUILDS[b.need], k); if (b.br) assert.ok(O.madeAt(k).length, `${k} makes something`); }
});
test('worlds: seats for everybody, veins to reach, and paths that never leave anybody against a wall', () => {
  for (const [id, m] of Object.entries(O.MAPS)) for (const seed of [3, 77]) { const S = O.newGame({ map: id, seed, wild: 1, sides: Array.from({ length: m.sides }, (_, i) => ({ name: 'x', team: i })) }); for (let i = 0; i < m.sides; i++) { const c = cap(S, i), T = O.terrain(S.bodies[c.b]); assert.equal(T.pass[T.cell(c)], 1, id); assert.ok(T.spots.filter(p => O.chord(p, c) * S.bodies[c.b].R < 22).length >= 2, `${id} side ${i} has veins near`); } }
  const S = two('gemelos'), c = cap(S, 0); let far = null, fd = 0; for (let i = 0; i < 1; i += 0.05) { const p = at(S, c.b, i), d = O.chord(p, c); if (d > fd) { fd = d; far = p; } } O.order(S, 0, { k: 'mv', u: [c.i], p: { b: c.b, ...far } }); run(S, 900); assert.ok(O.chord(c, far) * S.bodies[c.b].R < 2, 'she walks round the world');
});
test('economy: building takes mineral and energy, and nobody spends what they do not have', () => {
  const S = two(), c = cap(S, 0), T = O.terrain(S.bodies[c.b]), v = T.spots.filter(p => T.pass[T.cell(p)] === 1).sort((a, b) => O.chord(a, c) - O.chord(b, c)); O.order(S, 0, { k: 'bd', u: [c.i], b: 'extractor', p: { b: c.b, ...v[0] } }); O.order(S, 0, { k: 'bd', u: [c.i], b: 'extractor', p: { b: c.b, ...v[1] }, q: 1 }); run(S, 500);
  assert.equal(S.ents.filter(e => e.k === 'extractor' && !(e.pg < 1)).length, 2); assert.ok(S.sides[0].mi > 20); for (const s of S.sides) assert.ok(s.m >= 0 && s.e >= 0);
  assert.equal(O.placeProblem(S, 0, 'extractor', c.b, v[0]) !== '', true, 'taken'); assert.match(O.placeProblem(S, 0, 'taller2', c.b, at(S, c.b, 0.5)), /Antes necesitas|veta|algo/);
});
test('orders of somebody else do nothing', () => { const S = two(), c = cap(S, 1), x = c.x; O.order(S, 0, { k: 'mv', u: [c.i], p: { b: c.b, ...at(S, c.b, 0.9) } }); O.order(S, 0, { k: 'rc', t: c.i }); run(S, 60); assert.equal(c.x, x); assert.ok(c.hp > 0); O.order(S, 0, { k: 'mv', u: 'x', p: null }); O.order(S, 0, { k: 'zz' }); O.order(S, 9, { k: 'st' }); });
test('supernova: it wipes a region, unless there is an umbrella with a missile over it', () => {
  for (const guard of [false, true]) { const S = two(), e = cap(S, 1), silo = O.add(S, 0, 'silo', cap(S, 0).b, at(S, 0, 0.1)); silo.am = 1; if (guard) { const g = O.add(S, 1, 'paraguas', e.b, O.nearestPass(O.terrain(S.bodies[e.b]), O.offset(e, 5, 0, 42), 'land')); g.am = 1; } O.order(S, 0, { k: 'nk', f: silo.i, p: { b: e.b, x: e.x, y: e.y, z: e.z } }); run(S, 300); assert.equal(S.sides[1].alive, guard); if (!guard) assert.equal(S.over.team, 0); }
});
test('a moon with three thrusters falls on the other world and takes both', () => {
  const S = two(), T = O.terrain(S.bodies[1]); O.order(S, 0, { k: 'sm', m: 1, t: 0 }); assert.equal(S.bodies[1].smash, null, 'not without thrusters'); let n = 0; for (let c = 0; c < T.n && n < 3; c += 40) if (T.pass[c] === 1) { O.add(S, 0, 'propulsor', 1, T.at(c)); n++; } const me = cap(S, 0); me.b = 1; Object.assign(me, T.at(T.land.indexOf(T.main))); O.order(S, 0, { k: 'sm', m: 1, t: 0 }); assert.ok(S.bodies[1].smash); run(S, 520); assert.ok(S.bodies[0].dead && S.bodies[1].dead); assert.ok(!S.sides[1].alive); assert.ok(S.over);
});
test('portals, shuttles and catapults carry an army to another world', () => {
  const S = two(), sp = i => at(S, 1, i), put = (k, b, p) => O.add(S, 0, k, b, p), h = cap(S, 0), near = O.nearestPass(O.terrain(S.bodies[0]), O.offset(h, 4, 0, 42), 'land'); const u = put('soldado', 0, near), v = put('soldado', 0, near); S.sides[0].e = 9000; O.order(S, 0, { k: 'am', u: [u.i], p: { b: 1, ...sp(0.5) } }); run(S, 5); assert.equal(u.b, 0, 'no way yet');
  put('portal', 0, h); put('portal', 1, sp(0.3)); O.order(S, 0, { k: 'am', u: [u.i], p: { b: 1, ...sp(0.35) } }); run(S, 200); assert.equal(u.b, 1);
  const l = put('lanzadera', 0, near); O.order(S, 0, { k: 'ld', u: [v.i], t: l.i }); run(S, 60); assert.equal(l.in.length, 1); O.order(S, 0, { k: 'mv', u: [l.i], p: { b: 1, ...sp(0.6) } }); run(S, 700); assert.equal(l.b, 1); assert.equal(l.in.length, 0); assert.equal(S.ents.filter(e => e.k === 'soldado' && e.b === 1).length, 2);
});
test('losing the Capitana is losing; a team wins together', () => { const S = O.newGame({ map: 'tantalo', seed: 5, wild: 0, sides: [{ team: 0 }, { team: 0 }, { team: 1 }] }); cap(S, 0).hp = 0; run(S, 2); assert.ok(!S.sides[0].alive && !S.over); O.order(S, 2, { k: 'out' }); run(S, 1); assert.equal(S.over.team, 0); });
test('a bot takes over a side and gives it back', () => { const S = two(); O.order(S, 0, { k: 'bot', v: 1 }); run(S, 600); assert.ok(S.ents.filter(e => e.s === 0).length > 3); O.order(S, 0, { k: 'bot', v: null }); assert.equal(S.sides[0].bot, null); });

// ---------------- Rooms ----------------
const db = () => { const q = new DatabaseSync(':memory:'); return { prepare: sql => ({ bind: (...a) => ({ run: async () => { const r = q.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; }, first: async () => q.prepare(sql).get(...a) || null, all: async () => ({ results: q.prepare(sql).all(...a) }) }) }) }; };
test('rooms: create, join, choose, start, letters only between those inside', async () => {
  const env = { CONTROL_DB: db() }, U = { a: { id: 'a', username: 'Ana' }, b: { id: 'b', username: 'Beto' }, c: { id: 'c', username: 'Caro' } }, go = async (u, body, q = '') => { const r = await salas({ env, data: { session: { user: U[u], csrfToken: 'k' } }, request: new Request(`https://x.test/salas${q}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'k' }, body: JSON.stringify(body) } : {}) }); return { s: r.status, ...(await r.json()) }; };
  const { room } = await go('a', { a: 'create' }); assert.match(room.id, /^[A-Z]{4}$/); assert.deepEqual(room.setup.sides.map(s => s.kind), ['human', 'open']);
  assert.equal((await go('b', null, `?room=${room.id}`)).s, 403); const j = await go('b', { a: 'join', room: room.id.toLowerCase() }); assert.equal(j.room.setup.sides[1].name, 'Beto'); assert.equal((await go('b', { a: 'join', room: room.id })).room.setup.sides.length, 2, 'twice is once');
  assert.equal((await go('b', { a: 'start', room: room.id })).s, 403); const st = await go('a', { a: 'setup', room: room.id, setup: { map: 'gemelos', wild: 2, sides: [{ uid: 'a', team: 0 }, { kind: 'bot', bot: 3, team: 1 }, { uid: 'zz', kind: 'human', name: 'Falso' }] } });
  assert.equal(st.room.setup.map, 'gemelos'); assert.ok(st.room.setup.sides.some(s => s.uid === 'b' && s.name === 'Beto'), 'the host cannot lose a guest by mistake'); assert.ok(!st.room.setup.sides.some(s => s.uid === 'zz'));
  await go('b', { a: 'say', room: room.id, to: 'a', body: { sdp: 1 } }); const box = await go('a', null, `?room=${room.id}&since=0`); assert.deepEqual(box.msgs[0].body, { sdp: 1 }); assert.equal((await go('c', { a: 'say', room: room.id, to: 'a', body: 1 })).s, 403);
  assert.equal((await go('c')).rooms.length, 1); await go('a', { a: 'start', room: room.id }); assert.equal((await go('c', { a: 'join', room: room.id })).s, 409); await go('a', { a: 'leave', room: room.id }); assert.equal((await go('c')).rooms.length, 0);
});
