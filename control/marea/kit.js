// ÚLTIMA SEÑAL: how things are made. A Kit glues simple solids into one coloured geometry; each part can hang from a limb, and the material moves the limbs
// on the graphics card, so a hundred creatures of a kind are one single draw.
import * as THREE from '../vendor/three.module.min.js';

export const LIMB = { still: 0, legL: 1, legR: 2, armL: 3, armR: 4, head: 5, tail: 6, wingL: 7, wingR: 8, yaw: 9, spin: 10, gun: 11, turn: 12, jaw: 13, float: 14, sway: 15 };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color(), V = new THREE.Vector3(), W = new THREE.Vector3(), U = new THREE.Vector3();
const cache = new Map(), shape = (k, f) => { let g = cache.get(k); if (!g) { g = f(); g = g.index ? g.toNonIndexed() : g; cache.set(k, g); } return g; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.k = []; this.limb = null; this.at0 = [0, 0, 0]; }
  // Everything added inside hangs from this limb, that turns about (x, y, z).
  on(kind, x, y, z, f, amp = 1) { const was = this.limb; this.limb = [x, y, z, kind, amp]; f(); this.limb = was; return this; }
  put(g, at, col, o = {}) {
    E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); Q.setFromEuler(E); P.set(at[0], at[1], at[2]); S.set(1, 1, 1); if (o.s) S.set(o.s[0], o.s[1], o.s[2]); M4.compose(P, Q, S); const a = g.attributes.position, nn = g.attributes.normal, L = this.limb || [0, 0, 0, 0, 0], v = o.v ?? 0.07, col2 = o.to !== undefined ? new THREE.Color(o.to) : null, base = new THREE.Color(col); let lo = 1e9, hi = -1e9; if (col2) for (let i = 0; i < a.count; i++) { lo = Math.min(lo, a.getY(i)); hi = Math.max(hi, a.getY(i)); }
    const N3 = new THREE.Matrix3().getNormalMatrix(M4), f = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; for (let i = 0; i < a.count; i += 3) {
      const t = 1 + (rnd() - 0.5) * 2 * v; for (let j = 0; j < 3; j++) f[j].fromBufferAttribute(a, i + j).applyMatrix4(M4); if (!o.smooth) { V.subVectors(f[1], f[0]); W.subVectors(f[2], f[0]); U.crossVectors(V, W).normalize(); }
      for (let j = 0; j < 3; j++) { if (o.smooth) U.fromBufferAttribute(nn, i + j).applyMatrix3(N3).normalize(); this.p.push(f[j].x, f[j].y, f[j].z); this.n.push(U.x, U.y, U.z); C.copy(base); if (col2) C.lerp(col2, (a.getY(i + j) - lo) / (hi - lo || 1)); this.c.push(C.r * t, C.g * t, C.b * t, o.glow || 0); this.l.push(L[0], L[1], L[2], L[3]); this.k.push(L[4]); }
    } return this;
  }
  box(w, h, d, at, col, o) { return this.put(shape('b', () => new THREE.BoxGeometry(1, 1, 1)), at, col, { ...o, s: [w, h, d] }); }
  // A box narrower at the top.
  wedge(w, h, d, k, at, col, o) { return this.put(shape(`w${k}`, () => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) a.setXYZ(i, a.getX(i) * k, a.getY(i), a.getZ(i) * k); g.computeVertexNormals(); return g; }), at, col, { ...o, s: [w, h, d] }); }
  cyl(r1, r0, h, at, col, o = {}) { const n = o.n || 8, k = r0 ? r1 / r0 : 1; return this.put(shape(`c${n},${Math.round(k * 50)}`, () => new THREE.CylinderGeometry(Math.round(k * 50) / 50, 1, 1, n)), at, col, { ...o, s: [r0 || r1, h, r0 || r1] }); }
  cone(r, h, at, col, o = {}) { const n = o.n || 6; return this.put(shape(`k${n}`, () => new THREE.ConeGeometry(1, 1, n)), at, col, { ...o, s: [r, h, r] }); }
  ball(r, at, col, o = {}) { const n = o.d ?? 1, s = Array.isArray(r) ? r : [r, r, r]; return this.put(shape(`s${n}`, () => new THREE.IcosahedronGeometry(1, n)), at, col, { ...o, s }); }
  // Half a ball: shells, domes, helmets.
  dome(r, at, col, o = {}) { const s = Array.isArray(r) ? r : [r, r, r], n = o.n || 10; return this.put(shape(`d${n}`, () => new THREE.SphereGeometry(1, n, 4, 0, 6.2832, 0, 1.5708)), at, col, { ...o, s }); }
  ring(r, t, at, col, o = {}) { const n = o.n || 12, k = Math.round((t / r) * 100); return this.put(shape(`t${n},${k}`, () => new THREE.TorusGeometry(1, k / 100, 5, n)), at, col, { ...o, s: [r, r, r] }); }
  // A stick from a to b.
  rod(a, b, r, col, o = {}) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), n = o.n || 6; return this.put(shape(`c${n},${Math.round((o.k || 1) * 50)}`, () => new THREE.CylinderGeometry(o.k || 1, 1, 1, n)), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], col, { ...o, s: [r, l, r], rx: Math.atan2(Math.hypot(dx, dz), dy), ry: Math.atan2(dx, dz) }); }
  both(f) { f(1); f(-1); return this; }
  geo() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('tone', F(this.c, 4)); g.setAttribute('limb', F(this.l, 4)); g.setAttribute('swing', F(this.k, 1)); g.computeBoundingSphere(); return g; }
}

// ---- The material that moves them ----
export const GL = { uT: { value: 0 }, uWind: { value: 1 }, uRim: { value: 0 } };
export const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
 float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); } float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
 float fb(vec2 p){ return vn(p) * 0.5 + vn(p * 2.03 + 7.0) * 0.27 + vn(p * 4.1 + 3.0) * 0.15 + vn(p * 8.3) * 0.08; }`;
const MOVE = `attribute vec4 limb; attribute float swing; attribute vec4 iA; attribute vec4 iB; uniform float uT;
 mat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); } mat3 rY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); } mat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
 void bend(inout vec3 p, inout vec3 n){ int k = int(limb.w + 0.5); if (k == 0) return; vec3 q = p - limb.xyz; float ph = iA.x, w = iA.y, at = iA.z; mat3 m = mat3(1.0); vec3 t = vec3(0.0);
  if (k == 1) m = rX(sin(ph) * w * swing); else if (k == 2) m = rX(-sin(ph) * w * swing); else if (k == 3) m = rX(-sin(ph) * w * 0.8 * swing - at * 1.1 * swing); else if (k == 4) m = rX(sin(ph) * w * 0.8 * swing - at * 2.2 * swing);
  else if (k == 5) m = rX(sin(uT * 1.7 + iA.x * 0.1) * 0.05 + at * 0.35 * swing); else if (k == 6) { float d = length(q); m = rY(sin(uT * 3.0 + iA.x + d * 1.6) * 0.28 * swing * min(1.0, d)) * rX(sin(uT * 2.1 + d * 1.2 + iA.x) * 0.16 * swing * min(1.0, d)); }
  else if (k == 7) m = rZ(sin(uT * 9.0 + iA.x) * 0.7 * swing); else if (k == 8) m = rZ(-sin(uT * 9.0 + iA.x) * 0.7 * swing); else if (k == 9) m = rY(iA.w); else if (k == 10) m = rZ(uT * swing); else if (k == 12) m = rY(uT * swing); else if (k == 11) { m = rY(iA.w); q.z -= at * swing; } else if (k == 13) m = rX(at * 0.7 * swing); else if (k == 14) t.y = sin(uT * 2.0 + iA.x) * 0.12 * swing; else if (k == 15) { float b = max(0.0, p.y); t.x = (sin(uT * 1.3 + iA.x + b * 0.4) * 0.012 * swing + sin(at * 40.0) * at * 0.05) * b; t.z = cos(uT * 1.1 + iA.x * 1.7) * 0.008 * swing * b; }
  p = m * q + limb.xyz + t; n = m * n; }`;
const hook = (m, o = {}) => {
  m.onBeforeCompile = s => {
    s.uniforms.uT = GL.uT; s.uniforms.uRim = GL.uRim; s.uniforms.uGhost = { value: null }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${MOVE}\nattribute vec4 tone; varying vec4 vTone; varying vec4 vB; varying vec3 vO;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 bentP = position; bend(bentP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = bentP; vTone = tone; vB = iB; vO = position;');
    if (o.depth) { s.vertexShader = s.vertexShader.replace('vec3 transformed = bentP;', 'vec3 dn = normal; vec3 transformed = position; bend(transformed, dn);'); return; }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vTone; varying vec4 vB; varying vec3 vO; uniform float uRim; ${NOISE}`)
      .replace('#include <color_fragment>', 'float gr = vn3(vO * 7.0) * 0.6 + vn3(vO * 23.0) * 0.4; diffuseColor.rgb *= vTone.rgb * (0.82 + gr * 0.36); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.4 + vB.rgb * 0.6, step(0.001, vB.r + vB.g + vB.b) * 0.75);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vTone.rgb * vTone.a + vec3(1.0, 0.82, 0.7) * max(0.0, vB.a) * 1.3; float rim = pow(1.0 - max(0.0, dot(normal, normalize(vViewPosition))), 3.0); totalEmissiveRadiance += diffuseColor.rgb * rim * 0.22;${o.rim ? ' totalEmissiveRadiance += (vec3(0.62, 0.36, 0.82) * (0.45 + vB.r) + vB.rgb) * pow(1.0 - max(0.0, dot(normal, normalize(vViewPosition))), 1.7) * uRim; totalEmissiveRadiance += (diffuseColor.rgb * 0.55 + vec3(0.02, 0.01, 0.03)) * uRim;' : ''}`);
  }; m.customProgramCacheKey = () => `kit${o.depth ? 'd' : ''}${o.rim ? 'r' : ''}`; return m;
};
export const kitMat = (o = {}, h = {}) => hook(new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.05, ...o }), h);
const depthMat = hook(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { depth: true });
// Many of the same: set(i, …) for each and done(n).
export class Flock {
  constructor(geo, max, mat, o = {}) {
    this.g = geo.clone(); this.max = max; this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('iA', this.a); this.g.setAttribute('iB', this.b); const m = this.mesh = new THREE.InstancedMesh(this.g, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = true; m.customDepthMaterial = depthMat; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.n = 0;
  }
  put(m4, a, b, c, d, r = 0, g = 0, bl = 0, f = 0) { if (this.n >= this.max) return; const i = this.n++; this.mesh.setMatrixAt(i, m4); this.a.setXYZW(i, a, b, c, d); this.b.setXYZW(i, r, g, bl, f); }
  done() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { for (const [at, k] of [[m.instanceMatrix, 16], [this.a, 4], [this.b, 4]]) { at.clearUpdateRanges(); at.addUpdateRange(0, this.n * k); at.needsUpdate = true; } } this.n = 0; }
  dispose() { this.g.dispose(); this.mesh.dispose(); }
}
// A single thing with the same material (weapons in the hand, the lighthouse…).
export function solo(geo, mat) { const g = geo.clone(), n = g.attributes.position.count; g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); const m = new THREE.InstancedMesh(g, mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.customDepthMaterial = depthMat; m.castShadow = m.receiveShadow = true; m.state = (a, b, c, d, f = 0) => { g.attributes.iA.setXYZW(0, a, b, c, d); g.attributes.iA.needsUpdate = true; if (g.attributes.iB.getW(0) !== f) { g.attributes.iB.setW(0, f); g.attributes.iB.needsUpdate = true; } }; m.verts = n; return m; }
