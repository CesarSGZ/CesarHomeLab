// DERIVA: drawing in series. The game keeps building its world out of small meshes (a wall, a barrel, a leg…); right before each
// frame the Batcher walks that world once, leaves out what the camera cannot see and gathers every mesh that shares geometry and
// material into one instanced draw. A big station went from some 4,000 draw calls to a few hundred with the same picture.
// Nothing of the game changes: the meshes stay where they were, they are only hidden for the instant the renderer looks.
import * as THREE from '../vendor/three.module.min.js';
import { lit } from './luz.js';

const DEFAULT_BEFORE = THREE.Object3D.prototype.onBeforeRender;
const HIDDEN = 1 << 30; // a layer no camera looks at
const IDLE = 900; // frames without use before a batch gives its memory back

// Can this mesh go in a batch? Opaque plain ones always; see-through ones only when their material is one of the shared ones.
export function fits(o) {
  const m = o.material, g = o.geometry;
  if (!m || !g || Array.isArray(m) || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.morphTargetInfluences || o.userData.noBatch) return false;
  if (!(m.isMeshLambertMaterial || m.isMeshBasicMaterial) || o.onBeforeRender !== DEFAULT_BEFORE || o.customDepthMaterial) return false;
  if (g.drawRange.count !== Infinity) return false;
  return !m.transparent || Boolean(m.userData.shared && !m.depthWrite);
}

class Batch {
  constructor(geometry, material, o) { this.from = []; this.geometry = geometry; this.material = material; this.cast = o.castShadow; this.recv = o.receiveShadow; this.order = o.renderOrder; this.n = 0; this.last = 0; this.idle = 0; this.grow(16); }
  grow(cap) {
    const old = this.mesh, m = new THREE.InstancedMesh(this.geometry, this.material, cap); m.castShadow = this.cast; m.receiveShadow = this.recv; m.renderOrder = this.order;
    m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); old.dispose(); }
    this.mesh = m; this.arr = m.instanceMatrix.array; this.cap = cap; this.dirty = true;
  }
  // One place worked out in an earlier frame (something that stays put): if it is still where it was in the list there is nothing to copy.
  still(e) { const n = this.n; if (n < this.from.length && this.from[n] === e) { this.n++; return; } if (n === this.cap) this.grow(this.cap * 2); this.arr.set(e, n * 16); while (this.from.length < n) this.from.push(null); this.from[n] = e; this.n++; this.dirty = true; }
  add(e) {
    if (this.n === this.cap) this.grow(this.cap * 2);
    if (this.n < this.from.length) this.from[this.n] = null;
    const a = this.arr, i = this.n++ * 16;
    // What did not move is not sent to the graphics card again.
    if (!this.dirty) { for (let k = 0; k < 15; k++) if (a[i + k] !== Math.fround(e[k])) { this.dirty = true; break; } if (!this.dirty) return; }
    a[i] = e[0]; a[i + 1] = e[1]; a[i + 2] = e[2]; a[i + 3] = 0; a[i + 4] = e[4]; a[i + 5] = e[5]; a[i + 6] = e[6]; a[i + 7] = 0;
    a[i + 8] = e[8]; a[i + 9] = e[9]; a[i + 10] = e[10]; a[i + 11] = 0; a[i + 12] = e[12]; a[i + 13] = e[13]; a[i + 14] = e[14]; a[i + 15] = 1;
  }
}

// See-through things with a colour of their own that fades (the slabs, rings and beams of bosses and events): each has its own material, so there were up to
// 450 draws of them at once. Those with the same shape go together too, and each one takes its colour and its opacity along.
const VEIL_VS = 'attribute vec4 tone; varying vec4 vT; varying vec2 vQ;\n#include <fog_pars_vertex>\nvoid main() { vT = tone; vQ = uv; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}';
const VEIL_FS = 'varying vec4 vT; varying vec2 vQ;\n#ifdef PICTURE\nuniform sampler2D map;\n#endif\n#include <fog_pars_fragment>\nvoid main() { vec4 c = vT;\n#ifdef PICTURE\n c *= texture2D(map, vQ);\n#endif\n gl_FragColor = c;\n#include <colorspace_fragment>\n#include <fog_fragment>\n}';
const veils = o => { const m = o.material; return m.isMeshBasicMaterial && m.transparent && !m.depthWrite && !m.vertexColors && !m.alphaMap && !m.wireframe && !m.alphaTest && !m.clippingPlanes && (m.blending === THREE.NormalBlending || m.blending === THREE.AdditiveBlending) && o.geometry.attributes.uv && o.geometry.drawRange.count === Infinity && !o.isInstancedMesh && !o.isSkinnedMesh && !o.userData.noBatch && o.onBeforeRender === DEFAULT_BEFORE; };
class Veil {
  constructor(o) { const m = o.material; this.geometry = o.geometry; this.map = m.map; this.blending = m.blending; this.side = m.side; this.depthTest = m.depthTest; this.order = o.renderOrder; this.n = 0; this.idle = 0; this.cap = 0; this.grow(8); }
  is(o) { const m = o.material; return this.map === m.map && this.blending === m.blending && this.side === m.side && this.depthTest === m.depthTest && this.order === o.renderOrder; }
  grow(cap) {
    const src = this.geometry, g = new THREE.BufferGeometry(), old = this.mesh; g.index = src.index; g.setAttribute('position', src.attributes.position); g.setAttribute('uv', src.attributes.uv);
    const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tone', t);
    const mat = old?.material || new THREE.ShaderMaterial({ vertexShader: VEIL_VS, fragmentShader: VEIL_FS, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: this.map } }, defines: this.map ? { PICTURE: 1 } : {}, transparent: true, depthWrite: false, depthTest: this.depthTest, blending: this.blending, side: this.side, fog: true, toneMapped: false }); mat.forceSinglePass = true;
    const m = new THREE.InstancedMesh(g, mat, cap); m.renderOrder = this.order; m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); t.array.set(this.tone.array); old.dispose(); old.geometry.dispose(); } this.mesh = m; this.tone = t; this.arr = m.instanceMatrix.array; this.cap = cap;
  }
  add(o) { if (this.n === this.cap) this.grow(this.cap * 2); const i = this.n++, c = o.material.color, t = this.tone.array; this.arr.set(o.matrixWorld.elements, i * 16); t[i * 4] = c.r; t[i * 4 + 1] = c.g; t[i * 4 + 2] = c.b; t[i * 4 + 3] = o.material.opacity; }
  drop() { this.mesh.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
  close() { const m = this.mesh; m.count = this.n; for (const [a, k] of [[m.instanceMatrix, 16], [this.tone, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } return m; }
}

// Lists of the same thing made apart (the floor and the walls of every zone): those in view are strung together in one draw, and only again when one changes, moves or comes into view.
class Joint {
  constructor(o) { this.geometry = o.geometry; this.material = o.material; this.cast = o.castShadow; this.recv = o.receiveShadow; this.in = []; this.sig = []; this.idle = 0; this.mesh = null; this.cap = 0; }
  fits(o) { return o.geometry === this.geometry && o.material === this.material && o.castShadow === this.cast && o.receiveShadow === this.recv; }
  close() {
    const l = this.in, s = this.sig; let same = s.length === l.length * 6, total = 0;
    for (let i = 0, k = 0; i < l.length; i++) { const o = l[i], e = o.matrixWorld.elements; total += o.count; const v = [o.id, o.instanceMatrix.version, o.instanceColor?.version || 0, e[12], e[14], o.count]; for (let j = 0; j < 6; j++, k++) if (s[k] !== v[j]) { s[k] = v[j]; same = false; } }
    s.length = l.length * 6; if (same) return this.mesh;
    if (total > this.cap) { this.mesh?.dispose(); this.cap = Math.ceil(total * 1.3) + 32; const m = this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.cap); m.castShadow = this.cast; m.receiveShadow = this.recv; m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3); }
    const M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array; let n = 0;
    for (const o of l) {
      const a = o.instanceMatrix.array, k = o.count, e = o.matrixWorld.elements; M.set(k * 16 === a.length ? a : a.subarray(0, k * 16), n * 16);
      if (e[12] || e[13] || e[14]) for (let i = n * 16, z = i + k * 16; i < z; i += 16) { M[i + 12] += e[12]; M[i + 13] += e[13]; M[i + 14] += e[14]; }
      if (o.instanceColor) C.set(o.instanceColor.array.subarray(0, k * 3), n * 3); else C.fill(1, n * 3, (n + k) * 3); n += k;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; return this.mesh;
  }
}

export class Batcher {
  constructor(camera) { this.camera = camera; this.map = new Map(); this.list = []; this.root = new THREE.Group(); this.root.matrixAutoUpdate = this.root.matrixWorldAutoUpdate = false; this.roots = []; this.masked = []; this.own = []; this.joints = []; this.veils = new Map(); this.on = true; this.stats = { meshes: 0, batches: 0, culled: 0 }; }
  batchFor(o) {
    const c = o._bt; if (c && !c.gone && c.geometry === o.geometry && c.material === o.material && c.cast === o.castShadow && c.recv === o.receiveShadow && c.order === o.renderOrder) return c;
    let byMat = this.map.get(o.geometry); if (!byMat) this.map.set(o.geometry, byMat = new Map());
    let l = byMat.get(o.material); if (!l) byMat.set(o.material, l = []);
    let b = l.find(x => x.cast === o.castShadow && x.recv === o.receiveShadow && x.order === o.renderOrder);
    if (!b) { b = new Batch(o.geometry, o.material, o); l.push(b); this.list.push(b); }
    return (o._bt = b);
  }
  veilFor(o) {
    const c = o._bt; if (c && !c.gone && c.geometry === o.geometry && c.map !== undefined && c.is(o)) return c;
    let l = this.veils.get(o.geometry); if (!l) this.veils.set(o.geometry, l = []);
    let v = l.find(x => x.is(o)); if (!v) l.push(v = new Veil(o)); return (o._bt = v);
  }
  visit(o, world, flip, test) {
    if (!o.visible) return;
    if (o.matrixAutoUpdate) o.updateMatrix();
    o.matrixWorld.multiplyMatrices(world, o.matrix);
    const s = o.scale; if (s.x * s.y * s.z < 0) flip = !flip;
    if (o.isMesh) {
      if (o.material.isMeshLambertMaterial) { if (o.material.luz !== o.material) lit(o.material); } else if (Array.isArray(o.material)) for (const m of o.material) if (m.isMeshLambertMaterial && m.luz !== m) lit(m);
      if (o.userData.join) { if (this.around(o)) { let j = this.joints.find(x => x.fits(o)); if (!j) this.joints.push(j = new Joint(o)); j.in.push(o); } this.own.push(o); }
      else if (!flip && fits(o)) { if (!test || this.inView(o)) { const b = this.batchFor(o); b.add(o.matrixWorld.elements); this.stats.meshes++; } this.own.push(o); }
      else if (!flip && !Array.isArray(o.material) && veils(o)) { if (o.material.opacity > 0.003 && (!test || this.inView(o))) { this.veilFor(o).add(o); this.stats.meshes++; } this.own.push(o); }
      else this.mixed = true;
    } else if (o.isLight || o.isLine || o.isPoints || o.isSprite) this.mixed = true;
    const ch = o.children; for (let i = 0; i < ch.length; i++) this.visit(ch[i], o.matrixWorld, flip, test);
  }
  // What stays put (`userData.still`: barricades, lamps, mines): its places are worked out once and used again while it does not move, light up or change level.
  // Every one of them is looked at whole again now and then, in turns, so that a change nobody announced shows up in a fraction of a second.
  rest(o, world, test) {
    const p = o.position, r = o.rotation, s = o.scale; let c = o._rest;
    if (c && c.x === p.x && c.y === p.y && c.z === p.z && c.rx === r.x && c.ry === r.y && c.rz === r.z && c.s === s.x && c.lit === o._lit && c.kids === o.children.length && c.stamp === o.userData.stamp && (this.turn + c.id) % 24 && !c.to.some(b => b.gone)) { for (let i = 0; i < c.at.length; i++) c.to[i].still(c.at[i]); this.stats.meshes += c.at.length; return true; }
    if (!c) c = o._rest = { id: this.ids = (this.ids || 0) + 1, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, lit: false, kids: 0, stamp: 0, to: [], at: [], mixed: false };
    Object.assign(c, { x: p.x, y: p.y, z: p.z, rx: r.x, ry: r.y, rz: r.z, s: s.x, lit: o._lit, kids: o.children.length, stamp: o.userData.stamp });
    this.k = 0; this.mixed = false; this.gather(o, world, c); c.to.length = c.at.length = this.k; if (this.mixed) { o.userData.still = false; o._rest = null; return false; }
    for (let i = 0; i < c.at.length; i++) c.to[i].still(c.at[i]); this.stats.meshes += c.at.length; return true;
  }
  gather(o, world, c) {
    if (!o.visible) return; if (o.matrixAutoUpdate) o.updateMatrix(); o.matrixWorld.multiplyMatrices(world, o.matrix); const s = o.scale;
    if (o.isMesh) {
      if (o.material.isMeshLambertMaterial && o.material.luz !== o.material) lit(o.material);
      if (s.x * s.y * s.z < 0 || !fits(o)) this.mixed = true;
      else { const b = this.batchFor(o), e = o.matrixWorld.elements, k = this.k++, old = c.at[k]; let same = Boolean(old) && c.to[k] === b; if (same) for (let i = 0; i < 16; i++) if (old[i] !== Math.fround(e[i])) { same = false; break; } if (!same) { c.to[k] = b; c.at[k] = new Float32Array(e); } }
    } else if (o.isLight || o.isLine || o.isPoints || o.isSprite) this.mixed = true;
    const ch = o.children; for (let i = 0; i < ch.length; i++) this.gather(ch[i], o.matrixWorld, c);
  }
  // A whole list (the floor of a zone) against the view.
  around(o) { if (!o.boundingSphere) o.computeBoundingSphere(); const b = o.boundingSphere, e = o.matrixWorld.elements; return this.sees(b.center.x + e[12], b.center.y + e[13], b.center.z + e[14], b.radius + 1.5); }
  // One mesh of something big (the hull): its sphere against the view.
  inView(o) {
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const e = o.matrixWorld.elements, c = g.boundingSphere.center;
    const r = g.boundingSphere.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
    return this.sees(e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14], r + 1.5);
  }
  sees(x, y, z, r) {
    const frustum = this.camera.userData?.helmetFrustum;
    if (frustum) {
      for (const p of frustum.planes) if (p.normal.x*x + p.normal.y*y + p.normal.z*z + p.constant < -r) return false;
      return true;
    }
    const c = this.camera, e = c.matrixWorld.elements, dx = x - e[12], dy = y - e[13], dz = z - e[14];
    const u = dx * e[0] + dy * e[1] + dz * e[2]; if (u > c.right + r || u < c.left - r) return false;
    const v = dx * e[4] + dy * e[5] + dz * e[6]; return v <= c.top + r && v >= c.bottom - r;
  }
  begin(scene) {
    const st = this.stats; st.meshes = st.culled = 0; this.camera.updateMatrixWorld();
    for (const b of this.list) { b.last = b.n; b.n = 0; b.dirty = false; } for (const j of this.joints) j.in.length = 0; for (const l of this.veils.values()) for (const v of l) v.n = 0;
    const id = scene.matrixWorld, kids = scene.children, roots = this.roots; roots.length = 0; this.masked.length = 0; this.turn = (this.turn || 0) + 1;
    // First what stays put, so that its places in the lists do not dance with what moves.
    for (let i = 0; i < kids.length; i++) {
      const o = kids[i]; if (!o.userData.still || !o.visible) continue; const cull = o.userData.cull;
      if (cull && !this.sees(o.position.x, o.position.y, o.position.z, cull)) { o.visible = false; roots.push(o); st.culled++; } else if (this.rest(o, id)) { o.visible = false; roots.push(o); }
    }
    for (let i = 0; i < kids.length; i++) {
      const o = kids[i]; if (!o.visible || o === this.camera) continue;
      if (o.isLight || o.userData.plain) { o.updateMatrixWorld(); continue; }
      // `cull`: how far this thing reaches round its position (set by the engine on what there are many of).
      const cull = o.userData.cull; if (cull && !this.sees(o.position.x, o.position.y, o.position.z, cull)) { o.visible = false; roots.push(o); st.culled++; continue; }
      this.mixed = false; this.own.length = 0; this.visit(o, id, false, Boolean(o.userData.parted));
      if (!this.own.length) continue;
      if (!this.mixed) { o.visible = false; roots.push(o); }
      else for (const m of this.own) { this.masked.push(m, m.layers.mask); m.layers.mask = HIDDEN; }
    }
    const out = this.root.children; out.length = 0; let gone = false;
    for (const b of this.list) {
      if (!b.n) { if (++b.idle > IDLE) { b.gone = gone = true; } continue; }
      b.idle = 0; b.mesh.count = b.n; if (b.dirty) { const at = b.mesh.instanceMatrix; at.clearUpdateRanges(); if (b.n < b.cap) at.addUpdateRange(0, b.n * 16); at.needsUpdate = true; } out.push(b.mesh);
    }
    for (const j of this.joints) if (j.in.length) { j.idle = 0; out.push(j.close()); } else if (++j.idle > 300) { j.mesh?.dispose(); j.mesh = null; }
    if (this.joints.some(j => j.idle > 300)) this.joints = this.joints.filter(j => j.idle <= 300);
    for (const [geo, l] of this.veils) { let old = false; for (const v of l) if (v.n) { v.idle = 0; out.push(v.close()); } else if (++v.idle > IDLE) { v.gone = old = true; v.drop(); } if (old) { const left = l.filter(v => !v.gone); if (left.length) this.veils.set(geo, left); else this.veils.delete(geo); } }
    st.batches = out.length;
    if (gone) { this.list = this.list.filter(b => { if (b.gone) this.drop(b); return !b.gone; }); }
    kids.push(this.root);
  }
  drop(b) { b.mesh.dispose(); const m = this.map.get(b.geometry), l = m?.get(b.material); if (!l) return; l.splice(l.indexOf(b), 1); if (!l.length) m.delete(b.material); if (!m.size) { this.map.delete(b.geometry); b.geometry.dispose(); } } // unused for a while: its memory goes back (if it is needed again it is simply sent again)
  end(scene) {
    const i = scene.children.lastIndexOf(this.root); if (i >= 0) scene.children.splice(i, 1);
    for (const o of this.roots) o.visible = true;
    for (let k = 0; k < this.masked.length; k += 2) this.masked[k].layers.mask = this.masked[k + 1];
    this.roots.length = this.masked.length = 0;
  }
  render(renderer, scene) {
    if (!this.on) { renderer.render(scene, this.camera); return; }
    scene.matrixWorldAutoUpdate = false;
    try { this.begin(scene); renderer.render(scene, this.camera); } finally { scene.matrixWorldAutoUpdate = true; this.end(scene); }
  }
}

// Life bars drawn by the graphics card: hundreds of little HTML boxes moving at once were a page layout on every frame.
export const BAR = { foe: [0xff4d4d, 30, 5], 'foe elite': [0xff4d4d, 40, 6], own: [0x5dff9b, 30, 5], off: [0x49e0d0, 30, 5], build: [0xf2c14e, 30, 5], door: [0xc9d3e6, 46, 6], ally: [0x55c8ff, 30, 5] };
export class Bars {
  constructor(scene, max = 900) {
    const m = this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), max * 2);
    m.frustumCulled = false; m.renderOrder = 900; m.userData.plain = true; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.max = max; this.n = 0;
    this.col = new THREE.Color(); m.setColorAt(0, this.col); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m);
  }
  // unit: how much of the world one pixel of the screen covers.
  begin(camera, unit) { const e = camera.matrixWorld.elements; this.e = e; this.unit = unit; this.n = 0; }
  quad(x, y, z, w, h, hex) {
    const a = this.mesh.instanceMatrix.array, e = this.e, i = this.n * 16; w *= this.unit; h *= this.unit;
    a[i] = e[0] * w; a[i + 1] = e[1] * w; a[i + 2] = e[2] * w; a[i + 3] = 0; a[i + 4] = e[4] * h; a[i + 5] = e[5] * h; a[i + 6] = e[6] * h; a[i + 7] = 0;
    a[i + 8] = e[8]; a[i + 9] = e[9]; a[i + 10] = e[10]; a[i + 11] = 0; a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; a[i + 15] = 1;
    this.mesh.setColorAt(this.n++, this.col.set(hex));
  }
  add(x, y, z, k, kind) {
    if (this.n + 3 > this.max * 2) return; const [hex, w, h] = BAR[kind] || BAR.own, e = this.e, f = Math.max(0, Math.min(1, k));
    if (kind === 'foe elite') this.quad(x, y, z, w + 4, h + 4, 0xff2a2a);
    this.quad(x, y, z, w + 2, h + 2, 0x000000); if (f <= 0) return;
    const off = -(w * (1 - f)) / 2 * this.unit; this.quad(x + e[0] * off, y + e[1] * off, z + e[2] * off, w * f, h, hex);
  }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
}
