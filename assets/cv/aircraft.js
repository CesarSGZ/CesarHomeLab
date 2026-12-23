// Every aircraft on the site and in the film is written here as code.
// The shapes are a personal reading of public pictures and public dimensions:
// illustration, not engineering data.

import { Builder, Loft, Wing, MAT, V, TAU, range } from './geometry.js';

const { sin, cos, PI, abs, max, min } = Math;
const CHORD = [1, .72, .45, .16];
const wrap = (cols, c = .055) => {
  const half = [c, ...cols.filter(v => v > c)], out = [-c, ...half];
  for (const v of [...half].reverse()) if (v < .5) out.push(1 - v);
  return out.filter((v, i) => i === 0 || v - out[i - 1] > .012 || v < 0).filter(v => v <= 1 - c + 1e-9);
};
const inside = (L, s, a, d) => { const p = L.pt(s, a), h = L.hint(s); return V.mad(p, V.norm(V.sub(h, p)), d); };
const both = fn => { for (const m of [1, -1]) fn(m); };

// Skin, ribs and spars of a wing, a tail or a fin.
function lifting(b, W, o = {}) {
  const { step = 1, th = .016, gap = .0032, mat = MAT.PAINT, chord = CHORD, ribs = step * .5, spars = [.16, .7], e0 = 0, meta, structure = true, matFn, joinU = .3, res } = o;
  const ks = [...chord.map(x => Wing.k(x, false)), ...[...chord].reverse().map(x => Wing.k(x, true))];
  const es = range(e0, 1, step / W.span);
  b.skin(W, es, ks, { joinU, joinV: 0, def: { th, gap, mat, meta, res }, mat: matFn });
  if (!structure) return;
  const n0 = b.parts.length;
  for (const e of range(e0 + .004, .975, ribs / W.span)) b.rib(W, e, { d: th + .004 });
  for (const x of spars) b.spar(W, x, e0, .97, { d: th + .003 });
  if (meta) for (let i = n0; i < b.parts.length; i++) Object.assign(b.parts[i], meta);
}

function propeller(b, hub, { r = 1.4, blades = 6, group = 0, dir = 1, chord = .23 } = {}) {
  const spin = { o: hub, g: group };
  b.lathe([[-.46, 0], [-.45, .035], [-.4, .08], [-.3, .135], [-.16, .18], [.02, .2], [.03, .19]], { o: hub, mat: MAT.PAINT, layer: 'power', spin, name: 'spinner', out: [0, 0, -1], meta: { ax: -3 }, crease: .5 });
  for (let i = 0; i < blades; i++) {
    const t = TAU * i / blades + .2, c = cos(t), s = sin(t);
    const map = p => [hub[0] + p[0] * c - p[1] * s, hub[1] + p[0] * s + p[1] * c, hub[2] + p[2]];
    const W = new Wing([
      [.13, 0, -.05, .1, .7, 0, .5], [.24, 0, -.055, .13, .34, 0, .62], [r * .32, 0, -.07, chord * .85, .15, .03, .8],
      [r * .6, 0, -.075, chord, .09, .03, 1.02], [r * .85, 0, -.065, chord * .8, .07, .02, 1.17], [r * .97, 0, -.05, chord * .52, .06, .01, 1.23], [r, 0, -.03, chord * .2, .05, 0, 1.25]
    ], { up: [0, dir, 0], smooth: true, map });
    b.foil(W, { mat: MAT.BLADE, spin, normal: [0, 0, -1], long: [c, s, 0], out: [c, s, 0], nu: 16 * b.q + 4, name: 'blade', meta: { ax: -2.4 } });
  }
}

function turboprop(b, o) {
  const at = (x, y, z) => [o[0] + x, o[1] + y, o[2] + z], L = (p, mat, ax, name) => b.lathe(p, { o, mat, out: [0, 0, 1], meta: { ax }, name });
  L([[-.12, 0], [-.12, .065], [.03, .065], [.03, .1]], MAT.ALU, -1.6, 'shaft');
  L([[.02, .1], [.05, .19], [.1, .235], [.24, .245], [.245, .275], [.27, .275], [.275, .22], [.38, .2]], MAT.ALU, -1.05, 'gearbox');
  L([[.38, .2], [.4, .25], [.42, .25], [.425, .22], [.6, .235], [.605, .265], [.63, .265], [.635, .2]], MAT.HOT, -.45, 'power turbine');
  L([[.635, .2], [.66, .235], [.92, .25], [.925, .28], [.95, .28], [.955, .22]], MAT.STEEL, .15, 'combustor');
  L([[.955, .22], [1.0, .2], [1.2, .185], [1.205, .215], [1.225, .215], [1.23, .18], [1.42, .165]], MAT.STEEL, .8, 'compressor');
  L([[1.42, .165], [1.43, .2], [1.45, .2], [1.455, .14], [1.6, .12], [1.61, 0]], MAT.ALU, 1.4, 'accessories');
  both(m => b.tube([at(m * .2, .06, .5), at(m * .33, .1, .54), at(m * .42, .13, .68), at(m * .47, .14, .86)], .072, { mat: MAT.HOT, layer: 'power', out: [m, .3, 0], name: 'exhaust', seg: 8 * b.q + 6 }));
  for (let i = 0; i < 7; i++) {
    const t = i / 7 * TAU + .35, c = cos(t), s = sin(t), r = .262;
    b.tube([at(c * .24, s * .24, .3), at(c * (r + .03), s * (r + .03), .46), at(c * (r + .02), s * (r + .02), .8), at(c * .22, s * .22, 1.12), at(c * .17, s * .17, 1.38)], i % 3 ? .009 : .014, { mat: i % 2 ? MAT.STEEL : MAT.COPPER, layer: 'power', out: [c, s, 0], name: 'pipe' });
  }
  for (const [x, y, z, w, h, l] of [[.17, -.2, .74, .12, .1, .22], [-.19, -.18, .8, .11, .09, .16], [0, .25, 1.12, .14, .07, .2], [.05, -.24, 1.12, .16, .09, .16]]) {
    b.box(at(x, y, z), [w, h, l], { layer: 'power', out: [x, y, 0], name: 'engine unit' });
  }
  for (let i = 0; i < 4; i++) {
    const t = i / 4 * TAU + PI / 4, c = cos(t), s = sin(t);
    b.tube([at(c * .24, s * .24, .26), at(c * .3, s * .3, 1.5)], .013, { mat: MAT.PRIMER, layer: 'power', out: [c, s, 0], name: 'mount' });
  }
}

function dish(b, o, dirv, r, { layer = 'data', mat = MAT.WHITE } = {}) {
  const z = V.norm(dirv), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), basis = [x, y, z], pr = [];
  for (let i = 0; i <= 9; i++) { const f = i / 9; pr.push([f * f * r * .34, max(.004, f * r)]); }
  const back = [...pr].reverse().map(([a, c]) => [a - .016, c]);
  b.lathe([...pr, ...back], { o, basis, mat, layer, out: dirv, name: 'antenna', crease: .6 });
  b.lathe([[r * .52, 0], [r * .52, .04], [r * .62, .055], [r * .66, .03], [r * .66, 0]], { o, basis, mat: MAT.GOLD, layer, out: dirv, name: 'feed' });
  for (let i = 0; i < 3; i++) {
    const t = i / 3 * TAU + .5, p = V.add(V.mul(x, cos(t) * r * .86), V.mul(y, sin(t) * r * .86));
    b.tube([V.add(V.add(o, p), V.mul(z, r * .26)), V.add(o, V.mul(z, r * .56))], .007, { mat: MAT.ALU, layer, name: 'strut', out: dirv });
  }
}

// Rows of equipment boxes with connectors facing the aisle.
function rack(b, s0, s1, shelf, { x = .33, size = [.24, .19], seed = 0, gap = .035, out } = {}) {
  let s = s0, i = seed;
  while (s < s1 - .12) {
    const l = min(s1 - s, .2 + b.r() * .24), h = size[1] * (.78 + b.r() * .3);
    both(m => {
      const c = [m * x, shelf + h / 2, s + l / 2];
      b.box(c, [size[0], h, l], { name: 'computer', out: out || [m, .25, 0], meta: { lru: i } });
      const n = 2 + (i % 2);
      for (let k = 0; k < n; k++) {
        const z = s + l * (k + .7) / (n + .4);
        b.lathe([[0, .021], [.03, .021], [.03, .013], [.055, .013]], { o: [m * (x - size[0] / 2), shelf + h * .62, z], basis: [[0, 1, 0], [0, 0, m], [-m, 0, 0]], mat: MAT.GOLD, layer: 'data', seg: 10, out: out || [m, .25, 0], name: 'connector' });
      }
      i++;
    });
    s += l + gap;
  }
  both(m => b.box([m * x, shelf - .012, (s0 + s1) / 2], [size[0] + .05, .014, s1 - s0 + .06], { mat: MAT.ALU, layer: 'structure', bevel: .003, name: 'shelf', out: [m, 0, 0] }));
}

export function eurodrone({ q = 1, interior = true } = {}) {
  const b = new Builder({ q, cg: 7.7, seed: 21 });
  const body = new Loft([
    [0, -.17, .006, .006, .006, 2, 2], [.05, -.165, .19, .19, .15, 2, 2], [.22, -.14, .38, .42, .29, 2, 2.1], [.65, -.06, .55, .74, .43, 2.05, 2.3],
    [1.5, 0, .67, 1.0, .54, 2.1, 2.6], [2.6, 0, .71, 1.09, .59, 2.15, 2.9], [3.7, 0, .7, .98, .61, 2.25, 3.1], [4.9, 0, .67, .8, .61, 2.6, 3.1], [6.4, 0, .64, .68, .6, 2.9, 3.1],
    [8.6, .02, .62, .64, .57, 2.9, 3], [10.6, .08, .54, .58, .46, 2.7, 2.8], [12.4, .2, .38, .47, .3, 2.4, 2.4], [14, .34, .2, .33, .17, 2.1, 2.1], [15.2, .42, .07, .16, .08, 2, 2], [15.5, .44, .012, .03, .02, 2, 2]
  ]);
  b.skin(body, [0, .9, 2.4, 4.2], [-.2, 0, .2], { joinU: 0, joinV: 0, def: { th: .02, mat: MAT.RADOME, inner: MAT.ALU, gap: .003, name: 'radome' } });
  b.skin(body, [.0, .45, 1.05, 1.7, 2.35, 3, 3.6, 4.2], [.2, .29, .38, .46, .54, .62, .71, .8], { joinU: .2, def: { th: .018 } });
  const vs = [-.055, .055, .15, .25, .35, .44, .56, .65, .75, .85, .945];
  b.skin(body, range(4.2, 14.9, .6), vs, { def: { th: .018 }, keepU: [] });
  b.solid(body, 14.9, 15.5, { mat: MAT.PAINT, layer: 'skin', name: 'tail cone', out: [0, 0, 1] });

  const wings = [1, -1].map(m => new Wing([
    [.5, -.4, 6.7, 1.9, .165, .03, -.03], [5.6, -.24, 6.8, 1.74, .15, .03, -.02], [9.8, -.08, 6.92, 1.36, .14, .03, 0], [12.4, .02, 7.03, .97, .13, .025, .01], [13.5, .065, 7.14, .68, .12, .02, .01], [13.86, .08, 7.3, .42, .1, 0, .01], [13.98, .085, 7.46, .16, .08, 0, .01]
  ], { mirror: m }));
  wings.forEach(W => lifting(b, W, { step: 1.05, ribs: .52 }));

  const fin = new Wing([[0, .52, 12.15, 2.85, .11, 0, 0], [0, 1.2, 12.75, 2.45, .11, 0, 0], [0, 3.62, 14.2, 1.62, .11, 0, 0]], { up: [1, 0, 0] });
  lifting(b, fin, { step: .75, ribs: .4, e0: .06 });
  both(m => lifting(b, new Wing([[.02, 3.66, 14.22, 1.6, .1, 0, 0], [.4, 3.67, 14.3, 1.5, .1, 0, 0], [2.75, 3.7, 14.86, 1.02, .1, 0, 0], [3.0, 3.7, 15.04, .72, .08, 0, 0]], { mirror: m }), { step: .75, ribs: .42 }));
  b.solid(new Loft([[13.95, 3.66, .01, .01, .01, 2, 2], [14.15, 3.66, .09, .1, .09, 2, 2], [15.0, 3.66, .11, .12, .11, 2, 2], [15.9, 3.67, .02, .02, .02, 2, 2]]), 13.96, 15.88, { mat: MAT.PAINT, layer: 'skin', name: 'bullet', out: [0, 1, 0] });

  both(m => {
    const o = [m * 2.15, .7, 10.34];
    lifting(b, new Wing([[.3, .52, 10.62, 1.12, .17, 0, 0], [2.0, .66, 10.66, 1.06, .17, 0, 0]], { mirror: m }), { step: .6, ribs: .42, spars: [.2, .68] });
    const nac = new Loft([[10.12, .7, .2, .2, .2, 2, 2], [10.3, .7, .275, .28, .3, 2, 2], [10.7, .7, .36, .37, .42, 2, 2.1], [11.2, .7, .39, .39, .43, 2, 2.1], [11.8, .7, .36, .36, .38, 2, 2], [12.4, .7, .24, .24, .25, 2, 2], [12.95, .7, .07, .08, .08, 2, 2], [13.02, .7, .01, .01, .01, 2, 2]], { x: m * 2.15 });
    b.skin(nac, [10.12, 10.62, 11.15, 11.7, 12.25, 13.0], [-.0625, .0625, .1875, .3125, .4375, .5625, .6875, .8125, .9375], { joinU: .12, joinV: .12, def: { th: .014, layer: 'skin', name: 'cowl', meta: { cowl: m } } });
    const scoop = new Loft([[10.34, .26, .15, .07, .1, 2.4, 2.6], [10.5, .25, .17, .09, .12, 2.4, 2.6], [11, .31, .16, .1, .12, 2.2, 2.4], [11.5, .42, .06, .05, .06, 2, 2]], { x: m * 2.15 });
    b.skin(scoop, [10.34, 11.5], [0, .25, .5, .75, 1], { joinU: 0, joinV: 0, def: { th: .02, meta: { cowl: m }, name: 'inlet' } });
    b.solid(scoop, 10.5, 11.2, { inset: .03, mat: MAT.DARK, layer: 'power', name: 'duct', meta: { cowl: m } });
    propeller(b, [m * 2.15, .7, 10.02], { group: m > 0 ? 0 : 1, dir: m });
    if (interior) {
      const n0 = b.parts.length;
      turboprop(b, [m * 2.15, .7, 10.3]);
      for (const s of [10.6, 11.1, 11.95, 12.4]) b.frame(nac, s, { d0: .02, d1: .06, th: .014, flange: .035 });
      b.bulkhead(nac, 11.98, { d: .02, mat: MAT.STEEL });
      b.tube([[m * .42, .1, 10.4], [m * .7, .5, 10.8], [m * 1.4, .6, 10.84], [m * 1.86, .66, 10.9], [m * 1.95, .52, 11.1], [m * 2.12, .44, 11.4]], .02, { from: 10.4, name: 'engine harness' });
      for (let i = n0; i < b.parts.length; i++) b.parts[i].eng = m;
    }
  });

  b.lathe([[0, .001], [.03, .12], [.1, .2], [.2, .255], [.3, .265], [.42, .23], [.5, .16], [.53, .001]], { o: [0, -.5, 1.75], basis: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], mat: MAT.BLACK, layer: 'data', out: [0, -1, 0], name: 'EO/IR turret', crease: .4 });
  for (const [x, y, r] of [[.07, -.8, .085], [-.09, -.76, .055], [-.06, -.9, .04]]) {
    b.lathe([[0, r], [.022, r], [.022, r * .8], [.01, 0]], { o: [x, y, 1.75 - .235], basis: [[1, 0, 0], [0, 1, 0], [0, 0, -1]], mat: [MAT.STEEL, MAT.STEEL, MAT.GLASS], layer: 'data', out: [0, -1, 0], name: 'lens' });
  }
  b.solid(new Loft([[5.0, -.62, .02, .02, .02, 2, 2], [5.3, -.62, .3, .1, .2, 2, 2], [6.1, -.62, .42, .1, .31, 2, 2.1], [6.9, -.62, .3, .1, .2, 2, 2], [7.3, -.62, .02, .02, .02, 2, 2]]), 5.02, 7.28, { mat: MAT.RADOME, layer: 'data', name: 'radar', out: [0, -1, 0] });
  for (const [s, h] of [[7.3, .2], [9.1, .16], [11.3, .18]]) {
    const y = body.at(s).y + body.at(s).t;
    b.foil(new Wing([[0, y - .03, s, .26, .12, 0, 0], [0, y + h, s + .12, .13, .1, 0, 0]], { up: [1, 0, 0] }), { mat: MAT.PAINT, layer: 'data', kind: 'antenna', out: [0, 1, 0], long: [0, 0, 1], normal: [1, 0, 0], nu: 3, cap: true, name: 'antenna' });
  }
  if (!interior) return b.finish({ name: 'Eurodrone', length: 15.9, span: 28, height: 4.4 });

  for (const s of [.7, 1.2, 1.7, 2.2, 2.7, 3.2, 3.7]) b.frame(body, s, { a0: .21, a1: .79, d1: .1 });
  for (const s of range(4.24, 14.7, .5)) b.frame(body, s, { d1: s > 12 ? .08 : .12 });
  for (const a of [.0, .07, .14, .2, .3, .36, .42]) for (const m of a ? [a, 1 - a] : [a]) b.stringer(body, m, 4.25, a > .3 ? 12.6 : 14.4);
  for (const a of [.27, .34, .42, .5, .58, .66, .73]) b.stringer(body, a, .7, 4.2);
  b.bulkhead(body, 6.62); b.bulkhead(body, 9.05); b.bulkhead(body, 4.22);
  b.box([0, -.16, 2.5], [1.16, .02, 3.1], { mat: MAT.ALU, layer: 'structure', bevel: .004, name: 'deck', out: [0, -1, 0] });
  b.box([0, -.4, 7.7], [1.1, .1, 1.5], { mat: MAT.PRIMER, layer: 'structure', name: 'wing box', out: [0, -1, 0] });

  dish(b, [0, .3, 2.3], [0, .78, -.62], .5);
  b.lathe([[0, .2], [.05, .2], [.06, .1], [.32, .07], [.34, .12], [.4, .12]], { o: [0, -.14, 2.4], basis: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], mat: MAT.ALU, layer: 'data', name: 'gimbal' });
  rack(b, 4.4, 6.5, -.34, { x: .36, size: [.27, .22] });
  rack(b, 4.4, 6.5, .06, { x: .37, size: [.25, .22], seed: 20 });
  rack(b, .95, 1.6, -.13, { x: .24, size: [.2, .15], seed: 40 });
  rack(b, 3.1, 4.05, -.13, { x: .36, size: [.24, .2], seed: 50 });
  const tank = new Loft([[6.75, .1, .42, .36, .3, 3, 3], [8.95, .12, .4, .34, .28, 3, 3]]);
  b.solid(tank, 6.75, 8.95, { name: 'fuel tank', out: [0, 1, 0] });
  b.solid(new Loft([[9.2, .14, .38, .3, .3, 3, 3], [10.5, .16, .32, .28, .24, 3, 3]]), 9.2, 10.5, { name: 'fuel tank', out: [0, 1, 0] });
  rack(b, 10.75, 11.9, .02, { x: .22, size: [.2, .16], seed: 70 });

  both(m => {
    const a = m > 0 ? .285 : .715, a2 = m > 0 ? .2 : .8, trunk = (s0, s1, k, d, r) => b.tube(range(s0, s1, .8).map((s, i) => V.add(inside(body, s, k, d), [0, i % 2 ? .02 : -.02, 0])), r, { from: s0, name: 'data bus' });
    trunk(1.1, 14.2, a, .17, .021);
    trunk(3.6, 12.4, a2, .15, .016);
    b.tube([[m * .08, -.45, 1.75], [m * .2, -.3, 1.95], [m * .42, -.1, 2.2], inside(body, 2.6, a, .17)], .014, { from: 1.75, name: 'sensor line' });
    b.tube([[m * .06, .2, 2.42], [m * .2, .0, 2.6], [m * .42, -.08, 2.9], inside(body, 3.3, a, .17)], .014, { from: 2.4, name: 'satcom line' });
    const W = wings[m > 0 ? 0 : 1];
    b.tube([inside(body, 6.5, a, .17), [m * .5, -.34, 6.85], ...range(.04, .95, .1).map(e => W.at(e, .24, .1))], .015, { from: 6.5, name: 'wing bus' });
    b.tube([[m * .05, .5, 12.6], fin.at(.2, .3, 0), fin.at(.6, .32, 0), fin.at(.94, .34, 0), [m * .5, 3.68, 14.9], [m * 1.5, 3.68, 15.0], [m * 2.6, 3.7, 15.12]], .011, { from: 12.6, name: 'tail bus' });
    for (const s of [4.6, 5.05, 5.5, 5.95, 6.35]) for (const y of [-.2, .2]) b.tube([[m * .22, y, s], [m * .17, y + .02, s + .02], [m * .16, y - .1, s + .06], [m * .3, -.36, s + .1], inside(body, s + .15, a, .17)], .009, { from: s, name: 'lead' });
  });
  return b.finish({ name: 'Eurodrone', length: 15.9, span: 28, height: 4.4 });
}

export function tornado({ q = 1, interior = true } = {}) {
  const b = new Builder({ q, cg: 8.9, seed: 5 });
  const body = new Loft([
    [0, -.24, .006, .006, .006, 2, 2], [.08, -.24, .045, .045, .045, 2, 2], [.6, -.21, .19, .18, .19, 2, 2], [1.4, -.15, .36, .34, .37, 2, 2], [2.3, -.08, .52, .48, .55, 2.05, 2.1],
    [3.2, 0, .62, .56, .68, 2.3, 2.5], [4.4, .03, .69, .62, .78, 2.7, 3.2], [5.8, .04, .77, .72, .82, 3, 4], [7, .04, 1.0, .86, .83, 3.4, 4.6], [8.4, .04, 1.36, .9, .83, 3.8, 5],
    [10.4, .05, 1.42, .88, .82, 3.8, 5], [12.4, .08, 1.32, .8, .76, 3.5, 4.4], [14.2, .12, 1.14, .68, .66, 3, 3.6], [15.5, .14, .98, .52, .54, 2.8, 3], [15.8, .14, .92, .46, .48, 2.8, 3]
  ]);
  b.skin(body, [0, 1.1, 2.3], [-.125, .125, .375, .625, .875], { joinU: 0, joinV: 0, def: { th: .018, mat: MAT.RADOME, inner: MAT.ALU, name: 'radome' } });
  const cock = (s, a) => s > 3.1 && s < 6.75 && (a < .135 || a > .865);
  b.skin(body, [2.3, 2.7, 3.1, 3.7, 4.3, 4.9, 5.5, 6.1, 6.75, 7.4, 8, 8.6, 9.2, 9.8, 10.4, 11, 11.6, 12.2, 12.8, 13.4, 14, 14.6, 15.2, 15.8], [-.045, .045, .135, .2, .27, .34, .42, .5, .58, .66, .73, .8, .865, .955], { skip: cock, def: { th: .018 }, joinU: .3 });

  const canopy = new Loft([[3.0, .46, .3, .02, .02, 2, 2], [3.4, .5, .4, .24, .02, 2, 2], [3.95, .54, .47, .5, .02, 2.1, 2], [4.6, .56, .49, .62, .02, 2.1, 2], [5.4, .58, .48, .62, .02, 2.1, 2], [6.2, .6, .44, .5, .02, 2.1, 2], [6.9, .64, .36, .3, .02, 2.1, 2]]);
  for (const [s0, s1] of [[3.02, 3.9], [3.96, 5.2], [5.26, 6.6]]) b.panel({ S: canopy, u0: s0, u1: s1, v0: -.245, v1: .245, th: .012, mat: MAT.GLASS, inner: MAT.GLASS, layer: 'glass', gap: .009, name: 'canopy', nv: 16 });
  for (const s of [3.93, 5.23, 6.62]) b.frame(canopy, s, { a0: -.25, a1: .25, d0: -.004, d1: .045, th: .05, flange: .05, mat: MAT.PAINT, layer: 'skin', name: 'canopy bow' });
  b.solid(new Loft([[6.6, .74, .37, .28, .1, 2.2, 2], [8, .82, .3, .3, .1, 2.2, 2], [10, .86, .24, .26, .1, 2.2, 2], [12.5, .82, .2, .22, .1, 2.2, 2], [14.6, .7, .1, .1, .1, 2, 2]]), 6.6, 14.6, { mat: MAT.PAINT, layer: 'skin', name: 'spine', out: [0, 1, 0] });

  both(m => {
    const rake = (p, s) => [p[0], p[1], s - (p[1] - .1) * .62 * max(0, min(1, (8.2 - s) / 2.2))];
    const duct = new Loft([[6.2, .12, .36, .62, .62, 6, 6], [7.2, .12, .4, .66, .66, 6, 6], [8.6, .1, .44, .7, .7, 5, 6], [10.2, .08, .3, .66, .7, 4, 5]], { x: m * 1.16, map: rake });
    b.skin(duct, [6.2, 6.9, 7.6, 8.4, 10.2], [-.1, .1, .25, .4, .6, .75, .9], { joinU: .1, joinV: 0, def: { th: .035, gap: .004, name: 'intake' } });
    b.solid(duct, 6.5, 8.6, { inset: .045, mat: MAT.DARK, layer: 'power', name: 'duct', inside: true, caps: false });
    b.box([m * 1.16, .1, 8.5], [.8, 1.3, .02], { mat: MAT.DARK, layer: 'power', bevel: .002, name: 'duct end' });
    lifting(b, new Wing([[.9, .5, 7.0, 4.4, .06, 0, 0], [1.6, .5, 7.9, 3.4, .065, 0, 0], [2.1, .5, 8.55, 2.6, .07, 0, 0]], { mirror: m }), { step: .6, structure: false, chord: [1, .6, .25], name: 'glove' });
    const o = [m * 1.95, .5, 9.55], swing = { o: [o[0], o[1], o[2] - b.cg], m };
    const W = new Wing([[1.5, .47, 8.75, 2.55, .085, .01, 0], [2.2, .47, 9.02, 2.35, .085, .012, 0], [4.6, .47, 10.05, 1.75, .085, .015, .01], [6.5, .47, 10.9, 1.24, .08, .012, .02], [6.85, .47, 11.12, 1.02, .07, .01, .02], [6.95, .47, 11.36, .7, .05, 0, .02]], { mirror: m });
    lifting(b, W, { step: .8, ribs: .5, meta: { swing } });
    const st = new Wing([[1.0, .02, 12.35, 3.35, .05, 0, 0], [1.3, .02, 12.65, 3.15, .05, 0, 0], [3.3, .02, 14.85, 1.62, .045, 0, 0], [3.45, .02, 15.12, 1.2, .035, 0, 0]], { mirror: m });
    lifting(b, st, { step: .75, ribs: .5, spars: [.2, .6], chord: [1, .6, .2] });
    const e = [m * .5, .13, 0];
    b.lathe([[15.45, .45], [15.7, .46], [16.1, .41], [16.32, .385], [16.32, .355], [15.9, .37], [15.4, .36]], { o: e, mat: [MAT.STEEL, MAT.HOT, MAT.HOT, MAT.HOT, MAT.DARK, MAT.DARK], name: 'nozzle', out: [0, 0, 1], meta: { ax: 2.2, eng: m }, crease: .5, seg: 30 * q + 10 });
    b.lathe([[15.0, .355], [15.42, .36]], { o: e, mat: MAT.DARK, name: 'reheat duct', out: [0, 0, 1], meta: { ax: 1.6, eng: m } });
    b.lathe([[15.05, 0], [15.05, .34]], { o: e, mat: MAT.GLOW, name: 'reheat', out: [0, 0, 1], meta: { ax: 1.6, eng: m, flame: 1 } });
    if (interior) {
      const E = (p, mat, ax, name) => b.lathe(p, { o: e, mat, out: [0, 0, 1], meta: { ax, eng: m }, name });
      E([[10.1, 0], [10.1, .33], [10.14, .37], [10.18, .37], [10.2, .34], [10.9, .35], [10.92, .39], [10.96, .39]], MAT.ALU, -1.6, 'fan');
      E([[10.96, .36], [11.4, .31], [11.42, .35], [11.46, .35], [11.48, .29], [12.2, .28]], MAT.STEEL, -.8, 'compressor');
      E([[12.2, .28], [12.22, .33], [12.7, .34], [12.72, .38], [12.76, .38]], MAT.STEEL, 0, 'combustor');
      E([[12.76, .34], [13.2, .36], [13.22, .4], [13.26, .4]], MAT.HOT, .7, 'turbine');
      E([[13.26, .37], [14.1, .38], [14.12, .42], [14.16, .42], [14.18, .38], [15.0, .38]], MAT.HOT, 1.3, 'reheat pipe');
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU, c = cos(t) * .4, s = sin(t) * .4; b.tube([[e[0] + c * .9, e[1] + s * .9, 10.6], [e[0] + c, e[1] + s, 11.2], [e[0] + c * .92, e[1] + s * .92, 12.4], [e[0] + c, e[1] + s, 13.1]], .013, { mat: i % 2 ? MAT.STEEL : MAT.COPPER, layer: 'power', name: 'pipe', out: [c, s, 0], meta: { eng: m } }); }
    }
  });
  const fin = new Wing([[0, .82, 9.9, 5.1, .035, 0, 0], [0, 1.12, 11.05, 4.1, .055, 0, 0], [0, 3.55, 13.62, 1.98, .055, 0, 0], [0, 3.98, 14.1, 1.5, .05, 0, 0]], { up: [1, 0, 0] });
  lifting(b, fin, { step: .7, ribs: .5, chord: [1, .7, .4, .12], spars: [.18, .66], matFn: (e, k) => e > .93 ? MAT.RADOME : MAT.PAINT });
  b.tube([[0, -.24, .1], [0, -.24, -.95]], f => .022 * (1 - f * .6), { mat: MAT.STEEL, layer: 'skin', name: 'probe', out: [0, 0, -1], seg: 8 });
  if (!interior) return b.finish({ name: 'Tornado', length: 16.7, span: 13.9, height: 5.9 });

  for (const s of [2.4, 3.0, 3.6, 4.2, 4.8, 5.4, 6.0, 6.6]) b.frame(body, s, s > 3 && s < 6.7 ? { a0: .15, a1: .85 } : {});
  for (const s of range(7.1, 15.2, .54)) b.frame(body, s, { d1: .15 });
  for (const a of [.05, .16, .25, .34, .44]) for (const k of [a, 1 - a]) b.stringer(body, k, a < .14 ? 6.9 : 2.5, 15.1);
  b.bulkhead(body, 2.34); b.bulkhead(body, 7.05); b.bulkhead(body, 9.9);
  b.lathe([[0, 0], [0, .4], [.05, .4], [.07, .2], [.2, .12], [.3, .12]], { o: [0, -.1, 1.72], mat: [MAT.GOLD, MAT.ALU, MAT.ALU, MAT.BLACK, MAT.BLACK], layer: 'data', name: 'radar', out: [0, 0, -1] });
  b.lathe([[0, 0], [0, .16], [.03, .16], [.1, .08]], { o: [0, -.42, 1.95], mat: [MAT.GOLD, MAT.ALU, MAT.BLACK], layer: 'data', name: 'terrain radar', out: [0, 0, -1] });
  rack(b, 2.45, 3.2, -.3, { x: .27, size: [.24, .2], seed: 3 });
  for (const s of [4.35, 5.65]) {
    b.box([0, -.12, s + .22], [.46, .12, .5], { mat: MAT.BLACK, layer: 'structure', name: 'seat', bevel: .03 });
    b.box([0, .3, s + .5], [.42, .8, .13], { mat: MAT.BLACK, layer: 'structure', name: 'seat back', bevel: .04, basis: [[1, 0, 0], [0, .95, .31], [0, -.31, .95]] });
    b.box([0, .82, s + .62], [.26, .22, .14], { mat: MAT.BLACK, layer: 'structure', name: 'head box', bevel: .03 });
    b.box([0, .32, s - .42], [.9, .42, .06], { mat: MAT.BLACK, layer: 'data', name: 'instrument panel', out: [0, 1, 0] });
    for (const x of [-.24, 0, .24]) b.box([x, .36, s - .385], [.19, .19, .012], { mat: MAT.GLOW, layer: 'data', bevel: .002, name: 'display', meta: { screen: 1 }, out: [0, 1, 0] });
  }
  rack(b, 7.15, 9.7, -.55, { x: .42, size: [.3, .24], seed: 8 });
  b.solid(new Loft([[7.3, .2, .5, .5, .3, 3, 3], [9.8, .2, .55, .5, .3, 3, 3]]), 7.3, 9.75, { name: 'fuel tank', out: [0, 1, 0] });
  b.box([0, .42, 9.55], [3.7, .24, .7], { mat: MAT.STEEL, layer: 'structure', name: 'wing carry-through', bevel: .05, out: [0, 1, 0] });
  both(m => {
    const a = m > 0 ? .29 : .71;
    b.tube(range(1.95, 14.8, .8).map((s, i) => V.add(inside(body, s, a, .15 + (s < 2.4 ? .1 : 0)), [0, i % 2 ? .015 : -.015, 0])), .022, { from: 1.9, name: 'data bus' });
    b.tube([[m * .1, .16, 2.0], [m * .2, .1, 2.6], [m * .4, .0, 3.4], [m * .46, .1, 3.95], [m * .3, .24, 3.97]], .015, { from: 2, name: 'cockpit line' });
    b.tube([[m * .46, .0, 4.0], [m * .5, .02, 4.7], [m * .46, .12, 5.2], [m * .3, .24, 5.27]], .015, { from: 4, name: 'cockpit line' });
    b.tube([inside(body, 9.2, a, .15), [m * 1.7, .46, 9.5], [m * 2.4, .47, 9.75], [m * 4.6, .48, 10.7], [m * 6.5, .48, 11.4]], .013, { from: 9.2, name: 'wing bus', meta: { swing: { o: [m * 1.95, .5, 9.55 - b.cg], m } } });
    b.tube([[m * .05, .9, 11.0], fin.at(.25, .3, 0), fin.at(.6, .34, 0), fin.at(.95, .4, 0)], .012, { from: 11, name: 'fin bus' });
    b.tube([inside(body, 12.3, a, .15), [m * 1.4, .05, 13.2], [m * 2.2, .03, 14.4], [m * 3.1, .03, 15.3]], .011, { from: 12.3, name: 'tail bus' });
    b.tube([[m * .9, -.3, 10.4], [m * .84, -.12, 11.2], [m * .82, -.1, 12.6], [m * .86, -.04, 14.4]], .014, { from: 10.4, name: 'engine harness', meta: { eng: m } });
  });
  return b.finish({ name: 'Tornado', length: 16.7, span: 13.9, height: 5.9 });
}

export function ravenstorm({ q = 1, interior = true } = {}) {
  const b = new Builder({ q, cg: 6.9, seed: 9 });
  const body = new Loft([
    [0, 0, .012, .01, .012, 1.5, 1.6], [.1, 0, .13, .05, .08, 1.5, 1.6], [.5, .01, .42, .17, .24, 1.48, 1.65], [1.3, .02, .78, .35, .43, 1.5, 1.7], [2.5, .02, 1.04, .53, .57, 1.55, 1.75],
    [4, .02, 1.16, .63, .64, 1.6, 1.8], [5.6, .02, 1.18, .64, .65, 1.62, 1.8], [7.4, .02, 1.1, .6, .6, 1.68, 1.8], [9.4, .04, .9, .54, .48, 1.78, 1.8], [11.4, .08, .63, .42, .33, 1.88, 1.85], [12.7, .12, .45, .33, .23, 2, 2], [12.85, .12, .43, .32, .22, 2, 2]
  ]);
  const vs = [0, .09, .17, .25, .34, .43, .57, .66, .75, .83, .91, 1];
  b.skin(body, [0, .55, 1.15, 1.8, 2.5, 3.2, 3.9, 4.6, 5.3, 6, 6.7, 7.4, 8.1, 8.8, 9.5, 10.2, 10.9, 11.6, 12.2, 12.85], vs, { joinU: .34, joinV: .12, keepV: [.25, .75], def: { th: .018, gap: .0028 }, skip: (s, a) => s > 6.0 && s < 12.3 && (a < .15 || a > .85) });
  const hump = new Loft([
    [4.85, .34, .86, .84, .3, 3.3, 2], [5.02, .34, .92, .93, .3, 3.1, 2], [5.6, .34, .97, .99, .32, 2.8, 2], [6.6, .32, .96, .98, .32, 2.55, 2], [8.2, .28, .86, .85, .3, 2.4, 2], [10, .23, .67, .63, .28, 2.2, 2], [11.8, .18, .49, .44, .3, 2.1, 2], [12.85, .14, .42, .34, .24, 2, 2]
  ], { map: (p, s) => [p[0], p[1], s + max(0, min(1, (6.4 - s) / 1.5)) * (1.2 - p[1]) * .6] });
  b.skin(hump, [4.85, 5.35, 6.1, 6.9, 7.7, 8.5, 9.3, 10.1, 10.9, 11.7, 12.85], [-.27, -.18, -.09, 0, .09, .18, .27], { joinU: .25, def: { th: .03, gap: .0028, name: 'intake' } });
  b.solid(hump, 4.98, 7.2, { inset: .05, mat: MAT.DARK, layer: 'power', name: 'duct', inside: true, caps: false });
  b.bulkhead(hump, 7.15, { mat: MAT.DARK, layer: 'power', d: .05 });
  both(m => {
    lifting(b, new Wing([[.7, .02, 6.0, 1.95, .1, .01, 0], [1.05, .02, 6.35, 1.52, .1, .012, 0], [1.6, .02, 6.62, 1.36, .1, .015, 0], [4.75, .05, 7.95, .92, .1, .015, .02], [4.95, .05, 8.08, .74, .09, .01, .02], [5.0, .05, 8.22, .52, .06, 0, .02]], { mirror: m }), { step: .8, ribs: .45, gap: .0028 });
    const up = V.norm([-.74, .68, 0]);
    const T = new Wing([[.25, .32, 10.35, 1.75, .09, 0, 0], [.55, .62, 10.75, 1.35, .09, 0, 0], [1.98, 2.18, 12.05, .82, .085, 0, 0], [2.08, 2.29, 12.22, .6, .07, 0, 0]], { up, mirror: m });
    lifting(b, T, { step: .7, ribs: .45, gap: .0028 });
    if (interior) b.tube([[m * .3, .2, 10.4], ...[.1, .3, .55, .8, .96].map(e => T.at(e, .34, 0))], .01, { from: 10.6, name: 'tail bus' });
  });
  b.lathe([[12.72, .26], [12.85, .3], [13.02, .272], [13.02, .25], [12.7, .24], [12.2, .24]], { o: [0, .15, 0], mat: [MAT.HOT, MAT.HOT, MAT.HOT, MAT.DARK, MAT.DARK], name: 'nozzle', out: [0, 0, 1], meta: { ax: 2.2 }, crease: .5 });
  b.lathe([[12.2, 0], [12.2, .235]], { o: [0, .15, 0], mat: MAT.GLOW, name: 'reheat', out: [0, 0, 1], meta: { ax: 2, flame: 1 } });
  if (!interior) return b.finish({ name: 'Ravenstorm', length: 13, span: 10, height: 3 });

  for (const s of range(.8, 12.5, .5)) b.frame(body, s, { d1: s < 1.6 ? .08 : .13 });
  for (const s of range(7.3, 12.4, .56)) b.frame(hump, s, { a0: -.25, a1: .25, d0: .035, d1: .1 });
  for (const a of [.1, .19, .32, .42]) for (const k of [a, 1 - a]) b.stringer(body, k, 1.2, a < .15 ? 6 : 12.2);
  b.bulkhead(body, 1.9); b.bulkhead(body, 6.1);
  b.lathe([[0, 0], [0, .27], [.04, .27], [.06, .16], [.24, .13]], { o: [0, .0, 1.62], mat: [MAT.GOLD, MAT.ALU, MAT.ALU, MAT.BLACK], layer: 'data', name: 'radar', out: [0, 0, -1] });
  rack(b, 2.1, 4.9, -.28, { x: .42, size: [.34, .22], seed: 4 });
  rack(b, 2.6, 4.7, .06, { x: .3, size: [.28, .2], seed: 30, out: [0, 1, 0] });
  b.solid(new Loft([[6.25, -.2, .62, .18, .22, 3, 2.4], [9.2, -.16, .5, .18, .18, 3, 2.4]]), 6.25, 9.2, { name: 'fuel tank', out: [0, -1, 0] });
  const E = (p, mat, ax, name) => b.lathe(p, { o: [0, .32, 0], mat, out: [0, 0, 1], meta: { ax }, name });
  E([[7.3, 0], [7.3, .33], [7.34, .37], [7.38, .37], [7.4, .34], [8.1, .33], [8.12, .37], [8.16, .37]], MAT.ALU, -1.5, 'fan');
  E([[8.16, .33], [8.7, .28], [8.72, .32], [8.76, .32], [8.78, .28], [9.4, .28]], MAT.STEEL, -.7, 'compressor');
  E([[9.4, .28], [9.42, .32], [9.9, .32], [9.92, .35], [9.96, .35]], MAT.STEEL, 0, 'combustor');
  E([[9.96, .31], [10.5, .31], [10.52, .34], [10.56, .34], [10.6, .29], [12.2, .27]], MAT.HOT, .8, 'turbine');
  both(m => {
    const a = m > 0 ? .3 : .7;
    b.tube(range(1.3, 12, .8).map((s, i) => V.add(inside(body, s, a, .2), [0, i % 2 ? .015 : -.015, 0])), .019, { from: 1.3, name: 'data bus' });
    b.tube([[m * .1, .02, 1.5], [m * .24, -.02, 1.9], [m * .3, -.1, 2.3], [m * .26, -.12, 3.2], [m * .24, -.1, 4.4], [m * .4, -.2, 5.2], inside(body, 5.8, a, .2)], .014, { from: 1.5, name: 'mission bus' });
    b.tube([inside(body, 6.5, a, .2), [m * 1.1, .03, 6.85], [m * 2.6, .04, 7.5], [m * 4.7, .06, 8.35]], .013, { from: 6.5, name: 'wing bus' });
    b.tube([[m * .36, .1, 7.5], [m * .4, .26, 8.2], [m * .36, .22, 9.6], [m * .34, .2, 11.6]], .013, { from: 7.5, name: 'engine harness' });
    for (const s of [2.5, 3.1, 3.7, 4.3]) b.tube([[m * .25, -.18, s], [m * .2, -.2, s + .04], [m * .3, -.32, s + .08], inside(body, s + .14, a, .2)], .009, { from: s, name: 'lead' });
  });
  return b.finish({ name: 'Ravenstorm', length: 13, span: 10, height: 3 });
}

export function tanker({ q = 1 } = {}) {
  const b = new Builder({ q, cg: 27.5, seed: 3 });
  const R = 2.82, body = new Loft([
    [0, -.75, .02, .02, .02, 2, 2], [.25, -.74, .62, .52, .56, 2, 2], [1.1, -.62, 1.36, 1.1, 1.24, 2, 2], [2.4, -.4, 1.98, 1.95, 1.85, 2, 2], [3.6, -.2, 2.36, 2.48, 2.24, 2, 2], [5.4, -.05, 2.67, 2.76, 2.62, 2, 2], [7.6, 0, R, R, R, 2, 2],
    [38, 0, R, R, R, 2, 2], [43, .22, 2.66, 2.6, 2.48, 2, 2], [48, .72, 2.14, 2.1, 1.92, 2, 2], [53, 1.32, 1.34, 1.42, 1.2, 2, 2], [57, 1.78, .62, .72, .58, 2, 2], [58.6, 1.94, .28, .3, .28, 2, 2], [58.8, 1.95, .02, .02, .02, 2, 2]
  ]);
  const res = .9 / q;
  b.skin(body, [0, 1.1, 2.4, 3.6, 5.4, 7.6, ...range(7.6, 44, 2.65).slice(1), 46.6, 49.2, 52, 55, 58.8], [-.06, .06, .16, .25, .34, .44, .56, .66, .75, .84, .94], { joinU: .3, joinV: .1, def: { th: .05, gap: .009, res } });
  b.solid(new Loft([[16.5, -1.9, .1, .1, .1, 3, 3], [18.5, -1.75, 2.5, .8, 1.36, 3, 3], [22, -1.7, 3.05, 1.1, 1.62, 3.2, 3.2], [29, -1.7, 3.05, 1.1, 1.62, 3.2, 3.2], [33.5, -1.75, 2.4, .8, 1.25, 3, 3], [36.5, -1.9, .1, .1, .1, 3, 3]]), 16.6, 36.4, { mat: MAT.PAINT, layer: 'skin', name: 'fairing' });
  const wing = m => new Wing([
    [2.2, -1.5, 18.9, 11.6, .14, .015, -.02], [9.6, -.75, 23.9, 7.6, .12, .02, -.01], [18, .35, 29.0, 5.1, .11, .02, .01], [26.5, 1.75, 34.2, 3.0, .1, .015, .03], [28.6, 2.2, 35.5, 2.5, .1, .01, .03], [29.3, 2.36, 36.0, 2.2, .1, .005, .03]
  ], { mirror: m });
  both(m => {
    lifting(b, wing(m), { step: 2.6, structure: false, th: .05, gap: .009, chord: [1, .74, .45, .14], res });
    lifting(b, new Wing([[.5, .95, 48.9, 6.2, .1, 0, 0], [9.4, 1.95, 54.9, 2.3, .09, 0, 0], [9.7, 2.0, 55.4, 1.6, .07, 0, 0]], { mirror: m }), { step: 2.2, structure: false, th: .04, gap: .009, chord: [1, .7, .2], res });
    b.foil(new Wing([[29.2, 2.3, 35.95, 2.24, .1, 0, 0], [29.62, 2.62, 36.25, 2.0, .09, 0, 0], [29.86, 3.2, 36.75, 1.6, .08, 0, 0], [30.12, 4.5, 37.75, .86, .08, 0, 0]], { up: [-.92, .4, 0], mirror: m }), { mat: MAT.PAINT, layer: 'skin', kind: 'winglet', normal: [m, 0, 0], long: [0, 1, 0], name: 'winglet', nu: 10, cap: true });
    const o = [m * 9.4, -2.75, 16.9];
    b.lathe([[0, 1.36], [.1, 1.5], [.5, 1.64], [1.6, 1.76], [3, 1.72], [4.4, 1.46], [4.4, 1.38], [3.4, 1.34], [1.4, 1.4], [.4, 1.33], [0, 1.36]], { o, mat: [MAT.ALU, MAT.ALU, MAT.PAINT, MAT.PAINT, MAT.PAINT, MAT.DARK, MAT.DARK, MAT.DARK, MAT.BLACK, MAT.ALU], layer: 'skin', name: 'fan cowl', seg: 40 * q + 16, crease: .4 });
    b.lathe([[1.5, 1.36], [1.5, .3]], { o, mat: MAT.DARK, name: 'fan case', seg: 40 });
    b.lathe([[3.4, 1.0], [4.6, .96], [5.9, .66], [5.9, .6], [5.4, .56]], { o, mat: MAT.STEEL, name: 'core', seg: 30 * q + 10 });
    b.lathe([[5.2, .5], [6.0, .4], [7.0, .06], [7.02, 0]], { o, mat: MAT.HOT, name: 'plug', seg: 30 * q + 10, crease: .5 });
    const spin = { o: [o[0], o[1], o[2] + 1.1], g: m > 0 ? 0 : 1 };
    b.lathe([[.35, 0], [.38, .08], [.62, .26], [1.0, .4], [1.3, .42]], { o, mat: MAT.BLADE, name: 'spinner', spin, crease: .4, seg: 30 });
    for (let i = 0; i < 26; i++) {
      const t = i / 26 * TAU, c = cos(t), s = sin(t), map = p => [o[0] + p[0] * c - p[1] * s, o[1] + p[0] * s + p[1] * c, o[2] + 1.1 + p[2]];
      b.foil(new Wing([[.36, 0, -.12, .32, .1, .03, .35], [.8, 0, -.14, .4, .06, .03, .75], [1.33, 0, -.12, .44, .04, .02, 1.05]], { up: [0, m, 0], map }), { mat: MAT.STEEL, spin, nu: 3, nk: 3, name: 'fan blade' });
    }
    b.foil(new Wing([[m * 9.4, -1.22, 18.6, 7.2, .07, 0, 0], [m * 9.4, -.7, 23.0, 5.2, .07, 0, 0]], { up: [1, 0, 0] }), { mat: MAT.PAINT, layer: 'skin', kind: 'pylon', normal: [1, 0, 0], name: 'pylon' });
    const W = wing(m);
    for (const e of [.36, .5, .64]) { const p = W.at(e, .62, -1), c = W.frame(e)[3]; b.solid(new Loft([[p[2] - c * .1, p[1] - .02, .03, .03, .03, 2, 2], [p[2] + c * .12, p[1] - .16, .16, .2, .24, 2, 2], [p[2] + c * .62, p[1] - .12, .03, .03, .03, 2, 2]], { x: p[0] }), p[2] - c * .1, p[2] + c * .62, { mat: MAT.PAINT, layer: 'skin', name: 'flap track' }); }
    const p = W.at(.72, .5, -1);
    b.solid(new Loft([[p[2] - 2.1, p[1] - .72, .03, .03, .03, 2, 2], [p[2] - 1.5, p[1] - .72, .26, .26, .26, 2, 2], [p[2] + .9, p[1] - .72, .3, .3, .3, 2, 2], [p[2] + 1.7, p[1] - .72, .18, .18, .18, 2, 2]], { x: p[0] }), p[2] - 2.1, p[2] + 1.7, { mat: MAT.PAINT, layer: 'skin', name: 'refuelling pod' });
    b.foil(new Wing([[p[0], p[1] - .55, p[2] - .9, 1.7, .08, 0, 0], [p[0], p[1] + .1, p[2] - .7, 1.7, .08, 0, 0]], { up: [1, 0, 0] }), { mat: MAT.PAINT, layer: 'skin', kind: 'pylon', normal: [1, 0, 0], name: 'pod pylon' });
  });
  const fin = new Wing([[0, 2.0, 44.6, 11.2, .1, 0, 0], [0, 3.4, 47.3, 8.9, .1, 0, 0], [0, 10.9, 53.6, 3.5, .1, 0, 0], [0, 11.2, 54.1, 2.7, .08, 0, 0]], { up: [1, 0, 0] });
  lifting(b, fin, { step: 1.9, structure: false, th: .05, gap: .009, chord: [1, .7, .42, .14], res });
  const pod = wing(1).at(.72, .5, -1);
  return b.finish({ name: 'A330 MRTT', length: 58.8, span: 60.3, height: 17.4, pods: [1, -1].map(m => [m * pod[0], pod[1] - .72, pod[2] + 1.7 - b.cg]) });
}

export const FLEET = { eurodrone, tornado, ravenstorm, tanker };
