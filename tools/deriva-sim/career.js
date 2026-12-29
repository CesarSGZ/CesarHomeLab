// DERIVA: a whole game played by itself on the REAL engine, wave after wave, with its own money: it repairs, builds, upgrades, researches, docks,
// takes trophies and pacts, loses, falls back and returns, exactly through the rules a person goes through.
// It answers the questions no single wave can: can 1500 be reached, how many fights and hours it takes, where it gets boring (the reactor never
// touched for twenty waves) and where it is a wall, and it finds whatever breaks on the way (errors, waves that never end, NaN).
//   const C = await import('/tools/deriva-sim/career.js'); C.start(game, M, save, { to: 1500, hands: 1 }); then read window.__career
// hands: how good the person at the controls is (1 throws every ability at once and never stops; 0.5 half of the time; 0 stands still).
// fuse: 1 joins equal turrets four by four before every wave, 0 never does.
// thrift: the share of the money that is really spent (real players hoard: they keep about as much as they invest).
import { playAs } from './field-bench.js';
const pause = () => new Promise(r => setTimeout(r, 0));
const WANT = { pulse: 0.2, arc: 0.16, flame: 0.08, mortar: 0.14, laser: 0.14, rail: 0.13, rocket: 0.15 };
const HELP = { medbay: 14, beacon: 11, shield: 14, amplifier: 10 }; // one of these for every so many guns
// What each line of research is worth to somebody with their head on (per price); the ones that open something go first.
const WORTH = { sobrecarga: 1.1, balistica: 1.3, servos: 0.8, trascendencia: 1.5, resonancia: 1.1, omega: 0.9, eco: 0.9, armonia: 0.8, blindaje: 1, nucleo: 0.9, robotica: 1, sincronia: 0.8, actuadores: 0.6, explosivos: 0.9, reciclaje: 0.7, ingenieria: 1.6, reflejos: 0.5, exoesqueleto: 0.5, coraza: 0.4, calibre: 0.7, gatillo: 0.3, explosiva: 0.3, hidroponia: 0.7, mineria: 0.7, hangarrobots: 0.7, reconstruccion: 0.6, autorreparacion: 0.4, escuadrones: 0.4, aliados: 0.3, muralla: 0.4, espinas: 0.2, electrica: 0.2 };

// Joins guns four by four as somebody who thinks about it would: each one with the three of its kind nearest to it (they are moved together first),
// and what helps the others only when there are plenty (three in four stay spread out).
export function fuseSave(M, s) {
  let n = 0; for (let fu = 0; fu < M.fuseMax(s); fu++) for (const type of M.FUSABLE) { const gun = Boolean(WANT[type]), l = s.structures.filter(x => x.type === type && (x.fu || 0) === fu), keep = gun ? 0 : 8;
    while (l.length >= 4 + keep) { let best = null, bd = Infinity; for (const a of l) { const q = l.filter(x => x !== a).map(x => [Math.hypot(x.x - a.x, x.z - a.z), x]).sort((x, y) => x[0] - y[0]).slice(0, 3), d = q.reduce((t, x) => t + x[0], 0); if (d < bd) { bd = d; best = [a, ...q.map(x => x[1])]; } }
      best[0].lvl = Math.max(...best.map(x => x.lvl)); best[0].fu = fu + 1; const out = new Set(best.slice(1)); s.structures = s.structures.filter(x => !out.has(x)); for (const x of best) l.splice(l.indexOf(x), 1); n++; } } return n;
}
export function spend(g, M, { thrift = 1, rnd = Math.random, fuse = 0 } = {}) {
  const s0 = g.save; g.rebuyFallen(true); g.repairAll();
  for (const [id, m] of Object.entries(M.MODULES)) if (!m.auto && M.moduleState(s0, id) === 'available' && s0.scrap >= M.dockCost(id, s0)) g.dock(id);
  for (const id of M.autoDocks(s0)) g.autoDock(id);
  const own = JSON.parse(JSON.stringify(g.serialise())); if (fuse) fuseSave(M, own); return shop(M, own, { thrift, rnd, hurt: g.lastZoneHurt });
}
// The shopping alone, on a save (no engine): what a sensible person buys with what they have.
export function shop(M, s, { thrift = 1, rnd = Math.random, hurt = {} } = {}) {
  const n = s.wave + 1, keep = s.scrap * (1 - thrift), did = {};
  const buy = (k, c, h = 0) => { s.scrap -= c; s.shards -= h; did[k] = (did[k] || 0) + 1; };
  // --- shards: the lab, the reactor and the lines
  for (let i = 0; i < 600; i++) {
    const lab = M.moduleLevel(s, 'lab'), opts = []; const free = M.powerCap(s) - M.powerUsed(s);
    if (lab) for (const [id, r] of Object.entries(M.RESEARCH)) { const l = s.research[id] || 0; if ((r.wave && n < r.wave) || l >= (r.max ?? 1e9) || l >= M.researchCap(id, lab, n)) continue; const c = M.researchCost(id, l); if (c <= s.shards) opts.push([c / (r.max === 1 ? 6 : WORTH[id] || 0.25), 0, c, () => { s.research[id] = l + 1; }, 'inv']); }
    const rc = M.reactorCost(s.reactor); if (rc.scrap <= s.scrap - keep && rc.shards <= s.shards) opts.push([rc.shards / (free < 6 ? 2.2 : 0.9), rc.scrap, rc.shards, () => { s.reactor++; }, 'reactor']);
    if (lab) { const lc = M.moduleCost('lab', lab); if (lc.scrap <= s.scrap - keep && lc.shards <= s.shards) opts.push([lc.shards / 1.6, lc.scrap, lc.shards, () => { s.modules.lab++; }, 'lab']); }
    if (!opts.length) break; opts.sort((a, b) => a[0] - b[0]); const [, c, h, f, k] = opts[0]; f(); buy(k, c, h);
  }
  // --- scrap: a new piece when there is energy for it, then whatever is cheapest for what it gives (levels stay even, as people do)
  const top = M.maxLevel(s), guns = () => s.structures.filter(x => WANT[x.type]), mass = l => l.reduce((t, x) => t + 4 ** (x.fu || 0), 0), mean = l => (l.length ? l.reduce((t, x) => t + x.lvl, 0) / l.length : 1);
  const taken = new Set(s.structures.map(x => M.tileKey(x.x, x.z))), floor = [...M.floorTiles(M.builtAreas(s)).values()].filter(t => !M.isCoreTile(t.x, t.z)), hot = Object.entries(hurt || {}).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const spot = type => { // near the reactor to begin with, then where the station was hurt most, always beside what is already there
    let best = null, bv = -1e9; for (let i = 0; i < 90; i++) { const t = floor[Math.floor(rnd() * floor.length)]; if (!t || taken.has(M.tileKey(t.x, t.z)) || !M.canPlace(s, t.x, t.z, type)) continue; const d = Math.hypot(t.x, t.z), z = hot.indexOf(t.area); let v = -Math.abs(d - (guns().length < 16 ? 5.5 : 12)) * 0.6 + (z >= 0 && z < 4 ? 5 - z : 0) + rnd(); for (const x of s.structures) { const q = Math.hypot(x.x - t.x, x.z - t.z); if (q < 5) v += HELP[type] ? 0.5 : 0.12; } if (v > bv) { bv = v; best = t; } } return best; };
  for (let i = 0; i < 40; i++) {
    const free = M.powerCap(s) - M.powerUsed(s), g0 = guns(), lv = Math.max(1, Math.min(top, Math.floor(mean(g0) || 1))), open = t => !M.STRUCTURES[t].research || s.research[M.STRUCTURES[t].research];
    const lack = Object.entries(HELP).find(([t, e]) => open(t) && mass(g0) / e > mass(s.structures.filter(x => x.type === t)) + 0.6)?.[0] || Object.keys(WANT).filter(open).sort((a, b) => s.structures.filter(x => x.type === a).length / WANT[a] - s.structures.filter(x => x.type === b).length / WANT[b])[0];
    const cost = M.buyCost(lack, lv); if (M.structPower(lack, s) > free || cost > (s.scrap - keep) * (g0.length < 8 ? 1 : 0.34)) break; const t = spot(lack); if (!t) break;
    s.structures.push({ type: lack, x: t.x, z: t.z, lvl: lv, hp: 1 }); taken.add(M.tileKey(t.x, t.z)); buy('pieza', cost);
  }
  if (M.moduleLevel(s, 'taller')) for (let i = 0; i < 12; i++) { const free = M.powerCap(s) - M.powerUsed(s), kinds = Object.keys(M.ROBOTS).filter(t => !M.ROBOTS[t].research || s.research[M.ROBOTS[t].research]), cnt = t => s.robots.filter(r => r.type === t).length, t = kinds.sort((a, b) => cnt(a) * (a === 'mechanic' ? 0.6 : a === 'aegis' ? 6 : 1) - cnt(b) * (b === 'mechanic' ? 0.6 : b === 'aegis' ? 6 : 1))[0], lv = Math.max(1, Math.min(M.robotMaxLevel(s.modules.taller, s.research), Math.floor(mean(s.robots)))), c = M.robotInvested(t, lv); if (s.robots.length >= M.robotCap(s) || M.ROBOTS[t].power > free || c > (s.scrap - keep) * 0.3) break; s.robots.push({ type: t, x: Math.round(rnd() * 8 - 4), z: Math.round(rnd() * 8 - 4), mode: s.robots.length % 3 ? 'guard' : 'follow', hp: 1, lvl: lv, spec: null, zone: null }); buy('robot', c); }
  const rmax = M.robotMaxLevel(M.moduleLevel(s, 'taller'), s.research), hmax = M.hatchMax(s), wmax = M.wallMaxLevel(s), income = M.waveIncome(n, s), items = [];
  for (const x of s.structures) if (x.type !== 'lamp' && x.type !== 'mine' && x.type !== 'portal') items.push({ c: () => M.upgradeCost(x.type, x.lvl, x.fu), ok: () => x.lvl < (x.type === 'wall' ? wmax : top), w: x.type === 'wall' ? 0.3 : HELP[x.type] ? 0.8 : 1, f: () => { x.lvl++; }, k: 'nivel' });
  for (const r of s.robots) { items.push({ c: () => M.robotUpgradeCost(r.type, r.lvl), ok: () => r.lvl < rmax, w: 1, f: () => { r.lvl++; }, k: 'nivelr' }); const sp = M.ROBOT_SPECS[r.type]; if (sp && !r.spec) items.push({ c: () => M.robotSpecCost(r.type), ok: () => !r.spec && r.lvl >= M.ROBOT_SPEC_LEVEL, w: 3, f: () => { r.spec = Object.keys(sp)[Math.floor(rnd() * 2)]; }, k: 'espec' }); }
  for (const h of M.activeHatches(s)) { const o = (s.hatches[h.id] ||= { lvl: 1, hp: 1 }); items.push({ c: () => M.hatchUpgradeCost(o.lvl), ok: () => o.lvl < hmax, w: 1.6, f: () => { o.lvl++; }, k: 'compuerta' }); }
  for (const id of ['taller', 'refineria', 'radio', 'arsenal', 'capilla', 'cripta', 'canon', 'colmena', 'puente']) if (M.moduleLevel(s, id)) items.push({ c: () => M.moduleCost(id, s.modules[id]).scrap, h: () => M.moduleCost(id, s.modules[id]).shards, ok: () => s.modules[id] < 60, w: id === 'refineria' || id === 'taller' ? 3 : 1.5, f: () => { s.modules[id]++; }, k: 'módulo' });
  if (M.GEAR) for (const id of Object.keys(M.GEAR)) if (M.isOpen(s, id) && (!M.ABILITIES[id]?.research || s.research[M.ABILITIES[id].research])) items.push({ c: () => M.gearCost(M.gearLevel(s, id), income), ok: () => M.gearLevel(s, id) < M.GEAR_MAX, w: 1.2, f: () => { const l = M.gearLevel(s, id) + 1; (s.gear ||= {})[id] = { ...s.gear?.[id], l, ...(l >= M.GEAR_FORK && !s.gear?.[id]?.f ? { f: Object.keys(M.GEAR[id].forks)[Math.floor(rnd() * 2)] } : {}) }; }, k: 'equipo' });
  for (const m of M.mercList?.(s) || []) items.push({ c: () => M.mercCost(s.mercs[m.id].l || 1, income), ok: () => (s.mercs[m.id].l || 1) < M.MERC_MAX, w: 1.2, f: () => { s.mercs[m.id].l = (s.mercs[m.id].l || 1) + 1; }, k: 'merc' });
  for (const [slot, ps] of Object.entries(M.RIFLE_PARTS || {})) for (const id of Object.keys(ps)) if (M.partOpen(s, slot, id) && !M.partOwned(s, slot, id) && M.partCost(s, slot, id) < (s.scrap - keep) * 0.05) { const c = M.partCost(s, slot, id); s.rifle ||= { own: [], on: {} }; (s.rifle.own ||= []).push(`${slot}:${id}`); (s.rifle.on ||= {})[slot] = id; buy('fusil', c); }
  const price = it => (it.ok() ? it.c() / it.w : Infinity); for (const it of items) it.p = price(it);
  for (let i = 0; i < 6000; i++) { let b = null; for (const it of items) if (!it.out && it.p < Infinity && (!b || it.p < b.p)) b = it; if (!b) break; const c = b.c(), h = b.h?.() || 0; if (c > s.scrap - keep || h > s.shards) { b.out = true; if (c > (s.scrap - keep) * 4) break; continue; } b.f(); buy(b.k, c, h); b.p = price(b); }
  for (let t = M.trophiesPending(s); t.length; t = M.trophiesPending(s)) { const l = M.TROPHIES[t[0].boss].filter(x => !s.trophies?.[t[0].boss]?.includes(x.id)); if (!M.takeTrophy(s, t[0].boss, l[Math.floor(rnd() * l.length)].id)) break; }
  if (s.trader?.offer) { const o = M.traderOffer(s); if (o.length) M.takeDeal(s, o[Math.floor(rnd() * o.length)], rnd); else M.refuseDeal(s); }
  if (s.back?.pick) { const o = M.backOffers ? M.backOffers(s) : Object.keys(M.BACK_BOONS); M.takeBack(s, o[Math.floor(rnd() * o.length)]); }
  // The planet raids are a world of their own (raidbot.js plays them): here they are won five waves after they open.
  if (M.raidWave) for (const [i, id] of Object.keys(M.MERCS).entries()) if (s.wave >= M.raidWave(i) + 5 && !s.mercs?.[id]) { (s.mercs ||= {})[id] = { l: 1, s: 0 }; s.raid = { ...s.raid, won: Math.max(s.raid?.won || 0, i + 1), tries: 0 }; }
  return { s, did };
}

// The same person some waves later without fighting them: every wave pays what it pays and it is spent. `lives`: how many times over they were paid
// (whoever falls plays the same waves again). Gives the save at each of the waves asked for: { 400: save, … }.
export function grow(M, orig, at, { thrift = 1, lives = 1, seed = 1 } = {}) {
  let a = seed * 104729; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let s = M.normaliseSave(JSON.parse(JSON.stringify(orig))); const out = {}, end = Math.max(...at); s.tutOff = true; s.lost = false; delete s.tries; delete s.mission; delete s.debt; s.core = 1; const heal = () => { for (const x of [...s.structures, ...s.robots, ...Object.values(s.hatches)]) x.hp = 1; for (const k of Object.keys(s.machines)) s.machines[k] = 1; }; heal();
  while (s.wave + 1 < end) {
    const n = s.wave + 1, r = M.waveReward(n, s), k = M.killLoot(n, s); s.scrap += (r.scrap + k.scrap * 0.92) * lives * (1 - 0.12); s.shards += (r.shards + k.shards) * lives; s.wave = n; s.best = Math.max(s.best, n); s.favor = (s.favor || 0) + M.favorPerWave(n, s); // an eighth goes in repairs
    for (const [id, m] of Object.entries(M.MODULES)) if (!m.auto && M.moduleState(s, id) === 'available' && s.scrap >= M.dockCost(id, s)) { s.scrap -= M.dockCost(id, s); s.modules[id] = 1; s.machines[id] = 1; }
    for (const id of M.autoDocks(s)) { s.modules[id] = 1; s.machines[id] = 1; }
    if (at.includes(n + 1) || n % 3 === 0) s = shop(M, s, { thrift, rnd }).s; if (at.includes(n + 1)) { s = M.normaliseSave(s); s.tutOff = true; out[n + 1] = JSON.parse(JSON.stringify(s)); }
  }
  return out;
}

export async function start(g, M, orig, { to = 1500, hands = 1, thrift = 1, pacts = 1, fuse = 0, dt = 0.05, maxSecs = 480, stopAfter = 1e9, seed = 1, onWave = null } = {}) {
  let a = seed * 7919; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = window.__career = { rows: [], falls: [], saves: {}, busy: true, t0: Date.now() }; g.persist = () => {}; g.chooseTrophy = () => false; g.chooseBack = () => false; g.chooseDeal = () => false; g.checkVersion = () => {}; g.loadRaids = async () => {};
  const load = s => { g.timers = []; g.mission = null; g.save = M.normaliseSave(JSON.parse(JSON.stringify(s))); g.save.tutOff = true; g.abortWave(); g.applySave(); g.phase = 'build'; g.paused = false; g.choosing = false; g.newsQ = []; g.overlay(''); };
  const s0 = JSON.parse(JSON.stringify(orig)); s0.lost = false; delete s0.tries; delete s0.mission; s0.powV = 1; load(s0); let t0 = Date.now();
  while (g.save.wave < to && out.rows.length < stopAfter && !out.stop) {
    const { s, did } = spend(g, M, { thrift, rnd, fuse }); if (pacts && !M.pactBlock(s) && rnd() < pacts) M.signPact(s, M.pactOffers(s)[Math.floor(rnd() * 2)]);
    const tries = s.tries; load(s); if (tries) g.save.tries = tries; const n = g.save.wave + 1;
    if (n % 50 === 0 || !out.rows.length) out.saves[n] ||= JSON.parse(JSON.stringify(g.serialise()));
    const alive0 = g.structures.filter(x => !x.dead).length, rob0 = g.robots.length; g.choosing = false; g.startWave(); if (g.phase !== 'wave') { out.error = `no empieza la ${n}: ${g.phase}`; break; }
    const bb = g.bb, st = g.waveStats; let t = 0, i = 0, peak = 0, minCore = 1, last = 0, calm = 0, bossAt = null, bossEnd = null; const on = () => hands >= 1 || rnd() < hands; let act = on();
    while (g.phase === 'wave' && t < maxSecs) {
      g.update(dt); for (const x of g.timers) x.t -= dt; for (const x of [...g.timers]) if (x.t <= 0) { x.done = true; try { x.fn(); } catch (e) { console.error(e); } } g.timers = g.timers.filter(x => !x.done);
      if (i % 100 === 0) act = on(); if (hands > 0 && act) playAs(g, M, dt); else if (hands > 0) g.moveDir = () => new g.player.pos.constructor(0, 0, 0);
      t += dt; peak = Math.max(peak, g.enemies.length); minCore = Math.min(minCore, g.coreHp / (g.coreMax || 1)); if (g.spawnIdx < g.schedule.length) last = t; if (g.enemies.length < 4) calm += dt;
      if (g.spRun?.boss && g.enemies.includes(g.spRun.boss)) bossAt ??= t; else if (bossAt !== null) bossEnd ??= t;
      if (++i % 40 === 0) await pause();
    }
    const won = g.phase === 'build', stuck = g.phase === 'wave', dm = bb.dmg, all = Object.values(dm).reduce((x, y) => x + y, 0) || 1;
    const row = { n, won, stuck, secs: Math.round(t), core: +minCore.toFixed(3), tail: Math.round(t - last), calm: Math.round(calm), peak, lost: Object.values(bb.lost).reduce((x, y) => x + y, 0), rob: bb.robots.length, of: alive0, robs: rob0, you: +((dm.player || 0) / all).toFixed(2), rb: +((dm.robot || 0) / all).toFixed(2), ally: +((dm.ally || 0) / all).toFixed(2), dead: bb.deaths, sp: g.snapshot && (M.soloBossFor(n) || M.encounterFor(n) || M.setPieceFor(n))?.id || undefined, bs: bossAt === null ? undefined : Math.round((bossEnd ?? t) - bossAt), pact: g.snapshot?.pact?.id, did, ms: Date.now() - t0, to: g.save.wave };
    t0 = Date.now(); if (stuck) row.left = { alive: g.enemies.length, spawned: `${g.spawnIdx}/${g.schedule.length}`, who: g.enemies.slice(0, 4).map(e => [e.type, e.state, +e.pos.x.toFixed(1), +e.pos.z.toFixed(1), +(e.hp / e.maxHp).toFixed(2)]) };
    out.rows.push(row); onWave?.(row);
    if (won) { g.timers = []; continue; }
    if (stuck) { g.coreHp = 0; g.fail(); }
    if (g.triesLeft() > 0 && !g.save.lost) { g.retry(); continue; }
    const lost = JSON.parse(JSON.stringify(g.save)); lost.lost = true; const next = M.fallSave(lost); out.falls.push({ at: n, back: next.wave + 1 }); load(next);
  }
  out.busy = false; out.end = JSON.parse(JSON.stringify(g.serialise())); return out;
}
