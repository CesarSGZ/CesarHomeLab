import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../control/deriva-pasillo.js';
import * as M from '../control/deriva-model.js';
import { kit, play, player } from '../tools/deriva-sim/pasillo.mjs';

test('every level can be built, has its creatures and names only things that exist', () => {
  for (const l of [...P.ALL_LEVELS, P.ENDLESS]) {
    assert.ok(l.name && l.text && l.k > 0, l.id); for (const [type, from, weight] of l.roster) assert.ok(P.FOES[type] && from >= 1 && weight > 0, `${l.id} ${type}`);
    assert.ok(l.roster.some(x => x[1] === 1), `${l.id} has somebody in the first wave`); if (l.boss) assert.ok(P.FOES[l.boss].boss, l.id);
    for (const [x, z] of [...l.void, ...l.pad]) assert.ok(x >= 0 && x < P.BUILD_COLS && z >= 0 && z < P.LANES, l.id); for (const v of l.void) assert.ok(!l.pad.some(p => String(p) === String(v)), `${l.id} a hole is not a good tile`);
    for (let w = 1; w <= (l.waves || 60); w++) { const a = P.waveSpawns(l, w); assert.ok(a.length > 0 && a.every(e => e.lane >= 0 && e.lane < P.LANES)); assert.equal(a.length, P.waveGroups(l, w).reduce((t, g) => t + g.n, 0), 'what is announced is what comes'); }
  }
  for (const [id, d] of Object.entries(P.PIECES)) { assert.ok(d.text && d.spec.a && d.spec.b, id); assert.ok(d.kind === 'machine' || (d.kind === 'robot' ? M.ROBOTS[id] : M.STRUCTURES[id]), `${id} has a model`); }
  for (const [id, d] of Object.entries(P.FOES)) assert.ok(M.ENEMIES[d.model || id], `${id} has a model`);
});

test('building: prices that climb with each copy, levels, specialities and selling', () => {
  const c = new P.Corridor(P.LEVELS[0]); c.money = 5000; const a = c.place('pulse', 3, 3); assert.ok(a); assert.equal(c.place('pulse', 3, 3), null); assert.equal(c.canPlace('pulse', 20, 1), 'fuera');
  c.place('pulse', 3, 4); assert.ok(c.cost('pulse') > P.PIECES.pulse.cost); const dps = a.s.dmg * a.s.rate; assert.ok(c.upgrade(a)); assert.ok(c.upgrade(a)); assert.equal(c.upgrade(a), false, 'the last level asks for a speciality'); assert.ok(c.upgrade(a, 'a')); assert.equal(a.lvl, 4); assert.ok(a.s.dmg * a.s.rate > dps * 4); assert.equal(c.upgrade(a, 'b'), false);
  const m = c.money; assert.ok(c.sell(a)); assert.ok(c.money > m && c.money - m < a.spent); assert.equal(c.list.length, 1);
  for (let i = 0; i < 6; i++) c.place('extractor', i, 0); assert.equal(c.list.filter(p => p.type === 'extractor').length, 4);
});

test('what cannot be stopped takes lives, and the stars are the lives that are left', () => {
  const c = new P.Corridor(P.LEVELS[0]); c.call(); for (let i = 0; i < 30 * 600 && !c.over; i++) c.step(); assert.equal(c.state, 'lost'); assert.equal(c.lives, 0);
  assert.deepEqual([20, 18, 17, 10, 9, 1, 0].map(n => P.starsFor(n)), [3, 3, 2, 2, 1, 1, 0]);
});

test('flyers pass over the barricades and those on the floor stop at them, but nobody is held for ever', () => {
  const c = new P.Corridor(P.LEVELS[1]); c.money = 1e6; for (let z = 0; z < P.LANES; z++) { const p = c.place('wall', 8, z); while (p.lvl < 4) c.upgrade(p, 'b'); } c.state = 'play'; c.wave = 1; c.next = 1e9;
  const fly = c.spawn('moth', 12, 2), walk = c.spawn('roller', 12, 4); for (let i = 0; i < 30 * 6; i++) c.step(); assert.ok(fly.x < 8); assert.ok(walk.x > 8 && walk.stopped);
  for (let i = 0; i < 30 * 400 && !walk.gone; i++) c.step(); assert.ok(walk.gone);
});

test('unlocks: levels one after another, and reaching far in the endless mode opens pieces, echoes and stars here', () => {
  const p = P.newLine(); assert.ok(P.levelOpen(P.LEVELS[0], p) && !P.levelOpen(P.LEVELS[1], p)); assert.ok(!P.pieceOpen('rail', p, 99) && P.pieceOpen('rail', p, 100)); assert.ok(!P.levelOpen(P.ECHOES[1], p, 49) && P.levelOpen(P.ECHOES[1], p, 50)); assert.equal(P.starsFromWaves(347), 6);
  const news = P.recordResult(p, P.LEVELS[0], { won: true, stars: 2, wave: 8, kills: 50 }); assert.ok(news.first && news.stars === 2); assert.ok(P.levelOpen(P.LEVELS[1], p) && P.pieceOpen('flame', p)); P.recordResult(p, P.LEVELS[0], { won: true, stars: 1, wave: 8, kills: 1 }); assert.equal(p.stars.p1, 2, 'a worse game takes nothing away');
  assert.ok(P.buyTree(p, 'municion')); assert.equal(P.starsFree(p), 1); assert.equal(P.buyTree(p, 'municion'), false); P.recordResult(p, P.ENDLESS, { won: false, stars: 0, wave: 12, kills: 1 }); assert.equal(p.endless, 11);
});

test('the save keeps the corridor, refuses what was not won and joins two devices without losing anything', () => {
  const s = M.newSave(); s.best = 120; s.wave = 120; s.pasillo = { stars: { p1: 3, p2: 9, nada: 3 }, hard: { p1: 1, p2: 1 }, tree: { municion: 2, falso: 4 }, endless: 14, plays: 3, kills: 900 };
  const n = M.normaliseSave(JSON.parse(JSON.stringify(s))).pasillo; assert.deepEqual(n.stars, { p1: 3, p2: 3 }); assert.deepEqual(n.tree, { municion: 2 }); assert.equal(n.endless, 14); assert.deepEqual(M.normaliseSave({ ...s, pasillo: n }).pasillo, n);
  assert.deepEqual(P.cleanLine({ stars: { p1: 1 }, tree: { municion: 3, academia: 3 } }).tree, {}, 'more improvements than stars: they all go back'); assert.equal(M.normaliseSave(M.newSave()).pasillo, undefined, 'who has not played it has nothing new in the save');
  const j = P.mergeLine({ stars: { p1: 1, p2: 3 }, endless: 5 }, { stars: { p1: 3 }, hard: { p1: 1 }, endless: 9 }); assert.deepEqual(j.stars, { p1: 3, p2: 3 }); assert.equal(j.endless, 9); assert.ok(j.hard.p1);
  assert.deepEqual(M.fallSave({ ...s, lost: true }).pasillo, s.pasillo, 'falling in the endless mode does not touch it');
});

test('balance: the first level is a lesson, the last one a wall, and one single turret is not enough', () => {
  const rate = (id, o = {}) => { const l = P.levelById(id), k = { ...kit(l), ...o }; let w = 0; for (let s = 1; s <= 24; s++) w += play(l, player(s, 0.9, k.pieces), k).won; return w / 24; };
  assert.ok(rate('p1') >= 0.85); const last = rate('p15'); assert.ok(last > 0.1 && last < 0.8, `p15 ${last}`); assert.ok(rate('p15', { solo: 'pulse' }) < 0.2); assert.ok(rate('p15', { solo: 'soldier' }) < 0.2);
});

test('the escort of a great boss is marked so the page can tell it apart', () => {
  const s = { ...M.newSave(), wave: 99, best: 99, modules: { taller: 5, lab: 5 } }, list = M.waveSchedule(100, s).filter(e => M.ENEMIES[e.type].boss); assert.equal(list.length, 1); assert.equal(list[0].escort, true);
});
