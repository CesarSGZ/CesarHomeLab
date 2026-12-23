// ÚLTIMA SEÑAL: the arm of the suit, which is always in front of one's eyes. The hand is sculpted joint by joint around what it holds, the sleeve has folds,
// and over them goes what is hard: the guard of the knuckles, the plates of the forearm and its little screen.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, IS, FINE } from './kit.js';
import { Body, ruido } from './body.js';

// WRIST: how far behind the palm the hand turns on the forearm, which begins right there.
export const WRIST = 0.046;
const GLOVE = 0x34383b, HIDE = 0x3b2d22, SLEEVE = 0x3e4246, PAD = 0x1f2123, SOFT = ['metal', 0.62, 0], SKIN = ['flesh', 0.72], WEB = 0x25272a, RUST = 0x8a4724, DARK = 0x262a2e, STEEL = 0xa9adb0;
const LAC = { m: ['plain', 0.64, 0.05] }, MET = { m: ['metal', 0.36, 0.9] }, DRK = { m: ['metal', 0.5, 0.7] };
const dim = (c, k) => [16, 8, 0].reduce((a, b) => a | (Math.round(((c >> b) & 255) * k) << b), 0), lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), minus = (a, b) => a.map((v, i) => v - b[i]), unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
let RICH = [2.2, 40]; // how finely what is built is cut
const LIT = 1 / 0.44; // a sculpted skin is stored darker than a built piece
const ROW = i => 0.0345 - i * 0.0235, FAT = [0.0127, 0.0131, 0.0126, 0.0111], SHORT = [0.04, 0, 0.03, 0.2];
// Where the joints of each finger are for each way of holding (a shaft goes slantwise through the fist, as it does in any hand that swings something): knuckle, middle joint, last joint and tip. out: where the back of the hand looks; over: along the row of knuckles.
const HOLD = {
  pole: { out: [1, 0, 0], over: [0, 1, 0], f: i => { const y = ROW(i), z = -0.40 * y; return [[0.0240, y, -0.024 + z * 0.35 - (i === 1 ? 0.002 : 0)], [0.0265, y, -0.067 + z], [-0.0145, y - 0.0015, -0.0950 + z], [-0.0460, y - 0.003, -0.0580 + z]]; }, t: [[0.002, 0.020, 0.020], [-0.020, 0.040, -0.012], [-0.0425, 0.0430, -0.050], [-0.0350, 0.0360, -0.083]] },
  grip: { out: [1, 0, 0], over: [0, 1, 0], f: i => { const y = ROW(i); return i ? [[0.0270, y, -0.023], [0.0305, y, -0.067], [-0.0120, y - 0.003, -0.0985], [-0.0490, y - 0.004, -0.0600]] : [[0.0260, 0.040, -0.026], [0.0295, 0.055, -0.068], [0.0145, 0.0675, -0.101], [-0.006, 0.0735, -0.120]]; }, t: [[0.004, 0.022, 0.020], [-0.024, 0.046, -0.006], [-0.0465, 0.052, -0.038], [-0.0475, 0.051, -0.072]] },
  under: { out: [0, -1, 0], over: [-1, 0, 0], f: i => { const x = 0.0275 - i * 0.0195; return [[x, -0.0145, -0.058], [x * 1.1, -0.0135, -0.098], [x * 1.12, 0.018, -0.1205], [x * 1.04, 0.0475, -0.101]]; }, t: [[0.020, -0.012, 0.012], [0.046, 0.004, -0.016], [0.0535, 0.030, -0.040], [0.045, 0.051, -0.059]] },
};
// Scuffs and dust: the rubber turns grey where it rubs, the cloth loses colour in patches.
const used = (col, x, y, z, G, b, m) => { const n = ruido(x * 210, y * 210, z * 210), w = ruido(x * 60 + 5, y * 60, z * 60); if (m === 'metal') { const k = Math.max(0, n * 0.7 + w * 0.6 - 0.12); return col.map(v => v + (0.10 - v) * Math.min(0.5, k * 0.8)); } const k = 1 + w * 0.16 + n * 0.07; return [col[0] * k * 1.01, col[1] * k, col[2] * k * 0.985]; };
// One list of points out of the sculpted part and the built one.
const join = (B, cell, k) => {
  const R = B.build(cell, 0.85), a = R.p.length / 3, b = k.p.length / 3, n = a + b, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 4), Q = new Uint8Array(n * 4), X = new Uint32Array(R.ix.length + b); P.set(R.p); P.set(k.p, a * 3); N.set(R.n); N.set(k.n, a * 3); for (let i = 0; i < a; i++) { for (let e = 0; e < 3; e++) C[i * 4 + e] = R.c[i * 4 + e] * LIT; C[i * 4 + 3] = R.c[i * 4 + 3]; } C.set(k.c, a * 4); Q.set(R.q); for (let i = 0; i < k.q.length; i++) Q[a * 4 + i] = Math.max(0, Math.min(255, Math.round(k.q[i] * 255))); X.set(R.ix); for (let i = 0; i < b; i++) X[R.ix.length + i] = a + i;
  const T = new Float32Array(n); for (let i = 0; i < n; i++) T[i] = Q[i * 4] === IS.cloth ? 3.6 : Q[i * 4] === IS.flesh ? 12 : 2.6; return { p: P, n: N, c: C, q: Q, t: T, ix: X };
};
// A ring or a shell round the arm: [forward, radius], with hard edges; o.arc: only a part of the turn, from the top.
const turn = (k, pts, col, o = {}) => { const P = [], a = o.arc ? [Math.PI - o.arc / 2 + (o.turn || 0), o.arc] : [0, 6.2832]; pts.forEach((p, i) => { const v = new THREE.Vector2(Math.max(0.0001, p[1]), p[0]); P.push(v); if (i && i < pts.length - 1) P.push(v.clone()); }); const g = new THREE.LatheGeometry(P, o.n || RICH[1], a[0], a[1]); g.rotateX(Math.PI / 2); return k.put(g, [o.x || 0, o.y || 0, o.z || 0], col, o); };

function hand(how, s, c, cell) {
  const H = HOLD[how], M = p => [p[0] * s, p[1], p[2]], out = M(H.out), B = new Body({ c: GLOVE, m: ['cloth', 0.86], k: 0.006, size: 0.12, crisp: 1, fold: 0.0075, grain: 6, rough: 0.004, paint: used }), f = (a, b, r0, r1, o) => B.f('r', a, b, r0, r1, o), under = how === 'under', flat = (w, h, d) => (under ? [h, w, d] : [w, h, d]); B.j('r', null, 0, 0, 0);
  // The palm: the back of it, the heel, the mound of the thumb, and the wrist.
  if (under) { f([0, -0.011, 0.024], [0, -0.0145, -0.036], 0.0200, 0.0215, { k: 0.010, s: [2.0, 0.80, 1] }); f(M([0.012, -0.008, 0.024]), M([0.034, -0.002, -0.010]), 0.0165, 0.0165, { k: 0.012 }); f(M([-0.014, -0.008, 0.024]), M([-0.030, -0.006, -0.030]), 0.0150, 0.0150, { k: 0.012 }); }
  else { f(M([0.011, 0.001, 0.022]), M([0.0135, -0.001, -0.012]), 0.0200, 0.0210, { k: 0.010, s: [0.80, 1.95, 1] }); f(M([0.004, 0.012, 0.026]), M([-0.012, 0.034, -0.002]), 0.0160, 0.0160, { k: 0.012 }); f(M([0.004, -0.014, 0.026]), M([0.006, -0.032, -0.008]), 0.0155, 0.0150, { k: 0.012 }); }
  f([0, 0, 0.020], [0, 0, WRIST], 0.0285, 0.0295, { k: 0.012, s: [0.94, 1.04, 1] });
  const K = [];
  for (let i = 0; i < 4; i++) {
    const J = H.f(i).map(M), r = FAT[i]; J[3] = lerp(J[3], J[2], SHORT[i]); const [m, p, d, t] = J, bent = (a, b, e) => unit(minus(unit(minus(b, a)), unit(minus(e, b)))), kp = bent(m, p, d), kd = bent(p, d, t), over = unit(M(H.over)); K.push(m);
    f(lerp([0.004 * s, 0, 0.030], m, 0.3), m, r * 1.05, r * 1.10, { k: 0.009 }); f(m, m, r * 1.17, r, { k: 0.006 }); f(m, p, r * 1.08, r * 0.98, { k: 0.0035 }); f(p, p, r * 1.08, r, { k: 0.004 }); f(p, d, r, r * 0.92, { k: 0.003 }); f(d, d, r * 0.99, r, { k: 0.003 }); f(d, t, r * 0.93, r * 0.82, { k: 0.003 });
    // The tip is of leather.
    f(lerp(d, t, 0.10), t, r * 0.955, r * 0.845, { k: 0.0015, c: HIDE, m: SKIN });
    // Where it bends there is a bellows of rubber, and between knuckle and joint a pad.
    for (let e = -2; e <= 2; e++) { const T = unit(minus(d, m)), q = plus(plus(p, kp, r * (0.98 - 0.045 * e * e)), T, e * 0.0050); f(plus(q, over, r * (0.72 - Math.abs(e) * 0.08)), plus(q, over, -r * (0.72 - Math.abs(e) * 0.08)), 0.0021, 0.0021, { k: 0.0012, c: PAD, m: SOFT }); }
    for (let e = -1; e <= 1; e++) { const T = unit(minus(t, p)), q = plus(plus(d, kd, r * 0.90), T, e * 0.0046); f(plus(q, over, r * 0.55), plus(q, over, -r * 0.55), 0.0017, 0.0017, { k: 0.0012 }); }
    const u = unit(minus(p, m)), w = unit(plus(out, u, -(out[0] * u[0] + out[1] * u[1] + out[2] * u[2]))); f(plus(lerp(m, p, 0.42), w, r * 0.86), plus(lerp(m, p, 0.72), w, r * 0.82), 0.0062, 0.0056, { k: 0.0012, s: flat(0.58, 1.02, 1), c: PAD, m: SOFT });
  }
  { const [a, m, i, t] = H.t.map(M); f(a, m, 0.0170, 0.0150, { k: 0.010 }); f(m, i, 0.0142, 0.0128, { k: 0.004 }); f(i, i, 0.0136, 0.0128, { k: 0.003 }); f(i, t, 0.0126, 0.0106, { k: 0.003 }); f(lerp(i, t, 0.12), t, 0.0132, 0.0110, { k: 0.0015, c: HIDE, m: SKIN }); const kn = unit(minus(unit(minus(i, m)), unit(minus(t, i)))); for (let e = -1; e <= 1; e++) { const T = unit(minus(t, m)), q = plus(plus(i, kn, 0.0122), T, e * 0.0052), v = unit([T[1] * kn[2] - T[2] * kn[1], T[2] * kn[0] - T[0] * kn[2], T[0] * kn[1] - T[1] * kn[0]]); f(plus(q, v, 0.0080), plus(q, v, -0.0080), 0.0021, 0.0021, { k: 0.0012, c: PAD, m: SOFT }); } }
  // The guard of the knuckles: a flexible bar, and over it a hard cap for each one.
  f(plus(plus(K[0], out, 0.0088), [0, 0, 0.012]), plus(plus(K[3], out, 0.0080), [0, 0, 0.012]), 0.0075, 0.0068, { k: 0.002, s: flat(0.60, 1, 1.3), c: 0x2a2c2e, m: SOFT });
  K.forEach((m, i) => { const e = i === 3 ? 0.0012 : 0; f(plus(plus(m, out, 0.0112 - e), [0, 0, -0.004]), plus(plus(m, out, 0.0108 - e), [0, 0, 0.007]), 0.0092 - e, 0.0086 - e, { k: 0.0010, s: flat(0.62, 0.94, 1), c: PAD, m: SOFT }); });
  // The seams: grooves where two pieces of cloth meet.
  if (!under) for (const y of [0.0225, -0.0245]) B.dig('r', M([0.0305, y, 0.004]), M([0.0285, y * 0.8, 0.026]), 0.0016, 0.0016, { k: 0.0012, c: 0x15171a });
  const k = new Kit(), was = [FINE.k, FINE.edge, FINE.tex]; FINE.k = RICH[0]; FINE.edge = 0.004; FINE.tex = 2.6;
  // On the back of the hand, the plate with the colour of whoever wears it.
  if (!under) {
    const sh = new THREE.Shape([[-0.0100, 0.0215], [0.0070, 0.0185], [0.0100, 0.0140], [0.0100, -0.0150], [0.0065, -0.0200], [-0.0100, -0.0225], [-0.0125, -0.0195], [-0.0125, 0.0185]].map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(sh, { depth: 0.0030, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelOffset: -0.0014, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -0.0015); g.rotateY(Math.PI / 2); k.put(g, [0.0300 * s, 0, 0.0130], dim(c, 0.46), { ry: s > 0 ? 0.06 : -0.06, ...LAC });
    for (const [y, z] of [[0.0150, 0.0060], [-0.0160, 0.0060], [0.0150, 0.0205], [-0.0170, 0.0205]]) { k.cyl(0.0019, 0.0019, 0.0016, [0.0326 * s, y, z], STEEL, { rz: 1.571, n: 10, ...MET }); }
  }
  [FINE.k, FINE.edge, FINE.tex] = was; return join(B, cell, k);
}

function fore(s, c, cell) {
  const B = new Body({ c: SLEEVE, m: ['cloth', 0.86], k: 0.016, size: 0.34, crisp: 1, fold: 0.0105, grain: 8, rough: 0.004, paint: used }); B.j('r', null, 0, 0, 0); const P = [[0, 0, 0, 0.0300], [0, -0.001, 0.020, 0.0325], [0, -0.004, 0.044, 0.0440], [0, -0.009, 0.075, 0.0435], [0, -0.014, 0.115, 0.0490], [0, -0.020, 0.155, 0.0480], [0, -0.027, 0.215, 0.0550], [0, -0.033, 0.265, 0.0525], [0, -0.045, 0.385, 0.0630], [0, -0.054, 0.450, 0.0660]];
  P.forEach((p, i) => { if (i) B.f('r', P[i - 1].slice(0, 3), p.slice(0, 3), P[i - 1][3], p[3], { k: 0.012, ...(i < 2 ? { c: GLOVE } : null) }); });
  // The cloth bunches up at the wrist and behind the plates.
  for (const [z, r, a, h] of [[0.034, 0.0380, 0.35, 0.0050], [0.047, 0.0430, -0.25, 0.0050], [0.064, 0.0425, 0.30, 0.0040], [0.300, 0.0550, -0.35, 0.0065], [0.324, 0.0565, 0.25, 0.0065], [0.352, 0.0590, -0.20, 0.0060]]) for (let i = 0; i < 7; i++) { const q = i * 0.898, y0 = -z * 0.118, at = w => [Math.sin(w) * r, y0 + Math.cos(w) * r, z + Math.cos(w + a * 4) * r * a * 0.4]; B.f('r', at(q), at(q + 0.86), h, h * 0.8, { k: 0.008 }); }
  const k = new Kit(), was = [FINE.k, FINE.edge, FINE.tex]; FINE.k = RICH[0]; FINE.edge = 0.005; FINE.tex = 2.6; const C = dim(c, 0.46), tilt = { y: -0.0015, rx: 0.118 };
  // The glove closes over the wrist with a strap and its buckle; under the plates, two more go all the way round.
  turn(k, [[0.0040, 0.030], [0.0040, 0.0362], [0.0060, 0.0374], [0.0215, 0.0392], [0.0235, 0.0382], [0.0235, 0.031]], WEB, { m: ['cloth', 0.9] }); k.box(0.0050, 0.0260, 0.0180, [0.0386 * s, -0.001, 0.0140], DARK, DRK); k.box(0.0032, 0.0180, 0.0042, [0.0416 * s, -0.001, 0.0140], STEEL, MET); k.box(0.0036, 0.0120, 0.0100, [0.0318 * s, 0.0222, 0.0140], RUST, { rz: 0.62 * s, ...LAC });
  for (const [z, r] of [[0.104, 0.0545], [0.246, 0.0615]]) { turn(k, [[z - 0.011, r - 0.006], [z - 0.011, r], [z + 0.011, r + 0.0012], [z + 0.011, r - 0.006]], WEB, { ...tilt, m: ['cloth', 0.9] }); k.box(0.020, 0.0060, 0.0260, [0.016 * s, -r - z * 0.118 - 0.0012, z], DARK, { rx: 0.118, ...DRK }); k.box(0.0130, 0.0070, 0.0050, [0.016 * s, -r - z * 0.118 - 0.0016, z], STEEL, { rx: 0.118, ...MET }); }
  // The plates: a long one, with its step and its groove, a short one by the wrist, and a painted line that has almost gone.
  turn(k, [[0.082, 0.0480], [0.082, 0.0560], [0.0855, 0.0595], [0.126, 0.0622], [0.128, 0.0602], [0.132, 0.0604], [0.134, 0.0628], [0.216, 0.0684], [0.222, 0.0714], [0.270, 0.0745], [0.2755, 0.0720], [0.2755, 0.0600]], C, { ...tilt, arc: 2.6, ...LAC }); turn(k, [[0.2280, 0.0700], [0.2280, 0.07245], [0.2380, 0.07315], [0.2380, 0.0700]], RUST, { ...tilt, arc: 2.56, ...LAC });
  turn(k, [[0.0830, 0.0470], [0.0830, 0.0548], [0.2745, 0.0706], [0.2745, 0.0600]], 0x2a2c2e, { ...tilt, arc: 2.76, m: SOFT }); turn(k, [[0.0395, 0.0440], [0.0395, 0.0535], [0.0425, 0.0560], [0.0670, 0.0575], [0.0700, 0.0555], [0.0700, 0.0440]], C, { ...tilt, arc: 1.9, ...LAC }); turn(k, [[0.0405, 0.0440], [0.0405, 0.0528], [0.0695, 0.0550], [0.0695, 0.0440]], 0x2a2c2e, { ...tilt, arc: 2.06, m: SOFT });
  const at = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r - z * 0.118 - 0.0015, z]; for (const [a, r, z] of [[1.10, 0.0602, 0.094], [-1.10, 0.0602, 0.094], [1.10, 0.0626, 0.119], [-1.10, 0.0626, 0.119], [1.10, 0.0742, 0.264], [-1.10, 0.0742, 0.264], [0.76, 0.0572, 0.0550], [-0.76, 0.0572, 0.0550]]) { const p = at(a, r, z); k.cyl(0.0034, 0.0034, 0.0030, p, STEEL, { rz: -a, n: 6, ...MET }); }
  // The screen of the wrist: dark glass in its frame, with three lines and a mark that say how one is.
  { const z = 0.1740, y = 0.0645 - z * 0.118, e = { rx: 0.186 }; k.box(0.0470, 0.0110, 0.0600, [0, y + 0.0010, z], DARK, { ...e, b: 0.004, ...DRK }); k.box(0.0380, 0.0030, 0.0460, [0, y + 0.0066, z + 0.0010], 0x0b0d0e, { ...e, m: ['glass', 0.08] }); const up = (x, dz, w, d, g, col = 0xffa854) => k.box(w, 0.0008, d, [x, y + 0.0084 - dz * 0.186, z + dz], col, { ...e, glow: g }); up(-0.0040, -0.0130, 0.0220, 0.0022, 0.55); up(-0.0070, -0.0060, 0.0160, 0.0022, 0.42); up(-0.0020, 0.0010, 0.0260, 0.0022, 0.42); up(-0.0100, 0.0110, 0.0080, 0.0080, 0.5); up(0.0060, 0.0110, 0.0120, 0.0020, 0.3, 0xd8d2c4); for (const q of [-1, 1]) for (const dz of [-0.024, 0.024]) k.cyl(0.0022, 0.0022, 0.0020, [q * 0.0190, y + 0.0068 - dz * 0.186, z + dz], STEEL, { rx: 0.186, n: 8, ...MET }); k.cyl(0.0040, 0.0040, 0.0070, [0.0250 * s, y + 0.0015, z - 0.010], RUST, { rz: 1.571, n: 14, ...LAC }); }
  [FINE.k, FINE.edge, FINE.tex] = was; return join(B, cell * 2.6, k);
}

function upper(s, c, cell) {
  const B = new Body({ c: SLEEVE, m: ['cloth', 0.86], k: 0.02, size: 0.4, crisp: 1, fold: 0.0105, grain: 8, rough: 0.004, paint: used }); B.j('r', null, 0, 0, 0); const P = [[0, 0, -0.02, 0.062], [0, 0, 0.05, 0.071], [0, 0, 0.20, 0.075], [0, 0, 0.48, 0.087]]; P.forEach((p, i) => { if (i) B.f('r', P[i - 1].slice(0, 3), p.slice(0, 3), P[i - 1][3], p[3], { k: 0.02 }); });
  B.f('r', [0, -0.046, -0.030], [0, -0.056, 0.030], 0.034, 0.030, { k: 0.004, s: [1.1, 0.72, 1], c: PAD, m: SOFT }); for (const z of [-0.022, 0.002, 0.026]) B.dig('r', [-0.040, -0.080, z], [0.040, -0.080, z], 0.0035, 0.0035, { k: 0.002, c: 0x101214 });
  return join(B, cell * 3.4, new Kit());
}

// One piece, as lists of points. t: 'brazo:' and then how it holds ('grip' a pistol grip, 'pole' a shaft, 'under' from below), the side (1 the right one, −1 the left one), which piece, the colour and the detail.
// It takes its time, so it is made apart from the game, as the creatures are (herd.js).
export const limb = t => { const [how, s, part, c, q] = t.slice(6).split(','), cell = [0.0056, 0.0036, 0.0027, 0.0023][+q]; RICH = [[1, 18], [1.6, 28], [2.2, 40], [2.2, 48]][+q]; return part === 'up' ? upper(+s, +c, cell) : part === 'fore' ? fore(+s, +c, cell) : hand(how, +s, +c, cell); };
