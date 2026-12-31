// MUELLE 9: the workshop. Everything one can hold is put together here from a few turned, cut and rounded pieces, in one single mesh per thing.
// Each point carries its paint: colour, how much of it takes the colour of the thing (tint), roughness, metal and glow.
import * as T from '../vendor/three.module.min.js';
const V = T.Vector3, TAU = Math.PI * 2;
//        r    g    b   tint rough metal glow
export const PAINT = {
  T: [1, 1, 1, 1, 0.42, 0.04, 0], D: [0.42, 0.42, 0.42, 1, 0.6, 0.05, 0], L: [1.5, 1.5, 1.5, 0.75, 0.35, 0.02, 0], C: [1, 1, 1, 1, 0.24, 0.85, 0], E: [1.1, 1.1, 1.1, 1, 0.3, 0, 1.15], X: [0.85, 0.85, 0.85, 1, 0.06, 0.1, 0.22],
  S: [0.62, 0.64, 0.66, 0, 0.3, 1, 0], I: [0.16, 0.17, 0.19, 0, 0.45, 0.8, 0], G: [0.86, 0.6, 0.25, 0, 0.26, 1, 0], K: [0.035, 0.036, 0.04, 0, 0.75, 0, 0], W: [0.66, 0.63, 0.56, 0, 0.5, 0, 0], P: [0.66, 0.6, 0.48, 0, 0.92, 0, 0], B: [0.3, 0.17, 0.09, 0, 0.55, 0, 0], O: [0.55, 0.36, 0.2, 0, 0.6, 0, 0], H: [0.72, 0.88, 0.94, 0.12, 0.05, 0, 0.06], V: [0.03, 0.045, 0.05, 0, 0.05, 0, 0], F: [0.2, 0.38, 0.15, 0, 0.7, 0, 0], Y: [1, 0.86, 0.5, 0, 0.4, 0, 1.8], N: [0.02, 0.02, 0.025, 0, 0.12, 0.2, 0],
};
export class Kit {
  constructor(fine = 1) { this.fine = fine; this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.w = new T.Matrix4(); this.g = null; }
  seg(n) { return Math.max(5, Math.round(n * this.fine)); }
  // Glass (H) goes to a mesh of its own: it is drawn after the rest and one sees through it.
  put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if ((mat === 'H' || mat === 'V') && !this.pane) { this.g ||= Object.assign(new Kit(this.fine), { pane: true }); this.g.w = this.w; this.g.put(geo, mat, x, y, z, rx, ry, rz, sx, sy, sz); return this; }
    const M = new T.Matrix4().compose(new V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new V(sx, sy, sz)).premultiply(this.w), N = new T.Matrix3().getNormalMatrix(M), a = PAINT[mat] || PAINT.T, at = this.p.length / 3, P = geo.attributes.position, Q = geo.attributes.normal, v = new V();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(a[0], a[1], a[2]); this.m.push(a[3], a[4], a[5], a[6]); }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.i.push(at + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(at + i); geo.dispose(); return this;
  }
  // A box with its edges worn: r is how round.
  box(mat, w, h, d, x, y, z, r = 0.02, rx, ry, rz) { r = Math.min(r, w / 2, h / 2, d / 2); const k = r > 0.03 && this.fine > 0.7 ? 5 : 3, g = new T.BoxGeometry(1, 1, 1, k, k, k), P = g.attributes.position, N = g.attributes.normal, q = new V(), c = new V(), H = [w / 2, h / 2, d / 2], step = v => { const a = Math.abs(v) * 2, m = k === 3 ? [0.3333, 1] : [0.2, 0.6, 1]; return k === 3 ? (a < 0.5 ? 0 : 1) : a < 0.4 ? 0 : a < 0.8 ? 0.55 : 1; }; for (let i = 0; i < P.count; i++) { const a = ['x', 'y', 'z'].map((e, j) => { const v = P.getComponent(i, j), s = Math.sign(v), t = step(v); return { s, t, in: s * (H[j] - r) }; }); c.set(...a.map((o, j) => (o.t ? o.in : 0))); q.set(...a.map(o => o.s * o.t)); const face = new V(N.getX(i), N.getY(i), N.getZ(i)); if (q.lengthSq() < 1e-6) q.copy(face); q.normalize(); for (let j = 0; j < 3; j++) { P.setComponent(i, j, c.getComponent(j) + q.getComponent(j) * r); } N.setXYZ(i, q.x, q.y, q.z); } return this.put(g, mat, x, y, z, rx, ry, rz); }
  cyl(mat, a, b, h, x, y, z, rx, ry, rz, n = 22, open = false) { return this.put(new T.CylinderGeometry(a, b, h, this.seg(n), 1, open), mat, x, y, z, rx, ry, rz); }
  ball(mat, r, x, y, z, sx = 1, sy = sx, sz = sx, n = 20, rx, ry, rz) { return this.put(new T.SphereGeometry(r, this.seg(n), this.seg(n * 0.65)), mat, x, y, z, rx, ry, rz, sx, sy, sz); }
  dome(mat, r, x, y, z, k = 0.5, sx = 1, sy = sx, sz = sx) { return this.put(new T.SphereGeometry(r, this.seg(22), this.seg(10), 0, TAU, 0, Math.PI * k), mat, x, y, z, 0, 0, 0, sx, sy, sz); }
  ring(mat, R, r, x, y, z, rx, ry, rz, arc = TAU, n = 28) { return this.put(new T.TorusGeometry(R, r, this.seg(9), this.seg(n), arc), mat, x, y, z, rx, ry, rz); }
  // Turned on the lathe: [radius, height] from the foot up. Points marked with a third value stay sharp.
  turn(mat, pts, x = 0, y = 0, z = 0, rx, ry, rz, n = 28, sx = 1, sy = 1, sz = 1) { return this.put(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), this.seg(n)), mat, x, y, z, rx, ry, rz, sx, sy, sz); }
  // Cut out of a sheet: a closed outline and its thickness.
  cut(mat, pts, d, x, y, z, rx, ry, rz, bevel = 0.012, holes = []) { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))); const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -d / 2 + bevel); return this.put(g, mat, x, y, z, rx, ry, rz); }
  wire(mat, pts, r, n = 24, closed = false) { return this.put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new V(...p)), closed), this.seg(n), r, this.seg(8), closed), mat); }
  gem(mat, r, x, y, z, k = 0, sx = 1, sy = sx, sz = sx, rx, ry, rz) { return this.put(k === 1 ? new T.OctahedronGeometry(r) : k === 2 ? new T.DodecahedronGeometry(r) : k === 3 ? new T.TetrahedronGeometry(r) : new T.IcosahedronGeometry(r), mat, x, y, z, rx, ry, rz, sx, sy, sz); }
  circle(n, f) { for (let i = 0; i < n; i++) { const a = i / n * TAU; f(Math.cos(a), Math.sin(a), a, i); } return this; }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('aPaint', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new T.Float32BufferAttribute(this.m, 4)); g.setIndex(this.i); return g; }
}
export const arc = (r, a, b, n = 12, x = 0, y = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
export const gearPts = (n, r, R) => { const o = []; for (let i = 0; i < n; i++) for (const [k, q] of [[0, r], [0.22, r], [0.32, R], [0.68, R], [0.78, r]]) { const a = (i + k) / n * TAU; o.push([Math.cos(a) * q, Math.sin(a) * q]); } return o; };
export const starPts = (n, r, R, a0 = Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i / (n * 2) * TAU, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });

// ---------------- One paint for everything ----------------
// aTone: the colour of the thing. aFin: 0 plain, 1 polished, 2 gold, 3 prism; its second number, light of its own (when it is held or about to go).
// uDet: the scratches of real metal, laid over everything that is painted here once they have arrived.
export const GU = { time: { value: 0 }, det: { value: null }, on: { value: 0 } };
export function paintMaterial(o = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0, envMapIntensity: 1, ...o }); m.onBeforeCompile = s => {
    s.uniforms.uTime = GU.time; s.uniforms.uDet = GU.det; s.uniforms.uOn = GU.on; const inst = '#ifdef USE_INSTANCING\n attribute vec3 aTone; attribute vec2 aFin;\n#else\n uniform vec3 aTone; uniform vec2 aFin;\n#endif\n'; s.uniforms.aTone = m.userData.tone ||= { value: new T.Color(1, 1, 1) }; s.uniforms.aFin = m.userData.fin ||= { value: new T.Vector2() };
    s.vertexShader = `attribute vec3 aPaint; attribute vec4 aMat;\n${inst}varying vec3 vPaint, vTone, vLoc; varying vec4 vMat; varying vec2 vFin;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPaint = aPaint; vMat = aMat; vTone = aTone; vFin = aFin; vLoc = position;');
    s.fragmentShader = `uniform float uTime, uOn; uniform sampler2D uDet; vec2 dq; vec3 dt4; varying vec3 vPaint, vTone, vLoc; varying vec4 vMat; varying vec2 vFin;\nfloat h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
 { vec3 dn = abs(normalize(cross(dFdx(vLoc), dFdy(vLoc)))); dq = (dn.y > dn.x && dn.y > dn.z ? vLoc.xz : dn.x > dn.z ? vLoc.zy : vLoc.xy) * .42; dt4 = uOn > .5 ? texture2D(uDet, dq).rgb : vec3(.8, .5, 0.); } float fin = floor(vFin.x + .5), wear = n3(vLoc * 9.) * .6 + n3(vLoc * 31.) * .4; vec3 tone = vTone; float gold = step(1.5, fin) * step(fin, 2.5), prism = step(2.5, fin);
 vec3 paint = vPaint * mix(vec3(1.), tone, vMat.x); paint = mix(paint, vec3(.95, .62, .2) * (.5 + .5 * max(vPaint.r, .3)), gold * (1. - vMat.x * .8)); diffuseColor.rgb = paint * mix(.86 + .24 * wear, 1., vMat.z); diffuseColor.rgb *= .62 + .38 * smoothstep(-.02, .22, vLoc.y); diffuseColor.rgb *= mix(1., .55 + .75 * smoothstep(.72, .4, dt4.g), .55 * uOn);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.y + (wear - .5) * .16 + (dt4.g - .5) * .55 * uOn, .04, 1.); roughnessFactor = mix(roughnessFactor, roughnessFactor * .35, step(.5, fin));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vMat.z, max(gold * .75, step(.5, fin) * .3) );')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 totalEmissiveRadiance += diffuseColor.rgb * vMat.w + diffuseColor.rgb * vFin.y; float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.); vec3 rb = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + rim * 1.4 + vLoc.y * .8 + uTime * .12)); totalEmissiveRadiance += prism * rb * (.12 + .75 * rim); totalEmissiveRadiance += gold * vec3(1., .62, .18) * rim * .22;
 float spark = pow(max(0., n3(vLoc * 46. + uTime * .25) - .72) * 3.6, 3.) * step(1.5, fin); totalEmissiveRadiance += spark * mix(vec3(1., .8, .4), rb, prism) * 1.6;`);
  }; m.customProgramCacheKey = () => 'muelle-paint'; return m;
}

// See-through, and brighter where the glass is seen sideways.
// The same paint for clothes: what takes the colour of the owner is thick canvas with its folds, not enamel.
export function clothMaterial() { const m = paintMaterial(), was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= .62 + .38 * smoothstep(-.02, .22, vLoc.y);', 'float cl = vMat.x * step(vMat.z, .1) * (1. - gold), fold = n3(vLoc * vec3(15., 34., 15.)), weave = n3(vLoc * 95.); diffuseColor.rgb *= mix(1., (.62 + .5 * fold) * (.82 + .3 * weave), cl);').replace('.04, 1.); roughnessFactor =', '.04, 1.); roughnessFactor = mix(roughnessFactor, .82 + .16 * weave, cl); roughnessFactor =').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float f = (n3(vLoc * vec3(15., 34., 15.)) * .02 + n3(vLoc * 95.) * .003) * cl, fx = dFdx(f), fy = dFdy(f); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float d = dot(dx, r1); normal = normalize(abs(d) * normal - sign(d) * (fx * r1 + fy * r2) * 2.2); }'); }; m.customProgramCacheKey = () => 'suit'; return m; }
export function glassMaterial() { const m = paintMaterial({ transparent: true, depthWrite: false, side: T.FrontSide }), was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float edge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6); diffuseColor.a = clamp(.16 + .6 * edge + dot(outgoingLight, vec3(.12)), 0., .92);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'muelle-glass'; return m; }
