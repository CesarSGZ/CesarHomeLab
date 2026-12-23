// ÚLTIMA SEÑAL: the island. The same seed always gives the same land, so only what changes is saved. The lighthouse is at (0, 0) on a flat headland;
// the open sea is to the south (+z) and the island goes on to the north (−z): forest behind, swamp to the west, volcano to the east, snow far north and
// the crystal ruins between them. No drawing here.
import { NODES, FOLK, clamp } from '../marea-model.js';

export const HALF = 340, BASE = 4.2, FLAT = 63, TOP = BASE + 0.3;
export const mulberry = a => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const CELL = 24;

export class Island {
  constructor(seed) {
    this.seed = seed >>> 0; const rnd = mulberry(this.seed * 7 + 11), p = this.p = new Uint8Array(512), o = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } for (let i = 0; i < 512; i++) p[i] = o[i & 255];
    // Where each land is: always on the same side, never exactly in the same place.
    const at = (x, z, r) => ({ x: x + (rnd() - 0.5) * 34, z: z + (rnd() - 0.5) * 34, r }); this.cx = (rnd() - 0.5) * 24; this.cz = -172;
    this.lands = { pantano: at(-158, -118, 74), volcan: at(158, -150, 82), nieve: at(-42, -330, 96), ruinas: at(96, -298, 58) }; this.coast = [...Array(5)].map((_, i) => ({ k: i + 2, a: (rnd() * 19) / (i + 2), f: rnd() * 6.283 }));
    const N = this.N = 341, H = this.H = new Float32Array(N * N); this.step = (HALF * 2) / (N - 1); this.oz = -172; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = this.raw(i * this.step - HALF, j * this.step - HALF + this.oz);
    this.places(rnd); this.grow(rnd);
  }
  noise(x, y) { const p = this.p, xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => p[(p[(xi + i) & 255] + yi + j) & 255] / 255; return mix(mix(h(0, 0), h(1, 0), a), mix(h(0, 1), h(1, 1), a), b); }
  fbm(x, y, n = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < n; i++) { s += a * this.noise(x * f, y * f); a *= 0.5; f *= 2.03; } return s; }
  raw(x, z) {
    const dx = x - this.cx, dz = z - this.cz, an = Math.atan2(dz, dx), d = Math.hypot(dx, dz); let edge = 246; for (const c of this.coast) edge += Math.sin(an * c.k + c.f) * c.a * 1.5;
    const inn = edge - d + (this.fbm(x * 0.03 + 9, z * 0.03) - 0.47) * 30, L = this.lands, near = l => 1 - smooth(l.r * 0.35, l.r * 1.25, Math.hypot(x - l.x, z - l.z));
    let h = mix(-9, 2.2, smooth(-34, 6, inn)) + smooth(4, 60, inn) * (3 + this.fbm(x * 0.012, z * 0.012) * 15) + (this.fbm(x * 0.05, z * 0.05, 3) - 0.45) * 5 * smooth(8, 40, inn);
    const sn = near(L.nieve), vo = near(L.volcan), sw = near(L.pantano), ru = near(L.ruinas), land = smooth(0, 40, inn);
    h += land * sn * (14 + 34 * Math.pow(1 - Math.abs(this.fbm(x * 0.017 + 40, z * 0.017) * 2 - 0.94), 2.2)); h = mix(h, 1.1 + (this.fbm(x * 0.06, z * 0.06, 3) - 0.42) * 4.2, sw * land * 0.95);
    { const q = Math.hypot(x - L.volcan.x, z - L.volcan.z), cone = 44 * Math.exp(-((q / 44) ** 2)), pit = 24 * smooth(20, 7, q); h += land * (cone - pit + vo * (this.fbm(x * 0.08, z * 0.08, 3) - 0.45) * 7); }
    h = mix(h, 11 + Math.floor(this.fbm(x * 0.03, z * 0.03, 2) * 6) * 1.1, ru * land * 0.85);
    // The headland of the lighthouse: flat to build on, beach towards the sea.
    const r = Math.hypot(x, z), s = smooth(-30, 25, z), out = mix(h, mix(BASE, -8, smooth(FLAT, 108, r)), s); h = mix(BASE + (this.fbm(x * 0.12, z * 0.12, 2) - 0.375) * 0.32, Math.max(out, s > 0.4 ? -9 : -2), smooth(FLAT, FLAT + 26, r)); return h;
  }
  // Height of the ground, from the grid (the same triangles that are drawn).
  h(x, z) { const N = this.N, u = clamp((x + HALF) / this.step, 0, N - 1.001), v = clamp((z - this.oz + HALF) / this.step, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.H, k = j * N + i; return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b); }
  slope(x, z) { return Math.hypot(this.h(x + 1, z) - this.h(x - 1, z), this.h(x, z + 1) - this.h(x, z - 1)) / 2; }
  lava(x, z) { return Math.hypot(x - this.lands.volcan.x, z - this.lands.volcan.z) < 13.5; }
  biome(x, z, h = this.h(x, z)) {
    const L = this.lands, j = (this.fbm(x * 0.05 + 70, z * 0.05, 3) - 0.45) * 34, d = l => Math.hypot(x - l.x, z - l.z) + j; if (d(L.volcan) < L.volcan.r * 0.95) return 'volcan'; if (d(L.ruinas) < L.ruinas.r) return 'ruinas'; if (d(L.nieve) < L.nieve.r * 1.06 && h > 6) return 'nieve'; if (d(L.pantano) < L.pantano.r) return 'pantano';
    if (h < 2.1 + j * 0.03) return 'playa'; const r = Math.hypot(x, z); if (r < FLAT + 8) return 'pradera'; return this.fbm(x * 0.016 + 20, z * 0.016) > 0.45 || r > 200 ? 'bosque' : 'pradera';
  }
  // Somewhere to stand near a point: dry, not steep, far from what is already there.
  spot(x, z, r, rnd, far = 16, in_ = null) { let best = null; for (let i = 0; i < 160; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, h = this.h(px, pz); if (h < 1.4 || this.lava(px, pz) || Math.hypot(px, pz) < FLAT + 14) continue; const s = this.slope(px, pz) + (in_ && this.biome(px, pz, h) !== in_ ? 1.5 : 0), k = Math.min(...this.pois.map(o => Math.hypot(o.x - px, o.z - pz)), 999); if (k < far) continue; if (!best || s < best.s) best = { x: px, z: pz, s }; if (s < 0.16) break; } return best || this.spot(x * 0.8 + this.cx * 0.2, z * 0.8 + this.cz * 0.2, r * 1.5, rnd, far * 0.8); }
  places(rnd) {
    this.pois = []; const L = this.lands, add = (kind, id, s, o = {}) => this.pois.push({ kind, id, x: s.x, z: s.z, y: this.h(s.x, s.z), a: rnd() * 6.283, ...o });
    const wood = { x: (rnd() - 0.5) * 60, z: -165 }; for (const [id, l, r] of [['bosque', wood, 40], ['pantano', L.pantano, 34], ['nieve', { x: L.nieve.x, z: L.nieve.z + 30 }, 40], ['volcan', { x: L.volcan.x - 46, z: L.volcan.z }, 24], ['ruinas', L.ruinas, 24]]) add('altar', id, this.spot(l.x, l.z, r, rnd, 40));
    const zones = [[-60, -105, 34], [70, -100, 36], [L.pantano.x, L.pantano.z, 60], [20, -215, 44], [L.volcan.x - 50, L.volcan.z + 20, 44], [L.nieve.x, L.nieve.z + 20, 66], [L.ruinas.x, L.ruinas.z, 48], [-90, -215, 50]]; Object.keys(FOLK).forEach((id, i) => add('folk', id, this.spot(zones[i][0], zones[i][1], zones[i][2], rnd, 24)));
    for (let i = 0; i < 6; i++) { const z = [[80, -70, 30], [-95, -75, 36], [L.pantano.x + 10, L.pantano.z - 40, 40], [0, -250, 50], [L.volcan.x, L.volcan.z + 60, 40], [L.nieve.x + 50, L.nieve.z + 50, 50]][i]; add('camp', `c${i}`, this.spot(z[0], z[1], z[2], rnd, 26), { lvl: [1, 2, 3, 4, 5, 6][i] }); }
    for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, q = 60 + Math.sqrt(rnd()) * 175; add('chest', `k${i}`, this.spot(this.cx + Math.cos(a) * q, this.cz + Math.sin(a) * q, 26, rnd, 15)); }
    // What the first colony and those before it left: repeaters, obelisks, black boxes; and holes in the ground that blow.
    [[60, -150, 26], [L.pantano.x + 34, L.pantano.z + 20, 40], [L.nieve.x - 20, L.nieve.z + 60, 44], [L.volcan.x - 60, L.volcan.z + 44, 40], [L.ruinas.x + 30, L.ruinas.z + 26, 44]].forEach((q, i) => add('torre', `t${i}`, this.spot(q[0], q[1], q[2], rnd, 30))); [[-30, -130, 50], [L.pantano.x - 20, L.pantano.z, 60], [L.nieve.x, L.nieve.z, 60], [L.volcan.x, L.volcan.z + 40, 60]].forEach((q, i) => add('obelisco', `o${i}`, this.spot(q[0], q[1], q[2], rnd, 24)));
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + rnd() * 0.6, q = 80 + rnd() * 140; add('caja', `j${i}`, this.spot(this.cx + Math.cos(a) * q, this.cz + Math.sin(a) * q, 34, rnd, 18)); } for (let i = 0; i < 9; i++) { const a = i * 0.698 + rnd() * 0.5, q = 60 + rnd() * 150; add('geiser', `g${i}`, this.spot(this.cx + Math.cos(a) * q, this.cz + Math.sin(a) * q, 30, rnd, 15)); }
    for (let i = 0; i < 4; i++) add('wreck', `w${i}`, (() => { for (let t = 0; t < 200; t++) { const a = 0.35 + rnd() * 2.4 + (i & 1 ? 2.6 : 0), q = 110 + rnd() * 160, x = this.cx + Math.cos(a) * q * 1.1, z = this.cz + Math.sin(a) * q * 1.1, h = this.h(x, z); if (h > 0.3 && h < 1.6 && Math.hypot(x, z) > 82) return { x, z }; } return { x: 90, z: -30 }; })());
  }
  grow(rnd) {
    const N = this.nodes = [], grid = this.grid = new Map(), put = (t, x, z, s) => { const h = this.h(x, z), n = { i: N.length, t, x, z, y: h, s, a: rnd() * 6.283, r: NODES[t].r * s }; N.push(n); const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; (grid.get(k) || grid.set(k, []).get(k)).push(n); };
    const free = (x, z, d) => { for (const n of this.near(x, z, d)) if (Math.hypot(n.x - x, n.z - z) < d) return false; return !this.pois.some(o => Math.hypot(o.x - x, o.z - z) < (o.kind === 'altar' ? 15 : o.kind === 'camp' ? 9 : 4)); };
    const MIX = {
      playa: [['palmera', 0.05], ['restos', 0.1], ['roca', 0.03], ['hierba', 0.03]], pradera: [['arbol', 0.13], ['hierba', 0.24], ['arbusto', 0.12], ['roca', 0.09], ['v_cobre', 0.022], ['v_carbon', 0.016]], bosque: [['arbol', 0.33], ['pino', 0.17], ['v_cobre', 0.042], ['v_carbon', 0.035], ['v_hierro', 0.008], ['arbusto', 0.08], ['setas', 0.06], ['hierba', 0.12], ['roca', 0.07]],
      pantano: [['mangle', 0.34], ['hierba', 0.16], ['setas', 0.14], ['roca', 0.05], ['v_hierro', 0.055], ['v_carbon', 0.03]], nieve: [['pino', 0.28], ['roca', 0.1], ['v_hierro', 0.06], ['v_escarcha', 0.075], ['v_carbon', 0.03]], volcan: [['quemado', 0.14], ['roca', 0.14], ['v_azufre', 0.09], ['v_obsidiana', 0.075], ['v_hierro', 0.05]], ruinas: [['roca', 0.08], ['v_cristal', 0.11], ['hierba', 0.08], ['v_hierro', 0.05], ['arbol', 0.05]],
    };
    const G = 6.2; for (let z = this.cz - 290; z < 66; z += G) for (let x = -300; x < 300; x += G) {
      const px = x + (rnd() - 0.5) * G * 0.9, pz = z + (rnd() - 0.5) * G * 0.9, pick = rnd(), size = 0.8 + rnd() * 0.5, h = this.h(px, pz), r = Math.hypot(px, pz); if (h < 0.55 || r < 15 || this.lava(px, pz)) continue; const b = this.biome(px, pz, h), sl = this.slope(px, pz); if (sl > 1.1) continue;
      let q = pick * (r < FLAT ? 1.5 : 1); for (const [t, w] of MIX[b]) { q -= w; if (q < 0) { if (!(sl > 0.7 && NODES[t].how === 'hacha') && free(px, pz, NODES[t].r ? 2 : 1.2)) put(t, px, pz, size); break; } }
    }
    // By the lighthouse there is always enough to begin with.
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, q = 17 + rnd() * 30, x = Math.cos(a) * q, z = Math.sin(a) * q; if (free(x, z, 2.4)) put(['arbol', 'roca', 'hierba', 'arbol', 'roca', 'arbusto'][i % 6], x, z, 0.9 + rnd() * 0.3); } for (let i = 0; i < 14; i++) { const a = 0.3 + rnd() * 2.5, q = 68 + rnd() * 8, x = Math.cos(a) * q, z = Math.sin(a) * q; if (this.h(x, z) > 0.5 && free(x, z, 1.5)) put('restos', x, z, 1); }
    // The wood proper. It goes after everything else, so that what a saved game has cut keeps its number: `first` is where it begins.
    this.first = N.length; const T = mulberry((this.seed ^ 0x51ab) >>> 0), DEEP = { bosque: [0.95, [['arbol', 0.60], ['pino', 0.33], ['roca', 0.05], ['arbusto', 0.02]]], pantano: [0.62, [['mangle', 0.80], ['arbol', 0.12], ['setas', 0.08]]], pradera: [0.55, [['arbol', 0.72], ['pino', 0.10], ['arbusto', 0.10], ['roca', 0.08]]], nieve: [0.42, [['pino', 0.92], ['roca', 0.08]]], ruinas: [0.30, [['arbol', 0.75], ['arbusto', 0.15], ['roca', 0.10]]], volcan: [0.16, [['quemado', 0.7], ['roca', 0.3]]], playa: [0.10, [['palmera', 0.8], ['arbusto', 0.2]]] }, P = 3.3;
    for (let z = this.cz - 290; z < 66; z += P) for (let x = -300; x < 300; x += P) { const px = x + (T() - 0.5) * P * 0.95, pz = z + (T() - 0.5) * P * 0.95, q = T(), w = T(), size = 0.72 + T() ** 1.6 * 0.75, h = this.h(px, pz), r = Math.hypot(px, pz); if (h < 0.7 || r < 27 || this.lava(px, pz)) continue; const b = this.biome(px, pz, h), [k, M] = DEEP[b], n = this.fbm(px * 0.028 + 40, pz * 0.028 - 17), open = b === 'bosque' || b === 'pantano' ? Math.min(1, Math.max(0.12, (n - 0.29) * 7)) : Math.min(1, Math.max(0, (n - 0.44) * 7)), edge = Math.min(1, Math.max(0, (r - 27) / 20)); if (q > k * open * edge || this.slope(px, pz) > 0.85) continue; let c = w, t = M[0][0]; for (const [y, v] of M) { c -= v; if (c < 0) { t = y; break; } } if (free(px, pz, NODES[t].r ? 2.5 : 1.6)) put(t, px, pz, size); }
  }
  *near(x, z, d) { for (let j = Math.floor((z - d) / CELL); j <= Math.floor((z + d) / CELL); j++) for (let i = Math.floor((x - d) / CELL); i <= Math.floor((x + d) / CELL); i++) { const c = this.grid.get(`${i},${j}`); if (c) yield* c; } }
}
