import { Actor, V3, Q } from './engine/engine.js';
import { letters } from './engine/letters.js';
import { clamp, lerp, ss, io, outX, inX, outB, seg, path, shake, travel, flat, cells, shelf } from './engine/kit.js';
import { eurodrone, tornado, ravenstorm, tanker } from '/assets/cv/aircraft.js';
import { Builder, MAT } from '/assets/cv/geometry.js';

const { sin, cos, PI, min, max, abs, floor, hypot, sqrt } = Math, D = PI / 180;

export function build(E) {
  const A = {}, M = {};
  const look = (pos, at, fov = 35, roll = 0, up = [0, 1, 0]) => { E.cam.position.set(...pos); E.cam.up.set(...up); E.cam.lookAt(...at); E.cam.fov = fov; if (roll) E.cam.rotateZ(roll); };
  const model = k => M[k] ||= ({ eurodrone, tornado, ravenstorm, tanker })[k]({ q: k === 'tanker' ? 2 : 2 });
  const PAINT = {
    eurodrone: { paint: [.44, .46, .48], paintTop: [.15, .16, .17], rough: .33 }, tornado: { paint: [.27, .295, .315], paintTop: [.032, .033, .035], rough: .36 },
    ravenstorm: { paint: [.052, .055, .060], paintTop: [.03, .03, .032], rough: .33, decal: 2 }, tanker: { paint: [.50, .52, .54], paintTop: [.1, .1, .1], rough: .3, decal: 1, detail: .7 }
  };
  const plane = (k, id = k) => { if (!A[id]) A[id] = E.add(new Actor(E, model(k), PAINT[k])); const a = A[id]; a.visible = true; a.fn = null; a.spin = [0, 0]; a.sweep = 0; const u = a.u; u.uPaint.value.set(...PAINT[k].paint); u.uPrimer.value.set(.40, .50, .10); u.uPulse.value.set(-99, 5, .5, 0); u.uFlame.value = 0; u.uScreens.value = 0; u.uIce.value = 0; return a; };
  const place = (a, p, yaw = 0, pitch = 0, roll = 0) => { a.mesh.position.set(...p); a.mesh.rotation.set(pitch, yaw, roll, 'YXZ'); };
  const set = o => Object.assign(E.p, o);
  // World position and direction of a nozzle, for the reheat plume.
  const plume = (a, e, { len = 7, r = .36, at = [[.5, .13, 7.2], [-.5, .13, 7.2]], c = [1, .36, .07] } = {}) => { if (e <= 0) return []; a.mesh.updateMatrixWorld(true); const d = V3(0, 0, 1).transformDirection(a.mesh.matrixWorld); return at.map(p => { const w = V3(...p).applyMatrix4(a.mesh.matrixWorld); return { p: [w.x, w.y, w.z], d: [d.x, d.y, d.z], r, len: len * (.55 + .45 * min(1, e)), c: c.map(v => v * e) }; }); };

  // Skin turns to glass from nose to tail. front runs in metres along the aircraft.
  const xray = (front, { lift = .55, back = -1, depth = .93 } = {}) => (P, S) => {
    if (P.name === 'duct' || P.name === 'duct end') { S.fade = ss(0, 1.6, front - P.s) * (1 - ss(0, 1.6, back - P.s)) * .97; return; }
    if (P.layer !== 'skin' && P.layer !== 'glass') return;
    const w = 1.6, e = ss(0, w, front - P.s) * (1 - ss(0, w, back - P.s)); if (e <= 0) return;
    const l = sin(PI * clamp(e)) * lift + e * .05; S.p[0] += P.out[0] * l; S.p[1] += P.out[1] * l; S.p[2] += P.out[2] * l;
    const q = Q.axis(P.long[0], P.long[1], P.long[2], sin(PI * e) * (P.rnd - .5) * 1.1); S.q = Q.mul(q, S.q);
    S.fade = clamp(e * 1.15) * depth; S.glow = sin(PI * e) * .10;
  };

  // ---------- 1. The Tornado tears out of the cloud and time stops ----------
  // World frame: the aircraft freezes at the origin, the clouds do not move.
  const PV = [[0, 250], [3.3, 250], [3.62, 6], [4.2, 1.6], [7.3, 1.2], [7.6, 40], [7.95, 170], [8.6, 420]], PZ = travel(3.62, PV), CV = [[0, 190], [3.15, 190], [3.5, 0]], CZ = travel(3.5, CV);
  const open = {
    dur: 7.2,
    update(T, E) {
      const t = T < 2.3 ? T * 3.3 / 2.3 : T + 1;
      const a = plane('tornado'), z = travel(t, PV) - PZ, r = ss(2.6, 3.7, t), go = ss(7.3, 8.4, t);
      const p = [lerp(-9, 0, ss(1.6, 3.5, t)), lerp(-26, 0, ss(1.8, 3.55, t)) + go * go * 40, z];
      place(a, p, PI - .05 + lerp(-.12, 0, r), lerp(.16, .05, r) + go * .28, lerp(-1.15, .22, r) - go * .7 + sin(t * 1.3) * .012); a.visible = t > 2.2;
      a.sweep = lerp(40 * D, 0, ss(3.0, 4.3, t)) + go * 40 * D; a.u.uFlame.value = 5 + 40 * ss(7.25, 7.6, t); a.u.uScreens.value = 7;
      const front = lerp(-2, 20, seg(t, 4.0, 5.75)), back = lerp(-3, 20, io(seg(t, 6.8, 7.4)));
      a.fn = xray(front, { back }); a.u.uPulse.value.set(front - .5, 1.6, .22, 1.1 * ss(4.4, 5.2, t)); a.u.uPulseCol.value.set(26, 6.2, .5);
      const k = t < 3.5 ? [lerp(5, 1.6, ss(1, 3.5, t)), lerp(9, -1.3, ss(1.2, 3.5, t)), CZ - travel(t, CV) + 13.2] : path(t, [[3.5, [1.6, -1.3, 13.2]], [4.1, [9.2, -2.2, 12.2]], [5.0, [17.2, -1.2, 5.6]], [6.0, [19.4, 1.8, -1.6]], [6.9, [16.8, 4.2, -10.5]], [7.4, [12.4, 4.4, -17]], [7.9, [8.6, 3.4, -21]], [8.5, [6, 2.6, -24]]]);
      const drift = (travel(clamp(t, 3.5, 7.3), PV) - PZ) * ss(3.5, 4, t); if (t >= 3.5) k[2] += drift;
      const at = t < 3.5 ? [lerp(0, .1, ss(2, 3.5, t)), lerp(-24, .2, ss(1.0, 3.3, t)), min(k[2] - 60, 0)] : path(t, [[3.5, [.1, .2, 0]], [4.4, [0, .1, 1.2]], [5.2, [0, .1, 1.4]], [6.6, [0, .4, .2]], [7.3, [0, .7, 1]], [7.7, [0, 3, 24]], [8.5, [-4, 26, 190]]]);
      if (t >= 3.5) at[2] += drift;
      const hit = Math.exp(-abs(t - 3.42) * 4.2), sh = shake(t, .02 + .42 * hit + .35 * ss(7.2, 7.5, t) * (1 - ss(7.8, 8.4, t)));
      look([k[0] + sh[0], k[1] + sh[1], k[2]], at, path(t, [[0, 54], [2.6, 50], [3.4, 58], [4.1, 40], [5.2, 34], [7.1, 34], [7.7, 50], [8.5, 46]]), lerp(-.05, .05, ss(3.2, 4.2, t)) + sh[2] * .02);
      const b = ss(2.2, 2.6, t);
      set({ sunAz: 24, sunEl: 4, alt: 2600, haze: 1.1, base: -330, bias: 56, flow: [-420, 0, 300], amp: [400, 170, 66, 26], soft: 10, sigma: .07, steps: 260, bump: [[-6, -205, 78, 86 * ss(0, 1.5, t)]], shC: p, shR: 11, exp: .25, shade: [.85, 1.0, 1.45], focus: max(6, V3(...p).distanceTo(E.cam.position)), aperture: .03 * ss(3.4, 4, t) * (1 - ss(7.2, 7.5, t)),
        envAt: [0, 4, 6], flames: plume(a, 26 * ss(7.22, 7.5, t), { len: 9 }), bloom: .06, vig: .6, sat: 1.12, gain: [1.02, .99, 1.0], lift: [0, .004, .014],
        keys: t > 4 ? [{ p: [p[0], p[1] + .3, p[2] + 4], c: [7, 1.8, .2].map(v => v * ss(4.2, 5, t) * (1 - ss(6.9, 7.3, t))) }, { p: [p[0], p[1] + .2, p[2] - 3], c: [6, 1.6, .2].map(v => v * ss(5, 5.8, t) * (1 - ss(6.9, 7.4, t))) }] : [], bore: { a: [-9, -26, -420], b: p, w: 9 * b, plume: [26 * ss(2.62, 3.3, t), 270, .012, t * .02] } });
    }
  };

  // ---------- 2. The name stands in the clouds ----------
  let name, O;
  const title = {
    dur: 4.8,
    async load() { const m = await letters(['CÉSAR SOLLA', 'GONZÁLEZ'], { cap: 27, depth: 9.5, bevel: .32, leading: 1.34 }); name = E.add(new Actor(E, m, { rough: .5, detail: 0 })); O = m.parts.find(p => p.ch === 'O').home; const x = m.parts.map(p => p.home[0]); name.mid = (min(...x) + max(...x)) / 2; },
    update(t, E) {
      const ry = .16; name.visible = true; place(name, [-name.mid * cos(ry) + 0, 27, -200 + name.mid * sin(ry)], ry); name.mesh.updateMatrixWorld(true); const o = V3(...O).applyMatrix4(name.mesh.matrixWorld);
      const a = plane('tornado'), u = t / 4.8, T0 = 1.2, K = [[-.1, [14, 17, 66]], [.32, [15, 23, -6]], [.75, [o.x + 13, o.y + 3, -104]], [T0, [o.x, o.y, o.z]], [1.55, [o.x - 14, o.y + 4, o.z - 70]], [2.4, [o.x - 70, o.y + 66, o.z - 220]], [3.6, [o.x - 190, o.y + 190, o.z - 380]], [5, [o.x - 380, o.y + 300, o.z - 500]]], p = path(t, K), q = path(t + .02, K);
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], roll = path(t, [[-.1, .5], [.32, .15], [.75, .9], [T0 - .06, 1.57], [1.45, 1.5], [2.2, .9], [3.8, 1.1]]);
      place(a, p, Math.atan2(-d[0], -d[2]), Math.atan2(d[1], hypot(d[0], d[2])), roll); a.sweep = 40 * D; a.u.uFlame.value = 34; a.u.uScreens.value = 1;
      const sh = shake(t, .7 * Math.exp(-t * 2.4));
      look([lerp(-16, 10, io(u)) + sh[0], lerp(7, 15, ss(0, 1, u)) + sh[1], lerp(32, 2, outX(u * .8))], [lerp(3, 0, u), lerp(21, 19, u), -200], lerp(48, 42, ss(0, 1, u)), .015);
      set({ sunAz: 14, sunEl: 2.8, alt: 2600, haze: 1, base: -257, bias: 40, flow: [383, 0, 660 - 26 * t], amp: [420, 150, 50, 16], steps: 240, shC: [0, 14, -190], shR: 150, exp: .345, focus: 200, soft: 14, sigma: .05, shade: [.75, .95, 1.4], bump: [[0, -196, 130, 22], [-120, -120, 70, 18]],
        wake: { g: 60, b: 4, sink: .02, x: p[0], y: p[1], z: p[2] + 8, rc: 5, fall: .006 }, envAt: [0, 40, -120], flames: plume(a, 30, { len: 10 }), bloom: .06, sat: 1.14, con: 1.1, keys: [{ p: [-34, 60, 40], c: [1.14e6, 1.16e6, 1.23e6] }] });
    }
  };

  // ---------- 3. Data: every part of an aircraft on a white floor ----------
  const GREEN = [.235, .315, .055];
  const ground = () => {
    if (!A.floor) {
      const R = 600, a = A.floor = E.add(new Actor(E, { parts: [{ home: [0, 0, 0], spin: null }], position: new Float32Array([-R, 0, -R, R, 0, -R, R, 0, R, -R, 0, R]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), size: new Float32Array(8), sa: new Float32Array(8), mat: new Float32Array(4).fill(MAT.PAINT), part: new Float32Array(4), index: new Uint32Array([0, 2, 1, 0, 3, 2]) }, { detail: 0, rough: .62 }));
      a.cast = false;
    }
    A.floor.visible = true; return A.floor;
  };
  const LOOK = { white: [.74, .75, .75], blue: [.012, .070, .235], violet: [.105, .070, .29], navy: [.008, .036, .098], grey: [.20, .205, .21] };
  const studio = ({ c = LOOK.white, key = 3.1, amb = 1, ...o } = {}) => { ground().u.uPaint.value.set(...c); const b = c.map(v => v * (key * .24 + 1.12 * amb) + .075 * amb); set({ studio: 1, clouds: 0, sunAz: -128, sunEl: 40, sunE: key, sunColor: [1, .985, .96], sunSize: .05, amb, floorC: c, back: b, floor: [34, 110, 0, 0], exp: .62, neutral: 1, bloom: .025, vig: .3, grain: .010, sat: 1.06, con: 1.04, sunVis: 1, ...o }); };
  const CAT = [['Wing skin'], ['Body skin'], ['Connectors'], ['Ribs'], ['Nacelles'], ['Harness'], ['Engines'], ['Frames'], ['Computers'], ['Spars'], ['Tail skin'], ['Propellers']];
  const cat = P => {
    const [x, y, z] = P.home, n = P.name;
    if (n === 'cowl' || n === 'inlet') return 'Nacelles';
    if (P.kind === 'panel') return z > 3.2 && (y > .85 || abs(x) > .6 && y > 1) ? 'Tail skin' : abs(x) > .78 ? 'Wing skin' : 'Body skin';
    if (P.layer === 'skin') return 'Tail skin'; if (P.kind === 'rib') return 'Ribs'; if (P.kind === 'frame' || n === 'deck' || n === 'wing box') return 'Frames'; if (P.kind === 'spar' || P.kind === 'stringer') return 'Spars';
    if (n === 'connector') return 'Connectors'; if (P.kind === 'tube' && P.layer === 'data' && n !== 'strut') return 'Harness'; if (P.kind === 'blade' || n === 'spinner') return 'Propellers'; if (P.layer === 'power') return 'Engines'; return 'Computers';
  };
  const BASE = 11.6; let KN;
  const plan = () => {
    if (KN) return KN;
    const mo = model('eurodrone'), ps = mo.parts, by = {}; ps.forEach((P, i) => { let r = 0; for (let v = P.v0; v < P.v1; v++) r = max(r, hypot(mo.position[v * 3], mo.position[v * 3 + 1], mo.position[v * 3 + 2])); P.rad = r; P.idx = i; (by[P.cat = cat(P)] ||= []).push(P); });
    const bars = Object.entries(by).sort((a, b) => b[1].length - a[1].length), chart = [], cols = 5, c = .62, bw = cols * c, gap = .82, W = bars.length * (bw + gap) - gap;
    bars.forEach(([k, l], b) => { l.sort((p, q) => q.size[0] * q.size[1] - p.size[0] * p.size[1]); const as = l.map(P => P.size[1] / P.size[0]).sort((p, q) => p - q)[l.length >> 1], n = clamp(Math.round(sqrt(as / .04)), 1, 5), cw = bw / n, ch = c / 5 * n; l.forEach((P, i) => { const s = min(cw * .88 / P.size[0], ch * .92 / P.size[1], cw * .62 / P.rad, 4); chart[P.idx] = { p: [-W / 2 + b * (bw + gap) + (i % n + .5) * cw, P.size[2] * s / 2 + .01, BASE - (floor(i / n) + .5) * ch], s, b, r: floor(i / n) * n / 5 }; }); });
    // Flat lay: tidy rows, tallest first inside each family.
    const kn = [], put = (l, z, w, o) => { const r = shelf(l, { width: w, gap: .13, z0: z, ...o }); for (const [P, [x, zz]] of r.at) kn[P.idx] = { p: [x, P.size[2] * (o?.scale || 1) / 2 + .01, zz], s: o?.scale || 1 }; return r.end; };
    const tall = l => l.slice().sort((p, q) => q.size[1] - p.size[1] || q.size[0] - p.size[0]), long = P => P.size[0] > 6;
    const w = 41; let z = -12.6;
    z = put(tall([...by['Frames'], ...by['Engines']]), z, w) + .12; z = put(tall(by['Body skin']), z, w) + .12; z = put(tall([...by['Nacelles'], ...by['Tail skin']]), z, w) + .12; z = put(tall([...by['Propellers'], ...by['Computers'], ...by['Connectors']]), z, w) + .12;
    z = put(tall(by['Wing skin']), z, w) + .12; z = put(tall(by['Ribs']), z, w) + .12; z = put(tall([...by['Harness'].filter(P => !long(P)), ...by['Spars'].filter(P => !long(P))]), z, w, { scale: 1 }) + .12; z = put(tall([...by['Spars'].filter(long), ...by['Harness'].filter(long)]), z, w);
    const mid = (z - 12.6) / 2; kn.forEach(k => { k.p[2] -= mid; });
    let sum = 0; const total = ps.length, line = bars.map(([k, l], b) => { sum += l.length; return [-W / 2 + b * (bw + gap) + bw / 2, .75, BASE - sum / total * 22.6]; });
    return KN = { bars, chart, kn, W, bw, gap, line, depth: z + 12.6, flat: ps.map(flat) };
  };
  const data = {
    dur: 7.2,
    async load() {
      const { bars, W, bw, gap, line, depth } = plan(); console.warn('flat lay depth', depth.toFixed(1), bars.map(([k, l]) => k + ' ' + l.length).join(', '));
      A.labels = []; for (let i = 0; i < bars.length; i++) { const [k, l] = bars[i], x = -W / 2 + i * (bw + gap) + bw / 2; const a = E.add(new Actor(E, await letters([k], { cap: .4, depth: .03, bevel: .004, align: 'center', mat: MAT.WHITE }), { detail: 0 })), b = E.add(new Actor(E, await letters([String(l.length)], { cap: .66, depth: .03, bevel: .004, align: 'center', mat: MAT.WHITE }), { detail: 0 })); a.at = [x, .02, BASE + .85]; b.at = [x, .02, BASE - Math.ceil(l.length / 5) * .62 - .3]; b.n = i; a.n = i; A.labels.push(a, b); }
      const b = new Builder({ q: 2, cg: 0 }), P = line; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 8; j++) { const p = lerp(P[i], P[i + 1], j / 8), q = lerp(P[i], P[i + 1], (j + 1) / 8); b.tube([p, q], .075, { mat: MAT.WHITE, meta: { f: (i + j / 8) / (P.length - 1) } }); } P.forEach((p, i) => b.lathe([[-.2, 0], [-.17, .11], [-.06, .19], [.06, .19], [.17, .11], [.2, 0]], { o: p, mat: MAT.WHITE, meta: { f: i / (P.length - 1) }, crease: .3 }));
      A.pareto = E.add(new Actor(E, b.finish({}), { detail: 0 }));
    },
    update(t, E) {
      const { chart, kn, flat: fl } = plan(), a = plane('eurodrone'), H = 2.7; a.u.uPrimer.value.set(...GREEN); ground(); place(a, [0, H, 0]);
      a.spin = [t * 6 * ss(6.2, 7.2, t), -t * 6 * ss(6.2, 7.2, t)];
      a.fn = (P, S, i) => {
        const k = kn[i], c = chart[i], home = S.p.slice(), hq = S.q.slice();
        const d = clamp((k.p[0] + 21) / 42) * .5 + P.rnd * .3, e = seg(t, .55 + d, 1.05 + d), f = io(e), fl0 = P.rnd * 6.28;
        const m = io(seg(t, 2.25 + c.b * .045 + c.r * .012, 3.15 + c.b * .045 + c.r * .012));
        const ord = P.layer === 'structure' ? 0 : P.layer === 'skin' ? .52 : .28, h0 = 4.72 + ord * 1.05 + clamp(P.s / 16) * .42 + P.rnd * .1, h = io(seg(t, h0, h0 + .82));
        const fp = [k.p[0] + (1 - f) * sin(fl0 * 3) * 1.6, k.p[1] + (1 - f) * (1.2 + ((P.rnd * 7.31) % 1) * 7.5 + sin(t * .8 + fl0) * .25), k.p[2] + (1 - f) * cos(fl0 * 5) * 1.6], fq = Q.mul(Q.axis(...[[1, 0, 0], [0, 0, 1], [.6, .8, 0]][i % 3], (1 - f) * (P.rnd * 5 - 2.5 + t * (P.rnd - .5) * .9)), fl[i]);
        let p = lerp(fp, c.p, m), q = fq, s = lerp(k.s, c.s, m); p[1] += sin(PI * m) * (.5 + P.rnd * 1.6);
        p[1] -= H; if (h > 0) { const w = sin(PI * h); p = lerp(p, home, h); p[1] += w * 1.2; p[0] += w * (P.rnd - .5) * 3; q = Q.slerp(q, hq, h); s = lerp(s, 1, h); }
        S.p = p; S.q = q; S.s = s;
      };
      const l = ss(2.9, 3.5, t) * (1 - ss(4.7, 5.0, t));
      for (const b of A.labels) { const v = outB(seg(t, 2.75 + b.n * .05, 3.15 + b.n * .05)) * (1 - ss(4.66, 4.95, t)); b.visible = v > .01; b.mesh.position.set(b.at[0], b.at[1], b.at[2]); b.mesh.rotation.set(-PI / 2, 0, 0); b.mesh.scale.set(v, v, v); }
      const pr = A.pareto; pr.visible = t > 3.2 && t < 5; const g = seg(t, 3.3, 4.3) * 1.05; pr.fn = (P, S) => { S.s = outB(seg(g, P.f, P.f + .04)) * (1 - ss(4.66, 4.95, t)); };
      const cam = path(t, [[0, [-15, 3.4, 13]], [.9, [-11, 5.0, 14.5]], [1.9, [0, 37, 3.4]], [2.4, [0, 38, .6]], [3.1, [0, 47.5, .3]], [4.5, [0, 46, .3]], [5.3, [-6, 31, -5]], [6.25, [-19, 6.4, -13.5]], [7.2, [-8.6, 4.3, -1.6]]]);
      const at = path(t, [[0, [-2, 3.4, -1]], [.9, [-1, 1.4, 0]], [1.9, [0, 0, 0]], [2.4, [0, 0, 0]], [3.1, [0, 0, 0]], [4.5, [0, 0, 0]], [5.3, [0, 1, 0]], [6.25, [-.4, 2.7, .2]], [7.2, [-2.1, 3.4, 2.4]]]);
      look(cam, at, path(t, [[0, 40], [2.2, 34], [4.5, 34], [6.25, 40], [7.2, 34]]), path(t, [[0, -.10], [1.9, .02], [4.4, -.01], [6, 0], [7.3, 0]]), lerp([0, 1, 0], [0, 0, -1], ss(.9, 2.0, t) * (1 - ss(4.6, 5.9, t))));
      studio({ c: globalThis.FLOOR || LOOK.violet, shC: [0, 1, 0], shR: 27, focus: hypot(cam[0] - at[0], cam[1] - at[1], cam[2] - at[2]), aperture: .05 * (1 - ss(1, 1.8, t)) });
    }
  };

  // ---------- 4. Power: the nacelle opens and every module gets verified ----------
  const MODULES = [['Propeller', -3.05, 9.86], ['Gearbox', -1.05, 10.5], ['Turbine', -.45, 10.82], ['Combustor', .15, 11.1], ['Compressor', .8, 11.5], ['Accessories', 1.4, 11.82]];
  const power = {
    dur: 7.2,
    async load() {
      A.tags = []; let i = 0;
      for (const [k, ax, s] of MODULES) { const a = E.add(new Actor(E, await letters([k], { cap: .105, depth: .012, bevel: .002, align: 'center', mat: MAT.WHITE }), { detail: 0 })); a.k = [ax, s - 7.7, i++]; A.tags.push(a); }
      const b = new Builder({ q: 2, cg: 0 }); MODULES.forEach(([k, ax, s], i) => { b.tube([[i, 0, 0], [i + .035, -.045, 0], [i + .125, .075, 0]].map(p => [p[0] - i, p[1], p[2]]), .011, { mat: MAT.ORANGE, meta: { i }, step: .004 }); }); A.ticks = E.add(new Actor(E, b.finish({}), { detail: 0 }));
      const r = new Builder({ q: 1, cg: 0, seed: 4 }); for (let n = 0; n < 900; n++) r.box([0, 0, 0], [.009, .009, .03], { mat: MAT.WHITE, bevel: .002 }); A.rain = E.add(new Actor(E, r.finish({}), { detail: 0 }));
    },
    update(t, E) { E.T < 4.8 ? engine(t, E) : icing((t - 4.8) * 1.2, E); }
  };
  const engine = (t, E) => {
    const a = plane('eurodrone'), H = 2.7; a.u.uPrimer.value.set(...GREEN); const e = io(seg(t, .2, 1.7)), c = io(seg(t, 0, 1.1)), lift = io(seg(t, .05, 1.4)); ground(); place(a, [0, H, 0]);
    const sp = 43 * .8 + t * 8 - Math.min(t, .8) * Math.min(t, .8) * 5 - max(0, t - .8) * 8; a.spin = [sp, -sp]; const UP = 1.55 * lift, OUT = -1.7 * lift;
    a.fn = (P, S) => {
      const L = P.eng === -1 || P.cowl === -1 || (P.spin && P.spin.g === 1);
      if (!L) { if (P.layer === 'skin') S.fade = 1.17 * io(seg(t, .1, 1.0)); else S.s = 1 - io(seg(t, .1, .7)); return; }
      S.p[0] += OUT; S.p[1] += UP;
      if (P.name === 'cowl' || P.name === 'inlet' || P.name === 'duct') {
        const up = P.name !== 'cowl' ? -1 : P.out[1] > .3 ? 1 : P.out[1] < -.3 ? -1 : (P.s < 11 || P.s > 11.6 && P.s < 12.2 ? 1 : -1), side = abs(P.out[1]) < .3;
        S.p[1] += up * c * ((side ? 1.75 : 1.2) + (up < 0 ? .42 : 0)) + (P.name === 'cowl' ? 0 : -.35 * c); S.p[0] += P.out[0] * .45 * c * (side ? 0 : 1); S.p[2] += (P.s - 11.3) * .62 * c; S.q = Q.mul(Q.axis(0, 0, 1, -P.out[0] * up * .5 * c), S.q); return;
      }
      if (P.ax !== undefined) S.p[2] += P.ax * e;
      else if (P.kind === 'frame') { S.p[2] += (P.s - 11.2) * 1.42 * e; S.p[1] += 0; }
      else { const d = { mount: .52, exhaust: .5, pipe: .34 }[P.name] ?? .34; S.p[0] += P.out[0] * d * e; S.p[1] += P.out[1] * d * e; S.p[2] += .15 * e; }
      const m = MODULES.findIndex(q => abs(q[1] - (P.ax ?? 99)) < .3); if (m >= 0) { const f = t - 1.8 - m * .3; S.glow = .10 * Math.exp(-max(0, f) * 4) * (f > 0 ? 1 : 0); }
    };
    const X = -2.15 + OUT, Y = H + .7 + UP;
    A.tags.forEach((g, i) => { const v = outB(seg(t, 1.3 + i * .06, 1.7 + i * .06)); g.visible = v > .01; g.mesh.position.set(X, Y - 1.0, g.k[1] + g.k[0] * e); g.mesh.rotation.set(0, -PI / 2, 0); g.mesh.scale.setScalar(v); });
    const k = A.ticks; k.visible = true; k.fn = (P, S) => { const f = outB(seg(t, 1.8 + P.i * .3, 2.0 + P.i * .3), 2.6), q = MODULES[P.i]; S.q = Q.mul(Q.axis(0, 1, 0, -PI / 2), S.q); S.p = [X, Y - 1.27, q[2] - 7.7 + q[1] * e]; S.s = f * 1.35; S.glow = .4; };
    const cam = path(t, [[0, [-8.6, 4.3, -1.6]], [.9, [-10.2, 4.9, .6]], [2.0, [-11.2, 5.2, 1.9]], [4.9, [-10.5, 4.95, 3.2]]]), at = path(t, [[0, [-2.1, 3.4, 2.4]], [1.0, [-3.2, 4.4, 2.35]], [2, [-3.8, 4.72, 2.3]], [4.9, [-3.8, 4.72, 2.45]]]);
    look(cam, at, path(t, [[0, 34], [2, 39], [4.4, 37.5]]));
    studio({ c: LOOK.navy, shC: [-1, 3.0, 2], shR: 15, key: 4.4, sunAz: -112, sunEl: 44, focus: hypot(cam[0] - X, cam[1] - Y, cam[2] - 2.4), aperture: .03, exp: .75 });
  };
  const icing = (t, E) => {
    const a = plane('eurodrone'), p = [0, 0, 0]; place(a, p, 0, .02, .05 + sin(t * 1.1) * .015); a.spin = [t * 17, -t * 17]; const grow = ss(.1, 1.7, t), off = ss(2.0, 2.15, t); a.u.uIce.value = 1.15 * grow * (1 - off);
    a.fn = (P, S) => { S.ice = 1; if (P.kind === 'panel' || P.kind === 'blade' || P.name === 'spinner') S.glow = .05 * off * Math.exp(-(t - 2.1) * 4); };
    const R = A.rain; R.visible = true; R.fn = (P, S, i) => { const h = i * .61803, x = (h % 1) * 9 - 6.5, y = ((i * .7548) % 1) * 6 - 2, z0 = ((i * .5698) % 1) * 26, z = ((z0 + t * 62) % 26) - 12; S.p = [x, y, z]; S.s = .5 + ((i * .377) % 1) * .9; };
    const sh = shake(t, .02 + .08 * Math.exp(-abs(t - 2.1) * 6)), cam = path(t, [[0, [-5.0, 1.5, -2.6]], [1.8, [-4.35, 1.25, -1.1]], [3.1, [-5.2, 1.9, -2.4]]]);
    look([cam[0] + sh[0], cam[1] + sh[1], cam[2]], path(t, [[0, [-1.9, .75, 2.6]], [3.1, [-1.8, .8, 2.7]]]), 38, -.03);
    set({ sunAz: 158, sunEl: 7, sunE: 20, alt: 3400, haze: 1, tint: [.72, .92, 1.2], base: -330, bias: 40, flow: [700, 0, 300 - t * 150], amp: [360, 170, 66, 24], soft: 12, sigma: .06, steps: 220, shC: [-2, .5, 1], shR: 8, exp: .30, shade: [.7, .95, 1.5], focus: 5.0, aperture: .02, bloom: .09, sat: 1.0, con: 1.12, envAt: [0, 0, 0], keys: [{ p: [-6.5, 3.2, -5.0], c: [34, 46, 62] }] });
  };

  // ---------- 5. Programme: refuelling at golden hour, then the plan drawn in contrails ----------
  const PODS = [[21.76, .11, 7.59], [-21.76, .11, 7.59]], NSEG = 52, HL = 17.5, TIP = [1.12, .86, -6.0];
  const hoses = () => {
    if (!A.hose) {
      const b = new Builder({ q: 2, cg: 0, seed: 8 });
      for (const m of [0, 1]) for (let i = 0; i < NSEG; i++) b.tube([[0, 0, -HL / NSEG * .56], [0, 0, HL / NSEG * .56]], .036, { mat: MAT.BLACK, meta: { hose: m, i }, seg: 10 });
      for (const m of [0, 1]) {
        b.lathe([[-.34, .036], [-.3, .075], [-.1, .09], [0, .11], [.05, .11], [.05, .07]], { mat: [MAT.BLACK, MAT.STEEL, MAT.STEEL, MAT.ALU, MAT.ALU], meta: { drogue: m }, pivot: [0, 0, 0] });
        for (let i = 0; i < 28; i++) { const c = cos(i / 28 * 6.2832), s = sin(i / 28 * 6.2832); b.tube([[c * .1, s * .1, -.02], [c * .19, s * .19, .3], [c * .33, s * .33, .66]], .0075, { mat: MAT.STEEL, meta: { drogue: m }, pivot: [0, 0, 0], step: .06 }); }
        b.lathe([[.5, .285], [.56, .335], [.68, .385], [.74, .36], [.7, .345], [.58, .305], [.5, .285]], { mat: MAT.WHITE, meta: { drogue: m }, pivot: [0, 0, 0], seg: 56 }); b.lathe([[.6, .388], [.63, .395], [.66, .392]], { mat: MAT.ORANGE, meta: { drogue: m }, pivot: [0, 0, 0], seg: 56 });
      }
      for (const m of [0, 1]) { b.tube([[.72, .3, -4.1], [.98, .62, -4.5], [1.1, .82, -5.0], [1.12, .86, -5.9]], .042, { mat: MAT.PAINT, meta: { probe: m }, pivot: [0, 0, 0], seg: 12 }); b.lathe([[-6.0, 0], [-5.98, .028], [-5.9, .034], [-5.82, .046], [-5.7, .046]], { o: [1.12, .86, 0], mat: MAT.STEEL, meta: { probe: m }, pivot: [0, 0, 0] }); }
      A.hose = E.add(new Actor(E, b.finish({}), { detail: 0, paint: PAINT.tornado.paint }));
    }
    A.hose.visible = true; return A.hose;
  };
  const programme = { dur: 9.6, update(t, E) { E.T < 4.8 ? refuel(t, E) : plan2(t - 4.8, E); } };
  const refuel = (t, E) => {
    const T = plane('tanker'), h = hoses(); place(T, [0, 0, 0], 0, .012, 0); T.spin = [t * 31, -t * 31];
    const hook = [io(seg(t, .15, .62)), 1], sway = m => [sin(t * 1.7 + m * 2) * .10, cos(t * 1.3 + m) * .08, 0], end = m => { const s = sway(m); return [PODS[m][0] + s[0] + (m ? .5 : -.5), PODS[m][1] - 4.4 + s[1], PODS[m][2] + HL * .955 - .35 * hook[m]]; };
    const curve = (m, u) => { const a = PODS[m], e = end(m), k = 1 - Math.pow(1 - u, 1.65), hit = m === 0 ? Math.exp(-max(0, t - .62) * 3) * (t > .62 ? 1 : 0) : 0, w = hit * sin((u * 9 - (t - .62) * 16)) * .22 * u * (1 - u) * 4; return [lerp(a[0], e[0], k), lerp(a[1], e[1], Math.pow(u, .82)) + w, lerp(a[2], e[2], u)]; };
    const dirq = (p, q) => { const d = V3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), k = V3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(k); return Q.basis([k.x, k.y, k.z], [y.x, y.y, y.z], [d.x, d.y, d.z]); };
    const J = ['tornado', 'tornado2'].map((id, m) => { const a = plane('tornado', id), e = end(m), gap = (1 - hook[m]) * 1.9, p = [e[0] - TIP[0], e[1] - TIP[1] - (1 - hook[m]) * .18, e[2] - TIP[2] + .06 + gap]; place(a, p, 0, .035, sin(t * 1.1 + m) * .012); a.mesh.position.y -= .21; a.sweep = 0; a.u.uFlame.value = 3; a.u.uScreens.value = 1.5; return a; });
    h.fn = (P, S) => {
      if (P.hose !== undefined) { const p = curve(P.hose, P.i / NSEG), q = curve(P.hose, (P.i + 1) / NSEG); S.p = lerp(p, q, .5); S.q = dirq(p, q); }
      else if (P.drogue !== undefined) { S.p = end(P.drogue); S.q = dirq(curve(P.drogue, .94), curve(P.drogue, 1)); }
      else { const j = J[P.probe].mesh; const q = [j.quaternion.x, j.quaternion.y, j.quaternion.z, j.quaternion.w]; S.p = [j.position.x, j.position.y, j.position.z]; S.q = q; }
    };
    const e = end(0), cam = path(t, [[0, [e[0] + 3.4, e[1] + .55, e[2] - 2.6]], [.9, [e[0] + 4.6, e[1] + .8, e[2] - 3.6]], [2.2, [e[0] + 21, 6, -4]], [3.6, [31, 21, -47]], [4.9, [20, 25, -58]]]), at = path(t, [[0, [e[0] - .2, e[1] + .1, e[2] + .9]], [.9, [e[0] - .4, e[1] + .1, e[2] + 1.4]], [2.2, [10, -2.5, 15]], [3.6, [1, -4, 8]], [4.9, [0, -4.5, 8]]]), sh = shake(t, .03 + .1 * Math.exp(-abs(t - .62) * 9));
    look([cam[0] + sh[0], cam[1] + sh[1], cam[2]], at, path(t, [[0, 32], [.9, 33], [2.2, 44], [3.6, 42], [4.9, 40]]), .02);
    const wide = ss(1.0, 2.4, t); set({ sunAz: -118, sunEl: 6.5, alt: 3200, haze: 1.05, base: -430, bias: 30, flow: [900, 0, 200 - t * 200], amp: [400, 160, 56, 18], soft: 14, sigma: .05, steps: 220, shC: lerp([e[0], e[1], e[2] + 4], [0, 0, 4], wide), shR: lerp(12, 46, wide), exp: .25, shade: [.8, .98, 1.4], focus: V3(...cam).distanceTo(V3(...at)), aperture: .03 * (1 - wide), envAt: [0, 0, 0], bloom: .06, sat: 1.1, vig: .5 });
  };
  // Seen from above: each contrail is a bar of the plan.
  const LANES = [['tanker', 0, 0], ['tornado', .55, 1], ['eurodrone', .95, 2], ['tornado2', 1.45, 3], ['ravenstorm', 1.9, 4]];
  const plan2 = (t, E) => {
    const V = 128, trails = [];
    LANES.forEach(([id, t0, l]) => { const k = id.replace(/\d/, ''), a = plane(k, id), x = 120 - l * 60, z = 250 - (t - t0) * V - 40, S = k === 'tanker' ? 1 : 2.1; a.mesh.scale.setScalar(S); place(a, [x, 0, z], 0, 0, 0); a.sweep = 0; a.spin = [t * 23, -t * 23]; a.visible = z < 330; a.u.uPaint.value.multiplyScalar(k === 'tanker' ? .8 : .42); const off = k === 'tanker' ? [9.4, 14] : k === 'eurodrone' ? [2.15 * S, 11] : [1.2, 17]; const len = 290 - (z + off[1]); if (len > 2) for (const m of k === 'ravenstorm' ? [0] : [1, -1]) trails.push({ x: x + off[0] * m, y: 0, z: z + off[1], r: k === 'tanker' ? 1.9 : 1.7, len: min(len, 520), grow: .11, d: 1.5 }); });
    const cam = [0, 560, -8]; look([sin(t * .3) * 3, 560 - t * 7, 0], [0, 0, 0], 40, 0, [-1, 0, 0]);
    set({ sunAz: 40, sunEl: 26, tint: [.94, 1, 1.12], alt: 2200, haze: .9, near: 60, sea: -1500, base: -700, thick: 60, bias: -250, flow: [700, 0, 2600 - t * 10], amp: [420, 190, 70, 24], macro: 340, soft: 14, sigma: .05, steps: 240, trails: trails.slice(0, 8), shC: [0, 0, 0], shR: 300, exp: .36, focus: 560, envAt: [0, 0, 0], bloom: .05, sat: 1.12, con: 1.1, vig: .45, fog: 1 / 40000 });
  };

  // ---------- 6. Avionics: the nervous system stays, the aircraft around it changes ----------
  const NIGHT = { moon: { az: 112, el: 15, c: [.036, .054, .094], disc: 120 }, sunAz: -24, sunEl: -2.6, sunE: 20, tint: [.40, .78, 1.45], alt: 3000, haze: 1.1, stars: 1, base: -300, bias: 30, amp: [400, 160, 56, 18], soft: 14, sigma: .05, steps: 200, exp: 4.2, bloom: .10, vig: .55, sat: 1.12, con: 1.1, shade: [1, 1, 1.15] };
  const FL3 = ['tornado', 'eurodrone', 'ravenstorm'], CUT = [-9, 4.8, 7.2, 99], SPAN = [16, 15.9, 13];
  const avionics = {
    dur: 12,
    update(t, E) { E.T < 9.6 ? nerves(t, E) : link(t - 9.6, E); }
  };
  const nerves = (t, E) => {
    const flow = [1500, 0, 500 - t * 95];
    FL3.forEach((k, i) => {
      const inn = i ? seg(t, CUT[i] - .55, CUT[i] + .75) : 1, out = i < 2 ? seg(t, CUT[i + 1] - .75, CUT[i + 1] + .55) : 0; if (inn <= 0 || out >= 1) return;
      const a = plane(k); place(a, [0, 0, 0], 0, 0, sin(t * .7) * .03); a.sweep = 0; a.spin = [t * 26, -t * 26]; a.u.uFlame.value = k === 'eurodrone' ? 0 : 2.2; a.u.uScreens.value = 1.6;
      // Darkness first: only the wiring is lit, then the skin appears as glass.
      const intro = i ? 1 : ss(1.7, 3.2, t), d = i ? 1 : 0, L = SPAN[i], w = 1 - io(inn), o = io(out), e = w > 0 ? w : o, dir = w > 0 ? -1 : 1;
      const beat = (t % 1.2) / 1.2, front = i || t > 2.4 ? -2 + beat * (L + 10) : -2 + io(seg(t, .15, 2.1)) * (L + 6);
      a.u.uPulse.value.set(front, 1.1, i || t > 2.4 ? .22 : .035, i || t > 2.4 ? .10 : 0); a.u.uPulseCol.value.set(11, 2.5, .16);
      a.fn = (P, S) => {
        const skin = P.layer === 'skin' || P.layer === 'glass';
        if (!i && t < 3.3) { if (skin) { const v = ss(0, 2.4, intro * (L + 3) - P.s); S.s = v > .001 ? 1 : 0; S.fade = lerp(.995, .80, v); } else if (P.kind !== 'tube' || P.layer !== 'data') { const v = ss(0, 2.4, intro * (L + 3) - P.s); S.fade = 1 - v; if (v < .001) S.s = 0; } }
        else if (skin) S.fade = .80;
        if (e > 0) {
          const q = clamp((P.s / L) * .5 + P.rnd * .22), m = clamp((e * 1.72 - q) / 1); if (m <= 0) return; const an = dir * m * (2.3 + P.rnd * 1.1), h = S.p, r = 1 + m * (.75 + P.rnd * .9), c = cos(an), s = sin(an), by = .15;
          S.p = [(h[0] * c - (h[1] - by) * s) * r, by + (h[0] * s + (h[1] - by) * c) * r, h[2] * (1 - m * .1) + dir * m * (P.rnd - .4) * 5]; S.q = Q.mul(Q.axis(0, 0, 1, an), Q.mul(Q.axis(P.long[0], P.long[1], P.long[2], m * (P.rnd - .5) * 5), S.q));
          S.s = 1 - ss(.55, 1, m); S.glow = .012 * sin(PI * clamp(m)); S.fade = max(0, S.fade * (1 - m * .6));
        }
      };
    });
    const cam = path(t, [[0, [-3.2, 1.3, -11.5]], [1.2, [-5.2, 1.5, -8.2]], [2.4, [-11.5, 3.0, -8.5]], [4.6, [-15.5, 4.0, -5.0]], [7.0, [-16.5, 4.6, 4.5]], [9.7, [-10.5, 4.4, 9.5]]]), at = path(t, [[0, [0, .1, -6]], [1.2, [0, .1, -3.6]], [2.4, [0, .2, -.6]], [4.6, [0, .3, .2]], [7.0, [0, .4, .2]], [9.7, [0, .3, -.2]]]), sh = shake(t, .02);
    look([cam[0] + sh[0], cam[1] + sh[1], cam[2]], at, path(t, [[0, 34], [2.4, 42], [4.6, 46], [7.0, 47], [9.7, 40]]), .02);
    set({ ...NIGHT, flow, shC: [0, 0, 0], shR: 15, focus: hypot(cam[0], cam[1], cam[2]), aperture: .02, envAt: [0, 0, 0], sunVis: 0, fade: 1 - ss(0, .9, t), keys: [{ p: [0, .3, -5], c: [1.1, .26, .03] }, { p: [0, .3, 1], c: [1.0, .24, .03] }, { p: [0, 13, 12], c: [34, 58, 96] }, { p: [15, 8, -10], c: [26, 42, 70] }] });
  };
  // Three aircraft, one picture: pulses jump between them.
  const link = (t, E) => {
    const P3 = [['tornado', [0, 0, 0], 0], ['ravenstorm', [15, -2.4, 10], 0], ['eurodrone', [-19, 6.5, 17], 0]], X = {};
    for (const [k, p] of P3) { const a = X[k] = plane(k), b = (t % 1.2) / 1.2; place(a, [p[0], p[1] + sin(t * .9 + p[0]) * .25, p[2]], 0, .01, sin(t * .7 + p[0]) * .03); a.spin = [t * 26, -t * 26]; a.u.uFlame.value = k === 'eurodrone' ? 0 : 3; a.u.uScreens.value = 1.6; a.u.uPulse.value.set(-2 + b * 24, 1.1, .2, .1); a.u.uPulseCol.value.set(11, 2.5, .16); a.fn = (P, S) => { if (P.layer === 'skin' || P.layer === 'glass') S.fade = .72 * (1 - ss(.7, 1.9, t)); }; }
    if (!A.link) { const b = new Builder({ q: 1, cg: 0 }); for (let l = 0; l < 3; l++) for (let i = 0; i < 40; i++) b.lathe([[-.5, 0], [-.34, .5], [0, .7], [.34, .5], [.5, 0]], { o: [0, 0, 0], mat: MAT.ORANGE, seg: 10, crease: .2, meta: { l, i } }); A.link = E.add(new Actor(E, b.finish({}), { detail: 0 })); }
    const n = A.link, ends = [['tornado', 'ravenstorm'], ['ravenstorm', 'eurodrone'], ['eurodrone', 'tornado']]; n.visible = true; n.u.uPulseCol.value.set(11, 2.5, .16);
    n.fn = (P, S) => { const [a, b] = ends[P.l].map(k => X[k].mesh.position), u = P.i / 39, k = 4 * u * (1 - u); S.p = [lerp(a.x, b.x, u), lerp(a.y, b.y, u) + .9 + k * 2.6, lerp(a.z, b.z, u)]; const f = ((t * .9 + P.l * .33) % 1), w = Math.exp(-Math.pow((u - f) * 7, 2)); S.s = (.05 + w * .16) * ss(P.l * .15, .5 + P.l * .15, t); S.glow = .25 + w * 2.2; };
    const cam = path(t, [[0, [-7, 4.6, -31]], [1.3, [-2, 5.4, -32]], [2.6, [4, 6.4, -33]]]); look(cam, path(t, [[0, [-2.2, 2.7, 6]], [2.6, [-1.6, 2.9, 6]]]), 42, 0);
    set({ ...NIGHT, sunEl: lerp(-2.6, -1.9, t / 2.6), exp: lerp(4.2, 3.6, t / 2.6), tint: lerp([.40, .78, 1.45], [.62, .86, 1.25], ss(0, 2.4, t)), flow: [1500, 0, -200 - t * 95], shC: [-2, 1, 7], shR: 30, focus: 36, aperture: .02, envAt: [0, 0, 0], sunVis: 0, keys: [{ p: [0, 26, 34], c: [90, 140, 230] }, { p: [30, 12, -20], c: [40, 60, 100] }] });
  };

  // ---------- 7. Finale ----------
  const finale = {
    dur: 12,
    update(t, E) { E.T < 4.8 ? flypast(t, E) : endcard(t - 4.8, E); }
  };
  const flypast = (t, E) => {
    const F4 = [['tanker', [0, 5, 30]], ['tornado', [-20, -.5, 4]], ['tornado2', [20, -.5, 4]], ['eurodrone', [-41, 2, 24]], ['ravenstorm', [38, 1, 18]], ['ravenstorm2', [0, -6.5, -10]]], adv = -travel(t, [[0, 9], [2.6, 12], [3.6, 34], [5, 96]]), k = ss(2.7, 4.8, t);
    for (const [id, p] of F4) { const a = plane(id.replace(/\d/, ''), id), sg = Math.sign(p[0]), big = id === 'tanker'; a.mesh.scale.setScalar(1); place(a, [p[0] + sg * 34 * k * k, p[1] + sin(t * .8 + p[0]) * .3 + (big ? 4 * k : id === 'ravenstorm2' ? -3 * k : 22 * k * k), p[2] + 34 + adv], 0, .015 + (sg ? .2 * k : 0), -sg * 1.0 * ss(2.6, 3.6, t) + sin(t * .7 + p[0]) * .012); a.spin = [t * 23, -t * 23]; a.u.uFlame.value = 4 + 30 * ss(2.5, 3, t); a.sweep = id.startsWith('tornado') ? 34 * D * k : 0; }
    const cam = path(t, [[0, [-13, 1.5, -40]], [2.4, [-4, 3.8, -42]], [3.8, [0, 5, -44]], [5, [0, 4, -45]]]), at = path(t, [[0, [0, 3, 20]], [2.4, [0, 4.4, 14]], [3.6, [0, 7, -6]], [4.3, [0, 14, -30]], [5, [0, 26, -60]]]); const sh = shake(t, .04 + .5 * Math.exp(-abs(t - 4.1) * 3));
    look([cam[0] + sh[0], cam[1] + sh[1], cam[2]], at, path(t, [[0, 40], [2.4, 46], [4.0, 62], [5, 66]]), 0);
    set({ sunAz: 172, sunEl: 5, alt: 2800, haze: 1.05, base: -390, bias: 40, flow: [260, 0, 900 - t * 170], amp: [420, 165, 58, 18], soft: 14, sigma: .05, steps: 220, shC: [0, 3, 46 + adv], shR: 62, exp: .27, shade: [.8, .98, 1.4], focus: 80, fade: .92 * ss(4.68, 4.8, t), fadeC: [1, .97, .92], envAt: [0, 0, 40], flames: [...plume(A.tornado, 26 * ss(2.5, 3, t)), ...plume(A.tornado2, 26 * ss(2.5, 3, t))], bloom: .07, sat: 1.12, vig: .5, keys: [{ p: [-60, 60, -90], c: [2.4e4, 3.0e4, 4.1e4] }] });
  };
  // The last picture: three trails underline the name.
  const endcard = (t, E) => {
    const V = 74, z0 = 66 - (t - .25) * V, X = -96, Y = 15.5, tr = [];
    for (const [id, dz, dy, dx] of [['tornado', 0, 0, 0], ['ravenstorm', 12, -3.4, 8], ['ravenstorm2', 14, 3.2, -8]]) { const a = plane(id.replace(/\d/, ''), id), z = z0 + dz; place(a, [X + dx, Y + dy + sin(t * 1.3 + dz) * .12, z], 0, .02, id === 'tornado' ? .16 : .08); a.mesh.scale.setScalar(1); a.visible = z > -110; a.u.uFlame.value = 20; a.sweep = 30 * D; if (z < 70) tr.push({ x: X + dx, y: Y + dy, z: z + 8, r: id === 'tornado' ? .30 : .16, len: 900, grow: .045 + t * .006, d: (id === 'tornado' ? 2.4 : 1.3) * (1 - ss(4.4, 7.4, t) * .35) }); }
    look([10 - t * .7, 10, 0], [X, 25, 0], 36, 0);
    set({ sunAz: -87.5, sunEl: lerp(1.9, 2.7, t / 7.2), alt: 2800, haze: 1.05, base: -270, bias: 20, flow: [900 + t * 5, 0, 350], amp: [420, 165, 58, 18], soft: 14, sigma: .05, steps: 240, shC: [X, Y, clamp(z0, -70, 70)], shR: 24, exp: .30, fade: .92 * Math.exp(-max(0, t) * 8), fadeC: [1, .97, .92], shade: [.8, .98, 1.4], focus: 106, trails: tr, flames: z0 > -110 ? [...plume(A.tornado, 24, { len: 6 }), ...plume(A.ravenstorm, 16, { len: 4, r: .24, at: [[0, .15, 6.1]] }), ...plume(A.ravenstorm2, 16, { len: 4, r: .24, at: [[0, .15, 6.1]] })] : [], envAt: [X, Y, 0], bloom: .07, sat: 1.12, vig: .5, near: 1, keys: [{ p: [0, 40, clamp(z0, -70, 70) - 20], c: [2.4e3, 2.9e3, 3.8e3] }] });
  };
  // ---------- 8. The opening of the web page: the name in the clouds, a 12 s loop ----------
  // Camera and light repeat every 12 s. Clouds keep drifting, so the clip is rendered from
  // -1.2 s and its end dissolves into that lead-in (see loops.mjs).
  const NAMES = {}, heroes = {}, TAU = 2 * PI;
  for (const tall of [false, true]) for (const night of [false, true]) heroes[`hero-${night ? 'night' : 'day'}-${tall ? 'tall' : 'wide'}`] = {
    dur: 12,
    async load() {
      if (NAMES[tall]) return; const m = await letters(tall ? ['CÉSAR', 'SOLLA', 'GONZÁLEZ'] : ['CÉSAR SOLLA', 'GONZÁLEZ'], { cap: 27, depth: 9.5, bevel: .32, leading: tall ? 1.4 : 1.34 });
      const a = NAMES[tall] = E.add(new Actor(E, m, { rough: .5, detail: 0 })), x = m.parts.map(p => p.home[0]); a.O = m.parts.find(p => p.ch === 'O').home; a.mid = (min(...x) + max(...x)) / 2; a.visible = false;
    },
    update(t, E) {
      const n = NAMES[tall], ry = tall ? .10 : .16, w = TAU * t / 12, Y = tall ? 86 : 27, Z = tall ? -292 : -200; n.visible = true; place(n, [-n.mid * cos(ry), Y, Z + n.mid * sin(ry)], ry); n.mesh.updateMatrixWorld(true);
      const o = V3(...n.O).applyMatrix4(n.mesh.matrixWorld), u = t - 1.1, T0 = 1.2, a = plane('tornado'); a.visible = u > -.1 && u < 4.9;
      const K = [[-.1, [14, 17, 66]], [.32, [15, 23, -6]], [.75, [o.x + 13, o.y + 3, Z + 96]], [T0, [o.x, o.y, o.z]], [1.55, [o.x - 14, o.y + 4, o.z - 70]], [2.4, [o.x - 70, o.y + 66, o.z - 220]], [3.6, [o.x - 190, o.y + 190, o.z - 380]], [5, [o.x - 380, o.y + 300, o.z - 500]]], p = path(u, K), q = path(u + .02, K), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      if (a.visible) { place(a, p, Math.atan2(-d[0], -d[2]), Math.atan2(d[1], hypot(d[0], d[2])), path(u, [[-.1, .5], [.32, .15], [.75, .9], [T0 - .06, 1.57], [1.45, 1.5], [2.2, .9], [3.8, 1.1]])); a.sweep = 40 * D; a.u.uFlame.value = 34; a.u.uScreens.value = 1; }
      const hit = u > -.1 ? Math.exp(-abs(u - .15) * 3.2) : 0, sh = shake(t, .5 * hit), near = a.visible ? ss(.2, .9, u) * (1 - ss(1.7, 2.6, u)) : 0;
      const cam = [2 + 6 * sin(w), 14 + 1.6 * cos(w), 10 + 5 * cos(w + .6)], at = tall ? [sin(w) * 1.5, -14, -200] : [sin(w) * 1.5, 3.5, -200];
      look([cam[0] + sh[0], cam[1] + sh[1], cam[2]], at, tall ? 68 : 46, .006 * sin(w + 1));
      const kk = tall ? 1.9 : 1, keys = [night ? { p: [-60, 80, 60], c: [7.0e4 * kk, 7.6e4 * kk, 8.6e4 * kk] } : { p: [-34, 60, 40], c: [1.14e6 * kk, 1.16e6 * kk, 1.23e6 * kk] }];
      if (near > 0) keys.push({ p: [p[0], p[1] + 1, p[2] + 11], c: (night ? [1.15e4, 3.7e3, 700] : [3.0e5, 1.0e5, 2.0e4]).map(v => v * near) });
      const cl = { flow: [383, 0, 660 - 22 * t], amp: [420, 150, 50, 16], steps: 240, shC: [0, tall ? 30 : 14, tall ? -280 : -190], shR: 150, focus: 200, soft: 14, sigma: .05, bump: [[0, -196, 130, 22], [-120, -120, 70, 18]], wake: { g: 60 * (u > -.1 ? 1 - ss(3.5, 8, u) : 0), b: 4, sink: .02, x: p[0], y: p[1], z: p[2] + 8, rc: 5, fall: .006 }, envAt: [0, 40, -120], flames: a.visible ? plume(a, night ? 26 : 30, { len: 10 }) : [], keys };
      set(night ? { ...NIGHT, ...cl, base: -262, bias: 40, sunVis: 1, sunAz: 12, bloom: .08, vig: .5, exp: 3.2, con: 1.2, sat: 1.2, tint: [.21, .42, .55], shade: [.3, .5, 1.0], moon: { az: 30, el: 24, c: [.19, .25, .35], disc: 0 } } : { ...cl, sunAz: 14, sunEl: 2.8, alt: 2600, haze: 1, base: -257, bias: 40, exp: .345, shade: [.75, .95, 1.4], bloom: .06, sat: 1.14, con: 1.1 });
    }
  };
  // ---------- 9. The picture that links to the page show: the name, and a Tornado coming out of the clouds ----------
  const share = {
    dur: 1, load: () => title.load(),
    update(t, E) {
      title.update(4.2, E); const a = plane('tornado'), p = [13.2, 4.3, -17]; place(a, p, PI - .95, .10, -.75); a.sweep = 10 * D; a.u.uFlame.value = 30; a.u.uScreens.value = 4;
      look([2, 11, 8], [1.5, 12.5, -200], 43, 0);
      set({ wake: null, flames: plume(a, 26, { len: 8 }), shC: p, shR: 12, envAt: p, vig: .35, keys: [{ p: [-20, 120, -110], c: [3.5e5, 3.6e5, 3.8e5] }, { p: [-10, 6, 0], c: [1.5e3, 1.4e3, 1.3e3] }] });
    }
  };
  return { open, title, data, power, programme, avionics, finale, share, ...heroes };
}
