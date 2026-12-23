// Small geometry kernel for the aircraft models: lofts, lifting surfaces, skin
// panels with real thickness, frames, ribs, tubes and turned parts.
// Units are metres. x = starboard, y = up, z = aft (the nose points to -z).

const { PI, sin, cos, abs, min, max, hypot, floor, ceil, sqrt, acos, pow, round } = Math;
export const TAU = PI * 2;

export const MAT = Object.freeze({
  PAINT: 0, PRIMER: 1, ALU: 2, RADOME: 3, BLACK: 4, HARNESS: 5, STEEL: 6, HOT: 7,
  GLASS: 8, GLOW: 9, WHITE: 10, BLADE: 11, GOLD: 12, TANK: 13, ORANGE: 14, RIB: 15, DARK: 16, COPPER: 17
});

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => hypot(a[0], a[1], a[2]),
  norm: a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Monotone cubic interpolation: no overshoot between stations.
export function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], u = t * t, v = u * t;
    return ys[i] * (2 * v - 3 * u + 1) + h[i] * m[i] * (v - 2 * u + t) + ys[i + 1] * (3 * u - 2 * v) + h[i] * m[i + 1] * (v - u);
  };
}

const linear = (xs, ys) => x => {
  if (x <= xs[0]) return ys[0];
  let i = 0;
  while (i < xs.length - 2 && x > xs[i + 1]) i++;
  const t = min(1, (x - xs[i]) / (xs[i + 1] - xs[i]));
  return ys[i] + (ys[i + 1] - ys[i]) * t;
};

// Body of super-elliptic sections. Row: [s, y, halfWidth, top, bottom, nTop, nBottom].
// The section coordinate a runs 0 top, .25 starboard, .5 bottom, .75 port, by arc length.
export class Loft {
  constructor(rows, { x = 0, map = null } = {}) {
    const s = rows.map(r => r[0]);
    this.f = [1, 2, 3, 4, 5, 6].map(i => pchip(s, rows.map(r => r[i])));
    this.s0 = s[0]; this.s1 = s[s.length - 1]; this.x = x; this.map = map; this.cache = new Map();
  }
  at(s) {
    const key = round(s * 2e4);
    let c = this.cache.get(key);
    if (c) return c;
    const [y, w, t, b, nt, nb] = this.f.map(f => f(s));
    const table = (h, n) => {
      const N = 72, L = new Float64Array(N + 1);
      let px = 0, py = h;
      for (let i = 1; i <= N; i++) {
        const [x, yy] = Loft.arc(i / N, w, h, n);
        L[i] = L[i - 1] + hypot(x - px, yy - py); px = x; py = yy;
      }
      for (let i = 1; i <= N; i++) L[i] /= L[N] || 1;
      return L;
    };
    c = { y, w, t, b, nt, nb, T: table(t, nt), B: table(b, nb) };
    this.cache.set(key, c);
    return c;
  }
  static arc(f, w, h, n) {
    const q = (1 - f) * PI / 2, c = max(cos(q), 1e-9), s = max(sin(q), 1e-9);
    const r = pow(pow(c, n) + pow(s, n), -1 / n);
    return [w * c * r, h * s * r];
  }
  pt(s, a) {
    const c = this.at(s);
    a -= floor(a);
    const q = min(3, floor(a * 4)), f = a * 4 - q, top = q === 0 || q === 3, L = top ? c.T : c.B;
    let k;
    if (top) k = q === 0 ? f : 1 - f; else k = q === 1 ? 1 - f : f;
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= k) lo = m; else hi = m; }
    const u = (lo + (k - L[lo]) / (L[hi] - L[lo] || 1)) / (L.length - 1);
    const [x, y] = Loft.arc(u, c.w, top ? c.t : c.b, top ? c.nt : c.nb);
    const p = [this.x + (q < 2 ? x : -x), c.y + (top ? y : -y), s];
    return this.map ? this.map(p, s) : p;
  }
  hint(s) { const p = [this.x, this.at(s).y, s]; return this.map ? this.map(p, s) : p; }
  sharp(s) { const c = this.at(s); return min(c.nt, c.nb) < 1.9; }
}

// Wing, tail or blade. Section: [x, y, sLeading, chord, thickness, camber, twist].
// k runs around the profile: 0 trailing edge upper, .5 leading edge, 1 trailing edge lower.
export class Wing {
  constructor(sections, { up = [0, 1, 0], mirror = 1, smooth = false, map = null } = {}) {
    const d = [0];
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1], b = sections[i];
      d.push(d[i - 1] + hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * .2));
    }
    this.span = d[d.length - 1];
    const e = d.map(v => v / this.span), mk = smooth ? pchip : linear;
    this.f = [0, 1, 2, 3, 4, 5, 6].map(i => mk(e, sections.map(s => s[i] || 0)));
    this.up = V.norm(up); this.mirror = mirror; this.map = map; this.e = e;
  }
  static k(x, lower) { const k = acos(max(-1, min(1, 2 * x - 1))) / TAU; return lower ? 1 - k : k; }
  static half(x, tc) { return 5 * tc * (.2969 * sqrt(x) - .126 * x - .3516 * x * x + .2843 * x * x * x - .1036 * x * x * x * x) + .0016 * x; }
  frame(e) { return this.f.map(f => f(e)); }
  at(e, x, side) {
    const [px, py, pz, c, tc, cam, tw] = this.frame(e);
    const h = side * Wing.half(x, tc) + cam * 4 * x * (1 - x);
    const dz = (x - .3) * cos(tw) - h * sin(tw) + .3, dh = h * cos(tw) + (x - .3) * -sin(tw);
    const p = [px + this.up[0] * dh * c, py + this.up[1] * dh * c, pz + dz * c];
    p[0] *= this.mirror;
    return this.map ? this.map(p) : p;
  }
  pt(e, k) { return this.at(e, .5 + .5 * cos(TAU * k), k <= .5 ? 1 : -1); }
  hint(e) { return this.at(e, .45, 0); }
  // Depth available for the skin before it meets the opposite side.
  room(e, k) { const f = this.frame(e); return Wing.half(.5 + .5 * cos(TAU * k), f[4]) * f[3]; }
}

export class Builder {
  constructor({ q = 1, cg = 0, seed = 7 } = {}) {
    this.q = q; this.cg = cg; this.r = rng(seed);
    this.p = []; this.n = []; this.uv = []; this.sz = []; this.sa = []; this.m = []; this.id = []; this.i = [];
    this.parts = []; this.panels = [];
  }
  v(p, n, u = 0, v = 0, su = 1, sv = 1, s = 0, a = 0, mat = 0) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(u, v); this.sz.push(su, sv);
    this.sa.push(s, a); this.m.push(mat); this.id.push(this.parts.length);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  part(kind, opt, fn) {
    const v0 = this.p.length / 3, i0 = this.i.length;
    fn();
    const v1 = this.p.length / 3;
    if (v1 === v0) return null;
    const nrm = V.norm(opt.normal || [0, 1, 0]);
    let lng = opt.long || [0, 0, 1];
    lng = V.norm(V.mad(lng, nrm, -V.dot(lng, nrm)));
    const side = V.cross(nrm, lng), B = [lng, side, nrm], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = v0; i < v1; i++) {
      const p = [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]];
      for (let k = 0; k < 3; k++) { const d = V.dot(p, B[k]); if (d < lo[k]) lo[k] = d; if (d > hi[k]) hi[k] = d; }
    }
    let c = [0, 0, 0];
    for (let k = 0; k < 3; k++) c = V.mad(c, B[k], (lo[k] + hi[k]) / 2);
    if (opt.pivot) c = opt.pivot;
    for (let i = v0; i < v1; i++) for (let k = 0; k < 3; k++) this.p[i * 3 + k] -= c[k];
    const home = [c[0], c[1], c[2] - this.cg];
    const rec = {
      kind, layer: opt.layer || 'skin', home, normal: nrm, long: lng, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]],
      s: c[2], name: opt.name || '', out: opt.out ? V.norm(opt.out) : nrm, rnd: this.r(), v0, v1, i0, i1: this.i.length, spin: null, ...opt.meta
    };
    if (opt.spin) rec.spin = { o: [opt.spin.o[0], opt.spin.o[1], opt.spin.o[2] - this.cg], g: opt.spin.g || 0, axis: opt.spin.axis || [0, 0, 1] };
    this.parts.push(rec);
    return rec;
  }

  // One skin panel: outer face, inner face in primer and the four edges.
  panel(def) {
    const { S, u0, u1, v0, v1, th = .02, mat = MAT.PAINT, inner = MAT.PRIMER, gap = .0035, layer = 'skin', name } = def;
    const eu = (u1 - u0) * 1e-3, ev = (v1 - v0) * 1e-3, um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
    const at = (u, v) => {
      const p = S.pt(u, v);
      const a = S.pt(max(u0, u - eu), v), b = S.pt(min(u1, u + eu), v), c = S.pt(u, max(v0, v - ev)), d = S.pt(u, min(v1, v + ev));
      let n = V.cross(V.sub(b, a), V.sub(d, c));
      if (V.len(n) < 1e-13) n = V.sub(p, S.hint(u));
      n = V.norm(n);
      if (V.dot(n, V.sub(p, S.hint(u))) < 0) n = V.mul(n, -1);
      return [p, n];
    };
    const lu = V.len(V.sub(S.pt(u1, vm), S.pt(u0, vm))) || .01, lm = V.sub(S.pt(um, v0 + (v1 - v0) * .5), S.pt(um, v0));
    const lv = (V.len(lm) + V.len(V.sub(S.pt(um, v1), S.pt(um, vm)))) || .01;
    const gu = min(.2, gap / lu) * (u1 - u0), gv = min(.2, gap / lv) * (v1 - v0);
    const a0 = u0 + gu, a1 = u1 - gu, b0 = v0 + gv, b1 = v1 - gv;
    const res = def.res || .34 / this.q;
    const nu = def.nu || max(1, min(14, ceil(lu / res))), nv = def.nv || max(2, min(16, ceil(lv / (res * .8))));
    const [cp, cn] = at(um, vm);
    const du = V.sub(S.pt(a1, vm), S.pt(a0, vm)), dv = V.sub(S.pt(um, b1), S.pt(um, b0));
    const rec = this.part('panel', { layer, normal: cn, long: lu > lv ? du : dv, out: def.out || cn, name, meta: { u: um, v: vm, ...def.meta } }, () => {
      const G = [], I = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const fu = i / nu, fv = j / nv, u = a0 + (a1 - a0) * fu, v = b0 + (b1 - b0) * fv, [p, n] = at(u, v);
        G.push({ p, n, q: V.mad(p, n, -(S.room ? min(th, S.room(u, v) * .7) : th)), fu, fv, u, v });
      }
      const flip = (() => {
        const A = G[0], B = G[nv + 1], C = G[1];
        return V.dot(V.cross(V.sub(B.p, A.p), V.sub(C.p, A.p)), cn) < 0;
      })();
      const W = nv + 1;
      const o0 = this.p.length / 3;
      for (const g of G) this.v(g.p, g.n, g.fu * lu, g.fv * lv, lu, lv, g.u, g.v, mat);
      const i0 = this.p.length / 3;
      for (const g of G) this.v(g.q, V.mul(g.n, -1), g.fu * lu, g.fv * lv, lu, lv, g.u, g.v, inner);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = i * W + j, b = a + W, c = b + 1, d = a + 1;
        if (flip) { this.quad(o0 + a, o0 + d, o0 + c, o0 + b); this.quad(i0 + a, i0 + b, i0 + c, i0 + d); }
        else { this.quad(o0 + a, o0 + b, o0 + c, o0 + d); this.quad(i0 + a, i0 + d, i0 + c, i0 + b); }
      }
      const edge = (list, dir) => {
        const e0 = this.p.length / 3;
        for (const k of list) {
          const g = G[k];
          let n = V.norm(V.mad(dir, g.n, -V.dot(dir, g.n)));
          this.v(g.p, n, 0, 0, 0, 0, g.u, g.v, MAT.ALU); this.v(g.q, n, 0, 0, 0, 0, g.u, g.v, MAT.ALU);
        }
        for (let i = 0; i < list.length - 1; i++) this.i.push(e0 + i * 2, e0 + i * 2 + 1, e0 + i * 2 + 3, e0 + i * 2, e0 + i * 2 + 3, e0 + i * 2 + 2);
      };
      const rowI = i => Array.from({ length: W }, (_, j) => i * W + j), colJ = j => Array.from({ length: nu + 1 }, (_, i) => i * W + j);
      edge(rowI(0), V.mul(du, -1)); edge(rowI(nu), du); edge(colJ(0), V.mul(dv, -1)); edge(colJ(nv), dv);
    });
    if (rec) this.panels.push({ ...def, part: this.parts.length - 1 });
    return rec;
  }

  // Cut a surface into panels, joining some neighbours so the pattern looks built, not generated.
  skin(S, us, vs, opt = {}) {
    const nu = us.length - 1, nv = vs.length - 1, used = new Set();
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      if (used.has(i * 1000 + j)) continue;
      const um = (us[i] + us[i + 1]) / 2, vm = (vs[j] + vs[j + 1]) / 2;
      if (opt.skip && opt.skip(um, vm)) continue;
      let i1 = i + 1, j1 = j + 1;
      const r = this.r();
      const free = (a, b) => a < nu && b < nv && !used.has(a * 1000 + b) && !(opt.skip && opt.skip((us[a] + us[a + 1]) / 2, (vs[b] + vs[b + 1]) / 2));
      const joinU = r < (opt.joinU ?? .28) && free(i + 1, j) && !(opt.keepU || []).includes(us[i + 1]);
      const joinV = !joinU && r > 1 - (opt.joinV ?? .18) && free(i, j + 1) && !(opt.keepV || []).some(k => abs(k - vs[j + 1]) < 1e-6);
      if (joinU) i1++;
      if (joinV) j1++;
      for (let a = i; a < i1; a++) for (let b = j; b < j1; b++) used.add(a * 1000 + b);
      const def = { S, u0: us[i], u1: us[i1], v0: vs[j], v1: vs[j1], ...opt.def };
      if (opt.mat) def.mat = opt.mat((def.u0 + def.u1) / 2, (def.v0 + def.v1) / 2);
      if (opt.each) opt.each(def);
      this.panel(def);
    }
  }

  // Ring frame that follows the section of a loft, with an inner flange.
  frame(L, s, { d0 = .03, d1 = .13, th = .022, flange = .07, mat = MAT.PRIMER, layer = 'structure', K = 0, name, a0 = 0, a1 = 1 } = {}) {
    const N = K || max(6, ceil(4 * ceil(9 * this.q + 5) * (a1 - a0))), c = L.at(s), sharp = L.sharp(s), P = [];
    for (let i = 0; i <= N; i++) {
      const a = a0 + (a1 - a0) * i / N, p = L.pt(s, a), u = L.pt(s, a - 1e-3), w = L.pt(s, a + 1e-3);
      let n = V.norm([w[1] - u[1], -(w[0] - u[0]), 0]);
      if (V.dot(n, V.sub(p, L.hint(s))) < 0) n = V.mul(n, -1);
      const lim = sharp ? .55 * abs(p[1] - L.hint(s)[1]) + .015 : .42 * min(c.w, c.t + c.b);
      P.push({ n, o: V.mad(p, n, -min(d0, lim * .4)), i: V.mad(p, n, -min(d1, lim)) });
    }
    return this.part('frame', { layer, normal: [0, 0, 1], long: [1, 0, 0], out: [0, 0, -1], name, meta: { fs: s } }, () => {
      const z = d => [0, 0, d], hw = d1 - d0;
      const strip = (A, B, nf, mat2) => {
        const o = this.p.length / 3;
        P.forEach((g, i) => { const n = nf(g); this.v(A(g), n, i * .05, 0, 0, hw, s, i / N, mat2); this.v(B(g), n, i * .05, hw, 0, hw, s, i / N, mat2); });
        for (let i = 0; i < N; i++) this.i.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2, o + i * 2 + 3, o + i * 2 + 2);
      };
      strip(g => V.add(g.o, z(-th / 2)), g => V.add(g.i, z(-th / 2)), () => [0, 0, -1], mat);
      strip(g => V.add(g.o, z(th / 2)), g => V.add(g.i, z(th / 2)), () => [0, 0, 1], mat);
      strip(g => V.add(g.i, z(-flange / 2)), g => V.add(g.i, z(flange / 2)), g => V.mul(g.n, -1), mat);
      strip(g => V.add(V.mad(g.i, g.n, .012), z(-flange / 2)), g => V.add(V.mad(g.i, g.n, .012), z(flange / 2)), g => g.n, mat);
      strip(g => V.add(g.o, z(-flange / 2)), g => V.add(g.o, z(flange / 2)), g => g.n, mat);
      strip(g => V.add(V.mad(g.o, g.n, -.012), z(-flange / 2)), g => V.add(V.mad(g.o, g.n, -.012), z(flange / 2)), g => V.mul(g.n, -1), mat);
    });
  }

  // Solid bulkhead.
  bulkhead(L, s, { d = .03, th = .03, mat = MAT.PRIMER, layer = 'structure' } = {}) {
    const N = 4 * ceil(8 * this.q + 4), P = [], h = L.hint(s);
    for (let i = 0; i <= N; i++) { const p = L.pt(s, i / N); P.push(V.mad(p, V.norm(V.sub(h, p)), d)); }
    return this.part('frame', { layer, normal: [0, 0, 1], long: [1, 0, 0], out: [0, 0, -1] }, () => {
      for (const sg of [-1, 1]) {
        const o = this.p.length / 3, z = [0, 0, sg * th / 2];
        this.v(V.add(h, z), [0, 0, sg], 0, 0, 3, 0, s, 0, mat);
        P.forEach(p => this.v(V.add(p, z), [0, 0, sg], p[0] - h[0], p[1] - h[1], 3, 0, s, 0, mat));
        for (let i = 0; i < N; i++) this.tri(o, o + 1 + i, o + 2 + i);
      }
      const o = this.p.length / 3;
      P.forEach(p => { const n = V.norm(V.sub(p, h)); for (const sg of [-1, 1]) this.v(V.add(p, [0, 0, sg * th / 2]), n, 0, 0, 0, 0, s, 0, mat); });
      for (let i = 0; i < N; i++) this.quad(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
    });
  }

  stringer(L, a, s0, s1, { d0 = .024, w = .03, h = .045, mat = MAT.PRIMER, layer = 'structure' } = {}) {
    const N = max(3, ceil((s1 - s0) * 2.2 * this.q)), P = [];
    for (let i = 0; i <= N; i++) {
      const s = s0 + (s1 - s0) * i / N, p = L.pt(s, a), u = L.pt(s, a - 1e-3), v = L.pt(s, a + 1e-3);
      const t = V.norm(V.sub(v, u));
      let n = V.norm([t[1], -t[0], 0]);
      if (V.dot(n, V.sub(p, L.hint(s))) < 0) n = V.mul(n, -1);
      P.push({ s, t, n, c: V.mad(p, n, -d0) });
    }
    const mid = P[N >> 1];
    return this.part('stringer', { layer, normal: mid.n, long: [0, 0, 1], out: mid.n }, () => this.beam(P, w, h, mat));
  }
  beam(P, w, h, mat) {
    const N = P.length - 1;
    const strip = (A, B, nf, wd) => {
      const o = this.p.length / 3;
      P.forEach((g, i) => { const n = nf(g); this.v(A(g), n, g.s, 0, 0, wd, g.s, 0, mat); this.v(B(g), n, g.s, wd, 0, wd, g.s, 0, mat); });
      for (let i = 0; i < N; i++) this.quad(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
    };
    const at = (g, x, y) => V.mad(V.mad(g.c, g.t, x), g.n, -y);
    strip(g => at(g, -w / 2, 0), g => at(g, -w / 2, h), g => V.mul(g.t, -1), h);
    strip(g => at(g, w / 2, h), g => at(g, w / 2, 0), g => g.t, h);
    strip(g => at(g, -w / 2, h), g => at(g, w / 2, h), g => V.mul(g.n, -1), w);
    strip(g => at(g, w / 2, 0), g => at(g, -w / 2, 0), g => g.n, w);
  }

  // Wing rib with lightening holes (cut in the shader from uv and size).
  rib(W, e, { x0 = .04, x1 = .97, d = .018, th = .022, mat = MAT.RIB, layer = 'structure' } = {}) {
    const N = ceil(12 * this.q + 6), f = W.frame(e), c = f[3], P = [];
    for (let i = 0; i <= N; i++) {
      const x = x0 + (x1 - x0) * (.5 - .5 * cos(PI * i / N)), a = W.at(e, x, 1), b = W.at(e, x, -1);
      const h = V.len(V.sub(a, b)) / 2, k = min(.45, d / max(h * 2, 1e-4));
      P.push({ x: x * c, h: h * (1 - 2 * k), a: V.mix(a, b, k), b: V.mix(b, a, k) });
    }
    const u = W.at(min(1, e + .01), .4, 0), l = W.at(max(0, e - .01), .4, 0);
    let ax = V.norm(V.sub(u, l));
    ax = V.norm([ax[0], ax[1], 0]);
    return this.part('rib', { layer, normal: ax, long: [0, 0, 1], out: ax }, () => {
      for (const sg of [-1, 1]) {
        const o = this.p.length / 3;
        for (const g of P) {
          this.v(V.mad(g.a, ax, sg * th / 2), V.mul(ax, sg), g.x, g.h, g.h, c, e, 0, mat);
          this.v(V.mad(g.b, ax, sg * th / 2), V.mul(ax, sg), g.x, -g.h, g.h, c, e, 0, mat);
        }
        for (let i = 0; i < N; i++) this.quad(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
      }
      for (const key of ['a', 'b']) {
        const o = this.p.length / 3, up = V.mul(W.up, key === 'a' ? 1 : -1);
        for (const g of P) for (const sg of [-1, 1]) this.v(V.mad(g[key], ax, sg * th * 1.6), up, 0, 0, 0, 0, e, 0, MAT.PRIMER);
        for (let i = 0; i < N; i++) this.quad(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
      }
    });
  }

  spar(W, x, e0, e1, { d = .02, th = .028, cap = .09, mat = MAT.PRIMER, layer = 'structure' } = {}) {
    const N = max(4, ceil(W.span * (e1 - e0) * 1.4 * this.q)), P = [];
    for (let i = 0; i <= N; i++) {
      const e = e0 + (e1 - e0) * i / N, a = W.at(e, x, 1), b = W.at(e, x, -1), h = V.len(V.sub(a, b)), k = min(.4, d / max(h, 1e-4));
      P.push({ e, a: V.mix(a, b, k), b: V.mix(b, a, k), h });
    }
    const dir = V.norm(V.sub(P[N].a, P[0].a));
    return this.part('spar', { layer, normal: [0, 0, 1], long: dir, out: [0, 0, x < .4 ? -1 : 1] }, () => {
      for (const sg of [-1, 1]) {
        const o = this.p.length / 3;
        P.forEach(g => { for (const [k, y] of [['a', 1], ['b', -1]]) this.v(V.add(g[k], [0, 0, sg * th / 2]), [0, 0, sg], g.e * W.span, y * g.h / 2, 0, g.h, g.e, 0, mat); });
        for (let i = 0; i < N; i++) this.quad(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
      }
      for (const [k, y] of [['a', 1], ['b', -1]]) for (const q of [0, 1]) {
        const o = this.p.length / 3, n = V.mul(W.up, q ? -y : y), off = V.mul(W.up, q ? -y * .016 : 0);
        P.forEach(g => { for (const sg of [-1, 1]) this.v(V.add(V.add(g[k], off), [0, 0, sg * cap / 2]), n, 0, 0, 0, 0, g.e, 0, mat); });
        for (let i = 0; i < N; i++) this.quad(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
      }
    });
  }

  // Turned part. profile: [[z, r], ...] along the axis from origin o.
  lathe(profile, opt = {}) {
    const { o = [0, 0, 0], mat = MAT.STEEL, layer = 'power', seg = ceil(18 * this.q + 10), arc = [0, 1], name, basis = null } = opt;
    const B = basis || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const to = (x, y, z) => V.add(o, V.add(V.add(V.mul(B[0], x), V.mul(B[1], y)), V.mul(B[2], z)));
    const dir = (x, y, z) => V.norm(V.add(V.add(V.mul(B[0], x), V.mul(B[1], y)), V.mul(B[2], z)));
    const sn = profile.slice(1).map((b, i) => { const a = profile[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const vn = (i, k) => {
      const a = sn[i], b = sn[i + k];
      if (!b || a[0] * b[0] + a[1] * b[1] < (opt.crease ?? .75)) return a;
      const l = hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    return this.part(opt.kind || 'turned', { layer, normal: opt.normal || [0, 1, 0], long: B[2], out: opt.out || [0, 1, 0], name, spin: opt.spin, meta: opt.meta, pivot: opt.pivot }, () => {
      for (let i = 0; i < sn.length; i++) {
        const A = profile[i], C = profile[i + 1], n0 = vn(i, -1), n1 = vn(i, 1), b = this.p.length / 3, m = Array.isArray(mat) ? mat[i] : mat;
        for (let j = 0; j <= seg; j++) {
          const f = arc[0] + (arc[1] - arc[0]) * j / seg, t = f * TAU, c = cos(t), s = sin(t);
          this.v(to(A[1] * c, A[1] * s, A[0]), dir(n0[1] * c, n0[1] * s, n0[0]), f, A[0], 0, 0, i, f, m);
          this.v(to(C[1] * c, C[1] * s, C[0]), dir(n1[1] * c, n1[1] * s, n1[0]), f, C[0], 0, 0, i + 1, f, m);
        }
        for (let j = 0; j < seg; j++) this.quad(b + j * 2, b + j * 2 + 1, b + j * 2 + 3, b + j * 2 + 2);
      }
    });
  }

  box(c, size, opt = {}) {
    const { mat = MAT.BLACK, layer = 'data', bevel = .012, basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], name } = opt;
    const h = size.map(s => s / 2), b = min(bevel, ...h.map(v => v * .8));
    const to = q => V.add(c, V.add(V.add(V.mul(basis[0], q[0]), V.mul(basis[1], q[1])), V.mul(basis[2], q[2])));
    const dr = q => V.norm(V.add(V.add(V.mul(basis[0], q[0]), V.mul(basis[1], q[1])), V.mul(basis[2], q[2])));
    return this.part('box', { layer, normal: basis[1], long: size[0] > size[2] ? basis[0] : basis[2], out: opt.out || basis[1], name, meta: opt.meta }, () => this.boxAt(to, dr, h, b, mat));
  }
  boxAt(to, dr, h, b, mat) {
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const u = (k + 1) % 3, w = (k + 2) % 3, o = this.p.length / 3, n = [0, 0, 0];
      n[k] = s;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = [0, 0, 0]; q[k] = s * h[k]; q[u] = x * (h[u] - b); q[w] = y * (h[w] - b);
        this.v(to(q), dr(n), (x * .5 + .5) * h[u] * 2, (y * .5 + .5) * h[w] * 2, h[u] * 2, h[w] * 2, k, s, mat);
      }
      this.quad(o, o + 1, o + 2, o + 3);
      for (const t of [-1, 1]) {
        const e = this.p.length / 3, m = [0, 0, 0]; m[k] = s; m[u] = t;
        for (const y of [-1, 1]) {
          const p1 = [0, 0, 0], p2 = [0, 0, 0];
          p1[k] = s * h[k]; p1[u] = t * (h[u] - b); p1[w] = y * (h[w] - b);
          p2[k] = s * (h[k] - b); p2[u] = t * h[u]; p2[w] = y * (h[w] - b);
          this.v(to(p1), dr(m), 0, 0, 0, 0, 0, 0, mat); this.v(to(p2), dr(m), 0, 0, 0, 0, 0, 0, mat);
        }
        this.quad(e, e + 1, e + 3, e + 2);
      }
    }
  }

  // Cable or pipe through points. aSA.x holds the distance from the data source, for the pulses.
  tube(points, r, opt = {}) {
    const { mat = MAT.HARNESS, layer = 'data', seg = max(5, round(4 * this.q + 3)), from = 0, name } = opt;
    const P = spline(points, opt.step || .12 / this.q);
    const T = P.map((p, i) => V.norm(V.sub(P[min(P.length - 1, i + 1)], P[max(0, i - 1)])));
    let n = V.norm(V.cross(T[0], abs(T[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
    let d = from;
    const long = V.sub(P[P.length - 1], P[0]);
    const rec = this.part(opt.kind || 'tube', { layer, normal: abs(V.norm(long)[1]) < .9 ? [0, 1, 0] : [1, 0, 0], long: V.len(long) > .01 ? long : [0, 0, 1], out: opt.out || [0, 1, 0], name, meta: opt.meta, spin: opt.spin, pivot: opt.pivot }, () => {
      const o = this.p.length / 3;
      P.forEach((p, i) => {
        n = V.norm(V.mad(n, T[i], -V.dot(n, T[i])));
        const b = V.cross(T[i], n);
        if (i) d += V.len(V.sub(p, P[i - 1]));
        for (let j = 0; j <= seg; j++) {
          const t = j / seg * TAU, q = V.add(V.mul(n, cos(t)), V.mul(b, sin(t)));
          this.v(V.mad(p, q, typeof r === 'function' ? r(i / (P.length - 1)) : r), q, d, j / seg, 0, 0, d, j / seg, mat);
        }
      });
      for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < seg; j++) {
        const a = o + i * (seg + 1) + j;
        this.quad(a, a + 1, a + seg + 2, a + seg + 1);
      }
    });
    if (rec) rec.reach = d;
    return d;
  }

  // Closed body between two stations of a loft (tanks, pods, ducts).
  solid(L, s0, s1, { mat = MAT.TANK, layer = 'power', inset = 0, name, caps = true, out, kind = 'solid', spin, meta, inside = false } = {}) {
    const nu = max(2, ceil((s1 - s0) / .22 * this.q)), nv = 4 * ceil(5 * this.q + 3);
    return this.part(kind, { layer, normal: [0, 1, 0], long: [0, 0, 1], out: out || [0, -1, 0], name, spin, meta }, () => {
      const o = this.p.length / 3, G = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const s = s0 + (s1 - s0) * i / nu, a = j / nv, h = L.hint(s), e = 2e-3 * (s1 - s0);
        let p = L.pt(s, a);
        const u = V.sub(L.pt(min(L.s1, s + e), a), L.pt(max(L.s0, s - e), a)), w = V.sub(L.pt(s, a + 1e-3), L.pt(s, a - 1e-3));
        let n = V.norm(V.cross(u, w));
        if (V.dot(n, V.sub(p, h)) < 0) n = V.mul(n, -1);
        p = V.mad(p, n, -inset);
        G.push(p);
        this.v(p, inside ? V.mul(n, -1) : n, (s - s0), a, s1 - s0, 1, s, a, mat);
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j; this.quad(a, a + 1, a + nv + 2, a + nv + 1); }
      if (caps) for (const e of [0, 1]) {
        const s = e ? s1 : s0, b = this.p.length / 3, n = [0, 0, e ? 1 : -1], h = L.hint(s);
        this.v(h, n, 0, 0, 0, 0, s, 0, mat);
        for (let j = 0; j <= nv; j++) this.v(G[(e ? nu : 0) * (nv + 1) + j], n, 0, 0, 0, 0, s, 0, mat);
        for (let j = 0; j < nv; j++) this.tri(b, b + 1 + j, b + 2 + j);
      }
    });
  }

  // Free-form blade or fin as one closed part.
  foil(W, opt = {}) {
    const nu = ceil(opt.nu || 8 * this.q + 4), nk = 2 * ceil(opt.nk || 7 * this.q + 5);
    return this.part(opt.kind || 'blade', { layer: opt.layer || 'power', normal: opt.normal || W.up, long: opt.long || [1, 0, 0], out: opt.out || W.up, spin: opt.spin, name: opt.name, meta: opt.meta, pivot: opt.pivot }, () => {
      const o = this.p.length / 3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nk; j++) {
        const e = i / nu, k = j / nk, p = W.pt(e, k), eps = 2e-3;
        const a = W.pt(max(0, e - eps), k), b = W.pt(min(1, e + eps), k), c = W.pt(e, max(0, k - eps)), d = W.pt(e, min(1, k + eps));
        let n = V.cross(V.sub(b, a), V.sub(d, c));
        n = V.len(n) < 1e-13 ? V.norm(V.sub(p, W.hint(e))) : V.norm(n);
        if (V.dot(n, V.sub(p, W.hint(e))) < 0) n = V.mul(n, -1);
        this.v(p, n, e, k, 0, 0, e, k, opt.mat ?? MAT.BLADE);
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nk; j++) { const a = o + i * (nk + 1) + j; this.quad(a, a + 1, a + nk + 2, a + nk + 1); }
      if (opt.cap) {
        for (const e of [0, 1]) {
          const b = this.p.length / 3, n = V.mul(V.norm(V.sub(W.hint(1), W.hint(0))), e ? 1 : -1), h = W.hint(e);
          this.v(h, n, 0, 0, 0, 0, e, 0, opt.mat ?? MAT.BLADE);
          for (let j = 0; j <= nk; j++) this.v(W.pt(e, j / nk), n, 0, 0, 0, 0, e, 0, opt.mat ?? MAT.BLADE);
          for (let j = 0; j < nk; j++) this.tri(b, b + 1 + j, b + 2 + j);
        }
      }
    });
  }

  finish(meta = {}) {
    return {
      ...meta, parts: this.parts, panels: this.panels, cg: this.cg,
      position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.uv), size: new Float32Array(this.sz),
      sa: new Float32Array(this.sa), mat: new Float32Array(this.m), part: new Float32Array(this.id), index: new Uint32Array(this.i)
    };
  }
}

export function spline(pts, step = .1) {
  if (pts.length < 3) {
    const l = V.len(V.sub(pts[1], pts[0])), n = max(1, ceil(l / (step * 4)));
    return Array.from({ length: n + 1 }, (_, i) => V.mix(pts[0], pts[1], i / n));
  }
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i], p2 = pts[i + 1], p0 = pts[i - 1] || V.sub(V.mul(p1, 2), p2), p3 = pts[i + 2] || V.sub(V.mul(p2, 2), p1);
    const n = max(1, ceil(V.len(V.sub(p2, p1)) / step));
    for (let j = 0; j < n; j++) {
      const t = j / n, a = t * t, b = a * t;
      out.push([0, 1, 2].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * a + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * b)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const range = (a, b, step) => {
  const n = max(1, round((b - a) / step));
  return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
};
