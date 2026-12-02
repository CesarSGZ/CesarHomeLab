// DERIVA balance simulator: whole runs, wave by wave, for three kinds of player, and careers of several runs
// spending the legacy in between. Used by tests/deriva.test.mjs («balance») and runnable by hand:
//   node tools/deriva-sim/sim.mjs        (prints the walls of each career)
import * as M from '../../control/deriva-model.js';

// How each kind of player plays: where the scrap goes, how much of the loot they actually get, what they research.
export const STRATEGIES = {
  expert: { name: 'Experto', eff: 1, split: { reactor: 0.15, modules: 0.12, turrets: 0.48, robots: 0.25 }, research: 'all', legacy: ['veterano', 'casco', 'chatarrero'] },
  average: { name: 'Normal', eff: 0.85, split: { reactor: 0.1, modules: 0.08, turrets: 0.67, robots: 0.15 }, research: 'damage', legacy: ['veterano', 'casco'] },
  bad: { name: 'Malo', eff: 0.7, split: { reactor: 0.05, modules: 0.04, turrets: 0.91, robots: 0 }, research: 'one', legacy: ['veterano'] },
};
const DAMAGE = ['balistica', 'sobrecarga', 'resonancia', 'trascendencia', 'omega', 'eco'];
const ALL = [...DAMAGE, 'servos', 'reciclaje', 'robotica', 'ingenieria', 'blindaje'];

// What a wave brings does not depend on the player: cache it.
const waveCache = new Map();
function waveInfo(n) {
  if (waveCache.has(n)) return waveCache.get(n);
  const probe = M.newSave(); probe.wave = n - 1; probe.modules = { taller: 1, lab: 1, refineria: 1 };
  let hp = 0, scrap = 0, shards = 0, tp = 0, bp = 0, count = 0;
  for (const e of M.waveSchedule(n, probe)) {
    const d = M.ENEMIES[e.type], h = d.hp * M.hpScale(n) * (e.elite ? 2.5 : 1) * (e.mutation === 'shielded' ? 1.6 : 1) / (1 - Math.min(0.8, (d.armor || 0) + (e.mutation === 'armored' ? 0.3 : 0))) * (d.boss ? M.bossK(n) : 1);
    hp += h; count++; scrap += d.scrap * (e.elite ? 3 : 1); shards += M.killShards(e.type, n, e.elite);
    if (e.mutation === 'turretproof') tp += h; if (e.mutation === 'botproof') bp += h;
  }
  const info = { hp, scrap, shards, tp: hp ? tp / hp : 0, bp: hp ? bp / hp : 0, count };
  waveCache.set(n, info); return info;
}

// One run. Returns the wall (first wave the defence clearly cannot hold), the memories earned and the ratio per wave.
export function simulateRun(kind, perks = {}, { best = 0, cap = 2000 } = {}) {
  const S = STRATEGIES[kind], save = M.newSave(perks); save.best = best; save.modules = { taller: 1, lab: 1, refineria: 1 };
  const research = {}; save.research = research;
  let turrets = save.scrap, robots = 0, reactor = 0, modules = 0, shards = save.shards, memory = 0, adapt = null;
  const ratio = {};
  for (let n = 1; n <= cap; n++) {
    save.wave = n - 1;
    const w = waveInfo(n), mo = M.momentum(save);
    const killK = M.lootScale(n) * (1 + 0.1 * (research.reciclaje || 0)) * Math.pow(1.05, perks.chatarrero || 0) * M.relicK(save, 'scrap') * mo.loot;
    const income = (M.waveReward(n, save).scrap + w.scrap * killK) * S.eff;
    turrets += income * S.split.turrets; robots += income * S.split.robots; reactor += income * S.split.reactor; modules += income * S.split.modules;
    shards += (M.waveReward(n, save).shards + w.shards) * S.eff;
    while (M.reactorCost(save.reactor).scrap <= reactor) { reactor -= M.reactorCost(save.reactor).scrap; save.reactor++; }
    for (;;) { // modules: lab first (research), then refinery (economy), then workshop (robots)
      const id = ['lab', 'refineria', 'taller'].sort((a, b) => save.modules[a] - save.modules[b] + (a === 'lab' ? -1 : 0))[0], c = M.moduleCost(id, save.modules[id]);
      if (c.scrap > modules || c.shards > shards) break; modules -= c.scrap; shards -= c.shards; save.modules[id]++;
    }
    const lines = S.research === 'all' ? ALL : S.research === 'damage' ? [...DAMAGE, 'reciclaje'] : ['balistica'];
    for (;;) {
      let pick = null, value = 0;
      for (const id of lines) {
        const r = M.RESEARCH[id]; if (r.wave && n < r.wave) continue;
        const l = research[id] || 0; if (l >= M.researchCap(id, save.modules.lab, n)) continue;
        const c = M.researchCost(id, l); if (c > shards) continue;
        const gain = M.MULT[id] ? Math.log(M.MULT[id]) : id === 'reciclaje' ? Math.log(1 + 0.1 / (1 + 0.1 * l)) : id === 'servos' ? Math.log(1 + 0.06 / (1 + 0.06 * l)) : id === 'ingenieria' ? 0.3 : 0.02;
        if (gain / c > value) { value = gain / c; pick = id; }
      }
      if (!pick) break; shards -= M.researchCost(pick, research[pick] || 0); research[pick] = (research[pick] || 0) + 1;
    }
    // Robots: as many soldiers as the cap and budget allow, at the best level the budget allows.
    let R = 0, RL = 1;
    if (S.split.robots > 0) {
      const cap = M.robotCap(save); R = Math.min(cap, Math.max(0, Math.floor(robots / M.robotInvested('soldier', 1))));
      while (R > 0 && RL < M.robotMaxLevel(save.modules.taller) && M.robotInvested('soldier', RL + 1) * R <= robots) RL++;
    }
    const power = M.powerCap(save) - R * M.ROBOTS.soldier.power, K = Math.max(1, Math.min(80, Math.floor(power / M.STRUCTURES.pulse.power)));
    let L = 1; while (L < M.maxLevel(save) && M.invested('pulse', L + 1) * K <= turrets) L++;
    const st = M.structureStats('pulse', L, research, save), rs = R ? M.robotStats('soldier', research, save, RL) : null;
    let dpsT = K * st.dmg * st.rate * 0.35 * (1 - 0.8 * w.tp), dpsR = R ? R * rs.dmg * rs.rate * 0.6 * (1 - 0.8 * w.bp) : 0;
    if (adapt?.wave === n) { if (adapt.turret) dpsT *= adapt.turret; if (adapt.robot) dpsR *= adapt.robot; }
    const dpsP = M.playerDamage(save) * Math.pow(1.06, n - 1) * 6.5 * 0.5;
    ratio[n] = (dpsT + dpsR + dpsP) / (w.hp / 90);
    adapt = M.adaptation(n, dpsT, dpsR);
    if (ratio[n] < 0.6) return { wall: n, memory, ratio, save };
    memory += M.memoryFor(n); save.best = Math.max(save.best, n);
  }
  return { wall: cap, memory, ratio, save };
}

// Several runs in a row, spending every memory on the cheapest legacy perk this kind of player cares about.
export function simulateCareer(kind, runs = 8, cap = 2000) {
  const S = STRATEGIES[kind]; let perks = {}, bank = 0, best = 0; const walls = [];
  for (let i = 0; i < runs; i++) {
    const r = simulateRun(kind, perks, { best, cap }); walls.push(r.wall); best = Math.max(best, r.wall - 1); bank += r.memory;
    for (;;) { const id = S.legacy.slice().sort((a, b) => M.perkCost(a, perks[a] || 0) - M.perkCost(b, perks[b] || 0))[0], c = M.perkCost(id, perks[id] || 0); if (c > bank) break; bank -= c; perks[id] = (perks[id] || 0) + 1; }
  }
  return { walls, perks };
}

if (/deriva-sim.sim\.mjs$/.test(process.argv[1] || '')) {
  for (const kind of Object.keys(STRATEGIES)) {
    const first = simulateRun(kind);
    const sample = [10, 25, 50, 75, 100, 125, 150].filter(n => first.ratio[n] !== undefined).map(n => `${n}:${first.ratio[n].toFixed(2)}`).join(' ');
    const c = simulateCareer(kind, 10);
    console.log(`${STRATEGIES[kind].name.padEnd(8)} sin legado se atasca en ${first.wall} (${sample})\n         carrera: ${c.walls.join(' → ')}`);
  }
}
