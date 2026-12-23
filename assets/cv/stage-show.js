// The choreography of the live career. Everything is a function of u, the place in the story:
// 0 avionics, 1 programme, 2 power, 3 data, 4 consulting. Scrolling back is the same film reversed.
import { clamp, lerp, seg, ss, io, outB, path, Q, V, M4 } from './math.js';
import { HOSE } from './stage-models.js';

const { sin, cos, tan, PI, min, max, abs, floor, hypot, sqrt } = Math, D = PI / 180;

const PAINT = {
  tornado: { uPaint: [.27, .295, .315], uPaintTop: [.032, .033, .035], uPaintRough: .36 }, eurodrone: { uPaint: [.44, .46, .48], uPaintTop: [.15, .16, .17], uPaintRough: .33 },
  ravenstorm: { uPaint: [.052, .055, .060], uPaintTop: [.03, .03, .032], uPaintRough: .33, uDecal: 2 }, tanker: { uPaint: [.50, .52, .54], uPaintTop: [.1, .1, .1], uPaintRough: .3, uDecal: 1, uDetail: .7 }, hose: { uPaint: [.27, .295, .315], uPaintRough: .36, uDetail: 0 }
};
const LENGTH = { tornado: 16, eurodrone: 15.9, ravenstorm: 13 };
const COLOUR = { navy: [.008, .036, .098], violet: [.165, .115, .42], pale: [.70, .72, .73], slate: [.050, .080, .150] };
const PRIMER = { sky: [.40, .50, .10], studio: [.235, .315, .055] };

// Light of the two skies and of the studio, already exposed. The sky numbers come from the film engine.
const ROOM = [[.8717, .8597, .8491], [1.0364, 1.0237, 1.0141], [.0976, .0913, .0832], [-.2155, -.1993, -.1778], [-.1109, -.1026, -.0915], [.1068, .1018, .0959], [.0665, .0666, .0675], [-.1058, -.0979, -.0873], [.0186, .015, .0097]], BOUNCE = [.7314, -.6587, 0, 0, 0, 0, -.0166, 0, 0];
const heading = (az, el) => [sin(az * D) * cos(el * D), sin(el * D), -cos(az * D) * cos(el * D)];
// Turn harmonics (and with them the whole sky) around the vertical axis.
export function turn(sh, yaw) {
  const c = cos(yaw), s = sin(yaw), c2 = cos(2 * yaw), s2 = sin(2 * yaw), mix = (a, b, p, q) => a.map((v, i) => v * p + b[i] * q);
  return [sh[0], sh[1], mix(sh[2], sh[3], c, s), mix(sh[3], sh[2], c, -s), mix(sh[4], sh[5], c, -s), mix(sh[5], sh[4], c, s), sh[6], mix(sh[7], sh[8], c2, 2 * s2), mix(sh[8], sh[7], c2, -.5 * s2)];
}

// ---------- parts ----------
class Actor {
  constructor(model, gpu) { this.parts = model.parts; this.gpu = gpu; this.u = { uDecal: 0, uDetail: 1, uTopLine: 0, uPaintTop: [.1, .1, .1], uPrimer: PRIMER.sky, uPulse: [-99, 5, .5, 0], uPulseCol: [3.2, .75, .06], uFlame: 0, uScreens: 0, ...PAINT[model.name] }; this.name = model.name; this.place([0, 0, 0]); this.spin = [0, 0]; }
  place(p, yaw = 0, pitch = 0, roll = 0) { this.p = p; this.q = yaw || pitch || roll ? Q.mul(Q.mul(Q.axis(0, 1, 0, yaw), Q.axis(1, 0, 0, pitch)), Q.axis(0, 0, 1, roll)) : Q.id; this.matrix = M4.trs(p, this.q); return this; }
  world(p) { return V.add(this.p, Q.rot(this.q, p)); }
  // fn moves each part: position, rotation, scale, glow, tint and fade (0 solid, 1 invisible).
  pose(fn) {
    const d = this.gpu.data, S = {}; this.glass = false;
    for (let i = 0; i < this.parts.length; i++) {
      const P = this.parts[i], h = P.home; let q = Q.id, p = h;
      if (P.spin) { const o = P.spin.o; q = Q.axis(0, 0, 1, this.spin[P.spin.g]); p = V.add(o, Q.rot(q, V.sub(h, o))); }
      S.q = q; S.p = p; S.s = 1; S.glow = S.tint = S.fade = 0; if (fn) fn(P, S, i);
      const k = i * 12; d[k] = S.q[0]; d[k + 1] = S.q[1]; d[k + 2] = S.q[2]; d[k + 3] = S.q[3]; d[k + 4] = S.p[0]; d[k + 5] = S.p[1]; d[k + 6] = S.p[2]; d[k + 7] = S.s > .002 ? S.s : 0; d[k + 8] = S.glow; d[k + 9] = S.tint; d[k + 10] = -S.fade; d[k + 11] = 0;
      if (S.fade > .004 || P.layer === 'glass' || P.name === 'lens') this.glass = true;
    }
    this.gpu.dirty = true; return this;
  }
}
// The aircraft becomes a whirl of parts, or comes back from it. e: 0 in place, 1 gone.
function whirl(P, S, e, dir, length, cx = 0, cy = .15) {
  const m = clamp(e * 1.72 - clamp(P.s / length * .5 + P.rnd * .22)); if (m <= 0) return;
  const a = dir * m * (2.3 + P.rnd * 1.1), r = 1 + m * (.75 + P.rnd * .9), c = cos(a), s = sin(a), x = S.p[0] - cx, y = S.p[1] - cy;
  S.p = [cx + (x * c - y * s) * r, cy + (x * s + y * c) * r, S.p[2] * (1 - m * .1) + dir * m * (P.rnd - .4) * 5];
  S.q = Q.mul(Q.axis(0, 0, 1, a), Q.mul(Q.axis(P.long[0], P.long[1], P.long[2], m * (P.rnd - .5) * 5), S.q)); S.s = 1 - ss(.55, 1, m); S.fade *= 1 - m * .6;
}
const isSkin = P => P.layer === 'skin' || P.layer === 'glass';

// ---------- the 924 parts of the Eurodrone, sorted ----------
const FAMILIES = ['Wing skin', 'Body skin', 'Connectors', 'Ribs', 'Nacelles', 'Harness', 'Engines', 'Frames', 'Computers', 'Spars', 'Tail skin', 'Propellers'];
function family(P) {
  const [x, y, z] = P.home, n = P.name;
  if (n === 'cowl' || n === 'inlet') return 'Nacelles';
  if (P.kind === 'panel') return z > 3.2 && (y > .85 || abs(x) > .6 && y > 1) ? 'Tail skin' : abs(x) > .78 ? 'Wing skin' : 'Body skin';
  if (P.layer === 'skin') return 'Tail skin'; if (P.kind === 'rib') return 'Ribs'; if (P.kind === 'frame' || n === 'deck' || n === 'wing box') return 'Frames'; if (P.kind === 'spar' || P.kind === 'stringer') return 'Spars';
  if (n === 'connector') return 'Connectors'; if (P.kind === 'tube' && P.layer === 'data' && n !== 'strut') return 'Harness'; if (P.kind === 'blade' || n === 'spinner') return 'Propellers'; if (P.layer === 'power') return 'Engines'; return 'Computers';
}
const UPRIGHT = Q.basis([1, 0, 0], [0, 0, -1], [0, 1, 0]);
const flat = P => { const h = Q.basis(P.long, V.cross(P.normal, P.long), P.normal); return Q.mul(UPRIGHT, [-h[0], -h[1], -h[2], h[3]]); };
function rows(list, width, gap, z0) {
  const out = []; let x = 0, z = z0, h = 0, row = []; const end = () => { for (const r of row) out.push([r.P, r.x - (x - gap) / 2, z + h / 2]); z += h + gap; x = h = 0; row = []; };
  for (const P of list) { const [w, d] = P.size; if (x + w > width && row.length) end(); row.push({ P, x: x + w / 2 }); x += w + gap; h = max(h, d); } if (row.length) end(); return [out, z];
}
export const BASE = 11.6, FLOOR = -2.7;
// chart: twelve bars, one cell for each part. lay: the same parts in tidy rows on the floor.
function sort(model, portrait) {
  const by = {}, pos = model.position; model.parts.forEach((P, i) => { let r = 0; for (let v = P.v0; v < P.v1; v++) r = max(r, hypot(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])); P.rad = r; P.i = i; P.family = family(P); (by[P.family] ||= []).push(P); });
  const bars = FAMILIES.map(k => [k, by[k]]).sort((a, b) => b[1].length - a[1].length), cols = portrait ? 5 : 4, width = portrait ? 41 : 31, cell = .62, wide = cols * cell, gap = .82, W = bars.length * (wide + gap) - gap, chart = [], lay = [], flip = portrait ? -1 : 1;
  bars.forEach(([, l], b) => {
    l.sort((p, q) => q.size[0] * q.size[1] - p.size[0] * p.size[1]); const slim = l.map(P => P.size[1] / P.size[0]).sort((p, q) => p - q)[l.length >> 1], n = clamp(Math.round(sqrt(slim * cols * cols)), 1, cols), cw = wide / n, ch = cell / cols * n;
    l.forEach((P, i) => { const s = min(cw * .88 / P.size[0], ch * .92 / P.size[1], cw * .62 / P.rad, 4); chart[P.i] = { p: [(-W / 2 + b * (wide + gap) + (i % n + .5) * cw) * flip, FLOOR + P.size[2] * s / 2 + .01, (BASE - (floor(i / n) + .5) * ch) * flip], s, b }; });
  });
  const tall = l => l.slice().sort((p, q) => q.size[1] - p.size[1] || q.size[0] - p.size[0]), long = P => P.size[0] > 6; let z = 0; const put = l => { const [r, e] = rows(tall(l), width, .13, z); for (const [P, x, zz] of r) lay[P.i] = { p: [x, FLOOR + P.size[2] / 2 + .01, zz] }; z = e + .12; };
  put([...by.Frames, ...by.Engines]); put(by['Body skin']); put([...by.Nacelles, ...by['Tail skin']]); put([...by.Propellers, ...by.Computers, ...by.Connectors]); put(by['Wing skin']); put(by.Ribs); put([...by.Harness, ...by.Spars].filter(P => !long(P))); put([...by.Spars, ...by.Harness].filter(long));
  lay.forEach(k => { k.p[0] *= flip; k.p[2] = (k.p[2] - z / 2) * flip; });
  return { chart, lay, flat: model.parts.map(flat), bars: bars.map(([name, l], b) => ({ name, n: l.length, x: (-W / 2 + b * (wide + gap) + wide / 2) * flip, end: (BASE - Math.ceil(l.length / cols) * cell) * flip })), base: BASE * flip, W, H: Math.ceil(bars[0][1].length / cols) * cell, width, depth: z };
}

// ---------- the stages ----------
const MODULES = [['Propeller', -3.05, 9.86], ['Gearbox', -1.05, 10.5], ['Turbine', -.45, 10.82], ['Combustor', .15, 11.1], ['Compressor', .8, 11.5], ['Accessories', 1.4, 11.82]];
const LONG = portrait => (portrait ? 1.42 : 1);
const SENSES = {
  tornado: [['Sense', 'radar', [0, .05, -7.1], 1.9], ['Decide', 'mission computers', [.2, .1, -5.6], -1.7], ['Talk', 'data link antenna', [0, 2.55, 4.6], 4.3]],
  eurodrone: [['Sense', 'camera and radar', [0, -.75, -5.9], -2.6], ['Decide', 'mission computers', [0, .3, -2.4], 2.1], ['Talk', 'satellite dish', [0, .75, -5.4], 4.4]],
  ravenstorm: [['Sense', 'radar', [0, .1, -5.3], -1.5], ['Decide', 'mission computers', [0, .25, -3.6], 2], ['Talk', 'data link', [.6, .1, .6], 2.6]]
};
// Where the tanker flies so that its left basket meets the probe of the Tornado at the origin.
const SIDE = -1, POD = [HOSE.pod[0] * SIDE, HOSE.pod[1], HOSE.pod[2]], HANG = [-.5 * SIDE, -4.4, HOSE.length * .955 - .35], MEET = V.sub(HOSE.tip, V.add(POD, HANG));

export function createShow({ models, gpu, sky, portrait, still }) {
  const A = Object.fromEntries(Object.entries(models).map(([k, m]) => [k, new Actor(m, gpu[k])])), G = sort(models.eurodrone, portrait), K0 = { from: 'tornado', to: 'tornado', x: 1 };
  const yaw = [sky.night.yaw * D, sky.gold.yaw * D], SH = [turn(sky.night.sh, yaw[0]), turn(sky.gold.sh, yaw[1])], GOLD = { d: heading(sky.gold.az + sky.gold.yaw, sky.gold.el), c: sky.gold.sun };

  // One camera key per moment: target, direction seen from it, lens and the size that must fit.
  const top = portrait ? -90 : 0, box = (w, h) => (portrait ? [h, w] : [w, h]), W0 = { tornado: [17.5, 7.5], eurodrone: [23, 10], ravenstorm: [15, 7] };
  const rig = (u, pick) => path(u, [
    [0, [0, .2, .4, -113, 3, 38, ...pick, 0]], [.45, [1, .6, -2, -92, 6, 40, 27, 12, 0]], [1, portrait ? [9, 3, -10, -46, 9, 42, 38, 30, 0] : [8, 3.4, -10, -45, 8, 42, 40, 27, 0]], [1.42, [-1, .6, 0, -72, 13, 40, 24, 14, 0]], [2, portrait ? [-3.85, 1.35, 2.75, -87, 8, 37, 6.9, 11.6, 90] : [-3.95, 2.0, 2.35, -86, 9, 37, 8.7, 5.7, 0]],
    [2.42, [0, 0, .2, -62, 25, 38, 27, 13, 0]], [2.7, [0, -1.6, 0, top * .8 - 20, 58, 36, 40, 24, 0]], [3, [0, FLOOR, portrait ? -1.6 : BASE - G.H / 2, top, 80, 33, ...box(G.W + 3.5, G.H + (portrait ? 12 : 5)), 0]], [3.5, [portrait ? 0 : -.8, FLOOR, 0, top + 6, 70, 34, ...box(G.W + 2, G.H + 5), 0]], [4, [portrait ? 0 : -1.4, FLOOR, 0, top + (portrait ? 8 : 12), 60, 34, ...box(G.width + 4, G.depth + (portrait ? 7 : 1)), 0]]
  ]);

  let last = null, lastPick = null;
  // Which aircraft stands in the first chapter; another one arrives as a whirl of parts.
  const choose = (want, dt) => { if (K0.to !== want && K0.x >= 1) { K0.from = K0.to; K0.to = want; K0.x = still ? 1 : 0; } K0.x = min(1, K0.x + dt / 1.5); };

  function wiring(name, u, t) {
    const a = A[name], L = LENGTH[name], beat = t / 1.2 % 1, close = lerp(-2.6, L + 3, seg(u, .14, .6)), gone = name === 'tornado' ? seg(u, 1.28, 1.62) : 0;
    let e = 0, dir = 1; if (K0.x < 1) { if (name === K0.from) e = io(seg(K0.x, 0, .72)); else { e = 1 - io(seg(K0.x, .28, 1)); dir = -1; } } if (gone > 0) { e = io(gone); dir = 1; }
    a.place([0, still ? 0 : sin(t * .9) * .05, 0], 0, 0, still ? 0 : sin(t * .7) * .025); a.spin = [t * 26, -t * 26]; a.u.uScreens = 1.6 * (1 - ss(1, 1.4, u)); a.u.uFlame = name === 'eurodrone' ? 0 : 2.2; a.u.uPrimer = PRIMER.sky; a.u.uPulse = [still ? 99 : -2 + beat * (L + 10), 1.1, .22, .10]; a.u.uPulseCol = [11, 2.5, .16];
    a.pose((P, S) => {
      if (isSkin(P)) { const v = ss(0, 2.4, close - P.s); S.fade = .95 * (1 - v); if (v > 0 && v < 1) { const w = sin(PI * v); S.p = V.mad(S.p, P.out, w * .45); S.q = Q.mul(Q.axis(P.long[0], P.long[1], P.long[2], w * (P.rnd - .5) * .9), S.q); S.glow = w * .012; } }
      if (e > 0) { whirl(P, S, e, dir, L); S.glow += .012 * sin(PI * clamp(e)); }
    });
    return a;
  }

  // The tanker arrives over the nose, lets out its hose and leaves again.
  function tanking(u, t) {
    const T = A.tanker, h = A.hose, J = A.tornado, come = io(seg(u, .42, .93)), go = seg(u, 1.1, 1.52), hook = io(seg(u, .86, .985)) * (1 - ss(1.08, 1.14, u)), sway = still ? 0 : 1;
    const p = V.add(MEET, [-(1 - come) * 6 - go * go * 14, (1 - come) * 26 + go * go * 34 + sin(t * .6) * .12 * sway, -(1 - come) * 170 - go * go * 190 - (1 - hook) * 1.9]);
    T.place(p, 0, .012 + go * .06, sin(t * .43) * .006 * sway); T.spin = [t * 31, -t * 31]; T.pose();
    const pod = T.world(POD), free = V.add(pod, [HANG[0] + sin(t * 1.7) * .16 * sway, HANG[1] + cos(t * 1.3) * .14 * sway, HANG[2]]), tip = V.add(J.world(HOSE.tip), [0, 0, .06]), end = lerp(free, tip, hook), out = io(seg(u, .5, .84)) * (1 - ss(1.12, 1.3, u)) * .97 + .03, last = lerp(pod, end, out), N = HOSE.segments;
    const at = k => [lerp(pod[0], last[0], 1 - (1 - k) ** 1.65), lerp(pod[1], last[1], k ** .82) + sin(k * 9 - t * 3) * .05 * k * (1 - k) * 4 * sway, lerp(pod[2], last[2], k)];
    const along = (a, b) => { const d = V.norm(V.sub(b, a)), k = V.norm(V.cross([0, 1, 0], d)); return Q.basis(k, V.cross(d, k), d); }, probe = io(seg(u, .55, .75)) * (1 - ss(1.14, 1.3, u));
    h.place([0, 0, 0]).pose((P, S) => {
      if (P.hose !== undefined) { const a = at(P.hose / N), b = at((P.hose + 1) / N); S.p = lerp(a, b, .5); S.q = along(a, b); } else if (P.drogue) { S.p = last; S.q = along(at(.94), last); } else { S.p = J.p; S.q = J.q; S.s = probe > .01 ? 1 : 0; S.p = V.add(S.p, Q.rot(J.q, [-.5 * (1 - probe), -.5 * (1 - probe), 1.2 * (1 - probe)])); }
    });
    return [T, h];
  }

  // One Eurodrone tells three chapters: an open engine, a whole aircraft, a chart and a tidy floor.
  function workshop(u, t, focus) {
    const a = A.eurodrone, arrive = 1 - io(seg(u, 1.28, 1.72)), open = io(seg(u, 1.70, 1.97)) * (1 - io(seg(u, 2.10, 2.32))), up = io(seg(u, 1.2, 1.28)) * (1 - io(seg(u, 2.1, 2.36))), burst = seg(u, 2.5, 2.95), tidy = seg(u, 3.14, 3.86), OUT = -1.7 * up, UP = 1.55 * up, long = open * LONG(portrait);
    a.u.uPrimer = PRIMER.studio; a.u.uPulse = [-99, 5, .5, 0]; a.u.uPulseCol = [3.2, .75, .06]; a.u.uScreens = 0; a.u.uFlame = 0; a.place([0, 0, 0]); const sp = 34.4 + t * .5; a.spin = [sp, -sp];
    a.pose((P, S, i) => {
      const L = P.eng === -1 || P.cowl === -1 || (P.spin && P.spin.g === 1);
      if (!L) { const r = io(seg(u, 2.08 + P.rnd * .1 + clamp(abs(P.home[0]) / 14) * .1, 2.26 + P.rnd * .1 + clamp(abs(P.home[0]) / 14) * .1)); if (r <= 0) { S.s = 0; return; } S.s = r; S.p = V.mad(S.p, P.out, (1 - r) * 3); S.p[1] -= (1 - r) * 1.5; }
      else if (up > 0 || open > 0) {
        const p = S.p = [S.p[0] + OUT, S.p[1] + UP, S.p[2]];
        if (P.name === 'cowl' || P.name === 'inlet' || P.name === 'duct') {
          const dir = P.name !== 'cowl' ? -1 : P.out[1] > .3 ? 1 : P.out[1] < -.3 ? -1 : (P.s < 11 || P.s > 11.6 && P.s < 12.2 ? 1 : -1), side = abs(P.out[1]) < .3;
          p[1] += dir * open * ((side ? 1.75 : 1.2) + (dir < 0 ? (portrait ? 1.45 : .42) : 0)) - (P.name === 'cowl' ? 0 : .35 * open); p[0] += P.out[0] * .45 * open * (side ? 0 : 1); p[2] += (P.s - 11.3) * .62 * long; S.q = Q.mul(Q.axis(0, 0, 1, -P.out[0] * dir * .5 * open), S.q);
        } else if (P.ax !== undefined) p[2] += P.ax * long; else if (P.kind === 'frame') p[2] += (P.s - 11.2) * 1.42 * long; else { const d = { mount: .52, exhaust: .5 }[P.name] ?? .34; p[0] += P.out[0] * d * open; p[1] += P.out[1] * d * open; p[2] += .15 * open; }
        if (arrive > 0) whirl(P, S, arrive, -1, 15.9, -2.15 + OUT, .7 + UP);
      }
      if (burst <= 0) return;
      const c = G.chart[i], k = G.lay[i], d = c.b * .022 + P.rnd * .24, f = io(seg(burst, d, d + .5)); if (f <= 0) return;
      const w = sin(PI * f); let p = lerp(S.p, c.p, f), s = lerp(S.s, c.s, f); p = [p[0] + w * (P.rnd - .5) * 5, p[1] + w * (1.6 + P.rnd * 4.2), p[2] + w * (P.rnd * 7.31 % 1 - .5) * 5]; S.q = Q.slerp(S.q, G.flat[i], f);
      if (tidy > 0) { const d2 = clamp(k.p[0] / G.width + .5) * .32 + P.rnd * .16, g = io(seg(tidy, d2, d2 + .5)); p = lerp(p, k.p, g); p[1] += sin(PI * g) * (.5 + P.rnd * 1.8); s = lerp(s, 1, g); }
      if (focus && focus.i === i) { p[1] += .5 * focus.k; s *= 1 + .5 * focus.k; S.tint = focus.k; } S.p = p; S.s = s;
    });
    return a;
  }

  const spread = x => (x <= 0 ? -1 : 170 * x ** 2.2);

  // view: { aspect, sx, sy, share: [part of the width, part of the height] free for the picture, yaw, pitch }
  function frame(u, t, dt, view, pick, focus) {
    choose(u < .22 ? pick : 'tornado', still ? 9 : dt);
    const gold = ss(.34, .82, u), studio = ss(1.36, 1.74, u), actors = [], sway = still ? 0 : 1 - ss(2.3, 3, u) * .75;
    if (u < 1.62) { const k = K0.x < 1 ? [K0.from, K0.to] : [K0.to]; for (const n of new Set(u > .3 ? ['tornado'] : k)) actors.push(wiring(n, u, t)); }
    if (u > .42 && u < 1.52) actors.push(...tanking(u, t)); if (u > 1.28) actors.push(workshop(u, t, focus));

    // camera
    const fit = lerp(W0[K0.from], W0[K0.to], io(K0.x)), [x, y, z, az0, el0, fov, w, h, roll = 0] = view.cam || rig(u, fit), az = (az0 + view.yaw + sway * 4.5 * sin(t * .19)) * D, el = clamp(el0 + view.pitch + sway * 1.6 * sin(t * .15 + 1), -20, 90) * D;
    const th = tan(fov * D / 2), far = max(w / (2 * th * view.aspect * view.share[0]), h / (2 * th * view.share[1])), d = [sin(az) * cos(el), sin(el), cos(az) * cos(el)], r0 = [cos(az), 0, -sin(az)], up0 = [-sin(az) * sin(el), cos(el), -cos(az) * sin(el)], cr = cos(roll * D), sr0 = sin(roll * D), r = r0.map((v, i) => v * cr + up0[i] * sr0), up = up0.map((v, i) => v * cr - r0[i] * sr0), eye = V.mad([x, y, z], d, far);
    const uView = M4.view(eye, r, up, d), NF = [max(.08, far * .02), 500], uProj = M4.persp(fov * D, view.aspect, ...NF, view.sx, view.sy);

    // light
    const paint = spread(seg(u, 2.2, 2.58)), late = u > 3.05, R = late ? spread(seg(u, 3.12, 3.6)) : paint, [f0, f1] = view.floor ? [view.floor, view.floor] : late ? [COLOUR.violet, view.night ? COLOUR.slate : COLOUR.pale] : [COLOUR.navy, COLOUR.violet], floorC = lerp(f0, f1, ss(1, 14, R)), data = ss(2.1, 2.6, u);
    const amb = lerp(.40, .36, data), spec = lerp(.75, .60, data), key = lerp(3.3, 2.3, data) * studio, sh = new Float32Array(27);
    for (let i = 0; i < 9; i++) for (let c = 0; c < 3; c++) sh[i * 3 + c] = lerp(lerp(SH[0][i][c], SH[1][i][c], gold), (ROOM[i][c] + BOUNCE[i] * floorC[c]) * amb, studio);
    const lamp = heading(lerp(-112, -128, data), lerp(44, 40, data)), sun = V.norm(lerp(GOLD.d, lamp, studio)), glow = gold * (1 - studio), night = 1 - gold, dawn = .30 * night * (1 - studio), uSunCol = [1, .985, .96].map((v, i) => v * key + GOLD.c[i] * (glow + dawn * [1, .66, .4][i]));
    const lit = c => c.map((v, i) => v * (key * max(0, sun[1]) / PI + (ROOM[0][i] + ROOM[1][i] + 2 * ROOM[6][i]) * amb)), sr = V.norm(V.cross([0, 1, 0], sun)), su = V.cross(sun, sr);
    const C = path(u, [[.4, [0, 0, 0, 11]], [1, [-12, 1, -18, 44]], [1.4, [0, 0, 0, 14]], [2, [-3.8, 1.6, 2.4, 9]], [2.4, [0, 0, 0, 17]], [2.8, [0, FLOOR + 2, 0, 27]], [4, [0, FLOOR + 1, 0, 26]]]), uShadowR = C[3];
    const keys = [[0, .3, -5, 4.6, 1.1, .13], [0, .3, 1, 4.2, 1, .13], [0, 13, 12, 143, 244, 403], [15 * -1, 8, -10, 60, 97, 160]];
    const uKey = new Float32Array(12), uKeyC = new Float32Array(12); keys.forEach((k, i) => { uKey.set(k.slice(0, 3), i * 3); uKeyC.set(k.slice(3).map(v => v * night), i * 3); });
    const F = {
      actors, sunView: M4.view(V.mad(C.slice(0, 3), sun, 2 * uShadowR), sr, su, sun), aoRadius: lerp(lerp(.5, .28, ss(1.5, 1.9, u)), .42, data), flow: [still ? .5 : t / 9, 300, 330], eye, moving: true,
      u: {
        uView, uProj, uEye: eye, uTime: t, uIce: 0, uCamR: r, uCamU: up, uCamD: d, uShift: [view.sx, view.sy], uTan: [th * view.aspect, th], uNF: NF, uYaw: yaw, uSky: gold, uStudio: studio, uEmit: lerp(lerp(4.2, .6, gold), .75, studio), uSpec: spec,
        uSunDir: sun, uSunCol, uSH: sh, uFloorC: floorC, uShadowR, uShadowOn: gold > .02 ? 1 : 0, uKey, uKeyC, uKeys: night > .01 ? 4 : 0, uF0: f0, uF1: f1, uB0: lit(f0), uB1: lit(f1), uDisc: [0, 0, R], uFloorY: FLOOR, uBackK: ss(40, 130, R),
        uSunD: heading(sky.gold.az + sky.gold.yaw, lerp(-2, sky.gold.el, ss(.05, 1, gold))), uSunGlow: [1, .86, .60].map(v => v * (1 - (1 - gold) ** 2.6) * (1 - studio)), uBloomK: lerp(lerp(.10, .06, gold), .025, studio), uVig: lerp(.5, .3, studio), uGrain: .012, uSat: 1.12, uCon: 1.09, uGain: [1.01, 1, 1], uLift: [0, .002, .008]
      }
    };
    F.labels = labels(u, t); F.vp = M4.mul(uProj, uView); last = F; return F;
  }

  function labels(u, t) {
    const out = [], w0 = (1 - ss(.10, .2, u)) * ss(.75, 1, K0.x), w1 = ss(.93, .99, u) * (1 - ss(1.06, 1.13, u)), w2 = ss(1.93, 1.99, u) * (1 - ss(2.05, 2.12, u)), w3 = ss(2.93, 2.99, u) * (1 - ss(3.05, 3.12, u));
    if (w0 > 0) for (const [b, s, p, y] of SENSES[K0.to]) out.push({ id: `s-${K0.to}-${b}`, b, s, p: A[K0.to].world(p), end: A[K0.to].world([p[0], p[1] + (y - p[1]) * (portrait ? 1.75 : 1), p[2]]), o: w0 });
    if (w1 > 0) { out.push({ id: 'mrtt', b: 'A330 MRTT', s: 'gives the fuel', p: A.tanker.world([0, 2.6, -21]), end: A.tanker.world([0, 9.6, -21]), o: w1 }, { id: 'rx', b: 'Tornado', s: 'takes it', p: A.tornado.world([0, -.35, -6.9]), end: A.tornado.world([0, -2.6, -6.9]), left: true, o: w1 }); }
    if (w2 > 0) for (const [b, ax, s] of MODULES) out.push(portrait ? { id: `m-${b}`, b, p: [-3.85, 1.62, s - 7.7 + ax * LONG(true)], h: 0, o: w2, chart: 'left' } : { id: `m-${b}`, b, p: [-3.85, 1.18, s - 7.7 + ax], h: -22, o: w2, mid: true });
    if (w3 > 0) for (const [i, k] of G.bars.entries()) { const f = clamp((w3 * 1.6 - i * .05)); out.push({ id: `f-${k.name}`, s: k.name, p: [k.x, FLOOR, G.base + (portrait ? -.35 : .35)], h: 0, o: f, chart: portrait ? 'left' : 'under', odd: i & 1 }, { id: `n-${k.name}`, b: String(k.n), p: [k.x, FLOOR, k.end + (portrait ? .3 : -.3)], h: 0, o: f, chart: portrait ? 'right' : 'over' }); }
    return out;
  }
  // The part under the pointer in the chart or on the tidy floor.
  function under(u, ray) {
    if (abs(u - 3) > .06 && abs(u - 4) > .06) return null; const k = (FLOOR + .1 - ray.o[1]) / ray.d[1]; if (!(k > 0)) return null;
    const x = ray.o[0] + ray.d[0] * k, z = ray.o[2] + ray.d[2] * k, chart = u < 3.5; let best = null, B = 1;
    A.eurodrone.parts.forEach((P, i) => { const c = chart ? G.chart[i] : G.lay[i], s = chart ? c.s : 1, a = abs(x - c.p[0]) / (P.size[0] * s / 2 + .06), b = abs(z - c.p[2]) / (P.size[1] * s / 2 + .06), m = max(a, b); if (m < B) { B = m; best = { i, P, p: c.p }; } });
    return best;
  }
  return { frame, under, actors: A, sorted: G, get chosen() { return K0.to; } };
}
