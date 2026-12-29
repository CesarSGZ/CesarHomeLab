// ANIQUILACIÓN PLANETARIA: the little map of the world in view, flat like a map on a wall. What one's side knows of it, who is where, where they are heading and
// what the camera is looking at. A click goes there; the right button sends the chosen ones.
import * as O from '../deriva-orbital.js';
import { atlas, flat, onMap } from './orbital-menu.js';
import { star } from './orbital-trips.js';

const hex = c => `#${c.toString(16).padStart(6, '0')}`, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NX = 120, NY = 60, KEY = 'deriva:orbital-mini';
export class Mini {
  constructor(w) {
    this.w = w; this.t = 0; this.pings = []; this.cells = new Map(); this.el = document.createElement('div'); this.el.className = 'ow-mini'; this.el.innerHTML = '<div><b></b><span></span><button type="button" aria-label="Plegar o abrir el mapa">–</button></div><canvas aria-label="Mapa del mundo en el que estás"></canvas>'; w.el.append(this.el);
    [this.name, this.info, this.fold] = this.el.firstChild.children; this.c = this.el.lastChild; this.veil = document.createElement('canvas'); this.veil.width = NX; this.veil.height = NY; let shut = false; try { shut = localStorage.getItem(KEY) === '0'; } catch { /* closed: it starts open */ } this.shut(shut);
    this.fold.onclick = () => { this.shut(!this.closed); try { localStorage.setItem(KEY, this.closed ? '0' : '1'); } catch { /* only for this war */ } w.el.focus({ preventScroll: true }); };
    this.c.oncontextmenu = e => e.preventDefault(); this.c.onpointerdown = e => { e.preventDefault(); w.el.focus({ preventScroll: true }); if (e.button === 2) { if (!w.S.land) w.orderAt(-9999, -9999, e, null, this.spot(e)); return; } if (e.button) return; this.c.setPointerCapture(e.pointerId); this.held = true; this.go(e); };
    this.c.onpointermove = e => { if (this.held) this.go(e); }; this.c.onpointerup = this.c.onpointercancel = () => { this.held = false; };
  }
  // One's own base is in the middle, never cut by the edge: how much of the map, from 0 to 1, goes round to the other side.
  turn() { const w = this.w, h = w.S.sides[w.me].home, b = w.view.b, p = h?.b === b ? h : w.S.ents.find(e => e.b === b && e.s === w.me && O.isB(e.k)); const l = this.turns ||= new Map(); if (!l.has(b) || (h?.b === b && !l.get(b).own)) { if (!p) return 0; l.set(b, { v: (onMap(p)[0] + 0.5) % 1, own: h?.b === b }); } return l.get(b).v; }
  shut(v) { this.closed = v; this.el.classList.toggle('shut', v); this.fold.textContent = v ? '+' : '–'; this.t = 0; }
  spot(e) { const r = this.c.getBoundingClientRect(), p = flat((clamp((e.clientX - r.left) / r.width, 0, 1) + this.turn()) % 1, clamp((e.clientY - r.top) / r.height, 0.02, 0.98)); return p; }
  go(e) { const w = this.w; if (w.pod?.on) { w.pod.skip(); return; } w.follows = false; w.glide = null; w.look(w.view.b, this.spot(e)); this.t = 0; }
  // Somebody shoots at what is ours: it beats in red for a while.
  hit(b, p) { if (!this.pings.some(q => q.b === b && O.chord(q, p) < 0.12 && (q.T = this.w.time))) this.pings.push({ b, x: p.x, y: p.y, z: p.z, T: this.w.time }); if (this.pings.length > 12) this.pings.shift(); }
  // What this side does not know is dark, and what it does not see now, dim.
  fog(W, i) {
    let l = this.cells.get(i); if (!l) { l = new Int32Array(NX * NY); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) l[y * NX + x] = W.T.cell(flat((x + 0.5) / NX, (y + 0.5) / NY)); this.cells.set(i, l); }
    const g = this.veil.getContext('2d'), im = this.im ||= g.createImageData(NX, NY); for (let k = 0; k < l.length; k++) { im.data[k * 4] = 3; im.data[k * 4 + 1] = 6; im.data[k * 4 + 2] = 14; im.data[k * 4 + 3] = W.seenNow[l[k]] ? 0 : W.known[l[k]] ? 70 : 150; } g.putImageData(im, 0, 0);
  }
  tick(dt) {
    const w = this.w, S = w.S, v = w.view, body = S.bodies[v.b], W = w.worlds[v.b], off = v.sys || body.dead || W.dead; if (this.el.hidden !== Boolean(off)) this.el.hidden = Boolean(off); if (off || (this.t -= dt) > 0) return; this.t = 0.12;
    const foes = S.ents.filter(e => e.b === v.b && e.hp > 0 && !e.tr && e.s !== O.CRYSTAL && O.sideOf(S, e.s).team !== w.team && w.see(e)), text = `${body.name}`, num = w.watch ? '' : foes.length ? `${foes.length} enemigo${foes.length > 1 ? 's' : ''} a la vista` : 'Sin enemigos a la vista'; if (this.name.textContent !== text) this.name.textContent = text; if (this.info.textContent !== num) { this.info.textContent = num; this.info.className = foes.length ? 'bad' : ''; } if (this.closed) return;
    const c = this.c, k = Math.min(2, devicePixelRatio || 1), A = c.clientWidth, B = c.clientHeight; if (!A) return; if (c.width !== Math.round(A * k) || c.height !== Math.round(B * k)) { c.width = Math.round(A * k); c.height = Math.round(B * k); }
    const g = c.getContext('2d'), gas = O.KINDS[body.kind].gas, R = body.R, off0 = gas ? 0 : this.turn(), at = p => { const q = onMap(p); return [(q[0] - off0 + 1) % 1 * A, q[1] * B]; }, sheet = i => { const x = -off0 * A; g.drawImage(i, x, 0, A, B); if (off0) g.drawImage(i, x + A - 0.7, 0, A + 0.7, B); }; g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = true; if (gas) { g.fillStyle = hex(O.KINDS[body.kind].low); g.fillRect(0, 0, A, B); } else { sheet(atlas(W.T, body.kind)); if (!w.sees && !S.land && !S.over) { this.fog(W, v.b); sheet(this.veil); } }
    this.view(g, at, A);
    // What was seen and is out of sight now stays, hollow.
    g.lineWidth = 1.2; for (const [i, q] of w.known) { if (q.b !== v.b) continue; const e = O.byId(S, i); if (e && w.see(e)) continue; const [x, y] = at(q); g.strokeStyle = '#ff6a5a'; g.strokeRect(x - 2, y - 2, 4, 4); }
    const dot = (e, foe) => { const [x, y] = at(e), b = O.isB(e.k), col = e.s === O.CRYSTAL ? '#c79aff' : hex(O.COLORS[O.sideOf(S, e.s).color]), r = e.k === 'capitana' ? 4 : b ? 1.9 : (O.UNITS[e.k].big || 1) >= 2.4 ? 3.4 : foe ? 2.4 : 1.8; if (foe && !b && e.mv !== 0 && e.fx !== undefined && O.UNITS[e.k].w) { const q = { x: e.x + e.fx * 32 / R, y: e.y + e.fy * 32 / R, z: e.z + e.fz * 32 / R }, [X, Y] = at(q); if (Math.abs(X - x) < A / 3) { g.strokeStyle = '#ff5a4acc'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } }
      g.fillStyle = foe ? '#ff2a1a' : '#000b'; g.beginPath(); if (b) g.rect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); else g.arc(x, y, r + (foe ? 1.4 : 0.9), 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); if (b) g.rect(x - r, y - r, r * 2, r * 2); else g.arc(x, y, r, 0, 7); g.fill(); if (e.k === 'capitana') { g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.stroke(); } };
    const l = S.ents.filter(e => e.b === v.b && e.hp > 0 && !e.tr && !O.BUILDS[e.k]?.mine && !O.BUILDS[e.k]?.wall && w.see(e)), rival = e => e.s !== O.CRYSTAL && O.sideOf(S, e.s).team !== w.team && !w.watch; for (const e of l) if (!rival(e) && e.k !== 'capitana') dot(e, false); for (const e of l) if (rival(e) && e.k !== 'capitana') dot(e, true); for (const q of w.trips.caps.values()) { if (q.b !== v.b) continue; const [x, y] = at(q), col = hex(O.COLORS[S.sides[q.s].color]), own = q.s === w.me; if (own) { const z = (w.time * 0.6) % 1; g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - z)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6 + z * 10, 0, 7); g.stroke(); } g.globalAlpha = q.now ? 1 : 0.65; star(g, x, y, own ? 8 : 7, q.now ? col : null, q.now ? '#fff' : col, 1.1); g.globalAlpha = 1; }
    if (S.land) for (const z of [...S.land.zones.filter(z => z.s === w.me), ...(S.land.pick[w.me] ? [{ ...S.land.pick[w.me], mine: 1 }] : [])]) if (z.b === v.b) { const [x, y] = at(z); g.strokeStyle = z.mine ? '#6dff8c' : '#7fe8ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, z.mine ? 6 : 4, 0, 7); g.stroke(); }
    this.pings = this.pings.filter(q => w.time - q.T < 6); for (const q of this.pings) if (q.b === v.b) { const [x, y] = at(q), z = (w.time * 1.4) % 1; g.strokeStyle = `rgba(255,70,50,${1 - z * 0.8})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 3 + z * 11, 0, 7); g.stroke(); }
  }
  view(g, at, A) {
    const w = this.w, X = w.w, Y = w.h, pts = [], see = (x, y) => { for (let k = 1; k > 0.05; k -= 0.12) { const p = w.ground(X / 2 + (x - X / 2) * k, Y / 2 + (y - Y / 2) * k); if (p) return p; } return null; };
    for (let i = 0; i < 6; i++) pts.push([X * i / 6, 0]); for (let i = 0; i < 4; i++) pts.push([X, Y * i / 4]); for (let i = 6; i > 0; i--) pts.push([X * i / 6, Y]); for (let i = 4; i > 0; i--) pts.push([0, Y * i / 4]);
    const l = pts.map(([x, y]) => see(x, y)).filter(Boolean).map(at); if (l.length < 4) return; g.lineJoin = 'round'; for (const [col, wd] of [['#000a', 3.4], ['#ffffff', 1.5]]) { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); [...l, l[0]].forEach((p, i) => { const o = l[(i - 1 + l.length) % l.length]; if (!i || Math.abs(p[0] - o[0]) > A / 2) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }); g.stroke(); }
  }
}
