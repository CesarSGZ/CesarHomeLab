// Aniquilación Planetaria, the network: a host and a guest playing through the server's letters (Node has no WebRTC, which is just the worst case), with the
// clock in our hands: same game on both sides, orders that arrive, a lost guest put right, and one who leaves and comes back.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as O from '../control/deriva-orbital.js'; import { Host, Guest } from '../control/deriva/orbital-net.js';

function world() {
  const box = { a: [], b: [] }, sides = [{ name: 'Ana', uid: 'a', team: 0, color: 0, bot: null }, { name: 'Beto', uid: 'b', team: 1, color: 1, bot: null }, { name: 'Bot', team: 2, color: 2, bot: 1 }];
  const room = me => { const r = { me, room: { host: 'a' }, on: {}, every: 1000, hand() {}, say: (to, body) => { box[to].push([me, JSON.parse(JSON.stringify(body))]); return Promise.resolve(); }, post: () => Promise.resolve(), close() {} }; return r; };
  return { box, room, game: () => O.newGame({ map: 'tantalo', seed: 5, wild: 1, sides }) };
}
// One player: what the page does with its line, without the page.
class Player {
  constructor(S, side) { this.S = S; this.side = side; this.queue = []; this.log = {}; this.syncs = 0; }
  hooks() { return { sync: S => { this.S = S; this.queue = []; this.syncs++; }, left: s => { this.left = s; }, back: s => { this.back = s; } }; }
  turn(real) { this.room.on.msg && this.box.splice(0).forEach(([from, b]) => this.room.on.msg(from, b)); for (const f of this.net.pull(real, this.S)) { this.queue.push({ f }, null); } while (this.queue.length) { const q = this.queue.shift(); if (q) for (const [s, c] of q.f) O.order(this.S, s, c); this.S.ev = []; O.step(this.S); if (this.queue.length % 2 === 0) { this.log[this.S.t] = O.check(this.S); this.net.after(this.S); } } }
}
test('two people play the same game through the server, orders and all', async t => {
  let now = 1000; t.mock.method(performance, 'now', () => now); const W = world(), a = new Player(W.game(), 0), b = new Player(W.game(), 1);
  a.room = W.room('a'); a.box = W.box.a; a.net = new Host(a.room, new Map([['a', 0], ['b', 1]]), a.hooks()); a.net.side = 0; b.room = W.room('b'); b.box = W.box.b; b.net = new Guest(b.room, b.hooks()); b.net.side = 1;
  const run = async (secs, both = true) => { for (let i = 0; i < secs * 5; i++) { now += 200; a.turn(0.2); if (both) b.turn(0.2); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); } };
  await run(10); assert.ok(b.S.t > 60, `the guest plays (${b.S.t})`); const cap = b.S.ents.find(e => e.s === 1 && e.k === 'capitana'); b.net.send({ k: 'mv', u: [cap.i], p: { b: cap.b, ...O.offset(cap, 6, 0, b.S.bodies[cap.b].R) } }); const x0 = cap.x; await run(8);
  assert.notEqual(O.byId(a.S, cap.i).x, x0, 'the order reaches the host and moves her there too'); const same = Object.keys(b.log).filter(k => a.log[k] !== undefined); assert.ok(same.length > 60); assert.ok(same.every(k => a.log[k] === b.log[k]), 'every tick is the same on both'); assert.equal(b.syncs, 0, 'nobody had to be put right');
  b.S.rng ^= 77; await run(14); assert.equal(b.syncs, 1, 'who gets lost receives the whole game once'); assert.equal(a.log[b.S.t], O.check(b.S));
  await run(25, false); assert.equal(a.left, 1); assert.equal(a.S.sides[1].bot, 1, 'a bot plays for who left'); W.box.b.length = 0;
  const c = new Player(W.game(), 1); c.room = W.room('b'); c.box = W.box.b; c.net = new Guest(c.room, c.hooks(), true); c.net.side = 1; for (let i = 0; i < 60; i++) { now += 200; a.turn(0.2); c.turn(0.2); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }
  assert.equal(a.S.sides[1].bot, null, 'back in command'); assert.ok(c.S.t > 200); assert.equal(a.log[c.S.t], O.check(c.S), 'and in the same game');
});
test('eight people play the same game at once', async t => {
  let now = 1000; t.mock.method(performance, 'now', () => now); const ids = [...'abcdefgh'], box = Object.fromEntries(ids.map(i => [i, []])), sides = ids.map((uid, i) => ({ name: uid, uid, team: i, color: i, bot: null }));
  const P = ids.map((uid, i) => { const p = new Player(O.newGame({ map: 'pangea', seed: 5, wild: 1, sides }), i); p.box = box[uid]; p.room = { me: uid, room: { host: 'a' }, on: {}, every: 1000, hand() {}, say: (to, b) => { box[to].push([uid, JSON.parse(JSON.stringify(b))]); return Promise.resolve(); }, post: () => Promise.resolve(), close() {} }; p.net = i ? new Guest(p.room, p.hooks()) : new Host(p.room, new Map(ids.map((u, k) => [u, k])), p.hooks()); p.net.side = i; return p; });
  const run = async secs => { for (let i = 0; i < secs * 5; i++) { now += 200; for (const p of P) p.turn(0.2); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); } };
  await run(4); const caps = P.map(p => P[0].S.ents.find(e => e.s === p.side && e.k === 'capitana')), from = caps.map(c => c.x); assert.ok(caps.every(Boolean), 'everybody has landed'); P.forEach((p, i) => p.net.send({ k: 'mv', u: [caps[i].i], p: { b: caps[i].b, ...O.offset(caps[i], 6, 3, P[0].S.bodies[caps[i].b].R) } }));
  await run(8); caps.forEach((c, i) => assert.notEqual(O.byId(P[0].S, c.i).x, from[i], `the order of player ${i + 1} arrives`));
  for (const p of P.slice(1)) { const same = Object.keys(p.log).filter(k => P[0].log[k] !== undefined); assert.ok(same.length > 40); assert.ok(same.every(k => P[0].log[k] === p.log[k]), `player ${p.side + 1} sees the same`); assert.equal(p.syncs, 0); }
});
test('orders of the marked side are the same war for all, and nobody else can give them', async t => {
  let now = 1000; t.mock.method(performance, 'now', () => now); const ids = ['a', 'b', 'c'], box = { a: [], b: [], c: [] }, sides = ids.map((uid, i) => ({ name: uid, uid, team: i, color: i, bot: null, ...(uid === 'b' ? { g: 1 } : {}) }));
  const P = ids.map((uid, i) => { const p = new Player(O.newGame({ map: 'pangea', seed: 5, wild: 0, sides }), i); p.box = box[uid]; p.room = { me: uid, room: { host: 'a' }, on: {}, every: 1000, hand() {}, say: (to, b) => { box[to].push([uid, JSON.parse(JSON.stringify(b))]); return Promise.resolve(); }, post: () => Promise.resolve(), close() {} }; p.net = i ? new Guest(p.room, p.hooks()) : new Host(p.room, new Map(ids.map((u, k) => [u, k])), p.hooks()); p.net.side = i; return p; });
  const run = async secs => { for (let i = 0; i < secs * 5; i++) { now += 200; for (const p of P) p.turn(0.2); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); } }, caps = i => P[0].S.ents.find(e => e.s === i && e.k === 'capitana');
  await run(3); const at = i => ({ b: caps(i).b, ...O.offset(caps(i), 8, 2, P[0].S.bodies[caps(i).b].R) }), n = i => P[0].S.ents.filter(e => e.s === i && e.k === 'soldado').length;
  P[1].net.send({ k: 'gd', v: 'add', t: 'soldado', n: 10, s: 1, p: at(1) }); P[1].net.send({ k: 'gd', v: 'on', x: 'money', on: 1 }); P[1].net.send({ k: 'gd', v: 'on', x: 'tough', on: 1 }); P[2].net.send({ k: 'gd', v: 'add', t: 'soldado', n: 10, s: 2, p: at(2) }); P[0].net.send({ k: 'gd', v: 'on', x: 'money', on: 1 }); await run(8);
  assert.equal(n(1), 10); assert.equal(n(2), 0, 'a side without the mark gets nothing'); assert.equal(P[0].S.sides[0].gd, undefined); assert.equal(P[0].S.sides[1].m, P[0].S.sides[1].mMax, 'the store is full, not beyond');
  for (const p of P.slice(1)) { const same = Object.keys(p.log).filter(k => P[0].log[k] !== undefined); assert.ok(same.length > 25); assert.ok(same.every(k => P[0].log[k] === p.log[k])); assert.equal(p.syncs, 0); }
});
