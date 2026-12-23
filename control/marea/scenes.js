// ÚLTIMA SEÑAL: the two scenes that are looked at and not played: arriving in a capsule and taking off with the ship. They borrow the camera and
// give it back; a click or any key cuts them short.
import * as THREE from '../vendor/three.module.min.js';
import { GL, solo } from './kit.js';
import { place } from './props.js';

const V = new THREE.Vector3(), W = new THREE.Vector3(), ease = k => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k)), mix = (a, b, k) => a + (b - a) * k;
class Film {
  constructor(g, len, end) { this.g = g; this.len = len; this.end = end; this.t = 0; g.hud.film(true); g.keys.clear(); g.fireOn = g.aimOn = false; }
  step(dt) { this.t += dt; const cam = this.g.stage.cam; this.shot(this.t, dt, cam); cam.updateMatrixWorld(true); if (this.t >= this.len) this.stop(); }
  look(cam, from, to, fov = 62, roll = 0) { cam.position.copy(from); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(to); cam.up.set(0, 1, 0); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); } const s = this.g.stage.fx.shake ** 1.6, T = this.t * 31; cam.rotation.x += Math.sin(T * 1.3) * 0.03 * s; cam.rotation.y += Math.sin(T) * 0.03 * s; }
  stop() { const g = this.g; if (g.film !== this) return; g.film = null; this.close?.(); g.hud.film(false); g.fv = 0; g.last = performance.now(); this.end?.(); }
}
// Down from orbit, along the capsule; then from the ground, how it hits; and then one opens one's eyes.
export class Arrive extends Film {
  constructor(g, end) {
    super(g, 9.4, end); const s = g.stage; this.pod = solo(place('capsula'), s.land.mat); s.scene.add(this.pod); const p = g.pos; this.at = new THREE.Vector3(p.x + 9, 0, p.z + 14); this.at.y = g.isle.h(this.at.x, this.at.z); this.a = new THREE.Vector3(this.at.x - 190, 560, this.at.z + 330); this.hit = 0; g.hands.off = 1; g.snd.play('meteoro'); this.eye = this.spot(this.at);
  }
  // From where the fall is watched: on the ground, near, with nothing that grows in between.
  spot(o) { const I = this.g.isle, L = [...I.near(o.x, o.z, 34)]; let b = null, bd = -1; for (let i = 0; i < 24; i++) { const a = -0.92 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.26, x = o.x + Math.cos(a) * 20, z = o.z + Math.sin(a) * 20, y = I.h(x, z); if (y < 1) continue; let d = 9; for (const n of L) { const k = Math.max(0, Math.min(1, ((n.x - x) * (o.x - x) + (n.z - z) * (o.z - z)) / 400)); d = Math.min(d, Math.hypot(n.x - x - (o.x - x) * k, n.z - z - (o.z - z) * k)); } if (d > bd + 0.4) { bd = d; b = [x, z, a]; } } return b || [o.x + 17, o.z - 13, -0.65]; }
  path(t, v) { const k = Math.min(1, t / 5.4), e = 1 - (1 - k) ** 1.7; return v.set(mix(this.a.x, this.at.x, e), mix(this.a.y, this.at.y, e), mix(this.a.z, this.at.z, e)); }
  shot(t, dt, cam) {
    const g = this.g, fx = g.stage.fx, P = this.path(t, V.clone()), Q = this.path(t + 0.05, new THREE.Vector3()); this.pod.position.copy(P); this.pod.rotation.set(0.5 * (1 - ease((t - 3.6) / 1.4)), t * 0.7, 0.35 * (1 - ease((t - 3.6) / 1.4)));
    if (t < 5.4) { const d = Q.sub(P).normalize(), slow = t > 3.6; for (let i = 0; i < 5 * fx.k + 1; i++) fx.dot(P.x + (Math.random() - 0.5) * 2.4 + (slow ? 0 : d.x * 2), P.y + (slow ? -0.6 : d.y * 2 + 1), P.z + (Math.random() - 0.5) * 2.4 + (slow ? 0 : d.z * 2), slow ? (Math.random() - 0.5) * 3 : -d.x * 26, slow ? -22 : -d.y * 26, slow ? (Math.random() - 0.5) * 3 : -d.z * 26, 1, slow ? 0.70 + Math.random() * 0.2 : 0.45 + Math.random() * 0.3, slow ? 0.42 : 0.15, 2.8, slow ? 0.7 : 1.1, slow ? 0.32 : 0.7, 0, 0.6, slow ? 0.2 : 2.4); if (slow) for (let i = 0; i < 2 * fx.k + 1; i++) { const u = 0.42 + Math.random() * 0.22; fx.dot(P.x + (Math.random() - 0.5) * 2, P.y - 2.5 - Math.random() * 3, P.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5, -9 - Math.random() * 6, (Math.random() - 0.5) * 5, u, u * 0.96, u * 0.90, 0.30, 0.8, 1.5 + Math.random(), 0, 1.4, 3.6); } }
    if (t < 3.4) { const a = 0.7 + t * 0.16, r = mix(17, 11, ease(t / 3.4)); fx.shake = Math.max(fx.shake, 0.5); this.look(cam, W.set(P.x + Math.cos(a) * r, P.y + 7 - t * 1.2, P.z + Math.sin(a) * r), P, 66, Math.sin(t * 0.9) * 0.12); }
    else if (t < 7.4) { const o = this.at, k = ease((t - 3.4) / 4), E = this.eye, y = g.isle.h(E[0], E[1]); this.look(cam, W.set(E[0] - Math.cos(E[2]) * k * 3, Math.max(y, 1) + 2 + k * 0.7, E[1] - Math.sin(E[2]) * k * 3), V.set(P.x, P.y + 1.5, P.z), 58); if (t > 5.4 && !this.hit) { this.hit = 1; fx.boom(o.x, o.y + 0.5, o.z, 5, 'slam', cam.position); for (let i = 0; i < 70 * fx.k; i++) { const a = Math.random() * 6.283, r = 1 + Math.random() * 2, q = Math.random(), v = 3 + q * 14, u = 0.30 + Math.random() * 0.20; fx.dot(o.x + Math.cos(a) * r, o.y + 0.3, o.z + Math.sin(a) * r, Math.cos(a) * v, 0.4 + Math.random() ** 2 * 9 * (1.15 - q), Math.sin(a) * v, u * 1.12, u * 0.95, u * 0.72, 0.22 + Math.random() * 0.28, 0.6 + Math.random() * 0.9, 1.2 + Math.random() * 1.3, 0, 2.2, 1.8 + Math.random() * 3); } fx.burst(o.x, o.y + 0.5, o.z, 40, 0x4a5a50, { v: 11, r: 2, s: 0.3, life: 1.6, up: 6 }); fx.light(o.x, o.y + 2, o.z, 0xffb878, 80, 40, 0.5); fx.smoke(o.x, o.y + 0.8, o.z, 26, 0x857660, 2.6, 2.8, 0.5); fx.shake = 1; g.snd.play('boom', { r: 8 }); } if (t > 6.7) g.hud.dark((t - 6.7) / 0.6); }
    else { const k = (t - 7.4) / 2, up = ease((k - 0.25) / 0.75), p = g.pos; if (this.pod.visible) { this.pod.visible = false; g.snd.play('vuelve'); } g.hud.dark(1 - ease(k / 0.35) * (0.75 + 0.25 * Math.sin(k * 20)) - Math.max(0, k - 0.5)); cam.position.set(p.x, p.y + 0.35 + up * 1.27, p.z); cam.rotation.set((1 - up) * 0.75 + g.pitch * up, g.yaw + (1 - up) * 0.25, (1 - up) * 0.5); const f = g.set.fov; if (Math.abs(cam.fov - f) > 0.05) { cam.fov = f; cam.updateProjectionMatrix(); } }
  }
  close() { this.g.hud.dark(0); this.pod.geometry.dispose(); this.pod.removeFromParent(); this.g.hands.off = 0; }
}
// The beacon was a ship, and it still is.
export class Launch extends Film {
  constructor(g, end) { super(g, 7.6, end); this.y0 = g.stage.land.tw.position.y; g.snd.play('campana'); g.stage.land.cones.visible = false; }
  shot(t, dt, cam) {
    const g = this.g, L = g.stage.land, fx = g.stage.fx, on = t > 1.6, u = Math.max(0, t - 2.6), h = u * u * 5.2 + u ** 3 * 1.4; L.tw.position.y = this.y0 + h; const y = this.y0 + h;
    if (on) { if (!this.lit) { this.lit = 1; g.snd.play('boom', { r: 9 }); g.snd.play('meteoro'); } fx.shake = Math.max(fx.shake, 0.55 * Math.max(0, 1 - h / 160)); for (let j = 0; j < 3; j++) { const a = j * 2.094 + 1.047; for (let i = 0; i < 3 * fx.k + 1; i++) fx.dot(Math.sin(a) * 3 + (Math.random() - 0.5), y + 0.4, Math.cos(a) * 3 + (Math.random() - 0.5), (Math.random() - 0.5) * 3, -26, (Math.random() - 0.5) * 3, 1, 0.62 + Math.random() * 0.24, 0.34, 3, 1, 0.6, 0, 0.4, 0.4); } if (h < 40) for (let i = 0; i < 5 * fx.k; i++) { const a = Math.random() * 6.283, v = 12 + Math.random() * 12; fx.dot(Math.cos(a) * 4, this.y0 + 0.7, Math.sin(a) * 4, Math.cos(a) * v, 0.5 + Math.random() ** 2 * 6, Math.sin(a) * v, 0.52, 0.45, 0.36, 0.22 + Math.random() * 0.25, 0.8 + Math.random(), 1.2 + Math.random(), 0, 1.3, 2.2 + Math.random() * 2.6); } }
    const k = ease(t / 7), a = 0.9 + t * 0.05; this.look(cam, W.set(Math.cos(a) * mix(26, 34, k), this.y0 + 3 + k * 5, Math.sin(a) * mix(26, 34, k)), V.set(0, y + 7, 0), mix(56, 44, ease((t - 3) / 4))); if (t > 6.6) g.hud.dark((t - 6.6) / 0.8);
  }
  close() { const L = this.g.stage.land; L.tw.position.y = this.y0; L.cones.visible = true; setTimeout(() => this.g.film || this.g.hud.dark(0), 900); }
}
// What is being printed: the piece in light, with a line that climbs.
const INK = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, lo: { value: 0 }, hi: { value: 3 }, c: { value: new THREE.Color(0xd7f8ff) }, uT: GL.uT }, vertexShader: 'varying vec3 o; varying float e; void main(){ o = position; vec4 w = modelMatrix * vec4(position * 1.012, 1.0); e = 1.0 - abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 o; varying float e; uniform float k, lo, hi, uT; uniform vec3 c; void main(){ float h = (o.y - lo) / max(0.05, hi - lo), l = exp(-abs(h - k) * 16.0); float g = step(0.86, fract(o.y * 7.0)) * 0.5 + 0.18 + e * 0.6; float a = l * 3.0 + g * step(k, h) * 0.9 + g * max(0.0, 1.0 - k) * 0.5; gl_FragColor = vec4(c * a * smoothstep(1.35, 1.0, k), 1.0); }' });
export class Prints {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.l = []; this.f = []; }
  // geo: that of the piece; m4: where it stands.
  add(geo, m4, col = 0xd7f8ff) { if (this.l.length > 18) return; if (!geo.boundingBox) geo.computeBoundingBox(); const m = INK.clone(); m.uniforms.uT = GL.uT; m.uniforms.lo.value = geo.boundingBox.min.y; m.uniforms.hi.value = geo.boundingBox.max.y; m.uniforms.c.value = new THREE.Color(col); const q = new THREE.BufferGeometry(); q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); const o = new THREE.Mesh(q, m); o.matrixAutoUpdate = false; o.matrix.copy(m4); o.renderOrder = 6; o.frustumCulled = false; this.g.add(o); this.l.push({ o, t: 0 }); }
  // A tree that comes down: away from whoever cut it, with weight, and then dust.
  fell(geo, mat, n, dir, fx, snd) { if (this.f.length > 14) { const o = this.f.shift(); this.drop(o); } const o = solo(geo, mat); o.position.set(n.x, n.y, n.z); o.scale.setScalar(n.s); o.rotation.order = 'YXZ'; const s = new THREE.Group(); s.position.copy(o.position); o.position.set(0, 0, 0); s.rotation.y = dir; o.rotation.y = n.a - dir; s.add(o); this.g.add(s); this.f.push({ s, o, t: 0, v: 0.25, a: 0, n, fx, snd, dir }); }
  drop(q) { q.o.geometry.dispose(); q.s.removeFromParent(); }
  step(dt) {
    for (let i = this.l.length - 1; i >= 0; i--) { const q = this.l[i]; q.t += dt; q.o.material.uniforms.k.value = q.t / 0.5; if (q.t > 0.7) { this.l.splice(i, 1); q.o.removeFromParent(); q.o.material.dispose(); } }
    for (let i = this.f.length - 1; i >= 0; i--) { const q = this.f[i]; q.t += dt; if (q.a < 1.45) { q.v += Math.sin(q.a + 0.12) * 5.2 * dt; q.a = Math.min(1.45, q.a + q.v * dt); if (q.a >= 1.45) { if (q.v > 0.7 && !q.hit) { const { n, fx } = q, dx = Math.sin(q.dir), dz = Math.cos(q.dir); q.hit = 1; q.a = 1.43; q.v = -0.35; for (let j = 1; j < 5; j++) fx.burst(n.x + dx * j * 1.1 * n.s, n.y + 0.4, n.z + dz * j * 1.1 * n.s, 6, j > 2 ? 0xa77669 : 0x8a7a88, { v: 3, r: 1, s: 0.15, life: 1.2 }); fx.shake = Math.min(0.5, fx.shake + 0.08); q.snd?.play('cae', { x: n.x, y: n.y, z: n.z }); } } q.s.rotation.x = q.a; } if (q.t > 2.5) { q.o.scale.setScalar(q.n.s * Math.max(0.01, 1 - (q.t - 2.5) * 2.4)); q.s.position.y -= dt * 0.8; } if (q.t > 2.9) { this.f.splice(i, 1); this.drop(q); } }
  }
  dispose() { for (const q of this.l) q.o.material.dispose(); for (const q of this.f) this.drop(q); this.g.removeFromParent(); }
}
