// MUELLE 9: the workshop. Everything one can hold is put together here from a few turned, cut and rounded pieces, in one single mesh per thing.
// Each point carries its paint: colour, how much of it takes the colour of the thing (tint), roughness, metal and glow.
import * as T from '../vendor/three.module.min.js';
const V = T.Vector3, TAU = Math.PI * 2;
//        r    g    b   tint rough metal glow
export const PAINT = {
  T: [1, 1, 1, 1, 0.42, 0.04, 0], D: [0.42, 0.42, 0.42, 1, 0.6, 0.05, 0], L: [1.5, 1.5, 1.5, 0.75, 0.35, 0.02, 0], C: [1, 1, 1, 1, 0.24, 0.85, 0], E: [1.1, 1.1, 1.1, 1, 0.3, 0, 1.15], X: [0.85, 0.85, 0.85, 1, 0.06, 0.1, 0.22],
  S: [0.62, 0.64, 0.66, 0, 0.3, 1, 0], I: [0.16, 0.17, 0.19, 0, 0.45, 0.8, 0], G: [0.86, 0.6, 0.25, 0, 0.26, 1, 0], K: [0.035, 0.036, 0.04, 0, 0.75, 0, 0], W: [0.66, 0.63, 0.56, 0, 0.5, 0, 0], P: [0.66, 0.6, 0.48, 0, 0.92, 0, 0], B: [0.3, 0.17, 0.09, 0, 0.55, 0, 0], O: [0.55, 0.36, 0.2, 0, 0.6, 0, 0], H: [0.72, 0.88, 0.94, 0.12, 0.05, 0, 0.06], F: [0.2, 0.38, 0.15, 0, 0.7, 0, 0], Y: [1, 0.86, 0.5, 0, 0.4, 0, 1.8], N: [0.02, 0.02, 0.025, 0, 0.12, 0.2, 0],
};
export class Kit {
  constructor(fine = 1) { this.fine = fine; this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.w = new T.Matrix4(); this.g = null; }
  seg(n) { return Math.max(5, Math.round(n * this.fine)); }
  // Glass (H) goes to a mesh of its own: it is drawn after the rest and one sees through it.
  put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if (mat === 'H' && !this.pane) { this.g ||= Object.assign(new Kit(this.fine), { pane: true }); this.g.w = this.w; this.g.put(geo, mat, x, y, z, rx, ry, rz, sx, sy, sz); return this; }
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
export const GU = { time: { value: 0 } };
export function paintMaterial(o = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0, envMapIntensity: 1, ...o }); m.onBeforeCompile = s => {
    s.uniforms.uTime = GU.time; const inst = '#ifdef USE_INSTANCING\n attribute vec3 aTone; attribute vec2 aFin;\n#else\n uniform vec3 aTone; uniform vec2 aFin;\n#endif\n'; s.uniforms.aTone = m.userData.tone ||= { value: new T.Color(1, 1, 1) }; s.uniforms.aFin = m.userData.fin ||= { value: new T.Vector2() };
    s.vertexShader = `attribute vec3 aPaint; attribute vec4 aMat;\n${inst}varying vec3 vPaint, vTone, vLoc; varying vec4 vMat; varying vec2 vFin;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPaint = aPaint; vMat = aMat; vTone = aTone; vFin = aFin; vLoc = position;');
    s.fragmentShader = `uniform float uTime; varying vec3 vPaint, vTone, vLoc; varying vec4 vMat; varying vec2 vFin;\nfloat h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
 float fin = floor(vFin.x + .5), wear = n3(vLoc * 9.) * .6 + n3(vLoc * 31.) * .4; vec3 tone = vTone; float gold = step(1.5, fin) * step(fin, 2.5), prism = step(2.5, fin);
 vec3 paint = vPaint * mix(vec3(1.), tone, vMat.x); paint = mix(paint, vec3(.95, .62, .2) * (.5 + .5 * max(vPaint.r, .3)), gold * (1. - vMat.x * .8)); diffuseColor.rgb = paint * mix(.86 + .24 * wear, 1., vMat.z); diffuseColor.rgb *= .62 + .38 * smoothstep(-.02, .22, vLoc.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.y + (wear - .5) * .22, .04, 1.); roughnessFactor = mix(roughnessFactor, roughnessFactor * .35, step(.5, fin));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vMat.z, max(gold * .75, step(.5, fin) * .3) );')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 totalEmissiveRadiance += diffuseColor.rgb * vMat.w + diffuseColor.rgb * vFin.y; float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.); vec3 rb = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + rim * 1.4 + vLoc.y * .8 + uTime * .12)); totalEmissiveRadiance += prism * rb * (.12 + .75 * rim); totalEmissiveRadiance += gold * vec3(1., .62, .18) * rim * .22;
 float spark = pow(max(0., n3(vLoc * 46. + uTime * .25) - .72) * 3.6, 3.) * step(1.5, fin); totalEmissiveRadiance += spark * mix(vec3(1., .8, .4), rb, prism) * 1.6;`);
  }; m.customProgramCacheKey = () => 'muelle-paint'; return m;
}

// See-through, and brighter where the glass is seen sideways.
export function glassMaterial() { const m = paintMaterial({ transparent: true, depthWrite: false, side: T.FrontSide }), was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float edge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6); diffuseColor.a = clamp(.16 + .6 * edge + dot(outgoingLight, vec3(.12)), 0., .92);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'muelle-glass'; return m; }

// ---------------- Stuff that walls, floors and shelves are made of: drawn here, laid over any shape by its position ----------------
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y, w, h) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = (a, n) => ((a % n) + n) % n, q = (a, b) => hash(m(a, w), m(b, h)); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
const fbm = (x, y, w, h, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += noise(x, y, w, h) * a; t += a; a *= 0.5; x *= 2; y *= 2; w *= 2; h *= 2; } return s / t; };
// Each one answers with how light a point is (0-1) and how rough; u and v go from 0 to 1 and the edges meet.
const STUFF = {
  wood: (u, v) => { const p = Math.floor(v * 4), f = v * 4 - p, w = fbm(u * 3 + p * 7.3, v * 48, 3, 48, 3), g = fbm(u * 6 + p * 3.1, v * 160, 6, 160, 2), k = 0.5 + 0.5 * Math.sin((w * 5 + v * 4) * 9), e = Math.min(f, 1 - f) < 0.012 ? 0.35 : 1; return [(0.52 + 0.2 * k + 0.26 * (g - 0.5) + 0.12 * (hash(p, 9) - 0.5)) * e, 0.5 + 0.25 * g]; },
  steel: (u, v) => { const g = fbm(u * 4, v * 220, 4, 220, 2), s = fbm(u * 6, v * 6, 6, 6, 4); return [0.62 + 0.14 * (g - 0.5) + 0.16 * (s - 0.5), 0.34 + 0.24 * s + 0.1 * g]; },
  concrete: (u, v) => { const s = fbm(u * 5, v * 5, 5, 5, 5), d = fbm(u * 90, v * 90, 90, 90, 1), e = Math.min(u, 1 - u) < 0.004 || Math.min(v, 1 - v) < 0.004 ? 0.55 : 1; return [(0.52 + 0.4 * (s - 0.5) + 0.12 * (d - 0.5) - (d > 0.93 ? 0.16 : 0)) * e, 0.72 + 0.3 * (s - 0.5)]; },
  marble: (u, v) => { const w = fbm(u * 3, v * 3, 3, 3, 5), k = Math.abs(Math.sin((u * 2 + v * 2 + w * 2.6) * Math.PI)), t = Math.min((u * 2) % 1, 1 - (u * 2) % 1, (v * 2) % 1, 1 - (v * 2) % 1) < 0.006; return [t ? 0.12 : 0.34 + 0.6 * Math.max(0, 0.14 - k) * 6 + 0.16 * (w - 0.5), t ? 0.6 : 0.16 + 0.1 * w]; },
  terrazzo: (u, v) => { const c = 34, x = Math.floor(u * c), y = Math.floor(v * c); let b = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = (x + i + c) % c, o = (y + j + c) % c, d = Math.hypot(u * c - x - i - hash(a, o), v * c - y - j - hash(o + 50, a)); if (d < b) { b = d; id = hash(a + 9, o + 4); } } return [b < 0.25 + id * 0.2 ? 0.25 + id * 0.75 : 0.66 + 0.06 * noise(u * 200, v * 200, 200, 200), 0.3]; },
  plaster: (u, v) => { const s = fbm(u * 4, v * 4, 4, 4, 5), d = fbm(u * 60, v * 60, 60, 60, 2); return [0.66 + 0.2 * (s - 0.5) + 0.1 * (d - 0.5), 0.88]; },
  brick: (u, v) => { const r = Math.floor(v * 12), x = u * 6 + (r % 2) * 0.5, c = Math.floor(x), f = x - c, g = v * 12 - r, m = Math.min(f, 1 - f) * 2 < 0.05 || Math.min(g, 1 - g) < 0.08, n = fbm(u * 40, v * 40, 40, 40, 3); return [m ? 0.36 + 0.1 * n : 0.42 + 0.34 * hash(c % 6, r) + 0.24 * (n - 0.5), 0.86]; },
  panel: (u, v) => { const f = Math.min(u, 1 - u, v, 1 - v), i = Math.min((u * 2) % 1, 1 - (u * 2) % 1), s = fbm(u * 5, v * 5, 5, 5, 4), b = Math.hypot(Math.min(u, 1 - u) - 0.045, Math.min(v, 1 - v) - 0.045) < 0.012; return [f < 0.008 ? 0.14 : i < 0.006 ? 0.3 : (b ? 0.8 : 0.56) + 0.16 * (s - 0.5), 0.45 + 0.2 * s]; },
  tile: (u, v) => { const n = 6, a = (u * n) % 1, b = (v * n) % 1, e = Math.min(a, 1 - a, b, 1 - b), h = hash(Math.floor(u * n), Math.floor(v * n)); return [e < 0.03 ? 0.4 : 0.62 + 0.16 * h + Math.min(0.08, e * 0.3), e < 0.03 ? 0.8 : 0.14]; },
};
const made = new Map();
function stuff(kind, size) {
  const id = kind + size; if (made.has(id)) return made.get(id); const f = STUFF[kind], n = size, a = new Uint8Array(n * n * 4), L = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [l, r] = f(x / n, y / n), i = y * n + x; L[i] = l; a[i * 4] = Math.max(0, Math.min(255, l * 255)); a[i * 4 + 1] = Math.max(0, Math.min(255, r * 255)); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; a[i * 4 + 2] = 128 + Math.max(-1, Math.min(1, (L[y * n + (x + 1) % n] - L[i]) * 5)) * 127; a[i * 4 + 3] = 128 + Math.max(-1, Math.min(1, (L[((y + 1) % n) * n + x] - L[i]) * 5)) * 127; }
  const t = new T.DataTexture(a, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; made.set(id, t); return t;
}
// o: scale (how many times it repeats in one metre), turn (the grain goes upwards), bump, metal, rough (times what the stuff says).
export function stuffMaterial(kind, color, o = {}) {
  const m = new T.MeshStandardMaterial({ color, metalness: o.metal || 0, roughness: 1, side: o.side || T.FrontSide }), u = { uMap: { value: stuff(kind, o.size || 256) }, uK: { value: new T.Vector4(o.scale || 0.25, o.bump ?? 0.5, o.rough ?? 1, o.turn ? 1 : 0) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = `varying vec3 vP, vNo;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vNo = normal;'); s.fragmentShader = `uniform sampler2D uMap; uniform vec4 uK; varying vec3 vP, vNo;\nvec4 tex4;\n${s.fragmentShader}`
    .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 an = abs(vNo); vec2 q = an.y > an.x && an.y > an.z ? vP.xz : an.x > an.z ? vP.zy : vP.xy; if (uK.w > .5) q = q.yx; tex4 = texture2D(uMap, q * uK.x); diffuseColor.rgb *= tex4.r * 1.7;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tex4.g * uK.z, .04, 1.);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec2 b = (tex4.ba - .5) * -uK.y; normal = normalize(normal + b.x * normalize(dFdx(-vViewPosition) + 1e-5) + b.y * normalize(dFdy(-vViewPosition) + 1e-5)); }'); }; m.customProgramCacheKey = () => 'muelle-stuff'; return m;
}
