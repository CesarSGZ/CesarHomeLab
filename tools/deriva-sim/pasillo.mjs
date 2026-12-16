// DERIVA · El Pasillo: plays the corridor without a screen (the same rules as the page) to see how hard each level is.
//   node tools/deriva-sim/pasillo.mjs                  every level: how many players of each skill win, with which stars, what they use
//   node tools/deriva-sim/pasillo.mjs --fit            looks for the `k` (life of the creatures) that gives each level its target
//   node tools/deriva-sim/pasillo.mjs --solo           defences of a single turret: none should be enough from the fifth level on
//   node tools/deriva-sim/pasillo.mjs --endless        how far each skill gets in «Sin fin»
// Options: --n 24 (players per level) · --only p5,e100 · --hard
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as P from '../../control/deriva-pasillo.js';

// A player: likes (how much of each piece they want), how far forward they build and how well they look at what they are doing.
export function player(seed, skill, pieces) {
  const r = P.rng(seed * 7717 + 3), like = {}; for (const id of pieces) like[id] = skill > 0.7 ? 0.5 + r() * 1.3 : 0.1 + r() ** 2 * 2.4;
  return { seed, skill, like, up: 0.25 + r() * 0.55, front: 7 + Math.floor(r() * 4), walls: r(), spec: r() < 0.5 ? 'a' : 'b', call: r() < 0.5, r };
}
const SHOOTS = id => !['wall', 'mechanic', 'extractor', 'beacon'].includes(id);
export function play(level, pl, opt = {}) {
  const c = new P.Corridor(level, { pieces: opt.pieces, powers: opt.powers, tree: opt.tree || {}, hard: opt.hard, k: opt.k, quiet: true, seed: pl.seed }), r = pl.r, used = {};
  let think = 0, plan = null, guard = 0; const slow = 0.5 + (1 - pl.skill) * 6;
  const foesNext = () => new Set(P.waveGroups(level, Math.min(c.last, c.wave + 1)).map(g => g.type));
  const choose = () => {
    const by = {}; for (const p of c.list) by[p.type] = (by[p.type] || 0) + 1; const guns = c.list.filter(p => SHOOTS(p.type)).length, soon = [...foesNext()].map(t => P.FOES[t]);
    const air = soon.some(d => d.air), tank = soon.some(d => (d.armor || 0) >= 5), swarm = soon.some(d => d.hp < 30), hidden = soon.some(d => d.stealth);
    if (guns >= 2 && r() < pl.up) { const l = c.list.filter(p => p.lvl < P.MAX_LEVEL && (SHOOTS(p.type) || r() < 0.2)); if (l.length) { l.sort((a, b) => b.dmg / b.spent - a.dmg / a.spent); const p = r() < pl.skill ? l[Math.floor(r() * Math.min(3, l.length))] : l[Math.floor(r() * l.length)]; return { up: p, cost: c.upCost(p) }; } }
    let best = null, tot = 0; const w = [];
    for (const id of c.pieces) {
      const d = P.PIECES[id]; if (d.max && (by[id] || 0) >= d.max) continue; let v = pl.like[id];
      if (opt.solo && id !== opt.solo) continue;
      if (id === 'extractor') { v *= c.wave < c.last * 0.5 && guns >= 2 ? 1.5 : 0; } if (id === 'beacon') v *= guns >= 4 && !by.beacon ? 1 : guns >= 10 ? 0.4 : hidden && !by.beacon ? 3 : 0; if (id === 'mechanic') v *= guns >= 4 && (by.mechanic || 0) < 3 ? 0.8 : 0;
      if (id === 'wall') v *= guns < 2 ? 0 : (by.wall || 0) < 4 + pl.walls * 8 ? 1.2 : 0.1; if (pl.skill > 0.4) { if (air && d.ground) v *= 0.5; if (tank && (d.dmg || 0) > 30) v *= 2; if (swarm && (d.chain || d.cone || d.splash)) v *= 1.8; }
      if (d.cost > 200 && guns < 3) v *= 0.1; w.push([id, v]); tot += v;
    }
    if (!w.length) return null; let q = r() * tot; for (const [id, v] of w) if ((q -= v) <= 0) { best = id; break; } best ||= w[0][0]; return { id: best, cost: c.cost(best) };
  };
  const where = id => {
    const d = P.PIECES[id]; let best = null, bv = -Infinity; const n = Math.max(3, Math.round(6 + pl.skill * 26));
    for (let i = 0; i < n; i++) {
      const z = Math.floor(r() * P.LANES); let x = ['wall', 'bastion', 'titan'].includes(id) ? pl.front + Math.floor(r() * 2) : id === 'soldier' ? pl.front - 1 - Math.floor(r() * 2) : id === 'flame' ? pl.front - 1 - Math.floor(r() * 2) : ['mortar', 'sniper', 'rail', 'rocket', 'extractor'].includes(id) ? Math.floor(r() * 4) : Math.max(0, pl.front - 2 - Math.floor(r() * 4));
      if (c.money >= c.cost(id) && c.canPlace(id, x, z)) continue; let v = r() * 0.6; if (c.pads.has(`${x},${z}`)) v += SHOOTS(id) ? 2.5 : -2;
      if (id === 'wall') v += (c.list.filter(p => p.z === z && p.type === 'wall').length ? -2 : 1) + c.list.filter(p => p.z === z && SHOOTS(p.type)).length * 0.1;
      else if (id === 'mechanic' || id === 'beacon') v += c.list.filter(p => Math.hypot(p.x - x, p.z - z) <= d.range).length; else if (SHOOTS(id)) v += (3 - Math.abs(z - 3)) * (d.range < 5 ? 0.25 : 0) - c.list.filter(p => p.type === id && p.z === z).length * 0.5;
      if (v > bv) { bv = v; best = [x, z]; }
    } return best;
  };
  while (!c.over && guard++ < 60 * 30 * 60) {
    if (c.offer) c.takeBoon(c.offer[Math.floor(r() * 3)]);
    if ((think -= P.STEP) <= 0 || c.state === 'ready') {
      think = slow * (0.5 + r()); let acts = c.state === 'ready' ? 30 : 2;
      while (acts-- > 0) { plan ||= choose(); if (!plan) break; if (plan.up?.dead) { plan = null; continue; } if (!plan.up) plan.cost = c.cost(plan.id); if (c.money < plan.cost) break; if (plan.up) { const p = plan.up, ok = c.upgrade(p, pl.spec === 'a' ? 'a' : 'b'); if (ok) used[p.type] = (used[p.type] || 0) + plan.cost; } else { const at = where(plan.id); if (at && c.place(plan.id, ...at)) used[plan.id] = (used[plan.id] || 0) + plan.cost; } plan = null; }
      if (c.state === 'ready') c.call();
      else if (c.canCall && c.paid && (pl.call ? c.lives >= c.maxLives * 0.8 : false) && c.next > 2 && r() < pl.skill * 0.5) c.call();
      if (c.foes.length && r() < 0.3 + pl.skill * 0.7) {
        const dense = () => { let b = null, bv = 0; for (const e of c.foes) { if (!e.seen) continue; let v = 0; for (const q of c.foes) if (Math.hypot(q.x - e.x, q.z - e.z) < 1.7) v += Math.min(q.hp, 130 * c.hpK()); if (v > bv) { bv = v; b = e; } } return [b, bv]; };
        for (const id of ['orbital', 'frost']) if (c.powers.includes(id) && !(c.cool[id] > 0)) { const [e, v] = dense(); const danger = c.foes.some(q => q.x < 4); if (e && (v > 260 * c.hpK() || danger)) { const t = danger && id === 'frost' ? c.foes.reduce((a, q) => (q.x < a.x ? q : a)) : e; c.power(id, t.x - 0.3, t.z); } }
        if (c.powers.includes('repair') && !(c.cool.repair > 0) && c.list.filter(p => p.hp < p.s.hp * 0.5).length >= 4) c.power('repair');
      }
    }
    c.step();
  }
  return { ...c.result(), used, spent: c.stats.spent, t: c.t, left: c.money, dmg: c.list.reduce((m, p) => { m[p.type] = (m[p.type] || 0) + p.dmg; return m; }, {}) };
}
// What somebody has when they get to a level: the pieces opened by the ones before and some stars spent.
export function kit(level) {
  const i = P.LEVELS.indexOf(level), n = i >= 0 ? i : level.endless ? 6 : Math.min(12, 3 + Math.round(level.need / 35)), best = level.need || 0, p = P.newLine(); for (const l of P.LEVELS.slice(0, n)) p.stars[l.id] = 2;
  const order = ['municion', 'academia', 'ahorros', 'blindaje', 'botin', 'taller', 'bateria', 'satelite']; let g = 0; while (g++ < 40) { const id = order.find(x => (p.tree[x] || 0) <= Math.min(...order.map(y => p.tree[y] || 0)) && P.buyTree({ ...p, tree: { ...p.tree } }, x, best)); if (!id || !P.buyTree(p, id, best)) break; }
  return { pieces: P.PIECE_IDS.filter(id => P.pieceOpen(id, p, best)), powers: Object.keys(P.POWERS).filter(id => P.pieceOpen(id, p, best)), tree: p.tree };
}
const SKILLS = [0.15, 0.5, 0.9];
// How many of the good players should win: the first ones are a lesson, the last ones a wall.
export const target = level => { const i = P.LEVELS.indexOf(level); return i >= 0 ? Math.max(0.3, 0.97 - i * 0.045) : Math.max(0.28, 0.62 - level.need / 1000); };

if (!isMainThread) parentPort.on('message', j => { const level = P.levelById(j.id), o = { ...kit(level), ...j.opt }; if (j.opt?.solo) o.solo = j.opt.solo; parentPort.postMessage({ i: j.i, r: play(level, player(j.seed, j.skill, o.pieces), o) }); });
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = k => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? null : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; }, N = Number(arg('n')) || 24, only = arg('only') ? arg('only').split(',') : null;
  const pool = Array.from({ length: Math.max(1, cpus().length - 2) }, () => new Worker(fileURLToPath(import.meta.url)));
  const run = jobs => new Promise(done => { const out = []; let n = 0, next = 0; const feed = w => { if (next < jobs.length) { const i = next++; w.postMessage({ ...jobs[i], i }); } }; for (const w of pool) { w.removeAllListeners('message'); w.on('message', m => { out[m.i] = m.r; if (++n === jobs.length) done(out); else feed(w); }); feed(w); } });
  const levels = P.ALL_LEVELS.filter(l => !only || only.includes(l.id)), hard = Boolean(arg('hard')), pct = v => `${Math.round(v * 100)} %`.padStart(5);
  if (arg('fit')) {
    for (const l of levels) { let a = 0.25, b = 5; for (let s = 0; s < 9; s++) { const k = Math.sqrt(a * b), res = await run(Array.from({ length: N }, (_, i) => ({ id: l.id, seed: i + 1, skill: 0.9, opt: { k } }))), win = res.filter(x => x.won).length / N; if (win > target(l)) a = k; else b = k; } console.log(`${l.id}: ${Math.sqrt(a * b).toFixed(2)}`); }
  } else if (arg('solo')) {
    for (const l of levels) { const ids = kit(l).pieces.filter(SHOOTS), out = []; for (const id of ids) { const res = await run(Array.from({ length: N }, (_, i) => ({ id: l.id, seed: i + 1, skill: 0.9, opt: { solo: id } }))); out.push(`${id} ${pct(res.filter(x => x.won).length / N).trim()}`); } console.log(l.id.padEnd(5), out.join(' · ')); }
  } else if (arg('endless')) {
    for (const skill of SKILLS) { const res = (await run(Array.from({ length: N }, (_, i) => ({ id: 'sinfin', seed: i + 1, skill, opt: {} })))).map(x => x.wave).sort((x, y) => x - y); console.log(`habilidad ${skill}: mitad ${res[N >> 1]}, peor ${res[0]}, mejor ${res.at(-1)}`); }
  } else {
    console.log('nivel  torpe medio bueno | estrellas (bueno) | min | lo que más usan los que ganan con 3'); const use = {};
    for (const l of levels) {
      const row = [], res = []; for (const skill of SKILLS) { const x = await run(Array.from({ length: N }, (_, i) => ({ id: l.id, seed: i + 1, skill, opt: { hard } }))); row.push(x.filter(y => y.won).length / N); res.push(...(skill > 0.8 ? x : [])); }
      const st = [0, 1, 2, 3].map(s => res.filter(x => x.stars === s).length), best = res.filter(x => x.stars >= 2), u = {}; for (const x of best) for (const [k, v] of Object.entries(x.used)) { u[k] = (u[k] || 0) + v / x.spent / best.length; use[k] = (use[k] || 0) + v / x.spent / best.length; }
      console.log(l.id.padEnd(5), row.map(pct).join(' '), '|', st.join('/').padEnd(12), '|', (res.reduce((t, x) => t + x.t, 0) / res.length / 60).toFixed(1).padStart(4), '|', Object.entries(u).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(' '));
    }
  }
  for (const w of pool) w.terminate();
}
