// DERIVA: the pieces that do something no gun does (belt, trapdoor, crane, speaker) and fusion, four equal turrets turned into one.
//   ACT[type](g, s, dt)   what each of those pieces does in one step (engine.js, updateStructures)
//   aimBelt               which way a belt runs: against the way in, so whoever walks it goes at half the pace
//   fuse / fuseAll / split and what they cost; the numbers are in deriva-model.js (fuseN, fuseStats, fuseMax)
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { fmt } from './cifras.js';

const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]], { min, max, abs, floor, hypot, sin, cos, PI } = Math;
// Too big to be lifted, thrown or swallowed: bosses, nests, frigates, giants.
export const heavy = e => Boolean(e.def.boss || e.spBoss || e.sp || e.def.static || e.def.rooted || e.def.frigate || e.def.driven || e.def.eater || e.def.solo || e.def.sentry || e.def.spRole || e.champ || (e.def.radius || 0.3) * (e.scale || 1) > 0.75);
const weight = e => (e.elite || (e.def.armor || 0) >= 0.3 ? 3 : 1);
// Moves somebody a little if there is room there.
export function nudge(g, e, dx, dz) { const x = e.pos.x + dx, z = e.pos.z + dz; if (!g.enemyOk(e.def, x, z)) return false; e.pos.x = x; e.pos.z = z; return true; }
const loose = (g, e) => e.state === 'inside' && e.hp > 0 && !(e.inv > 0) && !(e.leapT > 0) && !e.under;

// ---------------- Belt ----------------
export function aimBelt(g, x, z) {
  const f = g.groundField; if (!f?.get) return 0; let best = 0, bv = -1;
  DIR.forEach(([dx, dz], i) => { const v = f.get(M.tileKey(x + dx, z + dz)); if (v !== undefined && Number.isFinite(v) && v > bv) { bv = v; best = i; } }); return best;
}
function belt(g, s, dt) {
  if (g.phase !== 'wave') return; const [dx, dz] = DIR[s.dir || 0], push = M.beltPush(s.lvl); let on = 0;
  for (const e of g.foesIn(s.x, s.z, 1)) { if (e.def.air || e.jumpY > 0.1 || abs(e.pos.x - s.x) > 0.56 || abs(e.pos.z - s.z) > 0.56 || !loose(g, e)) continue; on++; nudge(g, e, dx * push * (e.def.speed || 1) * (heavy(e) ? 0.3 : 1) * dt, dz * push * (e.def.speed || 1) * (heavy(e) ? 0.3 : 1) * dt); }
  for (const r of g.robots) if (r.moving && abs(r.pos.x - s.x) < 0.56 && abs(r.pos.z - s.z) < 0.56) { r.pos.x += dx * dt; r.pos.z += dz * dt; }
  if (on) s.fired = 0.1;
}
// ---------------- Trapdoor ----------------
function trap(g, s, dt) {
  if (s.op > 0) s.op -= dt; if (s.grab) { for (const e of s.grab) { e.holdT = 0.2; e.jumpY = max(-2.4, (e.jumpY || 0) - dt * 6); e.pos.x += (s.x - e.pos.x) * min(1, dt * 9); e.pos.z += (s.z - e.pos.z) * min(1, dt * 9); } if ((s.gT -= dt) <= 0) { for (const e of s.grab) if (g.enemies.includes(e)) { e.noLoot = true; g.killEnemy(e, 'void'); } s.grab = null; } return; }
  if (g.phase !== 'wave' || (s.cool -= dt) > 0) return;
  const on = g.foesIn(s.x, s.z, 1.1).filter(e => !e.def.air && !heavy(e) && loose(g, e) && abs(e.pos.x - s.x) < 0.72 && abs(e.pos.z - s.z) < 0.72); if (!on.length) { s.wait = 0; return; }
  // It holds on a moment for more to come: opening for one alone would be a waste.
  const room = M.trapRoom(s.lvl); let w = on.reduce((t, e) => t + weight(e), 0); s.wait = (s.wait || 0) + dt; if (w < min(3, room) && s.wait < 1.2) return;
  const go = []; w = 0; for (const e of on.sort((a, b) => weight(b) - weight(a))) if (w + weight(e) <= room) { go.push(e); w += weight(e); } if (!go.length) return;
  s.grab = go; s.gT = 0.45; s.op = 1.3; s.wait = 0; s.cool = 1 / M.STRUCTURES.trap.rate; s.fired = 0.2; s.kills = (s.kills || 0) + go.length; s.wkills = (s.wkills || 0) + go.length;
  g.sound.blip?.(90, 0.5, 0.16, 'sawtooth', -0.7); g.ringFx(s.x, 0.12, s.z, 0xff7a3a, 1.5, 0.5); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283; g.burst(s.x + sin(a), 0.3, s.z + cos(a), 0xe8f4ff, 1, 1); }
}
// ---------------- Crane ----------------
function crane(g, s, dt) {
  const st = g.statsNow(s), head = s.mesh.userData.parts.head;
  if (s.grab) {
    const e = s.grab[0]; if (!g.enemies.includes(e)) { s.grab = null; return; } const T = 1.7, k = 1 - (s.gT -= dt) / T, lift = k < 0.3 ? k / 0.3 : k > 0.86 ? max(0, 1 - (k - 0.86) / 0.14) : 1, w = max(0, min(1, (k - 0.25) / 0.6)), q = w * w * (3 - 2 * w);
    e.holdT = 0.2; e.jumpY = lift * 2.3; e.pos.x = s.from[0] + (s.to[0] - s.from[0]) * q; e.pos.z = s.from[1] + (s.to[1] - s.from[1]) * q; s.aim = Math.atan2(e.pos.x - s.x, e.pos.z - s.z); if (head) head.rotation.y = s.aim; s.hook = [hypot(e.pos.x - s.x, e.pos.z - s.z), e.jumpY + 0.5];
    if (s.gT > 0) return; s.grab = null; e.jumpY = 0; e.holdT = 0.5; const x = e.pos.x, z = e.pos.z; g.explosionFx(x, z, 1.1, 0xffc02a, 0.7); g.debris(x, 0.4, z, 0x8a7a50, 8, 4); g.shake = max(g.shake || 0, 0.16);
    for (const o of [...g.foesIn(x, z, st.splash)]) if (o !== e && !o.def.air && loose(g, o)) { g.hitEnemy(o, st.dmg, 'turret'); if (g.enemies.includes(o) && !heavy(o)) { const d = hypot(o.pos.x - x, o.pos.z - z) || 1; nudge(g, o, (o.pos.x - x) / d * 0.6, (o.pos.z - z) / d * 0.6); o.slow = max(o.slow, 1); } } if (g.enemies.includes(e)) g.hitEnemy(e, st.dmg * 2, 'turret'); return;
  }
  s.hook = null; if (g.phase !== 'wave') return; if ((s.cool -= dt) > 0) { if (head) head.rotation.y += sin(g.time * 0.7) * dt * 0.4; return; }
  let best = null; const near = []; for (const e of g.foesIn(s.x, s.z, st.range)) { if (e.def.air || !loose(g, e) || e.vis < 0.5) continue; near.push(e); if (!heavy(e) && !(e.holdT > 0) && (!best || e.hp > best.hp)) best = e; } if (!best) { s.cool = 0.3; return; }
  // Down where most of the others are.
  let to = best, bc = -1; for (const e of near.slice(0, 40)) { let c = 0; for (const o of near) if (o !== best && hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < st.splash) c++; if (c > bc) { bc = c; to = e; } }
  s.grab = [best]; s.gT = 1.7; s.from = [best.pos.x, best.pos.z]; s.to = [to.pos.x, to.pos.z]; s.cool = 1 / st.rate; s.fired = 0.2; g.sound.blip?.(260, 0.25, 0.08, 'square', 0.5);
}
// ---------------- Speaker ----------------
export const beatOf = g => { const m = g.sound?.music; return m?.bpm && m.mode === 'fight' && m.i ? floor(m.i / 8) : floor((g.time || 0) * 1.05); };
function speaker(g, s) {
  const b = beatOf(g); if (b === s.beat) return; s.beat = b; s.fired = 0.22; if (g.phase !== 'wave') return; const st = g.statsNow(s), l = g.foesIn(s.x, s.z, st.range); if (!l.length) return;
  g.ringFx(s.x, 0.25, s.z, 0xff5ad0, st.range, 0.42);
  for (const e of [...l]) { if (!loose(g, e)) continue; const twice = e.beatAt === b; e.beatAt = b; g.hitEnemy(e, st.dmg * (s.boostK || 1) * (twice ? 1.6 : 1), 'turret'); if (twice || !g.enemies.includes(e) || heavy(e)) continue; const d = hypot(e.pos.x - s.x, e.pos.z - s.z) || 1; nudge(g, e, (e.pos.x - s.x) / d * 0.22, (e.pos.z - s.z) / d * 0.22); g.chillHit(e, 0.25, s, 0.15); }
}
export const ACT = { belt, trap, crane, speaker };

// ---------------- Fusion ----------------
const ready = s => !s.dead && !(s.build > 0) && !s.garrison;
export const fusable = (g, s) => M.FUSABLE.includes(s.type) && ready(s) && (s.fu || 0) < M.fuseMax(g.save);
const same = (a, b) => a.type === b.type && (a.fu || 0) === (b.fu || 0);
// Only four that touch each other: a square of two by two or a row of four (César, 29-12-2026: «para que no haya líos de que te quitan torretas que
// no tenías contempladas»). Every shape a piece can be part of, as steps from it.
const SHAPES = []; for (const [ax, az] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) SHAPES.push([[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, z]) => [ax + x, az + z]));
for (let i = 0; i < 4; i++) { SHAPES.push([0, 1, 2, 3].map(k => [k - i, 0])); SHAPES.push([0, 1, 2, 3].map(k => [0, k - i])); }
const tileMap = g => { const at = new Map(); for (const o of g.structures) if (!M.STRUCTURES[o.type].flat) at.set(M.tileKey(o.x, o.z), o); return at; };
// The other three it would join with, or none: the group that costs least to even out (squares first).
export function mates(g, s, at = tileMap(g), out = null) {
  let best = [], bc = Infinity; for (const shape of SHAPES) { const l = []; for (const [dx, dz] of shape) { const o = at.get(M.tileKey(s.x + dx, s.z + dz)); if (o && same(o, s) && ready(o) && !out?.has(o)) l.push(o); else break; } if (l.length < 4) continue; const c = fuseCost(l); if (c < bc) { bc = c; best = l.filter(o => o !== s); } } return best;
}
// How many like it touch it, one after another (itself included), and how many there are in the whole station.
export function near(g, s) { const at = tileMap(g), seen = new Set([s]), todo = [s]; while (todo.length) { const o = todo.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = at.get(M.tileKey(o.x + dx, o.z + dz)); if (q && !seen.has(q) && same(q, s) && ready(q)) { seen.add(q); todo.push(q); } } } return { touch: [...seen], all: g.structures.filter(o => same(o, s) && ready(o)).length }; }
export const fuseCost = l => { const top = max(...l.map(s => s.lvl)); return l.reduce((t, s) => t + M.invested(s.type, top, s.fu) - M.invested(s.type, s.lvl, s.fu), 0); };
export function fuse(g, s, quiet = false, group = null) {
  if (g.phase !== 'build' || g.mission || !fusable(g, s)) return false; const l = group || mates(g, s); if (l.length < 3) { if (!quiet) g.toast('Tienen que estar las cuatro pegadas: en fila o en cuadrado.'); return false; } const all = [s, ...l], c = fuseCost(all); if (g.save.scrap < c) { if (!quiet) g.toast('Te falta chatarra para igualar sus niveles.'); return false; }
  g.save.scrap -= c; const top = max(...all.map(o => o.lvl)), hp = all.reduce((t, o) => t + o.hp / o.maxHp, 0) / 4; for (const k of ['dmg', 'kills', 'wdmg', 'wkills', 'rep', 'wrep', 'slw', 'wslow']) { const t = all.reduce((n, o) => n + (o[k] || 0), 0); if (t) s[k] = t; } if (all.some(o => o.star)) s.star = true;
  for (const o of l) { g.lightning([new THREE.Vector3(o.x, 0.8, o.z), new THREE.Vector3((o.x + s.x) / 2, 1.6, (o.z + s.z) / 2), new THREE.Vector3(s.x, 0.9, s.z)], 0xffe08a); g.burst(o.x, 0.6, o.z, 0xffd24a, 10, 3); g.scene.remove(o.mesh); if (o.scaf) g.scene.remove(o.scaf); }
  const gone = new Set(l); g.structures = g.structures.filter(o => !gone.has(o)); s.fu = (s.fu || 0) + 1; s.lvl = top; s.stc = null; g.refit(s, hp); g.fieldsDirty = true;
  g.ringFx(s.x, 0.2, s.z, 0xffd24a, 2.2 + s.fu * 0.6, 0.7); g.glowFx?.(s.x, 0.8, s.z, 0xffe08a, 1.6 + s.fu * 0.4, 0.5); if (!quiet) { W.sunburst(g, s.x, s.z, { color: 0xffd24a, size: 7 + s.fu * 3 }); g.sound.stinger?.('victory'); done(g, 1, s.fu); if (g.selected?.ref === s) g.openPanel('select'); } return true;
}
const done = (g, n, fu) => { g.unlock('fusion'); if (fu >= 3) g.unlock('fusion_mk4'); g.checkAchievements(); g.updateHud(true); g.persist(); g.toast(n > 1 ? `${n} fusiones hechas. Puedes mover las nuevas donde quieras.` : `Nace una Mk ${['I', 'II', 'III', 'IV'][fu]}: ${M.fuseGain(fu)}`); };
// Every group of four that touch, each piece in one group only. The panel asks every time it opens, so it goes through the station once.
export function groups(g) {
  const at = tileMap(g), out = new Set(), l = []; if (!M.fuseMax(g.save)) return l;
  for (const s of [...g.structures].sort((a, b) => a.z - b.z || a.x - b.x)) { if (out.has(s) || !fusable(g, s)) continue; const m = mates(g, s, at, out); if (m.length < 3) continue; const q = [s, ...m]; for (const o of q) out.add(o); l.push(q); } return l;
}
export function fuseAll(g) {
  if (g.phase !== 'build' || g.mission) return { n: 0 }; let n = 0, top = 0;
  for (const q of groups(g)) { const s = q[0]; if (!g.structures.includes(s) || !fuse(g, s, true, q.slice(1))) continue; n++; top = max(top, s.fu); }
  if (n) { g.sound.stinger?.('victory'); g.shake = 0.2; done(g, n, top); if (g.panel) g.openPanel(g.panel); } return { n };
}
export function split(g, s) {
  if (g.phase !== 'build' || !s.fu || s.dead) return false; const spots = [], taken = new Set(g.structures.map(o => M.tileKey(o.x, o.z))); for (let i = 0; i < 3; i++) { const t = M.freeTileNear(g.saveLike(), s.x, s.z, taken); if (!t) break; taken.add(M.tileKey(t.x, t.z)); spots.push(t); }
  if (spots.length < 3) { g.toast('No hay tres huecos libres cerca para separarla.'); return false; } s.fu--; s.stc = null; const hp = s.hp / s.maxHp; g.refit(s, hp); for (const t of spots) { g.breakFrost?.(M.tileKey(t.x, t.z)); g.addStructure(s.type, t.x, t.z, s.lvl, hp, true, { fu: s.fu }); g.burst(t.x, 0.5, t.z, 0xffd24a, 8, 2); } g.fieldsDirty = true; g.sound.build(); g.updateHud(true); g.persist(); g.openPanel('select'); return true;
}
// The four that would join, marked on the floor while the panel of one of them is open.
export function mark(g, l) {
  if (g.fuseMark) { g.scene.remove(g.fuseMark); g.fuseMark = null; } if (!l?.length) return;
  const h = g.fuseMark = new THREE.Group(), geo = mark.geo ||= new THREE.RingGeometry(0.58, 0.7, 4, 1, Math.PI / 4), mat = mark.mat ||= new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false });
  for (const o of l) { const r = new THREE.Mesh(geo, mat); r.rotation.x = -Math.PI / 2; r.position.set(o.x, 0.06, o.z); r.renderOrder = 8; h.add(r); } g.scene.add(h);
}
const MKS = ['I', 'II', 'III', 'IV'], pct = v => `${Math.round(v * 100)} %`, dec = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
// What you get, in figures: the four as they are now against the one they become.
export function fuseTable(g, s) {
  const fu = s.fu || 0, a = M.structureStats(s.type, s.lvl, g.save.research, g.save, fu), b = M.structureStats(s.type, s.lvl, g.save.research, g.save, fu + 1), rows = [], add = (name, x, y, better = true) => rows.push([name, x, y, better]);
  const dps = t => t.dmg * (t.rate || 0) * (t.multi || 1) * (t.missiles || 1);
  if (a.dmg) add('Daño por segundo', fmt(dps(a) * 4), fmt(dps(b)));
  if (s.type === 'shield') add('Daño que quita', pct(1 - M.shieldK(fu)), pct(1 - M.shieldK(fu + 1)));
  if (s.type === 'beacon') { add('Cadencia que da', `+${pct(a.rateBoost)}`, `+${pct(b.rateBoost)}`); add('Alcance que da', `+${dec(a.rangeBoost)}`, `+${dec(b.rangeBoost)}`); }
  if (s.type === 'amplifier') add('Daño que da', `+${pct(a.boost)} cada uno`, `+${pct(b.boost)}`);
  if (s.type === 'medbay') add('Cura por segundo', pct1(a.heal), pct1(b.heal));
  add(a.dmg ? 'Alcance' : 'Radio que cubre', dec(a.range), dec(b.range)); add('Vida', fmt(a.hp * 4), fmt(b.hp)); add('Casillas', '4', '1'); add('Energía', M.structPower(s.type, g.save, fu) * 4, M.structPower(s.type, g.save, fu + 1), false);
  return `<table class="dv-fuse"><tr><th></th><th>Cuatro ${fu ? M.MK[fu] : 'sueltas'}</th><th>Una ${M.MK[fu + 1]}</th></tr>${rows.map(([n, x, y, up]) => `<tr><td>${n}</td><td>${x}</td><td class="${up ? 'up' : ''}">${y}</td></tr>`).join('')}</table>`;
}
const pct1 = v => `${dec(v * 100)} %`;
// What reaches a piece right now from the ones that help, and whether another one would add anything.
export function helpHtml(g, s) {
  if (s.dead || M.STRUCTURES[s.type].flat) return ''; const hits = t => g.structures.filter(o => o !== s && o.type === t && !o.dead && !(o.build > 0) && hypot(o.x - s.x, o.z - s.z) <= M.structureStats(t, o.lvl, {}, null, o.fu).range), li = [], gun = M.STRUCTURES[s.type].dmg > 0;
  const b = hits('beacon'), a = hits('amplifier'), e = hits('shield'), m = hits('medbay');
  if (gun && b.length) { const r = max(...b.map(o => M.structureStats('beacon', o.lvl, {}, null, o.fu).rateBoost)); li.push(`<b>Baliza: dispara un ${pct(r)} más rápido.</b> ${b.length > 1 ? `Le llegan ${b.length}, pero solo cuenta la mejor.` : 'Otra baliza aquí no sumaría nada.'}`); }
  if (gun && a.length) { const r = a.reduce((t, o) => t + M.structureStats('amplifier', o.lvl, {}, null, o.fu).boost, 0); li.push(`<b>${a.length > 1 ? `${a.length} amplificadores` : 'Amplificador'}: +${pct(r)} de daño.</b> Estos sí se suman.`); }
  if (e.length) li.push(`<b>Escudo: recibe un ${pct(1 - Math.min(...e.map(o => M.shieldK(o.fu))))} menos de daño.</b> ${e.length > 1 ? `La cubren ${e.length}, pero solo cuenta el mejor.` : 'Otro escudo encima no sumaría.'}`);
  if (m.length) li.push(`<b>${m.length > 1 ? `${m.length} torres` : 'Torre'} de reparación.</b> Entre todo lo que cura, como mucho un ${pct(M.MECH_CAP)} de su vida por segundo.`);
  return li.length ? `<div class="dv-helped"><h5>Lo que le llega</h5><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div>` : gun ? '<p class="dv-meta">No le llega ninguna baliza, amplificador ni escudo.</p>' : '';
}
// What the panel of a turret says about it.
export function fuseHtml(g, s, btn, cost) {
  mark(g, null); const top = M.fuseMax(g.save); if (!M.FUSABLE.includes(s.type) || s.dead || g.mission || (!top && !s.fu)) return ''; const fu = s.fu || 0; let out = '';
  if (fu < top) {
    const l = mates(g, s), ok = l.length === 3, c = ok ? fuseCost([s, ...l]) : 0; if (ok) mark(g, [s, ...l]); const n = ok ? null : near(g, s);
    out += `<div class="dv-fusebox"><h5>Fusión: cuatro en una ${M.MK[fu + 1]} <button type="button" class="dv-chipx" data-act="gloss" data-arg="fusion">Cómo va ⓘ</button></h5>${fuseTable(g, s)}<p>${ok ? 'Se unen las cuatro marcadas en amarillo, y solo esas.' : `Faltan: pon cuatro iguales pegadas, <b>en fila o en cuadrado de 2×2</b>. ${n.touch.length > 1 ? `Aquí se tocan ${n.touch.length}.` : 'A esta no la toca ninguna igual.'} En la estación tienes ${n.all}: puedes moverlas.`}${c ? ` Pagas ${fmt(c)} por igualar los niveles.` : ''}</p>${ok ? btn('fuse', `Fusionar estas cuatro en una ${M.MK[fu + 1]}`, c ? cost(c) : 'gratis', g.phase === 'build' && g.save.scrap >= c, 'primary') : ''}</div>`;
  } else if (fu < 3) out += `<p class="dv-meta">La ${M.MK[fu + 1]} se abre en la oleada ${M.FUSE_AT[fu] || 110}.</p>`;
  if (fu) out += btn('unfuse', `Separar en cuatro ${fu > 1 ? M.MK[fu - 1] : 'sueltas'}`, 'gratis', g.phase === 'build'); return out;
}
export function fuseAllHtml(g, btn) {
  if (!M.fuseMax(g.save) || g.mission) return ''; const l = groups(g), n = l.length, c = l.reduce((t, x) => t + fuseCost(x), 0);
  return `<h4>Fusión <button type="button" class="dv-chipx" data-act="gloss" data-arg="fusion">Cómo va ⓘ</button></h4><p class="dv-meta">Cuatro torretas iguales pegadas, en fila o en cuadrado de 2×2, se unen en una más fuerte que ocupa una casilla. Las que no estén así se quedan como están.</p>${n ? `<div class="dv-actions col">${btn('fuseall', `Fusionar ${n === 1 ? 'el grupo que tienes preparado' : `los ${n} grupos que tienes preparados`}`, c ? fmt(c) : 'gratis', g.phase === 'build' && g.save.scrap >= c, 'primary')}</div>` : '<p class="dv-meta">Ahora no tienes ningún grupo de cuatro pegadas.</p>'}`;
}
