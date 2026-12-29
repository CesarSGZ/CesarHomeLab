// DERIVA balance simulator v3: whole runs, wave by wave, for players of any skill, and careers of several runs with legacy.
//   node tools/deriva-sim/sim.mjs              prints the skill ladder (walls without and with legacy)
//   node tools/deriva-sim/sim.mjs --optimise   searches the best long-term habits of the optimal player first
//
// What a wave asks for (waveInfo): how much life comes as swarms, normal and heavy Vítreos, how much of it is invisible
// (needs focos), reflects turret or robot fire, breaks turrets, hunts robots or switches things off, and how hard it hits.
// What the player has: every turret, every robot (with specialities), support towers (balizas, amplificadores, escudos,
// torres de reparación), the rifle and the economy (loot picked up, missions, refinery, research, legacy).
// A fight costs: Vítreos break things during the wave (less with mechanics, medbays, shields and bastions that draw fire),
// broken things fire less, and repairs are paid in scrap.
//
// Selling returns everything you invested (minus what is broken), so a good player rebuilds the defence for what is coming:
// the optimal player reads the next-wave card and re-splits the whole defence every wave (local search on the mix).
// A player of skill s blends the clueless habits (only pulse turrets, nothing else) with that best answer, and is worse
// at everything else too: loot, placement, focos, missions, research and specialities.
// M.edge (29-12-2026) is left out on purpose: it is what real games have over this simulator, which plays no fusion, equipment, trophies, cubs nor
// challenges. How hard the game is with it is measured in the engine: partida.mjs with the games of the day, with and without --fusion 1.
import * as M from '../../control/deriva-model.js';

// ---------- What each piece is good at ----------
// vs: damage efficiency against [swarm, normal, heavy] life. k: extra hits per shot (chains, cones, drones, missiles…).
const TURRETS = {
  pulse: { vs: [1, 1, 0.8], k: 1 },
  flame: { r: 'lanzallamas', vs: [2.6, 1.3, 0.45], k: 0.53 },          // k values calibrated against the real engine (engine-bench.js)
  arc: { r: 'arco', vs: [3, 1.6, 0.4], k: 2.0, slow: 0.35 },
  mortar: { r: 'mortero', vs: [2.6, 1.5, 0.6], k: 0.22 },
  laser: { r: 'laser', vs: [0.04, 0.25, 10.5], k: 1.5, spHeavy: 3.5 }, // heavy ×3 since December 2026 (it hunts tanks: M.isTank, LASER_TANK_K), not milestone bosses
  rail: { r: 'riel', vs: [1.5, 1.6, 1.5], k: 1.2 },
  rocket: { r: 'cohetes', vs: [2.4, 2, 1.3], k: 4 },
};
const ROBOT_TYPES = {
  soldier: { vs: [0.6, 0.6, 0.5], spec: 'asalto' },
  sniper: { r: 'tirador', vs: [0.3, 1, 2.2], spec: 'perforante' },
  swarm: { r: 'enjambre', vs: [2.2, 1, 0.5], spec: 'avispero' },
  bastion: { r: 'bastion', vs: [1.5, 1, 0.6], spec: 'muralla', taunt: 1 },
  titan: { r: 'titan', vs: [2.2, 1.6, 1], spec: 'tormenta', taunt: 2 },
  halcon: { r: 'halcon', vs: [2, 2, 1.6], k: 3, spec: null },
  mechanic: { vs: [0, 0, 0], spec: 'veloz', heals: true },
};
const SUPPORT = { beacon: 'balizas', amplifier: 'amplificador', shield: 'escudo', medbay: 'nanoreparacion' };
// Passive defence: reinforced hatches and barricades hold the ground Vítreos where your turrets reach them.
const PASSIVE = { hatch: 'hatch', wall: 'wall' };
export const WALL_CAP = 80;
const OPTIONS = [...Object.keys(TURRETS).map(id => ({ id, kind: 'turret' })), ...Object.keys(ROBOT_TYPES).map(id => ({ id, kind: 'robot' })), ...Object.keys(SUPPORT).map(id => ({ id, kind: 'support' })), ...Object.keys(PASSIVE).map(id => ({ id, kind: 'passive' }))];
const DAMAGE = ['balistica', 'calibre', 'sobrecarga', 'resonancia', 'trascendencia', 'omega', 'eco', 'explosivos'];
const ALL = [...DAMAGE, 'servos', 'reciclaje', 'robotica', 'ingenieria', 'blindaje', 'hangarrobots', 'autorreparacion', 'reconstruccion', 'actuadores', 'sincronia', 'escuadrones', 'hidroponia', 'mineria', 'prensa', 'gatillo', 'abanico', 'explosiva', 'perforante', 'rebote', 'cargado', 'coraza', 'sifon', 'muralla', 'espinas', 'electrica', 'trampa', ...Object.keys(M.FAMILY)];
const RIFLE = new Set(['gatillo', 'abanico', 'explosiva', 'perforante', 'rebote', 'cargado']);
const UNLOCKS = [...new Set([...Object.values(M.EVOLUTIONS).map(e => e.research), ...Object.values(TURRETS).map(t => t.r), ...Object.values(ROBOT_TYPES).map(t => t.r), ...Object.values(SUPPORT)].filter(Boolean))];
const CLS = ['swarm', 'normal', 'heavy'];
// The evolutions (M.EVOLUTIONS): structureStats already counts their damage; here, the extra ones each shot reaches, and how much of
// what is being shot at carries their weakness (brittle, marked, crushed), by how many there are and how well they are placed.
const evoHits = { pulse: 2.4, arc: 1.8 };
const weakness = (units, save, p) => { let k = 1; for (const [id, e] of Object.entries(M.EVOLUTIONS)) if (e.vuln && units[id] && M.evolved(id, save.research)) k *= 1 + e.vuln * Math.min(1, units[id].K / 8) * (0.35 + 0.55 * p.place); return k; };
// How much of what is attacking reaches your things during a wave (calibrated: without repairs, mid waves hurt).
export const EXPOSURE = 0.01;
export const REPAIR_EFF = +(process.env.REPAIR_EFF || 0.3);
export const SQUEEZE_HITS = +(process.env.SQUEEZE_HITS || 0.6);

// ---------- What a wave brings (independent of the player): cached ----------
const waveCache = new Map();
export function waveInfo(n) {
  if (waveCache.has(n)) return waveCache.get(n);
  const probe = M.newSave(); probe.wave = n - 1; probe.modules = { taller: 1, lab: 1, refineria: 1 };
  const sb = M.soloBossFor(n); if (sb) probe.noSolo = true; // a solo wave: the wave it replaces gives its life and loot
  const hp = { swarm: 0, normal: 0, heavy: 0 }; let scrap = 0, shards = 0, tp = 0, bp = 0, stealth = 0, mirror = 0, breaks = 0, hunts = 0, off = 0, press = 0, groundHp = 0, groundPress = 0, mh = 0, jam = 0;
  for (const e of M.waveSchedule(n, probe)) {
    const d = M.ENEMIES[e.type], armor = Math.min(0.8, (d.armor || 0) + (e.mutation === 'armored' ? 0.3 : 0));
    const hk = e.hk || 1, h = (d.splits ? 1.4 : 1) * (d.shieldaura ? 2.2 : 1) * (d.anomaly ? 1.3 : 1) * d.hp * M.hpScale(n) / M.edge(n).hp * hk * (e.elite ? 2.5 : 1) * (e.mutation === 'shielded' ? 1.6 : 1) * (e.mutation === 'phasing' ? 1.3 : 1) / (1 - armor) * (d.boss ? M.bossHpK(n, e.type) * M.bossEvoK(e.type, n) : 1);
    const cls = d.boss || armor >= 0.3 || d.hp >= 800 ? 'heavy' : d.hp <= 60 ? 'swarm' : 'normal';
    hp[cls] += h; scrap += d.scrap * hk * (e.elite ? 3 : 1); shards += M.killShards(e.type, n, e.elite) * hk;
    if (e.mutation === 'turretproof') tp += h; if (e.mutation === 'botproof') bp += h;
    if (d.stalker) stealth += h; if (d.mirror) mirror += h;
    if (d.sapper || d.breaker || d.shredder) breaks += h; if (d.robothunter) hunts += h; if (d.mechhunter) mh += h; if (d.jammer) jam += h;
    if (d.emp || d.disruptor || d.freezer || d.blackout) off += h;
    const pr = (d.dmg || 0) * (d.rate || 1) * M.dmgScale(n) / M.edge(n).dmg * (e.elite ? 1.4 : 1) * (d.boss ? M.bossK(n) : 1) * (e.mutation === 'volatile' ? 1.3 : 1) * hk; press += pr;
    if (!d.air && !d.drill && e.breach !== 'rift') { groundHp += h; groundPress += pr; }
  }
  // Milestone set piece (M.setPieceFor): a boss worth `life` × the wave's life on top, and attacks that press harder (and,
  // aimed at your defences, break more) while it lasts.
  // Station events: extra pressure, fire lost, losses (M.STATION_EVENTS[].sim); a variant after 1000 is a tougher share of one kind.
  let evOff = 0, evLoss = 0; for (const ev of M.stationEventsFor(n)) { press *= 1 + (ev.sim.press || 0); evOff += ev.sim.off || 0; evLoss += ev.sim.loss || 0; }
  if (M.variantFor(n)) { hp.heavy *= 1.15; hp.normal *= 1.15; }
  const sp = M.setPieceFor(n);
  // El Peregrino alone: one heavy target worth `life` × that life, that breaks what is round it and walks to the reactor
  // (nothing holds it, no leaks to stop: what matters is how long you keep it in your fire, see the chill in evalWave).
  if (sb) {
    const all = hp.swarm + hp.normal + hp.heavy, info = { spHeavy: 1, hp: all * sb.life * SOLO_FOCUS, share: [0, 0, 1], scrap, shards, tp: 0, bp: 0, stealth: 0, mirror: 0, breaks: 1, hunts: 0, off: 0, press: press * sb.press, mh: 0, jam: 0, irr: false, evOff: 0, evLoss: 0, ground: 1, groundPress: 1, solo: sb };
    waveCache.set(n, info); return info;
  }
  let spHp = 0; if (sp) { const all = hp.swarm + hp.normal + hp.heavy; spHp = all * sp.life * SP_FOCUS * (sp.eater ? 3 : 1); hp.heavy += spHp; breaks += spHp; press *= 1 + sp.press; }
  const total = hp.swarm + hp.normal + hp.heavy;
  const info = { spHeavy: hp.heavy ? spHp / hp.heavy : 0, hp: total, share: [hp.swarm / total, hp.normal / total, hp.heavy / total], scrap, shards, tp: tp / total, bp: bp / total,
    stealth: stealth / total, mirror: mirror / total, breaks: breaks / total, hunts: hunts / total, off: off / total, press, mh: mh / total, jam: jam / total, irr: Boolean(M.irruptionFor(n) || sp?.eater), // the one that eats a zone costs what an irruption does
     evOff, evLoss, ground: groundHp / total, groundPress: press ? groundPress / press : 0 };
  waveCache.set(n, info); return info;
}

const SOLO_REF = 5;
// A milestone boss is a race against the reactor (M.HEART_CORE) and gets little of the area damage, though not alone like El Peregrino.
var SP_FOCUS = 2;
// A single target gets none of what splash, pierce and chains do against a horde: on the engine Sepress's defence does ~1/60 of
// its horde damage to El Peregrino (Temporal/deriva-dev, December 2026). The simulator's classes do not see that, so it is here.
const SOLO_FOCUS = 8; // fitted with field-bench.js (December 2026): a single target takes far more than the simulator used to think (87)
// ---------- Habits ----------
// The optimal player's long-term habits (scrap split between permanent upgrades and the defence), found with optimise().
export const OPTIMAL = { eff: 1, place: 1, lamps: 1, split: { reactor: 0.14, modules: 0.14 }, research: 'all', shardUse: 1, specs: true, missions: 1, search: 1, legacy: ['veterano', 'casco', 'chatarrero'] };
const WORST = { eff: 0.55, place: 0.3, lamps: 0, split: { reactor: 0.03, modules: 0.02 }, research: 'one', shardUse: 0.15, specs: false, missions: 0, search: 0, legacy: ['veterano', 'casco'] };
const WORST_MIX = { pulse: 1 };
const lerp = (a, b, t) => a + (b - a) * t;
// A player of skill s (0 = clueless, 1 = optimal).
export function profile(s, best = OPTIMAL) {
  return {
    s, eff: lerp(WORST.eff, best.eff, s), place: lerp(WORST.place, best.place, s), lamps: Math.min(1, s * 2),
    split: { reactor: lerp(WORST.split.reactor, best.split.reactor, s), modules: lerp(WORST.split.modules, best.split.modules, s) },
    research: s < 0.02 ? 'one' : 'all', shardUse: lerp(WORST.shardUse, best.shardUse, s), specs: s >= 0.5, missions: s * s, search: s,
    legacy: s < 0.6 ? ['veterano', 'casco'] : ['veterano', 'casco', 'chatarrero'],
  };
}

// ---------- One wave: what a given split of the defence achieves ----------
// Closed forms of the upgrade costs: the level you can reach with a budget per piece.
const turretLevel = (type, per, max) => { const c = M.STRUCTURES[type].cost; if (per < c) return 0; return Math.max(1, Math.min(max, 1 + Math.floor(Math.log(1 + ((per / c - 1) * 0.7) / 1.2) / Math.log(1.7)))); };
const robotLevel = (type, per, max, spec) => { const c = M.ROBOTS[type].cost, sc = spec ? M.robotSpecCost(type) : 0; if (per < c) return 0; const L = 1 + Math.floor(Math.log(1 + ((per / c - 1) * 0.65) / 0.9) / Math.log(1.65)); return Math.max(1, Math.min(max, spec && L >= M.ROBOT_SPEC_LEVEL && per >= c + sc ? 1 + Math.floor(Math.log(1 + (((per - sc) / c - 1) * 0.65) / 0.9) / Math.log(1.65)) : L)); };

function available(save, opt) {
  if (opt.kind === 'passive') return true;
  const r = opt.kind === 'turret' ? TURRETS[opt.id].r : opt.kind === 'robot' ? ROBOT_TYPES[opt.id].r : SUPPORT[opt.id];
  if (opt.kind === 'robot' && !M.robotCap(save)) return false;
  return !r || (save.research[r] || 0) > 0;
}

// Base stats at level 1 for this wave (damage research, legacy, relics and momentum included); levels scale on top.
// The speciality a robot type is worth most with against this wave (a good player re-specialises as the waves change):
// damage × rate, plus what splash and pierce give against swarms, slowing, and life/taunt for the tanks.
export function bestSpec(id, w) {
  const specs = M.ROBOT_SPECS[id]; if (!specs) return null;
  const swarm = w ? w.share[0] : 0.3, heavy = w ? w.share[2] : 0.3, value = s => {
    if (id === 'mechanic') return (s.heal || 1) * (s.half ? 1.25 : 1) * (s.speed || 1);
    let v = (s.dmg || 1) * (s.rate || 1);
    if (s.splash) v *= 1 + 0.6 * swarm * Math.min(1.6, s.splash);
    if (s.pierce) v *= 1 + 0.7 * swarm;
    if (s.slow) v *= w?.solo ? 8 : 1.15;
    if (s.hp || s.taunt) v *= (s.hp || 1) ** 0.35 * (s.taunt || 1) ** 0.25 * (1 + heavy * 0.3);
    return v;
  };
  return Object.entries(specs).sort((a, b) => value(b[1]) - value(a[1]))[0][0];
}
function baseStats(save, p, w = null) {
  const out = {};
  for (const id of Object.keys(TURRETS)) out[id] = M.structureStats(id, 1, save.research, save);
  out.wall = M.structureStats('wall', 1, save.research, save);
  for (const id of Object.keys(SUPPORT)) out[id] = M.structureStats(id, 1, save.research, save);
  for (const id of Object.keys(ROBOT_TYPES)) {
    const spec = p.specs ? (w ? bestSpec(id, w) : ROBOT_TYPES[id].spec) : null;
    out['r:' + id] = M.robotStats(id, save.research, save, 1, null); const sk = spec ? M.ROBOT_SPECS[id]?.[spec] || {} : {};
    // splash, pierce and slowing count as damage against the swarms of this wave
    const swarm = w ? w.share[0] : 0.3; out['r:' + id].specK = { ...sk, mult: (sk.splash ? 1 + 0.6 * swarm * Math.min(1.6, sk.splash) : 1) * (sk.pierce ? 1 + 0.7 * swarm : 1) * (sk.slow ? 1.15 : 1) }; out['r:' + id].spec = spec;
  }
  return out;
}

export function evalWave(save, p, w, pool, weights, base) {
  const n = save.wave + 1, power = M.powerCap(save), tMax = M.maxLevel(save), rMax = M.robotMaxLevel(save.modules.taller, save.research), cap = M.robotCap(save);
  const wsum = Object.values(weights).reduce((t, v) => t + v, 0) || 1;
  let robotW = 0; for (const [id, v] of Object.entries(weights)) if (ROBOT_TYPES[id]) robotW += v;
  const place = 0.25 + 0.5 * p.place;                               // share of a turret's time with something in range
  let turretCount = 0, turretHp = 0, robotHp = 0, heal = 0, taunt = 0, dps = [0, 0, 0], rdps = [0, 0, 0], sup = {}, cryo = 0, chillBots = 0; const byId = {}, units = {}; let hatchHp = 0, wallHp = 0, wallCount = 0, wallL = 1, mechs = 0, mechRate = 0, robotCount = 0; const hatches = M.waveBreaches(n, save).length;
  const th = M.waveTheme(n), learned = id => M.learnResist(save, id, n);
  for (const [id, v] of Object.entries(weights)) {
    if (v <= 0) continue;
    const share = v / wsum, budget = pool * share;
    if (id === 'hatch') {
      const Hn = Math.max(1, hatches), per = budget / Hn, L = Math.max(1, Math.min(M.hatchMax(save), 1 + Math.floor(Math.log(1 + (per * 0.75) / 120) / Math.log(1.75))));
      hatchHp = Hn * M.hatchHp(L, save.research, save.perks); units.hatch = { K: Hn, L, share }; continue;
    }
    if (id === 'wall') {
      const K = Math.min(Math.floor(budget / M.STRUCTURES.wall.cost), WALL_CAP); if (K < 1) continue;
      const L = turretLevel('wall', budget / K, M.wallMaxLevel(save)); wallHp = K * base.wall.hp * Math.pow(1.4, L - 1); wallCount = K; wallL = L; units.wall = { K, L, share }; continue;
    }
    if (TURRETS[id] || SUPPORT[id]) {
      const d = M.STRUCTURES[id], K = Math.min(Math.floor((power * share) / d.power), Math.floor(budget / d.cost), 200); if (K < 1) continue;
      const L = turretLevel(id, budget / K, tMax), b = base[id], l = L - 1;
      const hp = b.hp * Math.pow(1.4, l) * K; turretHp += hp; units[id] = { K, L, share };
      if (SUPPORT[id]) { sup[id] = { K, L, hp }; continue; }
      turretCount += K;
      const T = TURRETS[id], one = b.dmg * Math.pow(1.45, l) * b.rate * (1 + Math.min(1, 0.05 * l)) * T.k * K * place * (id === 'rail' || id === 'rocket' || id === 'mortar' ? 1.2 : id === 'flame' ? 0.8 : 1);
      if (T.slow) cryo += K * T.slow;
      const live = th?.storm && th.family === id ? 0 : learned(id);
      const seeK = T.sees ? 1 / Math.max(0.05, 1 - w.stealth * (1 - (0.25 + 0.75 * p.lamps))) : 1;
      // The laser's bonus against tanks does not reach milestone bosses nor El Peregrino (their share of the heavy life).
      const vs = T.spHeavy ? [T.vs[0], T.vs[1], T.vs[2] * (1 - (w.spHeavy || 0)) + T.spHeavy * (w.spHeavy || 0)] : T.vs;
      for (let c = 0; c < 3; c++) dps[c] += one * live * seeK * vs[c] * (evoHits[id] && M.evolved(id, save.research) ? evoHits[id] : 1);
      byId[id] = one * live * vs.reduce((t, v, c) => t + v * w.share[c], 0);
    } else {
      const T = ROBOT_TYPES[id], spec = p.specs ? (base['r:' + id].spec || T.spec) : null, R = Math.min(Math.floor(cap * (v / (robotW || 1)) + 0.0001), Math.floor((power * share) / M.ROBOTS[id].power), Math.floor(budget / M.ROBOTS[id].cost));
      if (R < 1) continue;
      const L = robotLevel(id, budget / R, rMax, spec), b = base['r:' + id], l = L - 1, sk = L >= M.ROBOT_SPEC_LEVEL ? b.specK : {};
      robotHp += b.hp * Math.pow(1.33, l) * (sk.hp || 1) * R; robotCount += R; units[id] = { K: R, L, share, spec: L >= M.ROBOT_SPEC_LEVEL ? spec : null };
      if (T.heals) { mechs += R; mechRate = M.mechanicRate(L, L >= M.ROBOT_SPEC_LEVEL ? spec : null); continue; }
      if (sk.slow) chillBots += R * b.rate * (sk.rate || 1);
      const one = b.dmg * Math.pow(1.4, l) * (sk.dmg || 1) * (sk.mult || 1) * b.rate * (1 + 0.04 * l) * (sk.rate || 1) * (T.k || 1) * R * Math.min(0.9, 0.45 + 0.45 * p.place);
      for (let c = 0; c < 3; c++) rdps[c] += one * learned(id) * T.vs[c];
      byId[id] = one * learned(id) * T.vs.reduce((t, v, c) => t + v * w.share[c], 0);
      if (T.taunt) taunt += T.taunt * R * (sk.taunt || 1);
    }
  }
  // Barricade abilities: thorns and shocks hit whatever stops to break them (about one hit per second per barricade being hit).
  const wp = M.wallPerks(save);
  if (wallCount && (wp.thorns || wp.zap)) { const one = base.pulse.dmg * Math.pow(1.45, wallL - 1) * (wp.thorns + wp.zap * 1.5) * Math.min(wallCount, 30) * 0.35 * w.ground; for (let c = 0; c < 3; c++) dps[c] += one; }
  // Built-in guns of the modules and the reactor (M.moduleGun): free, they come with the modules; count as pulse turrets.
  for (const id of ['reactor', ...Object.keys(save.modules)]) { const gun = M.moduleGun(save, id); if (!gun) continue; const one = gun.dmg * gun.rate * place; for (let c = 0; c < 3; c++) dps[c] += one * TURRETS.pulse.vs[c]; }
  // Support towers cover a few turrets each, if placed well.
  const cover = (id, per) => (sup[id] ? Math.min(1, (sup[id].K * per) / Math.max(1, turretCount)) * (0.4 + 0.6 * p.place) : 0);
  const beacon = sup.beacon ? 1 + cover('beacon', 6) * Math.min(0.6, 0.2 + 0.02 * (sup.beacon.L - 1)) : 1;
  const amp = sup.amplifier ? 1 + cover('amplifier', 5) * (0.4 + 0.05 * (sup.amplifier.L - 1)) : 1;
  const slow = 1 + 0.6 * Math.min(1, (cryo * 5) / Math.max(1, turretCount)) * (0.4 + 0.6 * p.place);
  // Against this wave: life split by class, turret/robot-proof Vítreos, invisibles without focos, things switched off.
  const vis = 1 - w.stealth * (1 - (0.25 + 0.75 * p.lamps));
  const adapt = save.adapt?.wave === n ? save.adapt : null;
  // El Peregrino: the time it spends in your fire is what you kill it with. Each slowing hit adds chill (M.soloSpeedK); cryo
  // along its path and Escarcha swarms near it. SOLO_REF: the chill at which it is as exposed as a normal wave is. Its shock
  // waves knock robots out (they lose a share of their fire).
  const soloK = w.solo ? (1 / M.soloSpeedK((cryo * 1.5 * 0.35 * (0.4 + 0.6 * p.place) + chillBots * 0.6 * (0.5 + 0.5 * p.place)) / M.SOLO_CHILL.fade)) / SOLO_REF : 1;
  const weak = weakness(units, save, p), tK = weak * (1 - (w.evOff || 0)) * beacon * amp * (w.solo ? soloK : slow) * vis * (1 - 0.35 * w.off) * (adapt?.turret || 1), rK = weak * beacon * (w.solo ? soloK * 0.8 : slow) * vis * (adapt?.robot || 1);
  // Fleet squads from the comms tower (M.squadSize/squadK): marines that land every ~30 s and fight until they fall (≈ half the wave).
  const ally = save.modules.radio && !process.env.NOSQUAD ? M.allyStats(save, n) : null, squad = ally ? Math.max(ally.dmg * ally.rate * M.squadSize(save) * M.squadK(save), (M.squadShare(save) * w.hp) / 90) * 0.5 * (0.5 + 0.5 * p.place) : 0;
  const pdps = M.playerDamage(save) * M.rifleK(save) * Math.pow(1.06, n - 1) * 6.5 * 0.5 * (0.5 + 0.5 * p.place) + squad;
  // Everything shoots at everything: the fight lasts until the class you are worst at is dead (harmonic mean over the
  // life split). A defence of only lasers chews bosses and lets the swarms through; you need a mix.
  // Turret-proof Vítreos only fall to robots and the rifle (turrets do 20 %), robot-proof ones to turrets and the rifle.
  let inv = 0, tEff = 0, rEff = 0; const plain = Math.max(0, 1 - w.tp - w.bp);
  for (let c = 0; c < 3; c++) { const D = dps[c] * tK + rdps[c] * rK + pdps; tEff += dps[c] * tK * w.share[c]; rEff += rdps[c] * rK * w.share[c]; if (w.share[c] > 0) inv += (plain * w.share[c]) / Math.max(D, 1e-9); }
  if (w.tp > 0) inv += w.tp / Math.max(0.2 * tEff + rEff + pdps, 1e-9);
  if (w.bp > 0) inv += w.bp / Math.max(tEff + 0.2 * rEff + pdps, 1e-9);
  // Hold: ground Vítreos stop to break hatches (no breakK: hatches are not turrets) and barricades (breakK applies) while
  // your turrets shoot them. Without reinforced hatches or barricades late in the game they hold nothing.
  const targets = Math.max(1, turretCount + robotCount + wallCount);
  const gPress = Math.max(1e-300, w.press * w.groundPress * 0.3), hatchHeal = hatchHp * Math.min(M.MECH_CAP, (mechs / Math.max(1, hatches + targets)) * mechRate * 2);
  const hold = hatchHp / Math.max(gPress * 0.1, gPress - hatchHeal) + wallHp / (gPress * M.breakK(M.effWave(save, n)));
  const held = w.solo ? 0 : Number.isFinite(hold) ? hold / (hold + 30) : 1;
  // Leaks: Vítreos that run for the reactor slip past robots (they move with you or with their zone); only turrets round the
  // reactor stop them. Measured on the engine: robots alone kill 99.9 % of a wave and still lose the reactor.
  const coverT = (tEff + pdps * 0.3) / Math.max(1e-300, tEff + rEff + pdps), leakRamp = w.solo ? 0 : Math.min(1, Math.max(0, (n - 40) / 30)), leak = 1 - leakRamp * (1 - Math.min(1, 0.02 + (0.98 * coverT) / 0.3));
  // CAL: the real engine against the simulator, measured with engine-bench.js (≈ 1/3.8 at wave 40, ≈ 1/2.2 from 80 on).
  // A breakaway wave: part of the defence is cut off from you and your robots for a while.
  const cut = M.detachFor(n, save) ? 0.92 : 1;
  const CAL = n <= 40 ? 0.26 : n >= 80 ? 0.45 : 0.26 + (0.19 * (n - 40)) / 40;
  const offence = (w.irr ? 1 - 0.1 * (1 - 0.75 * (sup.shield ? cover('shield', 13) : 0)) : 1) * cut * CAL * (p.boost || 1) * leak * (1 + 0.5 * held * w.ground * (0.4 + 0.6 * p.place)) / Math.max(inv, 1e-300), ratio = offence / (w.hp / 90);
  // Attrition: what gets broken while the wave lasts (mirrors hit back), minus what is repaired on the spot.
  const T = Math.min(240, 90 / Math.max(ratio, 0.05)), hpAll = turretHp + robotHp + 1;
  const shield = sup.shield ? 1 - 0.5 * cover('shield', 13) : 1, drawn = Math.min(0.7, (taunt * 7) / Math.max(4, turretCount + taunt * 7)); // a bastion draws the Vítreos around it off ~5 turrets
  // Mirrors hand back up to MIRROR_BACK of the shooter's life per hit, for the share of the fight spent shooting at them
  // (the rifle does not suffer it, so a good player hunts them himself).
  const onMirrors = Math.max(0, w.mirror - (pdps / Math.max(offence, 1)) * (0.2 + 0.8 * p.place));
  // Early waves barely break anything on the engine; from ~80 they do (measured with engine-bench.js).
  // Since the squeeze, attrition on the engine is far heavier than the old fit (Sepress at 262: ~300 pieces lost a wave with 26
  // mechanics): SQUEEZE_HITS × the square root of the extra damage, measured with Temporal/deriva-dev/runner.js.
  const hits = (w.press * M.breakK(M.effWave(save, n)) * EXPOSURE * Math.pow(M.ramp(n).dmg, SQUEEZE_HITS) * Math.min(1, Math.max(0.05, (n - 35) / 45)) * T * (1 + 1.5 * w.breaks + 2 * w.hunts) * (1 - 0.5 * drawn) * (1 - 0.5 * held * w.groundPress) + onMirrors * T * M.MIRROR_BACK * 2.5 * hpAll) * shield;
  // Mechanics fix a share of the life of one thing at a time (each target at most MECH_CAP/s), medbays a share of what is around them.
  const mechShare = Math.min(1, mechs / targets) * Math.min(M.MECH_CAP, mechRate);
  // Mechanic hunters and jammers (and the purifier that now takes 10 s to raise) cut what gets repaired during the wave.
  // Bastions draw the hunters off the mechanics; medbays are shielded against jammers.
  const repairK = Math.max(0.3, 1 - Math.min(0.5, w.jam * 4) - Math.min(0.3, w.mh * 3) * (1 - drawn));
  const repair = (repairK * (mechShare * hpAll * 0.6 + robotHp * M.robotRegen(save.research) * 0.6) + (sup.medbay ? cover('medbay', 11) * Math.min(0.07, 0.045 * (1 + 0.08 * (sup.medbay.L - 1))) * turretHp : 0)) * T;
  // Damage lands focused on a few pieces (the front line, whoever the hunters pick) while repairs are spread: measured on the
  // engine, only about a third of the healing keeps something alive.
  // An irruption wrecks one zone's worth of the defence (about an eighth) before the fight: it costs offence and repairs.
  const irr = w.irr ? 0.12 * (1 - 0.75 * (sup.shield ? cover('shield', 13) : 0)) * (1 - 0.5 * (sup.medbay ? cover('medbay', 11) : 0)) : 0;
  // Medbays also raise what falls near them (one piece every 6 s): a share of the losses comes back during the wave.
  const loss = (Math.max(0, hits - repair * REPAIR_EFF) / hpAll / (p.boost || 1)) * (1 - 0.35 * (sup.medbay ? cover('medbay', 11) : 0)) + irr + (w.evLoss || 0);
  const eff = ratio * (1 - 0.5 * Math.min(1, loss));
  return { ratio: eff, raw: ratio, loss, T, tEff, rEff, gross: hits / hpAll / T, byId, robotShare: robotHp / hpAll, units, rifle: pdps - squad, squad, support: { slow, beacon, amp, held } };
}

// What a good player wants from a wave: kill it comfortably, and lose as little as possible (repairs cost scrap and a
// wrecked defence loses the run).
// It also thinks one wave ahead: piling everything on one kind of weapon gets it learned by the Vítreos next wave.
const score = (r, save) => {
  let s = Math.log(Math.max(r.ratio, 1e-9)) - 1.5 * Math.min(r.loss, 4), n = (save?.wave || 0) + 2;
  if (save && M.learnK(n) > 0) { const next = { ...save, learn: M.learnUpdate(save.learn, r.byId) }, tot = Object.values(r.byId).reduce((t, v) => t + v, 0); if (tot > 0) s += Math.log(Math.max(1e-3, Object.entries(r.byId).reduce((t, [id, v]) => t + (v / tot) * M.learnResist(next, id, n), 0))); }
  // …and the old adaptation: more than 70 % of the damage from turrets (or from robots) is resisted next wave.
  if (save && n >= M.ADAPT_WAVE) { const t = r.tEff + r.rEff; if (t > 0 && Math.max(r.tEff, r.rEff) / t > M.ADAPT_SHARE) s += Math.log(M.ADAPT_K); }
  return s;
};
// The best split of the defence for this wave: coordinate search on the weights, warm-started from the last wave.
function bestMix(save, p, w, pool, start, base, steps = 2) {
  const opts = OPTIONS.filter(o => available(save, o) && (!p.only || p.only.includes(o.id))).map(o => o.id);
  let cur = Object.fromEntries(opts.map(id => [id, Math.max(start[id] || 0, 0.02)])), best = score(evalWave(save, p, w, pool, cur, base), save);
  for (let it = 0; it < steps; it++) {
    let improved = false;
    const total = Object.values(cur).reduce((t, v) => t + v, 0);
    for (const id of opts) for (const f of [2, 0.5, 0, 'big']) {
      // 'big': try it as a third of the defence at once (local steps alone never discover a new piece that only pays in bulk).
      const next = { ...cur, [id]: f === 'big' ? total / 2 : f ? Math.max(0.02, cur[id] * f) : 0 }, r = score(evalWave(save, p, w, pool, next, base), save);
      if (r > best + 0.0005) { best = r; cur = next; improved = true; }
    }
    if (!improved) break;
  }
  return cur;
}

// ---------- A whole run ----------
export function simulateRun(p, perks = {}, { best = 0, cap = 3000, noWall = false, heir = null } = {}) {
  const save = M.newSave(perks); save.best = best; if (best) save.legacy = best; save.modules = { taller: 1, lab: 1, refineria: 1 };
  const research = { ...(heir?.research || {}) }; save.research = research;
  let pool = save.scrap, reactor = 0, modules = 0, shards = save.shards, memory = 0, mix = p.only ? { [p.only[0]]: 1 } : { ...WORST_MIX };
  // After a fall (M.fallSave): the next run starts where M.fallWave says, with everything the last one had.
  if (heir) { save.wave = heir.wave; save.modules = { ...save.modules, ...heir.modules }; save.reactor = heir.reactor; pool += heir.scrap; shards += heir.shards; }
  const ratio = {}, losses = {}, mixes = {}, gross = {}, raws = {};
  for (let n = (heir?.wave || 0) + 1; n <= cap; n++) {
    save.wave = n - 1;
    const ne = M.effWave(save, n), w = waveInfo(ne), mo = M.momentum(save);
    const killK = M.lootScale(ne) * (1 + 0.1 * (research.reciclaje || 0)) * M.legacyK('chatarrero', perks.chatarrero) * M.relicK(save, 'scrap') * mo.loot;
    let income = (M.waveReward(n, save).scrap + w.scrap * killK * (M.waveTheme(n)?.id === 'chatarra' ? 2 : 1)) * p.eff, shardIn = (M.waveReward(n, save).shards + w.shards) * p.eff;
    // Facilities: the hydroponic garden (shards) and the mining laser (scrap), once researched.
    if (!process.env.NOFAC && M.facilityOn(save, 'minero')) income += M.miningScrap(n, save) * p.eff;
    if (!process.env.NOFAC && M.facilityOn(save, 'oxigeno')) shardIn += M.gardenShards(n, save) * p.eff;
    if (p.missions && M.missionFor(n)) { (save.stats ||= {}).missions = (save.stats.missions || 0) + p.missions; const r = M.missionReward(n, save); income += r.scrap * p.missions; shardIn += r.shards * p.missions; memory += Math.round(r.memory * p.missions); }
    shardIn *= p.shardUse;
    pool += income * (1 - p.split.reactor - p.split.modules); reactor += income * p.split.reactor; modules += income * p.split.modules; shards += shardIn;
    if (!save.modules.radio && n >= M.MODULES.radio.unlock && M.dockCost('radio', save, n) <= modules) { modules -= M.dockCost('radio', save, n); save.modules.radio = 1; }
    while (M.reactorCost(save.reactor).scrap <= reactor) { reactor -= M.reactorCost(save.reactor).scrap; save.reactor++; }
    for (;;) {
      const id = ['lab', 'refineria', 'taller'].sort((a, b) => save.modules[a] - save.modules[b] + (a === 'lab' ? -1 : 0))[0], c = M.moduleCost(id, save.modules[id]);
      if (c.scrap > modules || c.shards > shards) break; modules -= c.scrap; shards -= c.shards; save.modules[id]++;
    }
    // Research: whatever pays most for its price (unlocks first, they are cheap); the clueless player only buys damage.
    if (p.research !== 'none') {
      const lines = (p.research === 'all' ? [...ALL, ...UNLOCKS] : ['balistica']).filter(id => !process.env.NORES || !['escuadrones', 'hidroponia', 'mineria', 'prensa'].includes(id));
      for (;;) {
        let pick = null, value = 0;
        for (const id of lines) {
          const r = M.RESEARCH[id]; if (!r || (r.wave && n < r.wave)) continue;
          const l = research[id] || 0; if (l >= M.researchCap(id, save.modules.lab, n)) continue;
          const c = M.researchCost(id, l); if (c > shards) continue;
          const gain = RIFLE.has(id) ? 0.2 * Math.log(M.rifleK({ research: { ...research, [id]: l + 1 } }) / M.rifleK({ research })) : r.max === 1 ? 2 : M.MULT[id] ? Math.log(M.MULT[id]) : id === 'reciclaje' ? Math.log(1 + 0.1 / (1 + 0.1 * l)) : id === 'servos' || id === 'actuadores' ? Math.log(1 + 0.06 / (1 + 0.06 * l)) : id === 'ingenieria' ? 0.3 : id === 'escuadrones' ? (save.modules.radio ? 0.12 : 0) : id === 'hidroponia' || id === 'mineria' ? 0.15 / (1 + l) : id === 'prensa' ? 0.08 / (1 + l) : M.FAMILY[id] ? 0.35 * Math.log(M.familyLevelK(l + 1) / M.familyLevelK(l)) : id === 'muralla' ? 0.03 : id === 'espinas' || id === 'electrica' ? 0.03 / (1 + 0.2 * l) : id === 'trampa' ? 0.01 : id === 'coraza' || id === 'sifon' ? 0.005 : id === 'hangarrobots' ? 0.1 : id === 'autorreparacion' || id === 'reconstruccion' ? 0.05 : 0.02;
          if (gain / c > value) { value = gain / c; pick = id; }
        }
        if (!pick) break; shards -= M.researchCost(pick, research[pick] || 0); research[pick] = (research[pick] || 0) + 1;
      }
    }
    // The defence for this wave: the clueless habit blended with the best answer, as far as the player's skill goes.
    const base = baseStats(save, p, w);
    if (p.search > 0) {
      const opt = bestMix(save, p, w, pool, mixes[n - 1] || { pulse: 1 }, base, 3);
      mixes[n] = opt; mix = {};
      const s = p.search, ow = Object.values(opt).reduce((t, v) => t + v, 0) || 1;
      for (const [id, v] of Object.entries(opt)) mix[id] = s * v / ow;
      if (s < 1) mix.pulse = (mix.pulse || 0) + (1 - s);
    }
    let r = evalWave(save, p, w, pool, mix, base);
    // Second try (the engine gives two per wave, M.MAX_TRIES): after losing it, a player rethinks the defence. The deeper search
    // stands for that; it is what a good player does at a milestone they did not see coming.
    if ((r.ratio < 0.6 || r.loss > 2) && p.search > 0 && !noWall) {
      const opt2 = bestMix(save, p, w, pool, { ...(mixes[n] || mix) }, base, 8), s2 = p.search, ow = Object.values(opt2).reduce((t, v) => t + v, 0) || 1, mix2 = {};
      for (const [id, v] of Object.entries(opt2)) mix2[id] = s2 * v / ow; if (s2 < 1) mix2.pulse = (mix2.pulse || 0) + (1 - s2);
      const r2 = evalWave(save, p, w, pool, mix2, base); if (r2.ratio > r.ratio) { r = r2; mix = mix2; mixes[n] = opt2; }
    }
    if (p.probe?.[n]) p.probeOut = Object.fromEntries(Object.entries(p.probe[n]).map(([k, m]) => { const e = evalWave(save, p, w, pool * (p.probeK?.[k] ?? 1), m, base); return [k, { raw: e.raw, offence: (e.raw * w.hp) / 90, loss: e.loss }]; }));
    if (p.snap && p.snap.includes(n)) (p.snaps ||= {})[n] = { pool, research: { ...research }, reactor: save.reactor, modules: { ...save.modules }, ratio: r.ratio, raw: r.raw, mix: { ...mix }, res: r, hp: w.hp, offence: r.raw * w.hp / 90 };
    ratio[n] = r.ratio; losses[n] = r.loss; gross[n] = r.gross; raws[n] = r.raw;
    // Repairs are paid in scrap (mechanics and medbays already fixed what they could during the wave).
    pool -= pool * 0.25 * Math.min(1, r.loss) * (1 - r.robotShare * (1 - M.rebuildK(research))) * (1 - 0.5 * M.salvageK(save));
    save.adapt = M.adaptation(n, r.tEff, r.rEff); save.learn = M.learnUpdate(save.learn, r.byId);
    if ((r.ratio < 0.6 || r.loss > 2) && !noWall) return { wall: n, memory, ratio, losses, gross, raws, save, mixes, pool: pool + reactor + modules, shards };
    memory += M.memoryFor(n); save.best = Math.max(save.best, n);
  }
  return { wall: cap, memory, ratio, losses, gross, raws, save, mixes, pool: pool + reactor + modules, shards };
}

export function simulateCareer(p, runs = 4, cap = 3000) {
  // Every defeat is a fall (M.fallSave): back to M.fallWave with the research, modules, reactor and whole wealth of the last run plus
  // the fleet's insurance, and the record as legacy. Pacts are not counted (they give as much as they take).
  let perks = {}, best = 0, heir = null; const walls = [];
  for (let i = 0; i < runs; i++) {
    const r = simulateRun(p, perks, { best, cap, heir }); walls.push(r.wall); best = Math.max(best, r.wall - 1); perks = M.legacyPerks(best);
    heir = { wave: M.fallWave(r.wall - 1), research: { ...r.save.research }, modules: { ...r.save.modules }, reactor: r.save.reactor, scrap: r.pool + M.RESCUE_WAVES * M.waveIncome(r.wall, r.save), shards: r.shards };
  }
  return { walls, perks };
}

// Search the best long-term habits: how much scrap goes to the reactor and the modules (the defence is re-split every wave).
export function optimise(cap = 3000) {
  let best = { wall: 0 };
  for (const reactor of [0.06, 0.1, 0.14, 0.2]) for (const modules of [0.06, 0.1, 0.14, 0.2]) {
    const p = { ...OPTIMAL, split: { reactor, modules } }, r = simulateRun(p, {}, { cap });
    if (r.wall > best.wall) best = { wall: r.wall, split: p.split };
  }
  return best;
}

// The skill ladder: the skill each target wave needs (binary search on s), and how far legacy takes each.
export const LADDER = [25, 50, 100, 150, 200, 250, 300];
export function skillFor(target, cap = 3000) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (simulateRun(profile(mid), {}, { cap }).wall >= target) hi = mid; else lo = mid; }
  return hi;
}

if (/deriva-sim.sim\.mjs$/.test(process.argv[1] || '')) {
  if (process.argv.includes('--optimise')) console.log(optimise());
  const opt = simulateRun(OPTIMAL);
  const last = opt.mixes[opt.wall - 1] || {}, tw = Object.values(last).reduce((t, v) => t + v, 0) || 1;
  console.log(`Óptimo sin legado: oleada ${opt.wall} · defensa al final: ${Object.entries(last).filter(([, v]) => v / tw > 0.03).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / tw) * 100)} %`).join(', ')}`);
  for (const t of LADDER) { const s = skillFor(t); const p = profile(s), r = simulateRun(p), c = simulateCareer(p, 5); console.log(`objetivo ${String(t).padStart(4)} → habilidad ${s.toFixed(3)} · sin legado ${r.wall} · con legado ${c.walls.join(' → ')}`); }
}
