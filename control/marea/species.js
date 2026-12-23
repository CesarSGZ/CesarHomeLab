// ÚLTIMA SEÑAL: every species in one place. raise() gives one back ready to be drawn: its bones and its skin at three distances.
import { FINE } from './zoo.js';
import { HIVE } from './hive.js';
import { FAUNA } from './fauna.js';
import { LORDS } from './lords.js';

// The same skin with fewer faces, for far away. All that falls in one cell of side e shares its place, and a face with two corners in the same cell goes; matter, bone and the side it looks to are kept apart, so plates keep their edges and legs do not stick to the body.
export function coarse(o, e) {
  const N = o.p.length / 3, spot = new Map(), at = [], many = new Map(), cell = new Int32Array(N), id = new Int32Array(N), out = { p: [], n: [], c: [], q: [], bi: [], bw: [], ix: [] }, sum = [];
  for (let i = 0; i < N; i++) {
    const x = o.p[i * 3], y = o.p[i * 3 + 1], z = o.p[i * 3 + 2], k = ((Math.floor(x / e) + 2048) * 4096 + Math.floor(y / e) + 2048) * 4096 + Math.floor(z / e) + 2048; let c = spot.get(k); if (c === undefined) { c = at.length; spot.set(k, c); at.push([0, 0, 0, 0]); } const a = at[c]; a[0] += x; a[1] += y; a[2] += z; a[3]++; cell[i] = c;
    const n = [o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]], m = Math.abs(n[0]) > Math.abs(n[1]) ? (Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2) : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2, g = ((c * 256 + o.q[i * 4]) * 256 + o.bi[i * 4]) * 6 + m * 2 + (n[m] > 0 ? 1 : 0); let v = many.get(g);
    if (v === undefined) { v = sum.length; many.set(g, v); sum.push([0, 0, 0, 0, 0, 0, 0, 0, i, c]); } const s = sum[v]; for (let j = 0; j < 3; j++) s[j] += n[j]; for (let j = 0; j < 4; j++) s[3 + j] += o.c[i * 4 + j]; s[7]++; id[i] = v;
  }
  for (const s of sum) { const a = at[s[9]], l = Math.hypot(s[0], s[1], s[2]) || 1, i = s[8]; out.p.push(a[0] / a[3], a[1] / a[3], a[2] / a[3]); out.n.push(s[0] / l, s[1] / l, s[2] / l); for (let j = 0; j < 4; j++) { out.c.push(s[3 + j] / s[7]); out.q.push(o.q[i * 4 + j]); out.bi.push(o.bi[i * 4 + j]); out.bw.push(o.bw[i * 4 + j]); } }
  const seen = new Set(); for (let i = 0; i < o.ix.length; i += 3) { const a = o.ix[i], b = o.ix[i + 1], c = o.ix[i + 2]; if (cell[a] === cell[b] || cell[b] === cell[c] || cell[a] === cell[c]) continue; const A = id[a], B = id[b], C = id[c], l = Math.min(A, B, C), t = l === A ? [A, B, C] : l === B ? [B, C, A] : [C, A, B], k = (t[0] * 65536 + t[1]) * 65536 + t[2]; if (seen.has(k)) continue; seen.add(k); out.ix.push(...t); }
  return { p: new Float32Array(out.p), n: new Float32Array(out.n), c: new Float32Array(out.c), q: new Uint8Array(out.q), bi: new Uint8Array(out.bi), bw: new Uint8Array(out.bw), ix: out.p.length > 196605 ? new Uint32Array(out.ix) : new Uint16Array(out.ix) };
}
export const ZOO = { __proto__: null, ...HIVE, ...FAUNA, ...LORDS };
// How much of the cell each distance folds, by quality: nothing up close with a good graphics card.
export const FOLD = [[0.45, 1.0, 1.1], [0.30, 0.85, 1.05], [0, 0.55, 0.9], [0, 0.35, 0.7]];
export function raise(t, q = 2) {
  const [name, arg] = t.split(':'), lod = [], was = [FINE.k, FINE.edge, FINE.soft, FINE.tex]; let rig = null, size = 1, max = 40, tex = 2;
  for (const [k, cell, thin] of [[q > 2 ? 1.5 : q > 0 ? 1.3 : 0.95, [0.032, 0.026, 0.0205, 0.0165][q], 0.8], [0.95, [0.060, 0.050, 0.042, 0.036][q], 0.85], [0.55, 0.088, 0.9]]) { FINE.k = k; FINE.edge = k > 1 ? 0.03 : 0; FINE.soft = 0; FINE.tex = 0; const B = ZOO[name](arg); size = B.o.size || 1; if (!rig) { rig = B.bones(); max = B.o.max || (HIVE[name] ? 66 : 40); tex = B.o.tex ?? 2.7 / size ** 0.7; } const e = cell * size ** 0.82 * (B.o.cell || 1), G = B.build(e, thin), fold = FOLD[q][lod.length]; lod.push(fold ? coarse(G, e * fold) : G); } [FINE.k, FINE.edge, FINE.soft, FINE.tex] = was; return { name, q, rig, size, max, tex, lod };
}
