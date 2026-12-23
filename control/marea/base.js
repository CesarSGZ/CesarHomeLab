// ÚLTIMA SEÑAL: what is built. Where each piece fits, what holds it, what it stops, and the way the creatures find through it.
// Shell pieces live on a grid of 3 m: cell (i, j), storey y. Walls stand on the north (s = 0) or west (s = 1) edge of their cell; the rest are free (x, z, angle).
import { BUILDS, GRID as G, STOREY, isShell, lightRadius, clamp } from '../marea-model.js';
import { TOP } from './island.js';

export const FARO_R = 3.3, WALL = 0.16;
export const top = y => TOP + STOREY * y;
export const key = p => { const s = BUILDS[p.t].snap; return s === 'floor' ? `f${p.i},${p.j},${p.y}` : s === 'wall' ? `w${p.i},${p.j},${p.s},${p.y}` : s === 'stair' || s === 'roof' ? `${s === 'roof' ? 'r' : 's'}${p.i},${p.j},${p.y}` : s === 'pillar' ? `p${p.i},${p.j},${p.y}` : null; };
// Centre of a piece, for aiming, drawing and hitting it.
export function mid(p) { const b = BUILDS[p.t]; switch (b.snap) { case 'floor': return [p.i * G + G / 2, top(p.y) - 0.1, p.j * G + G / 2]; case 'wall': return p.s ? [p.i * G, top(p.y), p.j * G + G / 2] : [p.i * G + G / 2, top(p.y), p.j * G]; case 'stair': case 'roof': return [p.i * G + G / 2, top(p.y), p.j * G + G / 2]; case 'pillar': return [p.i * G, top(p.y), p.j * G]; default: return [p.x, p.h, p.z]; } }
const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
// How high a ramp is at a point: a = where it goes up to (0 north, 1 east, 2 south, 3 west).
const ramp = (p, x, z) => { const u = clamp(x / G - p.i, 0, 1), v = clamp(z / G - p.j, 0, 1); return [1 - v, u, v, 1 - u][p.a & 3]; };

export class Base {
  constructor(island) { this.isle = island; this.grid = new Map(); this.keys = new Map(); this.ids = new Map(); this.free = new Map(); this.list = []; this.dirty = true; }
  load(list) { this.grid.clear(); this.keys.clear(); this.ids.clear(); this.list = []; for (const p of list) this.add(p); return this; }
  cells(p) { const b = BUILDS[p.t]; if (isShell(p.t)) return b.snap === 'wall' ? [[p.i, p.j], p.s ? [p.i - 1, p.j] : [p.i, p.j - 1]] : b.snap === 'pillar' ? [[p.i, p.j], [p.i - 1, p.j], [p.i, p.j - 1], [p.i - 1, p.j - 1]] : [[p.i, p.j]]; const o = [], r = b.r; for (let i = Math.floor((p.x - r) / G); i <= Math.floor((p.x + r) / G); i++) for (let j = Math.floor((p.z - r) / G); j <= Math.floor((p.z + r) / G); j++) o.push([i, j]); return o; }
  add(p) { this.list.push(p); this.ids.set(p.id, p); const k = key(p); if (k) this.keys.set(k, p); for (const [i, j] of this.cells(p)) { const c = i * 1000 + j; (this.grid.get(c) || this.grid.set(c, []).get(c)).push(p); } this.dirty = true; }
  remove(p) { const q = this.list.indexOf(p); if (q < 0) return; this.list.splice(q, 1); this.ids.delete(p.id); const k = key(p); if (k) this.keys.delete(k); for (const [i, j] of this.cells(p)) { const l = this.grid.get(i * 1000 + j), n = l ? l.indexOf(p) : -1; if (n >= 0) l.splice(n, 1); } this.dirty = true; }
  at(x, z) { return this.grid.get(Math.floor(x / G) * 1000 + Math.floor(z / G)) || []; }
  *around(x, z, d) { const seen = new Set(); for (let i = Math.floor((x - d) / G); i <= Math.floor((x + d) / G); i++) for (let j = Math.floor((z - d) / G); j <= Math.floor((z + d) / G); j++) for (const p of this.grid.get(i * 1000 + j) || []) if (!seen.has(p)) { seen.add(p); yield p; } }
  get(k) { return this.keys.get(k); }
  floor(i, j, y) { return this.keys.get(`f${i},${j},${y}`); }
  wall(i, j, s, y) { return this.keys.get(`w${i},${j},${s},${y}`); }
  walls(i, j, y) { return [this.wall(i, j, 0, y), this.wall(i, j, 1, y), this.wall(i, j + 1, 0, y), this.wall(i + 1, j, 1, y)]; }

  // The surface one stands on: the highest one not above the knee. up: how much can be stepped.
  ground(x, z, y = 1e3, up = 0.65) {
    let g = this.isle.h(x, z); for (const p of this.at(x, z)) { const s = BUILDS[p.t].snap; let t = null; if (s === 'floor') t = top(p.y); else if (s === 'stair') t = top(p.y) + ramp(p, x, z) * STOREY; else if (s === 'roof') t = top(p.y) + 0.15 + ramp(p, x, z) * 1.7; if (t !== null && t > g && t <= y + up) g = t; } return g;
  }
  // Head against a floor.
  roof(x, z, y) { let c = 1e3; for (const p of this.at(x, z)) { const s = BUILDS[p.t].snap, t = s === 'floor' && p.y > 0 ? top(p.y) - 0.22 : null; if (t !== null && t > y && t < c) c = t; } return c; }
  // Pushes a circle out of what it cannot cross. who: 1 people (doors open for them), 0 creatures. Returns what stopped it.
  push(o, r, y, tall, who) {
    let hit = null; const d = Math.hypot(o.x, o.z), R = FARO_R + r; if (d < R && y < 30 && !o.up) { const k = d > 0.01 ? R / d : 1; o.x = o.x * k || R; o.z *= k; hit = 'faro'; }
    for (const p of this.around(o.x, o.z, r + 0.4)) {
      const b = BUILDS[p.t]; if (b.snap === 'wall') {
        if (b.door && who) continue; const y0 = top(p.y), y1 = y0 + (b.low ? 1.15 : STOREY); if (y + tall < y0 + 0.05 || y + 0.35 > y1) continue; const ax = p.i * G, az = p.j * G, hx = p.s ? WALL : G / 2, hz = p.s ? G / 2 : WALL, cx = ax + (p.s ? 0 : G / 2), cz = az + (p.s ? G / 2 : 0), qx = clamp(o.x, cx - hx, cx + hx), qz = clamp(o.z, cz - hz, cz + hz); let ex = o.x - qx, ez = o.z - qz; const e = Math.hypot(ex, ez); if (e >= r) continue; hit = p; if (e < 1e-4) { if (p.s) o.x = cx + (o.x >= cx ? 1 : -1) * (WALL + r); else o.z = cz + (o.z >= cz ? 1 : -1) * (WALL + r); } else { ex /= e; ez /= e; o.x = qx + ex * r; o.z = qz + ez * r; }
      } else if (b.snap === 'pillar' || (b.snap === 'free' && !b.flat)) { const px = b.snap === 'pillar' ? p.i * G : p.x, pz = b.snap === 'pillar' ? p.j * G : p.z, y0 = b.snap === 'pillar' ? top(p.y) : p.h, pr = b.snap === 'pillar' ? 0.22 : b.r * 0.85; if (y + tall < y0 || y + 0.3 > y0 + b.h) continue; const ex = o.x - px, ez = o.z - pz, e = Math.hypot(ex, ez), m = r + pr; if (e >= m) continue; hit = p; const k = e > 1e-3 ? m / e : 1; o.x = px + (ex * k || m); o.z = pz + ez * k; }
    } return hit;
  }
  // First thing a shot meets: how far.
  ray(ox, oy, oz, dx, dy, dz, max) {
    const st = 0.2; for (let t = 0.3; t < max; t += t > 90 ? 0.6 : st) { const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; if (y < this.isle.h(x, z)) return t; if (x * x + z * z < 9 && y < 24) return t; if (Math.abs(x) > 66 || Math.abs(z) > 66) continue; for (const p of this.at(x, z)) { const b = BUILDS[p.t]; if (b.snap === 'floor') { if (y < top(p.y) && y > top(p.y) - 0.25) return t; } } const i = Math.round(x / G), j = Math.round(z / G), yy = Math.floor((y - TOP) / STOREY); if (yy < 0) continue; let w = null, u = 0; if (Math.abs(x - i * G) < 0.13) { w = this.wall(i, Math.floor(z / G), 1, yy); u = z / G - Math.floor(z / G); } if (!w && Math.abs(z - j * G) < 0.13) { w = this.wall(Math.floor(x / G), j, 0, yy); u = x / G - Math.floor(x / G); } if (w) { const b = BUILDS[w.t], v = y - top(yy); if (b.low ? v < 1.15 : b.hole ? !(v > 0.95 && v < 2.15 && u > 0.2 && u < 0.8) : true) return t; } } return max;
  }

  // Can it go there? Returns why not, or ''.
  why(p, faro, people = []) {
    const b = BUILDS[p.t], [x, , z] = mid(p), k = key(p); if (Math.hypot(x, z) > lightRadius(faro)) return 'Fuera de la luz de la baliza.'; if (Math.hypot(x, z) < FARO_R + (b.snap === 'wall' || b.snap === 'pillar' ? 0.9 : b.snap === 'free' || b.snap === 'floorfree' ? b.r + 0.1 : 1.6)) return 'Demasiado pegado a la baliza.';
    if (k) { if (p.y > 7) return 'Más alto no aguanta.'; if (this.keys.has(k)) return 'Ya hay algo ahí.'; if (b.base && p.y) return 'El cimiento va en el suelo.'; if (p.t === 'suelo' && !p.y) return 'Abajo va un cimiento.'; if (p.t === 'tejado' && !p.y) return 'El tejado va arriba.'; if (b.snap === 'stair' && this.keys.has(`r${p.i},${p.j},${p.y}`)) return 'Ya hay algo ahí.'; if (!this.held(p)) return b.snap === 'floor' || b.snap === 'roof' ? 'Necesita una pared o un pilar debajo.' : 'Necesita un cimiento o un suelo.'; if (b.snap === 'floor' && !p.y) for (const q of this.around(x, z, 1.4)) if (!isShell(q.t)) return 'Hay algo en medio.'; return ''; }
    for (const q of this.around(x, z, b.r + 1.6)) { if (isShell(q.t)) { if (BUILDS[q.t].snap === 'stair' && Math.floor(x / G) === q.i && Math.floor(z / G) === q.j && Math.abs(p.h - top(q.y)) < 2.5) return 'Tapa la escalera.'; continue; } if (Math.abs(q.h - p.h) < 2 && Math.hypot(q.x - x, q.z - z) < b.r * 0.9 + BUILDS[q.t].r * 0.9) return 'Hay algo en medio.'; } const o = { x, z }; if (!b.flat && this.push(o, b.r * 0.6, p.h, b.h * 0.8, 0) && Math.hypot(o.x - x, o.z - z) > 0.02) return 'No cabe.'; if (this.isle.h(x, z) < 0.8) return 'Ahí llega el mar.'; return '';
  }
  // Direct support of a shell piece (dist: how many cells a floor hangs from something that holds it).
  held(p, ok = null) {
    const h = q => q && (!ok || ok.has(q)), y = p.y, i = p.i, j = p.j; switch (BUILDS[p.t].snap) {
      case 'floor': if (!y) return true; if (this.under(i, j, y).some(h)) return true; for (let a = 0; a < 4; a++) { const f = this.floor(i + DX[a], j + DZ[a], y); if (h(f) && (this.under(i + DX[a], j + DZ[a], y).some(h))) return true; } return false;
      case 'wall': return [this.floor(i, j, y), p.s ? this.floor(i - 1, j, y) : this.floor(i, j - 1, y), y ? this.wall(i, j, p.s, y - 1) : null].some(h); case 'pillar': return [this.floor(i, j, y), this.floor(i - 1, j, y), this.floor(i, j - 1, y), this.floor(i - 1, j - 1, y), y ? this.get(`p${i},${j},${y - 1}`) : null].some(h);
      case 'stair': return [this.floor(i, j, y), ...[0, 1, 2, 3].map(a => this.floor(i + DX[a], j + DZ[a], y))].some(h); case 'roof': return [...this.under(i, j, y), ...[0, 1, 2, 3].map(a => this.get(`r${i + DX[a]},${j + DZ[a]},${y}`)).filter(q => q && this.under(q.i, q.j, y).some(h))].some(h); } return true;
  }
  under(i, j, y) { return [...this.walls(i, j, y - 1), this.get(`p${i},${j},${y - 1}`), this.get(`p${i + 1},${j},${y - 1}`), this.get(`p${i},${j + 1},${y - 1}`), this.get(`p${i + 1},${j + 1},${y - 1}`), this.get(`s${i},${j},${y - 1}`)].filter(q => q && !BUILDS[q.t].low); }
  // What falls when something is gone: grows from the ground up and returns what was not reached.
  loose() {
    const ok = new Set(), shell = this.list.filter(p => isShell(p.t)).sort((a, b) => a.y - b.y); let grew = true; while (grew) { grew = false; for (const p of shell) if (!ok.has(p) && this.held(p, ok)) { ok.add(p); grew = true; } } const out = shell.filter(p => !ok.has(p));
    for (const p of this.list) if (!isShell(p.t)) { const g = this.groundOk(p, out); if (!g) out.push(p); } return out;
  }
  groundOk(p, gone) { const land = this.isle.h(p.x, p.z); if (p.h - land < 0.7) return true; for (const q of this.at(p.x, p.z)) if (BUILDS[q.t].snap === 'floor' && Math.abs(top(q.y) - p.h) < 0.3 && !gone.includes(q)) return true; return false; }

  // ---- The way in ---- a field of 1.5 m squares: how much it costs to reach the lighthouse from each, walls included.
  flow() {
    const N = 132, C = 1.5, O = -99, dist = this.dist || (this.dist = new Float32Array(N * N)), ex = new Float32Array(N * N), ez = new Float32Array(N * N), on = new Float32Array(N * N); this.dirty = false; const at = (i, j) => j * N + i;
    for (const p of this.list) { const b = BUILDS[p.t]; if (b.snap === 'wall' && !p.y) { const c = 5 + p.hp / 90; for (let k = 0; k < 2; k++) if (p.s) { const i = Math.round((p.i * G - O) / C) - 1, j = Math.round((p.j * G - O) / C) + k; if (i >= 0 && i < N && j >= 0 && j < N) ex[at(i, j)] += c; } else { const j = Math.round((p.j * G - O) / C) - 1, i = Math.round((p.i * G - O) / C) + k; if (i >= 0 && i < N && j >= 0 && j < N) ez[at(i, j)] += c; } } else if (b.snap === 'free' && !b.flat && p.h < TOP + 1) { const i = Math.floor((p.x - O) / C), j = Math.floor((p.z - O) / C); if (i >= 0 && i < N && j >= 0 && j < N) on[at(i, j)] += 4 + p.hp / 90; } }
    dist.fill(1e9); const heap = [], pushH = (d, k) => { let i = heap.length; heap.push([d, k]); while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= d) break; heap[i] = heap[q]; i = q; } heap[i] = [d, k]; }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return r; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (Math.hypot(O + (i + 0.5) * C, O + (j + 0.5) * C) < FARO_R + 0.8) { dist[at(i, j)] = 0; pushH(0, at(i, j)); }
    while (heap.length) { const [d, k] = pop(); if (d > dist[k]) continue; const i = k % N, j = (k / N) | 0; for (let a = 0; a < 4; a++) { const u = i + DX[a], v = j + DZ[a]; if (u < 0 || v < 0 || u >= N || v >= N) continue; const q = at(u, v), w = d + 1 + on[q] + (a === 0 ? ez[q] : a === 1 ? ex[k] : a === 2 ? ez[k] : ex[q]); if (w < dist[q] - 1e-4) { dist[q] = w; pushH(w, q); } } } this.N = N;
  }
  // Which way to go from a point: looks at the four squares around and smooths between them.
  dir(x, z) {
    const N = this.N, C = 1.5, O = -99, u = (x - O) / C - 0.5, v = (z - O) / C - 0.5, i = Math.floor((x - O) / C), j = Math.floor((z - O) / C), D = this.dist; if (!D || i < 1 || j < 1 || i > N - 2 || j > N - 2) { const d = Math.hypot(x, z) || 1; return [-x / d, -z / d]; }
    const k = j * N + i, c = D[k]; if (c < 1) { const d = Math.hypot(x, z) || 1; return [-x / d, -z / d]; } let bx = 0, bz = 0, best = c; for (let a = 0; a < 4; a++) { const q = D[(j + DZ[a]) * N + i + DX[a]]; if (q < best) { best = q; bx = DX[a]; bz = DZ[a]; } } if (!bx && !bz) { const d = Math.hypot(x, z) || 1; return [-x / d, -z / d]; }
    // Open ground: both slopes at once, so that they do not walk in steps.
    const l = D[k - 1], r = D[k + 1], n = D[k - N], s = D[k + N]; if (Math.max(l, r, n, s) - Math.min(l, r, n, s) < 3) { let gx = l - r, gz = n - s; const e = Math.hypot(gx, gz); if (e > 0.2) return [gx / e, gz / e]; } const cx = bx ? 0 : i + 0.5 - (x - O) / C, cz = bz ? 0 : j + 0.5 - (z - O) / C, m = Math.hypot(bx + cx, bz + cz); return [(bx + cx) / m, (bz + cz) / m];
  }
}
