// DERIVA: what only the great bosses do (their bodies are in bosses.js).
//   Eaten floor: tiles the Tragamundos has torn off. The tile, its slab, its walls and what stood there disappear and you see the
//     void, the beams and the torn edges, red hot and cooling. You, the robots and the marines cannot cross it (walkable); the
//     Vítreos climb over the beams. It is kept in save.eaten until you pay for it: then it flies back into place, tile by tile.
//   EaterRun: El Tragamundos (M.EATER), outside the hull of one zone (M.eaterSide), biting.
//   Attacks: bite, lash, spew (Tragamundos); feast, shadows (Devorador de Luz); moons, corona, totality (Eclipse).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { ATTACKS, SetPieceRun, area, boom, densest } from './setpieces.js';
import { TENTS, coronaSprite, glowSprite, moon } from './bosses.js';

const alive = g => g.phase === 'wave', turrets = g => g.structures.filter(s => !s.dead && s.type !== 'wall');
const hash = (x, z, k = 0) => { let h = ((x * 73856093) ^ (z * 19349663) ^ (k * 83492791)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h % 10007) / 10007; };
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const add = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const DISC = new THREE.CircleGeometry(1, 40), RING = new THREE.RingGeometry(0.9, 1, 48), THIN = new THREE.RingGeometry(0.965, 1, 56), SPIKE = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------------- The eaten floor ----------------
const M4 = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -60, 0);
const put = (im, i, m) => { im.setMatrixAt(i, m); im.instanceMatrix.needsUpdate = true; };
// The base of a zone is one big block: the first time something tears it, it becomes one slab per tile.
function splitSlab(g, id) {
  const A = g.areaBase?.[id]; if (!A || A.slab) return A; const a = M.AREAS[id], W0 = a.x1 - a.x0 + 1, D0 = a.z1 - a.z0 + 1;
  for (const b of A.boxes) b.visible = false; if (A.pool) A.pool.visible = false;
  A.slab = new THREE.InstancedMesh(V.BOX, new THREE.MeshLambertMaterial({ color: 0x1b2130 }), W0 * D0); A.slab.receiveShadow = true; A.index = new Map(); let i = 0;
  for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) { A.index.set(M.tileKey(x, z), i); A.slab.setMatrixAt(i++, M4.makeScale(1.001, 0.8, 1.001).setPosition(x, -0.5, z)); }
  g.areaGroups[id].add(A.slab); return A;
}
// Put one tile of the floor and its slab at a height (0 = in place) or take it away (null).
function tileAt(g, key, dy) {
  const t = g.floor.get(key), q = g.tileInst?.get(key); if (!t || !q) return; const A = splitSlab(g, t.area), i = A?.index.get(key);
  if (dy === null) { put(q.im, q.i, ZERO); if (A) put(A.slab, i, ZERO); return; }
  put(q.im, q.i, M4.copy(q.m).setPosition(t.x, -0.06 + dy, t.z)); if (A) put(A.slab, i, M4.makeScale(1.001, 0.8, 1.001).setPosition(t.x, -0.5 + dy, t.z));
}
const wallKeys = (g, t) => DIRS.map(([dx, dz]) => `${t.x + dx},${t.z + dz},${dx},${dz}`).filter(k => g.wallIndex.has(k));
// The beams under what is missing and the torn edge of what is left (the same every time for the same tiles).
function drawWound(g) {
  if (g.wound) { g.station.remove(g.wound); g.wound = null; } if (!g.eaten?.size) return;
  const w = g.wound = new THREE.Group(), cold = new THREE.Group(), hot = new THREE.Group(), mat = g.hotMat ||= new THREE.MeshBasicMaterial({ color: 0xffa050 });
  for (const key of g.eaten) {
    const t = g.floor.get(key); if (!t) continue; const { x, z } = t, r = k => hash(x, z, k);
    if (x % 2 === 0) V.box(cold, 0.16, 0.2, 1.02, x, -0.72, z, 0x2a3140); if (z % 2 === 0) V.box(cold, 1.02, 0.14, 0.14, x, -0.6, z, 0x3a4456);
    if (r(1) < 0.16) { const p = V.box(cold, 0.1, 0.1, 0.8, x + r(2) - 0.5, -0.5, z, 0x6a4a3a); p.rotation.set(r(3) * 0.8 - 0.4, r(4) * 3, 0); }
    for (const [dx, dz] of DIRS) {
      const nk = M.tileKey(x + dx, z + dz); if (g.eaten.has(nk) || !g.floor.has(nk)) continue;
      for (let i = 0; i < 4; i++) { // splinters of plate that stick out over the hole, with the cut glowing
        const u = -0.38 + i * 0.25 + (r(10 + i) - 0.5) * 0.12, l = 0.14 + r(20 + i) * 0.34, px = x + dx * (0.5 - l / 2) + (dz ? u : 0), pz = z + dz * (0.5 - l / 2) + (dx ? u : 0), bend = -0.25 - r(30 + i) * 0.7;
        const b = V.box(cold, dx ? l : 0.23, 0.1, dz ? l : 0.23, px, -0.08 + bend * 0.12, pz, 0x3a4250); b.rotation.set(dz * -bend, (r(40 + i) - 0.5) * 0.4, dx * bend);
        const e = V.box(hot, dx ? 0.07 : 0.2, 0.06, dz ? 0.07 : 0.2, x + dx * (0.5 - l) + (dz ? u : 0), -0.07 + bend * 0.22, z + dz * (0.5 - l) + (dx ? u : 0), 0xffffff); e.rotation.copy(b.rotation);
      }
      V.box(hot, dx ? 0.05 : 1, 0.05, dz ? 0.05 : 1, x + dx * 0.49, -0.28, z + dz * 0.49, 0xffffff); V.box(cold, dx ? 0.06 : 1, 0.5, dz ? 0.06 : 1, x + dx * 0.5, -0.55, z + dz * 0.5, 0x262c3a);
    }
  }
  V.bake(cold); V.bake(hot); hot.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; } }); cold.traverse(o => { if (o.isMesh) o.castShadow = false; }); w.add(cold, hot); g.station.add(w);
}
// What stood on a tile that is not there: hidden until the floor is back (it is a wreck, still yours, still repairable).
function dress(g) {
  for (const l of g.lamps) if (g.eaten.has(M.tileKey(l.x, l.z))) { l.off = l.gone = true; l.mesh.visible = l.pool.visible = false; }
  for (const m of g.mines) if (g.eaten.has(M.tileKey(m.x, m.z))) { m.gone = true; m.mesh.visible = false; }
  for (const s of g.structures) if (s.dead && g.eaten.has(M.tileKey(s.x, s.z))) s.mesh.visible = false;
}
function undress(g) {
  for (const l of g.lamps) if (l.gone) { l.off = l.gone = false; l.mesh.visible = l.pool.visible = true; }
  for (const m of g.mines) if (m.gone) { m.gone = false; m.mesh.visible = true; } for (const s of g.structures) s.mesh.visible = true;
}
function take(g, key) {
  const t = g.floor.get(key); tileAt(g, key, null); for (const k of wallKeys(g, t)) { g.eatenWalls.add(k); g.setWall(k, false); }
  for (const o of g.tileProps?.get(key) || []) o.visible = false;
}
// After building the station (load, retry, a new module): what the save says is missing, is missing.
export function applyEaten(g) {
  g.eaten = new Set(g.mission ? [] : (g.save.eaten || []).filter(k => g.floor.has(k))); g.eatenWalls = new Set(); g.mend = null; g.wound = null;
  if (!g.eaten.size) return; for (const k of g.eaten) take(g, k); drawWound(g); g.hotT = 0; g.hotMat.color.setHex(0x5a2414); dress(g); g.fieldsDirty = true;
}
// The nearest tile where you can stand.
function shore(g, p) { let best = null, bd = 1e9; for (const t of g.floor.values()) { const d = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; if (d < bd && g.walkable(t.x, t.z)) { bd = d; best = t; } } return best; }
export function eatTiles(g, tiles) {
  const fresh = tiles.filter(t => !g.eaten.has(M.tileKey(t.x, t.z))); if (!fresh.length) return 0;
  if (g.mend) endMend(g);
  for (const t of fresh) g.eaten.add(M.tileKey(t.x, t.z)); g.save.eaten = [...g.eaten]; g.fieldsDirty = true;
  let lost = 0;
  for (const t of fresh) {
    const key = M.tileKey(t.x, t.z); take(g, key);
    for (const s of g.structures) if (!s.dead && s.x === t.x && s.z === t.z) { g.killStructure(s); lost++; }
  }
  const on = p => g.eaten.has(M.tileKey(Math.round(p.x), Math.round(p.z)));
  for (const r of [...g.robots]) if (on(r.pos)) { g.damageRobot(r, r.maxHp * 0.6, true); if (g.robots.includes(r)) { const t = shore(g, r.pos); if (t) { r.pos.x = t.x; r.pos.z = t.z; r.stunT = Math.max(r.stunT || 0, 1.5); } } }
  for (const a of [...g.allies]) if (on(a.pos)) g.damageAlly(a, a.maxHp * 2);
  const p = g.player; if (on(p.pos)) { const t = shore(g, p.pos); if (!p.dead) { g.hurtPlayer(g.playerMax() * 0.35); g.vignette('255,90,40', 0.8); } if (t) { p.pos.x = t.x; p.pos.z = t.z; } }
  drawWound(g); g.hotT = 1; dress(g); return lost;
}
// Paying: everything is whole again for the game at once, and you see the tiles fly back one after another.
export function mendFloor(g) {
  if (!g.eaten.size) return; const keys = [...g.eaten], ts = keys.map(k => g.floor.get(k)), z0 = Math.max(...ts.map(t => t.z)), x0 = ts.reduce((s, t) => s + t.x, 0) / ts.length;
  g.eaten = new Set(); delete g.save.eaten; g.fieldsDirty = true;
  g.mend = { t: 0, list: keys.map((key, i) => ({ key, x: ts[i].x, z: ts[i].z, at: (z0 - ts[i].z) * 0.1 + Math.abs(ts[i].x - x0) * 0.05 + hash(ts[i].x, ts[i].z) * 0.12 })) };
}
function endMend(g) {
  for (const q of g.mend.list) { tileAt(g, q.key, 0); for (const o of g.tileProps?.get(q.key) || []) o.visible = true; }
  for (const k of g.eatenWalls) if (!g.holes.has(k)) g.setWall(k, true); g.eatenWalls = new Set(); g.mend = null; if (g.wound) { g.station.remove(g.wound); g.wound = null; } undress(g);
}
export function tickEaten(g, dt) {
  if (g.mend) {
    const m = g.mend; m.t += dt; let left = 0;
    for (const q of m.list) { if (q.done) continue; left++; const k = (m.t - q.at) / 0.45; if (k <= 0) continue; if (k >= 1) { q.done = true; tileAt(g, q.key, 0); g.burst(q.x, 0.2, q.z, Math.random() < 0.5 ? 0x9fe8ff : 0xffd080, 4, 1.8); continue; } tileAt(g, q.key, 7 * (1 - k) * (1 - k)); }
    if (!left) { endMend(g); g.sound.build(); g.ringFx(m.list[0].x, 0.2, m.list[0].z, 0x6dff9c, 5, 0.8); }
    return;
  }
  if (!g.eaten?.size) return;
  if (g.hotT > 0) { g.hotT = Math.max(0, g.hotT - dt / 9); const k = g.hotT; g.hotMat.color.setRGB(0.3 + 0.7 * Math.min(1, k * 1.6), 0.09 + 0.6 * k * k, 0.05 + 0.35 * k * k * k); if (Math.random() < dt * 10 * k) { const a = [...g.eaten], t = g.floor.get(a[Math.floor(Math.random() * a.length)]); if (t) g.burst(t.x + Math.random() - 0.5, -0.2, t.z + Math.random() - 0.5, 0xffa040, 1, 1.4); } }
  if ((g.dressT = (g.dressT || 0) - dt) <= 0) { g.dressT = 0.4; dress(g); if (Math.random() < 0.3) { const a = [...g.eaten], t = g.floor.get(a[Math.floor(Math.random() * a.length)]); if (t) g.burst(t.x, -0.3, t.z, 0x9fe8ff, 5, 2); } } // a loose cable that sparks
}

// ---------------- El Tragamundos ----------------
export class EaterRun extends SetPieceRun {
  constructor(g, sp) {
    super(g, sp); this.arrive = 10; this.bites = 0; this.side = M.eaterSide(this.n, g.save) || { zone: 'hangar', x: -18, z: -10 };
    const s = this.side; this.edge = s.z - 0.5; this.tiles = M.eatable(g.save, s.zone).filter(t => !g.floor.has(M.tileKey(t.x, t.z)) ? false : true);
    // The omen: something walks along the outside of the hull, scratches it, and two claws of light show where.
    const name = g.zoneName(s.zone);
    g.after(3.2, () => { if (!alive(g)) return; g.sound.alarm(); g.banner(`SE HA AGARRADO A ${name.toUpperCase()}`, 'Está fuera, por el lado norte. Saca a tus robots del borde y apunta todo hacia allí.', 'bad'); g.ping(s.x, s.z, sp.name, '#ff5a2a'); g.autoFocus(s.x, s.z + 3, 3, true); });
    for (let i = 0; i < 6; i++) g.after(3.4 + i * 1.05, () => { if (!alive(g) || this.boss) return; const x = s.x - 7 + i * 2.6; g.addShake(0.2 + i * 0.07); g.sound.drill(); g.debris(x, 0.8, this.edge, 0x6d7d91, 8, 3 + i * 0.5); g.burst(x, 0.8, this.edge, 0xff7a3a, 8, 2.5); g.vignette('255,90,40', 0.25 + i * 0.06); });
    const eyes = new THREE.Group(); for (const [x, y, k] of [[-1.5, 0, 1], [1.5, 0, 1], [-2.3, 0.5, 0.6], [2.3, 0.5, 0.6]]) { const h = glowSprite(2.6 * k, 0xff5a2a, 0); h.position.set(x, y, 0); eyes.add(h); } eyes.position.set(s.x, -6, this.edge - 4); g.scene.add(eyes);
    g.hz.custom(h => { const k = smooth((h.t - 5) / 4); eyes.position.y = -6 + k * 3.4; eyes.children.forEach((c, i) => { c.material.opacity = k * (Math.sin(h.t * 1.9 + i * 0.2) > 0.96 ? 0.1 : 0.9); }); if (this.boss || h.t > 14) h.done = true; }, [eyes]);
  }
  get mouth() { return this.boss?.pos; }
  enter() {
    const g = this.g, sp = this.sp, s = this.side, e = this.raise({ x: s.x, z: this.edge + 1.2 }, 5); e.eat = null; e.bx = s.x; e.bz = this.edge; e.dir.set(0, 0, 1); e.mesh.rotation.y = 0; e.holdT = 0; this.home = { x: s.x, z: this.edge + 1.4 };
    g.sound.setTension(1); g.sound.setBoss(true, { wave: this.n }); g.wideT = 6.5; g.autoFocus(s.x, s.z + 1, 6, true); g.letterbox(5.4); g.note(`Llega ${sp.name}`, 'warn');
    const claw = sx => { const x = s.x + sx * 5.3, z = s.z + 0.6; g.addShake(1.2); g.punch(0.15); g.sound.boom(); g.debris(x, 0.4, z, 0x6d7d91, 34, 7); g.explosionFx(x, z, 2.2, 0xff8a4a, 0.4); W.shockwave(g, x, z, { color: 0xff7a3a, radius: 6, secs: 0.7, push: 2, stun: 0.6 }); W.cracks(g, x, z, { color: 0xff6a2a, n: 7, len: 6, secs: 5 }); area(g, x, z, 1.8, e.dmg * 2, e.type); };
    const ok = f => () => { if (alive(g) && g.enemies.includes(e)) f(); };
    g.after(0.55, ok(() => claw(-1))); g.after(1.25, ok(() => claw(1)));
    g.after(1.8, ok(() => { g.sound.boss(); for (let i = 0; i < 8; i++) g.after(i * 0.12, ok(() => { g.addShake(0.5); g.debris(s.x + (Math.random() - 0.5) * 7, 0.2, this.edge, 0x3a4250, 6, 6); })); }));
    g.after(2.95, ok(() => {
      g.sound.boss(); g.sound.boom(); g.addShake(1.6); W.impact(g, '#ffb080'); W.blackout(g, { secs: 1.6, depth: 0.5, color: '40,8,0' }); W.sky(g); W.sunburst(g, s.x, this.edge - 1, { color: 0xff7a3a, size: 22, secs: 1.8, y: 6 }); W.shockwave(g, s.x, s.z, { color: 0xff6a2a, radius: 16, secs: 1.5, push: 4, stun: 1.5 });
      for (let i = 0; i < 5; i++) g.after(i * 0.2, ok(() => g.ringFx(s.x, 0.3 + i * 0.3, s.z, i % 2 ? 0xffffff : 0xff6a2a, 5 + i * 3, 0.8)));
      g.cinematic({ eyebrow: `OLEADA ${this.n} · NO VIENE A ENTRAR`, title: sp.name.toUpperCase(), sub: sp.title, kind: 'boss hito', secs: 3.4, slow: 0.4, focus: { x: s.x, z: s.z + 1 } });
    }));
    g.after(5.4, ok(() => g.whisper('VERA: Cada mordisco parte el casco y lo nota el reactor. No puedo repararlo mientras siga agarrado. ¡Mátalo ya!')));
  }
  update(dt) {
    super.update(dt); const g = this.g, e = this.boss; if (!e || !g.enemies.includes(e)) return;
    if (this.cool > 2.2) this.cool = 1.7 - this.phase * 0.35 + Math.random() * 0.5; // it hardly rests between one thing and the next
    if (e.holdT > 0) e.holdT -= dt; e.vis = 1;
    const a = e.eat; let want = this.home;
    if (a) { a.t += dt; if (a.kind === 'bite') { if (a.t > a.wind && a.t < a.snap + 0.6) want = { x: a.wx, z: a.wz }; if (a.t > a.snap + 3) e.eat = null; } else if (a.t > a.wind + 1.7) e.eat = null; }
    // Where its mouth is, is where you hit it: it leans further in as the hole grows.
    const k = Math.min(1, dt * 9); e.pos.x += (want.x - e.pos.x) * k; e.pos.z += (want.z - e.pos.z) * k; e.pos.y = 0;
    if (this.chunk) { const c = this.chunk; c.t += dt; if (c.t > 1.3 && c.t < 2.6 && Math.random() < dt * 22) g.debris(e.pos.x + (Math.random() - 0.5) * 2, 1.2, e.pos.z + Math.random(), 0x5a6474, 2, 2.5); c.o.scale.setScalar(Math.max(0.01, 1 - smooth((c.t - 1.4) / 1.3))); if (c.t > 2.8) { c.o.parent?.remove(c.o); this.chunk = null; } }
    if (e.pulling && Math.random() < dt * 40) { const an = Math.random() * Math.PI, r = 4 + Math.random() * 6; g.burst(e.pos.x + Math.cos(an) * r, 0.6, e.pos.z + Math.sin(an) * r, 0xffa060, 1, 0.5); }
    if (Math.random() < dt * 5) g.debris(this.side.x + (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 2.5), 0.2, this.side.z + 0.5, 0x4a5566, 1, 2);
  }
  // Where to bite next: next to the edge or to what is already eaten, as deep as it reaches, where you have most built.
  pickBite(r) {
    const g = this.g, s = this.side, left = this.tiles.filter(t => !g.eaten.has(M.tileKey(t.x, t.z))); if (!left.length) return null;
    const open = t => t.z === s.z || DIRS.some(([dx, dz]) => g.eaten.has(M.tileKey(t.x + dx, t.z + dz))), val = new Map(g.structures.filter(x => !x.dead).map(x => [M.tileKey(x.x, x.z), x.type === 'wall' ? 0.3 : 1.2]));
    let best = null, bs = -1;
    for (const c of left) {
      const depth = c.z - s.z, side = Math.abs(c.x - s.x); if (side > 7 || depth > 8.5 || !open(c)) continue; let n = 0; for (const t of left) if (Math.hypot(t.x - c.x, t.z - c.z) <= r) n += 1 + (val.get(M.tileKey(t.x, t.z)) || 0);
      n *= 1 - depth * 0.035; n += Math.random() * 3; if (n > bs) { bs = n; best = c; }
    }
    return best && { x: best.x, z: Math.min(best.z + 0.6, s.z + 8.5) };
  }
  bite() {
    const g = this.g, e = this.boss, s = this.side, r = 2.5 + this.phase * 0.25, at = this.pickBite(r) || { x: s.x + (Math.random() - 0.5) * 8, z: s.z + 1 + Math.random() * 5 };
    const wind = 1.5 - this.phase * 0.14, snap = wind + 0.22; e.holdT = snap + 1.9 - this.phase * 0.25;
    e.eat = { kind: 'bite', t: 0, wind, snap, wx: at.x, wz: at.z, tx: at.x - s.x, tz: at.z - this.edge };
    this.danger = { x: at.x, z: at.z, r }; g.hz.circle(at.x, at.z, r, snap, () => { this.danger = null; this.crunch(at, r); }, 0xff3a1a); g.sound.riser?.(); return true;
  }
  crunch(at, r) {
    const g = this.g, e = this.boss; if (!alive(g) || !g.enemies.includes(e)) return;
    const gone = this.tiles.filter(t => Math.hypot(t.x - at.x, t.z - at.z) <= r && !g.eaten.has(M.tileKey(t.x, t.z)));
    area(g, at.x, at.z, r + 0.6, e.dmg * 1.5, e.type); const lost = eatTiles(g, gone);
    // The mouthful: the slabs themselves, between its teeth.
    const host = e.mesh.userData.parts?.bite; if (host && gone.length) {
      if (this.chunk) this.chunk.o.parent?.remove(this.chunk.o); const o = new THREE.Group(), tint = M.AREAS[this.side.zone].tint;
      gone.slice(0, 16).forEach(t => { const b = V.box(o, 0.92, 0.5, 0.92, (t.x - at.x) * 0.8, (hash(t.x, t.z, 5) - 0.5) * 0.7, (t.z - at.z) * 0.55 + 0.6, hash(t.x, t.z, 6) < 0.5 ? 0x2a3140 : new THREE.Color(tint).multiplyScalar(1.3).getHex()); b.rotation.set(hash(t.x, t.z, 7) - 0.5, hash(t.x, t.z, 8), hash(t.x, t.z, 9) - 0.5); });
      for (let i = 0; i < 5; i++) V.box(o, 0.08, 1.4, 0.08, (Math.random() - 0.5) * 3, -0.3, 1 + Math.random(), 0x6a4a3a).rotation.z = Math.random() - 0.5; V.bake(o); host.add(o); this.chunk = { o, t: 0 };
    }
    g.addShake(1.3); g.punch(0.22); g.sound.boom(); g.slowmo(0.45, 0.35); g.flashScreen('#ffb080', 0.22);
    for (const t of gone.filter((_, i) => i % 2 === 0)) g.debris(t.x, 0.3, t.z, 0x5a6474, 5, 6.5); g.explosionFx(at.x, at.z, r * 0.9, 0xff7a3a, 0.3); g.burst(at.x, 0.8, at.z, 0xffc080, 30, 6); W.shockwave(g, at.x, at.z, { color: 0xff7a3a, radius: r + 4, secs: 0.7 }); W.cracks(g, at.x, at.z + r, { color: 0xff6a2a, n: 6, len: 5, secs: 4 });
    // The whole station feels it, the reactor most of all: harder with every bite.
    this.bites++; this.hurtHeart(M.BITE_CORE[0], M.BITE_CORE[1]); if (this.bites === 1) g.banner('¡SE ESTÁ COMIENDO LA ESTACIÓN!', `Ha arrancado ${gone.length} casillas${lost ? ` y ${lost} ${lost > 1 ? 'piezas' : 'pieza'}` : ''}. Cada mordisco daña el reactor más que el anterior.`, 'bad');
  }
  lash() {
    const g = this.g, e = this.boss, s = this.side, to = densest(g, { x: s.x, z: s.z + 5 }, 3, 13), whip = TENTS.map((T, i) => [i, Math.abs(s.x + T.base[0] - to.x) + T.q * 0.5 + Math.random()]).sort((a, b) => a[1] - b[1])[0][0], T = TENTS[whip];
    const bx = s.x + T.base[0], bz = this.edge + T.base[2], a = Math.atan2(to.x - bx, to.z - bz), d0 = (this.edge - bz) / Math.max(0.35, Math.cos(a)), x0 = bx + Math.sin(a) * d0, z0 = this.edge, L = 10.5 - Math.max(0, d0 - 5) * 0.8, wind = 1.25 - this.phase * 0.12;
    e.eat = { kind: 'lash', t: 0, wind, whip, tx: to.x - s.x, tz: to.z - this.edge }; e.holdT = wind + 1.5;
    g.hz.line(x0, z0, a, L, 2.2, wind + 0.14, () => { if (!alive(g) || !g.enemies.includes(e)) return; for (let d = 0.5; d < L; d += 1.1) { const x = x0 + Math.sin(a) * d, z = z0 + Math.cos(a) * d; area(g, x, z, 1.15, e.dmg * 2.6 * this.ctx().k, e.type); g.debris(x, 0.3, z, 0x4a5566, 4, 5); if (Math.round(d) % 3 === 0) g.explosionFx(x, z, 1.1, 0xff8a4a, 0.3); } W.cracks(g, x0 + Math.sin(a) * L * 0.6, z0 + Math.cos(a) * L * 0.6, { color: 0xff6a2a, n: 5, len: 5, secs: 3 }); g.addShake(1); g.sound.boom(); });
    return true;
  }
  spew() {
    const g = this.g, e = this.boss, wind = 1.05, n = 6 + this.phase * 2, pool = [...turrets(g), ...g.robots.map(r => ({ x: r.pos.x, z: r.pos.z }))]; if (!g.player.dead) pool.push({ x: g.player.pos.x, z: g.player.pos.z }); if (!pool.length) return false;
    e.eat = { kind: 'spew', t: 0, wind }; e.holdT = wind + 1.6; g.whisper('VERA: ¡Escupe lo que ha masticado! Sal de los círculos.');
    for (let i = 0; i < n; i++) {
      const p = pool[Math.floor(Math.random() * pool.length)], x = p.x + (Math.random() - 0.5) * 2, z = p.z + (Math.random() - 0.5) * 2, at = wind + i * 0.07, fly = 1.0; g.hz.circle(x, z, 1.8, at + fly, () => {}, 0xff8a3a);
      g.after(at, () => { if (!alive(g) || !g.enemies.includes(e)) return; const o = new THREE.Group(); for (let q = 0; q < 4; q++) V.box(o, 0.5 + Math.random() * 0.5, 0.2, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, q % 2 ? 0x3a4250 : 0xff6a2a, q % 2 ? 0 : 0xb03000).rotation.set(Math.random() * 3, Math.random() * 3, 0); const x0 = e.pos.x, z0 = e.pos.z; g.scene.add(o);
        g.hz.custom(h => { const k = Math.min(1, h.t / fly); o.position.set(x0 + (x - x0) * k, 3 + (0.3 - 3) * k + Math.sin(k * Math.PI) * 7, z0 + (z - z0) * k); o.rotation.x += 0.2; o.rotation.z += 0.13; if (Math.random() < 0.6) g.burst(o.position.x, o.position.y, o.position.z, 0xff8a3a, 1, 0.8); if (k >= 1) { h.done = true; if (alive(g)) { boom(g, x, z, 1.8, e.dmg * 2.4 * this.ctx().k, e.type, 0xff7a2a, 1.5); g.debris(x, 0.4, z, 0x5a6474, 10, 5); } } }, [o]); });
    }
    g.after(wind, () => { if (alive(g)) { g.addShake(0.8); g.sound.boom(); g.burst(e.pos.x, 2, e.pos.z, 0xff8a3a, 40, 7); } }); return true;
  }
  bossDown(e) {
    const g = this.g; if (this.chunk) { this.chunk.o.parent?.remove(this.chunk.o); this.chunk = null; } this.danger = null; g.wideT = 4.5; super.bossDown(e);
    for (let i = 0; i < 2; i++) g.after(0.7 + i * 0.45, () => { const x = this.side.x + (i ? 5.3 : -5.3); g.addShake(0.7); g.debris(x, 0.3, this.side.z, 0x6d7d91, 24, 6); g.sound.boom(); });
    g.after(3.4, () => { if (g.eaten.size) g.toast(`Se ha comido ${g.eaten.size} casillas. El suelo se queda así hasta que lo repares (va en «Reparar todo»).`); });
  }
}
ATTACKS.bite = c => c.sp?.bite?.() || false; ATTACKS.lash = c => c.sp?.lash?.() || false; ATTACKS.spew = c => c.sp?.spew?.() || false;
const pull0 = ATTACKS.pull; ATTACKS.pull = c => { const ok = pull0(c); if (ok && c.e.def.eater) { c.e.pulling = true; c.e.holdT = 4 + c.phase; c.g.after(4 + c.phase, () => { c.e.pulling = false; }); } return ok; };

// ---------------- Light that flows ----------------
// Rivers of sparks from many places to one that moves (to()). `alive()` false cuts them.
function rivers(g, from, to, { color = 0xffc070, secs = 5, n = 1500, go = () => true } = {}) {
  if (!from.length) return; const pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(), q = Array.from({ length: n }, (_, i) => ({ s: from[i % from.length], at: Math.random() * secs, d: 0.7 + Math.random() * 0.6, a: Math.random() * 6.28, r: 0.3 + Math.random() * 0.9, h: 1 + Math.random() * 2.5 }));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 7, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; g.scene.add(pts); let cut = 0;
  g.hz.custom((h, dt) => {
    const t = to(); if (!go()) cut += dt * 3; pts.material.opacity = Math.max(0, 1 - cut);
    for (let i = 0; i < n; i++) { const o = q[i], k = (h.t - o.at) / o.d; if (k < 0 || k > 1) { pos[i * 3 + 1] = -99; continue; } const e = k * k, sw = (1 - k) * o.r; pos[i * 3] = o.s.x + (t.x - o.s.x) * e + Math.cos(o.a + k * 7) * sw; pos[i * 3 + 1] = 0.7 + (t.y - 0.7) * e + Math.sin(k * Math.PI) * o.h; pos[i * 3 + 2] = o.s.z + (t.z - o.s.z) * e + Math.sin(o.a + k * 7) * sw; }
    geo.attributes.position.needsUpdate = true; if (h.t > secs + 1.3 || cut >= 1) h.done = true;
  }, [pts], () => { geo.dispose(); pts.material.dispose(); });
}
// What a lamp keeps safe from these two: not all it lights, only what is right under it (or inside a flare).
const SAFE = 3.5, safe = (g, p) => g.lamps.some(l => !l.off && Math.hypot(l.x - p.x, l.z - p.z) < Math.min(SAFE, l.range)) || g.flares.some(f => Math.hypot(f.x - p.x, f.z - p.z) < M.ABILITIES.flare.radius);
const dim = l => { l.off = true; l.pool.visible = false; }, relight = (g, list) => { for (const l of list) if (g.lamps.includes(l) && !l.gone) { l.off = false; l.pool.visible = true; g.burst(l.x, 0.9, l.z, 0xfff1c0, 5, 1.5); } };

// ---------------- El Devorador de Luz ----------------
const FEAST = 5, FEAST_BREAK = 0.045;
// It drinks the light of the station for five seconds. Hurt it enough and it chokes; let it finish and it bursts over you.
ATTACKS.feast = c => {
  const { g, e } = c; if (e.drinking) return false; const lamps = g.lamps.filter(l => !l.off).sort(() => Math.random() - 0.5), need = e.maxHp * FEAST_BREAK;
  e.drinking = true; e.drinkHit = 0; e.belly = 0.15; e.holdT = FEAST + 0.2; e.dir.set(e.pos.x > 0 ? -0.35 : 0.35, 0, 1); let k = 0; // it turns to you: you see the sun swell in its throat
  const out = [], src = [...lamps.slice(0, 24), { x: 0, z: 0 }, ...turrets(g).sort(() => Math.random() - 0.5).slice(0, 14)], live = () => e.drinking && g.enemies.includes(e) && alive(g), mouth = () => ({ x: e.pos.x + Math.sin(e.mesh.rotation.y) * 1.6, y: 2.4, z: e.pos.z + Math.cos(e.mesh.rotation.y) * 1.6 });
  g.cinematic({ title: 'BANQUETE DE LUZ', sub: `Se está bebiendo la luz de la estación. Quítale un ${(FEAST_BREAK * 100).toLocaleString('es-ES')} % de vida antes de que se llene o reventará, y el reactor con ella.`, kind: 'boss', secs: 2.4 }); g.vignette('255,160,60', 0.5);
  rivers(g, src, mouth, { secs: FEAST, go: live });
  g.hz.custom((h, dt) => {
    if (!live()) { h.done = true; return; } const f = h.t / FEAST; e.belly = 0.15 + 0.85 * f; while (k < lamps.length * f) { const l = lamps[k++]; if (!l.off) { dim(l); out.push(l); g.burst(l.x, 0.9, l.z, 0xffc070, 8, 2); } }
    g.flashLight.position.set(e.pos.x, 2.5, e.pos.z); g.flashLight.color.set(0xffa040); g.flashLight.intensity = Math.max(g.flashLight.intensity, 10 + 40 * f); if (Math.random() < dt * 4) g.ringFx(e.pos.x, 0.3, e.pos.z, 0xffb060, 7 - 5 * (h.t % 1), 0.35); g.addShake(0.05 + 0.15 * f);
    if (e.drinkHit >= need) { h.done = true; e.drinking = false; e.belly = 0.1; e.vuln = 5; e.holdT = 3; relight(g, out); g.explosionFx(e.pos.x, e.pos.z, 2.4, 0xffc070, 1.6); g.sound.boom(); g.cinematic({ title: 'SE HA ATRAGANTADO', sub: 'La luz vuelve a tus focos. Está aturdido: recibe un 50 % más de daño.', kind: 'win', secs: 2 }); return; }
    if (h.t >= FEAST) { h.done = true; e.drinking = false; nova(c, out); }
  }, [], () => { e.drinking = false; });
  return true;
};
function nova(c, out) {
  const { g, e } = c, r = 7.5 + c.phase, x = e.pos.x, z = e.pos.z; e.belly = 1; e.holdT = 2.6; g.banner('¡VA A SOLTARLA!', 'Sal del círculo.', 'bad'); g.sound.alarm(); W.implode(g, x, z, { color: 0xffd090, secs: 1.7, radius: r });
  g.hz.circle(x, z, r, 1.8, () => {
    e.belly = 0; if (!alive(g) || !g.enemies.includes(e)) return; W.impact(g, '#fff0d0'); W.sunburst(g, x, z, { color: 0xffc070, size: r * 3.6, secs: 2 }); W.shockwave(g, x, z, { color: 0xffb060, radius: r + 3, secs: 1 }); W.shockwave(g, x, z, { color: 0xffffff, radius: r, secs: 0.6, tilt: false }); W.cracks(g, x, z, { color: 0xffa040, n: 14, len: 9, secs: 6 }); g.addShake(1.6); g.sound.boom(); g.flashScreen('#fff0d0', 0.8);
    for (const s of turrets(g)) if (Math.hypot(s.x - x, s.z - z) < r) { s.off = Math.max(s.off || 0, 4); g.damageStructure(s, s.maxHp * 0.42, true); } for (const s of g.structures) if (!s.dead && s.type === 'wall' && Math.hypot(s.x - x, s.z - z) < r) g.damageStructure(s, s.maxHp * 0.5, true);
    for (const b of [...g.robots]) if (Math.hypot(b.pos.x - x, b.pos.z - z) < r) g.damageRobot(b, b.maxHp * 0.42, true); for (const a of [...g.allies]) if (Math.hypot(a.pos.x - x, a.pos.z - z) < r) g.damageAlly(a, a.maxHp * 0.6); if (!g.player.dead && Math.hypot(g.player.pos.x - x, g.player.pos.z - z) < r) g.hurtPlayer(g.playerMax() * 0.45);
    c.sp?.hurtHeart(M.FEAST_CORE[0], M.FEAST_CORE[1]); g.after(5, () => relight(g, out));
  }, 0xffc060);
}
// Hands of darkness come up from the floor and hold your turrets. They cannot grab what is lit.
ATTACKS.shadows = c => {
  const { g, e } = c, list = turrets(g).filter(s => !(s.off > 1)).sort((a, b) => Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - Math.hypot(b.x - e.pos.x, b.z - e.pos.z)).slice(0, 18).sort(() => Math.random() - 0.5).slice(0, 5 + c.phase * 2); if (!list.length) return false;
  g.whisper('VERA: ¡Manos de sombra! No pueden agarrar lo que está iluminado.');
  list.forEach((s, i) => g.hz.circle(s.x, s.z, 1.15, 1.4 + i * 0.1, () => {
    if (!alive(g) || s.dead) return; if (safe(g, s)) { g.burst(s.x, 0.8, s.z, 0xfff1c0, 16, 3); g.ringFx(s.x, 0.2, s.z, 0xffe0a0, 1.8, 0.5); return; }
    const o = new THREE.Group(), fing = [], pool = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: 0x08030f, transparent: true, opacity: 0.85, depthWrite: false })), rimM = new THREE.Mesh(RING, add(0x9a5cff, 0.8)); pool.rotation.x = rimM.rotation.x = -Math.PI / 2; pool.position.y = 0.05; rimM.position.y = 0.07; pool.scale.setScalar(1.1); rimM.scale.setScalar(1.15); o.add(pool, rimM);
    for (let f = 0; f < 5; f++) { const an = f * 1.257, p = new THREE.Group(), q = new THREE.Group(), tip = new THREE.Group(); p.position.set(Math.cos(an) * 0.85, 0, Math.sin(an) * 0.85); p.rotation.y = -an; V.box(p, 0.2, 0.95, 0.24, 0, 0.45, 0, 0x160c26); V.box(p, 0.05, 0.9, 0.26, 0.1, 0.45, 0, 0x8a5cff, 0x6a3ad0); q.position.y = 0.92; V.box(q, 0.16, 0.7, 0.19, 0, 0.32, 0, 0x1e1034); tip.position.y = 0.64; const cl = new THREE.Mesh(SPIKE, V.mat(0xb090ff, 0x6a3ad0)); cl.scale.set(0.1, 0.55, 0.1); tip.add(cl); q.add(tip); p.add(q); o.add(p); fing.push({ p, q, tip }); }
    o.position.set(s.x, 0, s.z); g.scene.add(o); g.debris(s.x, 0.2, s.z, 0x2a1a44, 10, 3.5); s.off = Math.max(s.off || 0, 7);
    g.hz.custom((h, dt) => {
      const up = smooth(h.t / 0.35), shut = smooth((h.t - 0.3) / 0.35), end = smooth((h.t - 6.6) / 0.5), lit = h.t > 0.6 && safe(g, s); o.position.y = -1.9 * (1 - up) - 1.9 * end; const sq = Math.sin(h.t * 9 + i) * 0.05; for (const f of fing) { f.p.rotation.z = -0.35 + shut * 0.75 + sq; f.q.rotation.z = shut * 1.05 + sq; f.tip.rotation.z = shut * 0.7; }
      if (!s.dead && h.t > 0.6) g.damageStructure(s, s.maxHp * 0.035 * dt, true); if (Math.random() < dt * 5) g.burst(s.x, 1, s.z, 0x8a5cff, 1, 1.2); if (lit) { s.off = 0; g.burst(s.x, 0.8, s.z, 0xfff1c0, 16, 3); } if (h.t > 7.2 || s.dead || lit || !g.enemies.includes(e)) h.done = true;
    }, [o]);
  }, 0x8a5cff));
  return true;
};

// ---------------- El Eclipse ----------------
// Its moons leave their orbit and fall on what you have most crowded.
ATTACKS.moons = c => {
  const { g, e } = c; if (e.moonsOut) return false; const n = c.phase ? 3 : 2, picks = []; for (let i = 0; i < n; i++) { const p = densest(g, i ? null : { x: e.pos.x, z: e.pos.z }, 3.5, 18); picks.push({ x: p.x + (i ? (Math.random() - 0.5) * 4 : 0), z: p.z + (i ? (Math.random() - 0.5) * 4 : 0) }); }
  g.whisper('VERA: ¡Las lunas! Van a caer. Fuera de los círculos.');
  picks.forEach((p, i) => {
    const d = 2.1 + i * 0.55, r = 2.9; g.hz.circle(p.x, p.z, r, d, () => {}, 0xb080ff);
    g.after(d - 1.5, () => {
      if (!alive(g) || !g.enemies.includes(e)) return; e.moonsOut = i + 1; e.castT = 1.2; const m = moon(), x0 = e.pos.x + Math.cos(i * 2) * 3, z0 = e.pos.z + Math.sin(i * 2) * 3; g.scene.add(m);
      g.hz.custom(h => {
        const k = Math.min(1, h.t / 1.5), up = smooth(k / 0.5), f = Math.max(0, (k - 0.5) / 0.5), gr = 0.46 + 0.95 * up; m.scale.setScalar(gr); m.position.set(x0 + (p.x - x0) * up, 3.6 + 8 * up - (10.8) * f * f, z0 + (p.z - z0) * up); m.children[1].material.rotation = h.t * 3; if (f > 0) g.burst(m.position.x, m.position.y + 1, m.position.z, 0xb080ff, 2, 1.5);
        if (k >= 1) { h.done = true; if (!alive(g)) return; boom(g, p.x, p.z, r, e.dmg * 4 * c.k, e.type, 0xb080ff, 2.8); W.shockwave(g, p.x, p.z, { color: 0x9a5cff, radius: 7, secs: 0.9 }); W.cracks(g, p.x, p.z, { color: 0xb080ff, n: 9, len: 6, secs: 5 }); g.debris(p.x, 0.5, p.z, 0x2a2040, 30, 8); g.addShake(1.1); g.punch(0.15); }
      }, [m], () => m.children[1].material.dispose());
    });
  });
  g.after(8, () => { e.moonsOut = 0; }); return true;
};
// Solar flares: arms of fire that turn round it.
ATTACKS.corona = c => {
  const { g, e } = c, n = 3 + c.phase, L = 11, a0 = Math.random() * 6.28, turn = (Math.random() < 0.5 ? -1 : 1) * (0.95 + c.phase * 0.18), col = [0x9a5cff, 0xff4ad0, 0xff3a4a][c.phase]; e.holdT = 5;
  for (let i = 0; i < n; i++) g.hz.line(e.pos.x, e.pos.z, a0 + i / n * Math.PI * 2, L, 1.1, 1.2, null, col);
  g.after(1.2, () => {
    if (!alive(g) || !g.enemies.includes(e)) return; const arms = [], grp = new THREE.Group(); g.scene.add(grp); g.addShake(0.6); g.sound.boom(); g.flashScreen('#e0c0ff', 0.3);
    for (let i = 0; i < n; i++) { const o = new THREE.Group(); for (let q = 0; q < 9; q++) { const f = coronaSprite(2.9 - q * 0.17, col, 0.85); f.position.z = 1.7 + q * 1.15; o.add(f); } const b = new THREE.Mesh(V.BOX, add(col, 0.55)), w = new THREE.Mesh(V.BOX, add(0xffffff, 0.9)); b.scale.set(0.95, 0.3, L - 1); w.scale.set(0.3, 0.34, L - 1); b.position.z = w.position.z = L / 2 + 0.5; o.add(b, w); grp.add(o); arms.push(o); } let tick = 0;
    g.hz.custom((h, dt) => {
      const k = Math.min(1, h.t / 3.4), life = smooth(h.t / 0.25) * (1 - smooth((h.t - 3.1) / 0.3)), x = e.pos.x, z = e.pos.z; grp.position.set(x, 0.9, z);
      arms.forEach((o, i) => { const a = a0 + i / n * Math.PI * 2 + turn * k; o.rotation.y = a; o.scale.set(life, life, 1); o.children.forEach((f, q) => { if (f.isSprite) { f.material.rotation = h.t * (q % 2 ? 3 : -3); f.position.y = Math.sin(h.t * 9 + q) * 0.22; } }); });
      if ((tick -= dt) <= 0) { tick = 0.12; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2 + turn * k; for (let s = 1.5; s < L; s += 1.2) { const px = x + Math.sin(a) * s, pz = z + Math.cos(a) * s; area(g, px, pz, 0.85, e.dmg * 0.42 * c.k, e.type); if (Math.random() < 0.12) g.burst(px, 0.4, pz, col, 2, 2); } } }
      g.flashLight.position.set(x, 2, z); g.flashLight.color.set(col); g.flashLight.intensity = Math.max(g.flashLight.intensity, 22); if (k >= 1 || !g.enemies.includes(e)) h.done = true;
    }, [grp], () => grp.traverse(o => o.material?.dispose?.()));
  });
  return true;
};
// Totality: the eye shuts and everything goes black. When it opens, whatever is not lit burns.
ATTACKS.totality = c => {
  const { g, e } = c; if (e.lid) return false; const secs = 4.6, share = 0.26 + c.phase * 0.04, rings = new THREE.Group(); e.lid = 1; e.holdT = secs + 1; g.sound.alarm();
  g.cinematic({ title: 'TOTALIDAD', sub: 'El ojo se cierra. Lo que no esté a la luz de un foco o una bengala arderá cuando se abra.', kind: 'boss', secs: 2.6 }); W.blackout(g, { secs: 1.6, depth: 0.7, color: '6,0,16' });
  const lights = [...g.lamps.filter(l => !l.off).map(l => ({ x: l.x, z: l.z, r: Math.min(SAFE, l.range) })), ...g.flares.map(f => ({ x: f.x, z: f.z, r: M.ABILITIES.flare.radius }))]; for (const l of lights.slice(0, 90)) { const m = new THREE.Mesh(THIN, add(0xffe0a0, 0)); m.rotation.x = -Math.PI / 2; m.position.set(l.x, 0.2, l.z); m.scale.setScalar(l.r); rings.add(m); } g.scene.add(rings);
  const veil = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: 0x05000c, transparent: true, opacity: 0, depthWrite: false })); veil.rotation.x = -Math.PI / 2; veil.position.set(e.pos.x, 0.12, e.pos.z); veil.renderOrder = 2; g.scene.add(veil);
  g.hz.custom((h, dt) => {
    const k = Math.min(1, h.t / secs); veil.scale.setScalar(1 + 60 * smooth(k * 1.4)); veil.material.opacity = 0.72 * smooth(k * 2); for (const m of rings.children) m.material.opacity = 0.35 + 0.45 * k * Math.abs(Math.sin(h.t * (3 + 6 * k))); g.addShake(0.05 + 0.2 * k * k); if (Math.random() < dt * 8) g.ringFx(e.pos.x, 0.3, e.pos.z, 0x9a5cff, 9 - 7 * (h.t % 1), 0.4);
    if (!g.enemies.includes(e) || !alive(g)) { h.done = true; return; } if (k < 1) return; h.done = true; let saved = 0, burnt = 0;
    W.impact(g, '#d0a0ff'); W.sunburst(g, e.pos.x, e.pos.z, { color: 0xb080ff, size: 34, secs: 2.2, y: 3.6 }); W.shockwave(g, e.pos.x, e.pos.z, { color: 0x9a5cff, radius: 26, secs: 1.6 }); W.sky(g); g.addShake(1.6); g.sound.boss(); g.sound.boom(); e.castT = 1.6;
    const lit = p => safe(g, p); for (const s of turrets(g)) { if (lit(s)) { saved++; if (saved < 30) g.ringFx(s.x, 0.3, s.z, 0xffe0a0, 1, 0.5); continue; } burnt++; g.damageStructure(s, s.maxHp * share, true); g.burst(s.x, 0.8, s.z, 0xb080ff, 5, 2.5); }
    c.sp?.hurtHeart(M.TOTAL_CORE[0] * (lit({ x: 0, z: 2 }) || lit({ x: 2, z: 0 }) || lit({ x: -2, z: 0 }) || lit({ x: 0, z: -2 }) ? 0.5 : 1), M.TOTAL_CORE[1]);
    for (const r of [...g.robots]) if (!lit(r.pos)) g.damageRobot(r, r.maxHp * share, true); for (const a of [...g.allies]) if (!lit(a.pos)) g.damageAlly(a, a.maxHp * 0.4); if (!g.player.dead && !lit(g.player.pos)) g.hurtPlayer(g.playerMax() * 0.5);
    g.banner('EL OJO SE ABRE', `${saved} piezas a salvo a la luz${burnt ? ` · ${burnt} quemadas en la oscuridad` : ''}.`, burnt > saved ? 'bad' : 'good');
  }, [rings, veil], () => { e.lid = undefined; rings.traverse(o => o.material?.dispose?.()); });
  return true;
};

// ---------------- Their omens: four seconds before they come in ----------------
export function omen(g, run, at) {
  if (run.sp.base === 'nightmaw') {
    // Every lamp of the station goes out, one after another, and its light climbs to a point in the sky.
    const lamps = g.lamps.filter(l => !l.off).sort((a, b) => Math.hypot(b.x - at.x, b.z - at.z) - Math.hypot(a.x - at.x, a.z - at.z)); rivers(g, [...lamps.slice(0, 30), { x: 0, z: 0 }, { x: at.x - 5, z: at.z }, { x: at.x + 5, z: at.z + 3 }], () => ({ x: at.x, y: 9, z: at.z }), { secs: 3.4 });
    const out = []; lamps.forEach((l, i) => g.after((i / lamps.length) * 3, () => { if (alive(g) && !l.off) { dim(l); out.push(l); g.burst(l.x, 0.9, l.z, 0xffc070, 6, 2); } })); g.after(6.5, () => relight(g, out));
    const eye = glowSprite(1, 0xffb060, 1); eye.position.set(at.x, 9, at.z); g.scene.add(eye); g.hz.custom(h => { eye.scale.setScalar(1 + 7 * smooth(h.t / 3.4) + Math.sin(h.t * 12) * 0.3); if (run.boss) eye.material.opacity -= 0.08; if (eye.material.opacity <= 0 || h.t > 8) h.done = true; }, [eye]);
  } else if (run.sp.base === 'blacksun') {
    // A sun rises over the station and a black disc slides across it.
    const sun = glowSprite(15, 0xffd080, 0), cor = coronaSprite(17, 0xb080ff, 0), disc = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 24), new THREE.MeshBasicMaterial({ color: 0x030106 })); g.scene.add(sun, cor, disc); for (const o of [sun, cor]) o.position.set(at.x, 8, at.z - 2);
    g.hz.custom(h => { const k = smooth(h.t / 3.5); sun.material.opacity = Math.min(1, h.t) * (1 - 0.85 * k); cor.material.opacity = Math.max(0, (k - 0.8) * 5); cor.material.rotation = h.t * 0.2; disc.position.set(at.x + 9 * (1 - k), 8 + 2.5 * (1 - k), at.z - 1); g.flashLight.position.set(at.x, 5, at.z); g.flashLight.color.set(0xffd080); g.flashLight.intensity = 40 * (1 - k); if (run.boss || h.t > 8) h.done = true; }, [sun, cor, disc]);
  }
}
SetPieceRun.omen = omen;
