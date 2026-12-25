// DERIVA: what you see of yourself in first person (helmet.js): the left arm on the rifle, the flash, and how it all moves. The rifle has weight: it lags
// behind the eyes, climbs with every shot and comes back, and leans when you strafe. When you stop shooting it blows off its heat, and the hand lets go of it
// to throw or to build. Only looks: the damage, the rate and the aim are the ones of the rifle, moving or still.
import * as T from '../vendor/three.module.min.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// Where the left hand is in each posture, in the space of the rifle: [x, y, z, pitch, yaw, roll].
export const POSES = {
  hold: [-0.012, -0.146, -0.235, 0.0, -0.82, -0.08], vent: [-0.2, -0.05, -0.02, 0.2, -0.6, -0.6], back: [-0.42, 0.06, 0.12, 0.5, -0.45, 0.2], cast: [-0.2, 0.34, -0.62, 0.9, -0.28, 0.25], build: [-0.5, 0.5, -0.42, 0.62, -0.62, 0.35],
};
const raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
// The baked list of points back into something to draw: the solid part and what glows (the little screen of the wrist).
function unpack(o) {
  const g = new T.BufferGeometry(), p = raw(o.p, Int16Array), P = new Float32Array(p.length), k = o.r / 32767, c = raw(o.c, Uint8Array), n = p.length / 3, C = new Float32Array(n * 3), x = raw(o.x, Uint16Array), solid = [], lit = []; for (let i = 0; i < p.length; i++) P[i] = p[i] * k;
  for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) C[i * 3 + e] = Math.pow(c[i * 4 + e] / 255, 2.2) * 1.5; for (let i = 0; i < x.length; i += 3) (c[x[i] * 4 + 3] > 20 ? lit : solid).push(x[i], x[i + 1], x[i + 2]);
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(raw(o.n, Int8Array), 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex([...solid, ...lit]); g.addGroup(0, solid.length, 0); if (lit.length) g.addGroup(solid.length, lit.length, 1); return g;
}
function star() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); x.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { const a = i * 0.8976, l = i % 2 ? 34 : 60; x.beginPath(); x.moveTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a + 1.4) * 9, Math.sin(a + 1.4) * 9); x.lineTo(Math.cos(a - 1.4) * 9, Math.sin(a - 1.4) * 9); x.fill(); }
  const r = x.createRadialGradient(0, 0, 0, 0, 0, 62); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(-64, -64, 128, 128); return new T.CanvasTexture(c);
}
export class Hands {
  constructor(h) {
    this.h = h; this.arm = new T.Group(); this.lag = { x: 0, y: 0 }; this.up = this.side = this.vUp = this.vSide = this.tilt = 0; this.heat = 0; this.rest = 9; this.act = null; this.t = 0; this.build = 0; this.pose = [...POSES.hold]; this.puffs = [];
    const map = star(), add = (m, s) => { const q = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: m, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); q.scale.setScalar(s); q.visible = false; return q; };
    this.flash = add(map, 0.5); this.flash.position.set(0, 0.02, -0.66); this.long = add(map, 1); this.long.rotation.y = Math.PI / 2; this.long.scale.set(0.8, 0.22, 1); this.long.position.set(0, 0.02, -0.8); h.gun.add(this.arm, this.flash, this.long);
    for (let i = 0; i < 6; i++) { const q = add(map, 0.1); q.material.color.set(0x9fb8c8); h.gun.add(q); this.puffs.push({ m: q, t: 9 }); }
    import('./brazos.js').then(({ ARMS }) => {
      const mats = [new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.08 }), new T.MeshBasicMaterial({ color: 0x63fff4 })], hand = new T.Mesh(unpack(ARMS.hand), mats), fore = new T.Mesh(unpack(ARMS.fore), mats); this.wrist = new T.Group(); this.wrist.position.z = 0.046; this.wrist.add(fore); const body = new T.Group(); body.scale.setScalar(2.05); body.add(hand, this.wrist); this.arm.add(body);
    }).catch(() => {});
  }
  shot(hot) { this.vUp += hot ? 5.2 : 2.6; this.vSide += (Math.random() - 0.5) * (hot ? 3.6 : 2.2); this.heat = Math.min(1, this.heat + (hot ? 0.12 : 0.045)); this.rest = 0; this.flashT = 0.05; this.spin = Math.random() * 6.3; this.size = 0.75 + Math.random() * 0.5; if (this.act?.id === 'vent') this.act = null; }
  // 'cast': throws or calls something with the free hand.
  gesture(id) { this.act = { id, t: 0, d: id === 'vent' ? 1.15 : 0.62 }; }
  puff() { const q = this.puffs.find(p => p.t > 0.7); if (!q) return; const s = Math.random() < 0.5 ? -1 : 1; q.t = 0; q.v = [s * (0.35 + Math.random() * 0.3), 0.25 + Math.random() * 0.3, 0.1]; q.m.position.set(s * 0.09, 0.03, -0.2 - Math.random() * 0.14); }
  // dt, a: aiming (0–1), b: with something to build in the hand (0–1).
  tick(dt, a, b) {
    const h = this.h, g = h.g, p = g.player, soft = k => 1 - Math.exp(-k * dt); this.t += dt; this.rest += dt; dt = Math.min(dt, 0.05);
    // The rifle follows the eyes a little late.
    const dy = turn(h.yaw - (this.yaw ?? h.yaw)), dp = h.pitch - (this.pitch ?? h.pitch); this.yaw = h.yaw; this.pitch = h.pitch; this.lag.x = clamp(this.lag.x + dy * 0.55, -0.16, 0.16) * Math.exp(-9 * dt); this.lag.y = clamp(this.lag.y + dp * 0.5, -0.12, 0.12) * Math.exp(-9 * dt);
    // Two springs for the kick: one up and one sideways.
    this.vUp += (-190 * this.up - 17 * this.vUp) * dt; this.up = clamp(this.up + this.vUp * dt, -0.05, 0.3); this.vSide += (-160 * this.side - 15 * this.vSide) * dt; this.side = clamp(this.side + this.vSide * dt, -0.12, 0.12);
    const k = g.keys, str = (k?.has?.('d') ? 1 : 0) - (k?.has?.('a') ? 1 : 0); this.tilt += ((p.moving ? str : 0) - this.tilt) * soft(8);
    if (this.heat > 0.55 && this.rest > 0.7 && !this.act && b < 0.1 && g.phase === 'wave') { this.gesture('vent'); g.sound.noise?.(0.5, 0.045, 2600); }
    this.heat = Math.max(0, this.heat - dt * (this.act?.id === 'vent' ? 0.8 : 0.1));
    let to = POSES.hold, k2 = 16; if (this.act) { const q = this.act; q.t += dt; const f = q.t / q.d; if (f >= 1) this.act = null; else if (q.id === 'vent') { to = f < 0.75 ? POSES.vent : POSES.hold; if (f < 0.7 && Math.random() < dt * 22) this.puff(); } else { to = f < 0.32 ? POSES.back : f < 0.68 ? POSES.cast : POSES.hold; k2 = 24; } } else if (b > 0.1) { to = POSES.build; k2 = 10; }
    for (let i = 0; i < 6; i++) this.pose[i] += (to[i] - this.pose[i]) * soft(k2); const [x, y, z, rx, ry, rz] = this.pose, live = Math.sin(this.t * 1.3) * 0.004; this.arm.position.set(x, y + live + 0.4 * b * (to === POSES.build ? 1 : 0), z); this.arm.rotation.set(rx, ry, rz, 'YXZ'); if (this.wrist) this.wrist.rotation.x = 0.24 + this.up * 0.5 + live * 3;
    this.flashT = Math.max(0, (this.flashT || 0) - dt); const on = this.flashT > 0, s = (this.size || 1) * (0.6 + 8 * this.flashT) * (1 - 0.35 * a); this.flash.visible = this.long.visible = on; if (on) { const c = h.hot ? 0xffb03a : 0x9cffff; this.flash.material.color.set(c); this.long.material.color.set(c); this.flash.rotation.z = this.spin; this.flash.scale.setScalar(0.5 * s); this.long.scale.set(0.8 * s, 0.2 * s, 1); }
    for (const q of this.puffs) { q.t += dt; const f = q.t / 0.7; q.m.visible = f < 1; if (f >= 1) continue; q.m.position.x += q.v[0] * dt; q.m.position.y += q.v[1] * dt; q.m.scale.setScalar(0.08 + 0.22 * f); q.m.material.opacity = 0.32 * (1 - f); }
    return this.act?.id === 'vent' ? smooth(Math.sin(clamp(this.act.t / this.act.d) * Math.PI) * 1.3) : 0;
  }
}
