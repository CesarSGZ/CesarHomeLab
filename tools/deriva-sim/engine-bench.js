// DERIVA: balance bench on the REAL engine (runs in the browser, on the local harness Temporal/deriva-dev/index.html).
// It plays real waves with a given defence and measures what really happens, to check the simulator against the game:
//   const B = await import('/Proyectos/CesarHomeLab/tools/deriva-sim/engine-bench.js');
//   await B.bench(window.game, { wave: 60, budget: 2e5, mix: { pulse: 1 }, research: {...} })
// Returns the life of the wave, how long it took, how much of it reached the reactor, what broke and the damage by type.
import * as M from '../../control/deriva-model.js';

const flush = g => { for (const t of [...g.timers]) if (t.t < 0.06) { t.done = true; try { t.fn(); } catch {} } g.timers = g.timers.filter(t => !t.done); };

// Tiles round the reactor room and its accesses: every Vítreo walking in passes there, so placement is fair for every type.
function spots(g, type, n) {
  const save = g.saveLike(), out = [];
  const tiles = [...g.floor.values()].map(t => ({ ...t, d: Math.hypot(t.x, t.z) })).filter(t => t.d >= 2.5).sort((a, b) => a.d - b.d);
  for (const t of tiles) { if (out.length >= n) break; if (M.canPlace(save, t.x, t.z, type) && !out.some(o => o.x === t.x && o.z === t.z)) { out.push(t); save.structures.push({ type, x: t.x, z: t.z, lvl: 1 }); } }
  return out;
}

export async function bench(g, cfg) {
  await new Promise(r => setTimeout(r, 0)); // let the page breathe between runs (so it can be inspected while a series runs)
  const { wave, budget, mix, research = {}, perks = {}, hatchLvl = 1, maxSecs = 240, dt = 0.05 } = cfg;
  if (g.phase === 'title') g.enterGame();
  if (g.phase !== 'build') { g.phase = 'build'; g.overlay?.(''); g.paused = false; }
  const s = g.save;
  delete s.gunGrace; delete s.legacy;
  s.wave = wave - 1; s.best = Math.max(wave - 1, 10); s.lost = false; s.tries = null; s.perks = { ...perks }; s.research = { ...research }; s.learn = cfg.learn || {}; s.adapt = null;
  s.reactor = cfg.reactor || 10; s.modules = { ...s.modules, ...(cfg.modules || { taller: 10, lab: 10, refineria: 5 }) };
  for (const x of [...g.structures]) { g.scene.remove(x.mesh); if (x.scaf) g.scene.remove(x.scaf); } g.structures = []; g.structAt?.clear?.();
  for (const r of [...g.robots]) g.scene.remove(r.mesh); g.robots = []; g.fallen = [];
  for (const h of g.hatches.values()) { h.lvl = hatchLvl; h.maxHp = M.hatchHp(hatchLvl, s.research, s.perks); h.hp = h.maxHp; h.broken = false; }
  g.fieldsDirty = true;
  // Spend the budget: each share buys as many pieces as power allows at the level its share affords.
  const wsum = Object.values(mix).reduce((t, v) => t + v, 0), placed = [];
  for (const [type, w] of Object.entries(mix)) {
    const b = (budget * w) / wsum;
    if (M.ROBOTS[type]) {
      const K = Math.max(1, Math.min(M.robotCap(s), Math.floor((M.powerCap(s) * w) / wsum / M.ROBOTS[type].power), Math.floor(b / M.ROBOTS[type].cost))); let L = 1; while (M.robotInvested(type, L + 1) * K <= b && L < 400) L++;
      const spec = cfg.specs && L >= M.ROBOT_SPEC_LEVEL ? Object.keys(M.ROBOT_SPECS[type] || {})[0] || null : null;
      for (let i = 0; i < K; i++) g.addRobot(type, new g.player.pos.constructor(Math.cos(i) * 3, 0, Math.sin(i) * 3), 'follow', 1, { lvl: L, spec });
      placed.push(`${K}× ${type} niv. ${L}`); continue;
    }
    const pw = Math.floor((M.powerCap(s) * w) / wsum / Math.max(1, M.STRUCTURES[type].power));
    const K = Math.max(1, Math.min(cfg.turrets || 40, pw, Math.floor(b / M.STRUCTURES[type].cost))); let L = 1; while (M.invested(type, L + 1) * K <= b && L < 400) L++;
    for (const t of spots(g, type, K)) g.addStructure(type, t.x, t.z, L, 1, true);
    placed.push(`${K}× ${type} niv. ${L}`);
  }
  g.coreMax = M.coreMaxHp(s); g.coreHp = 1e300; g.player.hp = 1e300; // we measure what reaches the reactor instead of losing
  let coreHits = 0; const realHurt = g.hurtCore.bind(g); g.hurtCore = (dmg, ...rest) => { coreHits += dmg; };
  for (const x of [...g.structures, ...g.robots]) { x.wdmg = 0; x.dmg = 0; }
  let killed = 0, kills = 0; const realKill = g.killEnemy.bind(g); g.killEnemy = (e, src) => { if (g.enemies.includes(e) && src !== 'god') { killed += e.maxHp; kills++; } return realKill(e, src); };
  g.startWave();
  const life = g.schedule.reduce((t, e) => t + M.ENEMIES[e.type].hp * M.hpScale(wave) * (e.elite ? 2.5 : 1) * (M.ENEMIES[e.type].boss ? M.bossHpK(wave, e.type) : 1), 0);
  let t = 0;
  while (g.phase === 'wave' && t < maxSecs) { g.update(dt); for (const x of g.timers) x.t -= dt; flush(g); t += dt; }
  g.hurtCore = realHurt; g.killEnemy = realKill;
  const byType = {}; for (const x of [...g.structures, ...g.robots]) byType[x.type] = (byType[x.type] || 0) + (x.wdmg || 0);
  const out = { wave, placed: placed.join(', '), secs: Math.round(t), cleared: g.phase !== 'wave', life, killed: killed / life, kills, left: g.enemies.length, kill: killed / t, core: coreHits / g.coreMax, lost: g.structures.filter(x => x.dead).length + '/' + g.structures.length, robotsLost: (g.fallen || []).length, hatchesBroken: [...g.hatches.values()].filter(h => h.broken).length, byType, bySource: { ...(g.bb?.dmg || {}) }, allies: (g.allies || []).length, enemiesSpawned: g.schedule.length };
  if (g.phase === 'wave') { g.spawnIdx = g.schedule.length; for (const e of [...g.enemies]) g.killEnemy(e, 'god'); for (let i = 0; i < 40 && g.phase === 'wave'; i++) { g.update(dt); for (const x of g.timers) x.t = 0; flush(g); } }
  return out;
}
