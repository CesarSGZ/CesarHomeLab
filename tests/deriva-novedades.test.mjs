// What arrived at Christmas 2026: fusion, the four pieces that do what no gun does, challenges, the last charge, turrets at your controls and waves with a rule.
// Played for real in the engine, without a screen (helpers/sin-pantalla.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { station, seeded } from './helpers/sin-pantalla.mjs';

const { g, M, errors } = await station(), PZ = await import('../control/deriva/piezas.js'), { RUN } = await import('../control/deriva/reglas.js');
const TYPES = ['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket', 'medbay'];
// Puts the equal ones of a game in squares of two by two, which is how they can be joined.
function pack() {
  const at = new Set(), free = (x, z) => !at.has(M.tileKey(x, z)) && g.floor.has(M.tileKey(x, z)) && !M.isCoreTile(x, z); for (const type of TYPES) { const l = g.structures.filter(s => s.type === type); for (let i = 0; i + 3 < l.length; i += 4) { const t = [...g.floor.values()].find(q => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => free(q.x + a, q.z + b))); if (!t) return; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b], k) => { const s = l[i + k]; s.x = t.x + a; s.z = t.z + b; s.mesh.position.set(s.x, 0, s.z); at.add(M.tileKey(s.x, s.z)); }); } }
}
// A game at wave n with four of each turret round the reactor.
function game(n, each = 4, lvl = 20) {
  const s = M.newSave(); s.wave = n - 1; s.best = n - 1; s.drip2 = 1; s.drip = 1; s.reactor = Math.round(12 + n * 0.17); s.scrap = 1e12; s.shards = 1e6; s.modules = Object.fromEntries(Object.keys(M.MODULES).filter(id => M.MODULES[id].unlock <= n).map(id => [id, 1])); s.seen = Object.keys(M.ENEMIES);
  const taken = new Set(); s.structures = []; for (const type of TYPES) for (let i = 0; i < each; i++) { const t = M.freeTileNear(s, 0, 4, taken); taken.add(M.tileKey(t.x, t.z)); s.structures.push({ type, x: t.x, z: t.z, lvl, hp: 1 }); }
  g.put(s); g.newsQ = []; g.computeFields(); return g.save;
}
const power = () => g.structures.reduce((t, s) => { const st = g.statsNow(s); return t + st.dmg * (st.rate || 0) * (st.multi || 1) * (st.missiles || 1); }, 0);

test('fusion: four equal turrets become one with the same energy, more life and more punch, and it can be undone', () => {
  game(300); pack(); const rail = g.structures.filter(s => s.type === 'rail'), hp = rail.reduce((t, s) => t + s.maxHp, 0), dps = rail.reduce((t, s) => { const st = g.statsNow(s); return t + st.dmg * st.rate; }, 0), energy = g.powerUsed(), money = g.save.scrap, n = g.structures.length;
  assert.ok(PZ.fuse(g, rail[0])); const one = g.structures.filter(s => s.type === 'rail'); assert.equal(one.length, 1); assert.equal(one[0].fu, 1); assert.equal(g.structures.length, n - 3); assert.equal(g.powerUsed(), energy); assert.equal(g.save.scrap, money); assert.ok(Math.abs(one[0].maxHp / hp - M.FUSE_HP) < 0.01);
  const st = g.statsNow(one[0]), k = st.dmg * st.rate / dps; assert.ok(Math.abs(k / M.FUSE_K - 1) < 0.05, `it hits ${k} times as hard as the four`);
  const back = M.normaliseSave(JSON.parse(JSON.stringify(g.serialise()))); assert.equal(back.structures.find(s => s.type === 'rail').fu, 1); assert.equal(M.sellValue({ type: 'rail', lvl: 20, fu: 1, hp: 1 }, back), 4 * M.sellValue({ type: 'rail', lvl: 20, hp: 1 }, back));
  assert.ok(PZ.split(g, one[0])); assert.equal(g.structures.filter(s => s.type === 'rail' && !s.fu).length, 4); assert.equal(g.powerUsed(), energy);
});
test('fusion evens the levels by charging the difference, and only opens when it should', () => {
  game(300); pack(); const l = g.structures.filter(s => s.type === 'pulse'); l[1].lvl = 10; l[1].stc = null; const c = PZ.fuseCost(l), m = g.save.scrap; assert.ok(c > 0); assert.equal(c, M.invested('pulse', 20) - M.invested('pulse', 10)); PZ.fuse(g, l[0]); assert.ok(m - g.save.scrap >= c * 0.99); assert.equal(g.structures.find(s => s.type === 'pulse').lvl, 20);
  assert.equal(M.fuseMax({ ...g.save, wave: 50, best: 50 }), 0); assert.equal(M.fuseMax({ ...g.save, wave: 150, best: 150 }), 1); assert.equal(M.fuseMax({ ...g.save, wave: 300, best: 300 }), 2); assert.equal(M.fuseMax({ ...g.save, wave: 600, best: 600 }), 3);
});
test('«fuse everything» joins the groups that are ready and nothing else', () => {
  game(700, 24); pack(); const before = power(), n = g.structures.length, r = PZ.fuseAll(g); assert.equal(r.n, n / 4); assert.equal(g.structures.length, n / 4); const k = power() / before; assert.ok(k > 1.3 && k < 1.9, `power ×${k}`);
});
test('only four that touch each other can be joined: a row or a square, and never one that is somewhere else', () => {
  game(300, 5); const l = g.structures.filter(s => s.type === 'rail'), rest = g.structures.filter(s => s.type !== 'rail'); g.structures = l; const put = at => at.forEach(([x, z], i) => { l[i].x = x; l[i].z = z; });
  put([[3, 5], [4, 5], [5, 5], [9, 9], [-9, 9]]); assert.equal(PZ.mates(g, l[0]).length, 0, 'three in a row and one far away'); assert.equal(PZ.fuse(g, l[0], true), false); assert.equal(PZ.fuseAll(g).n, 0); assert.equal(g.structures.length, 5);
  put([[3, 5], [4, 5], [5, 5], [5, 6], [-9, 9]]); assert.equal(PZ.mates(g, l[0]).length, 0, 'an L is not enough'); put([[3, 5], [4, 6], [5, 5], [6, 6], [-9, 9]]); assert.equal(PZ.mates(g, l[0]).length, 0, 'corners do not touch');
  put([[3, 5], [4, 5], [5, 5], [6, 5], [-9, 9]]); assert.equal(PZ.mates(g, l[2]).length, 3, 'a row'); put([[3, 5], [3, 6], [3, 7], [3, 8], [-9, 9]]); assert.equal(PZ.mates(g, l[3]).length, 3, 'a column');
  put([[3, 5], [4, 5], [3, 6], [4, 6], [-9, 9]]); assert.equal(PZ.mates(g, l[1]).length, 3, 'a square'); const far = l[4]; assert.ok(PZ.fuse(g, l[0], true)); assert.deepEqual(new Set(g.structures), new Set([l[0], far])); assert.equal(l[0].fu, 1); g.structures = [...rest]; g.abortWave();
});
test('what helps, helps more once it is joined, and the panel says what adds up and what does not', () => {
  game(300); const st = (t, fu) => M.structureStats(t, 10, {}, null, fu); for (const t of ['beacon', 'shield', 'medbay', 'amplifier']) assert.ok(Math.abs(st(t, 1).range / st(t, 0).range - 2) < 1e-9, t);
  assert.ok(st('beacon', 1).rateBoost > st('beacon', 0).rateBoost && st('amplifier', 1).boost > st('amplifier', 0).boost && st('medbay', 1).heal > st('medbay', 0).heal); assert.ok(M.shieldK(1) < M.shieldK(0));
  g.solarOff = 0; const R = M.STRUCTURES.shield.range; g.shields = [{ x: 0, z: 0, fu: 0 }]; assert.equal(g.shielded(1, 0), 0.5); assert.equal(g.shielded(R + 1, 0), 1); g.shields = [{ x: 0, z: 0, fu: 1 }, { x: 0, z: 0, fu: 0 }]; assert.equal(g.shielded(R + 1, 0), M.shieldK(1)); g.shields = null;
  const gun = g.structures.find(s => s.type === 'rail'); g.structures = [gun, { type: 'beacon', x: gun.x + 1, z: gun.z, lvl: 3, hp: 1 }, { type: 'beacon', x: gun.x, z: gun.z + 1, lvl: 3, hp: 1 }, { type: 'amplifier', x: gun.x - 1, z: gun.z, lvl: 1, hp: 1 }, { type: 'amplifier', x: gun.x, z: gun.z - 1, lvl: 1, hp: 1 }];
  g.boostMap(); assert.ok(Math.abs(gun.rateK - (1 + M.structureStats('beacon', 3).rateBoost)) < 1e-9, 'the best beacon only'); assert.ok(Math.abs(gun.boostK - 1.8) < 1e-9, 'both amplifiers'); const h = PZ.helpHtml(g, gun); assert.match(h, /solo cuenta la mejor/); assert.match(h, /80 % de daño/); for (const t of M.FUSABLE) assert.match(PZ.fuseTable(g, { type: t, lvl: 5, fu: 0 }), /Mk II/);
});
test('robots are shared out by kind over the big rooms only', () => {
  const s = game(300); s.robots = []; for (const [type, n] of [['soldier', 17], ['mechanic', 9], ['bastion', 5], ['sniper', 8]]) if (M.ROBOTS[type]) for (let i = 0; i < n; i++) s.robots.push({ type, x: 0, z: 4, mode: 'follow', hp: 1, lvl: 1 + i, spec: null, zone: null }); g.put(M.normaliseSave(JSON.parse(JSON.stringify(s)))); g.newsQ = []; g.computeFields(); g.spreadRobots();
  const rooms = g.bigZones(), spread = f => { const c = rooms.map(z => g.robots.filter(r => r.zone === z && f(r)).length); return Math.max(...c) - Math.min(...c); }; assert.ok(rooms.length > 3); for (const r of g.robots) { assert.equal(r.mode, 'patrol'); assert.ok(M.AREAS[r.zone].wide, r.zone); assert.equal(g.zoneOf(r.post.x, r.post.z), r.zone); }
  for (const t of new Set(g.robots.map(r => r.type))) assert.ok(spread(r => r.type === t) <= 1, t); assert.ok(spread(() => true) <= 1, 'and the same in all');
});
test('the Bitácora explains fusion and the cubs, and finds them by the words people use', async () => {
  const G = await import('../control/deriva/glossary.js'), s = game(300); s.drip3 = 1; const l = G.glossary(s).entries, plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), find = q => l.filter(e => plain(`${e.name} ${e.what} ${e.todo} ${e.keys || ''}`).includes(q)).map(e => e.id);
  for (const [q, id] of [['fusionar', 'fusion'], ['fusion', 'fusion'], ['mascota', 'pets'], ['jaula', 'pets'], ['baliza', 'stack'], ['renacer', 'falling'], ['escudo', 'shieldp']]) assert.ok(find(q).includes(id), q); for (const [, id] of G.HOT) assert.ok(l.some(e => e.id === id), id); g.logView = 'glos'; g.openPanel('bitacora'); g.openPanel('corral'); g.openPanel('station'); g.openPanel(null);
});
test('belts, trapdoors, cranes and speakers do their job in a real wave, and belts and trapdoors are walked over', async () => {
  game(140, 6, 26); const spots = []; for (let i = 0; i < 6; i++) { const t = g.flowTileNear(0, 0, 4 + i * 0.7); if (t && M.canPlace(g.saveLike(), t.x, t.z, 'belt') && !spots.some(q => q.x === t.x && q.z === t.z)) { spots.push(t); g.addStructure(['trap', 'crane', 'speaker', 'belt'][i % 4], t.x, t.z, 26, 1, true); g.computeFields(); } }
  const belt = g.structures.find(s => s.type === 'belt'); if (belt) assert.ok(!g.structAt.has(M.tileKey(belt.x, belt.z)), 'a belt does not block the way');
  const held = new Set(); await seeded(4, () => { g.startWave(); for (let i = 0; i < 1600 && g.phase === 'wave'; i++) { g.pass(0.05); for (const s of g.structures) if (s.grab) held.add(s.type); } }); assert.ok(held.size > 0, 'something was grabbed'); assert.ok(g.structures.some(s => s.type === 'speaker' && s.wdmg > 0) || !g.structures.some(s => s.type === 'speaker')); g.abortWave();
});
test('every wave has its challenge except the boss ones, and each kind can be won or lost', () => {
  const s = game(200), kinds = new Set(); for (let n = 26; n < 200; n++) { const c = M.challengeFor(n, { ...s, wave: n - 1 }, [{ t: 60 }]); if (!M.plainWave(n)) assert.equal(c, null, `wave ${n}`); else { assert.ok(c.text && c.name); kinds.add(c.id); } } assert.deepEqual([...kinds].sort(), Object.keys(M.CHALLENGES).sort());
  assert.ok(M.challengePay(100, s, 8) > M.challengePay(100, s, 1)); g.save.reto = { s: 4, best: 4, won: 4 }; g.retos.c = { id: 'pie', k: 0, name: 'x', text: 'x' }; g.retos.state = 'live'; const sh = g.save.shards; g.retos.won(100); assert.equal(g.save.reto.s, 5); assert.ok(g.save.shards > sh);
  g.retos.c = { id: 'manos', k: 0, name: 'x', text: 'x' }; g.retos.state = 'live'; g.retos.used1(); g.retos.won(101); assert.equal(g.save.reto.s, 0); assert.equal(M.normaliseSave(JSON.parse(JSON.stringify(g.save))).reto.best, 5);
});
test('kills, abilities and defeats reach the challenge and the rule of the wave', async () => {
  game(107, 6, 34); await seeded(3, () => { g.startWave(); g.rules.end(false); g.rules.id = 'arcade'; g.rules.run = RUN.arcade(g); g.retos.c = { id: 'racha', k: 3, name: 'x', text: 'x' }; g.retos.state = 'live'; for (let i = 0; i < 1600 && g.phase === 'wave' && g.retos.state === 'live'; i++) g.pass(0.05); }); assert.equal(g.retos.state, 'ok', 'a streak of three kills counts'); assert.ok(g.rules.run.score > 0, 'kills give points');
  g.retos.c = { id: 'manos', k: 0, name: 'x', text: 'x' }; g.retos.state = 'live'; g.cool.grenade = 0; g.player.dead = 0; g.spawn({ type: 'brute' }, g.player.pos.clone().add({ x: 2, y: 0, z: 0 })).state = 'inside'; g.useAbility('grenade'); assert.equal(g.retos.state, 'no', 'using an ability is noticed');
  g.save.reto = { s: 3, best: 3, won: 3 }; g.fail(); assert.equal(g.save.reto.s, 0); assert.equal(g.rules.run, null); assert.equal(g.pixel, 1); g.abortWave();
});
test('a capsule always holds something', () => { const s = game(120); for (const r of [0.1, 0.5, 0.9]) assert.ok(M.openCapsule(s, g.structures, () => r).text); });
test('the last charge: when few are left they all run for the reactor and the wave does not drag on', async () => {
  for (const seed of [4, 9]) { game(130, 8, 42); let rush = false; await seeded(seed, () => { g.startWave(); for (let i = 0; i < 4000 && g.phase === 'wave'; i++) { g.pass(0.05); rush ||= !!g.retos.rush; } }); const last = g.schedule.at(-1).t, tail = g.waveT - last; assert.equal(g.phase, 'build', 'the wave is won'); assert.ok(rush, 'they charged'); assert.ok(tail > 0 && tail < 45, `it ended ${tail.toFixed(0)} s after the last one came in`); }
});
test('at the controls: every kind of turret hits harder with you inside than your weapon, and you come out in one piece', async () => {
  for (const type of ['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket']) await seeded(7, () => {
    game(120, 5, 24); g.startWave(); g.pass(3); const s = g.structures.find(x => x.type === type), p = g.player; for (const e of [...g.enemies]) g.scene.remove(e.mesh); g.enemies = []; for (let i = 0; i < 6; i++) g.spawn({ type: 'brute' }, g.player.pos.clone().set(s.x + 2.5 + i * 0.3, 0, s.z + 0.2)); for (const e of g.enemies) { e.hp = e.maxHp = 1e30; e.state = 'inside'; e.speedK = 0; e.armor = 0; e.dmg = 0; } // they only take: six blows at once can break the turret and throw you out half way
    g.spawnIdx = g.schedule.length; assert.ok(g.gunner.enter(s), type); g.hoverTile = () => ({ x: s.x + 3, z: s.z, point: { x: s.x + 2.8, z: s.z + 0.2 } }); const d0 = g.bb.dmg.player; let secs = 0; for (let i = 0; i < 120; i++) { s.hp = s.maxHp; g.coreHp = g.coreMax; g.gunner.down = !['rail', 'rocket'].includes(type) || i % 24 < 19; g.pass(0.05); secs += 0.05; } assert.ok(g.gunner.on, `${type}: still at the controls`); const k = (g.bb.dmg.player - d0) / secs / g.rifleDps(); assert.ok(k > 1.2, `${type}: ×${k.toFixed(2)} your weapon`);
    g.gunner.exit(); delete g.hoverTile; assert.ok(!g.solidAround(p.pos.x, p.pos.z, 0.2), `${type}: out on free floor`); assert.ok(p.mesh.visible); g.abortWave();
  });
});
test('waves with a rule: announced, five kinds, and the game is as it was when they end', async () => {
  const s = game(60), seen = new Set(); for (let n = 59; n < 400; n++) { const r = M.ruleFor(n, { ...s, wave: n - 1, rules: Object.fromEntries([...seen].map(id => [id, 1])) }); if (r) { seen.add(r.id); assert.ok(M.plainWave(n)); } } assert.deepEqual([...seen].sort(), Object.keys(M.RULES).sort());
  for (const id of Object.keys(RUN)) await seeded(2, () => { game(150, 6, 28); g.startWave(); g.pass(4); g.rules.end(false); g.rules.id = id; g.rules.run = RUN[id](g); if (id === 'suero') g.giant = { t: 3, k: 0, step: 0 }; g.pass(24); g.cleanupWave(); g.rules.end(false); assert.equal(g.beatSpeed, 1, id); assert.equal(g.hopY, 0, id); assert.equal(g.giant, null, id); assert.equal(g.pixel, 1, id); g.abortWave(); });
});
test('old saves get the new things little by little, and lose nothing', () => {
  const old = { ...M.newSave(), wave: 299, best: 299 }; delete old.drip2; const s = M.normaliseSave(JSON.parse(JSON.stringify(old))); assert.equal(s.drip2, 300); const at = M.DRIP.filter(d => d.gen === 2).map(d => M.opensAt(s, d.id)).sort((a, b) => a - b); assert.ok(at[0] >= 300 && at.at(-1) <= 345); assert.ok(new Set(at).size >= 9, 'not all at once');
  assert.equal(M.normaliseSave(JSON.parse(JSON.stringify(s))).drip2, 300);
});
test('nothing complained', () => assert.deepEqual(errors, []));
