// GUERRA ORBITAL: what the worlds look like. Each body is the same blown-up cube the rules use (deriva-orbital.js, terrain), with its relief, its
// sea, its air and its veins; the ones that end turn into a cloud of burning rock. Positions here are only for the eyes: sines are allowed.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';

const c1 = new THREE.Color(), c2 = new THREE.Color(), mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const airMat = color => new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n; varying vec3 v; uniform vec3 c; void main(){ float k = pow(clamp(dot(n, v), 0.0, 1.0), 2.6); gl_FragColor = vec4(c, k * 0.9); }' });
const AIR = { templado: 0x7fc4ff, desierto: 0xffc890, hielo: 0xc8ecff, volcan: 0xff6a30, luna: 0x000000, cristal: 0xb08aff, gigante: 0xffd8a0 };
export const heightOf = (T, h, kind) => { const K = O.KINDS[kind]; if (K.gas) return 0; if (h < T.sea) return -0.4 - (T.sea - h) * 9; if (h > T.peak) return 0.2 + Math.min(3.4, (h - T.peak) * 26); return (h - Math.max(T.sea, 0.2)) * 0.6; };

export class World {
  constructor(body) {
    this.body = body; const K = O.KINDS[body.kind], R = body.R, T = this.T = O.terrain(body), g = this.group = new THREE.Group(), M = Math.min(108, Math.round(R * 2.4)); this.spin = new THREE.Group(); g.add(this.spin); this.surface = new THREE.Group(); this.spin.add(this.surface);
    const pos = [], col = [], cell = [], idx = [], v = { x: 0, y: 0, z: 0 };
    for (let f = 0; f < 6; f++) {
      const start = pos.length / 3, s = f % 2 ? -1 : 1;
      for (let i = 0; i <= M; i++) for (let j = 0; j <= M; j++) {
        const u = i / M * 2 - 1, w = j / M * 2 - 1, p = f < 2 ? [s, u, w] : f < 4 ? [u, s, w] : [u, w, s], l = Math.hypot(...p); v.x = p[0] / l; v.y = p[1] / l; v.z = p[2] / l; let r = R;
        if (K.gas) { const b = Math.sin(v.y * 16 + Math.sin(v.x * 5 + v.z * 3) * 0.6) * 0.5 + 0.5, q = Math.sin(v.y * 41 + v.x * 3) * 0.15; c1.set(K.low).lerp(c2.set(K.high), clamp(b + q, 0, 1)).multiplyScalar(0.9 + 0.2 * b); }
        else {
          const h = O.heightAt(v.x, v.y, v.z, body.seed), n = O.heightAt(v.x * 3 + 5, v.y * 3 + 5, v.z * 3 + 5, body.seed + 3); r = R + heightOf(T, h, body.kind);
          if (h < T.sea) c1.set(K.dry ? 0xff6a20 : K.wet).multiplyScalar(K.dry ? 0.8 + n : 0.55); else if (h > T.peak) c1.set(K.rock).multiplyScalar(0.75 + 0.6 * n + (h - T.peak) * 2.5); else { const k = clamp((h - Math.max(T.sea, 0.25)) / Math.max(0.05, T.peak - Math.max(T.sea, 0.25)), 0, 1); c1.set(K.low).lerp(c2.set(K.high), clamp(k * 1.1 + (n - 0.5) * 0.9, 0, 1)).multiplyScalar(0.85 + 0.35 * n); if (T.sea > 0 && h - T.sea < 0.012 && !K.dry) c1.set(body.kind === 'hielo' ? 0xcfe0ea : 0xd8c48a); }
          if (K.moon) { const cr = O.heightAt(v.x * 6 + 1, v.y * 6 + 1, v.z * 6 + 1, body.seed + 9); if (cr > 0.62) c1.multiplyScalar(0.68); }
        }
        pos.push(v.x * r, v.y * r, v.z * r); col.push(c1.r, c1.g, c1.b); cell.push(K.gas ? 0 : T.cell(v));
      }
      for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { const a = start + i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1, flip = (f < 2 ? s : f < 4 ? -s : s) > 0; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    }
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('seen', new THREE.Float32BufferAttribute(new Float32Array(cell.length).fill(1), 1)); geo.setIndex(idx); geo.computeVertexNormals(); this.cells = cell;
    // Which side is out is worked out from the triangles themselves.
    { const P = geo.attributes.position, N = geo.attributes.normal; let dot = 0; for (let i = 0; i < P.count; i += 97) dot += P.getX(i) * N.getX(i) + P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i); if (dot < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } geo.setIndex(idx); geo.computeVertexNormals(); } }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: K.dry ? 0x180600 : 0 }); mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float seen;\nvarying float vSeen;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeen = seen;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSeen;').replace('#include <opaque_fragment>', 'outgoingLight *= 0.2 + 0.8 * vSeen;\n#include <opaque_fragment>'); };
    this.ground = new THREE.Mesh(geo, mat); this.surface.add(this.ground);
    if (T.sea > 0) { const wet = this.wet = new THREE.Mesh(new THREE.IcosahedronGeometry(R - 0.22, 24), K.dry ? new THREE.MeshBasicMaterial({ color: 0xff5a14 }) : new THREE.MeshPhongMaterial({ color: K.wet, transparent: true, opacity: 0.72, shininess: 90, specular: 0x9fd8ff })); this.surface.add(wet); }
    if (AIR[body.kind]) { const a = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 48, 32), airMat(AIR[body.kind])); this.surface.add(a); }
    if (body.kind === 'gigante') { const ring = new THREE.Mesh(new THREE.RingGeometry(R * 1.35, R * 2, 96, 3), new THREE.MeshBasicMaterial({ color: 0xc8a880, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = 1.25; this.surface.add(ring); }
    if (T.spots.length) { const sp = this.spots = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), T.spots.length * 3), m = new THREE.Object3D(); let n = 0; T.spots.forEach((p, i) => { for (let k = 0; k < 3; k++) { const q = O.offset(p, Math.cos(k * 2.1 + i) * 0.55, Math.sin(k * 2.1 + i) * 0.55, R); m.position.set(q.x * R, q.y * R, q.z * R); m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(q.x, q.y, q.z)); m.scale.set(0.8, 1.7 - k * 0.4, 0.8); m.updateMatrix(); sp.setColorAt(n, c1.set(k ? 0x8fe8ff : 0xe8fbff)); sp.setMatrixAt(n++, m.matrix); } }); this.surface.add(sp); }
    this.seen = geo.attributes.seen; this.seenNow = new Float32Array(T.n).fill(0); this.known = new Uint8Array(T.n);
  }
  // What a team sees of the ground: bright what it sees now, dim what it once saw, dark the rest. (Twice a second.)
  fog(S, team, all) {
    const T = this.T, b = this.body, eyes = []; if (O.KINDS[b.kind].gas || b.dead) return; if (all) { if (!this.lit) { this.seen.array.fill(1); this.seen.needsUpdate = true; this.lit = true; } this.known.fill(1); this.seenNow.fill(1); return; } this.lit = false;
    for (const e of S.ents) if (e.b === b.i && e.hp > 0 && !e.tr && !(e.pg < 1) && O.sideOf(S, e.s).team === team) eyes.push([e, ((O.DEFS[e.k].vis || 6) / b.R) ** 2]);
    for (let c = 0; c < T.n; c++) { let s = 0; const x = T.x[c], y = T.y[c], z = T.z[c]; for (const [e, r] of eyes) { const dx = e.x - x, dy = e.y - y, dz = e.z - z; if (dx * dx + dy * dy + dz * dz < r) { s = 1; break; } } this.seenNow[c] = s; if (s) this.known[c] = 1; }
    const a = this.seen.array; for (let i = 0; i < a.length; i++) { const c = this.cells[i], w = this.seenNow[c] ? 1 : this.known[c] ? 0.42 : 0.1; a[i] += (w - a[i]) * 0.6; } this.seen.needsUpdate = true;
  }
  // The end of a world.
  shatter(color = 0xff7a2a) {
    if (this.dead) return; this.dead = true; this.surface.visible = false; const R = this.body.R, n = 260, g = new THREE.IcosahedronGeometry(1, 0), rocks = this.rocks = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0x401000 }), n), m = new THREE.Object3D(); this.bits = [];
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection(), r = R * Math.cbrt(Math.random()); this.bits.push({ p: v.clone().multiplyScalar(r), v: v.multiplyScalar(R * (0.05 + Math.random() * 0.22)), s: R * (0.02 + Math.random() ** 3 * 0.24), a: Math.random() * 6, w: (Math.random() - 0.5) * 0.8 }); rocks.setColorAt(i, c1.set(Math.random() < 0.3 ? color : 0x4a4048)); } void m; this.spin.add(rocks); this.boom = 0;
    this.core = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.spin.add(this.core); this.wave = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 96), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); this.wave.rotation.x = 1.2; this.spin.add(this.wave);
  }
  tick(dt) {
    if (!this.dead) return; const m = this._m ||= new THREE.Object3D(); this.boom += dt; const slow = Math.exp(-this.boom * 0.35); this.bits.forEach((b, i) => { b.p.addScaledVector(b.v, dt * (slow + 0.03)); b.a += b.w * dt; m.position.copy(b.p); m.rotation.set(b.a, b.a * 1.3, 0); m.scale.setScalar(b.s); m.updateMatrix(); this.rocks.setMatrixAt(i, m.matrix); }); this.rocks.instanceMatrix.needsUpdate = true;
    const k = Math.min(1, this.boom / 2.6); this.core.scale.setScalar(1 + k * 1.6); this.core.material.opacity = (1 - k) ** 1.5; this.wave.scale.setScalar(this.body.R * (1 + this.boom * 3)); this.wave.material.opacity = Math.max(0, 0.9 - this.boom * 0.25);
  }
}
export const UP = new THREE.Vector3(0, 1, 0);
// Where each body is in the sky at time t (s): slow circles, children round their parents; a moon that has been thrown leaves its own.
export function skyAt(S, i, t, out = new THREE.Vector3()) {
  const b = S.bodies[i], a = i * 2.17 + t * 0.35 / Math.sqrt(Math.max(60, b.dist)), p = b.orbit !== null && b.orbit !== undefined ? skyAt(S, b.orbit, t) : new THREE.Vector3(); out.set(p.x + Math.cos(a) * b.dist, p.y + Math.sin(a * 0.5 + i) * b.dist * 0.12, p.z + Math.sin(a) * b.dist);
  if (b.smash && !b.dead) { const k = 1 - b.smash.left / O.SMASH_SECS, q = skyAt(S, b.smash.t, t), L = out.distanceTo(q), end = 1 - (S.bodies[b.smash.t].R + b.R * 0.7) / L; out.lerp(q, Math.max(0, end) * k * k); } return out;
}
export function stars() {
  const n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.randomDirection().multiplyScalar(2600); p.set([v.x, v.y, v.z], i * 3); c1.setHSL(0.55 + Math.random() * 0.2, 0.5, 0.5 + Math.random() * 0.5).multiplyScalar(0.3 + Math.random() ** 3); c.set([c1.r, c1.g, c1.b], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthWrite: false })); m.frustumCulled = false; return m;
}
void mix;
