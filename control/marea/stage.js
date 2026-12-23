// ÚLTIMA SEÑAL: the screen. One renderer, the island, and how good it is drawn: it lowers by itself when the computer cannot keep up.
import * as THREE from '../vendor/three.module.min.js';
import { Lens } from './lens.js';
import { bake } from './bake.js';
import { GU } from './glsl.js';
import { Land } from './land.js';
import { Happen } from './happen.js';
import { Prints } from './scenes.js';
import { View } from './view.js';
import { Fx } from './fx.js';
import { GL, FINE, shadeMat } from './kit.js';
import { LEAF } from './props.js';
import { mid } from './base.js';
import { BUILDS } from '../marea-model.js';

const KEY = 'marea-calidad', smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const QUAL = ['Baja', 'Media', 'Alta', 'Ultra'];
export class Stage {
  constructor(box, touch) {
    this.box = box; this.touch = touch; this.canvas = document.createElement('canvas'); this.canvas.className = 'mn-canvas'; box.prepend(this.canvas); this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' }); let k = {}; try { k = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} this.auto = k.auto !== false; this.q = k.q ?? (touch ? 0 : 2); this.res = k.res ?? 1; if (this.auto && k.cap !== undefined && Date.now() - k.at < 2592e5) { this.cap = k.cap; this.capAt = k.at; } this.cam = new THREE.PerspectiveCamera(75, 1, 0.05, 1500); this.cam.rotation.order = 'YXZ'; this.night = 0; this.ms = 16; this.slow = 0; this.fine = 0; this.warm = 0; this.dir = new THREE.Vector3(); this.over = { storm: 0, fog: 0, red: 0 }; this.obs = new ResizeObserver(() => this.size()); this.obs.observe(box); this.lost = false; this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.tex = null; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; if (this.isle) this.world(this.isle, this.floor); });
  }
  keepQ() { try { localStorage.setItem(KEY, JSON.stringify({ auto: this.auto, q: this.q, res: this.res, cap: this.cap, at: this.capAt })); } catch {} }
  // q: 0–3, or 'auto' (which never picks 3 by itself).
  quality(q) { if (q === 'auto') { this.auto = true; this.res = 1; this.cap = this.capAt = undefined; const w = this.fit(); if (this.q !== w) { this.q = w; this.world(this.isle, this.floor); } this.keepQ(); return; } this.auto = false; this.res = 1; this.q = q; this.keepQ(); this.world(this.isle, this.floor); }
  // The pictures of everything are painted once by the graphics card, and how long it takes says how strong it is.
  // The best quality that this graphics card can carry, by how long it took to paint.
  fit() { const s = this.tex?.score ?? 60; return Math.min(this.touch ? 0 : s < 14 ? 3 : s < 60 ? 2 : s < 260 ? 1 : 0, this.cap ?? 3); }
  paint() { const n = this.touch || !this.q ? 512 : 1024; if (this.tex && this.tex.n >= n) return; this.tex?.free(); const t = this.tex = bake(this.r, n); GU.uMat.value = t.mat; GU.uRel.value = t.rel; GU.uCut.value = t.cut; GU.uCur.value = t.cur; if (this.auto && !this.told) { this.told = 1; this.q = this.fit(); } }
  world(isle, floor) { this.clear(); this.paint(); this.isle = isle; this.floor = floor; this.scene = new THREE.Scene(); this.scene.add(this.cam); FINE.k = [1, 1.3, 1.5, 1.9][this.q]; FINE.edge = this.q ? 0.03 : 0; LEAF.k = [0.45, 0.7, 1, 2.1][this.q]; if (!this.light) { this.light = new Lens(this.r, this.q); this.light.solid = shadeMat(); } else this.light.quality(this.q); this.land = new Land(this.scene, isle, this.q, this.touch); this.fx = new Fx(this.scene, isle, this.q); this.fx.floor = floor || ((x, z) => isle.h(x, z)); this.view = new View(this.scene, this.land.mat, this.fx, this.q); this.happen = new Happen(this.scene, isle, this.land.mat, this.fx); this.prints = new Prints(this.scene); this.view.floor = this.fx.floor; this.light.look = this.land.look; this.light.fresh = true; this.W = 0; this.size(); this.warm = 1.5; this.onWorld?.(); }
  clear() { if (!this.scene) return; this.view.dispose(); this.happen.dispose(); this.prints.dispose(); this.fx.dispose(); this.land.dispose(); this.scene.clear(); this.scene = null; }
  size() { const w = Math.max(2, this.box.clientWidth), h = Math.max(2, this.box.clientHeight), dpr = Math.min(devicePixelRatio || 1, this.touch ? [1, 1.35, 1.8, 2][this.q] : [1, 1.25, 1.5, 2][this.q]), W = Math.round(w * dpr), H = Math.round(h * dpr), k = [1, 0.85, 0.9, 1][this.q] * this.res; if (W === this.W && H === this.H && k === this.K) return; this.W = W; this.H = H; this.K = k; this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.light?.size(W, H, k); this.onSize?.(w, h); }
  // S: the state; dayLen: seconds of a day.
  sky(S, dayLen, dt, t = null) { let f = 0.16 + 0.84 * Math.min(1, S.t / dayLen), n = 0; if (S.phase === 'dusk') { f = 1; n = smooth(0, 26, S.t); } else if (S.phase === 'night') { f = 1; n = 1; } else if (S.day > 1 && S.t < 14) n = 1 - smooth(0, 14, S.t); if (t !== null) { f = t[0]; n = t[1]; } const H = S.phase === 'day' && S.hap?.k, E = H === 'eclipse' ? smooth(0, 6, S.played - S.hap.at) * smooth(0, 5, S.hap.end - S.played) : 0; n = Math.max(n, E * 0.86); this.night = n; const m = S.phase === 'night' || S.phase === 'dusk' ? S.next?.mod : null, O = this.over, k = Math.min(1, dt * 0.35), want = { storm: m === 'tormenta' || m === 'vendaval' ? 1 : H === 'iones' ? 0.75 : 0, fog: m === 'niebla' ? 1 : 0, red: m === 'luna' ? 1 : 0 }; for (const q in want) O[q] += (want[q] * (H === 'iones' ? 1 : n) - O[q]) * k * (H ? 3 : 1); O.lit = 0.35 + 0.65 * Math.min(1, S.faro.hp / Math.max(1, S.faro.max || S.faro.hp || 1)); this.land.hour(f, n, O, this.cam.getWorldPosition(this.eye || (this.eye = new THREE.Vector3())), dt); }
  lamps(pieces) { const l = []; for (const p of pieces) { const b = BUILDS[p.t]; if (b.light) { const [x, y, z] = mid(p); l.push([x, y + ({ cocina: 0.9, antorcha: 2, farol: 2.45, foco: 2.6 }[p.t] || 1.5), z, b.light, p.t === 'foco' ? 0xfff0d0 : p.t === 'farol' ? 0xffc070 : 0xff9a40]); } else if (p.t === 'horno' || p.t === 'forja' || p.t === 'caldera') { const [x, y, z] = mid(p); l.push([x, y + 1.2, z, 5, 0xff7a30]); } } l.push([0.9, TOPY + 2.6, 3.3, 8, 0xffb050]); return l; }
  // The end of the frame. Watches how long it takes and gives in, first with fewer dots and then with less detail.
  draw(dt, real) {
    if (this.lost || !this.scene) return; GL.uT.value += dt; this.fx.step(dt, this.land.flash); this.land.places(this.eye, this.S || { opened: {}, folk: [], trade: null }); this.scene.traverse(o => { if (o.layers.mask === 1 && o.material?.transparent) o.layers.set(1); }); this.light.render(this.scene, this.cam, dt || real); if (!this.auto || document.hidden) return; if (this.warm > 0) { this.warm -= real; return; } if (real > 0.25) return; this.ms += (real * 1000 - this.ms) * 0.05; if (this.ms > 24) { this.fine = 0; if ((this.slow += real) > 2.2) { this.slow = 0; this.lower(); } } else { this.slow = Math.max(0, this.slow - real); }
  }
  lower() { if (this.res > 0.72) { this.res -= 0.15; this.size(); } else if (this.q > 0) { this.cap = --this.q; this.capAt = Date.now(); this.res = 0.9; this.world(this.isle, this.floor); } else if (this.res > 0.5) { this.res -= 0.1; this.size(); } else return; this.warm = 1.5; this.ms = 16; this.keepQ(); this.onLower?.(); }
  dispose() { this.obs.disconnect(); this.clear(); this.light?.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.canvas.remove(); }
}
const TOPY = 4.5;
