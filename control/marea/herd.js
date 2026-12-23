// ÚLTIMA SEÑAL: keeps and draws everything with bones. Several workers grow the skins while the game loads; here they become geometry, each creature gets a row of the
// picture of bones, and each frame its bones are worked out (gait.js) and it is drawn with more or less detail as it is nearer or further.
import * as THREE from '../vendor/three.module.min.js';
import { GU } from './glsl.js';
import { pose, plan, WIDE } from './gait.js';
import { QUIRK } from './quirks.js';

const W4 = WIDE * 4, M4 = new THREE.Matrix4(), BACK = new Map(); // what has been grown stays for the next world
let men = null, asked = new Map();
// Workers: as many as the computer can spare. If there cannot be any, it is grown here when it is needed.
const crew = () => { if (men) return men; men = []; const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)); for (let i = 0; i < n; i++) { try { const w = new Worker(new URL('./zoo-worker.js', import.meta.url), { type: 'module' }), m = { w, busy: 0 }; w.onmessage = e => { const { t, o, bad } = e.data; if (e.data.up) { m.up = 1; next(); return; } m.busy = 0; if (bad) console.error('criatura', t, bad); land(t, o || null); next(); }; w.onerror = () => { m.dead = 1; const t = m.t; m.busy = 0; if (t && asked.has(t)) asked.get(t).on = 0; next(); }; men.push(m); } catch { break; } } return men; };
const land = (t, o) => { const a = asked.get(t); asked.delete(t); if (o) { if (o.rig) { o.rig.quirk = QUIRK[o.name || t.split(':')[0]]; plan(o.rig); } BACK.set(t, o); } a?.f.forEach(f => f(o)); };
const next = () => { const L = crew().filter(m => !m.dead), left = [...asked].filter(([, a]) => !a.on).sort((a, b) => b[1].w - a[1].w); if (!L.length) { if (left.length) here(left[0][0], left[0][1].q); return; } for (const [t, a] of left) { const m = L.find(m => m.up && !m.busy); if (!m) return; a.on = 1; m.busy = 1; m.t = t; m.w.postMessage({ t, q: a.q }); } };
const here = async (t, q) => { land(t, t.startsWith('brazo:') ? { q, lod: [(await import('./arm.js')).limb(t)] } : (await import('./species.js')).raise(t, q)); setTimeout(next, 0); };
// Asks for a creature to be grown. w: how urgent it is. Gives it back when it is ready.
export const grow = (t, q = 2, w = 0) => new Promise(f => { const o = BACK.get(t); if (o && o.q >= q) { f(o); return; } const a = asked.get(t); if (a) { a.f.push(f); a.w = Math.max(a.w, w); } else asked.set(t, { q, w, f: [f], on: 0 }); next(); });
export const grown = t => BACK.get(t);
export const left = () => asked.size;
// What will be needed first is grown while the world loads.
export const sow = (l, q) => { l.forEach((t, i) => grow(t, q, l.length - i)); };

const geo = l => { const g = new THREE.BufferGeometry(), A = (a, n, k = false) => new THREE.BufferAttribute(a, n, k); g.setAttribute('position', A(l.p, 3)); g.setAttribute('normal', A(l.n, 3)); g.setAttribute('tone', A(l.c, 4)); g.setAttribute('mate', A(l.q, 4, true)); g.setAttribute('bi', A(l.bi, 4)); g.setAttribute('bw', A(l.bw, 4, true)); g.setIndex(A(l.ix, 1)); return g; };
// One drawing for all those of a kind at a distance.
class Pack {
  constructor(l, max, mat, layer) { this.g = geo(l); this.max = max; this.mk(mat, layer); }
  mk(mat, layer) { this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); for (const a of [this.a, this.b]) a.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('iA', this.a); this.g.setAttribute('iB', this.b); const m = this.mesh = new THREE.InstancedMesh(this.g, mat, this.max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = this.n = 0; m.visible = false; if (layer !== undefined) m.layers.set(layer); }
  put(x, y, z, row, tex, r, g, b, f) { if (this.n >= this.max) return; const i = this.n++, e = this.mesh.instanceMatrix.array, j = i * 16; e.fill(0, j, j + 16); e[j] = e[j + 5] = e[j + 10] = e[j + 15] = 1; e[j + 12] = x; e[j + 13] = y; e[j + 14] = z; this.a.setXYZW(i, row, tex, 0, 0); this.b.setXYZW(i, r, g, b, f); }
  done() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) for (const [a, k] of [[m.instanceMatrix, 16], [this.a, 4], [this.b, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } this.n = 0; }
  dispose() { this.g.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
export class Herd {
  constructor(group, mat, q) { this.group = group; this.mat = mat; this.q = q; this.kinds = new Map(); this.rows = 0; this.free = []; this.hold(96); this.E = { dt: 0, T: 0, cam: null, ground: () => 0, near: 2 }; this.n = 0; }
  hold(n) { const was = this.D; this.D = new Float32Array(n * W4); if (was) this.D.set(was); this.max = n; const t = new THREE.DataTexture(this.D, WIDE, n, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; this.tex?.dispose(); this.tex = GU.uBon.value = t; }
  kind(t) { let k = this.kinds.get(t); if (k) return k.o ? k : null; k = { o: null }; this.kinds.set(t, k); const set = o => { if (!o || this.dead) return; k.o = o; const big = o.max || 40; k.near = new Pack(o.lod[0], Math.min(big, 30), this.mat); k.mid = new Pack(o.lod[1], big, this.mat); k.far = new Pack(o.lod[2], big, this.mat); k.sh = new Pack(o.lod[this.q > 1 ? 1 : 2], big, this.mat, 2); k.sf = new Pack(o.lod[2], big, this.mat, 2); k.all = [k.near, k.mid, k.far, k.sh, k.sf]; for (const p of k.all) this.group.add(p.mesh); }; const o = grown(t); if (o) set(o); else grow(t, this.q, 5).then(set); return k.o ? k : null; }
  row(m) { if (m.row !== undefined) return m.row; let r = this.free.pop(); if (r === undefined) { r = this.rows++; if (r >= this.max) this.hold(this.max * 2); } return (m.row = r); }
  drop(m) { if (m.row !== undefined) { this.free.push(m.row); m.row = undefined; } }
  // m: what gait.js asks for, and besides t (what it is). near: at how many metres from whoever looks.
  put(m, near, r = 0, g = 0, b = 0, f = 0) {
    const k = this.kind(m.t); if (!k) return false; const s = m.s || 1, R = k.o.rig, z = near / (s * Math.max(0.6, (k.o.size || 1) ** 0.75)), Q = [0.6, 0.85, 1, 1.35][this.q]; m.skip = (m.skip || 0) + 1; const every = z > 60 * Q ? 3 : z > 34 * Q ? 2 : 1; this.row(m); if (!m.g || m.skip >= every || m.act > 0) { const E = this.E, was = E.dt; E.dt = m.wait = (m.wait || 0) + was; E.near = z < 26 * Q ? 2 : z < 50 * Q ? 1 : 0; pose(R, m, this.D, m.row * W4, E); E.dt = was; m.wait = 0; m.skip = 0; this.n++; } else m.wait = (m.wait || 0) + this.E.dt;
    const far = z > 27 * Q, mid = z > 8.5 * Q || k.near.n >= k.near.max, P = far ? k.far : mid ? k.mid : k.near; P.put(m.x, m.y, m.z, m.row, k.o.tex || 0, r, g, b, f); if (near < 90) (z > 20 * Q ? k.sf : k.sh).put(m.x, m.y, m.z, m.row, 0, 0, 0, 0, 0); return true;
  }
  done() { for (const k of this.kinds.values()) if (k.all) for (const p of k.all) p.done(); if (this.n) this.tex.needsUpdate = true; this.n = 0; }
  dispose() { this.dead = 1; for (const k of this.kinds.values()) if (k.all) for (const p of k.all) p.dispose(); this.tex.dispose(); }
}
