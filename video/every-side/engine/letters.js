// Turns any loaded web font into solid letters: draw, trace the outline, extrude.
import * as THREE from 'three';
import { MAT } from '/assets/cv/geometry.js';

function trace(a, w, h, lv = .5) {
  const seg = new Map(), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : a[y * w + x]);
  const lerp = (p, q) => (lv - p) / (q - p || 1e-9), key = p => p[0].toFixed(3) + ',' + p[1].toFixed(3);
  const put = (p, q) => seg.set(key(p), [p, q]);
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const v = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], c = v.reduce((s, k, i) => s | (k > lv ? 1 << i : 0), 0);
    if (!c || c === 15) continue;
    const T = () => [x + lerp(v[0], v[1]), y], R = () => [x + 1, y + lerp(v[1], v[2])], B = () => [x + lerp(v[3], v[2]), y + 1], L = () => [x, y + lerp(v[0], v[3])];
    ({ 1: () => put(L(), T()), 2: () => put(T(), R()), 3: () => put(L(), R()), 4: () => put(R(), B()), 5: () => { put(L(), T()); put(R(), B()); }, 6: () => put(T(), B()), 7: () => put(L(), B()), 8: () => put(B(), L()), 9: () => put(B(), T()), 10: () => { put(T(), R()); put(B(), L()); }, 11: () => put(B(), R()), 12: () => put(R(), L()), 13: () => put(R(), T()), 14: () => put(T(), L()) })[c]();
  }
  const loops = [];
  while (seg.size) {
    const [k0, s0] = seg.entries().next().value, loop = [s0[0]]; seg.delete(k0); let k = key(s0[1]);
    while (seg.has(k)) { const s = seg.get(k); seg.delete(k); loop.push(s[0]); k = key(s[1]); }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}
function simplify(P, eps) {
  const rdp = (a, b) => {
    let m = 0, k = -1; const [x0, y0] = P[a], [x1, y1] = P[b % P.length], l = Math.hypot(x1 - x0, y1 - y0) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((x1 - x0) * (y0 - P[i][1]) - (x0 - P[i][0]) * (y1 - y0)) / l; if (d > m) { m = d; k = i; } }
    return m > eps ? [...rdp(a, k), ...rdp(k, b)] : [P[a]];
  };
  let far = 0, fd = 0; P.forEach((p, i) => { const d = Math.hypot(p[0] - P[0][0], p[1] - P[0][1]); if (d > fd) { fd = d; far = i; } });
  return [...rdp(0, far), ...rdp(far, P.length)];
}
// Rounded pixel corners become one sharp vertex: extend the two neighbouring edges until they meet.
function corners(P, min = 5) {
  let out = P.slice();
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < out.length && out.length > 4; i++) {
    const n = out.length, a = out[i], b = out[(i + 1) % n]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > min) continue;
    const p = out[(i + n - 1) % n], q = out[(i + 2) % n], d1 = [a[0] - p[0], a[1] - p[1]], d2 = [b[0] - q[0], b[1] - q[1]], D = d1[0] * d2[1] - d1[1] * d2[0];
    let c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (Math.abs(D) > 1e-3 * Math.hypot(...d1) * Math.hypot(...d2)) { const s = ((q[0] - p[0]) * d2[1] - (q[1] - p[1]) * d2[0]) / D, x = [p[0] + d1[0] * s, p[1] + d1[1] * s]; if (Math.hypot(x[0] - c[0], x[1] - c[1]) < min * 1.6) c = x; }
    out.splice(i, 1, c); out.splice((i + 1) % out.length, 1); i--;
  }
  return out;
}
const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

export async function letters(lines, { font = 'B612', weight = 700, cap = 10, depth = 3, bevel = .12, leading = 1.42, align = 'left', mat = MAT.WHITE, track = -.01 } = {}) {
  const S = 300, spec = `${weight} ${S}px "${font}"`; await document.fonts.load(spec, 'CÉSARabc'); await document.fonts.ready;
  const cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); c.font = spec;
  const capPx = c.measureText('H').actualBoundingBoxAscent, k = cap / capPx, pad = 24;
  const o = { p: [], n: [], uv: [], sz: [], sa: [], m: [], id: [], i: [], parts: [] };
  const widths = lines.map(l => c.measureText(l).width + (l.length - 1) * track * S), W = Math.max(...widths);
  lines.forEach((line, li) => {
    const x0 = align === 'center' ? (W - widths[li]) / 2 : 0; let idx = 0;
    for (const ch of line) {
      const adv = c.measureText(line.slice(0, idx)).width + idx * track * S; idx++;
      if (ch === ' ') continue;
      const m = c.measureText(ch), w = cv.width = Math.ceil(m.width + pad * 2), h = cv.height = Math.ceil(S * 1.7); c.font = spec; c.fillStyle = '#fff'; c.fillText(ch, pad, S * 1.2);
      const d = c.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
      let loops = trace(a, w, h).map(P => corners(simplify(P, .28)).map(([x, y]) => new THREE.Vector2(((x - pad + adv + x0) - W / 2) * k, (S * 1.2 - y) * k - li * cap * leading)));
      const A = loops.map(P => area(P.map(v => [v.x, v.y]))), big = Math.max(...A.map(Math.abs)), sg = Math.sign(A.find(v => Math.abs(v) === big));
      const outer = loops.filter((_, i) => Math.sign(A[i]) === sg), holes = loops.filter((_, i) => Math.sign(A[i]) !== sg), v0 = o.p.length / 3, i0 = o.i.length;
      const v = (x, y, z, nx, ny, nz) => { o.p.push(x, y, z); o.n.push(nx, ny, nz); o.uv.push(x, y); o.sz.push(0, 0); o.sa.push(0, 0); o.m.push(mat); o.id.push(o.parts.length); return o.p.length / 3 - 1; };
      const off = P => P.map((p, i) => { const a1 = P[(i + P.length - 1) % P.length], b1 = P[(i + 1) % P.length], e1 = p.clone().sub(a1).normalize(), e2 = b1.clone().sub(p).normalize(), n = new THREE.Vector2(e1.y + e2.y, -e1.x - e2.x).normalize(), cs = Math.max(.5, n.x * e1.y - n.y * e1.x); return p.clone().addScaledVector(n, -bevel / cs); });
      for (const P of loops) {
        const ccw = THREE.ShapeUtils.area(P) > 0, isOuter = outer.includes(P); if (ccw !== isOuter) P.reverse();
        const Q = off(P), n = P.length;
        for (let i = 0; i < n; i++) {
          const p = P[i], q = P[(i + 1) % n], e = q.clone().sub(p).normalize(), N = [e.y, -e.x], pr = P[(i + n - 1) % n], nx = P[(i + 2) % n], ea = p.clone().sub(pr).normalize(), eb = nx.clone().sub(q).normalize();
          const sm = (u, w2) => { const d2 = u.x * w2.x + u.y * w2.y; if (d2 < .86) return N; const r = new THREE.Vector2(u.y + w2.y, -u.x - w2.x).normalize(); return [r.x, r.y]; }, Na = sm(ea, e), Nb = sm(e, eb), z = depth / 2, s = Math.SQRT1_2;
          for (const [z0, z1, P0, P1, nz] of [[z - bevel, -z + bevel, P, P, 0], [z, z - bevel, Q, P, 1], [-z + bevel, -z, P, Q, -1]]) {
            const kx = nz ? s : 1, a0 = v(P0[i].x, P0[i].y, z0, Na[0] * kx, Na[1] * kx, nz * s), a1 = v(P1[i].x, P1[i].y, z1, Na[0] * kx, Na[1] * kx, nz * s), b0 = v(P0[(i + 1) % n].x, P0[(i + 1) % n].y, z0, Nb[0] * kx, Nb[1] * kx, nz * s), b1 = v(P1[(i + 1) % n].x, P1[(i + 1) % n].y, z1, Nb[0] * kx, Nb[1] * kx, nz * s);
            o.i.push(a0, a1, b1, a0, b1, b0);
          }
        }
        P.Q = Q;
      }
      for (const P of outer) {
        const inside = holes.filter(H => { let r = false; const t = H[0]; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > t.y) !== (P[j].y > t.y) && t.x < (P[j].x - P[i].x) * (t.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) r = !r; return r; });
        const all = [P.Q, ...inside.map(H => H.Q)], T = THREE.ShapeUtils.triangulateShape(P.Q, inside.map(H => H.Q)), flat = all.flat();
        for (const s of [1, -1]) { const b = flat.map(p => v(p.x, p.y, s * depth / 2, 0, 0, s)); for (const t of T) o.i.push(b[t[0]], b[t[1]], b[t[2]]); }
      }
      let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let i = v0; i < o.p.length / 3; i++) for (let q = 0; q < 2; q++) { lo[q] = Math.min(lo[q], o.p[i * 3 + q]); hi[q] = Math.max(hi[q], o.p[i * 3 + q]); }
      const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2; for (let i = v0; i < o.p.length / 3; i++) { o.p[i * 3] -= cx; o.p[i * 3 + 1] -= cy; }
      o.parts.push({ kind: 'letter', ch, line: li, i: o.parts.length, home: [cx, cy, 0], normal: [0, 0, 1], long: [1, 0, 0], size: [hi[0] - lo[0], hi[1] - lo[1], depth], rnd: (o.parts.length * .618) % 1, out: [0, 0, 1], spin: null, s: 0, i0, i1: o.i.length });
    }
  });
  const F = a => new Float32Array(a);
  return { name: lines.join(' '), width: W * k, parts: o.parts, position: F(o.p), normal: F(o.n), uv: F(o.uv), size: F(o.sz), sa: F(o.sa), mat: F(o.m), part: F(o.id), index: new Uint32Array(o.i) };
}
