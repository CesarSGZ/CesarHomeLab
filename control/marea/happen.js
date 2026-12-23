// ÚLTIMA SEÑAL: draws what happens by day (S.hap): the stone that falls, the capsule that brakes, the cargo that walks, what is left to pick up, and the
// column of light that tells from afar where it is. It keeps nothing: everything comes out of S.hap and the clock.
import * as THREE from '../vendor/three.module.min.js';
import { HAPS, hapPos, clamp } from '../marea-model.js';
import { Flock, solo, GL } from './kit.js';
import { place } from './props.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const PICK = { meteoro: 'frag', iones: 'fulgurita', flores: 'flor' };
export class Happen {
  constructor(scene, isle, mat, fx) {
    this.isle = isle; this.fx = fx; this.mat = mat; this.g = new THREE.Group(); scene.add(this.g); this.one = {}; this.many = {};
    const geo = new THREE.CylinderGeometry(1.1, 1.1, 130, 18, 1, true); geo.translate(0, 65, 0); this.ray = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, uT: GL.uT }, vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = position.y / 130.0; vec4 w = modelMatrix * vec4(position, 1.0); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float h; varying vec3 n, v; uniform vec3 c; uniform float k, uT; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 1.4); gl_FragColor = vec4(c * e * k * pow(1.0 - h, 1.6) * (0.75 + 0.25 * sin(h * 60.0 - uT * 5.0)), 1.0); }' })); this.ray.renderOrder = 5; this.ray.frustumCulled = false; this.ray.visible = false; this.g.add(this.ray);
  }
  get(t) { let m = this.one[t]; if (!m) { m = this.one[t] = solo(place(t), this.mat); m.visible = false; this.g.add(m); } return m; }
  flock(t) { let f = this.many[t]; if (!f) { f = this.many[t] = new Flock(place(t), 16, this.mat); this.g.add(f.mesh); } return f; }
  // dt, the saved state and where one looks from.
  step(dt, S, cam) {
    for (const t in this.one) this.one[t].visible = false; const h = S.hap, fx = this.fx, T = GL.uT.value, d = h && HAPS[h.k], t = h ? S.played - h.at : 0, sky = !h || h.k === 'eclipse' || h.k === 'iones' || h.k === 'titan'; let k = 0;
    if (h && !sky) { const [x, z] = hapPos(h, S.played), y = this.isle.h(x, z), far = Math.hypot(x - cam.x, z - cam.z); this.ray.position.set(x, y - 1, z); this.ray.material.uniforms.c.value.set(d.color); k = clamp((far - 7) / 26, 0, 1) * clamp(t, 0, 1) * 0.55; this[h.k]?.(h, t, x, y, z, dt, far, fx); }
    const u = this.ray.material.uniforms.k; u.value += (k - u.value) * Math.min(1, dt * 4); this.ray.visible = u.value > 0.01;
    for (const q of Object.values(PICK)) { const f = this.many[q]; if (!f && !(h && PICK[h.k] === q)) continue; const F = this.flock(q); if (h && PICK[h.k] === q) h.list.forEach((o, i) => { if (o[2]) return; const y = this.isle.h(o[0], o[1]), s = 1 + Math.sin(T * 2.2 + i) * 0.05; Q.setFromAxisAngle(UP, i * 1.7 + (q === 'flor' ? 0 : T * 0.15)); F.put(M4.compose(P.set(o[0], y - 0.03, o[1]), Q, S3.setScalar(s * (q === 'frag' ? 1.25 : 1.15))), i, 0, 0, 0); if (Math.random() < dt * 3 * fx.k && Math.hypot(o[0] - cam.x, o[1] - cam.z) < 45) { const c = q === 'frag' ? [1, 0.6, 0.2] : q === 'flor' ? [1, 0.6, 0.9] : [0.6, 0.75, 1]; fx.dot(o[0] + (Math.random() - 0.5) * 0.5, y + 0.5, o[1] + (Math.random() - 0.5) * 0.5, 0, 0.7, 0, ...c, 2.6, 0.05, 1.6, -0.1, 0.2, 0); } }); F.done(); }
  }
  meteoro(h, t, x, y, z, dt, far, fx) {
    const F = HAPS.meteoro.fall; if (t < F) { const k = t / F, u = 1 - k, m = this.get('roca'), X = x + u * 150, Y = y + u * 230, Z = z - u * 90; m.visible = true; m.position.set(X, Y, Z); m.rotation.set(t * 3, t * 2, 0); m.scale.setScalar(1.3); for (let i = 0; i < 4 * fx.k + 1; i++) fx.dot(X + (Math.random() - 0.5) * 2, Y + (Math.random() - 0.5) * 2, Z + (Math.random() - 0.5) * 2, 7 + Math.random() * 4, 11, -5, 1, 0.45 + Math.random() * 0.3, 0.12, 3, 1.5, 1.3, 0, 0.5, 3.2); return; }
    const m = this.get('crater'); m.visible = true; m.position.set(x, y - 0.1, z); m.rotation.y = h.at; if (far < 90 && Math.random() < dt * 9 * fx.k) fx.smoke(x + (Math.random() - 0.5) * 4, y + 0.6, z + (Math.random() - 0.5) * 4, 1, 0x4a4048, 1.1, 2.6, 0.4);
  }
  capsula(h, t, x, y, z, dt, far, fx) {
    const F = HAPS.capsula.fall, m = this.get('capsula'); m.visible = true; m.rotation.y = h.at; const u = clamp(1 - t / F, 0, 1), Y = y + u * u * 170 + u * 6; m.position.set(x + Math.sin(t * 1.3) * u * 2, Y, z); m.rotation.z = Math.sin(t * 1.7) * 0.09 * u;
    if (u > 0) { for (let i = 0; i < 3 * fx.k + 1; i++) fx.dot(m.position.x + (Math.random() - 0.5) * 0.7, Y - 0.1, z + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 2, -14, (Math.random() - 0.5) * 2, 0.5, 0.85, 1, 3, 0.55, 0.45, 0, 1, 0.1); if (u < 0.25 && Math.random() < dt * 30 * fx.k) { const a = Math.random() * 6.283; fx.dot(x + Math.cos(a), y + 0.3, z + Math.sin(a), Math.cos(a) * 7, 0.8, Math.sin(a) * 7, 0.7, 0.62, 0.55, 0.5, 0.5, 1.2, 0, 1.5, 1.6); } return; }
    if (h.hack && (this.beep = (this.beep || 0) - dt) <= 0) { this.beep = 1.1; fx.wave(x, y + 1.6, z, 13, 0xd7f8ff, 0.9, 1.6); }
  }
  caravana(h, t, x, y, z, dt, far, fx) { const m = this.get('carga'); m.visible = true; m.position.set(x, y, z); m.rotation.y = Math.atan2(h.x2 - h.x, h.z2 - h.z); if (far < 80 && Math.random() < dt * 8 * fx.k) fx.dot(x + (Math.random() - 0.5) * 2, y + 0.8, z + (Math.random() - 0.5) * 2, 0, -0.6, 0, 0.6, 1, 0.25, 2, 0.08, 1.2, 0.5, 0.2, 0.02); }
  dispose() { for (const t in this.one) this.one[t].geometry.dispose(); for (const t in this.many) this.many[t].dispose(); this.ray.geometry.dispose(); this.ray.material.dispose(); this.g.removeFromParent(); }
}
