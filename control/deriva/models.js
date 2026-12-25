// Voxel models for DERIVA. Everything is built from a few shared geometries with flat-shaded materials;
// the engine renders at low resolution so it reads as pixel art in 3D. Animations are procedural (see animate*).
import * as THREE from '../vendor/three.module.min.js';
import { GRAND } from './bosses.js';
import { LORDS } from './lords.js';
import { DEEP } from './deep.js';
import { TITANS } from './titans.js';
import { EONES } from './eones.js';
import { FOES } from './foes.js';
import * as TU from './turrets.js';

export const BOX = new THREE.BoxGeometry(1, 1, 1);
const OCTA = new THREE.OctahedronGeometry(1, 0);
const ICO = new THREE.IcosahedronGeometry(1, 0);
// The same shape asked for twice is one shape (every ring of every creature used to be a new one that was never freed).
const geoms = new Map();
export function geom(kind, ...a) { const k = kind + a.join(); let g = geoms.get(k); if (!g) geoms.set(k, g = new THREE[kind](...a)); return g; }
const glows = new Map();
// Flat colour without light, shared by colour; with opacity under 1, see-through and double-sided.
export function glowMat(color, opacity = 1) {
  const k = `${new THREE.Color(color).getHex()}|${opacity}`; let m = glows.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial(opacity < 1 ? { color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false } : { color }); m.userData.shared = true; glows.set(k, m); }
  return m;
}
const mats = new Map();
export const WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff });
// Baked creatures flash with a warm glow that keeps their colours (pure white blocks were too much with hundreds on screen).
const HIT_VC = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7a3a3a });
export function mat(color, emissive = 0, opacity = 1, intensity = 1) {
  const key = `${color}|${emissive}|${opacity}|${intensity}`;
  if (!mats.has(key)) {
    const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: intensity, flatShading: true,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    m.userData.shared = true; mats.set(key, m);
  }
  return mats.get(key);
}
export function box(parent, w, h, d, x, y, z, color, emissive = 0, opacity = 1) {
  const m = new THREE.Mesh(BOX, mat(color, emissive, opacity));
  m.scale.set(w, h, d); m.position.set(x, y, z);
  m.castShadow = opacity >= 1; m.receiveShadow = true;
  parent.add(m); return m;
}
export function shape(parent, geo, s, x, y, z, color, emissive = 0, opacity = 1) {
  const m = new THREE.Mesh(geo, mat(color, emissive, opacity));
  if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s);
  m.position.set(x, y, z); m.castShadow = opacity >= 1; parent.add(m); return m;
}
export function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
// Animate a part's size relative to the size it was built with (setting an absolute scale turns a small box into a 1x1 cube).
const clamp01 = v => Math.max(0, Math.min(1, v));
function rel(o, kx, ky = kx, kz = kx) { const b = o.userData.s0 || (o.userData.s0 = o.scale.clone()); o.scale.set(b.x * kx, b.y * ky, b.z * kz); }

// ---------- Baking: merge the static boxes of every moving part into one mesh with vertex colours ----------
// A creature goes from ~25 draw calls to ~5, so hundreds can be on screen at once.
const VC_LIT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const VC_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const flatGeo = new Map();
// Two pieces that come out identical share one geometry on the graphics card (a station had 3,400 copies of 470 shapes, and the
// copies of everything rebuilt were never freed). Keyed by a hash of the numbers; a clash compares them before sharing.
const baked = new Map();
function sharedGeo(pos, col) {
  const P = new Float32Array(pos), C = new Float32Array(col), a = new Uint32Array(P.buffer), b = new Uint32Array(C.buffer); let h = 2166136261;
  for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619);
  const same = (x, y) => { if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
  let l = baked.get(h); if (!l) baked.set(h, l = []);
  for (const g of l) if (same(g.attributes.position.array, P) && same(g.attributes.color.array, C)) return g;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.computeVertexNormals(); l.push(geo); return geo;
}
function referenced(root) {
  const set = new Set(), add = v => { if (Array.isArray(v)) v.forEach(add); else if (v && v.isObject3D) set.add(v); };
  Object.values(root.userData.parts || {}).forEach(add);
  return set;
}
// (The shadow of a finger-sized piece is not seen, and it cost a draw: only what is bigger casts one.)
export function bake(root) {
  const keep = referenced(root), nodes = [];
  root.traverse(o => { if (!o.isMesh) nodes.push(o); });
  for (const node of nodes) {
    const lit = [], glow = [];
    for (const c of node.children) {
      if (!c.isMesh || keep.has(c) || c.userData.keep || !c.material?.color || c.material.transparent || c.material.vertexColors) continue;
      (c.material.emissive && c.material.emissive.getHex() !== 0 ? glow : lit).push(c);
    }
    for (const [list, material, glowing] of [[lit, VC_LIT, false], [glow, VC_GLOW, true]]) {
      if (!list.length) continue;
      const pos = [], col = [], v = new THREE.Vector3(), c = new THREE.Color();
      for (const m of list) {
        m.updateMatrix();
        let g = flatGeo.get(m.geometry); if (!g) { g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; flatGeo.set(m.geometry, g); }
        c.copy(m.material.color); if (glowing) { c.add(m.material.emissive); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); }
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
        node.remove(m);
      }
      const mesh = new THREE.Mesh(sharedGeo(pos, col), material); if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); mesh.castShadow = !glowing && mesh.geometry.boundingSphere.radius > 0.2; mesh.receiveShadow = true; if (glowing) mesh.userData.noFlash = true;
      node.add(mesh);
    }
  }
  return root;
}
// Clone a baked template: geometry and materials are shared; `parts` is remapped onto the copy.
export function cloneModel(tpl) {
  const parts = tpl.userData.parts; tpl.userData = {};
  const copy = tpl.clone(); tpl.userData = { parts };
  const a = [], b = []; tpl.traverse(o => a.push(o)); copy.traverse(o => b.push(o));
  const map = new Map(a.map((o, i) => [o, b[i]]));
  const remap = v => (Array.isArray(v) ? v.map(remap) : v && v.isObject3D ? map.get(v) : v);
  const p = {}; for (const [k, v] of Object.entries(parts || {})) p[k] = remap(v);
  copy.userData = { parts: p };
  return copy;
}

// Swap every mesh to white for a frame or two when hit.
export function flash(group, on) {
  if (group.userData.parts?.worm || group.userData.parts?.grand) { group.userData.hit = on ? 1 : 0; return; } // under constant fire it would stay red: its lights flare instead
  if (!on && !group._lit) return;
  // Which meshes flash is found once (and again if the body has changed): looking for them on every hit was dear with a whole horde under fire.
  let l = group._flash; if (!l || group._flashN !== group.children.length) { l = group._flash = []; group._flashN = group.children.length; group.traverse(o => { if (o.isMesh && !o.userData.noFlash) l.push(o); }); }
  if (on && group._lit && l[0] && (l[0].material === WHITE || l[0].material === HIT_VC)) return;
  group._lit = on;
  for (const o of l) {
    if (on) { if (!o.userData.base) o.userData.base = o.material; o.material = o.userData.base.vertexColors ? HIT_VC : WHITE; }
    else if (o.userData.base) { o.material = o.userData.base; }
  }
}

// ---------- Player: space marine ----------
export function marine(armor = 0x6d7d91, accent = 0xe0782f) {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), p = {};
  p.legL = pivot(body, -0.1, 0.38, 0); box(p.legL, 0.14, 0.36, 0.17, 0, -0.18, 0, 0x2f3846);
  box(p.legL, 0.16, 0.08, 0.22, 0, -0.34, 0.03, 0x1c222b);
  p.legR = pivot(body, 0.1, 0.38, 0); box(p.legR, 0.14, 0.36, 0.17, 0, -0.18, 0, 0x2f3846);
  box(p.legR, 0.16, 0.08, 0.22, 0, -0.34, 0.03, 0x1c222b);
  p.torso = pivot(body, 0, 0.38, 0);
  box(p.torso, 0.4, 0.34, 0.26, 0, 0.18, 0, armor);
  box(p.torso, 0.3, 0.1, 0.04, 0, 0.24, 0.14, accent, 0x3a2a10);
  box(p.torso, 0.3, 0.32, 0.14, 0, 0.2, -0.19, 0x3b4452);
  box(p.torso, 0.06, 0.06, 0.02, 0.08, 0.26, -0.27, 0x55f0ff, 0x55f0ff).userData.noFlash = true;
  box(p.torso, 0.14, 0.1, 0.3, -0.27, 0.32, 0, 0x8796a8);
  box(p.torso, 0.14, 0.1, 0.3, 0.27, 0.32, 0, 0x8796a8);
  p.head = pivot(p.torso, 0, 0.36, 0);
  box(p.head, 0.26, 0.24, 0.26, 0, 0.12, 0, 0x8796a8);
  box(p.head, 0.2, 0.08, 0.04, 0, 0.14, 0.13, 0x55f0ff, 0x2fb8d8);
  box(p.head, 0.04, 0.1, 0.04, 0.1, 0.27, -0.06, 0x3b4452);
  p.arms = pivot(p.torso, 0, 0.26, 0);
  box(p.arms, 0.1, 0.1, 0.3, -0.2, 0, 0.12, 0x6d7d91); box(p.arms, 0.1, 0.1, 0.3, 0.2, 0, 0.12, 0x6d7d91);
  p.gun = pivot(p.arms, 0.06, 0, 0.26);
  box(p.gun, 0.09, 0.12, 0.5, 0, 0, 0.1, 0x262c36); box(p.gun, 0.05, 0.05, 0.14, 0, 0.02, 0.4, 0x3b4452);
  box(p.gun, 0.03, 0.03, 0.2, 0.05, 0.03, 0.08, 0x55f0ff, 0x2fb8d8);
  p.muzzle = box(p.gun, 0.16, 0.16, 0.16, 0, 0.02, 0.55, 0xffffff, 0xaef6ff); p.muzzle.visible = false; p.muzzle.userData.noFlash = true;
  p.body = body;
  g.userData.parts = p; return g;
}
export function animateMarine(g, t, moving, firing) {
  const p = g.userData.parts, s = moving ? Math.sin(t * 13) : 0;
  p.legL.rotation.x = s * 0.7; p.legR.rotation.x = -s * 0.7;
  p.body.position.y = moving ? Math.abs(Math.cos(t * 13)) * 0.04 : Math.sin(t * 2) * 0.008;
  p.torso.rotation.z = s * 0.04;
  p.arms.position.z = firing ? -0.03 * Math.abs(Math.sin(t * 50)) : 0;
}

// ---------- Enemies ----------
function moth(scale = 1, tint = 0x8a4dff) {
  const g = new THREE.Group(), b = pivot(g, 0, 0.7, 0), p = { b, wings: [] };
  box(b, 0.18, 0.16, 0.34, 0, 0, -0.12, tint, 0x4a12a0);
  box(b, 0.16, 0.15, 0.16, 0, 0.01, 0.12, 0x2b1d45);
  box(b, 0.12, 0.12, 0.1, 0, 0.02, 0.25, 0x2b1d45);
  box(b, 0.04, 0.04, 0.02, -0.04, 0.04, 0.31, 0xff6fd8, 0xff3fc8).userData.noFlash = true;
  box(b, 0.04, 0.04, 0.02, 0.04, 0.04, 0.31, 0xff6fd8, 0xff3fc8).userData.noFlash = true;
  box(b, 0.02, 0.02, 0.18, -0.05, 0.1, 0.36, 0x2b1d45).rotation.x = -0.6;
  box(b, 0.02, 0.02, 0.18, 0.05, 0.1, 0.36, 0x2b1d45).rotation.x = -0.6;
  for (const side of [-1, 1]) for (const [z, len] of [[0.1, 0.46], [-0.08, 0.34]]) {
    const w = pivot(b, side * 0.08, 0.05, z);
    box(w, len, 0.02, 0.22, side * len / 2, 0, 0, 0xe2c6ff, 0x5a2fb0, 0.8);
    box(w, 0.06, 0.025, 0.06, side * len * 0.7, 0.002, 0, 0xff6fd8, 0xff3fc8, 0.9);
    w.userData.side = side; p.wings.push(w);
  }
  g.scale.setScalar(scale); g.userData.parts = p; return g;
}
function roller() {
  const g = new THREE.Group(), ball = pivot(g, 0, 0.36, 0), p = { ball, legs: [] };
  box(ball, 0.6, 0.6, 0.6, 0, 0, 0, 0x1d3b44);
  for (let i = 0; i < 3; i++) {
    const plate = pivot(ball, 0, 0, (i - 1) * 0.2);
    box(plate, 0.66, 0.12, 0.18, 0, 0.3, 0, 0x2f6370); box(plate, 0.12, 0.6, 0.18, 0.31, 0, 0, 0x2f6370);
    box(plate, 0.12, 0.6, 0.18, -0.31, 0, 0, 0x2f6370); box(plate, 0.66, 0.12, 0.18, 0, -0.3, 0, 0x2f6370);
    box(plate, 0.08, 0.16, 0.08, 0.12 * (i - 1), 0.42, 0, 0x6ff3ff, 0x1fb6d0).userData.noFlash = true;
  }
  p.head = pivot(g, 0, 0.3, 0.32);
  box(p.head, 0.3, 0.22, 0.2, 0, 0, 0.05, 0x2f6370);
  box(p.head, 0.06, 0.06, 0.03, -0.08, 0.04, 0.16, 0xffe27a, 0xffb020).userData.noFlash = true;
  box(p.head, 0.06, 0.06, 0.03, 0.08, 0.04, 0.16, 0xffe27a, 0xffb020).userData.noFlash = true;
  box(p.head, 0.2, 0.05, 0.04, 0, -0.08, 0.16, 0xc9fbff);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const l = pivot(g, sx * 0.25, 0.14, sz * 0.18); box(l, 0.08, 0.2, 0.08, 0, -0.06, 0, 0x2f6370); p.legs.push(l);
  }
  g.userData.parts = p; return g;
}
function jelly() {
  const g = new THREE.Group(), b = pivot(g, 0, 1.1, 0), p = { b, tents: [] };
  const bell = new THREE.Mesh(geom('CylinderGeometry', 0.28, 0.46, 0.34, 8), mat(0x49e0d0, 0x138a80, 0.82));
  b.add(bell); p.bell = bell;
  const cap = new THREE.Mesh(geom('CylinderGeometry', 0.02, 0.28, 0.16, 8), mat(0x49e0d0, 0x138a80, 0.82));
  cap.position.y = 0.25; b.add(cap);
  box(b, 0.18, 0.18, 0.18, 0, 0.06, 0, 0xfff27a, 0xffd020).userData.noFlash = true;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, t = pivot(b, Math.cos(a) * 0.3, -0.17, Math.sin(a) * 0.3), seg = [];
    let parent = t;
    for (let k = 0; k < 4; k++) { const s = pivot(parent, 0, k ? -0.13 : 0, 0); box(s, 0.05, 0.13, 0.05, 0, -0.06, 0, 0x8ff7ea, 0x26b0a0, 0.9); seg.push(s); parent = s; }
    p.tents.push(seg);
  }
  g.userData.parts = p; return g;
}
function glutton() {
  const g = new THREE.Group(), p = { segs: [] };
  const sizes = [0.62, 0.7, 0.62, 0.5, 0.38];
  sizes.forEach((s, i) => {
    const seg = pivot(g, 0, s / 2, 0.35 - i * 0.42);
    box(seg, s * 1.1, s * 0.9, 0.46, 0, 0, 0, 0x4a2f5e);
    box(seg, s * 0.8, 0.08, 0.3, 0, s * 0.46, 0, 0x6b4a80);
    if (i > 0 && i < 4) { box(seg, 0.12, 0.26, 0.12, -s * 0.3, s * 0.55, 0, 0xff9a3c, 0xb04000).userData.noFlash = true; box(seg, 0.1, 0.2, 0.1, s * 0.35, s * 0.5, 0.05, 0xff9a3c, 0xb04000).userData.noFlash = true; }
    p.segs.push(seg);
  });
  const head = p.segs[0];
  box(head, 0.44, 0.24, 0.06, 0, -0.04, 0.24, 0x150a1c);
  for (let i = 0; i < 4; i++) box(head, 0.06, 0.1, 0.04, -0.15 + i * 0.1, 0.04, 0.26, 0xf4f0ff);
  box(head, 0.08, 0.08, 0.04, -0.18, 0.22, 0.22, 0xff9a3c, 0xff6000).userData.noFlash = true;
  box(head, 0.08, 0.08, 0.04, 0.18, 0.22, 0.22, 0xff9a3c, 0xff6000).userData.noFlash = true;
  g.userData.parts = p; return g;
}
function weaver() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.9, 0), p = { b, legs: [] };
  box(b, 1.0, 0.7, 1.2, 0, 0.1, -0.5, 0x2a1840);
  box(b, 0.7, 0.4, 0.8, 0, 0.5, -0.55, 0xff4fd8, 0xb0108c, 0.9).userData.noFlash = true;
  box(b, 0.7, 0.5, 0.6, 0, 0, 0.3, 0x3a2456);
  box(b, 0.5, 0.36, 0.36, 0, 0.02, 0.74, 0x2a1840);
  for (let i = 0; i < 6; i++) box(b, 0.07, 0.07, 0.04, -0.17 + (i % 3) * 0.17, 0.08 + Math.floor(i / 3) * 0.11, 0.93, 0xff6fd8, 0xff3fc8).userData.noFlash = true;
  box(b, 0.08, 0.2, 0.08, -0.14, -0.2, 0.9, 0xe8e0ff); box(b, 0.08, 0.2, 0.08, 0.14, -0.2, 0.9, 0xe8e0ff);
  for (let i = 0; i < 5; i++) box(b, 0.14, 0.4 + (i % 2) * 0.2, 0.14, (i - 2) * 0.2, 0.75, -0.3 - (i % 2) * 0.3, 0x9ff6ff, 0x2a9fc0).userData.noFlash = true;
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const hip = pivot(b, side * 0.4, 0.05, 0.45 - i * 0.38), upper = pivot(hip, 0, 0, 0);
    box(upper, 0.75, 0.1, 0.1, side * 0.36, 0.18, 0, 0x3a2456).rotation.z = side * 0.45;
    const knee = pivot(upper, side * 0.7, 0.34, 0);
    box(knee, 0.09, 1.0, 0.09, side * 0.12, -0.5, 0, 0x2a1840).rotation.z = side * -0.25;
    box(knee, 0.1, 0.16, 0.1, side * 0.24, -1.0, 0, 0x9ff6ff, 0x2a9fc0);
    upper.userData.phase = i * 1.6 + (side > 0 ? Math.PI : 0); p.legs.push(upper);
  }
  g.scale.setScalar(1.25); g.userData.parts = p; return g;
}
function herald() {
  const g = new THREE.Group(), b = pivot(g, 0, 2.2, 0), p = { b, shards: [] };
  p.core = shape(b, OCTA, [1.0, 1.25, 1.0], 0, 0, 0, 0x8fb4d8, 0x10304a);
  p.eye = pivot(b, 0, 0.05, 0);
  box(p.eye, 0.7, 0.5, 0.2, 0, 0, 0.72, 0xfdf6ff, 0x806a90);
  p.pupil = box(p.eye, 0.22, 0.32, 0.06, 0, 0, 0.84, 0x12051e); p.pupil.userData.noFlash = true;
  p.ring = pivot(b, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, s = shape(p.ring, OCTA, [0.22, 0.5, 0.22], Math.cos(a) * 1.8, Math.sin(i * 1.7) * 0.3, Math.sin(a) * 1.8, 0x9ff6ff, 0x2a9fc0);
    s.userData.noFlash = true; p.shards.push(s);
  }
  for (let i = 0; i < 5; i++) shape(b, OCTA, [0.12, 0.6 + i * 0.1, 0.12], (i - 2) * 0.3, -1.2 - (i % 2) * 0.3, 0, 0xff6fd8, 0xb0108c);
  g.userData.parts = p; return g;
}
function stalker() {
  // Tall, thin, hunched. It owns its materials so it can fade in and out of sight.
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, mats: [], arms: [] };
  const m = (color, em) => { const mm = new THREE.MeshLambertMaterial({ color, emissive: em || 0, flatShading: true, transparent: true, opacity: 1 }); p.mats.push(mm); return mm; };
  const part = (parent, w, h, d, x, y, z, mm) => { const o = new THREE.Mesh(BOX, mm); o.scale.set(w, h, d); o.position.set(x, y, z); parent.add(o); return o; };
  const skin = m(0x1a1424), bone = m(0x3a2f4a), glow = m(0xff3b3b, 0xff1010);
  p.legL = pivot(b, -0.1, 0.55, 0); part(p.legL, 0.08, 0.6, 0.08, 0, -0.28, 0, skin);
  p.legR = pivot(b, 0.1, 0.55, 0); part(p.legR, 0.08, 0.6, 0.08, 0, -0.28, 0, skin);
  p.torso = pivot(b, 0, 0.55, 0);
  part(p.torso, 0.26, 0.6, 0.16, 0, 0.3, 0.06, skin); part(p.torso, 0.3, 0.06, 0.18, 0, 0.5, 0.08, bone);
  for (let i = 0; i < 4; i++) part(p.torso, 0.22, 0.03, 0.17, 0, 0.12 + i * 0.09, 0.08, bone);
  p.head = pivot(p.torso, 0, 0.66, 0.16);
  part(p.head, 0.2, 0.3, 0.2, 0, 0.08, 0.02, skin);
  part(p.head, 0.03, 0.16, 0.02, 0, 0.1, 0.13, glow).userData.noFlash = true;
  for (const side of [-1, 1]) {
    const arm = pivot(p.torso, side * 0.18, 0.52, 0.06);
    part(arm, 0.06, 0.5, 0.06, 0, -0.25, 0, skin);
    const fore = pivot(arm, 0, -0.5, 0); part(fore, 0.05, 0.5, 0.05, 0, -0.25, 0.04, skin);
    for (let k = 0; k < 3; k++) part(fore, 0.02, 0.18, 0.02, (k - 1) * 0.03, -0.56, 0.06, bone);
    arm.userData.side = side; p.arms.push(arm);
  }
  p.torso.rotation.x = 0.35;
  g.userData.parts = p; return g;
}
function drill() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.36, 0), p = { b, legs: [] };
  box(b, 0.7, 0.42, 0.9, 0, 0, -0.1, 0x3d2a1c);
  for (let i = 0; i < 3; i++) box(b, 0.76, 0.1, 0.22, 0, 0.24, -0.4 + i * 0.28, 0x7a5232);
  box(b, 0.1, 0.1, 0.1, -0.2, 0.12, 0.38, 0xffb020, 0xff7a00).userData.noFlash = true;
  box(b, 0.1, 0.1, 0.1, 0.2, 0.12, 0.38, 0xffb020, 0xff7a00).userData.noFlash = true;
  p.bit = pivot(b, 0, 0, 0.4);
  const cone = new THREE.Mesh(geom('ConeGeometry', 0.24, 0.6, 6), mat(0xc9c2b8, 0x302010)); cone.rotation.x = Math.PI / 2; cone.position.z = 0.3; cone.castShadow = true; p.bit.add(cone);
  for (let i = 0; i < 3; i++) box(p.bit, 0.04, 0.3, 0.04, Math.cos(i * 2.1) * 0.14, Math.sin(i * 2.1) * 0.14, 0.25, 0x8a8076).rotation.z = i * 2.1;
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const l = pivot(b, sx * 0.36, -0.12, 0.2 - i * 0.3); box(l, 0.3, 0.07, 0.07, sx * 0.14, -0.05, 0, 0x2a1c12).rotation.z = sx * -0.5; l.userData.ph = i * 2 + (sx > 0 ? 1 : 0); p.legs.push(l); }
  g.userData.parts = p; return g;
}
function bloater() {
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, legs: [] };
  p.sac = pivot(b, 0, 0.75, 0);
  shape(p.sac, geom('IcosahedronGeometry', 1, 1), [0.55, 0.5, 0.6], 0, 0, 0, 0x6f8a3a);
  for (let i = 0; i < 7; i++) { const a = i * 0.9; box(p.sac, 0.12, 0.12, 0.12, Math.cos(a) * 0.5, Math.sin(i * 1.7) * 0.3, Math.sin(a) * 0.52, 0xd7ff5a, 0x8ab000); }
  box(p.sac, 0.5, 0.06, 0.5, 0, 0.48, 0, 0x4a5a26);
  box(b, 0.3, 0.2, 0.24, 0, 0.35, 0.42, 0x3a4a20); box(b, 0.05, 0.05, 0.03, -0.07, 0.4, 0.55, 0xffef5a, 0xffc000); box(b, 0.05, 0.05, 0.03, 0.07, 0.4, 0.55, 0xffef5a, 0xffc000);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) { const l = pivot(b, sx * 0.3, 0.32, 0.18 - i * 0.36); box(l, 0.07, 0.32, 0.07, 0, -0.16, 0, 0x3a4a20); l.userData.ph = i * 2 + (sx > 0 ? 1 : 0); p.legs.push(l); }
  g.userData.parts = p; return g;
}
function leaper() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.35, 0), p = { b };
  box(b, 0.34, 0.26, 0.5, 0, 0, 0, 0x2a5a4a); box(b, 0.36, 0.06, 0.4, 0, 0.15, -0.02, 0x3f8a6c);
  for (let i = 0; i < 3; i++) box(b, 0.06, 0.14, 0.06, 0, 0.22, -0.15 + i * 0.12, 0x9ff6c8, 0x2a9060);
  p.head = pivot(b, 0, 0.06, 0.3); box(p.head, 0.26, 0.16, 0.2, 0, 0, 0.05, 0x2a5a4a);
  box(p.head, 0.06, 0.06, 0.03, -0.08, 0.04, 0.16, 0xff4a4a, 0xff1010); box(p.head, 0.06, 0.06, 0.03, 0.08, 0.04, 0.16, 0xff4a4a, 0xff1010);
  for (const sx of [-1, 1]) {
    const hip = pivot(b, sx * 0.2, -0.04, -0.18); box(hip, 0.1, 0.34, 0.12, sx * 0.03, -0.1, -0.12, 0x1f4538).rotation.x = 0.9;
    const shin = pivot(hip, sx * 0.04, -0.22, -0.26); box(shin, 0.07, 0.32, 0.07, 0, -0.12, 0.08, 0x1f4538).rotation.x = -0.5;
    p[sx < 0 ? 'hipL' : 'hipR'] = hip;
    const arm = pivot(b, sx * 0.18, 0, 0.22); box(arm, 0.05, 0.36, 0.05, 0, -0.14, 0.06, 0x9ff6c8).rotation.x = 0.3; p[sx < 0 ? 'armL' : 'armR'] = arm;
  }
  g.userData.parts = p; return g;
}
function hunter() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.42, 0), p = { b, legs: [] };
  box(b, 0.3, 0.2, 0.62, 0, 0, 0, 0x5a2a2a); box(b, 0.32, 0.05, 0.5, 0, 0.12, -0.04, 0xa04040);
  p.head = pivot(b, 0, 0.04, 0.36); box(p.head, 0.22, 0.14, 0.24, 0, 0, 0.06, 0x5a2a2a);
  for (const sx of [-1, 1]) { box(p.head, 0.04, 0.04, 0.28, sx * 0.09, -0.04, 0.24, 0xffd0d0, 0xff6060).userData.noFlash = true; }
  box(p.head, 0.16, 0.04, 0.03, 0, 0.05, 0.19, 0xff3030, 0xff0000).userData.noFlash = true;
  for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, z = i < 2 ? 0.18 : -0.18; const l = pivot(b, sx * 0.17, -0.06, z); box(l, 0.06, 0.4, 0.06, sx * 0.06, -0.16, 0, 0x3a1a1a).rotation.z = sx * 0.35; l.userData.ph = i * 1.6; p.legs.push(l); }
  box(b, 0.05, 0.05, 0.3, 0, 0.02, -0.42, 0xa04040);
  g.userData.parts = p; return g;
}
function sapper() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.36, 0), p = { b, legs: [] };
  box(b, 0.36, 0.26, 0.4, 0, 0, 0, 0x4a4a2a);
  p.charge = pivot(b, 0, 0.24, -0.04); shape(p.charge, geom('OctahedronGeometry', 1, 0), [0.22, 0.28, 0.22], 0, 0.06, 0, 0xffe066, 0xffb000);
  p.charge.children[0].userData.noFlash = true;
  for (const sx of [-1, 1]) box(b, 0.05, 0.05, 0.05, sx * 0.1, 0.04, 0.21, 0xffe066, 0xffb000).userData.noFlash = true;
  for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, z = i < 2 ? 0.14 : -0.14; const l = pivot(b, sx * 0.2, -0.08, z); box(l, 0.07, 0.3, 0.07, sx * 0.04, -0.12, 0, 0x2e2e1a).rotation.z = sx * 0.3; l.userData.ph = i * 1.6; p.legs.push(l); }
  g.userData.parts = p; return g;
}
function lancer() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.6, 0), p = { b, legs: [] };
  box(b, 0.3, 0.5, 0.3, 0, 0, 0, 0x2a3a5a); box(b, 0.34, 0.06, 0.34, 0, 0.26, 0, 0x55c8ff, 0x1a5080).userData.noFlash = true;
  p.head = pivot(b, 0, 0.32, 0.06); box(p.head, 0.2, 0.16, 0.24, 0, 0.06, 0, 0x2a3a5a); box(p.head, 0.12, 0.04, 0.03, 0, 0.08, 0.13, 0x9fe8ff, 0x55c8ff).userData.noFlash = true;
  p.spine = pivot(b, 0, 0.3, -0.1); box(p.spine, 0.06, 0.06, 0.8, 0, 0.12, 0.3, 0x9fe8ff, 0x2a8fd0); p.spine.rotation.x = -0.5;
  for (const sx of [-1, 1]) { const l = pivot(b, sx * 0.1, -0.22, 0); box(l, 0.08, 0.42, 0.08, 0, -0.18, 0, 0x1a2a40); l.userData.ph = sx > 0 ? Math.PI : 0; p.legs.push(l); }
  g.userData.parts = p; return g;
}
const HUMAN_TYPES = new Set(['pirate', 'raider', 'captain', 'zealot', 'acolyte', 'inquisitor']);
// Pirates and Church members: armoured humans (the marine model) with their own colours and kit.
function human(armor, accent, kit, k = 1) {
  const g = marine(armor, accent), p = g.userData.parts, top = 1.05;
  if (kit === 'bandana') box(g, 0.34, 0.06, 0.32, 0, top, 0, accent);
  if (kit === 'hat') { box(g, 0.5, 0.04, 0.42, 0, top + 0.02, 0, 0x1a1010); box(g, 0.3, 0.16, 0.26, 0, top + 0.1, 0, 0x1a1010); box(g, 0.32, 0.04, 0.28, 0, top + 0.06, 0, accent, accent).userData.noFlash = true; }
  if (kit === 'saw') box(g, 0.05, 0.5, 0.5, 0.32, 0.6, 0.25, 0x9aa6b4);
  if (kit === 'vest') for (let i = 0; i < 3; i++) box(g, 0.08, 0.12, 0.06, -0.1 + i * 0.1, 0.62, 0.17, accent, accent).userData.noFlash = true;
  if (kit === 'halo') { const h = new THREE.Mesh(geom('TorusGeometry', 0.2, 0.025, 4, 18), mat(accent, accent)); h.rotation.x = Math.PI / 2; h.position.y = top + 0.15; h.userData.noFlash = true; g.add(h); }
  if (kit === 'crest') { for (let i = -1; i <= 1; i++) box(g, 0.06, 0.24 - Math.abs(i) * 0.08, 0.06, i * 0.1, top + 0.12, 0, accent, accent).userData.noFlash = true; box(g, 0.46, 0.12, 0.28, 0, 0.78, 0, 0x3a3028); }
  g.scale.setScalar(k); g.userData.human = true; void p; return g;
}
// A generic crystal beast: body, legs, eyes and spikes from a few numbers. Used by the late monsters and bosses.
function beast({ w, h, d, y, color, dark, glow, legs = 4, spikes = 0, eyes = 2, crown = 0, arms = 0, k = 1, wings = 0 }) {
  // Rear and chest, a belly plate, armour plates down the back, glowing veins on the flanks, a head with a brow and a jaw that
  // opens, crystal shards along the spine, two-part legs with glowing claws, and a tail on the long ones.
  const g = new THREE.Group(), b = pivot(g, 0, y * k, 0), p = { b, legs: [], arms: [] }, W = w * k, H = h * k, D = d * k, K = k;
  box(b, W, H, D * 0.62, 0, 0, -D * 0.16, color);
  box(b, W * 0.86, H * 0.92, D * 0.5, 0, H * 0.04, D * 0.2, color);
  box(b, W * 0.72, H * 0.22, D * 0.86, 0, -H * 0.42, 0, dark);
  const plates = Math.max(2, Math.round(d * 4));
  for (let i = 0; i < plates; i++) { const pl = box(b, W * 0.92, 0.07 * K, (D / plates) * 0.86, 0, H * 0.52, (-0.5 + (i + 0.5) / plates) * D * 0.92, dark); pl.rotation.x = (i % 2 ? 0.12 : -0.08); }
  for (const sd of [-1, 1]) { const v = box(b, 0.03 * K, H * 0.1, D * 0.62, sd * W * 0.505, -H * 0.05, 0, glow, glow); v.userData.noFlash = true; }
  p.head = pivot(b, 0, H * 0.08, D * 0.46);
  box(p.head, W * 0.62, H * 0.52, D * 0.32, 0, 0, D * 0.12, color);
  box(p.head, W * 0.66, 0.07 * K, D * 0.3, 0, H * 0.28, D * 0.13, dark);
  for (let i = 0; i < eyes; i++) box(p.head, 0.07 * K, 0.07 * K, 0.03, (i - (eyes - 1) / 2) * Math.min(0.14, W * 0.25 / Math.max(1, eyes - 1) + 0.04) * K, H * 0.12, D * 0.29, glow, glow).userData.noFlash = true;
  p.jaw = pivot(p.head, 0, -H * 0.2, D * 0.06);
  box(p.jaw, W * 0.52, H * 0.14, D * 0.28, 0, -0.03 * K, D * 0.12, dark);
  for (let i = 0; i < 4; i++) box(p.jaw, 0.035 * K, 0.08 * K, 0.035 * K, (i - 1.5) * W * 0.12, 0.05 * K, D * 0.25, 0xf4f0ff);
  for (let i = 0; i < spikes; i++) {
    const z = spikes > 1 ? (-0.42 + (i / (spikes - 1)) * 0.74) * D : 0, sz = 0.2 + 0.12 * ((i * 7) % 3);
    const sp = shape(b, OCTA, [0.08 * K, sz * K, 0.08 * K], ((i % 2) - 0.5) * W * 0.25, H * 0.6 + sz * 0.4 * K, z, glow, glow); sp.rotation.x = -0.35; sp.userData.noFlash = true;
  }
  for (let i = 0; i < crown; i++) { const a = (i / crown) * Math.PI * 2; const c = shape(p.head, OCTA, [0.1 * K, 0.36 * K, 0.1 * K], Math.cos(a) * W * 0.25, H * 0.5, D * 0.1 + Math.sin(a) * D * 0.12, glow, glow); c.rotation.z = Math.cos(a) * 0.35; c.userData.noFlash = true; }
  for (let i = 0; i < legs; i++) {
    const sx = i % 2 ? 1 : -1, z = (Math.floor(i / 2) / Math.max(1, Math.ceil(legs / 2) - 1) - 0.5) * D * 0.8;
    const hip = pivot(b, sx * W * 0.48, -H * 0.25, legs > 2 ? z : 0);
    box(hip, 0.11 * K, y * 0.6 * k, 0.11 * K, sx * 0.06 * K, -y * 0.22 * k, 0, dark).rotation.z = sx * 0.45;
    const knee = pivot(hip, sx * 0.13 * K, -y * 0.44 * k, 0);
    box(knee, 0.08 * K, y * 0.62 * k, 0.08 * K, 0, -y * 0.28 * k, 0.02 * K, color).rotation.z = sx * -0.15;
    box(knee, 0.12 * K, 0.05 * K, 0.16 * K, 0, -y * 0.58 * k, 0.05 * K, glow, glow).userData.noFlash = true;
    hip.userData.ph = i * 1.3; p.legs.push(hip);
  }
  for (let i = 0; i < arms; i++) {
    const sx = i % 2 ? 1 : -1, a = pivot(b, sx * (W * 0.5 + 0.08 * K), 0, D * 0.3);
    box(a, 0.13 * K, 0.13 * K, 0.56 * K, 0, 0, 0.26 * K, color); box(a, 0.15 * K, 0.06 * K, 0.5 * K, 0, 0.08 * K, 0.24 * K, dark);
    for (let c = 0; c < 3; c++) box(a, 0.04 * K, 0.04 * K, 0.22 * K, (c - 1) * 0.05 * K, 0, 0.62 * K, glow, glow).userData.noFlash = true;
    p.arms.push(a);
  }
  if (wings) { p.wings = []; for (const sx of [-1, 1]) { const wp = pivot(b, sx * W * 0.45, H * 0.35, -D * 0.05); const m = box(wp, W * 0.9 * wings, 0.04 * K, D * 0.75, sx * W * 0.45 * wings, 0, 0, glow, glow); m.userData.noFlash = true; box(wp, W * 0.5 * wings, 0.05 * K, D * 0.4, sx * W * 0.25 * wings, 0.02 * K, -D * 0.1, dark); wp.userData.side = sx; p.wings.push(wp); } }
  if (d >= 0.6) { p.tail = pivot(b, 0, H * 0.05, -D * 0.48); const t2 = pivot(p.tail, 0, 0, -D * 0.28); box(p.tail, W * 0.32, H * 0.32, D * 0.32, 0, 0, -D * 0.14, color); box(t2, W * 0.2, H * 0.2, D * 0.3, 0, 0, -D * 0.14, dark); box(t2, 0.06 * K, 0.14 * K, 0.06 * K, 0, H * 0.12, -D * 0.28, glow, glow).userData.noFlash = true; p.tail2 = t2; }
  g.userData.parts = p; return g;
}
// Carroñero: a fast, low scavenger with saw claws and a green glow, built to rip mechanics apart.
function scavenger() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.38, 0), p = { b, legs: [], arms: [], saws: [] };
  box(b, 0.34, 0.2, 0.7, 0, 0, -0.05, 0x2e3a24); box(b, 0.36, 0.05, 0.6, 0, 0.12, -0.05, 0x4a5a30);
  for (let i = 0; i < 4; i++) { const sp = shape(b, OCTA, [0.05, 0.16, 0.05], 0, 0.2, -0.3 + i * 0.15, 0xb0ff40, 0x608020); sp.rotation.x = -0.5; sp.userData.noFlash = true; }
  p.head = pivot(b, 0, 0.04, 0.36); box(p.head, 0.24, 0.14, 0.22, 0, 0, 0.08, 0x2e3a24);
  for (const sx of [-1, 1]) box(p.head, 0.05, 0.05, 0.03, sx * 0.07, 0.04, 0.2, 0xd0ff60, 0xb0ff40).userData.noFlash = true;
  p.jaw = pivot(p.head, 0, -0.06, 0.08); box(p.jaw, 0.2, 0.05, 0.2, 0, 0, 0.06, 0x1a2414); for (let i = 0; i < 3; i++) box(p.jaw, 0.03, 0.06, 0.03, (i - 1) * 0.06, 0.04, 0.15, 0xf4f0ff);
  for (const sx of [-1, 1]) { const a = pivot(b, sx * 0.2, 0, 0.2); box(a, 0.06, 0.06, 0.34, 0, 0, 0.16, 0x4a5a30); const saw = new THREE.Mesh(geom('CylinderGeometry', 0.11, 0.11, 0.03, 8), mat(0xc9d3e6, 0x304020)); saw.rotation.z = Math.PI / 2; saw.position.set(0, 0, 0.36); saw.castShadow = true; a.add(saw); p.saws.push(saw); p.arms.push(a); }
  for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, z = i < 2 ? 0.12 : -0.22; const l = pivot(b, sx * 0.18, -0.06, z); box(l, 0.06, 0.36, 0.06, sx * 0.07, -0.14, 0, 0x1a2414).rotation.z = sx * 0.5; l.userData.ph = i * 1.6; p.legs.push(l); }
  p.tail = pivot(b, 0, 0.02, -0.42); box(p.tail, 0.05, 0.05, 0.4, 0, 0, -0.2, 0x4a5a30); box(p.tail, 0.08, 0.08, 0.08, 0, 0, -0.42, 0xb0ff40, 0x608020).userData.noFlash = true;
  g.userData.parts = p; return g;
}
// Interferidor: a floating jamming station, a dish and three rings that spin, crackling purple.
function jammer() {
  const g = new THREE.Group(), b = pivot(g, 0, 1.6, 0), p = { b, legs: [], arms: [], rings: [] };
  shape(b, geom('IcosahedronGeometry', 1, 1), [0.42, 0.36, 0.42], 0, 0, 0, 0x3a2a5a, 0x1a0a30);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; box(b, 0.08, 0.08, 0.08, Math.cos(a) * 0.4, Math.sin(i * 1.9) * 0.15, Math.sin(a) * 0.4, 0xb07aff, 0x7a40ff).userData.noFlash = true; }
  box(b, 0.06, 0.5, 0.06, 0, 0.45, 0, 0x8796a8); p.orb = shape(b, OCTA, 0.14, 0, 0.75, 0, 0xe0c0ff, 0xb07aff); p.orb.userData.noFlash = true;
  const dish = new THREE.Mesh(geom('CylinderGeometry', 0.34, 0.08, 0.12, 10), mat(0x6d7d91)); dish.position.y = -0.4; dish.rotation.x = Math.PI; b.add(dish);
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(geom('TorusGeometry', 0.62 + i * 0.16, 0.025, 4, 28), mat(0xb07aff, 0x7a40ff)); r.rotation.x = Math.PI / 2 + i * 0.5; r.userData.noFlash = true; b.add(r); p.rings.push(r); }
  for (let i = 0; i < 4; i++) { const t = pivot(b, Math.cos(i * 1.57) * 0.25, -0.3, Math.sin(i * 1.57) * 0.25); box(t, 0.04, 0.5, 0.04, 0, -0.25, 0, 0x5a4a7a); t.userData.ph = i; p.legs.push(t); }
  g.userData.parts = p; return g;
}
// El Peregrino (the solo boss): a hunched giant in a hood, a cloak of hanging crystal shards, a golden heart that beats in its
// chest, a staff with a crystal lantern and a halo behind its head. It walks to the reactor and nothing else matters to it.
function pilgrim() {
  const g = beast({ w: 0.78, h: 0.95, d: 0.55, y: 1.2, color: 0x5a3f78, dark: 0x2e2142, glow: 0xffc860, legs: 2, spikes: 5, eyes: 1, arms: 2 });
  const p = g.userData.parts, b = p.b, HOOD = 0x3c2a52, GOLD = 0xd8a640;
  b.rotation.x = 0.2; // hunched
  box(p.head, 0.6, 0.16, 0.56, 0, 0.34, 0.06, HOOD); box(p.head, 0.66, 0.1, 0.12, 0, 0.3, 0.33, HOOD);
  for (const sx of [-1, 1]) box(p.head, 0.08, 0.46, 0.56, sx * 0.32, 0.12, 0.06, HOOD);
  box(b, 0.92, 0.9, 0.08, 0, 0.05, -0.32, HOOD); // the cloak's back
  // Gold trim on the hood and down the back, so it reads from the camera above.
  box(p.head, 0.64, 0.05, 0.6, 0, 0.43, 0.06, GOLD, 0x6a4a10); box(p.head, 0.05, 0.05, 0.6, 0, 0.47, 0.06, 0xffe6a0, 0xffc860).userData.noFlash = true;
  for (const sx of [-1, 1]) box(b, 0.06, 0.06, 0.62, sx * 0.4, 0.5, -0.02, GOLD, 0x6a4a10);
  for (let i = 0; i < 3; i++) shape(b, OCTA, [0.09, 0.09, 0.09], 0, 0.52, -0.25 + i * 0.2, 0xffe6a0, 0xffc860).userData.noFlash = true;
  p.heart = shape(b, ICO, 0.16, 0, 0.08, 0.31, 0xfff0c0, 0xffc860); p.heart.userData.noFlash = true; p.heart.userData.s0 = 0.16;
  p.heartRing = new THREE.Mesh(geom('TorusGeometry', 0.24, 0.02, 6, 24), mat(0xffc860, 0xffc860)); p.heartRing.position.set(0, 0.08, 0.31); p.heartRing.userData.noFlash = true; b.add(p.heartRing);
  p.cloak = [];
  for (let i = 0; i < 9; i++) { const c = pivot(b, -0.42 + i * 0.105, 0.42, -0.36); const m = shape(c, OCTA, [0.05, 0.42 + (i % 3) * 0.12, 0.05], 0, -0.4 - (i % 3) * 0.06, 0, 0x7a5a2a, 0xb08030); m.userData.noFlash = true; c.userData.ph = i * 0.7; p.cloak.push(c); }
  const hand = pivot(p.arms[1], 0, -0.05, 0.62); p.staff = hand;
  box(hand, 0.07, 2.3, 0.07, 0, 0.45, 0, 0x3a2a1a); box(hand, 0.14, 0.08, 0.14, 0, 1.55, 0, 0xc9a050);
  p.lantern = shape(hand, OCTA, [0.2, 0.34, 0.2], 0, 1.85, 0, 0xfff4d0, 0xffd27a); p.lantern.userData.noFlash = true;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(hand, 0.03, 0.5, 0.03, Math.cos(a) * 0.2, 1.85, Math.sin(a) * 0.2, 0xc9a050); }
  // The halo floats flat above its head (seen from above it is a ring of light), with shards round it.
  p.halo = new THREE.Mesh(geom('TorusGeometry', 0.55, 0.045, 6, 36), mat(0xffe6a0, 0xffc860)); p.halo.position.set(0, 0.85, -0.05); p.halo.rotation.x = Math.PI / 2; p.halo.userData.noFlash = true; p.head.add(p.halo);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, sp = shape(p.halo, OCTA, [0.04, 0.12, 0.04], Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0xffe6a0, 0xffc860); sp.rotation.z = a - Math.PI / 2; sp.userData.noFlash = true; }
  g.userData.crystals = true; return g;
}
// Every boss carries a slow crown of crystal shards orbiting round it.
export function bossCrown(g, color = 0xffffff, radius = 1.4) {
  const crown = new THREE.Group(); crown.position.y = 1.6;
  if (g.userData.parts?.worm || g.userData.parts?.grand) { g.userData.crown = crown; return crown; } // it already wears horns
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, m = shape(crown, OCTA, [0.1, 0.32, 0.1], Math.cos(a) * radius, Math.sin(i * 2.3) * 0.25, Math.sin(a) * radius, color, color); m.userData.noFlash = true; }
  g.add(crown); g.userData.crown = crown; return crown;
}
function webber() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.4, 0), p = { b, legs: [] };
  shape(b, geom('IcosahedronGeometry', 1, 0), [0.34, 0.28, 0.42], 0, 0.06, -0.2, 0x3a3348);
  p.spinner = box(b, 0.18, 0.18, 0.18, 0, 0.08, -0.55, 0xf0eaff, 0xb0a0ff); p.spinner.userData.noFlash = true;
  box(b, 0.26, 0.18, 0.24, 0, 0, 0.16, 0x2a2438);
  for (let i = 0; i < 4; i++) box(b, 0.05, 0.05, 0.03, -0.075 + i * 0.05, 0.05, 0.29, 0xb0ff6a, 0x60d020);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const hip = pivot(b, sx * 0.14, 0.02, 0.2 - i * 0.14), up = pivot(hip, 0, 0, 0);
    box(up, 0.42, 0.04, 0.04, sx * 0.2, 0.12, 0, 0x2a2438).rotation.z = sx * 0.6;
    box(up, 0.04, 0.46, 0.04, sx * 0.4, -0.08, 0, 0x2a2438).rotation.z = sx * -0.2;
    up.userData.ph = i * 1.4 + (sx > 0 ? Math.PI : 0); p.legs.push(up);
  }
  g.userData.parts = p; return g;
}
function colossus() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.9, 0), p = { b, legs: [] };
  box(b, 1.8, 0.7, 1.5, 0, 0, 0, 0x3a2f4a); box(b, 1.6, 0.25, 1.3, 0, 0.45, 0, 0x55406e); box(b, 1.2, 0.2, 1.0, 0, 0.65, 0, 0x6a4f86);
  for (let i = 0; i < 7; i++) shape(b, OCTA, [0.16, 0.45 + (i % 3) * 0.2, 0.16], -0.7 + i * 0.23, 0.95 + (i % 2) * 0.1, -0.3 + (i % 3) * 0.25, 0x9ff6ff, 0x2a9fc0);
  for (const sx of [-0.3, 0.3]) { box(b, 0.08, 0.4, 0.08, sx, 0.5, 0.75, 0x3a2f4a); box(b, 0.16, 0.16, 0.16, sx, 0.75, 0.78, 0xffe27a, 0xffb020); }
  for (const sx of [-1, 1]) {
    const claw = pivot(b, sx * 0.95, -0.1, 0.8); box(claw, 0.4, 0.4, 0.7, 0, 0, 0.2, 0x4a3a5e);
    const pin = pivot(claw, 0, 0.1, 0.55); box(pin, 0.5, 0.18, 0.6, 0, 0, 0.2, 0x6a4f86); box(pin, 0.08, 0.1, 0.4, sx * 0.18, -0.12, 0.25, 0xe8e0ff);
    p[sx < 0 ? 'clawL' : 'clawR'] = pin; p[sx < 0 ? 'armL' : 'armR'] = claw;
    for (let i = 0; i < 3; i++) { const l = pivot(b, sx * 0.85, -0.2, 0.3 - i * 0.45); box(l, 0.9, 0.16, 0.16, sx * 0.4, 0.05, 0, 0x3a2f4a).rotation.z = sx * 0.4; box(l, 0.14, 0.9, 0.14, sx * 0.85, -0.4, 0, 0x2a2238); l.userData.ph = i * 2.1 + (sx > 0 ? Math.PI : 0); p.legs.push(l); }
  }
  g.scale.setScalar(1.3); g.userData.parts = p; return g;
}
function wasp() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.9, 0), p = { b, wings: [] };
  box(b, 0.14, 0.14, 0.3, 0, 0, 0.05, 0x2a1e10); box(b, 0.16, 0.16, 0.26, 0, -0.02, -0.2, 0xf2a020, 0x6a3a00);
  for (let i = 0; i < 3; i++) box(b, 0.17, 0.04, 0.05, 0, -0.02, -0.12 - i * 0.08, 0x1a1208);
  box(b, 0.04, 0.04, 0.22, 0, -0.04, -0.44, 0xfff0c0, 0x8a6a20);
  box(b, 0.05, 0.05, 0.03, -0.05, 0.03, 0.21, 0xff3a3a, 0xff1010); box(b, 0.05, 0.05, 0.03, 0.05, 0.03, 0.21, 0xff3a3a, 0xff1010);
  for (const side of [-1, 1]) { const w = pivot(b, side * 0.07, 0.08, 0); box(w, 0.36, 0.015, 0.14, side * 0.18, 0, 0, 0xfff0d0, 0x403020); w.userData.side = side; p.wings.push(w); }
  g.userData.parts = p; return g;
}
function wraith() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.9, 0), p = { b, cloth: [] };
  shape(b, OCTA, [0.3, 0.5, 0.3], 0, 0.2, 0, 0x2a2440); box(b, 0.24, 0.24, 0.24, 0, 0.55, 0.02, 0x1a1428);
  box(b, 0.05, 0.03, 0.03, -0.06, 0.57, 0.14, 0x9ff6ff, 0x55c8ff); box(b, 0.05, 0.03, 0.03, 0.06, 0.57, 0.14, 0x9ff6ff, 0x55c8ff);
  for (let i = 0; i < 5; i++) { const c = pivot(b, Math.cos(i * 1.26) * 0.22, -0.05, Math.sin(i * 1.26) * 0.22); box(c, 0.1, 0.45, 0.04, 0, -0.22, 0, 0x3a2f5a, 0x100828); p.cloth.push(c); }
  for (let i = 0; i < 3; i++) shape(b, OCTA, [0.06, 0.16, 0.06], Math.cos(i * 2.1) * 0.4, 0.4, Math.sin(i * 2.1) * 0.4, 0x9ff6ff, 0x55c8ff);
  g.userData.parts = p; return g;
}
function juggernaut() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.55, 0), p = { b, legs: [] };
  box(b, 1.0, 0.6, 1.3, 0, 0.1, -0.1, 0x2a3340); box(b, 1.1, 0.18, 1.2, 0, 0.45, -0.1, 0x4a5a70); box(b, 0.9, 0.14, 1.0, 0, 0.6, -0.1, 0x6a7a90);
  for (let i = 0; i < 4; i++) box(b, 1.12, 0.06, 0.1, 0, 0.42, -0.6 + i * 0.3, 0x1a2028);
  p.horn = pivot(b, 0, 0.15, 0.55); box(p.horn, 0.5, 0.3, 0.3, 0, 0, 0.1, 0x3a4458); box(p.horn, 0.12, 0.12, 0.5, 0, 0.1, 0.4, 0xc9d3e6);
  box(p.horn, 0.08, 0.08, 0.04, -0.15, 0.06, 0.26, 0xff6a2a, 0xff3a00); box(p.horn, 0.08, 0.08, 0.04, 0.15, 0.06, 0.26, 0xff6a2a, 0xff3a00);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const l = pivot(b, sx * 0.5, -0.1, 0.35 - i * 0.45); box(l, 0.4, 0.14, 0.14, sx * 0.2, 0, 0, 0x2a3340).rotation.z = sx * -0.6; box(l, 0.12, 0.4, 0.12, sx * 0.38, -0.25, 0, 0x1a2028); l.userData.ph = i * 2 + (sx > 0 ? 1 : 0); p.legs.push(l); }
  g.userData.parts = p; return g;
}
function nest() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.5, 0), p = { b, pods: [] };
  shape(b, geom('IcosahedronGeometry', 1, 1), [0.8, 0.6, 0.8], 0, 0, 0, 0x4a2858);
  for (let i = 0; i < 8; i++) shape(b, OCTA, [0.12, 0.4 + (i % 3) * 0.15, 0.12], Math.cos(i * 0.8) * 0.6, 0.3, Math.sin(i * 0.8) * 0.6, 0xff6fd8, 0xb0108c).rotation.z = Math.cos(i * 0.8) * 0.4;
  for (let i = 0; i < 6; i++) { const q = pivot(b, Math.cos(i * 1.05) * 0.45, 0.45, Math.sin(i * 1.05) * 0.45); shape(q, ICO, 0.13, 0, 0, 0, 0xffd0f0, 0xff60c0); p.pods.push(q); }
  box(g, 1.8, 0.04, 1.8, 0, 0.02, 0, 0x2a1030);
  g.userData.parts = p; return g;
}
function crystallizer() {
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, arms: [] };
  box(b, 0.7, 0.8, 0.5, 0, 0.75, 0, 0x5a7a9a); box(b, 0.5, 0.4, 0.4, 0, 1.3, 0.05, 0x7a9aba);
  box(b, 0.2, 0.08, 0.03, 0, 1.33, 0.26, 0x9ff6ff, 0x55c8ff);
  for (const sx of [-0.18, 0.18]) box(b, 0.22, 0.4, 0.26, sx, 0.2, 0, 0x4a6a8a);
  p.crown = pivot(b, 0, 1.55, 0);
  for (let i = 0; i < 5; i++) shape(p.crown, OCTA, [0.08, 0.28, 0.08], Math.cos(i * 1.26) * 0.18, 0.1, Math.sin(i * 1.26) * 0.18, 0xd0faff, 0x6ad0ff);
  for (const sx of [-1, 1]) { const a = pivot(b, sx * 0.45, 1.05, 0); box(a, 0.18, 0.55, 0.18, 0, -0.25, 0.05, 0x7a9aba); shape(a, OCTA, [0.14, 0.3, 0.14], 0, -0.6, 0.1, 0xd0faff, 0x6ad0ff); p.arms.push(a); }
  g.userData.parts = p; return g;
}
function eclipseEater() {
  const g = new THREE.Group(), b = pivot(g, 0, 1, 0), p = { b, mats: [] };
  const m = (color, em) => { const mm = new THREE.MeshLambertMaterial({ color, emissive: em || 0, flatShading: true, transparent: true, opacity: 1 }); p.mats.push(mm); return mm; };
  p.core = new THREE.Mesh(geom('IcosahedronGeometry', 0.32, 0), m(0x050008)); b.add(p.core);
  p.ring = new THREE.Mesh(geom('TorusGeometry', 0.5, 0.05, 4, 16), m(0xffb060, 0xff7a20)); p.ring.rotation.x = Math.PI / 2; b.add(p.ring);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(BOX, m(0x1a1020)); t.scale.set(0.05, 0.6, 0.05); t.position.set(Math.cos(i) * 0.25, -0.45, Math.sin(i) * 0.25); t.rotation.z = Math.cos(i) * 0.3; b.add(t); }
  g.userData.parts = p; return g;
}
function chorister() {
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, rings: [] };
  shape(b, OCTA, [0.3, 0.9, 0.3], 0, 0.9, 0, 0xc9a0ff, 0x6a3ab0); box(b, 0.5, 0.15, 0.5, 0, 0.08, 0, 0x3a2a50);
  p.mouth = box(b, 0.18, 0.12, 0.05, 0, 1.35, 0.17, 0xfff0ff, 0xff9aff); p.mouth.userData.noFlash = true;
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(geom('TorusGeometry', 0.35 + i * 0.12, 0.03, 4, 18), mat(0xffd0ff, 0xd070ff)); r.rotation.x = Math.PI / 2; r.position.y = 1.2 + i * 0.35; r.userData.noFlash = true; b.add(r); p.rings.push(r); }
  g.userData.parts = p; return g;
}
function mother() {
  const g = new THREE.Group(), b = pivot(g, 0, 2.6, 0), p = { b, wings: [], cells: [] };
  shape(b, geom('IcosahedronGeometry', 1, 1), [1.4, 1.1, 1.4], 0, 0, 0, 0x5a3a20);
  for (let i = 0; i < 12; i++) { const a = i * 0.52, y = (i % 3 - 1) * 0.45; const c = pivot(b, Math.cos(a) * 1.25, y, Math.sin(a) * 1.25); box(c, 0.28, 0.28, 0.1, 0, 0, 0, 0xf2a020, 0xb06000); c.lookAt(0, y, 0); p.cells.push(c); }
  for (const side of [-1, 1]) for (let i = 0; i < 2; i++) { const w = pivot(b, side * 1.1, 0.6, -0.4 + i * 0.8); box(w, 2.2, 0.04, 0.8, side * 1.1, 0, 0, 0xfff0d0, 0x403020); w.userData.side = side; p.wings.push(w); }
  for (let i = 0; i < 5; i++) shape(b, OCTA, [0.15, 0.7, 0.15], (i - 2) * 0.4, -1.4, 0, 0xf2a020, 0x6a3a00);
  g.userData.parts = p; return g;
}
// ---------- El Leviatán: a sea dragon of wet black scale and living light ----------
// A head and LEV_N rings that follow, in the world, the exact path the head took (animateLeviathan): it crawls through the station,
// and what has not come out of the crater yet is still under the floor. `parts.worm` tells the engine not to squash or lean it.
const LEV_N = 20, LEV_L = 0.6;
const SHELL = new THREE.CylinderGeometry(0.84, 1.1, 1, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2); // half a ring of armour, wider behind
const BARREL = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2), SPIKE = new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0), CONE6 = new THREE.ConeGeometry(1, 1, 6).rotateX(Math.PI / 2);
const FIN = (() => { const g = new THREE.BufferGeometry(); // a swept fin with three ribs, flat, pointing to +x
  const P = [[0, 0.5], [0.55, 0.35], [1, -0.35], [0.72, -0.4], [0.62, -0.8], [0.42, -0.6], [0.22, -0.95], [0, -0.5]], v = []; for (let i = 1; i < P.length - 1; i++) for (const tri of [[0, i, i + 1], [0, i + 1, i]]) for (const k of tri) v.push(P[k][0], Math.sin(P[k][0] * 3) * 0.08, P[k][1]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
const WET = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, specular: 0x6f9be8, shininess: 42 });
const LEV_HUES = [0x36b4ff, 0x9a5cff, 0xff2f3f]; // its light by phase: deep blue, violet, blood
const levR = i => { const k = i / (LEV_N - 1); return (k < 0.28 ? 0.5 + 0.24 * Math.sin((k / 0.28) * Math.PI / 2) : 0.74 * Math.pow(1 - (k - 0.28) / 0.72, 0.8) + 0.06); };
function leviathan() {
  const g = new THREE.Group(), p = { segs: [], fins: [], whisk: [], horns: [], worm: true };
  const NAVY = 0x101f42, PLATE = 0x28508c, EDGE = 0x5086d0, PALE = 0x8fb4d8, GOLD = 0xc9a256, G1 = 0xffffff, G2 = 0xb8b8b8, G3 = 0x707070, E = 0x010101;
  const glow = m => { m.userData.noFlash = true; return m; };
  for (let i = 1; i < LEV_N; i++) {
    const r = levR(i), s = pivot(g, 0, 0.6, -i * LEV_L), k = i / (LEV_N - 1);
    shape(s, BARREL, [r * 0.9, r * 0.74, LEV_L * 1.15], 0, 0, 0, NAVY); shape(s, BARREL, [r * 0.72, r * 0.4, LEV_L * 1.2], 0, -r * 0.42, 0, PALE);
    // Armour that overlaps like a lobster's tail, with light leaking under the edge of every plate.
    glow(shape(s, SHELL, [r * 0.96, r * 0.8, LEV_L * 1.06], 0, 0.01, -0.06, G2, E));
    shape(s, SHELL, [r * 1.02, r * 0.86, LEV_L * 0.94], 0, 0.02, 0.03, i % 2 ? PLATE : 0x1f3f74); shape(s, SHELL, [r * 0.6, r * 0.98, LEV_L * 0.8], 0, 0.02, 0.05, i % 2 ? EDGE : 0x3c6bb0);
    // Lights along the flanks, and the crest: crystal blades with a bright core, tallest over the shoulders.
    for (const sx of [-1, 1]) { glow(shape(s, OCTA, [r * 0.09, r * 0.09, r * 0.2], sx * r * 0.93, r * 0.16, 0.02, G1, E)); if (i % 3) { const sp = shape(s, SPIKE, [r * 0.1, r * 0.55, r * 0.16], sx * r * 0.9, -r * 0.05, 0, EDGE); sp.rotation.set(-0.5, 0, -sx * 1.75); } }
    const h = r * (0.55 + 0.75 * Math.sin(Math.min(1, k * 1.25) * Math.PI)) * (i % 2 ? 1 : 0.68), blade = shape(s, SPIKE, [r * 0.11, h * 1.15, r * 0.36], 0, r * 0.72, 0.04, 0x24508f); blade.rotation.x = -0.62;
    const core = glow(shape(s, SPIKE, [r * 0.07, h * 1.32, r * 0.2], 0, r * 0.74, -0.02, G1, E)); core.rotation.x = -0.62;
    // Great swept fins every third ring.
    if (i % 3 === 0 && i < LEV_N - 2) for (const sx of [-1, 1]) {
      const f = pivot(s, sx * r * 0.8, 0.02, 0), w = r * (i === 3 ? 2.3 : 1.75); f.userData.side = sx; f.userData.ph = i * 0.6;
      const m = shape(f, FIN, [sx * w, 1, w], 0, 0, 0, 0x3350b0); m.material = sx > 0 ? mat(0x3350b0) : mat(0x3350b0);
      for (const [rx, rz, l] of [[0.5, 0.05, 1.12], [0.36, -0.28, 0.86], [0.18, -0.42, 0.62]]) { const rib = glow(box(f, w * l, 0.035, 0.05, sx * w * rx, 0.07, w * rz * 0.9, G2, E)); rib.rotation.y = sx * (0.42 + (1 - l)); }
      p.fins.push(f);
    }
    if (i === LEV_N - 1) for (let q = -2; q <= 2; q++) { const c = shape(s, SPIKE, [0.09, 0.95 - Math.abs(q) * 0.16, 0.16], 0, 0, -0.1, 0x24508f); c.rotation.set(-Math.PI / 2, 0, q * 0.42); const c2 = glow(shape(s, SPIKE, [0.05, 1.1 - Math.abs(q) * 0.16, 0.1], 0, 0.03, -0.1, G1, E)); c2.rotation.copy(c.rotation); }
    p.segs.push(s);
  }
  // ---- The head ----
  const H = p.skull = pivot(g, 0, 2, 0);
  shape(H, ICO, [0.62, 0.46, 0.66], 0, 0.02, -0.05, NAVY); shape(H, CONE6, [0.5, 0.3, 1.15], 0, 0.04, 0.62, PLATE); // skull and long snout
  box(H, 0.5, 0.16, 0.8, 0, 0.2, 0.42, EDGE).rotation.x = 0.16; box(H, 0.3, 0.12, 0.62, 0, 0.27, 0.62, PLATE).rotation.x = 0.2;
  for (const sx of [-1, 1]) {
    const brow = shape(H, SPIKE, [0.24, 1.05, 0.13], sx * 0.4, 0.33, -0.28, PLATE); brow.rotation.set(Math.PI / 2 + 0.08, 0, sx * 0.22); const bl = shape(H, SPIKE, [0.1, 1.0, 0.07], sx * 0.43, 0.43, -0.26, GOLD); bl.rotation.set(Math.PI / 2 + 0.1, 0, sx * 0.24);
    const cheek = shape(H, SPIKE, [0.2, 0.85, 0.3], sx * 0.5, -0.05, -0.05, 0x172e58); cheek.rotation.set(-1.35, 0, -sx * 0.5);
    // Four eyes: two big slits under the brow and two small ones behind.
    const eye = glow(shape(H, OCTA, [0.13, 0.12, 0.25], sx * 0.47, 0.22, 0.32, G1, E)); eye.rotation.set(0.25, -sx * 0.35, 0); (p.eyes ||= []).push(eye); glow(shape(H, OCTA, [0.06, 0.055, 0.11], sx * 0.5, 0.18, 0.04, G1, E)); glow(box(H, 0.05, 0.04, 0.1, sx * 0.13, 0.22, 1.02, G2, E));
    for (let i = 0; i < 6; i++) { const tt = shape(H, SPIKE, [0.045, i === 1 ? 0.42 : 0.2 + 0.03 * (i % 2), 0.045], sx * (0.14 + i * 0.055), -0.06, 1.0 - i * 0.16, 0xf2ecd8); tt.rotation.x = Math.PI; }
    // Horns: long, curved back in five pieces, gold rings and burning tips; and a shorter pair under them.
    let hp = pivot(H, sx * 0.34, 0.36, -0.2); hp.rotation.set(-1.0, 0, -sx * 0.5); p.horns.push(hp);
    for (let q = 0; q < 5; q++) { const w = 0.15 - q * 0.025, last = q === 4; const c = shape(hp, SPIKE, [w, last ? 0.5 : 0.46, w], 0, 0, 0, 0x2a2f45); if (last) { c.material = mat(G1, E); glow(c); } else { shape(hp, BARREL, [w * 0.92, w * 0.92, 0.4], 0, 0.17, 0, q % 2 ? 0x3a4160 : 0x2a2f45).rotation.x = Math.PI / 2; if (q % 2 === 0) box(hp, w * 2.1, 0.06, w * 2.1, 0, 0.02, 0, GOLD); } const nx = pivot(hp, 0, 0.34, 0); nx.rotation.set(-0.2, 0, sx * 0.14); hp = nx; }
    const h2 = shape(H, SPIKE, [0.1, 0.9, 0.1], sx * 0.52, 0.12, -0.28, 0x3a4160); h2.rotation.set(-1.45, 0, -sx * 0.75);
    // The hood: three fins a side that open like a cobra's when it strikes.
    for (let q = 0; q < 3; q++) { const f = pivot(H, sx * 0.42, 0.1 - q * 0.12, -0.35 - q * 0.08); f.userData.side = sx; f.userData.q = q; const w = 1.25 - q * 0.2; shape(f, FIN, [sx * w, 1, w * 0.9], 0, 0, 0, q % 2 ? 0x3a2f9a : 0x3350b0); const rib = glow(box(f, w * 1.1, 0.04, 0.05, sx * w * 0.5, 0.07, 0.02, G1, E)); rib.rotation.y = sx * 0.45; (p.hood ||= []).push(f); }
    // Whiskers that trail in the air.
    let wp = pivot(H, sx * 0.26, 0.06, 1.0); wp.rotation.y = sx * 1.1; for (let q = 0; q < 6; q++) { glow(box(wp, 0.035, 0.035, 0.34, 0, 0, 0.17, q > 3 ? G1 : G3, E)); wp.userData.ph = q; wp.userData.side = sx; p.whisk.push(wp); wp = pivot(wp, 0, 0, 0.33); }
  }
  for (let q = 0; q < 4; q++) { const c = shape(H, SPIKE, [0.07, 0.62 - q * 0.09, 0.2], 0, 0.3, 0.2 - q * 0.22, 0x24508f); c.rotation.x = -0.8; const c2 = glow(shape(H, SPIKE, [0.04, 0.74 - q * 0.09, 0.12], 0, 0.31, 0.17 - q * 0.22, G1, E)); c2.rotation.x = -0.8; }
  p.maw = glow(shape(H, ICO, [0.2, 0.12, 0.34], 0, -0.14, 0.2, G1, E)); // the light in its throat
  p.jaw = pivot(H, 0, -0.14, 0.02); shape(p.jaw, CONE6, [0.42, 0.16, 1.1], 0, -0.1, 0.5, 0x172e58); box(p.jaw, 0.46, 0.12, 0.5, 0, -0.12, 0.16, NAVY);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) shape(p.jaw, SPIKE, [0.04, i === 0 ? 0.36 : 0.18, 0.04], sx * (0.1 + i * 0.06), -0.06, 0.92 - i * 0.17, 0xf2ecd8);
  for (let i = 0; i < 3; i++) shape(p.jaw, SPIKE, [0.06, 0.4 - i * 0.08, 0.06], 0, -0.2, 0.5 - i * 0.2, EDGE).rotation.x = Math.PI + 0.7;
  g.userData.parts = p; levPose(p, levRest(0), 0.3, 0); return g;
}
// At rest (portraits): a loose S with the head up.
const levRest = t => Array.from({ length: LEV_N }, (_, i) => { const a = i * 0.42, k = Math.min(1, i / 5); return { x: Math.sin(a + t * 0.8) * (0.25 + i * 0.1) * k, y: 0.6 + 1.5 * Math.pow(1 - k, 1.6), z: -i * LEV_L * 0.55 + Math.cos(a) * 0.5 * k }; });
// Rings look at the one in front; the skull looks where the creature does.
function levPose(p, P, headPitch, headYaw) {
  p.skull.position.set(P[0].x, P[0].y + 0.15, P[0].z + 0.25); p.skull.rotation.set(headPitch, headYaw, 0);
  for (let i = 1; i < LEV_N; i++) { const s = p.segs[i - 1], a = P[i], b = P[i - 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, h = Math.hypot(dx, dz); s.position.set(a.x, a.y, a.z); s.rotation.order = 'YXZ'; s.rotation.set(-Math.atan2(dy, h), h > 0.06 ? Math.atan2(dx, dz) : 0, 0); }
}
function animateLeviathan(g, t, e) {
  const p = g.userData.parts, live = e.mesh === g, S = g.scale.x || 1;
  if (!g.userData.lights) { // its own light on every ring (a pulse runs along the body) and a wet shine
    g.userData.lights = []; g.updateMatrixWorld(true);
    const order = new Map([[p.skull, 0], ...p.segs.map((s, i) => [s, i + 1])]), own = new Map();
    g.traverse(o => { if (!o.isMesh || o.material.transparent) return; let n = o, i = 0; while (n && n !== g) { if (order.has(n)) { i = order.get(n); break; } n = n.parent; }
      if (o.material === VC_LIT) o.material = WET; else if (o.material === VC_GLOW || o === p.maw || p.eyes.includes(o)) { if (!own.has(i)) { own.set(i, new THREE.MeshBasicMaterial({ vertexColors: true })); g.userData.lights[i] = own.get(i); } if (p.eyes.includes(o)) o.material = g.userData.eyeMat ||= new THREE.MeshBasicMaterial({ color: 0xffffff }); else if (o === p.maw) { o.material = g.userData.mawMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); } else o.material = own.get(i); } });
  }
  const phase = e.sp?.fury ? 2 : e.sp?.phase || 0, cast = e.castT > 0 ? 1 - e.castT / 1.6 : -1, intro = live && e.intro > 0 && e.spBoss ? 1 - e.intro / 3.2 : -1;
  const strike = e.attacking || e.charging || cast >= 0, open = g.userData.open = (g.userData.open || 0) + ((strike || (intro > 0.25 && intro < 0.8) ? 1 : 0) - (g.userData.open || 0)) * 0.12;
  let P;
  if (live) {
    // The path of the head, newest first. A jump (burrowing) starts a new one: it comes up out of the floor there.
    const tr = e.trail ||= [{ x: e.pos.x, z: e.pos.z }], d0 = Math.hypot(e.pos.x - tr[0].x, e.pos.z - tr[0].z);
    if (d0 > 4) { tr.length = 0; tr.push({ x: e.pos.x, z: e.pos.z }); } else if (d0 > 0.15) { tr.unshift({ x: e.pos.x, z: e.pos.z }); if (tr.length > 420) tr.pop(); }
    const c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y); P = []; let j = -1, ax = e.pos.x, az = e.pos.z, acc = 0, len = Math.hypot(tr[0].x - ax, tr[0].z - az);
    for (let i = 0; i < LEV_N; i++) {
      const want = i * LEV_L * S; while (want > acc + len && j < tr.length - 2) { acc += len; j++; ax = tr[j].x; az = tr[j].z; len = Math.hypot(tr[j + 1].x - ax, tr[j + 1].z - az); }
      const q = tr[Math.min(tr.length - 1, j + 1)], f = len > 0 ? Math.min(1, (want - acc) / len) : 1, left = Math.max(0, want - acc - len) / S, ux = len > 0 ? (q.x - ax) / len : 0, uz = len > 0 ? (q.z - az) / len : 0;
      const wob = Math.sin(t * 2.6 - i * 0.6) * Math.min(1, i / 5) * 0.26 * (e.charging ? 0.25 : 1) * (left > 0 ? 0 : 1), wx = ax + (q.x - ax) * f - uz * wob * S - e.pos.x, wz = az + (q.z - az) * f + ux * wob * S - e.pos.z;
      const k = Math.max(0, 1 - i / 5.5), up = (e.charging ? 0.35 : 1.75 + (cast >= 0 ? Math.sin(cast * Math.PI) * 0.7 : 0)) * k * k * (3 - 2 * k);
      P.push({ x: (wx * c - wz * sn) / S, y: left > 0.02 ? Math.min(0.55, 0.45 + up - left) : 0.5 + up + Math.sin(t * 1.7 - i * 0.5) * 0.06, z: (wx * sn + wz * c) / S });
    }
    if (intro >= 0) { // it shoots up out of the crater, towers over the station, roars and comes down
      const rise = Math.min(1, intro / 0.32), H = -1 + 6.4 * (1 - Math.pow(1 - rise, 3)), down = Math.max(0, (intro - 0.74) / 0.26), m = down * down * (3 - 2 * down);
      for (let i = 0; i < LEV_N; i++) { const q = P[i], bend = Math.max(0, 1 - i / 4), cx = Math.sin(t * 2.2 - i * 0.45) * 0.3 * Math.min(1, i / 3), cy = H - i * LEV_L + (i < 3 ? -0.25 * (3 - i) * 0.4 : 0), cz = bend * bend * 0.9; P[i] = { x: cx + (q.x - cx) * m, y: cy + (q.y - cy) * m, z: cz + (q.z - cz) * m }; }
    }
  } else P = levRest(t);
  const shake = intro > 0.3 && intro < 0.75 ? Math.sin(t * 38) * 0.07 : 0;
  levPose(p, P, (intro >= 0 && intro < 0.8 ? -0.15 : 0.3) - open * 0.28 + Math.sin(t * 1.4) * 0.05, Math.sin(t * 1.1 + (e.seed || 0) * 3) * 0.2 * (1 - open) + shake);
  p.skull.rotation.z = Math.sin(t * 0.9) * 0.06 + shake;
  p.jaw.rotation.x = 0.1 + open * (0.62 + Math.sin(t * 16) * 0.08) + Math.max(0, Math.sin(t * 1.8)) * 0.07;
  p.hood.forEach(f => { const s = f.userData.side, q = f.userData.q; f.rotation.set(0, s * (0.95 - open * 0.75 + q * 0.12), s * (0.25 + open * (0.55 - q * 0.35) + Math.sin(t * 3 + q) * 0.07)); });
  p.fins.forEach(f => { const s = f.userData.side; f.rotation.set(0, s * 0.15, s * (0.12 + Math.sin(t * 2.6 - f.userData.ph) * 0.3)); });
  p.whisk.forEach(w => { const q = w.userData.ph, s = w.userData.side; w.rotation.y = q ? s * (0.14 + Math.sin(t * 2.4 - q * 0.7) * 0.2) : s * (1.25 + Math.sin(t * 1.3) * 0.15); w.rotation.x = q ? Math.sin(t * 1.9 - q * 0.8 + s) * 0.16 : -0.15; });
  const hue = (g.userData.hue ||= new THREE.Color(LEV_HUES[0])), to = (g.userData.hueTo ||= new THREE.Color()).setHex(LEV_HUES[phase]); hue.lerp(to, 0.04);
  g.userData.lights.forEach((m, i) => { const run = cast >= 0 ? Math.exp(-Math.pow((i / LEV_N - (1 - cast * 1.25)) * 5, 2)) * 1.5 : 0, k = 1.05 + 0.35 * Math.sin(t * 3 + i * 0.55) + run + (g.userData.hit ? 0.3 : 0) + (phase === 2 ? 0.2 * Math.sin(t * 11) : 0); m.color.copy(hue).multiplyScalar(Math.max(0.3, k)); if (run > 0.4) m.color.lerp(WHITE.color, Math.min(0.7, run * 0.45)); });
  if (g.userData.mawMat) g.userData.mawMat.color.copy(hue).multiplyScalar(0.5 + open * 1.1).lerp(WHITE.color, open * 0.45); p.maw.scale.set(0.2 * (0.7 + open * 0.7), 0.12 * (0.6 + open * 1.3), 0.34);
  if (g.userData.eyeMat) g.userData.eyeMat.color.copy(hue).multiplyScalar(1.2).lerp(WHITE.color, 0.5 + 0.25 * Math.sin(t * 5) * open);
}
function choir() {
  const g = new THREE.Group(), p = { voices: [] };
  p.core = pivot(g, 0, 2.4, 0); shape(p.core, OCTA, [0.9, 1.4, 0.9], 0, 0, 0, 0xc9a0ff, 0x4a2a80);
  for (let i = 0; i < 6; i++) shape(p.core, OCTA, [0.12, 0.5, 0.12], Math.cos(i) * 0.9, Math.sin(i * 2) * 0.4, Math.sin(i) * 0.9, 0xffd0ff, 0xd070ff);
  for (let i = 0; i < 3; i++) { const v = pivot(g, 0, 2.4, 0); const m2 = box(v, 0.35, 0.8, 0.35, 0, 0, 0, 0xe0c0ff, 0x8a50d0); m2.userData.noFlash = true; box(v, 0.2, 0.1, 0.05, 0, 0.25, 0.19, 0xffffff, 0xffc0ff); p.voices.push(v); }
  g.userData.parts = p; return g;
}
function echo() {
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, parts: [] };
  for (let i = 0; i < 4; i++) { const q = pivot(b, 0, 2.2, 0); p.parts.push(q); }
  shape(p.parts[0], OCTA, [1.0, 1.3, 1.0], 0, 0, 0, 0x2a1a3a, 0x3a1a5a);
  for (let i = 0; i < 8; i++) shape(p.parts[1], OCTA, [0.22, 0.5, 0.22], Math.cos(i * 0.785) * 1.9, 0, Math.sin(i * 0.785) * 1.9, 0x9ff6ff, 0x2a9fc0);
  for (let i = 0; i < 6; i++) box(p.parts[2], 0.3, 0.3, 0.3, Math.cos(i * 1.05) * 1.3, 0.6, Math.sin(i * 1.05) * 1.3, 0xf2a020, 0xb06000);
  for (let i = 0; i < 4; i++) box(p.parts[3], 0.9, 0.1, 0.1, Math.cos(i * 1.57) * 0.9, -0.8, Math.sin(i * 1.57) * 0.9, 0xff4fd8, 0xb0108c).rotation.y = i * 1.57;
  box(p.parts[0], 0.5, 0.35, 0.12, 0, 0.1, 0.85, 0xffffff, 0xff80ff);
  g.userData.parts = p; return g;
}
export function eliteAura(g, radius, color = 0xff2a2a) {
  if (g.userData.parts?.worm || g.userData.parts?.grand) return; // the great ones need no ring on the floor to be noticed
  const ring = new THREE.Mesh(geom('RingGeometry', radius * 0.9, radius * 1.15, 16), glowMat(color, 0.7));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.userData.noFlash = true; g.add(ring);
}
// The ordinary boss that comes with a milestone (César: «hay que indicarlo y debería ser visualmente distinto»): the whole body goes
// steel blue and, instead of a crown, shields turn round it. Materials are shared by tint, so it costs nothing to draw.
// The ones you have tamed (domador.js): the same body in another colour, lit a little from inside so it is seen in any light. Shared by colour.
const tames = new Map();
export function tamed(root, color = 0x7fe8ff) {
  const c = new THREE.Color(color); root.traverse(o => {
    if (!o.isMesh || !o.material?.color || Array.isArray(o.material)) return; const m = o.material, k = `${m.uuid}|${color}`; let t = tames.get(k); o.castShadow = false;
    if (!t) { t = m.clone(); if (m.vertexColors) t.color.copy(c).multiplyScalar(1.3); else { const l = t.color.getHSL({}).l; t.color.copy(c).multiplyScalar(0.3 + l); } if (t.emissive) { const on = t.emissive.getHex(); t.emissive.copy(c).multiplyScalar(on ? 0.6 : 0.17); if (!on) t.emissiveIntensity = 1; } t.userData = { shared: true }; tames.set(k, t); } o.material = t;
  }); return root;
}
const tints = new Map();
export function escortLook(g, radius = 1.4, tint = 0x6f9dff) {
  g.traverse(o => {
    if (!o.isMesh || !o.material?.color || Array.isArray(o.material)) return; const m = o.material; let t = tints.get(m);
    if (!t) { t = m.clone(); const c = new THREE.Color(tint); if (m.vertexColors) t.color.copy(c).multiplyScalar(1.15); else { const l = t.color.getHSL({}); t.color.copy(c).multiplyScalar(0.35 + l.l * 0.9); } if (t.emissive && t.emissive.getHex()) t.emissive.copy(c).multiplyScalar(0.7); t.userData.shared = Boolean(m.userData.shared); tints.set(m, t); }
    o.material = t;
  });
  const ring = new THREE.Group(); ring.position.y = 1.6;
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, q = pivot(ring, Math.cos(a) * radius, 0, Math.sin(a) * radius); q.rotation.y = -a + Math.PI / 2; for (const m of [box(q, 0.56, 0.5, 0.08, 0, 0.1, 0, 0x9fc2ff, 0x2f62d8), box(q, 0.34, 0.3, 0.08, 0, -0.28, 0, 0x9fc2ff, 0x2f62d8), box(q, 0.12, 0.46, 0.1, 0, 0.02, 0.02, 0xffffff, 0xbfd6ff)]) m.userData.noFlash = true; }
  g.add(ring); g.userData.crown = ring; eliteAura(g, radius * 0.8, 0x6f9dff); return g;
}
export function enemy(type) {
  const g = enemyBase(type);
  if (!NO_CRYSTALS.has(type)) crystalize(g, CRYSTAL_TINT[type] || 0x9ff6ff);
  return g;
}
// The Vítreos are crystal: a few glowing shards grow on the back of the older models too (sized to the creature).
const BEAST_ANIMATED = new Set(['stormcaller', 'leech', 'carapace', 'swarmqueen', 'voidling', 'siren', 'ram', 'necro', 'prism', 'abyssal', 'hydrahead', 'hydra', 'starmaw', 'crystalgod', 'sentry', 'swarmer', 'brute', 'spitter', 'shade', 'bomber', 'warden', 'colossling', 'phantom', 'parasite', 'disruptor', 'devourer', 'mirror', 'shredder', 'tyrant', 'architect', 'void']);
const NO_CRYSTALS = new Set(['stalker', 'eclipse', 'frigate', 'sentry', 'nest', 'sp_egg', 'sp_pylon', 'sp_crystal', 'sp_draft', 'sp_cocoon', 'sp_heir', 'sp_tentacle', 'pirate', 'raider', 'captain', 'zealot', 'acolyte', 'inquisitor', 'jelly', 'herald', 'moth', 'brood', 'wasp']);
const CRYSTAL_TINT = { roller: 0x6ff3ff, glutton: 0xff9a3c, bloater: 0xd7ff5a, drill: 0xffb020, leaper: 0x9ff6c8, hunter: 0xff6060, sapper: 0xffe066, lancer: 0x55c8ff, weaver: 0xff6fd8 };
function crystalize(g, color) {
  if (g.userData.crystals || g.userData.parts?.jaw || g.userData.human) return; // the built beasts already have their crest
  const box3 = new THREE.Box3().setFromObject(g), size = box3.getSize(new THREE.Vector3()), top = box3.max.y, c = box3.getCenter(new THREE.Vector3());
  if (!isFinite(top) || size.y <= 0) return;
  const n = size.x * size.z > 0.6 ? 4 : 3, s = Math.max(0.04, Math.min(0.09, Math.min(size.x, size.z) * 0.07));
  const host = g.userData.parts?.b || g, hp = host === g ? new THREE.Vector3() : host.getWorldPosition(new THREE.Vector3());
  for (let i = 0; i < n; i++) { const m = shape(host, OCTA, [s, s * (1.8 + 0.6 * (i % 2)), s], c.x - hp.x + (i - (n - 1) / 2) * size.x * 0.18, top - hp.y - s * 0.4, c.z - hp.z + ((i % 2) - 0.5) * size.z * 0.2, color, color); m.rotation.z = (i - (n - 1) / 2) * 0.35; m.userData.noFlash = true; }
  g.userData.crystals = true;
}
function enemyBase(type) {
  if (GRAND[type]) return GRAND[type][0]();
  if (LORDS[type]) return LORDS[type][0]();
  if (DEEP[type]) return DEEP[type][0]();
  if (TITANS[type]) return TITANS[type][0]();
  if (EONES[type]) return EONES[type][0]();
  if (FOES[type]) return FOES[type][0]();
  switch (type) {
    case 'stalker': return stalker();
    case 'drill': return drill();
    case 'moth': return moth();
    case 'brood': return moth(0.55, 0xff7ad6);
    case 'roller': return roller();
    case 'hunter': return hunter();
    case 'stormcaller': return beast({ w: 0.5, h: 0.7, d: 0.5, y: 1.4, color: 0x1a3a5a, dark: 0x0a1a2a, glow: 0x9fe8ff, legs: 0, spikes: 8, eyes: 2, crown: 3 });
    case 'leech': return beast({ w: 0.6, h: 0.35, d: 1.1, y: 0.4, color: 0x5a1020, dark: 0x300810, glow: 0xff2060, legs: 0, spikes: 6, eyes: 6, k: 1.1 });
    case 'carapace': return beast({ w: 1.2, h: 0.8, d: 1.2, y: 0.55, color: 0x6a7480, dark: 0x3a4048, glow: 0x9aa6b4, legs: 6, spikes: 9, eyes: 2, k: 1.15 });
    case 'swarmqueen': return beast({ w: 0.8, h: 0.6, d: 1, y: 1.4, color: 0x6a3a8a, dark: 0x3a1a4a, glow: 0xff9aff, legs: 0, spikes: 6, eyes: 4, crown: 5 });
    case 'voidling': return beast({ w: 0.45, h: 0.6, d: 0.45, y: 1, color: 0x0a0414, dark: 0x050208, glow: 0x7a40ff, legs: 0, spikes: 5, eyes: 3 });
    case 'siren': return beast({ w: 0.5, h: 1, d: 0.4, y: 0.9, color: 0x5a3a7a, dark: 0x2a1a3a, glow: 0xd070ff, legs: 2, spikes: 3, crown: 6, eyes: 2 });
    case 'ram': return beast({ w: 0.9, h: 0.7, d: 1.4, y: 0.6, color: 0x5a3a2a, dark: 0x2a1a10, glow: 0xff7a2a, legs: 4, spikes: 2, arms: 2, eyes: 2, k: 1.1 });
    case 'necro': return beast({ w: 0.55, h: 1.1, d: 0.45, y: 1.2, color: 0x1a2a1a, dark: 0x0a140a, glow: 0x6dff9c, legs: 0, spikes: 4, crown: 4, arms: 2, eyes: 2 });
    case 'prism': return beast({ w: 0.7, h: 0.9, d: 0.2, y: 1.3, color: 0xd8e8f8, dark: 0x8a9aaa, glow: 0xffffff, legs: 0, spikes: 4, eyes: 1 });
    case 'tidecaller': return beast({ w: 0.7, h: 0.8, d: 0.9, y: 1.3, color: 0x0a3a5a, dark: 0x05202e, glow: 0x40c8ff, legs: 0, spikes: 6, crown: 3, arms: 2, eyes: 3 });
    case 'frostgiant': return beast({ w: 1.3, h: 1.2, d: 1.1, y: 0.9, color: 0xa8c8e0, dark: 0x5a7a90, glow: 0xd0faff, legs: 2, spikes: 9, crown: 4, arms: 2, eyes: 2, k: 1.35 });
    case 'shardstorm': return beast({ w: 0.7, h: 0.6, d: 0.7, y: 1.5, color: 0x6aa8c8, dark: 0x2a5068, glow: 0x9ff6ff, legs: 0, spikes: 14, eyes: 1 });
    case 'lightmaw': return beast({ w: 0.8, h: 0.6, d: 1.1, y: 0.6, color: 0x14100a, dark: 0x080604, glow: 0xffb060, legs: 4, spikes: 5, eyes: 6, k: 1.1 });
    case 'voidsinger': return beast({ w: 0.6, h: 1.1, d: 0.5, y: 1.2, color: 0x140a24, dark: 0x0a0514, glow: 0xb07aff, legs: 0, spikes: 4, crown: 6, arms: 2, eyes: 2 });
    case 'bulwark': return beast({ w: 1.5, h: 1.1, d: 1, y: 0.8, color: 0xa8b8c8, dark: 0x5a6a7a, glow: 0xe8f1ff, legs: 4, spikes: 3, arms: 2, eyes: 2, k: 1.35 });
    case 'hivelord': return beast({ w: 1.1, h: 0.9, d: 1.2, y: 1.4, color: 0x6a3a8a, dark: 0x3a1a4a, glow: 0xff9aff, legs: 0, spikes: 10, crown: 6, eyes: 6, k: 1.2 });
    case 'heretic': return beast({ w: 0.5, h: 1.1, d: 0.4, y: 1.1, color: 0xd8c890, dark: 0x8a7a50, glow: 0xfff0c0, legs: 0, spikes: 3, crown: 5, arms: 2, eyes: 2 });
    case 'tide': return beast({ w: 1.8, h: 1.2, d: 2, y: 1.8, color: 0x0a3a5a, dark: 0x05202e, glow: 0x40c8ff, legs: 0, spikes: 14, crown: 8, arms: 2, eyes: 6, k: 1.8 });
    case 'judge': return beast({ w: 1.2, h: 1.8, d: 1, y: 1.9, color: 0xd8c890, dark: 0x6a5a30, glow: 0xffe066, legs: 0, spikes: 8, crown: 12, arms: 2, eyes: 3, k: 1.6 });
    case 'origin': return beast({ w: 2.2, h: 2.2, d: 2.2, y: 2.8, color: 0xf8fbff, dark: 0x9aaabb, glow: 0xffffff, legs: 0, spikes: 26, crown: 16, arms: 2, eyes: 9, k: 2.4 });
    case 'abyssal': return beast({ w: 1.3, h: 0.9, d: 1.4, y: 0.75, color: 0x0a1a3a, dark: 0x050a1a, glow: 0x3a6aff, legs: 6, spikes: 10, arms: 2, eyes: 4, k: 1.3 });
    case 'hydrahead': return beast({ w: 0.6, h: 0.5, d: 0.8, y: 1.2, color: 0x1a4a3a, dark: 0x0a2a1a, glow: 0x6dffb0, legs: 0, spikes: 4, eyes: 2 });
    case 'hydra': return beast({ w: 1.6, h: 1.2, d: 1.6, y: 1, color: 0x1a4a3a, dark: 0x0a2a1a, glow: 0x6dffb0, legs: 6, spikes: 12, crown: 7, arms: 2, eyes: 6, k: 1.8 });
    case 'starmaw': return beast({ w: 1.8, h: 1.4, d: 1.8, y: 2.2, color: 0x0a0414, dark: 0x050208, glow: 0x7a40ff, legs: 0, spikes: 16, crown: 10, arms: 2, eyes: 8, k: 1.9 });
    case 'crystalgod': return beast({ w: 2, h: 2, d: 1.6, y: 2.6, color: 0xe8f1ff, dark: 0x8a9aaa, glow: 0xffffff, legs: 0, spikes: 20, crown: 12, arms: 2, eyes: 5, k: 2.1 });
    case 'frigate': { const g = new THREE.Group(), b = pivot(g, 0, 2.6, 0), d = dropship(); d.scale.setScalar(1.3); b.add(d); box(b, 1.2, 0.08, 1.2, 0, -0.5, 0, 0xff4a4a, 0xff1010).userData.noFlash = true; g.userData.parts = { b, legs: [], arms: [] }; return g; }
    case 'sentry': return beast({ w: 0.5, h: 0.45, d: 0.5, y: 0.35, color: 0x4a2a2a, dark: 0x2a1414, glow: 0xff4a4a, legs: 3, spikes: 0, arms: 1, eyes: 1 });
    case 'pirate': return human(0x3a2a2a, 0xff3030, 'bandana');
    case 'raider': return human(0x4a3a30, 0xff6a3a, 'saw', 1.2);
    case 'captain': return human(0x2a1a1a, 0xff2a2a, 'hat', 1.35);
    case 'zealot': return human(0xe8e0d0, 0xffd040, 'vest');
    case 'acolyte': return human(0xf0ead8, 0xffe066, 'halo');
    case 'inquisitor': return human(0x2a2420, 0xd0a040, 'crest', 1.4);
    case 'swarmer': return beast({ w: 0.16, h: 0.1, d: 0.2, y: 1, color: 0x6a3a8a, dark: 0x3a1a4a, glow: 0xff9aff, legs: 0, spikes: 2, eyes: 1 });
    case 'brute': return beast({ w: 0.8, h: 0.7, d: 0.7, y: 0.55, color: 0x4a4a5a, dark: 0x2a2a34, glow: 0xff5a5a, legs: 2, spikes: 3, arms: 2, eyes: 2 });
    case 'spitter': return beast({ w: 0.4, h: 0.4, d: 0.5, y: 0.45, color: 0x3a5a1a, dark: 0x1a2a0a, glow: 0xd0ff40, legs: 4, spikes: 2, eyes: 3 });
    case 'shade': return beast({ w: 0.36, h: 0.6, d: 0.3, y: 0.8, color: 0x101018, dark: 0x05050a, glow: 0xff3b3b, legs: 0, spikes: 4, eyes: 2 });
    case 'bomber': return beast({ w: 0.5, h: 0.4, d: 0.5, y: 1.3, color: 0x6a5a1a, dark: 0x3a300a, glow: 0xffe066, legs: 0, spikes: 6, eyes: 2 });
    case 'warden': return beast({ w: 0.8, h: 1, d: 0.7, y: 0.7, color: 0x3a5a6a, dark: 0x1a2a34, glow: 0x6dff9c, legs: 4, spikes: 4, crown: 4, eyes: 2 });
    case 'colossling': return beast({ w: 1, h: 0.9, d: 1, y: 0.7, color: 0x5a4a3a, dark: 0x2a2018, glow: 0xb07aff, legs: 4, spikes: 5, arms: 2, eyes: 2, k: 1.1 });
    case 'phantom': return beast({ w: 0.5, h: 0.8, d: 0.4, y: 1.1, color: 0xb0c0e0, dark: 0x6a7a9a, glow: 0x9fe8ff, legs: 0, spikes: 3, eyes: 2 });
    case 'parasite': return beast({ w: 0.3, h: 0.16, d: 0.36, y: 0.2, color: 0x4a6a1a, dark: 0x2a3a10, glow: 0xb0ff40, legs: 6, spikes: 3 });
    case 'disruptor': return beast({ w: 0.42, h: 0.5, d: 0.42, y: 0.6, color: 0x2a1a4a, dark: 0x1a1030, glow: 0x9a6aff, legs: 3, spikes: 6, eyes: 1 });
    case 'devourer': return beast({ w: 0.36, h: 0.3, d: 0.7, y: 0.9, color: 0x5a1020, dark: 0x300810, glow: 0xff2060, legs: 0, spikes: 4, eyes: 4 });
    case 'mirror': return beast({ w: 0.6, h: 0.7, d: 0.25, y: 0.55, color: 0xc8d8e8, dark: 0x6a7a8a, glow: 0xffffff, legs: 2, spikes: 0, eyes: 2 });
    case 'saboteur': return beast({ w: 0.45, h: 0.4, d: 0.7, y: 0.4, color: 0x2a3a34, dark: 0x101a16, glow: 0x9fffd0, legs: 4, spikes: 2, arms: 2 });
    case 'shredder': return beast({ w: 0.8, h: 0.5, d: 0.9, y: 0.45, color: 0x5a3a2a, dark: 0x2a1a10, glow: 0xff7a2a, legs: 6, spikes: 5, arms: 2 });
    case 'tyrant': return beast({ w: 1.3, h: 1.1, d: 1.2, y: 0.9, color: 0x5a4a2a, dark: 0x2a2010, glow: 0xffc040, legs: 4, spikes: 6, crown: 7, arms: 2, eyes: 3, k: 1.3 });
    case 'architect': return beast({ w: 1, h: 1.4, d: 0.8, y: 1.6, color: 0x1a3a5a, dark: 0x0a1a2a, glow: 0x9fe8ff, legs: 0, spikes: 8, crown: 5, arms: 2, eyes: 5, k: 1.2 });
    case 'void': return beast({ w: 1.4, h: 1.4, d: 1.4, y: 1.8, color: 0x0a0414, dark: 0x050208, glow: 0x7a40ff, legs: 0, spikes: 12, crown: 9, arms: 2, eyes: 6, k: 1.4 });
    case 'sapper': return sapper();
    case 'lancer': return lancer();
    case 'jelly': return jelly();
    case 'glutton': return glutton();
    case 'weaver': return weaver();
    case 'herald': return herald();
    case 'bloater': return bloater();
    case 'leaper': return leaper();
    case 'webber': return webber();
    case 'colossus': return colossus();
    case 'wasp': return wasp();
    case 'wraith': return wraith();
    case 'juggernaut': return juggernaut();
    case 'nest': return nest();
    case 'scavenger': return scavenger();
    case 'pilgrim': return pilgrim();
    case 'kamikaze': return beast({ w: 0.36, h: 0.3, d: 0.5, y: 0.9, color: 0x5a3a1a, dark: 0x2a1a0a, glow: 0xffb030, legs: 0, spikes: 3, eyes: 2, wings: 1.1 });
    case 'quartz': return beast({ w: 1.2, h: 0.8, d: 1.3, y: 0.45, color: 0xb0c8d8, dark: 0x5a6a7a, glow: 0x9ff6ff, legs: 4, spikes: 9, eyes: 2, k: 1.05 });
    case 'mimic': return beast({ w: 0.5, h: 0.55, d: 0.6, y: 0.55, color: 0x2a2a3a, dark: 0x14141e, glow: 0xff3b3b, legs: 4, spikes: 2, eyes: 4, arms: 2 });
    case 'splitter': return beast({ w: 0.8, h: 0.7, d: 0.8, y: 0.5, color: 0x6a3a6a, dark: 0x3a1a3a, glow: 0xff9aff, legs: 6, spikes: 6, eyes: 3 });
    case 'harpooner': return beast({ w: 0.55, h: 0.8, d: 0.55, y: 0.75, color: 0x2a4a5a, dark: 0x14242e, glow: 0x55c8ff, legs: 2, spikes: 2, eyes: 1, arms: 2 });
    case 'shieldbearer': return beast({ w: 0.9, h: 0.9, d: 0.8, y: 0.6, color: 0x4a5a7a, dark: 0x22283a, glow: 0x9fe8ff, legs: 4, spikes: 0, crown: 5, eyes: 2, arms: 2 });
    case 'voidhopper': return beast({ w: 0.45, h: 0.45, d: 0.7, y: 0.6, color: 0x2a1a4a, dark: 0x140a24, glow: 0x7a40ff, legs: 4, spikes: 4, eyes: 2 });
    case 'frostwing': return beast({ w: 0.6, h: 0.4, d: 0.8, y: 1.2, color: 0xa0c8e0, dark: 0x4a6a80, glow: 0xd0faff, legs: 0, spikes: 4, eyes: 2, wings: 1.4 });
    case 'crystaltitan': return beast({ w: 1.4, h: 1.3, d: 1.3, y: 0.9, color: 0x6a7a9a, dark: 0x30384a, glow: 0x9ff6ff, legs: 4, spikes: 10, crown: 6, arms: 2, eyes: 2, k: 1.25 });
    case 'blacksiren': return beast({ w: 0.6, h: 0.7, d: 0.5, y: 1.1, color: 0x1a1424, dark: 0x0a0812, glow: 0xd070ff, legs: 0, spikes: 0, crown: 5, eyes: 2, wings: 1.2 });
    case 'hullworm': return beast({ w: 0.7, h: 0.6, d: 1.6, y: 0.4, color: 0x5a4a3a, dark: 0x2a2018, glow: 0xffb020, legs: 8, spikes: 7, eyes: 4, arms: 2 });
    case 'lesserhydra': return beast({ w: 1, h: 0.8, d: 1, y: 0.6, color: 0x2a5a4a, dark: 0x143024, glow: 0x6dffb0, legs: 4, spikes: 5, crown: 3, eyes: 6 });
    case 'plasmaghost': return beast({ w: 0.5, h: 0.6, d: 0.5, y: 1.1, color: 0x3a5a7a, dark: 0x1a2a3a, glow: 0x9ff6ff, legs: 0, spikes: 3, eyes: 2, wings: 0.8 });
    case 'voidcolossus': return beast({ w: 1.5, h: 1.3, d: 1.4, y: 0.9, color: 0x2a1a3a, dark: 0x120a1c, glow: 0x7a40ff, legs: 4, spikes: 8, crown: 4, arms: 2, eyes: 2, k: 1.3 });
    case 'crystalangel': return beast({ w: 0.6, h: 0.8, d: 0.5, y: 1.3, color: 0xe8f1ff, dark: 0x8a9ab0, glow: 0xffffff, legs: 0, spikes: 0, crown: 7, eyes: 2, wings: 1.6 });
    case 'starcaller': return beast({ w: 0.8, h: 0.9, d: 0.7, y: 1.2, color: 0x3a3060, dark: 0x1a1430, glow: 0xffe066, legs: 0, spikes: 6, crown: 5, eyes: 3, wings: 1 });
    case 'nullmaw': return beast({ w: 1.1, h: 0.8, d: 1.1, y: 0.6, color: 0x0e0a14, dark: 0x05030a, glow: 0xffb060, legs: 6, spikes: 4, eyes: 6, arms: 2 });
    case 'anomaly': return beast({ w: 0.8, h: 0.8, d: 0.8, y: 0.7, color: 0x5a2a5a, dark: 0x2a0a2a, glow: 0xff6fd8, legs: 4, spikes: 5, crown: 3, eyes: 5, arms: 2, wings: 0.7 });
    case 'jammer': return jammer();
    case 'sp_egg': { const g = new THREE.Group(), b = pivot(g, 0, 0.55, 0); shape(b, geom('SphereGeometry', 1, 10, 8), [0.5, 0.65, 0.5], 0, 0, 0, 0x6a2a58, 0x3a0a30); for (let i = 0; i < 5; i++) shape(b, ICO, 0.12, Math.cos(i * 1.3) * 0.42, (i % 3) * 0.2 - 0.2, Math.sin(i * 1.3) * 0.42, 0xff6fd8, 0xff3fb0); box(g, 1.1, 0.04, 1.1, 0, 0.02, 0, 0x2a1030); g.userData.parts = { b, legs: [], arms: [] }; return g; }
    case 'sp_pylon': { const g = new THREE.Group(), b = pivot(g, 0, 0, 0); box(b, 0.9, 0.3, 0.9, 0, 0.15, 0, 0x2b3038); shape(b, OCTA, [0.35, 1.3, 0.35], 0, 1.5, 0, 0x9fe8ff, 0x3fa8d0); for (let i = 0; i < 4; i++) shape(b, OCTA, [0.1, 0.35, 0.1], Math.cos(i * 1.57) * 0.45, 0.6, Math.sin(i * 1.57) * 0.45, 0xe0faff, 0x55c8ff); g.userData.parts = { b, legs: [], arms: [] }; return g; }
    case 'sp_draft': { const g = new THREE.Group(), b = pivot(g, 0, 0, 0); box(b, 1.5, 0.7, 1.5, 0, 0.35, 0, 0x16222e); box(b, 1.56, 0.08, 1.56, 0, 0.72, 0, 0x9fe8ff, 0x2f98c0); box(b, 0.7, 0.7, 0.7, 0, 1.1, 0, 0x2a4152); box(b, 0.26, 0.26, 1.5, 0, 1.12, 0.85, 0x16222e); box(b, 0.12, 0.12, 0.1, 0, 1.12, 1.62, 0xffffff, 0x9fe8ff); g.userData.parts = { b }; return g; }
    case 'sp_crystal': { const g = new THREE.Group(), b = pivot(g, 0, 0, 0); for (let i = 0; i < 6; i++) { const m = shape(b, OCTA, [0.14, 0.5 + (i % 3) * 0.25, 0.14], Math.cos(i) * 0.28, 0.4, Math.sin(i) * 0.28, i % 2 ? 0xb0ff40 : 0x7a40ff, i % 2 ? 0x608020 : 0x4010a0); m.rotation.z = Math.cos(i) * 0.5; m.rotation.x = Math.sin(i) * 0.5; } g.userData.parts = { b, legs: [], arms: [] }; return g; }
    case 'crystallizer': return crystallizer();
    case 'eclipse': return eclipseEater();
    case 'chorister': return chorister();
    case 'mother': return mother();
    case 'leviathan': return leviathan();
    case 'choir': return choir();
    case 'echo': return echo();
  }
  return moth();
}
export function animateEnemy(g, type, t, e) {
  if (type === 'leviathan') { animateLeviathan(g, t, e); return; }
  if (GRAND[type]) { GRAND[type][1](g, t, e); return; }
  if (LORDS[type]) { LORDS[type][1](g, t, e); return; }
  if (DEEP[type]) { DEEP[type][1](g, t, e); return; }
  if (TITANS[type]) { TITANS[type][1](g, t, e); return; }
  if (EONES[type]) { EONES[type][1](g, t, e); return; }
  if (FOES[type]) { FOES[type][1](g, t, e); return; }
  animateEnemyBase(g, type, t, e);
  const p = g.userData.parts; if (!p) return;
  // Shared life for the built creatures: the jaw snaps when they attack, the head looks around, the tail sways, saws and rings spin.
  if (p.jaw) p.jaw.rotation.x = e.attacking ? 0.35 + Math.sin(t * 18 + e.seed * 5) * 0.3 : 0.06 + Math.sin(t * 2 + e.seed * 4) * 0.05;
  if (p.head && !HUMAN_TYPES.has(type) && p.jaw) p.head.rotation.y = Math.sin(t * 1.3 + e.seed * 3) * 0.18;
  if (p.tail) { p.tail.rotation.y = Math.sin(t * 3 + e.seed * 4) * 0.35; if (p.tail2) p.tail2.rotation.y = Math.sin(t * 3 + e.seed * 4 - 0.8) * 0.45; }
  if (p.rings) p.rings.forEach((r, i) => { r.rotation.z = t * (1.5 + i) * (i % 2 ? -1 : 1); });
  if (p.orb) p.orb.rotation.y = t * 4;
  if (p.saws) for (const w of p.saws) w.rotation.x = t * 30;
  if (type === 'scavenger') p.legs.forEach(l => { l.rotation.x = Math.sin(t * 22 + l.userData.ph) * 0.7; });
  if (p.wings) { p.wings.forEach(w => { w.rotation.z = w.userData.side * (0.2 + Math.sin(t * 14 + e.seed * 7) * 0.6); }); if (p.b) p.b.position.y = (p.b.userData.y0 ??= p.b.position.y) + Math.sin(t * 3 + e.seed * 5) * 0.12; }
  if (p.jaw && p.legs?.length && !p.wings && !BEAST_ANIMATED.has(type)) p.legs.forEach(l => { l.rotation.x = Math.sin(t * 8 + (l.userData.ph || 0) + e.seed * 4) * 0.5; });
  if (type === 'jammer') p.b.position.y = 1.6 + Math.sin(t * 2 + e.seed) * 0.12;
  if (type === 'pilgrim') {
    // The heart beats (twice, then rest), the halo turns, the cloak sways, the lantern spins; a slow, heavy stride.
    const ph = (t * 1.1) % 1, beat = Math.exp(-Math.pow((ph - 0.1) * 18, 2)) + 0.7 * Math.exp(-Math.pow((ph - 0.28) * 18, 2));
    p.heart.scale.setScalar(p.heart.userData.s0 * (1 + beat * 0.7)); p.heartRing.scale.setScalar(1 + beat * 0.5); p.heartRing.rotation.z = t;
    p.halo.rotation.z = t * 0.6; p.lantern.rotation.y = t * 2.2;
    p.cloak.forEach(c => { c.rotation.x = 0.1 + Math.sin(t * 2.4 + c.userData.ph) * 0.14; c.rotation.z = Math.sin(t * 1.7 + c.userData.ph) * 0.06; });
    const slowK = e.speedNow ?? 1; p.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 4.5 * Math.max(0.2, slowK) + i * Math.PI) * 0.55; });
    if (p.arms[0]) p.arms[0].rotation.x = e.attacking ? -0.9 + Math.sin(t * 6) * 0.3 : Math.sin(t * 2.2) * 0.25;
    if (p.staff) p.staff.rotation.x = Math.sin(t * 2.2 + 1) * 0.12;
  }
  if (g.userData.crown) { g.userData.crown.rotation.y = t * 0.9; g.userData.crown.position.y = 1.6 + Math.sin(t * 1.5) * 0.15; }
}
function animateEnemyBase(g, type, t, e) {
  const p = g.userData.parts;
  if (HUMAN_TYPES.has(type)) { if (p.legL) animateMarine(g, t + e.seed * 5, true, e.attacking); return; }
  if (type === 'moth' || type === 'brood') {
    const f = Math.sin(t * 34 + e.seed * 9);
    for (const w of p.wings) w.rotation.z = w.userData.side * (0.25 + f * 0.75);
    p.b.position.y = 0.7 + Math.sin(t * 5 + e.seed * 6) * 0.12 + (e.attacking ? Math.sin(t * 18) * 0.06 : 0);
  } else if (type === 'roller') {
    const open = e.unfold;
    p.ball.rotation.x = open > 0.5 ? p.ball.rotation.x * 0.8 : e.roll;
    p.head.scale.setScalar(Math.max(0.01, open)); p.head.position.z = 0.32 + open * 0.06;
    p.head.rotation.x = e.attacking ? Math.sin(t * 16) * 0.3 : 0;
    p.legs.forEach((l, i) => { l.scale.y = Math.max(0.01, open); l.rotation.x = Math.sin(t * 14 + i * 2) * 0.4 * open; });
    p.ball.position.y = 0.36 + open * 0.08;
  } else if (type === 'jelly') {
    const s = Math.sin(t * 3.2 + e.seed * 5);
    p.bell.scale.set(1 - s * 0.12, 1 + s * 0.16, 1 - s * 0.12);
    p.b.position.y = 1.1 + Math.sin(t * 1.6 + e.seed) * 0.15;
    p.tents.forEach((seg, i) => seg.forEach((s2, k) => { s2.rotation.x = Math.sin(t * 3.2 - k * 0.8 + i) * 0.35; s2.rotation.z = Math.cos(t * 2.4 - k * 0.7 + i * 2) * 0.25; }));
  } else if (type === 'glutton') {
    p.segs.forEach((s, i) => { s.position.x = Math.sin(t * 3.4 - i * 0.9) * 0.08 * (i + 1) * 0.6; s.scale.y = 1 + Math.sin(t * 3.4 - i * 0.9) * 0.06; });
    p.segs[0].rotation.x = e.attacking ? -0.2 + Math.sin(t * 9) * 0.25 : 0;
  } else if (type === 'weaver') {
    const speed = e.attacking ? 4 : 7;
    for (const l of p.legs) { const ph = t * speed + l.userData.phase; l.rotation.y = Math.sin(ph) * 0.3; l.rotation.x = Math.max(0, Math.cos(ph)) * 0.25; }
    p.b.position.y = 0.9 + Math.sin(t * speed * 2) * 0.04;
    p.b.rotation.x = e.attacking ? Math.sin(t * 8) * 0.08 : 0;
  } else if (type === 'stalker') {
    const s = Math.sin(t * 9 + e.seed * 4) * (e.attacking ? 0.2 : 0.6);
    p.legL.rotation.x = s; p.legR.rotation.x = -s;
    p.arms.forEach(a => { a.rotation.x = e.attacking ? -1.4 + Math.sin(t * 14 + a.userData.side) * 0.6 : -0.2 + Math.sin(t * 9 + a.userData.side * 2) * 0.3; });
    p.head.rotation.z = Math.sin(t * 1.3 + e.seed * 9) * 0.25 + (Math.sin(t * 7.1) > 0.96 ? 0.6 : 0);
    for (const mm of p.mats) mm.opacity = Math.max(0.04, e.vis);
  } else if (type === 'drill') {
    p.bit.rotation.z = t * (e.drilling ? 40 : 10);
    p.legs.forEach(l => { l.rotation.y = Math.sin(t * 12 + l.userData.ph) * 0.4; });
    p.b.position.y = 0.36 + (e.drilling ? Math.sin(t * 50) * 0.02 : 0);
  } else if (type === 'bloater') {
    const k = 1 + Math.sin(t * 4 + e.seed * 5) * 0.06 + (e.attacking ? Math.sin(t * 18) * 0.08 : 0);
    p.sac.scale.set(k, 1 / k, k); p.legs.forEach(l => { l.rotation.x = Math.sin(t * 7 + l.userData.ph) * 0.5; });
  } else if (type === 'frigate') {
    if (!p.custom) { p.b.position.y = 2.6 + Math.sin(t * 2) * 0.15; p.b.rotation.y = Math.sin(t * 0.5) * 0.2; }
  } else if (['stormcaller', 'leech', 'carapace', 'swarmqueen', 'voidling', 'siren', 'ram', 'necro', 'prism', 'abyssal', 'hydrahead', 'hydra', 'starmaw', 'crystalgod', 'sentry', 'swarmer', 'brute', 'spitter', 'shade', 'bomber', 'warden', 'colossling', 'phantom', 'parasite', 'disruptor', 'devourer', 'mirror', 'shredder', 'tyrant', 'architect', 'void'].includes(type)) {
    const fast = type === 'parasite' ? 24 : type === 'devourer' ? 0 : type === 'shredder' ? 10 : 6;
    p.legs.forEach(l => { l.rotation.x = Math.sin(t * fast + l.userData.ph + e.seed * 4) * 0.6; });
    p.arms.forEach((a, i) => { a.rotation.x = e.attacking ? -0.8 + Math.sin(t * 12 + i * 2) * 0.6 : Math.sin(t * 2 + i) * 0.2; });
    if (['devourer', 'architect', 'void', 'swarmer', 'shade', 'bomber', 'phantom', 'stormcaller', 'swarmqueen', 'voidling', 'necro', 'prism', 'hydrahead', 'starmaw', 'crystalgod'].includes(type)) { p.b.position.y = p.b.userData.y0 ??= p.b.position.y; p.b.position.y = p.b.userData.y0 + Math.sin(t * 3 + e.seed) * 0.15; p.b.rotation.y = type === 'void' ? t * 0.6 : 0; }
    if (type === 'mirror') p.b.rotation.y = Math.sin(t * 1.5 + e.seed) * 0.4;
    if (type === 'disruptor') p.b.rotation.y = t * 2;
  } else if (type === 'hunter' || type === 'sapper' || type === 'lancer') {
    const speed = type === 'hunter' ? 18 : type === 'sapper' ? 14 : 7;
    p.legs.forEach(l => { l.rotation.x = Math.sin(t * speed + l.userData.ph + e.seed * 4) * (type === 'lancer' ? 0.5 : 0.7); });
    if (type === 'hunter') { p.b.position.y = 0.42 + Math.abs(Math.sin(t * 18)) * 0.05; p.head.rotation.x = e.attacking ? Math.sin(t * 20) * 0.3 : 0; }
    if (type === 'sapper') { const k = 1 + Math.sin(t * (e.attacking ? 30 : 8)) * 0.15; p.charge.scale.setScalar(k); }
    if (type === 'lancer') { p.spine.rotation.x = e.attacking ? -1.2 + Math.sin(t * 6) * 0.1 : -0.5; p.b.position.y = 0.6 + Math.sin(t * 3 + e.seed) * 0.03; }
  } else if (type === 'leaper') {
    const crouch = e.leapT > 0 ? -0.6 : e.attacking ? Math.sin(t * 16) * 0.2 : Math.sin(t * 10 + e.seed) * 0.15;
    p.hipL.rotation.x = crouch; p.hipR.rotation.x = crouch; p.armL.rotation.x = e.attacking ? -1 + Math.sin(t * 18) * 0.6 : 0.2; p.armR.rotation.x = e.attacking ? -1 + Math.cos(t * 18) * 0.6 : 0.2;
    p.b.position.y = 0.35 + (e.jumpY || 0);
  } else if (type === 'webber') {
    for (const l of p.legs) { const ph = t * (e.attacking ? 3 : 9) + l.userData.ph; l.rotation.y = Math.sin(ph) * 0.35; l.rotation.x = Math.max(0, Math.cos(ph)) * 0.2; }
    rel(p.spinner, 1 + (e.attacking ? Math.sin(t * 10) * 0.25 : 0));
  } else if (type === 'colossus') {
    for (const l of p.legs) { const ph = t * 3 + l.userData.ph; l.rotation.y = Math.sin(ph) * 0.25; l.rotation.x = Math.max(0, Math.cos(ph)) * 0.2; }
    const smash = e.attacking ? Math.abs(Math.sin(t * 4)) : 0;
    p.armL.rotation.x = -smash * 0.8; p.armR.rotation.x = -smash * 0.8; p.clawL.rotation.y = Math.sin(t * 5) * 0.2; p.clawR.rotation.y = -Math.sin(t * 5) * 0.2;
    p.b.position.y = 0.9 + Math.sin(t * 6) * 0.03;
  } else if (type === 'wasp') {
    for (const w of p.wings) w.rotation.z = w.userData.side * (0.2 + Math.sin(t * 60 + e.seed * 9) * 0.8);
    p.b.position.y = 0.9 + Math.sin(t * 8 + e.seed * 5) * 0.1; p.b.rotation.x = e.attacking ? 0.6 : 0.15;
  } else if (type === 'wraith') {
    p.b.position.y = 0.9 + Math.sin(t * 2 + e.seed * 5) * 0.15; p.cloth.forEach((c, i) => { c.rotation.x = Math.sin(t * 4 + i) * 0.3; });
    p.b.scale.setScalar(e.blinkT > 0 ? Math.max(0.05, 1 - e.blinkT * 4) : 1);
  } else if (type === 'juggernaut') {
    p.legs.forEach(l => { const ph = t * 6 + l.userData.ph; l.rotation.y = Math.sin(ph) * 0.3; l.rotation.x = Math.max(0, Math.cos(ph)) * 0.25; });
    p.horn.rotation.x = e.attacking ? -0.4 + Math.abs(Math.sin(t * 6)) * 0.6 : 0;
  } else if (type === 'nest') {
    const k = 1 + Math.sin(t * 2.5 + e.seed * 3) * 0.06; p.b.scale.set(k, 1 / k, k);
    p.pods.forEach((q, i) => { q.scale.setScalar(0.8 + Math.sin(t * 3 + i * 1.3) * 0.2); });
  } else if (type === 'crystallizer') {
    p.arms.forEach((a, i) => { a.rotation.x = e.attacking ? -1 + Math.sin(t * 8 + i) * 0.5 : Math.sin(t * 3 + i * 2) * 0.3; });
    p.crown.rotation.y = t * 0.8; p.b.position.y = Math.abs(Math.sin(t * 4)) * 0.05;
  } else if (type === 'eclipse') {
    p.b.position.y = 1 + Math.sin(t * 2.4 + e.seed) * 0.12; p.ring.rotation.z = t * 2; p.core.scale.setScalar(0.9 + Math.sin(t * 6) * 0.1);
    for (const mm of p.mats || []) mm.opacity = Math.max(0.08, e.vis);
  } else if (type === 'chorister') {
    p.rings.forEach((r, i) => { r.rotation.y = t * (1 + i * 0.6); r.position.y = 1.2 + i * 0.35 + Math.sin(t * 3 + i) * 0.06; });
    rel(p.mouth, 1, 0.5 + Math.abs(Math.sin(t * 7)) * 1.2, 1);
  } else if (type === 'mother') {
    p.b.position.y = 2.6 + Math.sin(t * 1.1) * 0.25; p.b.rotation.y = t * 0.3;
    p.wings.forEach((w, i) => { w.rotation.z = w.userData.side * (0.4 + Math.sin(t * 22 + i) * 0.5); });
    p.cells.forEach((c, i) => { c.scale.setScalar(0.8 + Math.sin(t * 4 + i * 0.7) * 0.25); });
  } else if (type === 'choir') {
    p.voices.forEach((v, i) => { const a = t * 0.9 + i * 2.094; v.position.set(Math.cos(a) * 1.6, 2.4 + Math.sin(t * 2 + i) * 0.3, Math.sin(a) * 1.6); v.rotation.y = -a; rel(v.children[0], 1, 1 + Math.abs(Math.sin(t * 6 + i)) * 0.6, 1); });
    p.core.rotation.y = t * 0.5; p.core.position.y = 2.4 + Math.sin(t * 1.3) * 0.2;
  } else if (type === 'echo') {
    p.parts.forEach((q, i) => { q.rotation.y = t * (0.5 + i * 0.3) * (i % 2 ? -1 : 1); q.position.y = 2.2 + Math.sin(t * 1.7 + i) * 0.3; });
    p.b.scale.setScalar(1 + Math.sin(t * 13) * 0.02);
  } else if (type === 'herald') {
    p.ring.rotation.y = t * 0.8; p.core.rotation.y = -t * 0.4;
    p.shards.forEach((s, i) => { s.rotation.y = t * 2 + i; s.position.y = Math.sin(t * 2 + i) * 0.3; });
    p.b.position.y = 2.2 + Math.sin(t * 1.3) * 0.2;
    p.eye.scale.y = Math.sin(t * 0.7) > 0.97 ? 0.15 : 1;
  }
}

// ---------- Structures ----------
// The dots of the level, in one piece for each number of them.
const pipGeos = [];
function pipGeo(n) {
  if (!pipGeos[n]) { const p = new THREE.Group(); for (let i = 0; i < n; i++) box(p, 0.07, 0.05, 0.07, -0.225 + (i % 5) * 0.11, 0.18, 0.44 - Math.floor(i / 5) * 0.1, i >= 5 ? 0xf2c14e : 0x55f0ff, i >= 5 ? 0xb08a20 : 0x2fb8d8); pipGeos[n] = bake(p).children[0].geometry; }
  return pipGeos[n];
}
const pipsOf = level => pipGeo(Math.max(1, Math.min(level, 10)));
function pips(g, n) { const m = new THREE.Mesh(pipsOf(n), VC_GLOW); m.userData.noFlash = m.userData.keep = true; g.add(m); return m; }
const ARMOUR = [['l10', 10], ['l25', 25], ['l50', 50]]; // plates, gold and crystal fins that come with the level
// Every model is in turrets.js. fu: how many times it has been fused (Mk II, III, IV).
export function structure(type, level = 1, fu = 0) {
  const g = TU.build(type), p = g.userData.parts; if (!['wall', 'lamp', 'mine', 'belt', 'trap'].includes(type)) p.pips = pips(g, level);
  for (const [k, l] of ARMOUR) if (p[k]) p[k].visible = level >= l; if (fu) TU.mk(g, type, fu); return g;
}
const TIERS = [[50, 0xff6fd8], [25, 0x55f0ff], [10, 0xf2c14e]];
export function setLevel(g, level) {
  const p = g.userData.parts;
  if (p.pips) p.pips.geometry = pipsOf(level); g.userData.stamp = (g.userData.stamp || 0) + 1;
  for (const [k, l] of ARMOUR) if (p[k]) p[k].visible = level >= l;
  const tier = p.flat ? null : TIERS.find(([lv]) => level >= lv);
  if (p.tier) { g.remove(p.tier); p.tier = null; }
  if (tier) {
    const ring = new THREE.Mesh(geom('TorusGeometry', 0.57, 0.022, 4, 24), glowMat(tier[1]));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.04; ring.userData.noFlash = true; ring.userData.keep = true; g.add(ring); p.tier = ring;
    if (level >= 25) { const glow = lightPool(tier[1], 0.9, 0.5, true); glow.position.y = 0.03; ring.add(glow); glow.rotation.x = 0; }
  }
}
export function animateStructure(g, type, t, s) {
  const p = g.userData.parts;
  // Recoil: the gun kicks back a little on every shot.
  if (p.head && s && type !== 'medbay' && type !== 'beacon') { const k = (s.fired || 0) / 0.08; p.head.scale.set(1 + 0.08 * k, 1 - 0.1 * k, 1 + 0.08 * k); }
  if (p.tier && type !== 'wall') { p.tier.rotation.z = t * 1.5; p.tier.scale.setScalar(1 + Math.sin(t * 4) * 0.05); }
  TU.animate(g, type, t, s);
}

// ---------- Drones ----------
export function drone(type) {
  const g = new THREE.Group(), b = pivot(g, 0, 1.4, 0), p = { b, rotors: [] };
  box(b, 0.32, 0.16, 0.32, 0, 0, 0, type === 'medic' ? 0xe6f2ea : 0xd5dde6);
  box(b, 0.12, 0.08, 0.04, 0, 0, 0.17, type === 'medic' ? 0x6dff9c : 0xff9a3c, type === 'medic' ? 0x20c050 : 0xd05000).userData.noFlash = true;
  if (type === 'medic') { box(b, 0.04, 0.02, 0.14, 0, 0.09, 0, 0x6dff9c, 0x20c050); box(b, 0.14, 0.02, 0.04, 0, 0.09, 0, 0x6dff9c, 0x20c050); }
  else box(b, 0.05, 0.05, 0.22, 0, -0.1, 0.14, 0x262c36);
  for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
    box(b, 0.04, 0.08, 0.04, x, 0.06, z, 0x3b4452);
    const r = pivot(b, x, 0.11, z); box(r, 0.26, 0.015, 0.04, 0, 0, 0, 0x9aa6b4, 0, 0.7); p.rotors.push(r);
  }
  g.userData.parts = p; return g;
}
export function animateDrone(g, t, seed) {
  const p = g.userData.parts;
  p.rotors.forEach((r, i) => { r.rotation.y = t * 40 + i; });
  p.b.position.y = 1.4 + Math.sin(t * 3 + seed * 7) * 0.08;
  p.b.rotation.z = Math.sin(t * 2 + seed) * 0.08;
}

// ---------- Station pieces ----------
export function reactor() {
  const g = new THREE.Group(), p = {};
  box(g, 3.0, 0.22, 3.0, 0, 0.11, 0, 0x1f2631);
  box(g, 2.4, 0.06, 2.4, 0, 0.25, 0, 0xf2c14e, 0x3a2a00);
  box(g, 2.2, 0.08, 2.2, 0, 0.27, 0, 0x2a313d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(g, 0.3, 1.3, 0.3, sx * 1.15, 0.85, sz * 1.15, 0x4a5568); box(g, 0.2, 0.12, 0.2, sx * 1.15, 1.55, sz * 1.15, 0x3ff0d0, 0x1fb09a).userData.noFlash = true; }
  p.column = new THREE.Mesh(geom('CylinderGeometry', 0.45, 0.55, 2.0, 8), mat(0x6ffff0, 0x1fc0a8)); p.column.position.y = 1.3; g.add(p.column);
  box(g, 1.1, 0.24, 1.1, 0, 0.42, 0, 0x3a4452); box(g, 0.9, 0.2, 0.9, 0, 2.35, 0, 0x3a4452);
  p.rings = [];
  for (let i = 0; i < 2; i++) {
    const r = new THREE.Mesh(geom('TorusGeometry', 0.85 + i * 0.2, 0.06, 4, 16), mat(0x9ffff6, 0x30d0c0));
    r.position.y = 1.0 + i * 0.7; r.rotation.x = Math.PI / 2; g.add(r); p.rings.push(r);
  }
  g.userData.parts = p; return g;
}
export function animateReactor(g, t, hpFrac) {
  const p = g.userData.parts;
  const pulse=1-hpFrac;
  p.rings[0].rotation.x=Math.PI/2+Math.sin(t*0.83)*0.46;
  p.rings[1].rotation.y=Math.cos(t*0.83)*0.5;
  p.column.rotation.y=t*(0.6+pulse);
  p.rings[0].rotation.z = t * 0.9; p.rings[1].rotation.z = -t * 1.3;
  p.rings[0].position.y = 1.0 + Math.sin(t * 1.5) * 0.12; p.rings[1].position.y = 1.7 + Math.sin(t * 1.5 + 2) * 0.12;
  p.column.scale.x = p.column.scale.z = 1 + Math.sin(t * 4) * 0.04 * (2 - hpFrac);
}
export function machine(id) {
  const g = new THREE.Group(), p = {};
  const cyl = (par, rt, rb, h, x, y, z, color, em = 0, op = 1, seg = 10) => { const m = new THREE.Mesh(geom('CylinderGeometry', rt, rb, h, seg), mat(color, em, op)); m.position.set(x, y, z); m.castShadow = op >= 1; par.add(m); return m; };
  const glow = m => { m.userData.noFlash = true; return m; };
  if (id === 'taller') {
    // A small factory: base, robot arm on a turntable, a half-built robot on the bench and a sparking welder.
    box(g, 1.9, 0.25, 1.9, 0, 0.12, 0, 0x2f3742); box(g, 1.7, 0.04, 1.7, 0, 0.26, 0, 0xd0702a, 0x3a1a00);
    box(g, 0.7, 0.55, 0.7, -0.5, 0.55, -0.5, 0xd0702a); box(g, 0.5, 0.08, 0.5, -0.5, 0.86, -0.5, 0x262c36);
    p.arm = pivot(g, -0.5, 0.9, -0.5); box(p.arm, 0.12, 0.6, 0.12, 0, 0.3, 0, 0x8796a8);
    p.fore = pivot(p.arm, 0, 0.6, 0); box(p.fore, 0.6, 0.1, 0.1, 0.3, 0, 0, 0x8796a8);
    p.tip = glow(box(p.fore, 0.1, 0.1, 0.1, 0.6, -0.08, 0, 0xffe27a, 0xffb020));
    box(g, 0.8, 0.35, 0.6, 0.4, 0.45, 0.35, 0x3a4452);
    p.bot = pivot(g, 0.4, 0.62, 0.35); box(p.bot, 0.34, 0.3, 0.26, 0, 0.15, 0, 0x6a7a8a); glow(box(p.bot, 0.2, 0.06, 0.04, 0, 0.22, 0.14, 0x55c8ff, 0x2a8fd0));
    for (let i = 0; i < 3; i++) box(g, 0.25, 0.25, 0.25, 0.75, 0.38 + i * 0.26, -0.65, i % 2 ? 0x8a5a3a : 0x6a4a2a);
    p.sparks = []; for (let i = 0; i < 4; i++) { const sp = glow(box(g, 0.04, 0.04, 0.04, 0, 0, 0, 0xffe27a, 0xffd040)); p.sparks.push(sp); }
  } else if (id === 'lab') {
    // Research bay: three specimen tubes, a holo-table with a spinning crystal and a dome.
    box(g, 1.9, 0.22, 1.9, 0, 0.11, 0, 0x2f3742); box(g, 1.7, 0.04, 1.7, 0, 0.24, 0, 0x5dff9c, 0x0f4020);
    p.tubes = [];
    for (let i = 0; i < 3; i++) { const x = -0.6 + i * 0.6; box(g, 0.42, 0.12, 0.42, x, 0.32, -0.6, 0x262c36); cyl(g, 0.17, 0.17, 0.9, x, 0.82, -0.6, 0x9fe8ff, 0x104050, 0.35); box(g, 0.42, 0.1, 0.42, x, 1.32, -0.6, 0x3a4452); p.tubes.push(glow(shape(g, OCTA, [0.08, 0.14, 0.08], x, 0.8, -0.6, [0xff6fd8, 0x6dff9c, 0x9ff6ff][i], [0xb0108c, 0x1f9050, 0x2a8fb0][i]))); }
    cyl(g, 0.5, 0.55, 0.45, 0, 0.45, 0.35, 0x3a4452);
    p.holo = glow(cyl(g, 0.45, 0.05, 0.5, 0, 0.95, 0.35, 0x5dff9c, 0x1f9050, 0.25, 12));
    p.sample = glow(shape(g, OCTA, [0.14, 0.24, 0.14], 0, 1.05, 0.35, 0xff6fd8, 0xb0108c));
    box(g, 0.8, 0.4, 0.04, 0.55, 0.65, 0.85, 0x3a4452); glow(box(g, 0.7, 0.3, 0.02, 0.55, 0.65, 0.87, 0x5dff9c, 0x1f9050));
  } else if (id === 'refineria') {
    // Smelter: two vats, a chimney with smoke and a molten pour.
    box(g, 1.9, 0.22, 1.9, 0, 0.11, 0, 0x2f3742);
    cyl(g, 0.55, 0.5, 0.9, -0.35, 0.67, 0, 0x6c5a3e); p.melt = glow(cyl(g, 0.48, 0.48, 0.05, -0.35, 1.13, 0, 0xff8a2a, 0xff5a00));
    cyl(g, 0.35, 0.35, 0.7, 0.55, 0.57, -0.45, 0x5a4a32); p.melt2 = glow(cyl(g, 0.3, 0.3, 0.05, 0.55, 0.93, -0.45, 0xffb040, 0xff7a00));
    cyl(g, 0.16, 0.2, 2.0, 0.6, 1.2, 0.55, 0x4a5568); box(g, 0.5, 0.1, 0.1, 0.35, 1.0, 0.55, 0x4a5568);
    p.smoke = []; for (let i = 0; i < 4; i++) p.smoke.push(box(g, 0.22, 0.22, 0.22, 0.6, 2.2, 0.55, 0x5a5a62, 0, 0.5));
    p.ingots = []; for (let i = 0; i < 3; i++) p.ingots.push(glow(box(g, 0.18, 0.08, 0.1, 0.1 + i * 0.22, 0.3, 0.7, 0xffc060, 0xff8a20)));
  } else if (id === 'radio') {
    // Comms tower: tall lattice mast, a big rotating dish and blinking lights.
    box(g, 1.9, 0.3, 1.9, 0, 0.15, 0, 0x2f3742); box(g, 1.2, 0.5, 1.2, 0, 0.55, 0, 0x3a4452);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = box(g, 0.08, 3.0, 0.08, sx * 0.3, 2.2, sz * 0.3, 0x8796a8); l.rotation.set(sz * 0.08, 0, -sx * 0.08); }
    for (let i = 0; i < 5; i++) box(g, 0.6 - i * 0.06, 0.05, 0.6 - i * 0.06, 0, 1.1 + i * 0.6, 0, 0x8796a8);
    p.dish = pivot(g, 0, 3.4, 0);
    const d = new THREE.Mesh(geom('CylinderGeometry', 0.9, 0.2, 0.25, 14), mat(0xd5dde6)); d.rotation.x = -0.9; d.position.z = 0.15; d.castShadow = true; p.dish.add(d);
    p.light = glow(box(g, 0.14, 0.14, 0.14, 0, 3.85, 0, 0xff4a4a, 0xff2020));
    p.beam = glow(box(p.dish, 0.05, 0.05, 2.5, 0, 0.4, 1.4, 0x9ff6ff, 0x55c8ff, 0.5));
  } else if (id === 'oxigeno') {
    // Hydroponic garden: crystal plants in beds round a big air purifier with a fan.
    box(g, 2.6, 0.2, 2.6, 0, 0.1, 0, 0x2a3a30);
    cyl(g, 0.55, 0.6, 1.2, 0, 0.8, 0, 0xc8d8e8); glow(cyl(g, 0.56, 0.56, 0.12, 0, 0.9, 0, 0x9fd8ff, 0x3a90d0));
    p.fan = pivot(g, 0, 1.45, 0); for (let i = 0; i < 3; i++) { const b = box(p.fan, 0.9, 0.04, 0.16, 0, 0, 0, 0x8796a8); b.rotation.y = (i * Math.PI) / 3; }
    p.plants = [];
    for (const [x, z] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95], [0, -1.05], [0, 1.05], [-1.05, 0], [1.05, 0]]) {
      box(g, 0.5, 0.18, 0.5, x, 0.29, z, 0x3a2a20); box(g, 0.44, 0.04, 0.44, x, 0.39, z, 0x2a5030);
      const pl = pivot(g, x, 0.42, z); for (let k = 0; k < 3; k++) glow(shape(pl, OCTA, [0.06, 0.18 + k * 0.05, 0.06], (k - 1) * 0.1, 0.15, ((k * 7) % 3 - 1) * 0.08, k === 1 ? 0x9ff6ff : 0x6dff9c, k === 1 ? 0x2a8fb0 : 0x1f9050)); p.plants.push(pl);
    }
    p.bubbles = []; for (let i = 0; i < 5; i++) p.bubbles.push(glow(box(g, 0.08, 0.08, 0.08, 0, 1.6, 0, 0xd8f4ff, 0x9fd8ff, 0.6)));
  } else if (id === 'minero') {
    // Mining laser: a turret on a gantry shooting a beam at a floating asteroid, ore coming back on a belt.
    box(g, 2.2, 0.25, 2.2, 0, 0.12, 0, 0x3b4452);
    for (const sx of [-1, 1]) box(g, 0.14, 1.4, 0.14, sx * 0.7, 0.95, -0.4, 0xd0a02a);
    box(g, 1.6, 0.14, 0.3, 0, 1.65, -0.4, 0xd0a02a);
    p.head = pivot(g, 0, 1.55, -0.4); box(p.head, 0.4, 0.3, 0.5, 0, -0.1, 0, 0x5a6270); glow(box(p.head, 0.12, 0.12, 0.3, 0, -0.1, 0.35, 0xff7a2a, 0xff4000));
    p.rock = pivot(g, 0, 2.6, 2.6); for (let i = 0; i < 4; i++) shape(p.rock, geom('IcosahedronGeometry', 1, 0), [0.35 - i * 0.05, 0.3, 0.32], (i - 1.5) * 0.18, (i % 2) * 0.15, 0, 0x6a5a50).rotation.set(i, i * 2, 0);
    glow(shape(p.rock, OCTA, [0.12, 0.2, 0.12], 0.1, 0.25, -0.2, 0xb07aff, 0x5a2aa0));
    p.beam = glow(box(g, 0.08, 0.08, 1, 0, 0, 0, 0xff9a40, 0xff6000, 0.75));
    box(g, 1.8, 0.12, 0.4, 0, 0.32, 0.6, 0x1c1e22);
    p.ore = []; for (let i = 0; i < 4; i++) p.ore.push(glow(shape(g, OCTA, [0.09, 0.12, 0.09], 0, 0.45, 0.6, 0xb07aff, 0x5a2aa0)));
  } else if (id === 'prensa') {
    // Scrap press: a heavy hammer slamming a pile of junk into cubes.
    box(g, 2.2, 0.25, 2.2, 0, 0.12, 0, 0x3b3530);
    for (const sx of [-1, 1]) box(g, 0.25, 2.0, 0.4, sx * 0.7, 1.1, 0, 0x8a5a3a);
    box(g, 1.7, 0.35, 0.5, 0, 2.15, 0, 0x6a4a2a); box(g, 1.0, 0.15, 0.8, 0, 0.32, 0, 0x2a2420);
    p.ram = pivot(g, 0, 1.6, 0); box(p.ram, 0.9, 0.5, 0.7, 0, 0, 0, 0x5a6270); glow(box(p.ram, 0.92, 0.06, 0.72, 0, 0.1, 0, 0xffd040, 0x806000));
    p.junk = pivot(g, 0, 0.5, 0); for (let i = 0; i < 5; i++) box(p.junk, 0.2 + (i % 3) * 0.08, 0.12, 0.2, (i - 2) * 0.15, (i % 2) * 0.08, ((i * 3) % 5 - 2) * 0.1, [0x8796a8, 0x6a4a2a, 0xd0702a][i % 3]).rotation.y = i;
    for (let i = 0; i < 4; i++) box(g, 0.3, 0.3, 0.3, 1.0, 0.4, -0.8 + i * 0.35, 0x8796a8);
  } else if (id === 'arsenal') {
    // A forge: an anvil under a hammer, racks of shells and a glowing furnace mouth.
    box(g, 2.2, 0.25, 2.2, 0, 0.12, 0, 0x3a2c2e); box(g, 1.0, 1.5, 0.8, 0, 0.95, -0.6, 0x5a3a3a); glow(box(g, 0.7, 0.6, 0.06, 0, 0.75, -0.18, 0xff7a2a, 0xff4000)); cyl(g, 0.18, 0.22, 1.4, 0.35, 2.2, -0.7, 0x3a3034);
    box(g, 0.8, 0.35, 0.5, 0, 0.45, 0.45, 0x6a7484); box(g, 1.0, 0.16, 0.36, 0, 0.7, 0.45, 0x9aa6b8); p.ram = pivot(g, 0, 1.9, 0.45); box(p.ram, 0.5, 0.45, 0.5, 0, 0, 0, 0x8796a8); box(p.ram, 0.14, 1.2, 0.14, 0, 0.7, 0, 0x5a6270); p.hot = glow(box(g, 0.5, 0.07, 0.14, 0, 0.82, 0.45, 0xffc060, 0xff7a20));
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { cyl(g, 0.11, 0.11, 0.7, sx * 0.9, 0.6, -0.4 + i * 0.4, 0xb08a4a); glow(shape(g, OCTA, [0.11, 0.2, 0.11], sx * 0.9, 1.02, -0.4 + i * 0.4, 0xff5a5a, 0xff2020)); }
  } else if (id === 'capilla') {
    // The altar of the Church: a huge crystal held by four robed pillars, with candles round it.
    cyl(g, 1.2, 1.35, 0.25, 0, 0.12, 0, 0x4a4234, 0, 1, 8); cyl(g, 0.9, 1.0, 0.25, 0, 0.36, 0, 0x6a5c40, 0, 1, 8); p.cry = pivot(g, 0, 1.75, 0); glow(shape(p.cry, OCTA, [0.45, 1.05, 0.45], 0, 0, 0, 0xffe9a0, 0xffc030)); glow(shape(p.cry, OCTA, [0.2, 1.2, 0.2], 0, 0, 0, 0xffffff, 0xffffff));
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, x = Math.cos(a) * 1.0, z = Math.sin(a) * 1.0; cyl(g, 0.1, 0.24, 1.5, x, 1.0, z, 0x7a6a48); glow(shape(g, OCTA, [0.1, 0.18, 0.1], x, 1.9, z, 0xffe066, 0xffc030)); } p.flames = []; for (let i = 0; i < 8; i++) { const a = i * 0.785; cyl(g, 0.05, 0.06, 0.25 + (i % 3) * 0.1, Math.cos(a) * 1.15, 0.35, Math.sin(a) * 1.15, 0xf0e6d0); p.flames.push(glow(shape(g, OCTA, [0.04, 0.1, 0.04], Math.cos(a) * 1.15, 0.6 + (i % 3) * 0.1, Math.sin(a) * 1.15, 0xffd060, 0xff9020))); } p.halo = glow(new THREE.Mesh(geom('TorusGeometry', 0.95, 0.04, 5, 32), mat(0xffe9a0, 0xffc030))); p.halo.position.y = 2.2; g.add(p.halo);
  } else if (id === 'cripta') {
    // Cryo compressor: a frosted core with six coils and a fan of cold mist.
    box(g, 2.2, 0.25, 2.2, 0, 0.12, 0, 0x2a3a48); cyl(g, 0.6, 0.7, 1.5, 0, 0.95, 0, 0x8ab8d0); glow(cyl(g, 0.62, 0.62, 0.14, 0, 1.2, 0, 0xc8f4ff, 0x6ad0ff)); glow(cyl(g, 0.66, 0.66, 0.14, 0, 0.7, 0, 0xc8f4ff, 0x6ad0ff)); for (let i = 0; i < 6; i++) { const a = i * 1.047; cyl(g, 0.12, 0.12, 1.2, Math.cos(a) * 0.95, 0.8, Math.sin(a) * 0.95, 0x4a6a80); glow(shape(g, OCTA, [0.12, 0.24, 0.12], Math.cos(a) * 0.95, 1.55, Math.sin(a) * 0.95, 0xe0fbff, 0x8fe0ff)); }
    p.fan = pivot(g, 0, 1.8, 0); for (let i = 0; i < 4; i++) { const b = box(p.fan, 0.55, 0.04, 0.2, 0, 0, 0, 0xd0e8f4); b.rotation.y = i * 0.785; } p.mist = []; for (let i = 0; i < 6; i++) p.mist.push(glow(box(g, 0.3, 0.3, 0.3, 0, 1.9, 0, 0xd8f6ff, 0x8fc8e0, 0.35)));
  } else if (id === 'puente') {
    // The bridge's computer: a holo-sphere of the station over a ring of consoles.
    cyl(g, 1.15, 1.25, 0.2, 0, 0.1, 0, 0x2e2a40, 0, 1, 8); for (let i = 0; i < 6; i++) { const w = pivot(g, 0, 0, 0); w.rotation.y = i * 1.047; box(w, 0.8, 0.6, 0.3, 0, 0.45, 1.0, 0x4a4468); const s = glow(box(w, 0.66, 0.36, 0.04, 0, 0.78, 0.92, 0xc8a0ff, 0x7a40d0)); s.rotation.x = -0.6; } cyl(g, 0.35, 0.5, 0.5, 0, 0.4, 0, 0x5a5478); p.holo = pivot(g, 0, 1.7, 0); const s = new THREE.Mesh(geom('IcosahedronGeometry', 0.75, 1), new THREE.MeshBasicMaterial({ color: 0xc08aff, wireframe: true, transparent: true, opacity: 0.6 })); s.userData.noFlash = s.userData.keep = true; p.holo.add(s); glow(shape(p.holo, OCTA, [0.2, 0.35, 0.2], 0, 0, 0, 0xffffff, 0xc08aff)); p.ring = glow(new THREE.Mesh(geom('TorusGeometry', 1.0, 0.03, 4, 36), mat(0xc08aff, 0x8a40ff))); p.ring.position.y = 1.7; g.add(p.ring);
  } else if (id === 'asalto') {
    // The assault dock: a cradle with clamps holding a sleek dropship, its ramp down, a turning beacon and fuel lines.
    box(g, 2.6, 0.22, 2.6, 0, 0.11, 0, 0x2a3442); box(g, 2.3, 0.03, 2.3, 0, 0.24, 0, 0x55c8ff, 0x103050);
    for (const sx of [-1, 1]) { box(g, 0.22, 1.1, 0.5, sx * 1.05, 0.75, 0, 0x5a6878); box(g, 0.5, 0.16, 0.5, sx * 0.85, 1.28, 0, 0x8796a8); }
    p.ship = pivot(g, 0, 1.05, 0); box(p.ship, 1.4, 0.42, 0.9, 0, 0, -0.05, 0x6a7a8c); box(p.ship, 1.0, 0.3, 0.7, 0, 0.3, -0.1, 0x8796a8);
    const nose = shape(p.ship, geom('ConeGeometry', 0.36, 0.8, 4), [1, 1, 1], 0, 0.02, 0.78, 0x8796a8); nose.rotation.x = Math.PI / 2; nose.rotation.y = Math.PI / 4;
    glow(box(p.ship, 0.7, 0.14, 0.04, 0, 0.32, 0.27, 0x9ff6ff, 0x2a8fd0)); for (const sx of [-1, 1]) { box(p.ship, 0.6, 0.06, 0.5, sx * 0.85, -0.05, -0.2, 0x5a6878); p['jet' + sx] = glow(box(p.ship, 0.16, 0.16, 0.12, sx * 0.4, 0, -0.55, 0x55c8ff, 0x2a8fd0)); }
    p.ramp = pivot(p.ship, 0, -0.2, -0.5); box(p.ramp, 0.5, 0.05, 0.6, 0, 0, -0.3, 0x4a5568);
    box(g, 0.14, 1.6, 0.14, 1.15, 0.9, -1.1, 0x4a5568); p.beacon = pivot(g, 1.15, 1.8, -1.1); glow(box(p.beacon, 0.3, 0.1, 0.1, 0.1, 0, 0, 0x55c8ff, 0x2a8fd0));
  } else if (id === 'canon') {
    // The mass driver: a long barrel on a turning mount, coils along it that light up one after the other, and capacitor banks.
    cyl(g, 1.25, 1.35, 0.28, 0, 0.14, 0, 0x3a3230, 0, 1, 10); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; box(g, 0.45, 0.8, 0.45, Math.cos(a) * 1.05, 0.55, Math.sin(a) * 1.05, 0x5a4a3a); glow(box(g, 0.3, 0.1, 0.46, Math.cos(a) * 1.05, 0.9, Math.sin(a) * 1.05, 0xff9a3c, 0xff6a00)); }
    p.turret = pivot(g, 0, 0.75, 0); cyl(p.turret, 0.6, 0.7, 0.55, 0, 0.2, 0, 0x6a5a4a);
    const barrel = pivot(p.turret, 0, 0.62, 0); barrel.rotation.x = -0.18; box(barrel, 0.36, 0.36, 2.6, 0, 0, 1.2, 0x8a7a6a); box(barrel, 0.5, 0.5, 0.7, 0, 0, -0.1, 0x5a4a3a);
    p.coils = []; for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(geom('TorusGeometry', 0.3, 0.07, 6, 16), new THREE.MeshLambertMaterial({ color: 0xff9a3c, emissive: 0xff5a00, flatShading: true })); c.position.z = 0.4 + i * 0.45; c.userData.noFlash = true; barrel.add(c); p.coils.push(c); }
    p.muzzle = glow(box(barrel, 0.24, 0.24, 0.08, 0, 0, 2.52, 0xffe0b0, 0xffa040));
  } else if (id === 'colmena') {
    // The drone hive: a tower of glowing hexagonal cells and a swarm circling it.
    cyl(g, 1.2, 1.3, 0.25, 0, 0.12, 0, 0x2e3a28, 0, 1, 6); p.cells = [];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const a = i * 1.047 + k * 0.52, r = 0.62 - k * 0.12, c = cyl(g, 0.22, 0.22, 0.42, Math.cos(a) * r, 0.5 + k * 0.42, Math.sin(a) * r, 0x5a6a3a, 0, 1, 6); c.rotation.z = Math.PI / 2; c.rotation.y = -a; const l = glow(cyl(g, 0.16, 0.16, 0.44, Math.cos(a) * r, 0.5 + k * 0.42, Math.sin(a) * r, 0xb0ff5a, 0x5a9a10, 0.8, 6)); l.rotation.copy(c.rotation); p.cells.push(l); }
    glow(shape(g, OCTA, [0.25, 0.4, 0.25], 0, 1.95, 0, 0xdfff9a, 0x8ad030)); p.swarm = pivot(g, 0, 1.2, 0); p.bugs = [];
    for (let i = 0; i < 7; i++) { const b = glow(box(p.swarm, 0.1, 0.05, 0.1, 0, 0, 0, 0xb0ff5a, 0x6ad010)); p.bugs.push(b); }
  } else if (id === 'pista') {
    // Landing pad: a big plate with a painted ring and running lights.
    box(g, 3.2, 0.12, 3.2, 0, 0.06, 0, 0x2a3038); box(g, 2.6, 0.02, 2.6, 0, 0.13, 0, 0x3a4250);
    const ring = new THREE.Mesh(geom('TorusGeometry', 1.0, 0.06, 4, 24), mat(0xf2c14e, 0x806000)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; g.add(ring);
    p.lights = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.lights.push(glow(box(g, 0.1, 0.06, 0.1, Math.cos(a) * 1.45, 0.15, Math.sin(a) * 1.45, 0x55c8ff, 0x2a8fd0))); }
    box(g, 0.3, 0.9, 0.3, 1.4, 0.45, -1.4, 0x4a5568); p.wind = pivot(g, 1.4, 0.95, -1.4); box(p.wind, 0.5, 0.18, 0.04, 0.25, 0, 0, 0xff7a2a);
  }
  g.userData.parts = p; return g;
}
export function animateMachine(g, id, t, broken) {
  const p = g.userData.parts;
  if (broken) { if (p.beam) p.beam.visible = false; return; }
  if (id === 'taller') {
    p.arm.rotation.y = Math.sin(t * 1.4) * 1.2; p.fore.rotation.z = Math.sin(t * 2.3) * 0.4; p.tip.visible = Math.sin(t * 20) > 0;
    p.bot.rotation.y = t * 0.6;
    p.sparks.forEach((sp, i) => { const k = (t * 2 + i / 4) % 1; sp.position.set(0.4 + Math.cos(i * 2) * k * 0.4, 0.9 + k * 0.3 - k * k * 0.8, 0.35 + Math.sin(i * 2) * k * 0.4); sp.visible = Math.sin(t * 3) > -0.2; });
  }
  if (id === 'lab') { p.sample.rotation.y = t * 1.5; p.sample.position.y = 1.05 + Math.sin(t * 2) * 0.06; p.holo.rotation.y = -t; p.tubes.forEach((c, i) => { c.rotation.y = t * (1 + i * 0.3); c.position.y = 0.8 + Math.sin(t * 1.5 + i) * 0.15; }); }
  if (id === 'refineria') {
    p.melt.position.y = 1.13 + Math.sin(t * 3) * 0.015; p.melt2.position.y = 0.93 + Math.sin(t * 2.4 + 1) * 0.015;
    p.smoke.forEach((sm, i) => { const k = (t * 0.35 + i / 4) % 1; sm.position.set(0.6 + Math.sin(t + i) * 0.15 * k, 2.2 + k * 1.4, 0.55); sm.scale.setScalar(0.22 + k * 0.4); });
    p.ingots.forEach((ing, i) => { ing.position.x = -0.7 + ((t * 0.3 + i / 3) % 1) * 1.4; });
  }
  if (id === 'radio') { p.dish.rotation.y = t * 0.4; p.light.visible = Math.sin(t * 4) > 0; p.beam.visible = Math.sin(t * 0.7) > 0.6; }
  if (id === 'antena') { p.dish && (p.dish.rotation.y = t * 0.5); }
  if (id === 'oxigeno') {
    p.fan.rotation.y = t * 6;
    p.plants.forEach((pl, i) => { pl.rotation.y = Math.sin(t * 0.8 + i) * 0.3; pl.scale.y = 1 + Math.sin(t * 1.2 + i * 1.7) * 0.12; });
    p.bubbles.forEach((b, i) => { const k = (t * 0.5 + i / 5) % 1; b.position.set(Math.cos(i * 1.3 + t) * 0.3 * k, 1.6 + k * 1.2, Math.sin(i * 1.3 + t) * 0.3 * k); b.scale.setScalar(1 - k); });
  }
  if (id === 'minero') {
    p.rock.rotation.y = t * 0.3; p.rock.rotation.x = Math.sin(t * 0.2) * 0.4; p.rock.position.y = 2.6 + Math.sin(t * 0.7) * 0.15;
    const hx = 0, hy = 1.45, hz = 0, rx = p.rock.position.x, ry = p.rock.position.y, rz = p.rock.position.z - 0.4 + 0.4;
    p.head.lookAt(g.localToWorld(new THREE.Vector3(rx, ry, rz)));
    const on = Math.sin(t * 1.3) > -0.3; p.beam.visible = on;
    if (on) { const dx = rx - hx, dy = ry - hy, dz = rz + 0.4 - hz, L = Math.hypot(dx, dy, dz); p.beam.position.set(hx + dx / 2, hy + dy / 2, hz - 0.4 + dz / 2); p.beam.scale.set(0.06 + Math.sin(t * 30) * 0.02, 0.06, L); p.beam.lookAt(g.localToWorld(new THREE.Vector3(rx, ry, rz))); }
    p.ore.forEach((o, i) => { o.position.x = -0.85 + ((t * 0.4 + i / 4) % 1) * 1.7; o.rotation.y = t * 2 + i; });
  }
  if (id === 'prensa') {
    const k = (t * 0.6) % 1, down = k < 0.15 ? k / 0.15 : k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75;
    p.ram.position.y = 1.6 - down * 0.95; p.junk.scale.y = 1 - (down > 0.9 ? 0.5 : 0);
  }
  if (id === 'arsenal') { const k = (t * 0.8) % 1, d = k < 0.12 ? k / 0.12 : k < 0.2 ? 1 : 1 - (k - 0.2) / 0.8; p.ram.position.y = 1.95 - d * 0.85; p.hot.scale.x = 0.5 + (k < 0.2 ? 0.1 : 0); }
  if (id === 'capilla') { p.cry.rotation.y = t * 0.7; p.cry.position.y = 1.75 + Math.sin(t * 1.2) * 0.12; p.halo.rotation.set(Math.PI / 2 + Math.sin(t * 0.6) * 0.25, Math.cos(t * 0.5) * 0.25, 0); p.flames.forEach((f, i) => { f.scale.y = 0.1 + Math.sin(t * 9 + i * 2) * 0.03; }); }
  if (id === 'cripta') { p.fan.rotation.y = t * 8; p.mist.forEach((b, i) => { const k = (t * 0.4 + i / 6) % 1, a = i * 1.047 + t * 0.3; b.position.set(Math.cos(a) * k * 1.6, 1.9 - k * 1.5, Math.sin(a) * k * 1.6); b.scale.setScalar(0.15 + k * 0.5); }); }
  if (id === 'puente') { p.holo.rotation.y = t * 0.6; p.ring.rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.4, Math.cos(t * 0.5) * 0.4, 0); }
  if (id === 'asalto') { p.ship.position.y = 1.05 + Math.sin(t * 1.3) * 0.05; p.beacon.rotation.y = t * 2.4; p.ramp.rotation.x = 0.5 + Math.sin(t * 0.4) * 0.25; for (const sx of [-1, 1]) p['jet' + sx].scale.setScalar(0.8 + Math.sin(t * 9 + sx) * 0.2); }
  if (id === 'canon') { p.turret.rotation.y = p.turret.userData.aim ?? Math.sin(t * 0.25) * 0.8; p.coils.forEach((c, i) => { const k = (t * 1.6 - i * 0.18) % 1; c.material.emissiveIntensity = 0.4 + (k < 0.2 ? 2.6 * (1 - k / 0.2) : 0); }); p.muzzle.scale.setScalar(0.8 + Math.sin(t * 7) * 0.2); }
  if (id === 'colmena') { p.cells.forEach((c, i) => { c.visible = Math.sin(t * 2 + i * 1.3) > -0.6; }); p.bugs.forEach((b, i) => { const a = t * (1.6 + i * 0.13) + i * 0.9, r = 1.1 + Math.sin(t + i) * 0.25; b.position.set(Math.cos(a) * r, Math.sin(t * 2 + i) * 0.5, Math.sin(a) * r); b.rotation.y = -a; }); }
  if (id === 'pista') { p.lights.forEach((l, i) => { l.visible = Math.floor(t * 6) % 12 === i || Math.floor(t * 6 + 6) % 12 === i; }); p.wind.rotation.y = Math.sin(t * 0.9) * 0.6 + 0.5; }
}

// Window: frame + glass, oriented along the wall. Cracks become visible as `crack` goes 0→1.
export function windowPane(nx) {
  const g = new THREE.Group(), p = { cracks: [] };
  const along = nx !== 0 ? 'z' : 'x';
  const W = (w, h, d) => (along === 'x' ? [w, h, d] : [d, h, w]);
  const add = (w, h, d, x, y, color, em = 0, op = 1) => { const [a, b, c] = W(w, h, d); const [px, pz] = along === 'x' ? [x, 0] : [0, x]; return box(g, a, b, c, px, y, pz, color, em, op); };
  add(1, 0.18, 1, 0, 0.09, 0x3b4556); add(1, 0.12, 1, 0, 0.86, 0x3b4556);
  add(0.14, 0.9, 1, -0.43, 0.45, 0x5d6b80); add(0.14, 0.9, 1, 0.43, 0.45, 0x5d6b80);
  p.glass = add(0.74, 0.58, 0.08, 0, 0.47, 0x7fe9ff, 0x1a6a80, 0.38);
  p.glass.userData.noFlash = true;
  for (let i = 0; i < 5; i++) { const c = add(0.04, 0.3 + (i % 2) * 0.15, 0.1, -0.25 + i * 0.12, 0.45, 0xffffff, 0xffffff); c.rotation[along === 'x' ? 'z' : 'x'] = (i % 2 ? 0.6 : -0.5); c.visible = false; p.cracks.push(c); }
  p.alarm = add(0.5, 0.06, 1.04, 0, 0.95, 0x501010, 0x000000); p.alarm.userData.noFlash = true;
  g.userData.parts = p; return g;
}
export const ALARM_ON = mat(0xff4040, 0xff2020);
export const ALARM_OFF = mat(0x501010, 0);

// ---------- Robots ----------
export function robot(type) {
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, wheels: [] };
  if (type === 'mechanic') {
    box(b, 0.42, 0.14, 0.5, 0, 0.14, 0, 0x2b3038);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = pivot(b, sx * 0.24, 0.1, sz * 0.18); box(w, 0.08, 0.18, 0.18, 0, 0, 0, 0x1a1e24); p.wheels.push(w); }
    p.body = pivot(b, 0, 0.22, 0);
    box(p.body, 0.36, 0.28, 0.36, 0, 0.14, 0, 0xd8c24a); box(p.body, 0.3, 0.04, 0.3, 0, 0.3, 0, 0x2b3038);
    box(p.body, 0.14, 0.08, 0.04, 0, 0.2, 0.19, 0x6dff9c, 0x20c050).userData.noFlash = true;
    p.arm = pivot(p.body, 0.16, 0.26, 0.1); box(p.arm, 0.06, 0.06, 0.34, 0, 0, 0.16, 0x8796a8);
    p.tool = box(p.arm, 0.08, 0.08, 0.08, 0, 0, 0.34, 0x6dff9c, 0x30ff80); p.tool.userData.noFlash = true;
  } else if (type === 'aegis') {
    p.hub = pivot(b, 0, 1.3, 0); box(p.hub, 0.3, 0.2, 0.3, 0, 0, 0, 0xd5dde6); box(p.hub, 0.12, 0.06, 0.04, 0, 0, 0.16, 0x55c8ff, 0x2a8fd0);
    p.ring = new THREE.Mesh(geom('TorusGeometry', 0.42, 0.04, 4, 18), mat(0x55c8ff, 0x2a8fd0)); p.ring.rotation.x = Math.PI / 2; p.ring.userData.noFlash = true; p.hub.add(p.ring);
    p.drones = [];
  } else if (type === 'swarm') {
    p.drones = [];
    for (let i = 0; i < 7; i++) { const d = pivot(b, 0, 1.2, 0); box(d, 0.16, 0.08, 0.16, 0, 0, 0, 0xd5dde6); box(d, 0.06, 0.04, 0.04, 0, 0, 0.09, 0xff9a3c, 0xd05000); d.userData.ph = i * 0.9; p.drones.push(d); }
    p.hub = pivot(b, 0, 0.9, 0); box(p.hub, 0.24, 0.24, 0.24, 0, 0, 0, 0x3b4452); box(p.hub, 0.1, 0.1, 0.1, 0, 0.14, 0, 0x55f0ff, 0x2fb8d8);
  } else {
    const big = type === 'bastion' || type === 'titan' || type === 'halcon', k = type === 'halcon' ? 3.1 : type === 'titan' ? 2.6 : big ? 1.5 : type === 'sniper' ? 1.1 : 1;
    p.legL = pivot(b, -0.13 * k, 0.32 * k, 0); box(p.legL, 0.12 * k, 0.32 * k, 0.16 * k, 0, -0.16 * k, 0, 0x3b4452);
    p.legR = pivot(b, 0.13 * k, 0.32 * k, 0); box(p.legR, 0.12 * k, 0.32 * k, 0.16 * k, 0, -0.16 * k, 0, 0x3b4452);
    p.body = pivot(b, 0, 0.32 * k, 0); p.baseY = 0.32 * k;
    box(p.body, 0.44 * k, 0.3 * k, 0.34 * k, 0, 0.16 * k, 0, big ? 0x7a6a52 : 0x5d7a8c);
    box(p.body, 0.3 * k, 0.06 * k, 0.04, 0, 0.2 * k, 0.18 * k, big ? 0xff9a3c : 0x55f0ff, big ? 0xb04000 : 0x2fb8d8).userData.noFlash = true;
    box(p.body, 0.5 * k, 0.08 * k, 0.3 * k, 0, 0.33 * k, 0, 0x2b3038);
    if (type === 'halcon') {
      for (const sx of [-1, 1]) { box(p.body, 0.24, 0.5, 0.6, sx * 0.85, 0.5, 0, 0x2a3a5a); for (let i = 0; i < 3; i++) box(p.body, 0.08, 0.08, 0.06, sx * 0.85, 0.35 + i * 0.15, 0.31, 0xff6a2a, 0xff3a00); }
      box(p.body, 0.7, 0.35, 0.4, 0, 1.05, -0.05, 0xe0782f); box(p.body, 0.5, 0.1, 0.05, 0, 1.08, 0.16, 0x55f0ff, 0x2fb8d8);
      p.arm = pivot(p.body, 0, 0.4, 0.45); box(p.arm, 0.3, 0.3, 0.7, 0, 0, 0.2, 0x3b4452);
    } else if (type === 'titan') {
      for (const sx of [-1, 1]) { box(p.body, 0.3, 0.3, 0.9, sx * 0.75, 0.55, 0.2, 0x3b4452); box(p.body, 0.16, 0.16, 0.2, sx * 0.75, 0.55, 0.7, 0xff9a3c, 0xd05000); }
      box(p.body, 0.6, 0.3, 0.3, 0, 0.95, -0.1, 0x55606e); box(p.body, 0.4, 0.1, 0.05, 0, 0.98, 0.06, 0xff3a3a, 0xff1010);
      p.arm = pivot(p.body, 0, 0.3, 0.45); box(p.arm, 0.5, 0.5, 0.5, 0, 0, 0.1, 0x4a5566);
    } else if (big) { box(p.body, 0.1, 0.5, 0.56, -0.42, 0.14, 0.04, 0x9aa6b4); box(p.body, 0.1, 0.5, 0.56, 0.42, 0.14, 0.04, 0x9aa6b4); p.arm = pivot(p.body, 0, 0.2, 0.3); box(p.arm, 0.24, 0.24, 0.24, 0, 0, 0.1, 0x55606e); }
    else if (type === 'sniper') { p.arm = pivot(p.body, 0.2, 0.26, 0.05); box(p.arm, 0.07, 0.09, 0.9, 0, 0, 0.3, 0x262c36); box(p.arm, 0.1, 0.1, 0.2, 0, 0.09, 0.05, 0x55606e); p.muzzle = box(p.arm, 0.12, 0.12, 0.12, 0, 0, 0.78, 0xbfefff, 0x8fdfff); p.muzzle.visible = false; p.muzzle.userData.noFlash = true; }
    else { p.arm = pivot(p.body, 0.22, 0.2, 0.1); box(p.arm, 0.08, 0.1, 0.36, 0, 0, 0.12, 0x262c36); p.muzzle = box(p.arm, 0.12, 0.12, 0.12, 0, 0, 0.34, 0xfff2b0, 0xffd060); p.muzzle.visible = false; p.muzzle.userData.noFlash = true; }
  }
  p.sel = new THREE.Mesh(geom('RingGeometry', 0.42, 0.5, 20), new THREE.MeshBasicMaterial({ color: 0xf2c14e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
  p.sel.rotation.x = -Math.PI / 2; p.sel.position.y = 0.04; p.sel.visible = false; p.sel.userData.noFlash = true; g.add(p.sel);
  g.userData.parts = p; return bake(g);
}
// Upgrades show on the robot: it grows a little, gains antennas and armour with levels, and each speciality has its own kit.
const SPEC_COLOR = { asalto: 0xff4a4a, pesado: 0xff9a3c, perforante: 0x55c8ff, rafaga: 0xf2c14e, muralla: 0x9aa6b4, trituradora: 0xff6a2a, avispero: 0xf2c14e, helado: 0xaee9ff, coloso: 0xd0a060, tormenta: 0xc98bff, veloz: 0x55c8ff, soldador: 0xff8a2a };
export function robotLook(g, type, lvl = 1, spec = null) {
  const p = g.userData.parts; if (!p) return;
  if (p.look) { p.look.parent?.remove(p.look); p.look = null; }
  g.scale.setScalar(1 + Math.min(0.3, 0.03 * (lvl - 1)));
  const k = type === 'halcon' ? 3.1 : type === 'titan' ? 2.6 : type === 'bastion' ? 1.5 : type === 'sniper' ? 1.1 : 1;
  const host = p.body || p.hub || p.b, look = new THREE.Group(); host.add(look); p.look = look;
  const legged = !['mechanic', 'swarm', 'aegis'].includes(type), top = type === 'mechanic' ? 0.32 : legged ? 0.37 * k : 0.12, half = type === 'mechanic' ? 0.18 : legged ? 0.22 * k : 0.12;
  const accent = spec ? SPEC_COLOR[spec] || 0xf2c14e : lvl >= 10 ? 0xff6fd8 : 0x55f0ff;
  if (lvl >= 3) { box(look, 0.03, 0.26, 0.03, -half * 0.7, top + 0.13, -half * 0.5, 0x8796a8); box(look, 0.06, 0.06, 0.06, -half * 0.7, top + 0.27, -half * 0.5, accent, accent).userData.noFlash = true; }
  if (lvl >= 6) for (const sx of [-1, 1]) box(look, 0.1 * Math.max(1, k * 0.8), 0.1 * Math.max(1, k * 0.8), half * 1.3, sx * (half + 0.04), top - 0.06, 0, 0x55606e);
  if (lvl >= 10) for (let i = -1; i <= 1; i++) box(look, 0.05, 0.12 + (i ? 0 : 0.06), 0.05, i * half * 0.45, top + 0.08, half * 0.6, 0xff6fd8, 0xff2fa0).userData.noFlash = true;
  if (spec) box(look, half * 2.05, 0.05, half * 1.6, 0, top - 0.02, 0, accent, 0x101010);
  const z = half + 0.05;
  switch (spec) {
    case 'asalto': for (const sx of [-1, 1]) box(look, 0.06, 0.06, 0.4, sx * 0.08, top - 0.12, z + 0.15, 0x262c36); break;
    case 'pesado': box(look, 0.2, 0.2, 0.2, half + 0.1, top - 0.1, 0, 0x3b4452); box(look, 0.12, 0.12, 0.5, 0.06, top - 0.12, z + 0.2, 0x262c36); break;
    case 'perforante': box(look, 0.05, 0.05, 0.6, 0.2 * k, top - 0.1, z + 0.6, 0x55c8ff, 0x2a8fd0); box(look, 0.08, 0.08, 0.16, 0.2 * k, top + 0.02, z, 0x55c8ff, 0x2a8fd0); break;
    case 'rafaga': for (let i = -1; i <= 1; i++) box(look, 0.04, 0.04, 0.5, 0.2 * k + i * 0.06, top - 0.1, z + 0.35, 0xf2c14e, 0x6a4a00); break;
    case 'muralla': box(look, half * 2.4, 0.9 * k * 0.5, 0.08, 0, top * 0.5, z + 0.12, 0x9aa6b4); box(look, half * 2, 0.05, 0.09, 0, top * 0.5, z + 0.13, 0xf2c14e, 0x3a2a00); break;
    case 'trituradora': for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(look, 0.06, 0.06, 0.14, sx * half * 0.8, top - 0.25 + i * 0.1, z + 0.1, 0xff6a2a, 0xb04000); break;
    case 'avispero': { const ring = new THREE.Mesh(geom('TorusGeometry', 0.32, 0.03, 4, 16), mat(0xf2c14e, 0x6a4a00)); ring.rotation.x = Math.PI / 2; look.add(ring); break; }
    case 'helado': for (let i = 0; i < 4; i++) { const c = box(look, 0.07, 0.2, 0.07, Math.cos(i * 1.57) * 0.18, 0.1, Math.sin(i * 1.57) * 0.18, 0xaee9ff, 0x55c8ff); c.rotation.z = 0.4; c.userData.noFlash = true; } break;
    case 'coloso': for (const sx of [-1, 1]) box(look, 0.3, 0.5, 0.3, sx * half * 0.9, top + 0.25, -0.1, 0x7a6a52); break;
    case 'tormenta': for (const sx of [-1, 1]) { box(look, 0.05, 0.6, 0.05, sx * half * 0.6, top + 0.3, -0.2, 0x3b4452); box(look, 0.12, 0.12, 0.12, sx * half * 0.6, top + 0.62, -0.2, 0xc98bff, 0x8a40ff).userData.noFlash = true; } break;
    case 'veloz': box(look, 0.46, 0.04, 0.12, 0, top + 0.08, -half - 0.06, 0x55c8ff, 0x1a5080); for (const sx of [-1, 1]) box(look, 0.08, 0.08, 0.12, sx * 0.12, top - 0.18, -half - 0.08, 0xff8a2a, 0xff5000).userData.noFlash = true; break;
    case 'soldador': box(look, 0.16, 0.3, 0.16, 0, top + 0.05, -half - 0.08, 0x8a3a2a); box(look, 0.22, 0.14, 0.06, 0, top - 0.08, half + 0.03, 0x2b3038); box(look, 0.18, 0.04, 0.02, 0, top - 0.06, half + 0.07, 0xff8a2a, 0xff5000).userData.noFlash = true; break;
  }
  bake(look);
}
// What is left of a broken piece: a few heaps, turned any way (each one had its own shape before, and three hundred of them were six hundred draws).
const HEAPS = [];
export function wreck() {
  const k = Math.floor(Math.random() * 6); if (!HEAPS[k]) { const h = HEAPS[k] = new THREE.Group(); for (let i = 0; i < 6; i++) box(h, 0.18 + Math.random() * 0.22, 0.1 + Math.random() * 0.14, 0.18 + Math.random() * 0.22, (Math.random() - 0.5) * 0.66, 0.06 + (i > 3 ? 0.08 : 0), (Math.random() - 0.5) * 0.66, [0x2b3038, 0x4a5566, 0x39414e][i % 3]).rotation.set(Math.random() * 0.5, Math.random() * 3, Math.random() * 0.4); box(h, 0.05, 0.3, 0.05, 0.1, 0.16, -0.08, 0x6a7688).rotation.set(0.5, 0, 0.7); bake(h); }
  const g = HEAPS[k].clone(); g.rotation.y = Math.random() * 6.283; return g;
}
// Escarcha: four crystals for the whole station, turned any way (each tile made its own and they were a hundred and fifty draws).
const FROST = [];
export function frost() { const k = Math.floor(Math.random() * 4); if (!FROST[k]) FROST[k] = bake(decor('crystal')); return FROST[k].clone(); }
export function animateRobot(g, type, t, r) {
  const p = g.userData.parts, s = r.moving ? Math.sin(t * 12 + r.seed * 5) : 0;
  if (type === 'mechanic') { p.wheels.forEach(w => { if (r.moving) w.rotation.x += 0.3; }); p.arm.rotation.x = r.working ? Math.sin(t * 16) * 0.4 : -0.1; p.tool.visible = !r.working || Math.sin(t * 30) > 0; }
  else if (type === 'aegis') { p.hub.position.y = 1.3 + Math.sin(t * 3) * 0.1; p.ring.rotation.z = t * 3; p.ring.scale.setScalar(r.absorbing ? 1.6 : 1); }
  else if (type === 'swarm') { p.drones.forEach((d, i) => { const a = t * 3 + d.userData.ph; d.position.set(Math.cos(a) * 0.9, 1.1 + Math.sin(t * 5 + i) * 0.2, Math.sin(a) * 0.9); d.rotation.y = -a; }); p.hub.position.y = 0.9 + Math.sin(t * 2) * 0.1; }
  else {
    p.legL.rotation.x = s * 0.6; p.legR.rotation.x = -s * 0.6; p.body.position.y = p.baseY + Math.abs(s) * 0.03;
    if (type === 'bastion' || type === 'titan' || type === 'halcon') p.arm.position.z = r.attacking ? 0.3 + Math.abs(Math.sin(t * 10)) * 0.2 : 0.3;
  }
  if (p.muzzle) p.muzzle.visible = r.muzzleT > 0;
  p.sel.visible = Boolean(r.selected);
}

// ---------- Hatches, holes, scaffolding ----------
export function hatch(width, nx) {
  const g = new THREE.Group(), p = { panels: [] }, along = nx !== 0 ? 'z' : 'x';
  const put = (w, h, d, a, y, color, em = 0) => { const [sx, sz] = along === 'x' ? [w, d] : [d, w]; const [px, pz] = along === 'x' ? [a, 0] : [0, a]; return box(g, sx, h, sz, px, y, pz, color, em); };
  const half = width / 2;
  put(0.24, 1.15, 1.1, -half - 0.02, 0.57, 0x5d6b80); put(0.24, 1.15, 1.1, half + 0.02, 0.57, 0x5d6b80);
  put(width + 0.3, 0.18, 1.1, 0, 1.12, 0x3b4556);
  p.light = put(0.5, 0.08, 1.14, 0, 1.24, 0x501010); p.light.userData.noFlash = true;
  for (const side of [-1, 1]) {
    const panel = new THREE.Group(); g.add(panel);
    const w = half - 0.08, cx = side * (w / 2 + 0.04);
    const [sx, sz] = along === 'x' ? [w, 0.3] : [0.3, w], [px, pz] = along === 'x' ? [cx, 0] : [0, cx];
    box(panel, sx, 0.98, sz, px, 0.52, pz, 0x6a7484);
    for (let i = 0; i < 3; i++) { const [a, c] = along === 'x' ? [w * 0.9, 0.32] : [0.32, w * 0.9]; box(panel, a, 0.08, c, px, 0.2 + i * 0.3, pz, i % 2 ? 0xf2c14e : 0x1c2028, i % 2 ? 0x3a2a00 : 0); }
    panel.userData.side = side; p.panels.push(panel);
  }
  g.userData.parts = p; g.userData.along = along; return g;
}
export function setHatchState(g, hpFrac, broken, t) {
  const p = g.userData.parts, along = g.userData.along;
  p.panels.forEach(panel => {
    panel.visible = !broken;
    // Damage opens a small gap between the two leaves; they stay inside the wall.
    panel.position[along] = panel.userData.side * (1 - hpFrac) * 0.1;
  });
}
export function hole() {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) box(g, 0.2 + Math.random() * 0.3, 0.1 + Math.random() * 0.5, 0.2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.8, Math.random() * 0.4, (Math.random() - 0.5) * 0.8, i % 3 ? 0x3a4456 : 0xff7a2a, i % 3 ? 0 : 0xb04000).rotation.y = Math.random() * 3;
  box(g, 0.9, 0.06, 0.9, 0, 0.02, 0, 0x08060a);
  return g;
}
export function scaffold() {
  const g = new THREE.Group(), c = 0xf2c14e;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, 1.0, 0.05, sx * 0.42, 0.5, sz * 0.42, c, 0x3a2a00);
  for (const y of [0.1, 1.0]) { box(g, 0.9, 0.05, 0.05, 0, y, 0.42, c, 0x3a2a00); box(g, 0.9, 0.05, 0.05, 0, y, -0.42, c, 0x3a2a00); box(g, 0.05, 0.05, 0.9, 0.42, y, 0, c, 0x3a2a00); box(g, 0.05, 0.05, 0.9, -0.42, y, 0, c, 0x3a2a00); }
  g.traverse(o => { if (o.isMesh) o.userData.noFlash = true; });
  return g;
}

// ---------- Floor textures and light pools (drawn once on a canvas) ----------
function canvasTexture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const textures = {};
export function floorTexture(kind) {
  if (textures[kind]) return textures[kind];
  textures[kind] = canvasTexture(64, (g, n) => {
    const rnd = (a, b) => a + Math.random() * (b - a);
    g.fillStyle = '#c8ccd4'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) { const v = rnd(185, 215) | 0; g.fillStyle = `rgb(${v},${v + 3},${v + 8})`; g.fillRect(rnd(0, n) | 0, rnd(0, n) | 0, 2, 2); }
    if (kind === 'grate') {
      g.fillStyle = '#8a909c'; for (let i = 4; i < n; i += 8) g.fillRect(2, i, n - 4, 3);
      g.fillStyle = '#5a606c'; for (let i = 6; i < n; i += 8) g.fillRect(2, i, n - 4, 1);
    } else {
      g.fillStyle = '#e6e9ef'; g.fillRect(3, 3, n - 6, 2); g.fillRect(3, 3, 2, n - 6);
      g.fillStyle = '#9097a4'; g.fillRect(3, n - 5, n - 6, 2); g.fillRect(n - 5, 3, 2, n - 6);
      g.fillStyle = '#7d8492'; for (const [x, y] of [[8, 8], [n - 10, 8], [8, n - 10], [n - 10, n - 10]]) g.fillRect(x, y, 3, 3);
      if (kind === 'hazard') { g.save(); g.beginPath(); g.rect(0, n - 14, n, 10); g.clip(); for (let x = -16; x < n + 16; x += 12) { g.fillStyle = '#e8b030'; g.beginPath(); g.moveTo(x, n); g.lineTo(x + 6, n); g.lineTo(x + 16, n - 16); g.lineTo(x + 10, n - 16); g.fill(); } g.restore(); }
    }
    g.fillStyle = '#414959'; g.fillRect(0,0,n,2); g.fillRect(0,0,2,n);
    if (kind==='plate') {
      g.strokeStyle='#a5afbe';g.lineWidth=1.5;
      g.beginPath();g.moveTo(6,18);g.lineTo(18,6);g.lineTo(47,6);g.lineTo(57,16);g.stroke();
      g.fillStyle='#8493a3';g.fillRect(20,54,24,3);
      g.fillStyle='#565f6e';for (let x=22;x<44;x+=5) g.fillRect(x,54,2,3);
    } else if (kind==='grate') {
      g.fillStyle='#e2f4ff';g.fillRect(4,2,3,60);g.fillRect(57,2,3,60);
    }
  });
  return textures[kind];
}
export function lightTexture() {
  if (textures.light) return textures.light;
  textures.light = canvasTexture(64, (g, n) => { const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); });
  return textures.light;
}
// `same`: there are many like it and nobody changes its brightness (lamps, the glow of a high level): they share material and go in one draw.
const pools = new Map();
export function lightPool(color, radius, opacity = 0.55, same = false) {
  const k = `${color}|${opacity}`; let mt = same && pools.get(k);
  if (!mt) { mt = new THREE.MeshBasicMaterial({ map: lightTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }); if (same) { mt.userData.shared = true; pools.set(k, mt); } }
  const m = new THREE.Mesh(geom('PlaneGeometry', radius * 2, radius * 2), mt);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.userData.noFlash = true; return m;
}

// ---------- Scenery ----------
// `w`, `d` = footprint in tiles for multi-tile pieces (shuttle, rig, conveyor). Everything is baked.
export function decor(kind, w = 1, d = 1) {
  const g = new THREE.Group(), r = () => Math.random();
  if (kind === 'console') {
    box(g, 0.8, 0.5, 0.5, 0, 0.25, 0, 0x2f3644); box(g, 0.7, 0.32, 0.05, 0, 0.62, -0.1, 0x55f0ff, 0x1f8aa0).rotation.x = -0.3;
    for (let i = 0; i < 4; i++) box(g, 0.08, 0.04, 0.08, -0.25 + i * 0.16, 0.52, 0.12, [0xff4a4a, 0xf2c14e, 0x6dff9c, 0x55f0ff][i], 0x404040);
  } else if (kind === 'crate' || kind === 'crates') {
    const n = kind === 'crates' ? 3 : 1;
    for (let i = 0; i < n; i++) { const s = 0.55 + r() * 0.2, x = (i % 2) * 0.35 - 0.15, y = i === 2 ? 0.62 : s / 2, z = i === 1 ? 0.2 : -0.1; box(g, s, s, s, x, y, z, [0x6a5a3a, 0x5a6a4a, 0x4a5a6a][i % 3]).rotation.y = r() * 0.4; box(g, s + 0.02, 0.06, s + 0.02, x, y + s / 2 - 0.08, z, 0xf2c14e, 0x3a2a00).rotation.y = r() * 0.4; }
  } else if (kind === 'barrels') {
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(geom('CylinderGeometry', 0.2, 0.2, 0.6, 8), mat([0xb03a2a, 0x3a6ab0, 0xb08a2a][i])); b.position.set((i - 1) * 0.3, 0.3, (i % 2) * 0.2 - 0.1); g.add(b); box(g, 0.42, 0.04, 0.42, (i - 1) * 0.3, 0.5, (i % 2) * 0.2 - 0.1, 0x2b3038); }
  } else if (kind === 'shuttle') {
    const L = w * 0.95, W = d * 0.95;
    box(g, L * 0.8, 0.5, W * 0.7, 0, 0.55, 0, 0xc8ccd4); box(g, L * 0.5, 0.35, W * 0.5, -L * 0.1, 0.95, 0, 0xa8b0bc);
    box(g, L * 0.25, 0.25, W * 0.45, L * 0.38, 0.7, 0, 0x55c8ff, 0x1f6fb0); box(g, L * 0.2, 0.08, W * 1.1, -L * 0.15, 0.6, 0, 0x8a929e);
    for (const sz of [-1, 1]) { box(g, 0.3, 0.3, 0.3, -L * 0.42, 0.5, sz * W * 0.25, 0x3b4452); box(g, 0.12, 0.2, 0.2, -L * 0.48, 0.5, sz * W * 0.25, 0xff9a3c, 0xd05000); box(g, 0.1, 0.4, 0.1, L * 0.2, 0.2, sz * W * 0.3, 0x3b4452); }
    box(g, L * 0.7, 0.04, 0.06, 0, 0.82, W * 0.36, 0xf2c14e, 0x6a4a00); box(g, L * 0.7, 0.04, 0.06, 0, 0.82, -W * 0.36, 0xf2c14e, 0x6a4a00);
  } else if (kind === 'bench' || kind === 'parts') {
    box(g, 0.9, 0.08, 0.6, 0, 0.5, 0, 0x6a5a4a); for (const sx of [-1, 1]) box(g, 0.08, 0.5, 0.5, sx * 0.4, 0.25, 0, 0x3b4452);
    if (kind === 'bench') { box(g, 0.2, 0.15, 0.2, -0.2, 0.62, 0, 0xd0702a); box(g, 0.06, 0.3, 0.06, 0.2, 0.7, 0, 0x8796a8); box(g, 0.08, 0.08, 0.08, 0.2, 0.88, 0, 0xffe27a, 0xffb020); }
    else for (let i = 0; i < 5; i++) box(g, 0.12 + r() * 0.1, 0.1, 0.12, -0.3 + r() * 0.6, 0.59, -0.2 + r() * 0.4, 0x5a606c);
  } else if (kind === 'junk' || kind === 'tires' || kind === 'wreck') {
    if (kind === 'tires') for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(geom('TorusGeometry', 0.25, 0.09, 4, 10), mat(0x1c1e22)); t.rotation.x = Math.PI / 2; t.position.set(0, 0.09 + i * 0.17, 0); g.add(t); }
    else if (kind === 'wreck') { box(g, 0.6, 0.4, 0.5, 0, 0.2, 0, 0x5d7a8c).rotation.z = 0.4; box(g, 0.3, 0.3, 0.3, 0.3, 0.15, 0.2, 0x3b4452).rotation.y = 0.7; box(g, 0.25, 0.05, 0.04, -0.1, 0.42, 0.26, 0x55f0ff, 0x0a3a48); }
    else for (let i = 0; i < 8; i++) box(g, 0.2 + r() * 0.3, 0.1 + r() * 0.35, 0.2 + r() * 0.3, (r() - 0.5) * 0.7, r() * 0.35, (r() - 0.5) * 0.7, [0x5a5048, 0x6a6058, 0x4a5566, 0x7a4a2a][i % 4]).rotation.set(r(), r() * 3, r());
  } else if (kind === 'tube') {
    box(g, 0.6, 0.15, 0.6, 0, 0.07, 0, 0x2b3038); box(g, 0.6, 0.1, 0.6, 0, 1.3, 0, 0x2b3038);
    const glass = new THREE.Mesh(geom('CylinderGeometry', 0.26, 0.26, 1.1, 10), mat(0x9fffd8, 0x104a30, 0.35)); glass.position.y = 0.7; g.add(glass);
    shape(g, OCTA, [0.15, 0.3, 0.15], 0, 0.7, 0, 0xff6fd8, 0xb0108c);
  } else if (kind === 'bed') {
    box(g, 0.95, 0.3, 0.8, 0, 0.15, 0, 0x4a3a2a); box(g, 0.9, 0.05, 0.75, 0, 0.31, 0, 0x2a1e14);
    for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.2; box(g, 0.05, 0.3 + r() * 0.3, 0.05, x, 0.45, (r() - 0.5) * 0.4, 0x3f8a4c); box(g, 0.14, 0.1, 0.14, x, 0.65 + r() * 0.2, (r() - 0.5) * 0.4, [0x6dff9c, 0x9fffd8, 0xd7ff5a][i % 3], 0x20a040); }
  } else if (kind === 'pod') {
    shape(g, geom('IcosahedronGeometry', 1, 0), [0.4, 0.5, 0.4], 0, 0.45, 0, 0x3a4a3a); box(g, 0.2, 0.2, 0.05, 0, 0.55, 0.36, 0x6dff9c, 0x20a040);
  } else if (kind === 'vat') {
    const v = new THREE.Mesh(geom('CylinderGeometry', 0.42, 0.38, 0.9, 10), mat(0x6c5a3e)); v.position.y = 0.45; g.add(v);
    box(g, 0.6, 0.05, 0.6, 0, 0.92, 0, 0xff8a2a, 0xff5a00); box(g, 0.08, 1.2, 0.08, 0.4, 0.6, 0.3, 0x4a5568);
  } else if (kind === 'ore') {
    for (let i = 0; i < 6; i++) shape(g, OCTA, [0.12 + r() * 0.1, 0.25 + r() * 0.3, 0.12 + r() * 0.1], (r() - 0.5) * 0.6, 0.2, (r() - 0.5) * 0.6, i % 2 ? 0xb07aff : 0x9ff6ff, i % 2 ? 0x5a2aa0 : 0x2a8fb0);
    box(g, 0.8, 0.12, 0.8, 0, 0.06, 0, 0x3a3440);
  } else if (kind === 'rig') {
    const L = w * 0.9, W = d * 0.9;
    box(g, L, 0.3, W, 0, 0.15, 0, 0x3b4452); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.12, 1.8, 0.12, sx * L * 0.4, 1.05, sz * W * 0.4, 0xd0a02a);
    box(g, L * 0.9, 0.12, W * 0.9, 0, 1.9, 0, 0xd0a02a); box(g, 0.3, 1.5, 0.3, 0, 0.9, 0, 0x8a929e); box(g, 0.4, 0.3, 0.4, 0, 0.3, 0, 0xff7a2a, 0xb04000);
  } else if (kind === 'crystal') {
    for (let i = 0; i < 4; i++) shape(g, OCTA, [0.14 + r() * 0.1, 0.4 + r() * 0.5, 0.14 + r() * 0.1], (r() - 0.5) * 0.6, 0.35, (r() - 0.5) * 0.6, 0x9ff6ff, 0x1a6a8a).rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
    box(g, 0.9, 0.06, 0.9, 0, 0.03, 0, 0x2a4a5a);
  } else if (kind === 'antenna') {
    box(g, 0.6, 0.2, 0.6, 0, 0.1, 0, 0x3b4452); box(g, 0.08, 1.6, 0.08, 0, 0.9, 0, 0x8796a8);
    for (let i = 0; i < 3; i++) box(g, 0.5 - i * 0.12, 0.04, 0.04, 0, 0.8 + i * 0.35, 0, 0x8796a8);
    box(g, 0.1, 0.1, 0.1, 0, 1.75, 0, 0xff3a3a, 0xff1010);
  } else if (kind === 'beacon') {
    box(g, 0.4, 0.2, 0.4, 0, 0.1, 0, 0x2b3038); box(g, 0.14, 0.5, 0.14, 0, 0.45, 0, 0x55606e); box(g, 0.24, 0.16, 0.24, 0, 0.78, 0, 0x55c8ff, 0x2a8fd0);
  } else if (kind === 'conveyor') {
    const L = w * 0.98;
    box(g, L, 0.3, 0.7, 0, 0.3, 0, 0x2b3038); box(g, L, 0.05, 0.6, 0, 0.47, 0, 0x1c1e22);
    for (let i = 0; i < w * 2; i++) shape(g, OCTA, [0.12, 0.16, 0.12], -L / 2 + 0.25 + i * 0.5, 0.58, 0, 0xb07aff, 0x5a2aa0);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return bake(g);
}
// Small wall-mounted details (pipes, signs, lights) so the walls are not plain.
export function wallDetail(kind, trim) {
  const g = new THREE.Group();
  if (kind === 'pipe') { box(g, 1, 0.08, 0.08, 0, 0.75, 0, 0x6a7080); box(g, 1, 0.06, 0.06, 0, 0.55, 0.02, 0x8a5a3a); }
  else if (kind === 'light') { box(g, 0.3, 0.12, 0.05, 0, 0.85, 0, trim, trim); }
  else if (kind === 'vent') { box(g, 0.5, 0.35, 0.04, 0, 0.5, 0, 0x2a3040); for (let i = 0; i < 3; i++) box(g, 0.44, 0.04, 0.05, 0, 0.4 + i * 0.1, 0.01, 0x1a1e28); }
  return bake(g);
}

// ---------- Fleet: dropship, cruiser, supply pod, rift ----------
export function dropship() {
  const g = new THREE.Group(), b = pivot(g, 0, 0, 0), p = { b, engines: [] };
  box(b, 1.6, 0.6, 3.0, 0, 0, 0, 0x8a96a6); box(b, 1.2, 0.4, 1.6, 0, 0.45, -0.3, 0x6d7d91); box(b, 0.9, 0.3, 0.6, 0, 0.3, 1.4, 0x55c8ff, 0x1a5a8a);
  box(b, 3.4, 0.12, 0.9, 0, 0.05, -0.4, 0x5d6b80); box(b, 1.7, 0.06, 0.1, 0, 0.32, 0.5, 0xe0782f, 0x6a2a00);
  for (const sx of [-1.55, 1.55]) { const e = box(b, 0.4, 0.4, 0.6, sx, 0, -0.5, 0x3b4452); const f = box(b, 0.3, 0.3, 0.1, sx, 0, -0.85, 0x9ff6ff, 0x55c8ff); f.userData.noFlash = true; p.engines.push(f); }
  p.ramp = pivot(b, 0, -0.3, -1.5); box(p.ramp, 1.0, 0.08, 0.8, 0, 0, -0.4, 0x5d6b80);
  g.userData.parts = p; return bake(g);
}
// The raid frigate another player sends: a red-and-black gunship whose cargo you can see on it (bomb racks under the wings, a
// boarding pod, turrets on deck, the EMP dish, frenzy tanks, armour plates). The outer group stands on the ground; the ship
// itself hangs from `b`, so the engine animates its height, the bay doors, the claws and the ramp.
export function frigateShip(cargo = {}) {
  const g = new THREE.Group(), b = pivot(g, 0, 3, 0), p = { b, custom: true, engines: [], doors: [], claws: [], bombs: [], pods: [], tanks: [], lights: [] };
  const L = id => Math.max(0, Math.round(cargo[id] || 0));
  box(b, 2.0, 0.7, 4.4, 0, 0, 0, 0x3a1418); box(b, 1.4, 0.4, 3.0, 0, 0.5, -0.2, 0x5a1e24); box(b, 1.2, 0.5, 1.0, 0, -0.05, 2.6, 0x2a0e12);
  box(b, 0.8, 0.12, 0.7, 0, 0.12, 3.15, 0x1a0a0c); box(b, 0.8, 0.25, 0.6, 0, 0.78, 1.4, 0xff4a4a, 0x801010);
  box(b, 4.6, 0.12, 1.4, 0, 0.05, -0.5, 0x2b1216); box(b, 2.06, 0.08, 0.3, 0, 0.38, 1.0, 0xf2c14e, 0x3a2a00);
  for (const sx of [-2.25, 2.25]) p.lights.push(box(b, 0.15, 0.15, 0.3, sx, 0.12, -0.5, 0xff3030, 0xff1010));
  for (const sx of [-0.7, 0, 0.7]) { box(b, 0.5, 0.5, 0.4, sx, 0.05, -2.35, 0x1e1e24); const f = box(b, 0.42, 0.42, 0.1, sx, 0.05, -2.58, 0xffb060, 0xff5a1a); f.userData.noFlash = true; p.engines.push(f); }
  // Bay doors in the belly and the boarding ramp at the back
  for (const sx of [-1, 1]) { const d = pivot(b, sx * 0.62, -0.36, 0.2); box(d, 0.6, 0.07, 2.0, -sx * 0.3, 0, 0, 0x4a1a20); d.userData.side = sx; p.doors.push(d); }
  p.ramp = pivot(b, 0, -0.3, -1.9); box(p.ramp, 1.0, 0.08, 1.3, 0, 0, -0.62, 0x4a4f58); box(p.ramp, 1.0, 0.1, 0.1, 0, 0.04, -1.25, 0xf2c14e, 0x3a2a00);
  // Docking claws
  for (const [sx, sz] of [[-0.9, 1.5], [0.9, 1.5], [-0.9, -1.4], [0.9, -1.4]]) { const c = pivot(b, sx, -0.3, sz); box(c, 0.16, 1.0, 0.16, 0, -0.5, 0, 0x2b3038); box(c, 0.36, 0.1, 0.36, 0, -1.0, 0, 0xff4a4a, 0x601010); c.userData.side = Math.sign(sx); p.claws.push(c); }
  // Armour: one plate per level on each side, up to four
  for (let i = 0; i < Math.min(4, L('hull')); i++) for (const sx of [-1, 1]) box(b, 0.1, 0.55, 3.4 - i * 0.4, sx * (1.06 + i * 0.1), 0.05, 0, i % 2 ? 0x5a606c : 0x4a4f58);
  // Bomb racks under the wings
  const nb = Math.min(8, L('bombs') * 2);
  for (let i = 0; i < nb; i++) { const sx = (i % 2 ? 1 : -1) * (1.25 + Math.floor(i / 2) * 0.28), m = box(b, 0.2, 0.2, 0.7, sx, -0.15, -0.4, 0x2b3038); m.userData.keep = true; const tip = box(m, 1, 1, 0.18, 0, 0, 0.55, 0xff4a4a, 0x801010); tip.userData.keep = true; p.bombs.push(m); }
  // Boarding pod with a pirate flag
  if (L('raiders')) { box(b, 1.0, 0.5, 1.4, 0, 0.95, -0.7, 0x6a2a2a); for (const sx of [-0.51, 0.51]) box(b, 0.04, 0.16, 0.9, sx, 1.0, -0.7, 0xffb060, 0xa04010); box(b, 0.05, 0.9, 0.05, 0.3, 1.6, -1.3, 0x8796a8); p.flag = box(b, 0.04, 0.35, 0.55, 0.3, 1.85, -1.58, 0x111111); box(b, 0.05, 0.12, 0.12, 0.3, 1.86, -1.55, 0xffffff); }
  // Turret pods on deck
  for (let i = 0; i < Math.min(4, L('sentries')); i++) { const q = pivot(b, (i % 2 ? 0.45 : -0.45), 0.8, 0.7 - Math.floor(i / 2) * 0.7 - (L('raiders') ? 0.9 : 0)); box(q, 0.4, 0.25, 0.4, 0, 0, 0, 0x55606e); box(q, 0.1, 0.1, 0.45, 0, 0.12, 0.25, 0x2b3038); box(q, 0.12, 0.08, 0.12, 0, 0.18, 0, 0xff4a4a, 0x801010); p.pods.push(q); }
  // EMP dish
  if (L('emp')) { box(b, 0.12, 0.6, 0.12, 0, 0.95, 0.5, 0x8796a8); p.orb = shape(b, OCTA, 0.28, 0, 1.35, 0.5, 0xb07aff, 0x7a40ff); p.orb.userData.noFlash = true; box(b, 0.8, 0.06, 0.8, 0, 1.15, 0.5, 0x5d6b80); }
  // Frenzy tanks
  if (L('frenzy')) for (const sx of [-1, 1]) { const tk = box(b, 0.34, 0.34, 1.1, sx * 0.85, 0.55, -1.4, 0xff2040, 0xa00020); tk.userData.noFlash = true; p.tanks.push(tk); }
  g.userData.parts = p; return bake(g);
}
export function animateFrigate(g, t, open = 0) {
  const p = g.userData.parts; if (!p?.custom) return;
  p.engines.forEach(e => e.scale.setScalar(0.85 + Math.random() * 0.35));
  p.doors.forEach(d => { d.rotation.z = -d.userData.side * open * 1.3; });
  p.lights.forEach((l, i) => { l.visible = Math.sin(t * 6 + i * 3) > -0.2; });
  if (p.orb) { p.orb.rotation.y = t * 3; p.orb.scale.setScalar(0.28 * (1 + Math.sin(t * 8) * 0.15 * (0.5 + open))); }
  p.tanks.forEach((k, i) => { k.scale.y = (k.userData.s0y ??= k.scale.y) * (1 + Math.sin(t * 5 + i) * 0.06); });
  if (p.flag) p.flag.rotation.y = Math.sin(t * 4) * 0.3;
}
export function cruiser() {
  const g = new THREE.Group();
  box(g, 6, 1.6, 22, 0, 0, 0, 0x5d6b80); box(g, 4, 1.2, 10, 0, 1.2, -3, 0x6d7d91); box(g, 2, 1, 3, 0, 2.2, -5, 0x8796a8);
  for (let i = 0; i < 6; i++) box(g, 1.2, 0.6, 0.6, (i % 2 ? 1 : -1) * 3.2, 0.2, -8 + i * 3, 0x3b4452);
  for (const sx of [-2, 0, 2]) box(g, 1.2, 1.2, 0.4, sx, 0, -11.2, 0x9ff6ff, 0x55c8ff);
  box(g, 6.2, 0.2, 0.4, 0, 0.9, 6, 0xe0782f, 0x6a2a00);
  return bake(g);
}
export function supplyPod() {
  const g = new THREE.Group();
  box(g, 0.9, 0.9, 0.9, 0, 0.45, 0, 0x6a7484); box(g, 0.95, 0.12, 0.95, 0, 0.92, 0, 0xf2c14e, 0x3a2a00); box(g, 0.3, 0.3, 0.05, 0, 0.5, 0.46, 0x6dff9c, 0x20a040);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.1, 0.3, 0.1, sx * 0.4, 0.1, sz * 0.4, 0x2b3038);
  return bake(g);
}
export function rift() {
  const g = new THREE.Group(), p = {};
  p.ring = new THREE.Mesh(geom('TorusGeometry', 0.9, 0.12, 6, 24), mat(0xff3aff, 0xb010d0)); p.ring.rotation.x = Math.PI / 2; p.ring.position.y = 0.1; g.add(p.ring);
  p.core = new THREE.Mesh(geom('CircleGeometry', 0.85, 24), new THREE.MeshBasicMaterial({ color: 0x0a0010 })); p.core.rotation.x = -Math.PI / 2; p.core.position.y = 0.05; g.add(p.core);
  g.userData.parts = p; return g;
}
