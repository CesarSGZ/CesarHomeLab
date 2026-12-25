// The Strange Merchant (control/deriva-merchant.js and control/deriva/mercader.js): when he comes, that what he offers does not change on reloading,
// what each deal takes and gives, and that a lost wave or rubbish in the save never cost anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { station, seeded } from './helpers/sin-pantalla.mjs';

const { g, M } = await station(), { dealHtml } = await import('../control/deriva/mercader.js'), { hasIcon, entryIcon } = await import('../control/deriva/icons.js');
const floor = s => [...M.floorTiles(M.builtAreas(s)).values()];
const base = (n, more = {}) => {
  const s = M.newSave(); s.wave = n; s.best = n; s.drip = s.drip2 = s.drip3 = 1; s.reactor = Math.round(20 + n * 0.17); s.scrap = 1e6; s.known = M.seedKnown(s); const got = []; for (const t of floor(s)) if (got.length < 8 && M.canPlace({ ...s, structures: got }, t.x, t.z, 'pulse')) got.push({ type: 'pulse', x: t.x, z: t.z, lvl: 3 + got.length, hp: 1 });
  s.structures = got; got[7].lvl = 12; return Object.assign(s, more);
};
const offer = (s, ...ids) => { s.trader = { i: M.visitOf(s.wave), w: s.wave, offer: ids, n: 0, ...s.trader }; return s; };
const sum = s => s.structures.reduce((t, x) => t + x.lvl, 0);
const pet = (id, t, more = {}) => ({ id, t, n: id, l: 10, x: 0, k: 0, ...more });

test('he comes every forty waves, never next to a boss, and not before it is his time', () => {
  const s = base(1); s.drip3 = 0; let seen = [], t; for (let n = 1; n < 900; n++) { s.wave = n; if (M.traderDue(s)) { M.openTrader(s); seen.push(n); assert.equal(new Set(s.trader.offer).size, s.trader.offer.length); assert.ok(s.trader.offer.length >= 2); assert.ok(n % 50 !== 0 && n % 50 !== 49, `${n}`); M.refuseDeal(s); } }
  assert.ok(seen[0] >= 51 && seen[0] <= 56, `${seen[0]}`); assert.ok(seen.length >= 20 && seen.length <= 23, `${seen.length}`); for (let i = 2; i < seen.length; i++) { t = seen[i] - seen[i - 1]; assert.ok(t >= 38 && t <= 42, `${t}`); }
  const old = { ...M.newSave(), wave: 365, best: 365 }; delete old.drip3; const o = M.normaliseSave(old); o.wave = 368; assert.ok(!M.traderDue(o)); o.wave = 369; assert.ok(M.traderDue(o)); assert.ok(!M.traderDue({ ...o, mission: 'x' })); assert.ok(!M.traderDue({ ...o, back: { to: 400 } }));
});

test('what he offers is the same after reloading, and it is only good on that wave', () => {
  const a = base(172), b = base(172); assert.deepEqual(M.openTrader(a), M.openTrader(b)); const back = M.normaliseSave(JSON.parse(JSON.stringify(a))); assert.deepEqual(back.trader.offer, a.trader.offer); assert.equal(M.normaliseSave({ ...a, wave: 173 }).trader.offer, undefined); assert.ok(!M.traderDue(back), 'he does not come twice');
  for (const bad of ['x', 7, { offer: ['nada', '__proto__', 'constructor'], boss: { w: 173, type: 'toString' }, box: 'x', hush: 1e9 }, { boss: { w: 5, type: 'weaver' }, box: 1e9 }]) { const t = M.normaliseSave({ ...base(172), trader: bad }).trader; if (t) { assert.equal(t.offer, undefined); assert.equal(t.boss, undefined); assert.ok(!(t.box > M.BOX_WAVES)); assert.ok(!(t.hush > 172 + M.HUSH_WAVES)); } }
});

test('shuffling: the best one loses six, the station gains three, and nobody goes under 1 or over the limit', () => {
  for (const n of [60, 200, 365]) for (let k = 0; k < 20; k++) { const s = offer(base(n), 'shuffle'), had = sum(s), out = M.takeDeal(s, 'shuffle'); assert.ok(out); assert.equal(sum(s), had + 3); assert.equal(s.structures[7].lvl, 6); for (const x of s.structures) assert.ok(x.lvl >= 1 && x.lvl <= Math.max(M.maxLevel(s), 12)); assert.equal(M.takeDeal(s, 'shuffle'), null, 'only once'); }
  const s = offer(base(200), 'shuffle'); for (const x of s.structures) x.lvl = Math.min(7, x.lvl); assert.ok(!M.traderOffer(s).includes('shuffle'), 'not with small ones');
});

test('the boss he lets loose comes in the next wave alone, pays if you win and goes if you lose', () => {
  const s = offer(base(172), 'boss'), before = M.waveSchedule(173, s).length, r = M.takeDeal(s, 'boss'); assert.ok(M.ENEMIES[r.type].boss); const l = M.waveSchedule(173, s); assert.equal(l.length, before + 1); assert.equal(l.filter(e => e.caged).length, 1); assert.equal(M.waveSchedule(174, s).filter(e => e.caged).length, 0); assert.equal(M.waveSchedule(173, base(172)).length, before, 'nobody else gets it');
  assert.equal(M.normaliseSave(JSON.parse(JSON.stringify(s))).trader.boss.type, r.type); const scrap = s.scrap; s.wave = 173; const w = M.traderWon(s, 173); assert.equal(w.boss, r.type); assert.ok(s.scrap > scrap); assert.equal(s.trader.boss, undefined);
  g.put(offer(base(172), 'boss')); assert.ok(g.pickDeal); g.pickDeal('boss'); g.startWave(); assert.ok(g.schedule.some(e => e.caged)); g.pass(12); assert.ok(g.enemies.some(e => e.caged) || g.phase !== 'wave'); if (g.phase === 'wave') g.fail(); if (g.snapshot) g.restoreSnapshot(); assert.equal(g.save.trader?.boss, undefined);
});

test('music, shadow, box and swap: each one gives what it says', () => {
  let s = offer(base(172), 'hush', 'shadow', 'box'); const sh = s.shards, v = M.playerSpeedK(s); const r = M.takeDeal(s, 'hush'); assert.ok(r.shards > 0 && s.shards === sh + r.shards); assert.ok(M.traderHush(s)); s.wave += 3; assert.ok(!M.traderHush(s));
  s = offer(base(172), 'shadow'); M.takeDeal(s, 'shadow'); assert.ok(Math.abs(M.playerSpeedK(s) / v - M.SHADOW_K) < 1e-9); s.trader.offer = ['shadowback', 'shadow']; assert.deepEqual(M.traderOffer(s), ['shadowback']); M.takeDeal(s, 'shadowback'); assert.equal(M.playerSpeedK(s), v);
  for (let k = 0; k < 12; k++) { s = offer(base(172, { pets: { list: [pet(1, 'brute', { on: 1 })], seen: ['brute'], got: 1, next: 2 } }), 'box'); M.takeDeal(s, 'box'); const had = [s.scrap, s.shards, s.pets.list.length]; let o; for (let i = 0; i < M.BOX_WAVES; i++) { assert.ok(!o?.box, 'too soon'); s.wave++; o = M.traderWon(s, s.wave); } assert.ok(o.box); assert.ok(s.scrap > had[0] || s.shards > had[1] || s.pets.list.length > had[2]); assert.equal(s.trader.box, undefined); }
  s = offer(base(172, { pets: { list: [pet(1, 'brute', { on: 1 }), pet(2, 'moth', { l: 6 }), pet(3, 'jelly', { l: 2, s: 1 })], seen: ['brute', 'moth', 'jelly'], got: 3, next: 4 } }), 'swap'); const q = M.takeDeal(s, 'swap'); assert.equal(q.gone.id, 2, 'a resting one, never a shiny one'); assert.equal(q.pet.l, 6); assert.equal(s.pets.list.length, 3); assert.equal(s.pets.seen.length, 4);
});

test('on the station: the shop, the deals closed one by one, his exit and the box, with nothing left behind', async () => {
  for (const d of Object.values(M.DEALS)) assert.ok(hasIcon(d.icon), d.icon); assert.equal(entryIcon({ id: 'gear:merchant', kind: 'gear' })[0], 'coin2');
  await seeded(3, () => { for (const id of Object.keys(M.DEALS)) {
    const s = base(172, { pets: { list: [pet(1, 'brute')], seen: ['brute'], got: 1, next: 2 } }); if (id === 'shadowback') s.trader = { shadow: 1 }; g.put(offer(s, id)); g.trader.arrive(); assert.ok(g.trader.fig); assert.match(dealHtml(g), new RegExp(M.DEALS[id].name)); for (let i = 0; i < 20; i++) g.trader.visuals(0.05);
    g.pickDeal(id); assert.equal(g.save.trader.offer, undefined, id); g.serialise(); const again = M.normaliseSave(JSON.parse(JSON.stringify(g.save))); assert.equal(sum(again), sum(g.save)); if (id === 'shuffle') assert.equal(sum(g.save), sum(s) + 3); if (id === 'box') assert.ok(g.trader.box); if (id === 'hush') assert.ok(g.sound.mute); if (id === 'shadow') assert.ok(g.player.mesh.userData.noShade);
    g.startWave(); for (let i = 0; i < 20; i++) { g.update(0.05); g.trader.visuals(0.05); } assert.equal(g.trader.fig, null, 'he leaves when the wave starts'); g.abortWave();
  } });
  g.put(base(172)); assert.equal(g.trader.box, null); assert.ok(!g.sound.mute); assert.ok(!g.player.mesh.userData.noShade);
});
