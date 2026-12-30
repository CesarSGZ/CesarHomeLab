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

// ---------------- Systems, landing, options, research, engines ----------------
const land = (S, b, n, k, step = 40) => { const T = O.terrain(S.bodies[b]), l = []; for (let c = 0; c < T.n && l.length < n; c += step) if (T.pass[c] === 1) l.push(O.add(S, 0, k, b, T.at(c))); return l; };
test('a system of one\'s own: whatever is written comes out playable, and too much world is left out', () => {
  for (const bad of [null, {}, { bodies: [] }, { bodies: 'x' }, { bodies: [{ kind: 'gigante', R: 60 }] }]) assert.equal(O.cleanSystem(bad), null); const s = O.cleanSystem({ name: '<b>Mío</b>', bodies: [{ kind: 'nada', R: 1e9, orbit: 5 }, { kind: 'luna', R: 2, orbit: 0, eng: 99, start: true }, { kind: '__proto__', R: NaN, sea: 9 }, { kind: 'gigante', R: 3, orbit: 0 }] });
  assert.ok(!/[<>]/.test(s.name)); assert.equal(s.bodies[0].R, 145); assert.equal(s.bodies[0].orbit, null); assert.equal(s.bodies[1].R, 16); assert.equal(s.bodies[1].eng, 6); assert.equal(s.bodies[1].start, false, 'too small to start on'); assert.equal(s.bodies[2].kind, 'templado'); assert.ok(s.bodies[2].sea <= 0.8); assert.ok(s.sides >= 2 && s.sides <= O.MAX_SIDES); assert.deepEqual(O.cleanSystem(s), s, 'clean twice is clean');
  const big = O.cleanSystem({ bodies: Array.from({ length: 30 }, () => ({ kind: 'hielo', R: 145 })) }); assert.ok(big.bodies.reduce((n, b) => n + b.R * b.R, 0) <= O.MAX_AREA); for (const m of Object.values(O.MAPS)) assert.equal(O.cleanSystem(m).bodies.length, m.bodies.length, m.name);
});
test('orbits: no world runs into another one, and moons stay with theirs', () => {
  for (const id of Object.keys(O.MAPS)) { const S = O.newGame({ map: id, seed: 3, sides: [{ team: 0 }, { team: 1 }] }); for (const a of S.bodies) for (const b of S.bodies) if (a.i < b.i && a.orbit === b.orbit) assert.ok(Math.abs(a.dist - b.dist) > a.R + b.R || (a.orbit === null && a.dist === 0 && b.dist > a.R + b.R), `${id}: ${a.name} and ${b.name}`); for (const a of S.bodies) if (a.orbit !== null) assert.ok(a.dist > a.R + S.bodies[a.orbit].R); }
});
test('nobody lands on top of anybody, however many they are', () => {
  for (const id of Object.keys(O.MAPS)) for (const n of [2, O.MAPS[id].sides]) for (const seed of [500, 571, 713, 1281]) for (const land of [false, true]) { const sides = Array.from({ length: n }, (_, i) => ({ team: i, bot: land && !i ? null : 1 })), S = O.newGame({ map: id, seed, land, sides }); if (land) { assert.ok(sides.every((_, i) => S.land.zones.some(z => z.s === i)), `${id}: a zone each`); continue; } for (const a of S.sides) for (const b of S.sides) if (a.i < b.i && a.home && b.home && a.home.b === b.home.b) assert.ok(O.chord(a.home, b.home) * S.bodies[a.home.b].R > 24, `${id} ${n} ${seed}`); }
});
test('each one starts on the world they choose, and lands where they say', () => {
  const sys = { bodies: [{ kind: 'templado', R: 60 }, { kind: 'selva', R: 110 }, { kind: 'luna', R: 26, orbit: 0 }] }, S = O.newGame({ map: 'propio', sys, seed: 4, land: true, wild: 1, sides: [{ team: 0, at: 1 }, { team: 1, at: 0 }, { team: 2, at: 1, bot: 1 }, { team: 3, at: 2 }] });
  assert.equal(S.ents.length, 0); assert.ok(S.land.zones.filter(z => z.s === 0).length >= 2 && S.land.zones.filter(z => z.s === 0).every(z => z.b === 1)); const other = S.land.zones.findIndex(z => z.s === 1), mine = S.land.zones.findIndex(z => z.s === 0);
  O.order(S, 0, { k: 'go' }); assert.ok(!S.land.ok[0], 'first a place'); O.order(S, 0, { k: 'lz', z: other }); assert.ok(!S.land.pick[0], 'not the zone of another'); O.order(S, 0, { k: 'lz', z: mine }); O.order(S, 0, { k: 'go' }); run(S, 5); assert.ok(S.land, 'the others are still choosing'); const Z = S.land.zones[mine];
  const c = O.unpack(O.pack(S)); O.order(S, 1, { k: 'lz', z: other }); O.order(S, 1, { k: 'go' }); O.order(S, 3, { k: 'out' }); run(S, 2); assert.ok(!S.land); assert.equal(cap(S, 0).b, 1); assert.ok(O.chord(cap(S, 0), Z) * 110 < 4); assert.equal(cap(S, 1).b, 0); assert.equal(cap(S, 2).b, 1, 'the bot too'); assert.ok(!S.sides[3].alive);
  run(c, O.LAND_SECS * 10 + 5); assert.ok(!c.land && cap(c, 1) && cap(c, 3), 'time is up: they land by themselves');
  const F = O.newGame({ map: 'duelo', seed: 4, land: true, opt: { land: 'libre' }, sides: [{ team: 0 }, { team: 1 }] }), T = O.terrain(F.bodies[0]), p = T.at(T.land.indexOf(T.main)), wet = T.pass.findIndex(v => v !== 1); O.order(F, 0, { k: 'lz', p: { b: 0, ...T.at(wet) } }); assert.ok(!F.land.pick[0], 'solid ground'); O.order(F, 0, { k: 'lz', p: { b: 0, ...p } }); assert.ok(F.land.pick[0]); O.order(F, 1, { k: 'lz', p: { b: 0, ...O.offset(p, 3, 0, 42) } }); assert.ok(!F.land.pick[1], 'not on top of an enemy');
});
test('research: it costs, it has steps, and it makes people better', () => {
  const S = two(), c = cap(S, 0), lab = O.add(S, 0, 'laboratorio', c.b, O.nearestPass(O.terrain(S.bodies[0]), O.offset(c, 5, 0, 42), 'land')); O.order(S, 1, { k: 'rs', f: lab.i, t: 'tierra' }); assert.equal(lab.rq.length, 0, 'not a lab of theirs'); O.order(S, 0, { k: 'rs', f: lab.i, t: '__proto__' }); assert.equal(lab.rq.length, 0); O.order(S, 0, { k: 'rs', f: lab.i, t: 'tierra' }); assert.equal(lab.rq.length, 1); O.order(S, 0, { k: 'rs', f: lab.i, t: 'tierra' }); assert.equal(lab.rq.length, 1, 'the second step needs an advanced factory');
  for (let i = 0; i < 700; i++) { S.sides[0].m = 1500; S.sides[0].e = 9000; run(S, 1); } assert.equal(S.sides[0].tech.tierra, 1); const hit = side => { const a = O.add(S, side, 'rodador', 0, at(S, 0, side ? 0.2 : 0.6)), h = a.hp; S.trans.push({ k: 'shell', b: 0, x: a.x, y: a.y, z: a.z, s: 1 - side, r: 1, dmg: 100, hit: 'g', t: 0 }); run(S, 1); return h - a.hp; }; assert.ok(hit(0) < hit(1), 'thicker plates');
  const off = two('duelo', [null, null], 0); const N = O.newGame({ map: 'duelo', seed: 2, opt: { tech: 0 }, sides: [{ team: 0 }, { team: 1 }] }); assert.match(O.placeProblem(N, 0, 'laboratorio', 0, at(N, 0, 0.5)), /investigación/); assert.ok(off.opt.tech);
});
test('engines: a moon goes round another world with everybody on it, and comes back if it loses one', () => {
  const S = two('gemelos'), l = land(S, 2, 3, 'propulsor'), who = land(S, 2, 1, 'soldado', 7)[0]; O.order(S, 0, { k: 'sm', m: 2, t: 0, o: 1 }); assert.equal(S.bodies[2].smash, null, 'already there'); O.order(S, 0, { k: 'sm', m: 2, t: 1, o: 1 }); assert.ok(S.bodies[2].smash.o); run(S, Math.round(S.bodies[2].smash.T * 10) + 5); assert.equal(S.bodies[2].orbit, 1); assert.ok(!S.bodies[1].dead && !S.bodies[2].dead && who.hp > 0); assert.ok(Math.abs(S.bodies[2].dist - S.bodies[3].dist) > 48, 'clear of the moon that was there');
  O.order(S, 0, { k: 'sm', m: 2, t: 0 }); assert.ok(S.bodies[2].smash); l[0].hp = 0; run(S, 10); assert.equal(S.bodies[2].smash, null); assert.ok(!S.bodies[0].dead);
});
test('only a tiny moon leaves a crater: with more than one engine it breaks any world', () => {
  { const S = two('granmundo'); assert.equal(S.bodies[1].need, 3); land(S, 1, 3, 'propulsor'); O.order(S, 0, { k: 'sm', m: 1, t: 0, p: cap(S, 1) }); run(S, 505); assert.ok(S.bodies[0].dead && S.bodies[1].dead && S.over); }
  const S = two('llanura'), foe = cap(S, 1); assert.equal(S.bodies[1].need, 1); land(S, 1, 1, 'propulsor'); const far = cap(S, 0); O.order(S, 0, { k: 'sm', m: 1, t: 0, p: foe }); run(S, 505); assert.ok(S.bodies[1].dead && !S.bodies[0].dead); assert.equal(S.bodies[0].scars.length, 1); assert.ok(!S.sides[1].alive); assert.equal(S.sides[0].alive, O.chord(far, foe) * S.bodies[0].R > 0 && far.hp > 0);
  const A = two('cinturon'); assert.equal(A.bodies[1].need, 1); assert.equal(O.engines('templado', 60), 0); assert.match(O.placeProblem(A, 0, 'propulsor', 0, at(A, 0, 0.5)), /motores/);
});
test('the drill breaks the world it stands on; the crystal weapon wants its five places', () => {
  const S = two('gemelos'), d = land(S, 1, 1, 'perforador')[0]; O.order(S, 1, { k: 'dr', f: d.i }); assert.ok(!d.dr); O.order(S, 0, { k: 'dr', f: d.i }); run(S, O.BUILDS.perforador.drill * 10 - 20); assert.ok(!S.bodies[1].dead); run(S, 40); assert.ok(S.bodies[1].dead && !S.bodies[0].dead);
  const C = two('corona'), T = O.terrain(C.bodies[1]); assert.equal(T.poles.length, O.POLES); assert.match(O.placeProblem(C, 0, 'resonador', 1, O.nearestPass(T, { x: 0, y: -1, z: 0 }, 'land')), /puntos/); assert.equal(O.placeProblem(C, 0, 'resonador', 1, T.poles[0]).includes('puntos'), false); T.poles.forEach((p, i) => { O.order(C, 0, { k: 'bm', m: 1, t: 4 }); assert.equal(C.trans.length, 0, `with ${i}`); O.add(C, 0, 'resonador', 1, p); }); O.order(C, 0, { k: 'bm', m: 1, t: 4 }); assert.equal(C.trans.length, 1);
});
test('how one loses: the Capitana, any of the team, or everything', () => {
  const three = win => { const S = O.newGame({ map: 'tantalo', seed: 5, wild: 0, opt: { win, bounty: 1 }, sides: [{ team: 0 }, { team: 0 }, { team: 1 }] }); O.add(S, 0, 'generador', 0, O.nearestPass(O.terrain(S.bodies[0]), O.offset(cap(S, 0), 5, 0, 60), 'land')); cap(S, 0).by = 2; cap(S, 0).hp = 0; run(S, 3); return S; };
  let S = three('cap'); assert.ok(!S.sides[0].alive && S.sides[1].alive); assert.equal(S.sides[2].prize, 1); S = three('subita'); assert.ok(!S.sides[1].alive && S.over); S = three('todo'); assert.ok(S.sides[0].alive, 'something still stands'); S.ents.filter(e => e.s === 0).forEach(e => { e.hp = 0; }); run(S, 2); assert.ok(!S.sides[0].alive);
});
test('a huge world with a big army is thought in time', () => {
  const S = O.newGame({ map: 'granmundo', seed: 4, wild: 0, opt: { cap: 300 }, sides: [{ team: 0 }, { team: 1 }] }), T = O.terrain(S.bodies[0]), rs = { rng: 3 }; for (const s of [0, 1]) for (let i = 0; i < 250; i++) O.add(S, s, ['soldado', 'rodador', 'halcon'][i % 3], 0, O.nearestPass(T, O.offset(S.sides[s].home, O.rnd(rs) * 30 - 15, O.rnd(rs) * 30 - 15, 112), 'land')); for (const s of [0, 1]) O.order(S, s, { k: 'am', u: S.ents.filter(e => e.s === s).map(e => e.i), p: { b: 0, ...S.sides[1 - s].home } }); const t = performance.now(); run(S, 100); assert.ok((performance.now() - t) / 100 < 60, 'a tick is a tenth of a second');
});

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
test('rooms: eight friends press «enter» at once and all get in; the ninth is told why not', async () => {
  const env = { CONTROL_DB: db() }, go = async (u, body) => { const r = await salas({ env, data: { session: { user: { id: u, username: u }, csrfToken: 'k' } }, request: new Request('https://x.test/salas', body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'k' }, body: JSON.stringify(body) } : {}) }); return { s: r.status, ...(await r.json()) }; };
  const { room } = await go('a', { a: 'create', setup: { map: 'pangea' } }); await go('b', { a: 'join', room: room.id }); assert.equal((await go('z')).rooms[0].open, 6, 'the list says there is still room');
  const all = await Promise.all([...'cdefgh'].map(u => go(u, { a: 'join', room: room.id }))); assert.deepEqual(all.map(r => r.s), [200, 200, 200, 200, 200, 200]); const no = await go('z', { a: 'join', room: room.id }); assert.equal(no.s, 409); assert.match(no.error, /caben 8/);
  const { sides } = (await go('a', { a: 'start', room: room.id })).room.setup; assert.equal(new Set(sides.map(s => s.uid)).size, 8); assert.equal(new Set(sides.map(s => s.color)).size, 8); assert.equal(new Set(sides.map(s => s.team)).size, 8);
});
test('un sistema dice dónde sale cada jugador y de qué equipo es', async () => {
  const sys = O.cleanSystem({ name: 'Sitios', bodies: [{ kind: 'sabana', R: 60, name: 'Uno' }, { kind: 'hielo', R: 50, name: 'Dos' }], seats: [{ b: 0, x: 0, y: 1, z: 0, team: 0 }, { b: 0, x: 0, y: -1, z: 0, team: 0 }, { b: 1, x: 1, y: 0, z: 0, team: 3 }, { b: 9, x: 1, y: 0, z: 0 }] });
  assert.equal(sys.seats.length, 3, 'un sitio en un mundo que no existe no vale'); assert.deepEqual(O.cleanSystem(JSON.parse(JSON.stringify(sys))), sys, 'guardarlo y volver a leerlo no cambia nada'); assert.ok(sys.bodies.every(b => b.seed > 0));
  const sides = [{ kind: 'human', team: 5 }, { kind: 'bot', team: 6 }, { kind: 'open', team: 7 }]; assert.deepEqual(O.seating(sys, sides), [0, 1, 2]); O.takeSeat(sys, sides, 0, 1, false); assert.equal(sides[0].seat ?? null, null, 'no se le quita a nadie'); O.takeSeat(sys, sides, 0, 2, false); assert.deepEqual(O.seating(sys, sides), [2, 1, 0]); assert.equal(sides[0].team, 3, 'el equipo va con el sitio'); O.takeSeat(sys, sides, 0, 1, true); assert.deepEqual(O.seating(sys, sides), [1, 2, 0]);
  const S = O.newGame({ map: 'propio', sys, seed: 3, wild: 0, land: true, sides: [{ team: 0, seat: 0 }, { team: 0, seat: 1 }, { team: 3, seat: 2, bot: 1 }] }); assert.ok(!S.land, 'nadie tiene que elegir'); const caps = S.ents.filter(e => e.k === 'capitana'); assert.deepEqual(caps.map(c => c.b), [0, 0, 1]);
  caps.forEach((c, i) => assert.ok(O.chord(c, sys.seats[i]) * S.bodies[c.b].R < 12, `el ${i + 1} sale en su sitio`));
  const M = O.newGame({ map: 'propio', sys: { ...sys, seats: sys.seats.slice(0, 1) }, seed: 3, wild: 0, land: true, sides: [{ team: 0, seat: 0 }, { team: 1 }] }); assert.ok(M.land.ok[0] && !M.land.ok[1], 'solo elige quien no tiene sitio'); assert.ok(M.land.zones.every(z => z.s === 1));
});
test('se puede destruir lo propio, y nada más que lo propio', () => {
  const S = O.newGame({ map: 'llanura', seed: 7, wild: 0, sides: [{ team: 0, bot: null }, { team: 1, bot: null }] }), of = s => S.ents.find(e => e.s === s && e.k === 'capitana'), c = of(0), R = S.bodies[c.b].R;
  const a = O.add(S, 0, 'ancla', c.b, O.offset(c, 20, 0, R)), g = O.add(S, 0, 'generador', c.b, O.offset(c, 0, 20, R)), f = O.add(S, 1, 'soldado', c.b, O.offset(c, -30, 0, R)); O.order(S, 0, { k: 'sd', u: [a.i, g.i, f.i, of(1).i] }); O.step(S);
  assert.ok(!O.byId(S, a.i) && !O.byId(S, g.i)); assert.ok(O.byId(S, f.i) && of(1), 'lo del rival no se toca'); assert.ok(!S.over); O.order(S, 0, { k: 'sd', u: [c.i] }); for (let i = 0; i < 30; i++) O.step(S); assert.ok(!S.sides[0].alive, 'sin Comandante se pierde');
});
test('también en los sistemas hechos se elige dónde sale cada uno: solo, y en una sala', async () => {
  const seats = [{ b: 0, x: 0, y: 1, z: 0, team: 0 }, { b: 0, x: 0, y: -1, z: 0, team: 1 }], st = { map: 'llanura', seats }, sys = O.systemOf(st); assert.equal(sys.sides, O.MAPS.llanura.sides); assert.equal(sys.seats.length, 2); assert.ok(sys.bodies.every(b => b.seed)); assert.ok(!O.systemOf({ map: 'llanura' }).seats);
  const at = seed => { const S = O.newGame({ ...st, seed, wild: 0, land: true, sides: [{ team: 0, seat: 0 }, { team: 1, seat: 1, bot: 3 }] }); assert.ok(!S.land); return S; }, A = at(1), B = at(99); assert.equal(A.bodies[0].seed, B.bodies[0].seed, 'el terreno no cambia de una partida a otra'); for (const s of [0, 1]) assert.ok(O.chord(A.sides[s].home, seats[s]) * A.bodies[0].R < 12);
  const env = { CONTROL_DB: db() }, go = async (u, body) => (await salas({ env, data: { session: { user: { id: u, username: u }, csrfToken: 'k' } }, request: new Request('https://x.test/salas', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'k' }, body: JSON.stringify(body) }) })).json();
  const { room } = await go('ana', { a: 'create', setup: { ...st, seats: [...seats, { b: 0, x: 1, y: 0, z: 0, team: 0 }], sides: [{ kind: 'open', team: 0, seat: 0 }, { kind: 'bot', bot: 3, team: 1, seat: 1 }, { kind: 'open', team: 0, seat: 2 }] } }); assert.deepEqual(room.setup.sides.map(s => s.kind), ['human', 'bot', 'open']); assert.equal(room.setup.seats.length, 3);
  const r = (await go('beto', { a: 'join', room: room.id })).room.setup, b = r.sides.find(s => s.uid === 'beto'); assert.equal(b.seat, 2); assert.equal(b.team, 0); const x = (await go('ana', { a: 'setup', room: room.id, setup: { ...r, map: 'pangea', seats: undefined } })).room.setup; assert.ok(!x.seats && x.sides.every(s => s.seat === null));
});
test('con varios mundos alrededor de la estrella, ninguno hace de centro', () => {
  for (const id of Object.keys(O.MAPS)) { const S = O.newGame({ map: id, seed: 3, sides: [{ team: 0 }, { team: 1 }] }), l = S.bodies.filter(b => b.orbit === null); if (l.length < 2) { assert.equal(S.star, 0); assert.equal(l[0].dist, 0); continue; } assert.ok(S.star >= 44); for (const b of l) assert.ok(b.dist > S.star + b.R, `${id} ${b.name}`); }
});
test('al subir y bajar de un transporte queda dicho quién, para poder verlo', () => {
  const S = two('gemelas'), c = cap(S, 0), R = S.bodies[c.b].R, l = O.add(S, 0, 'lanzadera', c.b, O.offset(c, 6, 0, R)), u = O.add(S, 0, 'soldado', c.b, O.offset(c, 8, 0, R)), ev = []; O.order(S, 0, { k: 'ld', u: [u.i], t: l.i }); for (let i = 0; i < 80; i++) { O.step(S); ev.push(...(S.ev || [])); S.ev = []; }
  const a = ev.find(e => e.k === 'aboard'); assert.equal(a.i, u.i); assert.equal(a.to, l.i); assert.equal(l.in.length, 1); O.order(S, 0, { k: 'mv', u: [l.i], p: { b: c.b, ...O.offset(c, 12, 4, R) } }); for (let i = 0; i < 120; i++) { O.step(S); ev.push(...(S.ev || [])); S.ev = []; } const d = ev.find(e => e.k === 'ashore'); assert.equal(d.from, l.i); assert.equal(O.byId(S, d.i).k, 'soldado');
});
test('una cola larga se hace entera, y si se llena se avisa', () => {
  const S = O.newGame({ map: 'llanura', seed: 7, wild: 0, sides: [{ team: 0, bot: null }, { team: 1, bot: null }] }), c = S.ents.find(e => e.s === 0 && e.k === 'capitana'), R = S.bodies[c.b].R; S.ev = [];
  for (let i = 0; i < 90; i++) O.order(S, 0, { k: 'bd', u: [c.i], b: 'muro', q: 1, p: { b: c.b, ...O.offset(c, (i % 15 - 7) * 2.4, Math.floor(i / 15) * 2.4 + 6, R) } }); assert.equal(c.q.length, 90); assert.ok(!S.ev.some(e => e.k === 'full'));
  for (let t = 0; t < 4500 && c.q.length; t++) { S.sides[0].m = 1500; S.sides[0].e = 9000; O.step(S); } assert.equal(S.ents.filter(e => e.k === 'muro' && !(e.pg < 1)).length, 90);
  S.ev = []; for (let i = 0; i < O.QUEUE + 1; i++) O.order(S, 0, { k: 'mv', u: [c.i], q: 1, p: { b: c.b, x: c.x, y: c.y, z: c.z } }); assert.equal(c.q.length, O.QUEUE); assert.ok(S.ev.some(e => e.k === 'full' && e.s === 0));
});
test('rooms: the server marks the side, whatever the page says, and places are not taken from anybody', async () => {
  const env = { CONTROL_DB: db() }, go = async (u, body) => { const r = await salas({ env, data: { session: { user: { id: u, username: u }, csrfToken: 'k' } }, request: new Request('https://x.test/salas', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'k' }, body: JSON.stringify(body) }) }); return r.json(); };
  const sys = { name: 'Sitios', bodies: [{ kind: 'sabana', R: 80, name: 'Uno' }], seats: [0, 1, 2].map(i => ({ b: 0, x: i === 0 ? 1 : 0, y: i === 1 ? 1 : 0, z: i === 2 ? 1 : 0, team: i })) }, { room } = await go('ana', { a: 'create', setup: { map: 'propio', sys } }); await go('beto', { a: 'join', room: room.id });
  let r = (await go('ana', { a: 'setup', room: room.id, setup: { ...room.setup, sides: [{ uid: 'ana', team: 0, g: 1 }, { uid: 'beto', team: 1, g: 1 }, { kind: 'open', team: 2 }] } })).room.setup; assert.ok(r.sides.every(s => !('g' in s))); assert.equal(r.sys.seats.length, 3);
  r = (await go('beto', { a: 'me', room: room.id, side: { team: 1, color: 1, seat: 0 } })).room.setup; assert.deepEqual(O.seating(O.systemOf(r), r.sides), [0, 1, 2]); r = (await go('beto', { a: 'me', room: room.id, side: { team: 1, color: 1, seat: 2 } })).room.setup; assert.deepEqual(O.seating(O.systemOf(r), r.sides), [0, 2, 1]); assert.equal(r.sides[1].team, 2);
});
test('los nombres que eligió César', () => {
  const N = { capitana: 'Comandante', chispa: 'Araña explosiva', batidor: 'Explorador', zapa: 'Constructor blindado', erizo: 'Antiaéreo', topadora: 'Constructor blindado avanzado', gavilan: 'Caza avanzado' }; for (const k in N) assert.equal(O.UNITS[k].name, N[k]);
});
test('rooms: a system of one\'s own travels, and each one chooses their world and their Capitana', async () => {
  const env = { CONTROL_DB: db() }, go = async (u, body, q = '') => { const r = await salas({ env, data: { session: { user: { id: u, username: u }, csrfToken: 'k' } }, request: new Request(`https://x.test/salas${q}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'k' }, body: JSON.stringify(body) } : {}) }); return { s: r.status, ...(await r.json()) }; };
  const sys = { name: 'Casa', bodies: [{ kind: 'selva', R: 90, name: 'Uno' }, { kind: 'hielo', R: 60, name: 'Dos' }, { kind: 'luna', R: 26, orbit: 0 }] }, { room } = await go('a', { a: 'create', setup: { map: 'propio', sys, opt: { eco: 2, win: 'nada' } } }); assert.equal(room.setup.sys.bodies.length, 3); assert.equal(room.setup.opt.eco, 2); assert.equal(room.setup.opt.win, 'cap'); assert.equal((await go('b')).rooms[0].name, 'Casa');
  await go('b', { a: 'join', room: room.id }); const r = await go('b', { a: 'me', room: room.id, side: { at: 1, cls: 3, team: 4, color: 6, name: 'Otro', uid: 'a' } }), me = r.room.setup.sides.find(s => s.uid === 'b'); assert.deepEqual([me.at, me.cls, me.team, me.color, me.name], [1, 3, 4, 6, 'b']); assert.equal((await go('b', { a: 'me', room: room.id, side: { at: 2, cls: 99 } })).room.setup.sides.find(s => s.uid === 'b').at, null, 'nobody starts on that moon'); assert.equal((await go('c', { a: 'me', room: room.id, side: { at: 1 } })).s, 403);
  const S = O.newGame({ ...room.setup, land: true, sides: [{ team: 0 }, { team: 1, at: 1 }] }); assert.equal(S.map, 'Casa'); assert.ok(S.land.zones.some(z => z.s === 1 && z.b === 1));
});

test('a igual mineral, lo avanzado pesa más que lo básico', () => {
  const worth = k => { const U = O.UNITS[k], w = U.w[0]; return U.hp / U.cost * (w.dmg / w.cd) / U.cost; };
  assert.ok(worth('coloso') > worth('rodador') * 1.1); assert.ok(worth('bastion') > worth('soldado')); assert.ok(worth('gavilan') > worth('halcon'));
});

test('construir gasta energía según quién construye, y sin mineral la energía se sigue yendo', () => {
  assert.ok(O.drain('colibri') > O.drain('obrero') && O.drain('obrero') > O.drain('taller') && O.drain('taller') > O.drain('taller2'));
  for (const k of Object.keys(O.DEFS)) if (!O.DEFS[k].wild) assert.ok(O.energyOf(k) > 0, k);
  const S = O.newGame({ map: 'duelo', seed: 5, wild: 0, sides: [{ name: 'a', team: 0 }, { name: 'b', team: 1 }] }), s = S.sides[0], c = S.ents.find(e => e.k === 'capitana' && e.s === 0);
  const f = O.add(S, 0, 'taller', c.b, O.offset(c, 5, 0, S.bodies[c.b].R)); f.pq = ['soldado', 'soldado']; s.m = 0; O.step(S); s.m = 0; O.step(S);
  assert.ok(s.eff < 1); assert.ok(Math.abs(s.eo - O.BUILDS.taller.br * O.drain('taller')) < 1e-6);
});

test('el ejército de un bot no se queda parado por algo que ve en otro mundo', () => {
  const S = O.newGame({ map: 'granmundo', seed: 100, wild: 0, sides: [2, 2].map((bot, i) => ({ name: `B${i}`, bot, team: i })) }); O.step(S);
  const cap = i => S.ents.find(e => e.k === 'capitana' && e.s === i), a = cap(0), R = S.bodies[a.b].R; assert.equal(a.b, cap(1).b, 'los dos en el mismo mundo');
  for (let i = 0; i < 130; i++) O.add(S, 0, 'soldado', a.b, O.offset(a, (i % 12) - 6, Math.floor(i / 12) - 6, R));
  const T = O.terrain(S.bodies[1]), p = T.at(T.land.indexOf(T.main)); O.add(S, 1, 'fusion', 1, p); O.add(S, 0, 'sonda', 1, O.offset(p, 1, 0, S.bodies[1].R)); O.step(S);
  O.think(S, S.sides[0]); const going = S.ents.filter(e => e.s === 0 && e.k === 'soldado').flatMap(e => e.q.filter(o => o.o === 'am'));
  assert.ok(going.length > 100, `salen (${going.length})`); assert.ok(going.every(o => o.b === a.b), 'y por su mundo');
});

test('los aviones se quedan quietos en su puesto y solo la patrulla los mueve', () => {
  const S = O.newGame({ map: 'llanura', seed: 11, wild: 0, sides: [{ team: 0 }, { team: 1 }] }), c = S.ents.find(e => e.k === 'capitana' && e.s === 0), R = S.bodies[c.b].R, run = n => { for (let i = 0; i < n; i++) { S.ev = []; O.step(S); } };
  const l = Array.from({ length: 6 }, (_, i) => O.add(S, 0, 'halcon', c.b, O.offset(c, i, 0, R))), u = l.map(e => e.i), at = () => l.map(e => ({ x: e.x, y: e.y, z: e.z })), moved = p => l.map((e, i) => O.chord(e, p[i]) * R);
  O.order(S, 0, { k: 'mv', u, p: { b: c.b, ...O.offset(c, 18, 4, R) } }); run(200); let p = at(); run(40); assert.ok(moved(p).every(d => d < 0.01), 'quietos'); assert.ok(l.every(e => O.chord(e, O.offset(c, 18, 4, R)) * R < 5), 'donde se les mandó');
  O.order(S, 0, { k: 'pa', u, p: { b: c.b, ...O.offset(c, 0, 4, R) } }); run(100); p = at(); run(20); assert.ok(moved(p).every(d => d > 1), 'patrullando');
});

test('una obra que no cabe se pone en el sitio libre más cercano, contando las que ya están en la cola', () => {
  const S = O.newGame({ map: 'llanura', seed: 11, wild: 0, sides: [{ team: 0 }, { team: 1 }] }), c = S.ents.find(e => e.k === 'capitana' && e.s === 0), R = S.bodies[c.b].R, p = O.offset(c, 5, 0, R), need = O.BUILDS.taller.r * 2 + 0.3;
  for (let i = 0; i < 6; i++) O.order(S, 0, { k: 'bd', u: [c.i], b: 'taller', p: { b: c.b, ...p }, q: 1 });
  const q = c.q.filter(o => o.o === 'bd'); assert.equal(q.length, 6); assert.ok(O.chord(q[0], p) * R < 0.01, 'la primera, donde se pidió'); for (const a of q) { assert.ok(O.chord(a, p) * R < 9.1); for (const b of q) if (a !== b) assert.ok(O.chord(a, b) * R >= need - 1e-6); }
  O.order(S, 0, { k: 'bd', u: [c.i], b: 'taller', p: { b: c.b, ...p } }); assert.ok(O.chord(c.q[0], p) * R < 0.01, 'sin Shift se empieza de nuevo y el sitio está libre');
});

test('los sistemas nuevos: tierra firme sin mar, cada equipo en su mundo gemelo e islotes con vetas', () => {
  const two = [{ team: 0 }, { team: 1 }], firme = O.newGame({ map: 'llanura', seed: 3, wild: 0, sides: two }); assert.ok(!O.terrain(firme.bodies[0]).pass.includes(2)); assert.equal(O.MAPS.llanura.bodies[0].R, 145);
  for (const seed of [1, 2, 3]) { const S = O.newGame({ map: 'gemelas', seed, wild: 0, sides: [{ team: 0 }, { team: 1 }, { team: 0 }, { team: 1 }] }), b = i => S.ents.find(e => e.k === 'capitana' && e.s === i).b; assert.equal(b(0), b(2)); assert.equal(b(1), b(3)); assert.notEqual(b(0), b(1)); }
  const sea = O.newGame({ map: 'islotes', seed: 5, wild: 0, sides: Array.from({ length: 8 }, (_, i) => ({ team: i })) }), T = O.terrain(sea.bodies[0]); assert.ok(T.seaPart > 0.85);
  for (const c of sea.ents.filter(e => e.k === 'capitana')) assert.ok(T.pass[T.cell(c)] === 1 && T.spots.filter(q => T.land[T.cell(q)] === T.land[T.cell(c)]).length >= 3);
  assert.ok(O.MAPS.tantalo.old, 'los de antes siguen valiendo para las salas y partidas guardadas');
});

test('en un gigante gaseoso solo rinden del todo cinco cosechadoras', () => {
  const S = O.newGame({ map: 'corona', seed: 4, wild: 0, sides: [{ team: 0 }, { team: 1 }] }), g = S.bodies.findIndex(b => b.kind === 'gigante'), gain = () => { S.ev = []; O.step(S); return S.sides[0].ei; }, none = gain(), put = n => { for (let i = 0; i < n; i++) O.add(S, 0, 'cosechadora', g, O.offset({ x: 0, y: 1, z: 0 }, i * 4, 0, S.bodies[g].R)); return gain() - none; };
  const five = put(5), ten = put(5); assert.ok(five > 0); assert.ok(Math.abs(ten - five) < five * 0.01);
});

test('el motor no pisa el aviso de volver a la portada de juegos', () => {
  const src = readFileSync(new URL('../control/deriva/engine.js', import.meta.url), 'utf8'); assert.equal((src.match(/this\.home\s*=(?!=)/g) || []).length, 1);
});

test('varios constructores a la vez hacen un solo edificio, aunque el primero acabe antes de que lleguen los demás', () => {
  const S = O.newGame({ map: 'llanura', seed: 11, wild: 0, sides: [{ team: 0 }, { team: 1 }] }), c = S.ents.find(e => e.k === 'capitana' && e.s === 0), R = S.bodies[c.b].R, u = Array.from({ length: 6 }, (_, i) => O.add(S, 0, 'colibri', c.b, O.offset(c, i * 3, -6, R)).i);
  O.order(S, 0, { k: 'bd', u, b: 'generador', p: { b: c.b, ...O.offset(c, 9, 0, R) } });
  for (let i = 0; i < 300; i++) { S.ev = []; O.step(S); for (const e of S.ents) if (e.k === 'generador' && e.pg < 1) { delete e.pg; e.hp = O.BUILDS.generador.hp; } } assert.equal(S.ents.filter(e => e.k === 'generador' && e.s === 0).length, 1);
  const p = O.offset(c, -9, 0, R); O.order(S, 0, { k: 'bd', u, b: 'taller', p: { b: c.b, ...p } }); O.add(S, 1, 'pulso', c.b, p); S.sides[0].m = 1500; for (let i = 0; i < 300; i++) { S.ev = []; O.step(S); } assert.ok(S.ents.filter(e => e.k === 'taller' && e.s === 0).length <= 1, 'si el sitio se ocupa, todos se corren al mismo');
});

test('las chispas con un objetivo pasan entre los edificios y revientan sobre él', () => {
  const S = O.newGame({ map: 'llanura', seed: 11, wild: 0, sides: [{ team: 0 }, { team: 1 }] }), c = S.ents.find(e => e.k === 'capitana' && e.s === 1), R = S.bodies[c.b].R; for (let i = -3; i < 4; i++) O.add(S, 1, 'generador', c.b, O.offset(c, i * 3.4, 9, R)); const hp = c.hp;
  const u = Array.from({ length: 60 }, (_, i) => O.add(S, 0, 'chispa', c.b, O.offset(c, (i % 10) - 5, 18 + Math.floor(i / 10), R)).i); O.order(S, 0, { k: 'at', u, t: c.i }); for (let i = 0; i < 120 && c.hp > 0; i++) { S.ev = []; O.step(S); } assert.ok(c.hp < hp * 0.4, `le queda ${c.hp}`);
});

test('el bot fabrica y construye contra lo que ha visto', () => {
  const made = (k, n) => { const S = O.newGame({ map: 'llanura', seed: 21, wild: 0, sides: [{ team: 0, bot: 3 }, { team: 1 }] }), c = S.ents.find(e => e.k === 'capitana' && e.s === 0), R = S.bodies[c.b].R, out = {}; O.add(S, 0, 'taller', c.b, O.offset(c, 6, 0, R)); O.add(S, 0, 'blindados', c.b, O.offset(c, -6, 0, R)); O.add(S, 0, 'aerodromo', c.b, O.offset(c, 0, 7, R));
    for (let i = 0; i < 12; i++) O.add(S, 0, 'obrero', c.b, O.offset(c, i - 6, -4, R)); const foe = Array.from({ length: n }, (_, i) => O.add(S, 1, k, c.b, O.offset(c, (i % 6) - 3, 14 + Math.floor(i / 6), R)));
    for (let t = 0; t < 900; t++) { S.sides[0].m = 1500; S.sides[0].e = 9000; for (const e of foe) { e.hp = 1e6; e.cd = e.cd.map(() => 9); e.q = []; e.tg = 0; } c.hp = 13000; S.ev = []; O.step(S); for (const e of S.ev) if (e.k === 'made' && e.s === 0) out[e.t] = (out[e.t] || 0) + 1; } out.espino = S.ents.filter(e => e.s === 0 && e.k === 'espino').length; out.pulso = S.ents.filter(e => e.s === 0 && e.k === 'pulso').length; return out; };
  const air = made('moscardon', 24), land = made('rodador', 24), anti = o => (o.halcon || 0) + (o.erizo || 0) + (o.enjambre || 0) + (o.gavilan || 0); assert.ok(anti(air) > anti(land) * 1.5, JSON.stringify([air, land])); assert.ok(air.espino > land.espino, 'más antiaéreos fijos');
});

test('los niveles van de menos a más y la tabla de quién gana a quién solo nombra unidades que existen', () => {
  assert.deepEqual([...O.LEVEL_ORDER].sort(), O.LEVELS.map((_, i) => i)); const L = O.LEVEL_ORDER.map(i => O.LEVELS[i]); assert.equal(L[0].name, 'Principiante');
  for (let i = 1; i < L.length; i++) { assert.ok(L[i].think < L[i - 1].think); assert.ok((L[i].slack || 0) <= (L[i - 1].slack || 0)); assert.ok(L[i].wit >= L[i - 1].wit); }
  for (const [k, l] of Object.entries(O.COUNTER)) { assert.ok(O.UNITS[k]); for (const [t, v] of Object.entries(l)) { assert.ok(O.UNITS[t], t); assert.ok(Math.abs(v) <= 9); } }
});

test('cada unidad y edificio tiene su icono', async () => { const { ROLES, roleOf } = await import('../control/deriva/orbital-roles.js'); for (const k of Object.keys(O.DEFS)) assert.ok(ROLES[roleOf(k)]?.d, k); assert.equal(roleOf('colibri'), 'obra'); assert.equal(roleOf('albatros'), 'bomba'); });

test('misil nuclear: se encargan, se paran, y en el centro no queda ni el Comandante', () => {
  const S = two('llanura'), silo = land(S, 0, 1, 'silo')[0], rich = () => { for (const s of S.sides) { s.m = s.cap ?? 9e5; s.e = 9e5; } }; assert.ok(silo, 'hay silo'); silo.am = 0;
  O.order(S, 0, { k: 'aq', u: [silo.i], n: 2 }); assert.equal(silo.aq, 3, 'nace con uno encargado'); assert.ok(O.wants(S, silo)); O.order(S, 0, { k: 'aq', u: [silo.i], n: -5 }); assert.equal(silo.aq, 0); assert.ok(!O.wants(S, silo), 'sin encargo no gasta'); O.order(S, 0, { k: 'aq', u: [silo.i], n: 'inf' }); assert.ok(O.wants(S, silo));
  O.order(S, 0, { k: 'pz', u: [silo.i], v: 1 }); assert.equal(silo.hl, 1); const was = silo.ap || 0; rich(); run(S, 50); assert.equal(silo.ap || 0, was, 'parado no avanza'); O.order(S, 0, { k: 'pz', u: [silo.i], v: 0 }); assert.ok(!silo.hl);
  const c = cap(S, 1); silo.am = 1; O.order(S, 0, { k: 'nk', f: silo.i, b: c.b, p: { x: c.x, y: c.y, z: c.z } }); assert.equal(silo.am, 0); const n = S.trans.find(t => t.k === 'nova'); assert.ok(n.T >= 9 && n.T <= 45); run(S, Math.ceil(n.T * 10) + 3); assert.ok(!S.ents.some(e => e.i === c.i && e.hp > 0), 'el Comandante muere al instante');
});
test('viajar tarda según lo lejos que esté, y nadie va gratis', () => {
  const S = two('gemelos'), l = []; for (let a = 0; a < S.bodies.length; a++) for (let b = 0; b < S.bodies.length; b++) if (a !== b) { const p = O.bodyAt(S, a), q = O.bodyAt(S, b); l.push({ d: Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - S.bodies[a].R - S.bodies[b].R, t: O.trip(S, a, b), n: O.novaTime(S, { b: a }, b), s: O.smashTime(S, a, b) }); }
  l.sort((a, b) => a.d - b.d); assert.ok(l.at(-1).t > l[0].t * 1.2, 'lejos cuesta más'); assert.ok(l.at(-1).n > l[0].n); assert.ok(l.every(q => q.t >= 9 && q.t <= 60 && q.s >= 40 && q.s <= 90));
});
test('mover es mover: quien está peleando se va cuando se le dice', () => {
  const S = two('llanura'), a = land(S, 0, 8, 'soldado', 1); land(S, 0, 3, 'taller', 1).forEach(e => { e.s = 1; }); run(S, 30); assert.ok(a.some(e => e.tg || e.o || e.hp > 0)); const far = at(S, 0, 0.7), d0 = a.map(e => O.chord(e, far)); O.order(S, 0, { k: 'mv', u: a.map(e => e.i), b: 0, p: far }); run(S, 120); a.forEach((e, i) => assert.ok(e.hp > 0 && O.chord(e, far) < d0[i] - 0.05, `el ${i + 1} se va`));
});
test('un sistema con cuatro sitios vale para dos, y sus sitios no se pierden', () => {
  const sys = O.cleanSystem({ name: 'Cuatro', bodies: [{ kind: 'sabana', R: 80, name: 'Uno' }], seats: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z], i) => ({ b: 0, x, y, z, team: i })) }), S = O.newGame({ map: 'propio', sys, seed: 5, wild: 0, land: true, sides: [{ team: 0, seat: 0 }, { team: 1, seat: 2, bot: 4 }] });
  assert.equal(sys.seats.length, 4); assert.ok(!S.land, 'empiezan ya'); assert.equal(S.ents.filter(e => e.k === 'capitana').length, 2); assert.ok(O.chord(cap(S, 1), sys.seats[2]) * 80 < 12);
});

test('la onda de un misil nuclear llega más tarde cuanto más lejos y hace menos daño', () => {
  const S = O.newGame({ map: 'llanura', seed: 7, wild: 0, sides: [{ name: 'a', team: 0 }, { name: 'b', team: 1 }] }), c = S.ents.find(e => e.k === 'capitana' && e.s === 1), R = S.bodies[c.b].R, at = O.offset(c, 60, 0, R), put = d => O.add(S, 1, 'laser', c.b, O.offset(at, d, 0, R)), l = [4, 13, 20, 30].map(put), hit = {};
  S.trans.push({ k: 'nova', i: 999999, s: 0, b: c.b, from: c.b, fx: c.x, fy: c.y, fz: c.z, x: at.x, y: at.y, z: at.z, t: 0.3, T: 14 }); for (let i = 0; i < 60; i++) { O.step(S); l.forEach((e, k) => { if (e.hp < O.BUILDS.laser.hp && hit[k] === undefined) hit[k] = S.t; }); }
  assert.ok(l[0].hp <= 0, 'nothing is left in the middle'); assert.ok(hit[1] > hit[0] && hit[2] > hit[1], JSON.stringify(hit)); assert.equal(hit[3], undefined, 'out of reach'); assert.ok(l[2].hp > Math.max(0, l[1].hp)); assert.equal(S.bodies[c.b].nukes.length, 1); assert.deepEqual(JSON.parse(JSON.stringify(S)), S);
});

test('todos los niveles juegan con lo mismo que una persona: solo cambia la cabeza', () => {
  for (const l of O.LEVELS) for (const k of ['eco', 'hands', 'room']) assert.equal(l[k], undefined, `${l.name} ${k}`);
  const S = O.newGame({ map: 'pangea', seed: 3, wild: 0, sides: [null, ...O.LEVEL_ORDER].map((bot, i) => ({ name: 'x', bot, team: i })) }); run(S, 5); for (const q of S.sides.slice(1, 7)) assert.deepEqual([q.km, q.ke, q.mMax, q.eMax], [S.sides[0].km, S.sides[0].ke, S.sides[0].mMax, S.sides[0].eMax]);
});
test('el nivel Dios va el último, lo ve todo y lo antiguo ya no se construye', () => {
  const g = O.LEVELS[O.LEVEL_ORDER.at(-1)]; assert.equal(g.short, 'Dios'); assert.ok(g.sees && g.mind && g.tricks); for (const k of ['obrero', 'mecanico', 'capitana']) assert.ok(!O.canBuild(k).includes('misil')); assert.ok(O.BUILDS.misil, 'old wars still load');
});

const gods = (map, n, seed = 3) => O.newGame({ map, seed, wild: 0, sides: [{ name: 'dios', bot: 5, team: 0 }, ...Array.from({ length: n }, (_, i) => ({ name: `b${i}`, bot: null, team: 1 }))] });
test('Dios, con una luna a mano, se muda a ella, la lanza y no deja a nadie en el mundo de abajo', () => {
  assert.ok(!O.LEVELS[3].genius, 'only for the last level'); const S = gods('pangea', 5), at0 = cap(S, 0).b; let moved = 0, hit = 0; for (let i = 0; i < 9000 && !S.over; i++) { S.ev = []; O.step(S); const c = S.ents.find(e => e.s === 0 && e.k === 'capitana'); if (c && c.b !== at0) moved = 1; if (S.ev.some(e => e.k === 'smash' && e.s === 0)) hit = 1; }
  assert.ok(moved, 'she leaves'); assert.ok(hit, 'the moon goes'); assert.ok(S.bodies[at0].dead); assert.equal(S.over?.team, 0);
});
test('Dios caza a los Comandantes de uno en uno, y Brutal no usa nada de esto', () => {
  const S = gods('llanura', 3, 9); let hit = 0; for (let i = 0; i < 9000 && !S.over; i++) { S.ev = []; O.step(S); if (S.ents.some(e => e.k === 'ancla' && e.s === 0 && e.q[0]?.o === 'at' && O.byId(S, e.q[0].t)?.k === 'capitana')) hit = 1; } assert.ok(hit); assert.equal(S.over?.team, 0, 'one after another');
  const B = O.newGame({ map: 'llanura', seed: 3, wild: 0, sides: [3, 3].map((bot, i) => ({ name: 'x', bot, team: i })) }); run(B, 900); for (const s of B.sides.slice(0, 2)) for (const k of ['foes', 'prey', 'doom', 'hide', 'wing']) assert.equal(s.ai[k], undefined, k);
});
test('Dios se aparta de un misil nuclear aunque esté a mitad de su plan', () => {
  const S = gods('pangea', 3); run(S, 100); const c = cap(S, 0), was = { x: c.x, y: c.y, z: c.z }; S.trans.push({ k: 'nova', i: 999999, s: 1, b: c.b, from: c.b, ...{ fx: c.x, fy: c.y, fz: c.z }, ...was, t: 12.5, T: 14 }); run(S, 120); assert.ok(O.chord(c, was) * S.bodies[c.b].R > 15, 'she has run'); });
test('Dios, con los cinco cañones de cristal, borra el mundo donde hay más rivales y nunca el suyo', () => {
  const S = gods('siete', 5), m = S.bodies.find(b => O.KINDS[b.kind].crystal), mine = cap(S, 0).b; for (const p of O.terrain(m).poles) O.add(S, 0, 'resonador', m.i, p); run(S, 330); const gone = S.bodies.filter(b => b.dead); assert.equal(gone.length, 1); assert.notEqual(gone[0].i, mine); assert.ok(S.sides.slice(1, 6).some(s => !s.alive));
});
const crew = (S, s, k, n, x = 0) => { const c = cap(S, s), b = S.bodies[c.b], T = O.terrain(b); return Array.from({ length: n }, (_, i) => O.add(S, s, k, c.b, O.nearestPass(T, O.offset(c, x + i % 6, 3 + i / 6, b.R), 'land'))); };
const rich = (S, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) { const s = S.sides[0]; s.m = s.mMax = 1e5; s.e = s.eMax = 1e5; O.step(S); } return i; };
test('patrullar una zona: no paran, no se salen y con el planeta entero llegan al otro lado', () => {
  for (const all of [false, true]) {
    const S = two('pangea'), c = cap(S, 0), R = S.bodies[c.b].R, l = crew(S, 0, 'halcon', 12), r = all ? R * 2 : 15; O.order(S, 0, { k: 'pa', u: l.map(e => e.i), p: { b: c.b, x: c.x, y: c.y, z: c.z }, r }); let far = 0; for (let i = 0; i < 30; i++) { run(S, 50); for (const e of l) far = Math.max(far, O.chord(e, c) * R); }
    assert.ok(l.every(e => e.q.length === 1 && e.q[0].r === r), 'siguen'); if (all) assert.ok(far > R * 1.6, `${far}`); else assert.ok(far < 26 && far > 8, `${far}`);
  }
});
test('lo que sale de una fábrica con zona de patrulla va a patrullarla', () => {
  const S = two('pangea'), c = cap(S, 0), f = crew(S, 0, 'taller', 1, 8)[0]; O.order(S, 0, { k: 'pa', u: [f.i], p: { b: c.b, x: c.x, y: c.y, z: c.z }, r: 20 }); O.order(S, 0, { k: 'pr', f: f.i, t: 'soldado', n: 1 }); rich(S, 600, () => S.ents.some(e => e.k === 'soldado')); assert.equal(S.ents.find(e => e.k === 'soldado').q[0].r, 20);
});
test('los constructores aceleran un misil nuclear, aunque se les mande antes de encargarlo', () => {
  const secs = [0, 4].map(n => { const S = two('pangea'), s = crew(S, 0, 'silo', 1, 9)[0], u = crew(S, 0, 'mecanico', n, 8).map(e => e.i); if (n) O.order(S, 0, { k: 'as', u, t: s.i }); s.aq = 0; rich(S, 200); O.order(S, 0, { k: 'aq', u: [s.i], n: 1 }); assert.equal(O.helped(S, s).n, n); return rich(S, 4000, () => s.am > 0); }); assert.ok(secs[1] < secs[0] * 0.5, secs.join());
});
test('una sola orden encarga extractores en todas las vetas que se pidan', () => {
  const S = two('pangea'), c = cap(S, 0), e = crew(S, 0, 'obrero', 1)[0], T = O.terrain(S.bodies[c.b]), l = T.spots.map((_, i) => i).filter(i => O.gets(S, e, c.b, T.spots[i], 'extractor')); assert.ok(l.length > 100 && l.length < T.spots.length); O.order(S, 0, { k: 'bd', u: [e.i], b: 'extractor', p: { b: c.b, x: c.x, y: c.y, z: c.z }, l }); assert.equal(e.q.length, l.length); assert.ok(e.q.every((o, i) => O.chord(o, T.spots[l[i]]) < 1e-6));
});
