// The Tamer (control/deriva-tamer.js and control/deriva/domador.js): what can be caught, the cage in a real wave, every instinct, growing, melting,
// the collection, and that nothing of it is ever lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { station, seeded } from './helpers/sin-pantalla.mjs';

const { g, M } = await station(), { corralHtml } = await import('../control/deriva/domador.js'), { hasIcon, entryIcon } = await import('../control/deriva/icons.js');
const KINDS = Object.keys(M.ENEMIES).filter(t => M.catchable(t, M.ENEMIES[t]));
const base = (n, pets = null) => { const s = M.newSave(); s.wave = n - 1; s.best = n - 1; s.drip = s.drip2 = s.drip3 = 1; s.reactor = Math.round(12 + n * 0.17); s.scrap = 1e7; s.known = M.seedKnown(s); if (pets) s.pets = pets; return s; };
const pet = (id, t, more = {}) => ({ id, t, n: id, l: 10, x: 0, k: 0, on: 1, ...more });
// Everything that goes wrong inside an effect is swallowed by the engine: here it counts.
const faults = [], made = new Set(); { const old = g.tamer.fxRun; g.tamer.fxRun = function (secs, step, objs, end) { for (const o of objs || []) made.add(o); return old.call(this, secs, (...a) => { try { step(...a); } catch (e) { faults.push(e.stack); throw e; } }, objs, end && ((...a) => { try { end(...a); } catch (e) { faults.push(e.stack); throw e; } })); }; }

test('every species that can be caught has an instinct with its icon, and no boss, person or fixed thing can be', () => {
  assert.ok(KINDS.length >= 65, `${KINDS.length}`); const used = new Set(KINDS.map(t => M.instinctOf(t, M.ENEMIES[t])));
  for (const t of KINDS) { const d = M.ENEMIES[t]; assert.ok(M.INSTINCTS[M.instinctOf(t, d)], t); assert.ok(!d.boss && !d.human && !d.static, t); }
  assert.deepEqual([...used].sort(), Object.keys(M.INSTINCTS).sort(), 'every instinct belongs to somebody'); for (const k of Object.values(M.INSTINCTS)) assert.ok(hasIcon(k.icon), k.icon); for (const i of ['paw', 'cage']) assert.ok(hasIcon(i), i); assert.equal(entryIcon({ id: 'gear:tamer', kind: 'gear' })[0], 'paw');
  assert.equal(new Set(M.PET_NAMES).size, M.PET_NAMES.length); assert.ok(M.PET_NAMES.length >= 60);
});

test('it opens on wave 40 in a new game and a wave after arriving in one that was further on', () => {
  const s = M.newSave(); assert.equal(M.opensAt(s, 'tamer'), 40); const old = { ...M.newSave(), wave: 364, best: 364 }; delete old.drip3; const o = M.normaliseSave(JSON.parse(JSON.stringify(old)));
  assert.equal(o.drip3, 365); assert.ok(!M.isOpen(o, 'tamer', 365)); assert.ok(M.isOpen(o, 'tamer', 366)); assert.ok(M.newsFor({ ...o, wave: 365, known: [] }).some(c => c.id === 'gear:tamer'));
  assert.equal(M.normaliseSave(JSON.parse(JSON.stringify(o))).drip3, 365, 'counted once');
});

test('the cage keeps the rarest one that dies inside, as a cub that fights, and only once a wave', async () => {
  await seeded(5, async () => {
    g.put(base(120)); g.startWave(); assert.ok(g.abilityVisible('cage')); assert.equal(g.tamer.left, 1);
    g.player.pos.set(0, 0, 4); g.abilityTarget = () => ({ x: 0, z: 6 }); g.useAbility('cage'); assert.ok(g.tamer.cage); assert.ok(g.cool.cage > 0);
    for (let i = 0; i < 16; i++) g.tamer.tickCage(0.05); assert.equal(g.tamer.cage.state, 'open');
    const kill = (type, x, z) => { const e = g.spawn({ type }, { x, y: 0, z }); e.state = 'inside'; e.hp = 0; g.killEnemy(e, 'player'); };
    kill('moth', 0.5, 6); assert.equal(g.tamer.cage.best, 'moth'); kill('brute', 0, 6.5); assert.equal(g.tamer.cage.best, 'brute'); kill('roller', 0, 6); assert.equal(g.tamer.cage.best, 'brute'); kill('juggernaut', 9, 9); assert.equal(g.tamer.cage.best, 'brute', 'outside does not count');
    for (let i = 0; i < 160 && g.tamer.cage; i++) g.tamer.tickCage(0.05); const c = M.petsOf(g.save); assert.equal(c.list.length, 1); assert.equal(c.list[0].t, 'brute'); assert.equal(c.list[0].on, 1); assert.equal(g.tamer.units.length, 1); assert.ok(g.allies.includes(g.tamer.units[0])); assert.ok(g.save.achievements.domador);
    g.cool.cage = 0; g.useAbility('cage'); assert.equal(g.tamer.cage, null, 'one a wave'); g.abortWave();
  });
});

test('an empty cage can be thrown again, and with the corral full it cannot', () => {
  g.put(base(60)); g.startWave(); g.abilityTarget = () => ({ x: 0, z: 6 }); g.useAbility('cage'); for (let i = 0; i < 160 && g.tamer.cage; i++) g.tamer.tickCage(0.05); assert.equal(g.tamer.left, 1); g.cool.cage = 0; g.useAbility('cage'); assert.ok(g.tamer.cage); g.abortWave(); assert.equal(g.tamer.cage, null);
  g.put(base(60, { list: KINDS.slice(0, M.PET_MAX).map((t, i) => pet(i + 1, t, { on: 0 })), seen: [], got: 9, next: 20 })); g.startWave(); g.useAbility('cage'); assert.equal(g.tamer.cage, null); g.abortWave();
});

test('every instinct does its thing in a wave without breaking anything, and cleans up after itself', async () => {
  for (const [k, id] of Object.keys(M.INSTINCTS).map(k => [k, KINDS.find(t => M.instinctOf(t, M.ENEMIES[t]) === k)])) await seeded(9, async () => {
    const s0 = base(200, { list: [pet(1, id, { l: 30 })], seen: [id], got: 1, next: 2 }); s0.structures = [[2, 4], [-2, 4], [3, 4], [-3, 4]].map(([x, z]) => ({ type: 'pulse', x, z, lvl: 5, hp: 1 })); g.put(s0); assert.equal(g.structures.length, 4); g.startWave(); g.hurtCore = () => {}; const u = g.tamer.units[0]; assert.ok(u, k); u.pos.set(0, 0, 5); made.clear(); let done = 0; const old = g.tamer.cast; g.tamer.cast = function (a, j, e) { const r = old.call(this, a, j, e); if (r !== false) done++; return r; };
    for (let i = 0; i < 10; i++) { const e = g.spawn({ type: 'roller' }, { x: (i % 5) - 2, y: 0, z: 6 + Math.floor(i / 5) }); e.state = 'inside'; e.hp = e.maxHp *= 50; e.holdT = 99; } for (const q of g.structures) q.hp = q.maxHp * 0.5;
    for (let i = 0; i < 500 && g.phase === 'wave'; i++) { g.player.hp = 1e9; g.update(0.05); g.tamer.visuals(0.05); if (i % 80 === 0) u.pos.set(0, 0, 5); }
    delete g.hurtCore; g.tamer.cast = old; assert.ok(done > 0, `${k} (${id}) no ha hecho nada`); g.abortWave(); assert.equal(g.tamer.fx.length, 0, k); assert.ok(![...made].some(o => g.scene.children.includes(o)), `${k} deja algo en la escena`);
  });
  assert.deepEqual(faults.slice(0, 3), []);
});

test('they grow by winning, come back when they fall, and the dome really protects', () => {
  g.put(base(100, { list: [pet(1, 'brute', { l: 1 }), pet(2, 'mirror', { l: 1, on: 0 })], seen: ['brute', 'mirror'], got: 2, next: 3 })); g.startWave(); const u = g.tamer.units[0]; let t = 0; for (; t < 60 && u.down <= 0; t += 0.05) { g.tamer.hurt(u, 1e18); g.tamer.tick(0.05); } assert.ok(t > 12 && t < 20, `aguanta ${t.toFixed(1)} s en lo más gordo`); assert.ok(u.down > 0); assert.ok(!g.allies.includes(u)); for (let i = 0; i < 420; i++) g.tamer.tick(0.05); assert.ok(u.down <= 0 && g.allies.includes(u)); g.abortWave();
  g.tamer.won(); assert.equal(g.save.pets.list[0].l, 2); assert.equal(g.save.pets.list[1].l, 1, 'the ones resting do not grow'); const s = g.structures.find(x => !x.dead); if (s) { s.safeT = g.time + 5; const hp = s.hp; g.damageStructure(s, 1e9); assert.equal(s.hp, hp); s.safeT = 0; }
  const all = { pets: { list: [pet(1, 'brute', { l: 1 })], seen: [], got: 1, next: 2 } }; let w = 0; while (all.pets.list[0].l < M.PET_LV) { M.growPets(all); w++; } assert.ok(w > 90 && w < 180, `${w} oleadas hasta el máximo`);
});

test('melting two keeps the body of one, the instinct of the other and the best level', () => {
  const s = base(300, { list: [pet(1, 'brute', { l: 12 }), pet(2, 'jelly', { l: 7, s: 1 }), pet(3, 'moth', { l: 2, on: 0 })], seen: ['brute', 'jelly', 'moth'], got: 3, next: 4 }); assert.ok(!M.canFuse(s, 1, 3), 'too young'); assert.ok(!M.canFuse(s, 1, 1)); const p = M.fusePets(s, 1, 2);
  assert.equal(p.t, 'brute'); assert.equal(p.u, 'jelly'); assert.equal(p.l, 13); assert.equal(p.s, 1); assert.equal(s.pets.list.length, 2); assert.ok(!M.canFuse(s, 1, 3), 'a hybrid is not melted again');
  g.put(s); assert.equal(g.tamer.units[0].kinds.length, 2); g.startWave(); for (let i = 0; i < 60; i++) { g.update(0.05); g.tamer.visuals(0.05); } g.abortWave();
});

test('nothing is lost: saving, a lost wave, a new game and rubbish in the save', () => {
  const pets = { list: [pet(1, 'brute', { m: 'follow', k: 40 }), pet(2, 'jelly', { u: 'moth', s: 1 })], seen: ['glutton', 'brute', 'jelly', 'moth'], got: 12, next: 3 }, s = M.normaliseSave(JSON.parse(JSON.stringify(base(150, pets)))); assert.deepEqual(s.pets, { ...pets, list: pets.list.map(p => ({ ...p })) });
  g.put(base(150, pets)); g.startWave(); g.tamer.keep('stalker', 0, 5); assert.equal(g.save.pets.list.length, 3); g.fail?.('prueba'); assert.equal(g.save.pets.list.length, 3, 'caught in a lost wave: still there');
  g.put(base(150, pets)); g.newRun(); assert.equal(g.save.pets.list.length, 2); assert.equal(g.save.wave, 0); assert.ok(M.petLv(g.save.pets.list[0], 1) <= 4, 'in a new game they start small');
  const bad = M.normaliseSave({ ...base(150), pets: { list: [{ t: 'nadie' }, { t: '__proto__' }, { t: 'colossus', id: 1 }, null, { t: 'moth', id: 5, l: 999 }, { t: 'moth', id: 5, l: 'x' }], seen: ['constructor', 'moth', 7] } }).pets; assert.deepEqual(bad.list.map(p => [p.t, p.id, p.l]), [['moth', 5, 30], ['moth', 6, 1]]); assert.deepEqual(bad.seen, ['moth']);
  assert.equal(M.normaliseSave({ ...base(150), pets: 'x' }).pets, undefined);
});

test('the leashes, the cages and the collection open step by step', () => {
  const s = { pets: { list: [], seen: [], got: 0, next: 1 } }; assert.equal(M.petSlots(s), 2); assert.equal(M.cagesOf(s), 1); s.pets.seen = KINDS.slice(0, 14); assert.equal(M.petSlots(s), 3); s.pets.seen = KINDS.slice(0, 22); assert.equal(M.cagesOf(s), 2); s.pets.seen = KINDS.slice(0, 58); assert.equal(M.petSlots(s), 4); assert.ok(M.PET_STEPS.at(-1).at <= KINDS.length);
  for (let i = 0; i < 12; i++) M.addPet(s, KINDS[i], 100, () => 0.5); assert.equal(s.pets.list.length, M.PET_MAX); assert.equal(M.activePets(s).length, 4); assert.equal(new Set(s.pets.list.map(p => p.n)).size, M.PET_MAX, 'no two with the same name');
});

test('the panel is drawn with nobody, with everybody and while choosing who to melt', () => {
  g.put(base(300)); assert.match(corralHtml(g), /Todavía no tienes/); g.put(base(300, { list: [pet(1, 'brute'), pet(2, 'jelly', { u: 'moth' }), pet(3, 'stalker', { on: 0, s: 1 })], seen: KINDS.slice(0, 20), got: 3, next: 4 })); g.save.seen = KINDS; for (const pick of [0, 1, 3]) { g.tamer.mate = pick; const h = corralHtml(g); assert.ok(!/undefined|NaN|\[object/.test(h), h.match(/.{0,60}(undefined|NaN|\[object).{0,40}/)?.[0]); if (pick) assert.match(h, /Fundir con/); } g.tamer.mate = 0; g.openPanel('corral');
  const u = g.tamer.units[0]; assert.ok(g.tamer.tapped(u.pos.x, u.pos.z)); assert.equal(u.p.h, g.save.wave + 1); const x = u.p.x; g.tamer.tapped(u.pos.x, u.pos.z); assert.equal(u.p.x, x, 'only the first stroke of each wave counts'); assert.ok(!g.tamer.tapped(40, 40));
});
