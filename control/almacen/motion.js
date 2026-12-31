// MUELLE 9: how things move. Every thing is always in one of these states, and each one starts where the one before left it:
//   path  coming in: belt, fall, two hops and rest      floor  resting on the floor
//   job   a robot is coming for it, or carries it       arc    flying on its own to a gap or to the floor
//   go    leaving with its shelf, or to the shredder    none   on its shelf
// The game is always ahead of the picture: a gap is not used again on screen until what was in it has gone (`leave`).
import * as T from '../vendor/three.module.min.js';
import { COLORS } from '../almacen-model.js';
import { ROW, PER, FOOT, HIGH } from './room.js';
const V = T.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t), ease = t => t * t * (3 - 2 * t) * 0.6 + (t * t * t * (t * (6 * t - 15) + 10)) * 0.4, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// Coming in: seconds on the belt, falling, first hop and second hop; how much of the way each one covers.
const IN = 4.4, A = 1.05, B = 0.92, C = 0.44, D = 0.24, G = 14.6, WAY = [0.76, 0.17, 0.07];

export const MOVE = {
  clear() { this.seen.clear(); this.fly = []; this.leave = new Map(); this.robots.forEach(r => { r.job = null; }); },
  see(q, x, y, z) { let o = this.seen.get(q.i); if (!o) { o = { q, x, y, z, s: 0, pop: 0, ry: 0, rx: 0, rz: 0, glow: 0, sm: 1, tg: 0, hk: 0 }; this.seen.set(q.i, o); } o.q = q; return o; },
  // Whatever it was doing, it stops doing it.
  calm(o) { o.job = o.arc = o.path = o.go = null; return o; },
  // A free spot on the floor, not too near the others.
  spot(id) { let best = null, bd = -1; const r = { rng: (id * 2654435761) | 0 }, rnd = () => { r.rng = (r.rng + 0x6d2b79f5) | 0; let t = Math.imul(r.rng ^ (r.rng >>> 15), 1 | r.rng); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; for (let i = 0; i < 16; i++) { const x = (rnd() - 0.5) * 8.8, z = 4.7 + rnd() * 6.6; let d = 9; for (const o of this.seen.values()) if (o.floor) d = Math.min(d, Math.hypot(o.fx - x, o.fz - z)); if (d > bd) { bd = d; best = [x, z]; } if (d > 2.3) break; } return best; },
  arrive(q) { const o = this.see(q, this.lip.x + ((q.i * 7) % 5 - 2) * 0.12, this.lip.y + 0.02, this.lip.z + IN); [o.fx, o.fz] = this.spot(q.i); o.floor = true; o.ra = ((q.i * 37) % 63) / 10; o.ry = o.r0 = ((q.i * 13) % 7 - 3) * 0.16; o.s = 1; o.path = { t: 0, x: o.x, w: ((q.i * 29) % 11 - 5) / 5 }; return o; },
  // r: the room of the saved game; hand: the numbers of the things that are being carried.
  sync(r, hand = []) {
    for (const o of this.seen.values()) o.on = false; const v = this.v; this.hold = hand;
    for (const q of r.q) {
      let o = this.seen.get(q.i), fresh = false; if (!o) { if (this.first) { o = this.see(q, 0, 0, 0); o.s = 1; fresh = true; } else o = this.arrive(q); } o.on = true; o.q = q; if (hand.includes(q.i)) { this.calm(o); if (o.fx === undefined) [o.fx, o.fz] = this.spot(q.i); o.floor = true; o.tx = undefined; continue; }
      if (o.job || o.arc?.s >= 0 || o.go) this.calm(o); if (!o.floor || o.fx === undefined) { [o.fx, o.fz] = this.spot(q.i); o.floor = true; o.ra = ((q.i * 37) % 63) / 10; o.tx = undefined; if (fresh) { o.x = o.fx; o.z = o.fz; o.y = 0; o.ry = o.ra; } else this.toss(o, { x: o.fx, y: 0, z: o.fz, s: -1 }, 0.5); } else if (o.hk > 0 && !o.arc) this.toss(o, { x: o.fx, y: 0, z: o.fz, s: -1 }, 0.5);
    }
    for (let s = 0; s < r.sh.length && s < this.now.rows; s++) for (let x = 0; x < r.sh[s].length; x++) { const q = r.sh[s][x]; if (!q) continue; this.slot(s, x, v); let o = this.seen.get(q.i); if (!o) { o = this.see(q, v.x, v.y, v.z); o.ry = this.turnOf(s); } o.q = q; o.on = true; o.tx = v.x; o.ty = v.y; o.tz = v.z; o.ta = this.turnOf(s); if (!o.job && !o.arc && !o.go) { o.floor = false; o.path = null; } }
    this.first = false; for (const [i, o] of this.seen) if (!o.on && !o.go) this.seen.delete(i);
  },
  // On its own, from where it is: to a gap (it always goes in from the front) or to the floor (s: -1).
  toss(o, to, d, wait = 0) { o.arc = { t: -wait, d, ...to }; },
  key: (s, x) => s * 16 + x,
  // Seconds until a gap is empty for the eyes.
  busy(s, x) { return Math.max(0, (this.leave.get(s * 16 + x) || 0) - this.t); },
  left(o) { return o.job ? o.job.d - o.job.t : o.arc ? o.arc.d - o.arc.t : 0; },
  tell(e, slow = 0.5) {
    const k = e.k; if (k === 'put' && e.arm >= 0) {
      let o = this.seen.get(e.q.i); if (!o) o = this.arrive(e.q); const R = this.robots[e.arm], lag = this.busy(e.s, e.x), d = clamp(slow * 0.97, R?.fast ? 1 : 1.45, 2.3); o.arc = o.go = null;
      // A robot that is free carries it. If it has more work than time, the thing goes flying to its place and the robot only guides it.
      if (R && !R.job && lag < 0.7) { o.job = R.job = { o, t: 0, d: Math.max(d, lag + 0.15), s: e.s, x: e.x }; } else { const w = Math.min(1.6, Math.max(0, lag - 0.5)); const p = this.slot(e.s, e.x, this.v); this.toss(o, { s: e.s, x: e.x, auto: true }, clamp(0.4 + Math.hypot(p.x - (o.path ? o.fx : o.x), p.z - (o.path ? o.fz : o.z)) * 0.034, 0.5, 0.85), w); if (R) R.look = o; }
    } else if (k === 'put' || k === 'move') { const o = this.seen.get(e.q?.i); if (o) { const s = e.s2 ?? e.s, x = e.x2 ?? e.x, p = this.slot(s, x, this.v), w = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z); this.calm(o); o.floor = false; this.toss(o, { s, x, mine: true }, clamp(0.16 + w * 0.028, 0.2, 0.42)); } }
    else if (k === 'ship') {
      let wait = 0.02; for (const q of e.items) { const o = this.seen.get(q.i); if (o) wait = Math.max(wait, this.left(o) + 0.12); } const n = e.items.length, a = this.turnOf(e.s); e.items.forEach((q, x) => { const p = this.slot(e.s, x), o = this.seen.get(q.i) || this.see(q, p.x, p.y, p.z); o.go = { t: -wait - x * 0.05, p, x, n, a }; this.leave.set(e.s * 16 + x, this.t + wait + x * 0.05 + 0.2); });
      this.fly.push({ t: -wait, e, own: e.items.map((q, x) => ({ q, p: this.slot(e.s, x) })), p: this.slot(e.s, (n - 1) / 2) });
    } else if (k === 'bin') { const o = this.seen.get(e.q.i); if (o) { this.calm(o); o.go = { t: 0, bin: true, x0: o.x, y0: o.y, z0: o.z }; o.floor = false; } }
  },

  // ---------------- One step of one thing ----------------
  // Coming in, or lying on the floor.
  rest(o, dt) {
    const P = o.path; if (!P) { const k = 1 - Math.exp(-dt * 12); o.x = mix(o.x, o.fx, k); o.y = mix(o.y, 0, k); o.z = mix(o.z, o.fz, k); o.ry = turn(o.ry, o.ra, k); this.level(o, dt); return; }
    const L = this.lip, was = P.t, dz = L.z - o.fz, dx = o.fx - P.x; P.t += dt; let t = P.t; if (t < A) { const u = t / A, v0 = -4.2 * A, v1 = -WAY[0] * dz / B * A, u2 = u * u, u3 = u2 * u; o.z = (2 * u3 - 3 * u2 + 1) * (L.z + IN) + (u3 - 2 * u2 + u) * v0 + (3 * u2 - 2 * u3) * L.z + (u3 - u2) * v1; o.x = P.x; o.y = L.y + 0.02; o.rx = -0.3 * clamp((u - 0.82) / 0.18, 0, 1) ** 2; return; }
    t -= A; const go = (f, x) => { o.z = L.z - dz * f; o.x = P.x + dx * x; }; if (t < B) { const u = t / B, y = L.y + 0.02 - 0.5 * G * t * t, y1 = L.y + 0.02 - 0.5 * G * B * B; go(WAY[0] * u, WAY[0] * u * (0.35 + 0.65 * u)); o.y = Math.max(0, y - y1 * u); o.rx = -0.3 - 0.34 * Math.sin(u * PI * 0.8) + 0.42 * u * u; o.rz = P.w * 0.34 * Math.sin(u * PI); o.ry = turn(o.r0, o.ra, 0.6 * soft(u)); return; }
    if (was < A + B) { this.burst(o.x, 0.08, o.z, '#cdbfa6', 7, 1.3, 0.1, 0.25); this.onThud?.(o); } t -= B; const w0 = WAY[0], w1 = WAY[1], w2 = WAY[2]; if (t < C) { const u = t / C; go(w0 + w1 * u, w0 + w1 * u); o.y = 0.5 * G * t * (C - t); o.rx = 0.16 * Math.sin(u * PI) * (P.w > 0 ? 1 : -1); o.rz = -P.w * 0.2 * Math.sin(u * PI); o.ry = turn(o.r0, o.ra, 0.6 + 0.3 * u); return; }
    t -= C; if (t < D) { const u = t / D, e = 1 - (1 - u) ** 2; go(w0 + w1 + w2 * e, w0 + w1 + w2 * e); o.y = 0.5 * G * t * (D - t); o.rx = -0.05 * Math.sin(u * PI); o.rz = P.w * 0.06 * Math.sin(u * PI); o.ry = turn(o.r0, o.ra, 0.9 + 0.1 * e); return; } o.path = null; o.y = o.rx = o.rz = 0;
  },
  level(o, dt) { const k = Math.exp(-dt * 13); o.rx *= k; o.rz *= k; },
  // On its own through the air. True while it is there.
  glide(o, dt) {
    const f = o.arc; f.t += dt; if (f.t < 0) { if (o.floor && !(o.hk > 0)) this.rest(o, dt); return false; } if (!f.from) { f.from = [o.x, o.y, o.z, o.ry]; o.path = null; if (f.s >= 0) o.floor = false; } const u = clamp(f.t / f.d, 0, 1), e = f.mine ? 1 - (1 - u) ** 2.4 : soft(u), F = f.from, i = 1 - e, p = this.p1 ||= new V(); let a = f.a ?? o.ra; if (f.s >= 0) { this.slot(f.s, f.x, p); a = this.turnOf(f.s); } else p.set(f.x, f.y, f.z);
    // A curve that rises, comes to the front of the gap and goes in; on the floor, it comes down from above.
    const far = Math.hypot(p.x - F[0], p.z - F[2]), up = f.s >= 0 ? (f.mine ? 0.25 : 0.9 + far * 0.1) : 0.5, bx = f.s >= 0 ? p.x + Math.sin(a) * (f.mine ? 0.8 : 1.9) : p.x, by = p.y + (f.s >= 0 ? (f.mine ? 0.2 : 0.42) : 1), bz = f.s >= 0 ? p.z + Math.cos(a) * (f.mine ? 0.8 : 1.9) : p.z, c0 = i * i * i, c1 = 3 * i * i * e, c2 = 3 * i * e * e, c3 = e * e * e; o.x = c0 * F[0] + c1 * F[0] + c2 * bx + c3 * p.x; o.y = c0 * F[1] + c1 * (F[1] + up) + c2 * by + c3 * p.y; o.z = c0 * F[2] + c1 * F[2] + c2 * bz + c3 * p.z; o.ry = turn(F[3], a, e); this.level(o, dt);
    if (u >= 1) { o.arc = null; this.settled(o, f.s, f.x, f.mine); } return true;
  },
  settled(o, s, x, mine) { if (s >= 0) { const p = this.slot(s, x, this.v), a = this.turnOf(s); Object.assign(o, { x: p.x, y: p.y, z: p.z, ry: a, tx: p.x, ty: p.y, tz: p.z, ta: a, floor: false }); this.burst(p.x + Math.sin(a) * 0.6, p.y + 0.06, p.z + Math.cos(a) * 0.6, '#fff1d8', mine ? 8 : 3, 1.2, 0.07, 0.3); } else { this.burst(o.x, 0.08, o.z, '#cdbfa6', 5, 1, 0.09, 0.25); this.onThud?.(o); } o.pop = 1; },
  // Leaving. False when it is no longer here.
  exit(o, id, dt) {
    const g = o.go; g.t += dt; if (g.bin) { const k = clamp(g.t / 0.55, 0, 1), e = soft(k), b = this.binAt; o.x = mix(g.x0, b.x, e); o.y = mix(g.y0, b.y - 0.5, e) + Math.sin(k * PI) * 1.7; o.z = mix(g.z0, b.z, e); o.ry += dt * 7; o.rx += dt * 4; o.sc = 1 - e * 0.35; if (k >= 1) { this.burst(b.x, b.y, b.z, COLORS[o.q.c].hex, 14, 2.4, 0.13, 2); this.seen.delete(id); return false; } return true; }
    // Out of the shelf all together, and up along the crane's rail.
    if (o.job) o.job = null; if (o.arc) o.arc = null; o.path = null; const a = clamp(g.t / 0.32, 0, 1), b = clamp((g.t - 0.24) / 0.62, 0, 1), e = b * b * (0.4 + 0.6 * b), s = Math.sin(g.a), c = Math.cos(g.a), z = soft(a) * 0.7 + e * 2.6, side = (g.x - (g.n - 1) / 2) * -0.62 * e; o.x = g.p.x + s * z + c * side; o.y = g.p.y + soft(a) * 0.16 + e * (HIGH - g.p.y - 0.5); o.z = g.p.z + c * z - s * side; o.sc = (1 + Math.sin(a * PI) * 0.08) * (1 - e * 0.72); o.ry = g.a + e * 3.4; o.lit = 0.1 + soft(a) * 0.45 + e * 1.3; if (b > 0.1 && Math.random() < dt * 26) this.burst(o.x, o.y + 0.3, o.z, COLORS[o.q.c].hex, 1, 0.3, 0.12, -0.4); if (b >= 1) { this.seen.delete(id); return false; } return true;
  },
  // On its shelf: it only moves if the shelf does.
  goal(o, x, y, z, a, dt) { const k = 1 - Math.exp(-dt * 15); o.x += (x - o.x) * k; o.y += (y - o.y) * k; o.z += (z - o.z) * k; o.ry = turn(o.ry, a, k); this.level(o, dt); },

  // ---------------- Robots ----------------
  drive(dt) {
    this.robots.forEach((R, i) => {
      let j = R.job; if (j && j.o.job !== j) j = R.job = null; const reach = R.fast ? 0 : 1.12, K = R.k ||= { x: R.x, y: R.y, z: R.z, a: R.a }; let x = K.x, y = K.y, z = K.z, a = K.a; if (j) {
        const o = j.o; j.t += dt; const u = clamp(j.t / j.d, 0, 1), p = clamp(u / 0.38, 0, 1); if (!j.x0) j.x0 = [R.x, R.y, R.z]; if (p < 1) { const px = o.path ? o.fx : o.x, pz = o.path ? o.fz : o.z, dx = px - j.x0[0], dz = pz - j.x0[2], n = Math.hypot(dx, dz) || 1, e = ease(p); x = mix(j.x0[0], px - dx / n * reach, e); z = mix(j.x0[2], pz - dz / n * reach, e); y = mix(j.x0[1], R.fast ? 0.25 : 0.05, soft(p)) + (R.fast ? Math.sin(e * PI) * 1.3 : 0); if (n > 0.5) a = Math.atan2(dx, dz); }
        else {
          if (!j.up) { j.up = [o.x, o.y, o.z, o.ry, R.x, R.z]; o.floor = false; o.path = null; } const U = j.up, to = this.slot(j.s, j.x, this.p2 ||= new V()), ta = this.turnOf(j.s), s = Math.sin(ta), c = Math.cos(ta), off = R.fast ? 0.7 : 1.75, b = (u - 0.38) / 0.62, grab = soft(clamp(b / 0.2, 0, 1)), run = ease(clamp((b - 0.1) / 0.66, 0, 1)), set = soft(clamp((b - 0.78) / 0.22, 0, 1)); x = mix(U[4], to.x + s * (off - (R.fast ? 0 : 0.4 * set)), run); z = mix(U[5], to.z + c * (off - (R.fast ? 0 : 0.4 * set)), run); y = mix(R.fast ? 0.25 : 0.05, to.y + 0.16 * (1 - set), soft(clamp((b - 0.04) / 0.66, 0, 1))) + (R.fast ? Math.sin(run * PI) * 1.3 : 0); if (b > 0.12) a = ta + PI; R.set = set;
          j.carry = [grab, set, to.x, to.y, to.z, ta];
        } if (u >= 1) j.end = true;
      } else {
        // Nothing to carry: back to its place, or following with its eyes what it has sent flying.
        const hx = (i % 2 ? 1 : -1) * (6.4 - (i >> 1) * 0.1), hz = 5 + (i >> 1) * 1.7, k = 1 - Math.exp(-dt * 1.9), L = R.look; x = mix(K.x, hx, k); z = mix(K.z, hz, k); y = mix(K.y, R.fast ? 4.4 + Math.sin(this.t * 1.5 + i * 2) * 0.16 : 0.5, k); if (L && (L.arc || L.job)) a = Math.atan2(L.x - x, L.z - z); else { R.look = null; if (Math.hypot(hx - x, hz - z) > 0.6) a = Math.atan2(hx - x, hz - z); }
      }
      // The body follows with a little weight; what it carries follows the body.
      const f = 1 - Math.exp(-dt * 20), x0 = R.x, z0 = R.z; K.x = x; K.y = y; K.z = z; K.a = a; R.x = mix(R.x, x, f); R.y = mix(R.y, y, f); R.z = mix(R.z, z, f); const spin = clamp(Math.atan2(Math.sin(a - R.a), Math.cos(a - R.a)) * (1 - Math.exp(-dt * 11)), -dt * 9, dt * 9); R.a += spin; const v = Math.hypot(R.x - x0, R.z - z0) / Math.max(dt, 0.004); R.lean = mix(R.lean || 0, clamp(v * 0.022, 0, 0.4), 1 - Math.exp(-dt * 7)); R.g.position.set(R.x, 0, R.z); R.g.rotation.y = R.a; R.head.position.y = R.y; if (R.mast.length) { const m = clamp(R.y - 1.3, 0, 4.1); R.mast[1].position.y = m / 2; R.mast[2].position.y = m; } R.head.rotation.x = R.fast ? R.lean : 0;
      if (j?.carry) { const o = j.o, [grab, set, X, Y, Z, ta] = j.carry, U = j.up, h = R.fast ? 0 : 0.8, fx = R.x + Math.sin(R.a) * h, fz = R.z + Math.cos(R.a) * h; o.x = mix(mix(U[0], fx, grab), X, set); o.y = mix(mix(U[1], R.y + 0.14, grab), Y, set); o.z = mix(mix(U[2], fz, grab), Z, set); o.ry = turn(turn(U[3], R.a + PI, grab), ta, set); this.level(o, dt); if (j.end) { o.job = null; R.job = null; this.settled(o, j.s, j.x); } }
    });
  },
};
