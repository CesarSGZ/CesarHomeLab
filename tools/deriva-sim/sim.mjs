// DERIVA balance simulator v2: whole runs, wave by wave, for players of any skill, and careers of several runs with legacy.
//   node tools/deriva-sim/sim.mjs           prints the skill ladder (walls without and with legacy)
// A player is a set of habits: how much loot they pick up, how well they place things (share of their defence in range),
// how they split their scrap, which turrets they mix, what they research, whether they specialise robots and do missions.
import * as M from '../../control/deriva-model.js';

// Turret families: what each one is good against (hp share of swarms, normal and heavy Vítreos in the wave).
const FAMILIES = {
  single: { type: 'pulse', vs: { swarm: 1, normal: 1, heavy: 1 } },
  area: { type: 'arc', unlock: 'arco', chain: 3.2, vs: { swarm: 1, normal: 0.55, heavy: 0.25 } },
  heavy: { type: 'laser', unlock: 'laser', ramp: 2.5, vs: { swarm: 0.35, normal: 0.9, heavy: 1.6 } },
};
const DAMAGE = ['balistica', 'sobrecarga', 'resonancia', 'trascendencia', 'omega', 'eco'];
const ALL = [...DAMAGE, 'servos', 'reciclaje', 'robotica', 'ingenieria', 'blindaje', 'hangarrobots'];
const UNLOCKS = ['arco', 'laser', 'riel'];

// What a wave brings (independent of the player): cached.
const waveCache = new Map();
export function waveInfo(n) {
  if (waveCache.has(n)) return waveCache.get(n);
  const probe = M.newSave(); probe.wave = n - 1; probe.modules = { taller: 1, lab: 1, refineria: 1 };
  const hp = { swarm: 0, normal: 0, heavy: 0 }; let scrap = 0, shards = 0, tp = 0, bp = 0;
  for (const e of M.waveSchedule(n, probe)) {
    const d = M.ENEMIES[e.type], armor = Math.min(0.8, (d.armor || 0) + (e.mutation === 'armored' ? 0.3 : 0));
    const h = d.hp * M.hpScale(n) * (e.elite ? 2.5 : 1) * (e.mutation === 'shielded' ? 1.6 : 1) * (e.mutation === 'phasing' ? 1.3 : 1) / (1 - armor) * (d.boss ? M.bossHpK(n, e.type) : 1);
    const cls = d.boss || armor >= 0.3 || d.hp >= 800 ? 'heavy' : d.hp <= 60 ? 'swarm' : 'normal';
    hp[cls] += h; scrap += d.scrap * (e.elite ? 3 : 1); shards += M.killShards(e.type, n, e.elite);
    if (e.mutation === 'turretproof') tp += h; if (e.mutation === 'botproof') bp += h;
  }
  const total = hp.swarm + hp.normal + hp.heavy;
  const info = { hp: total, share: { swarm: hp.swarm / total, normal: hp.normal / total, heavy: hp.heavy / total }, scrap, shards, tp: tp / total, bp: bp / total };
  waveCache.set(n, info); return info;
}

// The best habits we know (found with optimise(); see the bottom of this file).
export const OPTIMAL = { shardUse: 1, eff: 1, inRange: 0.45, split: { reactor: 0.14, modules: 0.14, turrets: 0.47, robots: 0.25 }, mix: { single: 0.4, area: 0.3, heavy: 0.3 }, research: 'all', specs: true, missions: true, legacy: ['veterano', 'casco', 'chatarrero'] };
const WORST = { eff: 0.55, inRange: 0.16, split: { reactor: 0.03, modules: 0.02, turrets: 0.95, robots: 0 }, mix: { single: 1, area: 0, heavy: 0 }, research: 'one', specs: false, missions: false, legacy: ['veterano'] };
const lerp = (a, b, t) => a + (b - a) * t;
// A player of skill s (0 = clueless, 1 = optimal).
export function profile(s, best = OPTIMAL) {
  const mixK = s;
  return {
    s, eff: lerp(WORST.eff, best.eff, s), inRange: lerp(WORST.inRange, best.inRange, s),
    split: Object.fromEntries(Object.keys(best.split).map(k => [k, lerp(WORST.split[k], best.split[k], s)])),
    mix: Object.fromEntries(Object.keys(best.mix).map(k => [k, lerp(WORST.mix[k], best.mix[k], mixK)])),
    research: s < 0.02 ? 'one' : 'all', shardUse: Math.min(1, 0.15 + 0.85 * s), specs: s >= 0.5, missions: s * s,
    legacy: s < 0.3 ? ['veterano'] : s < 0.6 ? ['veterano', 'casco'] : ['veterano', 'casco', 'chatarrero'],
  };
}

export function simulateRun(p, perks = {}, { best = 0, cap = 3000, noWall = false } = {}) {
  const save = M.newSave(perks); save.best = best; save.modules = { taller: 1, lab: 1, refineria: 1 };
  const research = {}; save.research = research;
  if (p.research !== 'none') research.arco = 1;
  let turret = save.scrap, robots = 0, reactor = 0, modules = 0, shards = save.shards, memory = 0, adapt = null;
  const ratio = {};
  for (let n = 1; n <= cap; n++) {
    save.wave = n - 1;
    const w = waveInfo(n), mo = M.momentum(save);
    const killK = M.lootScale(n) * (1 + 0.1 * (research.reciclaje || 0)) * M.legacyK('chatarrero', perks.chatarrero) * M.relicK(save, 'scrap') * mo.loot;
    let income = (M.waveReward(n, save).scrap + w.scrap * killK) * p.eff, shardIn = (M.waveReward(n, save).shards + w.shards) * p.eff;
    if (p.missions && M.missionFor(n)) { const k = p.missions === true ? 1 : p.missions, r = M.missionReward(n, save); income += r.scrap * k; shardIn += r.shards * k; memory += Math.round(r.memory * k); }
    shardIn *= p.shardUse ?? 1;
    turret += income * p.split.turrets; robots += income * p.split.robots; reactor += income * p.split.reactor; modules += income * p.split.modules; shards += shardIn;
    while (M.reactorCost(save.reactor).scrap <= reactor) { reactor -= M.reactorCost(save.reactor).scrap; save.reactor++; }
    for (;;) {
      const id = ['lab', 'refineria', 'taller'].sort((a, b) => save.modules[a] - save.modules[b] + (a === 'lab' ? -1 : 0))[0], c = M.moduleCost(id, save.modules[id]);
      if (c.scrap > modules || c.shards > shards) break; modules -= c.scrap; shards -= c.shards; save.modules[id]++;
    }
    // Research: the expert buys whatever pays most for its price; weaker players only damage, one line or nothing.
    if (p.research !== 'none') {
      const lines = p.research === 'all' ? [...ALL, ...UNLOCKS] : p.research === 'damage' ? [...DAMAGE, 'reciclaje', 'laser'] : ['balistica'];
      for (;;) {
        let pick = null, value = 0;
        for (const id of lines) {
          const r = M.RESEARCH[id]; if (r.wave && n < r.wave) continue;
          const l = research[id] || 0; if (l >= M.researchCap(id, save.modules.lab, n)) continue;
          const c = M.researchCost(id, l); if (c > shards) continue;
          const gain = r.max === 1 ? 1 : M.MULT[id] ? Math.log(M.MULT[id]) : id === 'reciclaje' ? Math.log(1 + 0.1 / (1 + 0.1 * l)) : id === 'servos' ? Math.log(1 + 0.06 / (1 + 0.06 * l)) : id === 'ingenieria' ? 0.3 : id === 'hangarrobots' ? 0.15 * p.split.robots : 0.02;
          if (gain / c > value) { value = gain / c; pick = id; }
        }
        if (!pick) break; shards -= M.researchCost(pick, research[pick] || 0); research[pick] = (research[pick] || 0) + 1;
      }
    }
    // Robots: soldiers (assault speciality from level 5 if the player uses specialities).
    let dpsR = 0, robotPower = 0;
    if (p.split.robots > 0 && M.robotCap(save)) {
      const R = Math.min(M.robotCap(save), Math.max(0, Math.floor(robots / M.robotInvested('soldier', 1)))); let RL = 1;
      const spec = lvl => (p.specs && lvl >= M.ROBOT_SPEC_LEVEL ? 'asalto' : null);
      while (R > 0 && RL < M.robotMaxLevel(save.modules.taller) && M.robotInvested('soldier', RL + 1, spec(RL + 1)) * R <= robots) RL++;
      if (R) { const rs = M.robotStats('soldier', research, save, RL, spec(RL)); dpsR = R * rs.dmg * rs.rate * Math.min(0.8, p.inRange * 1.6); robotPower = R * M.ROBOTS.soldier.power; }
    }
    // Turrets by family: each gets its share of the budget and of the power.
    const power = Math.max(1, M.powerCap(save) - robotPower);
    let dpsT = 0; const famDps = {};
    for (const [f, F] of Object.entries(FAMILIES)) {
      const share = p.mix[f] || 0; if (!share) continue;
      const type = F.unlock && !research[F.unlock] ? 'pulse' : F.type, d = M.STRUCTURES[type];
      const K = Math.max(1, Math.min(150 * share, Math.floor((power * share) / d.power))); let L = 1;
      while (L < M.maxLevel(save) && M.invested(type, L + 1) * K <= turret * share) L++;
      const st = M.structureStats(type, L, research, save);
      const raw = K * st.dmg * st.rate * p.inRange * (type === F.type ? (F.chain || F.ramp || 1) : 1);
      const vs = type === F.type ? F.vs : FAMILIES.single.vs;
      famDps[f] = raw * (w.share.swarm * vs.swarm + w.share.normal * vs.normal + w.share.heavy * vs.heavy);
      dpsT += famDps[f];
    }
    dpsT *= 1 - 0.8 * w.tp; dpsR *= 1 - 0.8 * w.bp;
    if (adapt?.wave === n) { if (adapt.turret) dpsT *= adapt.turret; if (adapt.robot) dpsR *= adapt.robot; }
    const dpsP = M.playerDamage(save) * Math.pow(1.06, n - 1) * 6.5 * 0.5 * (0.5 + p.inRange);
    ratio[n] = (dpsT + dpsR + dpsP) / (w.hp / 90);
    adapt = M.adaptation(n, dpsT, dpsR);
    if (ratio[n] < 0.6 && !noWall) return { wall: n, memory, ratio, save };
    memory += M.memoryFor(n); save.best = Math.max(save.best, n);
  }
  return { wall: cap, memory, ratio, save };
}

export function simulateCareer(p, runs = 6, cap = 3000) {
  let perks = {}, bank = 0, best = 0; const walls = [];
  for (let i = 0; i < runs; i++) {
    const r = simulateRun(p, perks, { best, cap }); walls.push(r.wall); best = Math.max(best, r.wall - 1); bank += r.memory;
    for (;;) { const id = p.legacy.slice().sort((a, b) => M.perkCost(a, perks[a] || 0) - M.perkCost(b, perks[b] || 0))[0], c = M.perkCost(id, perks[id] || 0); if (c > bank) break; bank -= c; perks[id] = (perks[id] || 0) + 1; }
  }
  return { walls, perks };
}

// Search the habits that get furthest: scrap split and turret mix.
export function optimise(cap = 3000) {
  let best = { wall: 0 };
  for (const reactor of [0.08, 0.14, 0.2]) for (const modules of [0.08, 0.14, 0.2]) for (const robots of [0.1, 0.25, 0.35]) for (const mix of [{ single: 0.4, area: 0.3, heavy: 0.3 }, { single: 0.6, area: 0.2, heavy: 0.2 }, { single: 0.2, area: 0.4, heavy: 0.4 }, { single: 0.3, area: 0.2, heavy: 0.5 }]) {
    const split = { reactor, modules, robots, turrets: 1 - reactor - modules - robots };
    const p = { ...OPTIMAL, split, mix }, r = simulateRun(p, {}, { cap });
    if (r.wall > best.wall) best = { wall: r.wall, split, mix };
  }
  return best;
}

// The skill ladder: the skill each target wave needs (binary search on s), and how far legacy takes each.
export const LADDER = [25, 50, 100, 200, 300, 500, 1000, 1500];
export function skillFor(target, cap = 3000) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (simulateRun(profile(mid), {}, { cap }).wall >= target) hi = mid; else lo = mid; }
  return hi;
}

if (/deriva-sim.sim\.mjs$/.test(process.argv[1] || '')) {
  if (process.argv.includes('--optimise')) console.log(optimise());
  const opt = simulateRun(OPTIMAL);
  console.log(`Óptimo sin legado: oleada ${opt.wall}`);
  for (const t of LADDER) { const s = skillFor(t); const p = profile(s), r = simulateRun(p), c = simulateCareer(p, 5); console.log(`objetivo ${String(t).padStart(4)} → habilidad ${s.toFixed(3)} · sin legado ${r.wall} · con legado ${c.walls.join(' → ')}`); }
}
