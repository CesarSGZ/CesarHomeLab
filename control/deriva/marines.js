// DERIVA: the fleet's marines. Six trades with their own look and way of fighting, that drop in pairs all over the station instead of
// walking about in one block, and that never stay stuck: if a pair makes no headway it lights its jetpacks and jumps over.
//   dress(mesh, kind)   puts each trade's kit on the ordinary marine's body (models.js)
//   Marines             who goes where, how they move, what each one does. g.allies is still the list the rest of the game looks at
//                       (the mercenaries are in it too, with merc: true, and look after themselves: mercs.js).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';

const { box, pivot } = { box: (...a) => V.box(...a), pivot: (...a) => V.pivot(...a) }, TORUS = new THREE.TorusGeometry(0.16, 0.03, 5, 14), CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = a => a[Math.floor(Math.random() * a.length)], lit = m => { m.userData.noFlash = true; return m; };
// dmg and rate against an ordinary marine's, so that all together they are worth what they always were.
export const TRADES = Object.freeze({
  fusilero: { name: 'Fusilero', armor: 0x5a7a6a, accent: 0x55c8ff, dmg: 1, rate: 1, range: 5.5, hp: 1, speed: 3.6, shot: 0x9ff6ff },
  granadero: { name: 'Granadero', armor: 0x7a5a3a, accent: 0xff9a3c, dmg: 3.4, rate: 0.26, range: 6.5, hp: 1.1, speed: 3.2, shot: 0xffb060 },
  medica: { name: 'Médica', armor: 0xd8e4ea, accent: 0x6dff9c, dmg: 0.55, rate: 0.8, range: 5, hp: 1, speed: 4.1, shot: 0x6dff9c },
  tirador: { name: 'Tirador', armor: 0x3a4a5a, accent: 0xff5a5a, dmg: 5, rate: 0.26, range: 10, hp: 0.75, speed: 3.6, shot: 0xff8a8a },
  escudera: { name: 'Escudera', armor: 0x4a5a8a, accent: 0xf2c14e, dmg: 1.7, rate: 0.5, range: 3, hp: 2.6, speed: 3.4, shot: 0xf2c14e },
  zapador: { name: 'Zapador', armor: 0x8a7a30, accent: 0xffe066, dmg: 0.8, rate: 1, range: 5, hp: 1.1, speed: 3.6, shot: 0xffe066 },
});
const ORDER = ['fusilero', 'escudera', 'granadero', 'medica', 'tirador', 'zapador'];
export function dress(mesh, kind) {
  const p = mesh.userData.parts, t = TRADES[kind], c = t.accent, T = p.torso, H = p.head, A = p.arms; p.kit = []; const jets = p.jets = [];
  for (const s of [-1, 1]) { box(T, 0.1, 0.28, 0.1, s * 0.11, 0.2, -0.3, 0x2b3038); const f = lit(box(T, 0.08, 0.16, 0.08, s * 0.11, -0.02, -0.3, 0xffc060, 0xff7a20)); f.visible = false; jets.push(f); }
  if (kind === 'fusilero') { box(H, 0.28, 0.06, 0.3, 0, 0.25, 0, t.armor); lit(box(T, 0.16, 0.05, 0.03, 0, 0.1, 0.15, c, c)); box(H, 0.02, 0.2, 0.02, -0.12, 0.34, -0.08, 0x2b3038); }
  else if (kind === 'granadero') { box(T, 0.48, 0.12, 0.34, 0, 0.36, 0, 0x5a4028); for (let i = 0; i < 4; i++) box(T, 0.07, 0.09, 0.07, -0.15 + i * 0.1, 0.06, 0.16, 0x6a8a4a); const d = new THREE.Mesh(CYL, V.mat(0x3b4452)); d.scale.set(0.11, 0.18, 0.11); d.rotation.x = Math.PI / 2; d.position.set(0.06, -0.02, 0.36); A.add(d); box(A, 0.13, 0.13, 0.2, 0.06, 0, 0.58, 0x262c36); lit(box(A, 0.09, 0.09, 0.02, 0.06, 0, 0.69, c, c)); box(H, 0.3, 0.1, 0.16, 0, 0.1, 0.12, 0x4a3a28); }
  else if (kind === 'medica') { box(T, 0.34, 0.36, 0.16, 0, 0.18, -0.24, 0xf0f4f8); lit(box(T, 0.18, 0.06, 0.02, 0, 0.2, -0.33, 0xff5a5a, 0xc02020)); lit(box(T, 0.06, 0.18, 0.02, 0, 0.2, -0.33, 0xff5a5a, 0xc02020)); const r = new THREE.Mesh(TORUS, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 })); r.rotation.x = Math.PI / 2; r.position.y = 0.36; r.userData.noFlash = true; H.add(r); p.halo = r; box(H, 0.28, 0.05, 0.28, 0, 0.24, 0, c, 0x205030); }
  else if (kind === 'tirador') { for (let i = 0; i < 3; i++) { const q = box(T, 0.34 - i * 0.05, 0.16, 0.03, 0, 0.3 - i * 0.14, -0.24 - i * 0.05, i % 2 ? 0x2c3844 : 0x364656); q.rotation.x = 0.25; p.kit.push(q); } box(H, 0.3, 0.2, 0.28, 0, 0.2, -0.03, 0x2c3844); const s = box(T, 0.3, 0.1, 0.3, 0, 0.38, 0, 0xc03a3a); s.castShadow = false; box(A, 0.05, 0.05, 0.8, 0.06, 0.02, 0.75, 0x262c36); lit(box(A, 0.06, 0.08, 0.16, 0.06, 0.1, 0.3, c, 0x901818)); }
  else if (kind === 'escudera') { const s = p.shield = pivot(A, -0.1, -0.06, 0.42); box(s, 0.52, 0.72, 0.05, 0, 0, 0, t.armor); box(s, 0.56, 0.06, 0.06, 0, 0.34, 0, 0x9aa6b4); lit(box(s, 0.3, 0.07, 0.03, 0, 0.2, 0.03, 0x9ff6ff, 0x3aa0c0)); lit(box(s, 0.06, 0.4, 0.03, 0, -0.1, 0.035, c, 0x7a5a10)); box(H, 0.06, 0.16, 0.28, 0, 0.3, -0.02, c, 0x3a2a00); for (const q of [-1, 1]) box(T, 0.2, 0.14, 0.34, q * 0.3, 0.36, 0, t.armor); }
  else if (kind === 'zapador') { box(H, 0.3, 0.1, 0.32, 0, 0.26, 0.01, c); box(H, 0.34, 0.03, 0.4, 0, 0.22, 0.04, c); box(T, 0.3, 0.34, 0.18, 0, 0.2, -0.26, 0x4a4430); const a = p.claw = pivot(T, 0.16, 0.42, -0.26); box(a, 0.05, 0.3, 0.05, 0, 0.14, 0, 0x8796a8); box(a, 0.05, 0.05, 0.26, 0, 0.28, 0.12, 0x8796a8); lit(box(a, 0.09, 0.09, 0.09, 0, 0.28, 0.27, 0xfff2b0, 0xffc030)); for (let i = 0; i < 3; i++) box(T, 0.42, 0.03, 0.02, 0, 0.08 + i * 0.09, 0.145, i % 2 ? 0x1c222b : c); }
  return mesh;
}
export class Marines {
  constructor(g) { this.g = g; this.squads = 0; this.sentries = []; }
  list() { return this.g.allies.filter(a => !a.merc); }
  clear() { for (const s of this.sentries) this.g.scene.remove(s.mesh); this.sentries = []; this.posts = null; }
  // n marines in pairs, each pair in a capsule of its own that falls where it is most needed (and not where another pair already is).
  drop(n, k, squad) {
    const g = this.g, zones = this.zones(); let left = n, i = 0; this.squads++; const taken = new Map(); for (const a of this.list()) taken.set(a.zone, (taken.get(a.zone) || 0) + 1);
    while (left > 0) {
      const two = Math.min(2, left); left -= two; const z = zones.sort((a, b) => b.need / (1 + (taken.get(b.id) || 0)) - a.need / (1 + (taken.get(a.id) || 0)))[0], at = z && this.spot(z.id); if (!at) break; taken.set(z.id, (taken.get(z.id) || 0) + two); const first = this.squads + i * 2, zone = z.id;
      g.after(0.25 * i++, () => { if (g.phase !== 'wave') return; const pod = V.supplyPod(); g.ringFx(at.x, 0.1, at.z, 0x55c8ff, 1.8, 0.7); g.hz.fall(at.x, at.z, 0.7, pod, () => {
        if (g.phase !== 'wave') return; g.explosionFx(at.x, at.z, 1.1, 0x9ff6ff, 0.3); g.debris(at.x, 0.3, at.z, 0x6a7484, 8, 4); g.addShake(0.15); for (let j = 0; j < two; j++) { const a = g.spawnAlly(at.x + (j ? 0.5 : -0.5), at.z, k, ORDER[(first + j) % ORDER.length]); a.zone = zone; a.hop = { x0: at.x, z0: at.z, x1: a.pos.x, z1: a.pos.z, t: 0, d: 0.35 }; } }, 0x55c8ff); });
    }
    if (squad) g.whisper('FLOTA: Escuadrón en tierra, repartido por la estación. Os cubrimos.');
  }
  // The big zones, with how badly each one needs somebody: who is inside it, its hatches under attack, and a little of everything else.
  zones() {
    const g = this.g, need = new Map(); for (const id of g.mission ? [...new Set([...g.floor.values()].map(t => t.area))].filter(a => M.AREAS[a].wide) : g.bigZones()) if (!g.detach?.areas.includes(id)) need.set(id, 1.5 + Math.random()); need.set(g.mission ? [...need.keys()][0] : 'core', 2);
    for (const e of g.enemies) { if (e.state === 'approach' || e.def.static) continue; const z = g.zoneOf(e.pos.x, e.pos.z), v = (e.lead || e.def.boss ? 6 : 0.4) + (g.coreSet?.has(e) ? 3 : 0); if (need.has(z)) need.set(z, need.get(z) + v); } for (const h of g.hatches.values()) if (h.hp < h.maxHp || h.broken) { const z = h.def.area; if (need.has(z)) need.set(z, need.get(z) + 4); }
    return [...need].map(([id, v]) => ({ id, need: v }));
  }
  spot(zone) { const l = this.g.zoneTiles(zone).filter(t => this.g.walkable(t.x, t.z) && !this.g.structAt?.has(M.tileKey(t.x, t.z))); if (!l.length) return null; const a = M.AREAS[zone], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2; let b = null, bs = 1e9; for (let i = 0; i < 8; i++) { const t = rnd(l), s = Math.hypot(t.x - cx, t.z - cz) * 0.5 + Math.random() * 6 + this.list().filter(m => Math.hypot(m.pos.x - t.x, m.pos.z - t.z) < 2.5).length * 4; if (s < bs) { bs = s; b = t; } } return b; }
  update(dt) {
    const g = this.g, list = this.list(); for (const s of [...this.sentries]) this.sentry(s, dt); if (!list.length) return;
    // Every 3 s, somebody in a quiet zone goes to one that has too much on its hands.
    if ((this.moveT = (this.moveT || 0) - dt) <= 0) { this.moveT = 3; const z = this.zones(), n = new Map(); for (const a of list) n.set(a.zone, (n.get(a.zone) || 0) + 1); const load = x => x.need / (0.5 + (n.get(x.id) || 0)); z.sort((a, b) => load(b) - load(a)); const hot = z[0], cold = [...z].reverse().find(x => n.get(x.id) > 0 && x.need < 4); if (hot && cold && hot !== cold && load(hot) > 4 * load(cold)) for (const a of list.filter(x => x.zone === cold.id && !x.target).slice(0, 2)) { a.zone = hot.id; a.post = null; } }
    list.forEach((a, i) => this.one(a, i, dt, list));
  }
  one(a, i, dt, list) {
    const g = this.g, t = TRADES[a.kind] || TRADES.fusilero; if (a.flashT > 0 && (a.flashT -= dt) <= 0) V.flash(a.mesh, false); a.moving = a.firing = a.work = false; a.cool -= dt; a.think = (a.think || 0) - dt;
    if (a.hop) { const h = a.hop; h.t += dt; const k = Math.min(1, h.t / h.d); a.pos.set(h.x0 + (h.x1 - h.x0) * k, 0, h.z0 + (h.z1 - h.z0) * k); a.y = Math.sin(k * Math.PI) * Math.min(2.6, 0.8 + h.d); a.dir.set(h.x1 - h.x0, 0, h.z1 - h.z0 || 0.01); if (Math.random() < 0.6) g.burst(a.pos.x, a.y + 0.3, a.pos.z, 0xffb060, 1, 1); if (k >= 1) { a.hop = null; a.y = 0; a.stall = 0; g.burst(a.pos.x, 0.1, a.pos.z, 0x9aa6b4, 5, 1.6); } return; }
    // The medic looks after whoever is worst nearby; the sapper, after turrets, and leaves a little gun behind.
    if (a.kind === 'medica' || a.kind === 'zapador') { if (a.think <= 0) { a.think = 0.5; let b = null, bf = 0.92; const see = (o, x, z, f) => { if (f < bf && Math.hypot(x - a.pos.x, z - a.pos.z) < 9) { bf = f; b = { o, x, z }; } }; if (a.kind === 'medica') { for (const o of [...g.allies, ...g.robots]) if (o !== a) see(o, o.pos.x, o.pos.z, o.hp / o.maxHp); if (!g.player.dead) see(g.player, g.player.pos.x, g.player.pos.z, g.player.hp / g.playerMax()); } else for (const s of g.structures) if (!s.dead && !s.build) see(s, s.x, s.z, s.hp / s.maxHp); a.care = b; }
      const c = a.care; if (c && c.o.hp > 0) { const x = c.o.pos?.x ?? c.x, z = c.o.pos?.z ?? c.z, d = Math.hypot(x - a.pos.x, z - a.pos.z); if (d > 2.4) { this.go(a, { x, z }, t.speed, dt, list); return; } a.work = true; a.dir.set(x - a.pos.x, 0, z - a.pos.z); const max = c.o === g.player ? g.playerMax() : c.o.maxHp, used = g.healUsed?.get(c.o) || 0, f = Math.min(0.03 * dt, M.MECH_CAP * dt - used); if (f > 0) { c.o.hp = Math.min(max, c.o.hp + max * f); g.healUsed?.set(c.o, used + f); } if (Math.random() < dt * 5) g.lightning([v3(a.pos.x, 0.8, a.pos.z), v3(x, 0.7, z)], t.accent); if (c.o.hp >= max * 0.98) a.care = null; return; }
      if (a.kind === 'zapador' && !a.gun && a.target && this.sentries.length < 6) { a.gun = true; this.build(a); } }
    if (a.think <= 0 || !a.target || !g.enemies.includes(a.target)) { a.think = 0.35; a.target = this.pick(a, t); }
    const e = a.target;
    if (e && g.enemies.includes(e)) {
      const d = Math.hypot(e.pos.x - a.pos.x, e.pos.z - a.pos.z) - (e.def.radius || 0); a.dir.set(e.pos.x - a.pos.x, 0, e.pos.z - a.pos.z).normalize();
      if (d <= a.range) { // in reach: fire, and do not stand still like a post
        if (a.cool <= 0) { a.cool = 1 / a.rate; a.firing = true; this.fire(a, e, t); } if ((a.kind === 'tirador' || a.kind === 'granadero') && d < 2.6) this.go(a, { x: a.pos.x - a.dir.x * 3, z: a.pos.z - a.dir.z * 3 }, t.speed * 0.8, dt, list, true); else if (a.kind === 'escudera' && d > 1.6) this.go(a, e.pos, t.speed, dt, list); else { const s = Math.sin(g.animT * 0.9 + a.seed * 20) * 0.7; this.go(a, { x: a.pos.x + a.dir.z * s, z: a.pos.z - a.dir.x * s }, t.speed * 0.45, dt, list, true); } return; }
      this.go(a, e.pos, t.speed, dt, list); return;
    }
    if (!a.post || Math.random() < dt * 0.12) a.post = this.spot(a.zone) || this.spot('core'); if (a.post && Math.hypot(a.post.x - a.pos.x, a.post.z - a.pos.z) > 0.6) this.go(a, a.post, t.speed, dt, list);
  }
  // Whoever is close; else somebody in its zone. Never one outside the hull (it used to wait for those for ever).
  pick(a, t) {
    const g = this.g; let b = null, bs = 1e9; for (const e of g.enemies) { if (e.state === 'approach' || e.hp <= 0 || (e.vis ?? 1) < 0.5 || e.leapT > 0 || e.under || e.def.eater) continue; const x = Math.round(e.pos.x), z = Math.round(e.pos.z), k = M.tileKey(x, z), d = Math.hypot(e.pos.x - a.pos.x, e.pos.z - a.pos.z); if (d > a.range && (!g.floor.has(k) || g.detachKeys?.has(k) || g.eaten?.has(k))) continue; const area = g.zoneOf(e.pos.x, e.pos.z), core = g.coreSet?.has(e), s = (core && d >= a.range ? 2 + d * 0.3 : d + (d < a.range ? 0 : area === a.zone ? 3 : 14)) - (e.lead ? 2 : 0) - (a.kind === 'tirador' ? Math.min(4, (e.maxHp / (e.hk || 1)) > 400 ? 4 : 0) : 0); if (s < bs && (d < 24 || core)) { bs = s; b = e; } } return b;
  }
  fire(a, e, t) {
    const g = this.g, from = v3(a.pos.x + a.dir.x * 0.5, 0.66, a.pos.z + a.dir.z * 0.5);
    if (a.kind === 'granadero') { const d = 0.5; g.shoot(v3(a.pos.x, 0.9, a.pos.z), v3((e.pos.x - a.pos.x) / d, 0, (e.pos.z - a.pos.z) / d), a.dmg, 'ally', t.shot, d, { shell: true, splash: 1.5, arc: 1.6 }); }
    else if (a.kind === 'tirador') { g.lightning([from, v3(e.pos.x, 0.6, e.pos.z)], t.shot); g.burst(e.pos.x, 0.6, e.pos.z, t.shot, 5, 3); g.hitEnemy(e, a.dmg, 'ally'); }
    else if (a.kind === 'escudera') for (let i = -1; i <= 1; i++) { const q = Math.atan2(a.dir.x, a.dir.z) + i * 0.2; g.shoot(from.clone(), v3(Math.sin(q) * 22, 0, Math.cos(q) * 22), a.dmg / 2.2, 'ally', t.shot, 0.22); }
    else g.shoot(from, a.dir.clone().multiplyScalar(26), a.dmg, 'ally', t.shot, 0.45);
  }
  // One step towards somewhere. No headway for 1.4 s: over the top with the jetpack, to the tile four steps further on.
  go(a, goal, speed, dt, list, loose = false) {
    const g = this.g; let gx = goal.x, gz = goal.z; if (!loose && !g.walkable(Math.round(gx), Math.round(gz))) { let b = null, bd = 99; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (g.walkable(Math.round(gx) + dx, Math.round(gz) + dz) && Math.hypot(dx, dz) < bd) { bd = Math.hypot(dx, dz); b = [Math.round(gx) + dx, Math.round(gz) + dz]; } if (b) [gx, gz] = b; }
    const to = { x: gx, z: gz }, step = loose ? to : g.robotGoalStep(a, to); if (step.tp) { if (Math.hypot(Math.round(a.pos.x) - a.pos.x, Math.round(a.pos.z) - a.pos.z) < 0.3) { a.portalLock = null; g.usePortal(a, a.pos); return; } step.x = Math.round(a.pos.x); step.z = Math.round(a.pos.z); }
    let vx = step.x - a.pos.x, vz = step.z - a.pos.z; const l = Math.hypot(vx, vz); if (l < 0.02) return; const s = Math.min(l, speed * dt) / l; vx *= s; vz *= s;
    for (const o of list) { if (o === a || o.hop) continue; const dx = a.pos.x - o.pos.x, dz = a.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.6 && d2 > 1e-6) { const d = Math.sqrt(d2), k = (0.78 - d) * Math.min(1, dt * 5); vx += (dx / d) * k; vz += (dz / d) * k; } }
    const x0 = a.pos.x, z0 = a.pos.z; if (!g.solidAround(a.pos.x + vx, a.pos.z, 0.16)) a.pos.x += vx; if (!g.solidAround(a.pos.x, a.pos.z + vz, 0.16)) a.pos.z += vz; a.moving = true; if (!a.firing && !a.target) a.dir.set(vx, 0, vz); if (loose) return;
    const made = Math.hypot(a.pos.x - x0, a.pos.z - z0); a.stall = made < speed * dt * 0.35 ? (a.stall || 0) + dt : Math.max(0, (a.stall || 0) - dt * 2);
    // Going round in circles also counts: every 2.5 s it has to be somewhere else.
    if ((a.markT = (a.markT || 0) + dt) > 2.5) { if (a.mark && Math.hypot(a.pos.x - a.mark.x, a.pos.z - a.mark.z) < 0.9 && l > 0.4) a.stall = 9; a.markT = 0; a.mark = { x: a.pos.x, z: a.pos.z }; }
    if (a.stall > 1.4) this.jump(a, to);
  }
  jump(a, to) {
    const g = this.g; let x = Math.round(a.pos.x), z = Math.round(a.pos.z); const q = { pos: { x, z } }; for (let i = 0; i < 4; i++) { const s = g.robotGoalStep(q, to); if (!s || s.tp) break; q.pos.x = Math.round(s.x); q.pos.z = Math.round(s.z); } ({ x, z } = q.pos);
    if (!g.walkable(x, z) || Math.hypot(x - a.pos.x, z - a.pos.z) < 0.8) { const l = this.spot(a.zone) || this.spot('core'); if (!l) { a.stall = 0; return; } x = l.x; z = l.z; a.post = null; a.target = null; } a.hop = { x0: a.pos.x, z0: a.pos.z, x1: x, z1: z, t: 0, d: clamp(Math.hypot(x - a.pos.x, z - a.pos.z) / 9, 0.35, 1.8) }; a.stall = 0; g.burst(a.pos.x, 0.2, a.pos.z, 0xffb060, 10, 2.5);
  }
  build(a) { const g = this.g, m = new THREE.Group(); for (let i = 0; i < 3; i++) { const l = box(m, 0.05, 0.4, 0.05, Math.sin(i * 2.09) * 0.16, 0.18, Math.cos(i * 2.09) * 0.16, 0x3b4452); l.rotation.set(Math.cos(i * 2.09) * -0.4, 0, Math.sin(i * 2.09) * 0.4); } const h = pivot(m, 0, 0.45, 0); box(h, 0.2, 0.16, 0.24, 0, 0, 0, 0x8a7a30); box(h, 0.05, 0.05, 0.3, 0.05, 0, 0.24, 0x262c36); box(h, 0.05, 0.05, 0.3, -0.05, 0, 0.24, 0x262c36); lit(box(h, 0.12, 0.04, 0.02, 0, 0.05, 0.125, 0xffe066, 0xffc030)); m.position.set(a.pos.x, 0, a.pos.z); g.scene.add(m); g.ringFx(a.pos.x, 0.1, a.pos.z, 0xffe066, 1.2, 0.5); this.sentries.push({ mesh: m, head: h, x: a.pos.x, z: a.pos.z, t: 25, cool: 0, dmg: a.dmg * 0.6 }); }
  sentry(s, dt) { const g = this.g; s.t -= dt; if (s.t <= 0 || g.phase !== 'wave') { g.scene.remove(s.mesh); g.burst(s.x, 0.4, s.z, 0xffe066, 8, 2); this.sentries = this.sentries.filter(x => x !== s); return; } if ((s.cool -= dt) > 0) return; const e = g.nearestEnemy({ x: s.x, z: s.z }, 5.5); s.cool = 0.3; if (!e) return; const a = Math.atan2(e.pos.x - s.x, e.pos.z - s.z); s.head.rotation.y = a; g.shoot(v3(s.x, 0.5, s.z), v3(Math.sin(a) * 24, 0, Math.cos(a) * 24), s.dmg, 'ally', 0xffe066, 0.4); }
  visuals(t) { for (const a of this.list()) { const p = a.mesh.userData.parts; a.mesh.position.y = a.y || 0; if (p.jets) for (const j of p.jets) { j.visible = Boolean(a.hop); if (a.hop) j.scale.y = 0.12 + Math.random() * 0.16; } if (p.halo) { p.halo.rotation.z = t * 2; p.halo.scale.setScalar(a.work ? 1.3 + Math.sin(t * 10) * 0.15 : 1); } if (p.claw) p.claw.rotation.x = a.work ? 0.5 + Math.sin(t * 12) * 0.35 : 0; if (a.hop) { p.legL.rotation.x = 0.5; p.legR.rotation.x = 0.2; } } }
}
