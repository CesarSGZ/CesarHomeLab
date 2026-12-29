// ANIQUILACIÓN PLANETARIA: the nuclear missile, from the silo to the mushroom. The rocket stands in its silo while it is made, climbs on its own fire, crosses the sky
// (or the space between two worlds) and falls; what it leaves is a volume of fire and soot (orbital-boom.js), a wall of air that runs over the ground, and ground that burns and stays burnt. Only for the eyes: the rules
// decide when it lands and who is hurt. `w` is the game in orbital.js.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';
import { CRACK } from './orbital-break.js';
import { Boom, billow } from './orbital-boom.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => k * k * (3 - 2 * k), rand = (a, b) => a + Math.random() * (b - a), UP = V3(0, 1, 0), LAST = 24, big = k => (O.isB(k) ? 1 : O.UNITS[k].big || 1);
export class Nukes {
  constructor(w, orbit) { this.w = w; this.orbit = orbit; this.puffs = new Map(); this.clouds = []; this.follow = null; this.seen = new Map(); this.flung = []; this.hot = []; this.fires = []; billow(); this.lamp = new THREE.PointLight(0xff9a4a, 0, 0, 2); w.scene.add(this.lamp); }
  // A world has broken with somebody on it: when the wave gets there it tears them off the ground and throws them, turning and in flames, into the dark.
  fling(k, big, at, d, c, n, wait) { if (this.flung.length > 260) return; const up = at.clone().normalize(), out = up.clone().multiplyScalar(rand(0.7, 1.3)).add(V3().randomDirection().multiplyScalar(0.4)).addScaledVector(n, rand(0.1, 0.5)); this.flung.push({ k, big, p: at.clone(), up, d: d.clone(), c, ax: V3().randomDirection(), w: rand(1.5, 5), v: out.multiplyScalar(rand(5, 13)), t: wait === undefined ? -Math.acos(clamp(up.dot(n), -1, 1)) / 3 * CRACK - 0.05 : -wait, fall: wait !== undefined, b: this.w.view.b, e: 0 }); }
  thrown(put, dt) {
    const w = this.w, fx = w.fx; this.flung = this.flung.filter(q => (q.t += dt) < 7 && q.b === w.view.b && !w.view.sys); for (const q of this.flung) { if (q.t > 0) { if (!q.lit) { q.lit = true; fx.fire(q.p, q.up, 0.9 * q.big, 4); fx.sparks(q.p, q.up, 0xffb060, 5, 5, 0.9); } if (q.fall) q.v.addScaledVector(q.p.clone().normalize(), -15 * dt); q.p.addScaledVector(q.v, dt); if (q.fall && q.p.length() < w.S.bodies[q.b].R - 0.5) { q.t = 9; fx.boom(q.p.clone().setLength(w.S.bodies[q.b].R + 0.4), q.p.clone().normalize(), 0.7 * q.big); continue; } q.up.applyAxisAngle(q.ax, q.w * dt); q.d.applyAxisAngle(q.ax, q.w * dt); q.e += dt; if (q.e > 0.09) { q.e = 0; fx.add(q.p.clone(), Math.random() < 0.6 ? 0xff7a28 : 0x2a201c, rand(0.7, 1.5), { v: q.v.clone().multiplyScalar(0.3), drag: 0.4, s0: 0.3 * q.big, s1: 0.8 * q.big, k: 0.9, solid: 0.4, kind: 1 }); } } const s = q.big * clamp((7 - q.t) / 2.5, 0, 1); put(q.k, false, q.p, q.up, q.d, s, s, 0, q.c, q.t > 0 ? 0.95 : 0.1, 0, 0); }
  }
  // Where a missile is at k (0 to 1), from the middle of the world in view. On its own world it goes round it; to another, it climbs, crosses and falls straight.
  path(m, k, out = V3()) {
    const w = this.w, S = w.S, Ra = S.bodies[m.from].R, Rb = S.bodies[m.b].R, e = 0.32 * k + 0.68 * k * k;
    if (m.from === m.b) { const n = V3(m.fx, m.fy, m.fz).normalize(), t = V3(m.x, m.y, m.z).normalize(), a = Math.acos(clamp(n.dot(t), -1, 1)), s = soft(e), h = clamp(16 + a * Ra * 0.3, 18, 24 + Ra * 0.55) * Math.min(1, 1.3 * Math.sin(Math.PI * e)); if (a > 1e-3) { const q = Math.sin(a); out.copy(n).multiplyScalar(Math.sin((1 - s) * a) / q).addScaledVector(t, Math.sin(s * a) / q).normalize(); } else out.copy(t); return w.at(m.b, out, Ra + 1.2 + h, out); }
    const A = w.at(m.from, V3(m.fx, m.fy, m.fz), Ra + 1.2), B = w.at(m.b, V3(m.x, m.y, m.z), Rb + 0.4), a = w.place(m.from, V3()), b = w.place(m.b, V3()), n = A.clone().sub(a).normalize(), t = B.clone().sub(b).normalize(), L = A.distanceTo(B), z = 1 - e;
    out.set(0, 0, 0).addScaledVector(A, z * z * z + 3 * z * z * e).addScaledVector(n, 3 * z * z * e * Math.min(L * 0.6, Ra * 1.8 + 26)).addScaledVector(B, e * e * e + 3 * z * e * e).addScaledVector(t, 3 * z * e * e * Math.min(L * 0.6, Rb * 1.8 + 26));
    for (const [c, r] of [[a, Ra + 1], [b, Rb + 0.3]]) { const d = out.distanceTo(c); if (d < r) out.sub(c).multiplyScalar(r / Math.max(0.01, d)).add(c); } return out;
  }
  how(m) { return clamp(1 - (m.t - (this.w.alpha ?? 1) * O.TICK) / m.T, 0, 1); }
  // put: how the game draws a piece (see draw in orbital.js).
  draw(put, colour, dt) {
    this.thrown(put, dt);
    const w = this.w, S = w.S, fx = w.fx, sys = w.view.sys, eye = w.cam.position.clone().sub(w.sky), p = V3(), q = V3(), d = V3(), side = V3(), live = new Set();
    // The one that stands in its silo: whole when it is ready, half drawn while it is made.
    for (const e of S.ents) { if (e.k !== 'silo' || e.b !== w.view.b || e.pg < 1 || e.hp <= 0 || !w.see(e)) continue; const st = w.pose.get(e.i); if (!st?.at) continue; const n = st.at.clone().normalize(), k = e.am > 0 ? 1 : clamp((e.ap || 0) / O.BUILDS.silo.ammo[1], 0, 0.99); if (k < 0.02) continue; put('cohete', false, st.at.clone().addScaledVector(n, 0.42), n, st.d, 1, 1, 0, colour(e), 0.05, 0, 0, 0, k); }
    for (const m of S.trans) {
      if (m.k !== 'nova') continue; const id = m.i ?? m; live.add(id); const k = this.how(m), age = k * m.T; this.path(m, k, p); this.path(m, Math.min(1, k + 0.006), q); d.copy(q).sub(p); if (d.lengthSq() < 1e-9) d.copy(p); d.normalize(); this.seen.set(id, { p: p.clone(), d: d.clone() }); side.set(d.y, d.z, d.x).cross(d).normalize();
      const far = p.distanceTo(eye), s = sys ? Math.max(1.6, far * 0.02) : clamp(far * 0.02, 1.25, 4), tail = p.clone().addScaledVector(d, -0.2 * s), L = (4.5 + Math.random()) * s; put('cohete', false, p, d, side, s, s, 0, O.COLORS[O.sideOf(S, m.s).color], 0.12, 0, 0, 0, 1);
      fx.line(tail.clone().addScaledVector(d, -L), tail, 0.62 * s, 0xff6a1c, 2); fx.line(tail.clone().addScaledVector(d, -L * 0.55), tail, 0.4 * s, 0xffc060, 2.6); fx.line(tail.clone().addScaledVector(d, -L * 0.28), tail, 0.24 * s, 0xffffff, 3.4); fx.dot(tail, 2 * s, 0xffa040, 1.8);
      // The white trail it leaves behind, step by step so that it has no gaps.
      const was = this.puffs.get(id); if (!sys && was) { const n = Math.min(14, Math.ceil(was.distanceTo(tail) / (0.7 * s))); for (let i = 0; i < n; i++) fx.add(was.clone().lerp(tail, (i + Math.random()) / n).addScaledVector(d, -L * 0.6), i % 3 ? 0xd8d4d0 : 0xb0a8a4, rand(2.6, 4.6), { v: V3().randomDirection().multiplyScalar(0.25 * s).addScaledVector(d, -0.5), s0: 0.32 * s, s1: rand(1, 1.6) * s, k: 0.42, solid: 0.75, kind: 1 }); } this.puffs.set(id, tail.clone());
      // It leaves the ground: fire and smoke all round the silo, and everybody feels it.
      if (age < 3.4 && w.view.b === m.from && !sys) { const g = w.at(m.from, V3(m.fx, m.fy, m.fz), S.bodies[m.from].R + Math.max(0, w.worlds[m.from].height(m.fx, m.fy, m.fz)) + 0.3), n = g.clone().normalize(), u = V3(n.y, n.z, n.x).cross(n).normalize(), v = V3().crossVectors(n, u), c = 1 - age / 3.4; for (let i = 0; i < dt * 70 * c; i++) { const a = Math.random() * 6.283, o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); fx.add(g.clone().addScaledVector(o, 0.8), i % 4 ? 0xcac4be : 0xff9a40, rand(1.6, 3), { v: o.multiplyScalar(rand(3, 6.5)).addScaledVector(n, rand(0.2, 1.1)), up: n, drag: 1.3, s0: 0.5, s1: rand(1.4, 2.6), k: i % 4 ? 0.55 : 1.3, solid: 0.8, kind: 1 }); } fx.dot(g, 6 * c, 0xffa850, 1.4 * c); w.shake = Math.max(w.shake, 0.3 * c * clamp(60 / w.view.d, 0.2, 1)); }
      // Falling: the air burns in front of it.
      if (k > 0.86) { const f = (k - 0.86) / 0.14; fx.dot(p.clone().addScaledVector(d, 1.6 * s), 3.2 * f * s, 0xffc890, 2.2 * f); fx.line(p.clone().addScaledVector(d, -13 * f * s), p.clone().addScaledVector(d, 1.8 * s), 1.1 * s, 0xff7a28, 1.5 * f); }
    }
    for (const id of this.puffs.keys()) if (!live.has(id)) { this.puffs.delete(id); this.seen.delete(id); }
  }
  // The blast. p: where, from the middle of the world in view. war: it is a missile, not something else that blows up.
  blast(b, p, r, dust, last = LAST, war = false) {
    const w = this.w, fx = w.fx, S = w.S, R = S.bodies[b].R, up = p.clone().normalize(), rich = fx.max > 2000 ? 1 : 0.45; if (this.clouds.length > 2) this.clouds.shift().drop(); const m = new Boom(p.clone().setLength(Math.max(R, p.length() - 0.6)), r, R, dust, w.qual ?? 1, last); m.b = b; m.up = up; m.dust = dust; m.war = war; m.e = 0; fx.group.add(m.g); this.clouds.push(m); w.light.flash = Math.max(w.light.flash, war ? 1.5 : 0.5); w.shake = Math.max(w.shake, war ? 3.4 : 2);
    fx.flash(p, r * 3.4, 0xfff4e0, 0.4, 2.6); fx.sparks(p, up, 0xffc070, Math.round(90 * rich), r * 1.5, 2.2);
    // Pieces of the ground thrown all round, each with its tail of smoke.
    const a0 = V3().crossVectors(up, Math.abs(up.y) < 0.9 ? UP : V3(1, 0, 0)).normalize(), a1 = V3().crossVectors(up, a0), foot = (a, d, h = 0.2) => { const q = this.foot(b, p.clone().addScaledVector(a0, Math.cos(a) * d).addScaledVector(a1, Math.sin(a) * d)); return q.setLength(q.length() + h); };
    for (let i = 0; i < 26 * rich; i++) { const a = Math.random() * 6.283, d = r * rand(0.75, 1.5); fx.fly(p, foot(a, d), { T: rand(1.6, 3), h: r * rand(0.3, 0.75), size: rand(0.14, 0.3), color: 0xff8a38, len: 0.9, k: 2.2, trail: rand(0.4, 0.8), done: q => { fx.boom(q, q.clone().normalize(), rand(0.6, 1.2)); } }); }
    if (!war) { fx.wave(p, r * 1.6, 0xffb070, 1.1, 1.6); fx.scorch(p.clone().addScaledVector(up, -0.35), r * 0.9); return; }
    // What still burns when the cloud goes.
    for (let i = 0; i < 26 * rich; i++) { const a = Math.random() * 6.283, d = O.NOVA.r * Math.sqrt(rand(0.05, 0.75)), q = foot(a, d); if (S.bodies[b] && q.length() > R + 0.05) this.fires.push({ p: q, b, t: -rand(1.5, 4), T: rand(14, 34), z: rand(0.5, 1.1), e: 0 }); } this.hot.push({ b, n: up, t: 0 });
  }
  foot(b, q) { const n = q.clone().normalize(); return n.clone().multiplyScalar(this.w.S.bodies[b].R + Math.max(0, this.w.worlds[b].height(n.x, n.y, n.z))); }
  // Somebody died of it: thrown, burning, when the wall of air gets there. True if it was.
  took(e, pose, colour, scale) { const h = this.hot.find(q => q.b === e.b && q.t < 1.2 && O.chord(q.n, e) * this.w.S.bodies[e.b].R < O.NOVA.r); if (!h || !pose?.at || this.flung.length > 90) return false; const d = O.chord(h.n, e) * this.w.S.bodies[e.b].R, up = pose.at.clone().normalize(), out = up.clone().sub(h.n).normalize(); this.fling(e.t, big(e.t) * scale, pose.at, pose.d, colour, h.n, 0); const f = this.flung.at(-1); f.v.copy(out).multiplyScalar(rand(7, 15) * (1.2 - d / O.NOVA.r * 0.6)).addScaledVector(up, rand(6, 14)); return true; }
  tick(dt) {
    const w = this.w, fx = w.fx, sun = w.sunNow || UP; let lamp = 0; this.hot = this.hot.filter(q => (q.t += dt) < 6);
    this.clouds = this.clouds.filter(q => {
      if (q.b !== w.view.b || w.view.sys || (w.worlds[q.b].dead && q.last >= LAST) || !q.tick(dt, w.cam, sun, q.up, w.real || 0)) { q.drop(); return false; } const t = q.t, k = q.glow * q.glow * (1 + 3 * Math.exp(-t * 3)); if (k > lamp) { lamp = k; this.lamp.position.copy(w.sky).add(q.g.position).addScaledVector(q.up, Math.max(q.r * 0.45, q.H * 0.8)); this.lamp.intensity = k * q.r * q.r * 9; }
      if (q.glow > 0.12) fx.dot(q.g.position.clone().addScaledVector(q.up, q.H), q.W * 2.3, 0xff7a28, 0.55 * q.glow * q.glow);
      // The wall of air: dust torn off the ground as it goes, thinner the further it is.
      if (q.war && t < 2.6 && (q.e += dt) > 0.03) { const n = Math.min(4, Math.floor(q.e / 0.03)); q.e = 0; const D = Math.min(q.r * 2, O.NOVA.core * 0.6 + O.NOVA.wave * t * 0.85), rich = fx.max > 2000 ? 1 : 0.4, a0 = V3().crossVectors(q.up, Math.abs(q.up.y) < 0.9 ? UP : V3(1, 0, 0)).normalize(), a1 = V3().crossVectors(q.up, a0), c = Math.exp(-t * 0.8); for (let i = 0; i < 16 * n * rich; i++) { const a = Math.random() * 6.283, o = a0.clone().multiplyScalar(Math.cos(a)).addScaledVector(a1, Math.sin(a)), z = this.foot(q.b, q.g.position.clone().addScaledVector(o, D * rand(0.94, 1))); fx.add(z.addScaledVector(q.up, 0.3), q.dust, rand(0.9, 1.9), { v: o.multiplyScalar(O.NOVA.wave * 0.45 * c).addScaledVector(q.up, rand(0.5, 2.5)), up: q.up, drag: 1.4, s0: 0.7, s1: rand(1.8, 3.4), k: 0.5, solid: 0.8 * c, kind: 1 }); } }
      return true;
    }); if (!lamp) this.lamp.intensity = 0;
    this.fires = this.fires.filter(q => (q.t += dt) < q.T && !w.worlds[q.b].dead); if (!w.view.sys) for (const q of this.fires) { if (q.t < 0 || q.b !== w.view.b || (q.e += dt) < 0.11) continue; q.e = 0; const n = q.p.clone().normalize(), z = q.z * clamp((q.T - q.t) / 6, 0.25, 1); fx.add(q.p.clone().add(V3().randomDirection().multiplyScalar(0.25)), Math.random() < 0.5 ? 0xff7a20 : 0xffa838, rand(0.35, 0.7), { v: n.clone().multiplyScalar(rand(0.8, 1.8) * z), s0: 0.32 * z, s1: 0.12 * z, k: 2, solid: 0.2, kind: 1 }); if (Math.random() < 0.4) fx.add(q.p.clone().addScaledVector(n, 0.6 * z), 0x1c1816, rand(1.6, 2.8), { v: n.clone().multiplyScalar(rand(1.2, 2)), s0: 0.3 * z, s1: 1.2 * z, k: 0.5, solid: 0.7, kind: 1 }); }
    // From another world, or from the system view, a blast is a light that opens on the ground.
    this.lights = (this.lights || []).filter(q => (q.t += dt) < 3.5); for (const q of this.lights) { const p = w.at(q.b, V3(q.x, q.y, q.z), w.S.bodies[q.b].R + 1), k = q.t / 3.5; w.fx.dot(p, O.NOVA.r * (0.6 + 1.2 * k), 0xffb060, 2.6 * (1 - k)); w.fx.dot(p, O.NOVA.r * 0.6, 0xfff0d0, 3.4 * (1 - k) ** 2); }
  }
  // The camera behind the missile, for whoever asked for it. Returns which way is up, or nothing.
  camera(pos, at, dt) {
    const f = this.follow, w = this.w; if (!f) return null; const m = w.S.trans.find(q => q.k === 'nova' && q.i === f.i); if (!m) { if (f.hit) { this.follow = null; return null; } this.follow = null; return null; }
    const k = this.how(m), p = this.path(m, k), near = clamp((k - 0.75) / 0.25, 0, 1), out = p.clone().sub(w.place(k > 0.5 ? m.b : m.from, V3())).normalize(), aim = this.path(m, 1).sub(p), h = aim.addScaledVector(out, -aim.dot(out)); if (h.lengthSq() < 1e-4) h.set(out.y, out.z, out.x).cross(out); h.normalize(); f.d = f.d ? f.d.lerp(h, 1 - Math.exp(-dt * 2)).normalize() : h.clone(); const side = V3().crossVectors(out, f.d).normalize(); pos.copy(p).addScaledVector(f.d, -15 - 9 * near).addScaledVector(side, 13).addScaledVector(out, 8 + 12 * near).add(w.sky); at.copy(p).addScaledVector(f.d, 4 + 4 * near).addScaledVector(out, -1.5 - 5 * near).add(w.sky);
    // Just before it lands, the camera stays behind and up to see it all.
    if (m.t < 1.4) { this.follow = null; w.look(m.b, { x: m.x, y: m.y, z: m.z }, Math.min(O.NOVA.r * 4.4, 40 + w.S.bodies[m.b].R)); } return out;
  }
  clear() { for (const q of this.clouds) q.drop(); this.clouds = []; this.flung = []; this.fires = []; this.hot = []; this.puffs.clear(); }
}
