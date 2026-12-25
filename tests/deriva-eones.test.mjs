// The ten walls from wave 1050 to 1500 (control/deriva/eones.js), fought for real in the engine without a screen: each comes in, uses the attack only it has,
// leaves nothing behind and can be beaten; and every power of their trophies goes off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { station, seeded } from './helpers/sin-pantalla.mjs';

const { g, M } = await station(), { ATTACKS } = await import('../control/deriva/setpieces.js'), { POWER_CLOCKS } = await import('../control/deriva/powers.js');
const OWN = { tormenta: ['eyewall'], arquitecta: ['blueprint'], ermitano: ['borrow'], gris: ['assimilate'], tahur: ['deal'], cetus: ['breach'], recaudador: ['toll'], pendulo: ['swing'], jugador: ['select', 'grab'], lazaro: ['roomfist', 'salvage'] }, NEW = M.SETPIECES.filter(x => x.n >= 1050);
// A hazard that throws is taken away in silence, so that a bug never stops a game: here it counts.
const broken = [], add = g.hz.add.bind(g.hz); g.hz.add = h => { for (const k of ['step', 'hit', 'end']) { const f = h[k]; if (f) h[k] = (...a) => { try { return f(...a); } catch (e) { broken.push(e.stack.split('\n').slice(0, 3).join(' | ')); throw e; } }; } return add(h); };
function game(n, lvl = Math.round(10 + n * 0.135)) {
  const s = M.newSave(); s.wave = n - 1; s.best = n - 1; s.drip2 = 1; s.drip = 1; s.reactor = Math.round(12 + n * 0.17); s.scrap = 1e12; s.shards = 1e6; s.modules = Object.fromEntries(Object.keys(M.MODULES).filter(id => M.MODULES[id].unlock <= n).map(id => [id, 1])); s.seen = Object.keys(M.ENEMIES);
  const taken = new Set(); s.structures = []; for (const type of ['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket', 'medbay', 'wall', 'wall']) for (let i = 0; i < 6; i++) { const t = M.freeTileNear(s, 0, 4, taken); taken.add(M.tileKey(t.x, t.z)); s.structures.push({ type, x: t.x, z: t.z, lvl, hp: 1 }); }
  g.put(s); g.newsQ = []; g.computeFields(); return g.save;
}
const alone = e => { for (const o of g.enemies) if (o !== e) { o.hp = 0; g.scene.remove(o.mesh); } g.enemies = [e]; }, hurt = g.hurtCore;
// Until the boss is in and awake, with the reactor safe and nobody else around.
function meet(n) { game(n); g.hurtCore = () => {}; g.startWave(); g.schedule = []; g.spawnIdx = 0; let e = null; for (let i = 0; i < 700 && !e; i++) { g.pass(0.05); e = g.spRun?.boss; } if (e) { g.pass(4); alone(e); g.spRun.cool = g.spRun.heartT = 99; } return e; }

test('ten new milestones: a body, an attack and three trophies each, and nobody comes back before 1550', () => {
  assert.equal(NEW.length, 10); assert.deepEqual(NEW.map(x => x.id).sort(), Object.keys(OWN).sort());
  for (const sp of NEW) { assert.equal(M.setPieceFor(sp.n).tier, 1); assert.equal(M.TROPHIES[sp.id].length, 3); for (const a of OWN[sp.id]) { assert.ok(sp.phases.some(p => p.includes(a)), `${sp.id} uses ${a}`); assert.ok(M.SP_ATTACKS[a], a); assert.ok(!M.SETPIECES.some(x => x !== sp && x.phases.flat().includes(a)), `${a} is only of ${sp.id}`); } }
});
for (const sp of NEW) test(`${sp.n} ${sp.name}: comes in, attacks in its three phases, leaves everything as it was and can be beaten`, async () => {
  await seeded(sp.n, () => {
    const e = meet(sp.n); assert.ok(e, 'it comes in'); assert.equal(e.type, sp.base); const p0 = g.structures.length;
    for (let ph = 0; ph < 3; ph++) for (const a of OWN[sp.id]) {
      const run = g.spRun; run.phase = ph; run.cool = run.heartT = 99; e.holdT = e.inv = 0; e.hp = e.maxHp; alone(e); for (const s of g.structures) { if (s.dead) { g.fix({ kind: 'structure', ref: s }); s.build = 0; } s.hp = s.maxHp; s.off = 0; } if (a === 'salvage') { const far = () => Math.hypot(e.pos.x, e.pos.z) > 30; for (let i = 0; i < 1200 && far(); i++) { g.pass(0.05); run.cool = run.heartT = 99; e.hp = e.maxHp; } assert.ok(!far(), 'it walks in: it rebuilds itself with what lies within 40'); for (const s of g.structures) if (s.dead) { g.fix({ kind: 'structure', ref: s }); s.build = 0; } } if (a === 'salvage') for (const s of g.structures.slice(0, 12)) g.killStructure(s); g.player.hp = g.playerMax(); g.player.dead = 0;
      assert.ok(ATTACKS[a](run.ctx()), `${a} goes off in phase ${ph + 1}`); for (let i = 0; i < 340 && g.phase === 'wave'; i++) { g.pass(0.05); run.cool = run.heartT = 99; e.hp = Math.max(e.hp, e.maxHp * (ph === 2 ? 0.2 : 0.5)); }
      assert.deepEqual(broken, [], a); assert.ok(g.enemies.includes(e), `${sp.id} is still there after ${a}`); assert.ok(g.floor.has(M.tileKey(Math.round(e.pos.x), Math.round(e.pos.z))) || e.def.air, 'on the station');
    }
    assert.ok(!g.structures.some(s => s.lent), 'every turret is back'); assert.equal(g.structures.length, p0); assert.ok(!e.under && !(e.holdT > 50), 'it is not stuck under the floor'); const money = g.save.scrap; g.spRun.gold = sp.id === 'recaudador' ? 1000 : 0; alone(e); e.inv = 0; e.hp = 0; g.killEnemy(e, 'turret'); g.pass(4); assert.ok(g.save.scrap >= money + (sp.id === 'recaudador' ? 1500 : 0)); assert.ok(g.save.achievements[`hito_${sp.id}`], 'it falls'); assert.deepEqual(broken, []); g.abortWave(); g.hurtCore = hurt; assert.equal(g.hz.list.length, 0);
  });
});
test('what El Recaudador holds is never lost: not if you lose, nor if the page closes half way', () => {
  const s = game(1350); s.scrap = 5000; s.vault = 700; assert.equal(M.normaliseSave(JSON.parse(JSON.stringify(s))).scrap, 5700); assert.ok(!M.normaliseSave(JSON.parse(JSON.stringify(s))).vault);
  s.vault = 0; g.hurtCore = () => {}; g.startWave(); g.save.scrap = 1000; g.spRun.gold = 250; g.save.vault = 250; g.abortWave(); assert.equal(g.save.scrap, 1250); assert.equal(g.save.vault, 0); g.hurtCore = hurt;
});
test('the powers of their trophies: every clock goes off with creatures around and does something', async () => {
  const ids = NEW.flatMap(x => M.TROPHIES[x.id].map(t => `${x.id}:${t.id}`)).filter(id => POWER_CLOCKS[id]); assert.ok(ids.length >= 12);
  for (const id of ids) await seeded(5, () => {
    game(140, 34); g.save.trophies = { [id.split(':')[0]]: [id.split(':')[1]] }; g.pw.refresh(); assert.ok(g.pw.has(id), id); g.hurtCore = () => {}; g.startWave(); g.pass(6); for (const s of g.structures.slice(0, 5)) g.killStructure(s); for (const s of g.structures) if (s.type === 'wall') g.killStructure(s); for (const s of g.structures) if (!s.dead) s.hp = s.maxHp * 0.4;
    for (let i = 0; i < 10; i++) g.spawn({ type: 'brute' }, g.player.pos.clone().set(4 + (i % 5) * 0.8, 0, 5 + (i >> 1) * 0.5)).state = 'inside'; g.pw.clocks[id] = 0.01; let lit = false; for (let i = 0; i < 60; i++) { g.pass(0.05); lit ||= Boolean(g.pw.lit?.[id]); } assert.ok(lit, `${id} goes off`); g.pass(2); assert.deepEqual(broken, [], id); g.abortWave(); g.hurtCore = hurt;
  });
});
