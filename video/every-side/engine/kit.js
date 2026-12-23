// Timing, camera and choreography helpers.
import { Q } from './engine.js';
const { sin, cos, PI, min, max, abs, pow, hypot, floor, ceil, sqrt } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const io = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2);
export const outX = t => (t = clamp(t), t === 1 ? 1 : 1 - pow(2, -10 * t));
export const inX = t => (t = clamp(t), t === 0 ? 0 : pow(2, 10 * t - 10));
export const outB = (t, s = 1.4) => { t = clamp(t) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
// Smooth path through timed keys. Tangents come from the neighbours, so speed never jumps.
export function path(t, K) {
  const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (t > K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, A = [].concat(a), B = [].concat(b);
  const tan = (j, k) => { if (j <= 0 || j >= n - 1) return 0; const p = [].concat(K[j - 1][1])[k], q = [].concat(K[j + 1][1])[k]; return (q - p) / (K[j + 1][0] - K[j - 1][0]); };
  const u2 = u * u, u3 = u2 * u, r = A.map((v, k) => v * (2 * u3 - 3 * u2 + 1) + tan(i, k) * h * (u3 - 2 * u2 + u) + B[k] * (3 * u2 - 2 * u3) + tan(i + 1, k) * h * (u3 - u2));
  return Array.isArray(a) ? r : r[0];
}
export const shake = (t, a, f = 1) => [0, 1, 2].map(i => a * (sin(t * f * 7.3 + i * 2.1) * .5 + sin(t * f * 12.7 + i * 4.7) * .3 + sin(t * f * 23.1 + i * 1.3) * .2));
// Distance flown when the speed is given by keys: integral of a piecewise-linear profile.
export function travel(t, K) {
  let d = 0; for (let i = 0; i < K.length - 1; i++) { const [a, va] = K[i], [b, vb] = K[i + 1]; if (t <= a) break; const e = min(t, b), v = va + (vb - va) * (e - a) / (b - a); d += (va + v) / 2 * (e - a); }
  const L = K[K.length - 1]; if (t > L[0]) d += (t - L[0]) * L[1]; return d;
}
const QT = Q.basis([1, 0, 0], [0, 0, -1], [0, 1, 0]);
export const flat = P => { const n = P.normal, l = P.long, s = [n[1] * l[2] - n[2] * l[1], n[2] * l[0] - n[0] * l[2], n[0] * l[1] - n[1] * l[0]], h = Q.basis(l, s, n); return Q.mul(QT, [-h[0], -h[1], -h[2], h[3]]); };

// Cells covered by a word, for laying parts out as letters.
export function cells(text, count, { font = '700 200px B612', width = 40, track = .02 } = {}) {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), W = c.canvas.width = 1400, H = c.canvas.height = 420; c.font = font; c.fillStyle = '#fff'; c.letterSpacing = track * 200 + 'px';
  const m = c.measureText(text), s = 1300 / m.width; c.setTransform(s, 0, 0, s, 50, H - 60); c.fillText(text, 0, 0);
  const d = c.getImageData(0, 0, W, H).data, fill = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(floor(y) * W + floor(x)) * 4 + 3] / 255), get = g => {
    const out = []; for (let y = g / 2; y < H; y += g) for (let x = g / 2; x < W; x += g) { let k = 0; for (const [a, b] of [[0, 0], [.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]]) k += fill(x + a * g, y + b * g); if (k > 2.6) out.push([x, y]); } return out;
  };
  let lo = 6, hi = 60; for (let i = 0; i < 24; i++) { const g = (lo + hi) / 2; if (get(g).length > count) lo = g; else hi = g; }
  const g = hi, P = get(g), k = width / 1300, ys = P.map(p => p[1]), my = (min(...ys) + max(...ys)) / 2;
  return { size: g * k, at: P.map(([x, y]) => [(x - W / 2) * k, (y - my) * k]) };
}
// Shelf packing: rows of parts across a width.
export function shelf(list, { width, gap = .12, z0 = 0, dir = 1, scale = 1 } = {}) {
  const out = new Map(); let x = 0, z = z0, h = 0, row = [];
  const flush = () => { const w = x - gap; for (const r of row) out.set(r.P, [r.x - w / 2, z + dir * h / 2]); z += dir * (h + gap); x = 0; h = 0; row = []; };
  for (const P of list) { const w = P.size[0] * scale, d = P.size[1] * scale; if (x + w > width && row.length) flush(); row.push({ P, x: x + w / 2 }); x += w + gap; h = max(h, d); }
  if (row.length) flush(); return { at: out, end: z };
}
