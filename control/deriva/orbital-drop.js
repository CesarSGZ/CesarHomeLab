// ANIQUILACIÓN PLANETARIA: how a Comandante arrives. A pod comes down in flames, hits the ground, opens like a flower and there they are. Only for the eyes: in the rules
// they are on the ground from the first moment, so nothing waits for this and any key or click ends it.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const HIT = 2.7, OPEN = 3.15, END = 5.2, HEIGHT = 170, LEFT = 16;
const steel = new THREE.MeshStandardMaterial({ color: 0x59616e, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide, flatShading: true }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1f27, metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), glow = new THREE.MeshStandardMaterial({ color: 0x201008, emissive: 0xffa040, emissiveIntensity: 3.2 });
// Four petals on hinges round a base with its nozzles.
function pod(color) {
  const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.5 }), petals = [], mesh = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  mesh(g, new THREE.CylinderGeometry(1.32, 1.02, 0.34, 16), dark, 0, 0.17); mesh(g, new THREE.CylinderGeometry(1.36, 1.36, 0.09, 16), paint, 0, 0.36); mesh(g, new THREE.CylinderGeometry(0.62, 0.62, 0.03, 16), glow, 0, 0.42);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, turn = new THREE.Group(), hinge = new THREE.Group(); turn.rotation.y = a; hinge.position.set(0, 0.38, 1.2); turn.add(hinge); g.add(turn); petals.push(hinge);
    // Three rings, narrower as they rise: the last one closes the point.
    for (const [y, h, r0, r1] of [[0, 1.5, 1.24, 1.16], [1.5, 0.95, 1.16, 0.78], [2.45, 0.6, 0.78, 0.1]]) { const c = new THREE.CylinderGeometry(r1, r0, h, 5, 1, true, -Math.PI / 4 + 0.03, Math.PI / 2 - 0.06); mesh(hinge, c, steel, 0, y + h / 2, -1.2); }
    mesh(hinge, new THREE.BoxGeometry(0.3, 1.36, 0.05), paint, 0, 0.74, 0.03); mesh(hinge, new THREE.BoxGeometry(0.84, 0.07, 0.07), dark, 0, 1.42, -0.02); mesh(hinge, new THREE.BoxGeometry(0.1, 0.95, 0.42), dark, 0, 0.42, 0.2).rotation.x = -0.2; mesh(hinge, new THREE.BoxGeometry(0.16, 0.1, 0.04), glow, 0, 1.68, 0.0);
    const n = mesh(g, new THREE.CylinderGeometry(0.17, 0.27, 0.3, 8), dark, Math.sin(a + 0.785) * 0.78, -0.08, Math.cos(a + 0.785) * 0.78); n.castShadow = false;
  }
  g.userData = { petals, paint }; return g;
}
export class Drop {
  // list: the Comandantes that arrive together on the world in view; the first one is the one to follow.
  constructor(w, list) {
    this.w = w; this.t = 0; this.on = true; this.b = w.view.b; this.group = new THREE.Group(); w.scene.add(this.group); const R = w.S.bodies[this.b].R, W = w.worlds[this.b];
    this.pods = list.map((e, n) => { const up = V(e.x, e.y, e.z).normalize(), at = up.clone().multiplyScalar(R + Math.max(-0.1, W.height(up.x, up.y, up.z)) - 0.06), side = V().crossVectors(up, w.view.up).normalize(), m = pod(O.COLORS[w.S.sides[e.s].color]); m.scale.setScalar(0.92); m.quaternion.setFromUnitVectors(V(0, 1, 0), up); m.rotateY(0.6 + n); this.group.add(m); return { i: e.i, up, at, way: up.clone().multiplyScalar(0.84).addScaledVector(side, 0.4).addScaledVector(w.view.up, 0.36).normalize(), m, q: m.quaternion.clone(), color: O.COLORS[w.S.sides[e.s].color], late: n * 0.16, ash: 0, open: false, hit: false }; });
    w.el.classList.add('is-drop'); w.g.sound.noise(HIT, 0.16, 320, 0.4);
  }
  hides(e) { return this.on && this.pods.some(p => p.i === e.i && this.t < OPEN + p.late); }
  // How far along its way it still is: it comes in fast and only brakes at the very end.
  left(p, t = this.t) { const k = clamp((t - p.late) / HIT, 0, 1); return HEIGHT * (1 - k) ** 1.2; }
  where(p, t) { return p.at.clone().addScaledVector(p.way, this.left(p, t)); }
  tick(dt) {
    const w = this.w, fx = w.fx; this.t += dt; if (w.view.b !== this.b || w.view.sys || w.worlds[this.b].dead) { this.close(); return; } this.group.position.copy(w.sky); const t = this.t, sand = w.worlds[this.b].look.sand;
    for (const p of this.pods) {
      const d = this.left(p), P = this.where(p), at = t - p.late; p.m.position.copy(P);
      if (d > 0.01) {
        const k = d / HEIGHT, back = p.way, heat = clamp(k * 2.4, 0.25, 1); p.m.quaternion.setFromUnitVectors(V(0, 1, 0), p.up.clone().lerp(p.way, clamp(k * 3, 0, 1)).normalize()); p.m.rotateY(at * 1.6);
        // The air burns in front of it and stays behind as a tail.
        for (const [len, wide, c, s] of [[30, 1.9, 0xff5a18, 0.8], [18, 1.25, 0xff9a40, 1.5], [9, 0.75, 0xffe6b8, 2.4]]) fx.line(P.clone().addScaledVector(back, len * heat + 2), P.clone().addScaledVector(back, 1), wide, c, s * heat);
        fx.dot(P.clone().addScaledVector(back, -0.5), 2.7, 0xff9a50, 1.3 * heat); if (k < 0.2) for (let i = 0; i < 4; i++) { const a = i * 1.571, n = P.clone().add(V(Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7).applyQuaternion(p.m.quaternion)); fx.line(n, n.clone().addScaledVector(p.up, -2.8), 0.3, 0x9fdcff, 3); }
        for (p.ash += dt; p.ash > 0.03; p.ash -= 0.03) { fx.smoke(P.clone().addScaledVector(back, 3 + Math.random() * 3), p.up, 1.3, 1, 0x4a4038, 0.45, 1.8); if (Math.random() < 0.5) fx.sparks(P.clone().addScaledVector(back, 1.5), back, 0xffb060, 1, 7, 0.8); }
        if (d < 16 && Math.random() < 0.7) { const a = Math.random() * 6.28; fx.add(p.at.clone().addScaledVector(p.up, 0.3), sand, 0.8, { v: this.round(p, a).multiplyScalar(9), drag: 1.6, s0: 0.5, s1: 1.9, solid: 1, k: 0.4, kind: 1 }); }
      } else if (!p.hit) { p.hit = true; p.m.quaternion.copy(p.q); this.strike(p, sand); }
      else {
        const o = clamp((at - OPEN + 0.25) / 0.7, 0, 1), k = 1 - (1 - o) ** 3 * Math.cos(o * 7); p.m.userData.petals.forEach(h => { h.rotation.x = 1.8 * k; });
        if (!p.open && at > OPEN - 0.25) { p.open = true; const c = p.at.clone().addScaledVector(p.up, 1.2); for (let i = 0; i < 14; i++) fx.add(p.at.clone().addScaledVector(p.up, 0.5), 0xdfe8f2, 0.9, { v: this.round(p, i * 0.449).multiplyScalar(5 + Math.random() * 3).addScaledVector(p.up, 1.4), drag: 2.2, s0: 0.4, s1: 1.5, solid: 1, k: 0.32, kind: 1 }); fx.flash(c, 3.4, p.color, 0.5, 1.8); fx.wave(p.at.clone().addScaledVector(p.up, 0.3), 9, p.color, 0.9, 1.6); w.g.sound.noise(0.5, 0.09, 2400, 0.6); w.g.sound.blip(180, 0.5, 0.05, 'sine', 2.2); }
        if (at > OPEN && at < OPEN + 0.8) fx.line(p.at, p.at.clone().addScaledVector(p.up, 30), 0.9 * (1 - (at - OPEN) / 0.8), p.color, 1.6); if (at < 9 && (p.ash += dt) > 0.22) { p.ash = 0; fx.smoke(p.at.clone().add(this.round(p, Math.random() * 6.28).multiplyScalar(1.6)), p.up, 0.8, 1, 0x35302c, 0.4, 2); }
        if (at > LEFT) p.m.position.addScaledVector(p.up, -(at - LEFT) * 0.9);
      }
    }
    if (this.on && t >= END) this.finish(); if (t > LEFT + 3) this.close();
  }
  round(p, a) { return V().crossVectors(p.up, this.w.view.up).normalize().multiplyScalar(Math.cos(a)).addScaledVector(V().crossVectors(V().crossVectors(p.up, this.w.view.up), p.up).normalize(), Math.sin(a)); }
  strike(p, sand) {
    const w = this.w, fx = w.fx, c = p.at.clone().addScaledVector(p.up, 0.4); fx.boom(c, p.up, 2.8); fx.flash(c, 6, 0xffd8a0, 0.2, 1.8); fx.scorch(p.at.clone().addScaledVector(p.up, 0.12), 5.5); fx.wave(c, 9, 0xffe0b0, 0.5, 2); fx.wave(c, 19, 0xffb070, 1, 1.2); fx.sparks(c, p.up, 0xffc070, 30, 12, 1);
    for (let i = 0; i < 40; i++) { const a = i * 0.157; fx.add(p.at.clone().addScaledVector(p.up, 0.4), i % 3 ? sand : 0x4a4038, 1.3 + Math.random() * 0.8, { v: this.round(p, a).multiplyScalar(9 + Math.random() * 7).addScaledVector(p.up, 0.6 + Math.random()), drag: 1.7, s0: 0.8, s1: 3.2, solid: 1, k: 0.42, kind: 1 }); }
    for (let i = 0; i < 14; i++) { const q = p.at.clone().add(this.round(p, Math.random() * 6.28).multiplyScalar(4 + Math.random() * 7)); q.setLength(p.at.length()); fx.fly(c, q, { T: 0.7 + Math.random() * 0.6, h: 2 + Math.random() * 3, size: 0.08, color: 0xff9a50, len: 0.4, trail: 0.16 }); }
    w.worlds[this.b].clear([[p.up, 8]]); w.shake = Math.max(w.shake, p === this.pods[0] ? 1.5 : 0.6); w.light.flash = Math.max(w.light.flash, 0.07); w.g.sound.boom(); w.g.sound.noise(1.4, 0.26, 130, 0.5);
  }
  // The camera: it falls behind the pod, with the world below, gets there first and waits by the ground and goes up to its usual place. pos and at come in with the usual ones.
  camera(pos, at) {
    if (!this.on) return null; const w = this.w, p = this.pods[0], t = this.t, back = w.view.up.clone().addScaledVector(p.up, -w.view.up.dot(p.up)).normalize().multiplyScalar(-1), side = V().crossVectors(back, p.up), W = w.worlds[this.b], R = w.S.bodies[this.b].R, down = soft((t - 1) / 1.15), sway = 0.35 + t * 0.06, high = this.where(p).addScaledVector(p.up, 15 - t * 3).addScaledVector(back, 8).addScaledVector(side, 5), low = p.at.clone().addScaledVector(p.up, 4.4).addScaledVector(back, 13.5 * Math.cos(sway)).addScaledVector(side, 13.5 * Math.sin(sway)), u = low.clone().normalize(); low.setLength(Math.max(low.length(), R + Math.max(0, W.height(u.x, u.y, u.z)) + 2.2));
    const c = high.lerp(low, down).add(w.sky), look = this.where(p).lerp(p.at.clone().addScaledVector(p.up, 1.5), soft((t - HIT * 0.72) / (HIT * 0.28))).add(w.sky), k = soft((t - 4) / (END - 4)); pos.lerpVectors(c, pos.clone(), k); at.lerpVectors(look, at.clone(), k); return p.up;
  }
  skip() { if (this.on) { for (const p of this.pods) if (!p.hit) { p.hit = true; p.m.quaternion.copy(p.q); } this.t = Math.max(this.t, END); this.finish(); } }
  finish() { if (!this.on) return; this.on = false; this.w.el?.classList.remove('is-drop'); this.w.ready(); }
  close() { this.finish(); this.group.removeFromParent(); this.group.traverse(o => { o.geometry?.dispose?.(); }); for (const p of this.pods) p.m.userData.paint.dispose(); if (this.w.pod === this) this.w.pod = null; }
}
