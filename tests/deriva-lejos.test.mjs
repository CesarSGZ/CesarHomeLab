// The station events past wave 1000 (control/deriva/lejos.js) and the chained mutation, played in the engine without a screen: each one does what it says,
// throws nothing and leaves the base, the speeds and the money as they should be.
import test from 'node:test';
import assert from 'node:assert/strict';
import { station, seeded } from './helpers/sin-pantalla.mjs';

const { g, M } = await station(), { EVENT_RUN, EVENT_SECS } = await import('../control/deriva/events.js'), { EVENT_ICON, hasIcon } = await import('../control/deriva/icons.js'), { TIPS } = await import('../control/deriva/glossary.js');
const FAR = M.STATION_EVENTS.filter(e => e.from > 1000), broken = [], add = g.hz.add.bind(g.hz), hurt = g.hurtCore;
g.hz.add = h => { for (const k of ['step', 'hit', 'end']) { const f = h[k]; if (f) h[k] = (...a) => { try { return f(...a); } catch (e) { broken.push(e.stack.split('\n').slice(0, 3).join(' | ')); throw e; } }; } return add(h); };
// A base of wave 1016 with forty creatures around, the reactor safe and the player where you say.
function scene({ foes = 40, at = { x: 0, z: 5 }, type = 'brute' } = {}) {
  const n = 1016, s = M.newSave(); s.wave = n - 1; s.best = n - 1; s.drip2 = 1; s.drip = 1; s.reactor = 185; s.scrap = 1e9; s.modules = Object.fromEntries(Object.keys(M.MODULES).filter(id => M.MODULES[id].unlock <= n).map(id => [id, 1])); s.seen = Object.keys(M.ENEMIES); const taken = new Set(); s.structures = [];
  for (const t of ['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket', 'medbay', 'wall']) for (let i = 0; i < 4; i++) { const q = M.freeTileNear(s, 0, 4, taken); taken.add(M.tileKey(q.x, q.z)); s.structures.push({ type: t, x: q.x, z: q.z, lvl: 60, hp: 1 }); }
  g.put(s); g.newsQ = []; g.computeFields(); g.hurtCore = () => {}; g.startWave(); g.schedule = [{ t: 1e6, type: 'moth' }]; g.spawnIdx = 0; for (const e of g.enemies) g.scene.remove(e.mesh); g.enemies = []; g.timers = []; g.hz.clear(); g.pass(0.2); const tiles = [...g.floor.values()].filter(t => g.walkable(t.x, t.z) && Math.hypot(t.x, t.z) > 5 && Math.hypot(t.x, t.z) < 13);
  for (let i = 0; i < foes; i++) { const t = tiles[(i * 7) % tiles.length], e = g.spawn({ type, hk: 30 }, g.player.pos.clone().set(t.x, 0, t.z)); e.state = 'inside'; } g.player.pos.set(at.x, 0, at.z); g.player.hp = g.playerMax(); g.player.dead = 0; return g.save;
}
const close = () => { g.abortWave(); g.hurtCore = hurt; assert.equal(g.hz.list.length, 0); assert.deepEqual(broken.splice(0), []); };

test('twelve new events between 1000 and 1500, each announced, with its icon, its tip and its wave', () => {
  assert.equal(FAR.length, 12); for (const e of FAR) { assert.ok(EVENT_RUN[e.id] && EVENT_SECS[e.id] > 15, e.id); assert.ok(hasIcon(EVENT_ICON[e.id][0]), `${e.id}: icon ${EVENT_ICON[e.id][0]}`); assert.ok(TIPS.ev[e.id]?.length > 30, `${e.id}: tip`); assert.deepEqual(M.stationEventsFor(e.from).map(x => x.id), [e.id]); assert.ok(!M.encounterFor(e.from) && !M.setPieceFor(e.from)); }
  let gap = 0, worst = 0, at = 0; for (let n = 1000; n <= 1500; n++) { gap = M.unlocksAt(n).filter(x => !x.startsWith('Reliquia')).length ? 0 : gap + 1; if (gap > worst) { worst = gap; at = n; } } assert.ok(worst < 26, `never 26 waves without something new before 1500 (${worst} at ${at})`);
  // The waves that break the rules come back past 1000: they need a wave without station events.
  const s = { ...M.newSave(), wave: 1100, drip2: 1, rules: { concierto: 1, suero: 1, bola: 1, bucle: 1, arcade: 1 } }; let n = 0; for (let w = 1001; w < 1200; w++) if (M.ruleFor(w, { ...s, wave: w - 1 })) n++; assert.ok(n >= 8, `${n} rule waves in 200`);
});
for (const ev of FAR) test(`${ev.id}: runs to its end, by itself and cut short, and breaks nothing`, async () => {
  for (const cut of [0, 7]) await seeded(ev.from + cut, () => {
    scene(); const speed = new Map(g.enemies.map(e => [e, e.speedK])), where = new Map(g.structures.map(s => [s, `${s.x},${s.z}`])), flares = g.flares.length; EVENT_RUN[ev.id](g, EVENT_SECS[ev.id]);
    for (let i = 0; i < (cut || EVENT_SECS[ev.id] + 3) * 20 && g.phase === 'wave'; i++) { g.pass(0.05); g.player.hp = Math.max(g.player.hp, g.playerMax() * 0.5); if (i === 60) g.player.yaw = 1.2; } assert.deepEqual(broken, [], ev.id); if (cut) { close(); return; }
    assert.equal(g.phase, 'wave'); for (const [s, k] of where) if (g.structures.includes(s)) assert.equal(`${s.x},${s.z}`, k, 'every piece is where you put it'); if (ev.id !== 'tregua') for (const [e, k] of speed) if (g.enemies.includes(e)) assert.equal(e.speedK, k, 'and they run as before'); assert.equal(g.flares.length, flares); close();
  });
});
test('No parpadees: whoever you look at stays still, whoever you do not runs', async () => {
  await seeded(1, () => { scene({ foes: 30 }); g.player.yaw = 0; g.godFlag = (f => k => (k === 'x' ? false : f.call(g, k)))(g.godFlag); EVENT_RUN.estatuas(g, 24); g.pass(1); const p = g.player.pos, look = e => { const x = e.pos.x - p.x, z = e.pos.z - p.z; return (x * Math.sin(g.player.yaw) + z * Math.cos(g.player.yaw)) / Math.hypot(x, z) > 0.9; }, seen = g.enemies.filter(look), not = g.enemies.filter(e => !look(e) && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) > 2); assert.ok(seen.length && not.length); g.pass(0.1); assert.ok(seen.filter(look).every(e => e.holdT > 0)); assert.ok(not.some(e => !(e.holdT > 0))); close(); });
});
test('Tregua: if nobody shoots, a third of them go home and it pays; if you shoot, they wait four seconds and come back angry', async () => {
  await seeded(2, () => { scene({ foes: 30 }); const n = g.enemies.length, money = g.save.scrap; EVENT_RUN.tregua(g, 21); g.pass(10); assert.equal(g.enemies.length, n, 'nobody dies while they sing'); g.pass(12.5); assert.ok(g.enemies.length <= n - 8, `${n} → ${g.enemies.length}`); assert.ok(g.save.scrap > money); close(); });
  await seeded(3, () => { scene({ foes: 12 }); const e = g.enemies[0], k = e.speedK; EVENT_RUN.tregua(g, 21); g.pass(3); g.player.shots = (g.player.shots || 0) + 1; g.pass(1); assert.ok(e.holdT > 0 || !g.enemies.includes(e)); g.pass(4); for (const x of g.enemies) assert.ok(x.speedK > k); close(); });
  await seeded(4, () => { scene({ foes: 12 }); EVENT_RUN.tregua(g, 21); g.pass(3); assert.ok(g.truce); g.cool.grenade = 9; g.pass(0.1); assert.ok(!g.truce, 'an ability breaks it too'); close(); });
});
test('Punto de guardado: what falls in between comes back, and what you earned stays', async () => {
  await seeded(4, () => { scene({ foes: 20 }); EVENT_RUN.guardado(g, 25); g.pass(3); const l = g.structures.filter(s => s.type !== 'wall').slice(0, 5), foes = g.enemies.slice(0, 6); for (const s of l) g.killStructure(s); const money = g.save.scrap; for (const e of foes) g.killEnemy(e, 'turret'); assert.ok(g.save.scrap >= money); const got = g.save.scrap; g.enemies.forEach(e => (e.dmg = 0)); g.pass(20.5); assert.ok(l.every(s => !s.dead && !s.build), 'the five turrets are back'); assert.ok(g.save.scrap >= got); close(); });
});
test('Los que quedaban: those who reach the reactor pay', async () => {
  await seeded(5, () => { scene({ foes: 0 }); const money = g.save.scrap; EVENT_RUN.huida(g, 36); g.pass(37); assert.ok(g.save.scrap > money, 'at least one got in'); close(); });
});
test('Encadenados: almost half of what one gets goes to the other, and nothing is lost', async () => {
  await seeded(6, () => { scene({ foes: 0 }); const at = x => g.player.pos.clone().set(x, 0, 7), a = g.spawn({ type: 'brute', mutation: 'chained', hk: 50 }, at(0)), b = g.spawn({ type: 'brute', mutation: 'chained', hk: 50 }, at(2)); for (const e of [a, b]) { e.state = 'inside'; e.armor = 0; } assert.ok(g.chained); const A = a.hp, B = b.hp, d = a.maxHp * 0.1; g.hitEnemy(a, d, 'ally'); const la = A - a.hp, lb = B - b.hp; assert.ok(la > 0 && lb > 0 && lb < la && lb > la * 0.6, `${la} ${lb}`); assert.equal(a.bond, b); g.pass(0.2); assert.ok(g.chainFx.count >= 6); b.hp = 0; g.killEnemy(b, 'turret'); const h = a.hp; g.hitEnemy(a, d, 'ally'); assert.ok(h - a.hp > la * 1.5, 'alone, it takes it all'); close(); assert.equal(g.chainFx, null); });
});
test('a turret whose own fence kills something that blows it up does not break the game', async () => {
  await seeded(7, () => { scene({ foes: 0 }); const s = g.structures.find(x => x.type === 'arc' && !x.dead); s.lvl = 60; g.stcV = (g.stcV || 0) + 1; const fence = g.fence; g.fence = q => { if (q === s && !s.dead) g.killStructure(s); }; const act = Object.getOwnPropertyDescriptor(s, 'stc'); g.pass(0.05); if (s.stc && !s.stc.evo) s.stc.evo = 'tesla'; g.pass(0.1); assert.ok(s.dead, 'its fence took it'); g.pass(0.5); g.fence = fence; close(); });
});
