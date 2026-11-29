// Voxel models for DERIVA. Everything is built from a few shared geometries with flat-shaded materials;
// the engine renders at low resolution so it reads as pixel art in 3D. Animations are procedural (see animate*).
import * as THREE from '../vendor/three.module.min.js';

export const BOX = new THREE.BoxGeometry(1, 1, 1);
const OCTA = new THREE.OctahedronGeometry(1, 0);
const ICO = new THREE.IcosahedronGeometry(1, 0);
const mats = new Map();
export const WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff });
export function mat(color, emissive = 0, opacity = 1, intensity = 1) {
  const key = `${color}|${emissive}|${opacity}|${intensity}`;
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: intensity, flatShading: true,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
  }
  return mats.get(key);
}
export function box(parent, w, h, d, x, y, z, color, emissive = 0, opacity = 1) {
  const m = new THREE.Mesh(BOX, mat(color, emissive, opacity));
  m.scale.set(w, h, d); m.position.set(x, y, z);
  m.castShadow = opacity >= 1; m.receiveShadow = true;
  parent.add(m); return m;
}
function shape(parent, geo, s, x, y, z, color, emissive = 0, opacity = 1) {
  const m = new THREE.Mesh(geo, mat(color, emissive, opacity));
  if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s);
  m.position.set(x, y, z); m.castShadow = opacity >= 1; parent.add(m); return m;
}
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// Swap every mesh to white for a frame or two when hit.
export function flash(group, on) {
  group.traverse(o => {
    if (!o.isMesh || o.userData.noFlash) return;
    if (on) { if (!o.userData.base) o.userData.base = o.material; o.material = WHITE; }
    else if (o.userData.base) { o.material = o.userData.base; }
  });
}

// ---------- Player: space marine ----------
export function marine() {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), p = {};
  p.legL = pivot(body, -0.1, 0.38, 0); box(p.legL, 0.14, 0.36, 0.17, 0, -0.18, 0, 0x2f3846);
  box(p.legL, 0.16, 0.08, 0.22, 0, -0.34, 0.03, 0x1c222b);
  p.legR = pivot(body, 0.1, 0.38, 0); box(p.legR, 0.14, 0.36, 0.17, 0, -0.18, 0, 0x2f3846);
  box(p.legR, 0.16, 0.08, 0.22, 0, -0.34, 0.03, 0x1c222b);
  p.torso = pivot(body, 0, 0.38, 0);
  box(p.torso, 0.4, 0.34, 0.26, 0, 0.18, 0, 0x6d7d91);
  box(p.torso, 0.3, 0.1, 0.04, 0, 0.24, 0.14, 0xe0782f, 0x6a2a00);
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
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 0.34, 8), mat(0x49e0d0, 0x138a80, 0.82));
  b.add(bell); p.bell = bell;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.28, 0.16, 8), mat(0x49e0d0, 0x138a80, 0.82));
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
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 6), mat(0xc9c2b8, 0x302010)); cone.rotation.x = Math.PI / 2; cone.position.z = 0.3; cone.castShadow = true; p.bit.add(cone);
  for (let i = 0; i < 3; i++) box(p.bit, 0.04, 0.3, 0.04, Math.cos(i * 2.1) * 0.14, Math.sin(i * 2.1) * 0.14, 0.25, 0x8a8076).rotation.z = i * 2.1;
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const l = pivot(b, sx * 0.36, -0.12, 0.2 - i * 0.3); box(l, 0.3, 0.07, 0.07, sx * 0.14, -0.05, 0, 0x2a1c12).rotation.z = sx * -0.5; l.userData.ph = i * 2 + (sx > 0 ? 1 : 0); p.legs.push(l); }
  g.userData.parts = p; return g;
}
export function eliteAura(g, radius) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.9, radius * 1.15, 16), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.userData.noFlash = true; g.add(ring);
}
export function enemy(type) {
  switch (type) {
    case 'stalker': return stalker();
    case 'drill': return drill();
    case 'moth': return moth();
    case 'brood': return moth(0.55, 0xff7ad6);
    case 'roller': return roller();
    case 'jelly': return jelly();
    case 'glutton': return glutton();
    case 'weaver': return weaver();
    case 'herald': return herald();
  }
  return moth();
}
export function animateEnemy(g, type, t, e) {
  const p = g.userData.parts;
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
  } else if (type === 'herald') {
    p.ring.rotation.y = t * 0.8; p.core.rotation.y = -t * 0.4;
    p.shards.forEach((s, i) => { s.rotation.y = t * 2 + i; s.position.y = Math.sin(t * 2 + i) * 0.3; });
    p.b.position.y = 2.2 + Math.sin(t * 1.3) * 0.2;
    p.eye.scale.y = Math.sin(t * 0.7) > 0.97 ? 0.15 : 1;
  }
}

// ---------- Structures ----------
function base(g, color = 0x3a4452) {
  box(g, 0.86, 0.16, 0.86, 0, 0.08, 0, color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.16, 0.05, 0.16, sx * 0.35, 0.18, sz * 0.35, 0xf2c14e, 0x3a2a00);
}
function pips(g, n) {
  const p = new THREE.Group();
  for (let i = 0; i < 6; i++) { const m = box(p, 0.07, 0.05, 0.07, -0.25 + i * 0.1, 0.18, 0.44, 0x55f0ff, 0x2fb8d8); m.visible = i < n; m.userData.noFlash = true; }
  g.add(p); return p;
}
export function structure(type, level = 1) {
  const g = new THREE.Group(), p = {};
  if (type === 'wall') {
    box(g, 0.92, 0.7, 0.92, 0, 0.35, 0, 0x59626e);
    box(g, 0.94, 0.08, 0.94, 0, 0.72, 0, 0xf2c14e, 0x3a2a00);
    for (const z of [-0.47, 0.47]) for (let i = 0; i < 3; i++) box(g, 0.12, 0.5, 0.02, -0.3 + i * 0.3, 0.35, z, 0x2b3038).rotation.z = 0.6;
  } else if (type === 'pulse') {
    base(g); box(g, 0.34, 0.3, 0.34, 0, 0.32, 0, 0x4a5566);
    p.head = pivot(g, 0, 0.56, 0);
    box(p.head, 0.44, 0.26, 0.46, 0, 0, 0, 0x7d8b9c); box(p.head, 0.3, 0.08, 0.3, 0, 0.16, -0.04, 0x5d6b7c);
    for (const x of [-0.1, 0.1]) { box(p.head, 0.07, 0.07, 0.42, x, 0.02, 0.36, 0x262c36); box(p.head, 0.08, 0.08, 0.04, x, 0.02, 0.58, 0x55f0ff, 0x2fb8d8).userData.noFlash = true; }
    box(p.head, 0.1, 0.06, 0.02, 0, 0.06, 0.24, 0xff4a4a, 0xff2020).userData.noFlash = true;
  } else if (type === 'arc') {
    base(g, 0x3a3444);
    for (let i = 0; i < 4; i++) box(g, 0.36 - i * 0.04, 0.14, 0.36 - i * 0.04, 0, 0.26 + i * 0.16, 0, i % 2 ? 0x2b2633 : 0xc77b3a, i % 2 ? 0 : 0x4a2000);
    p.head = pivot(g, 0, 1.0, 0);
    p.orb = shape(p.head, ICO, 0.17, 0, 0, 0, 0xd9ccff, 0x9a7aff); p.orb.userData.noFlash = true;
    p.sparks = pivot(p.head, 0, 0, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; box(p.sparks, 0.05, 0.05, 0.05, Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28, 0xffffff, 0xc0b0ff).userData.noFlash = true; }
  } else if (type === 'flame') {
    base(g, 0x4a3a30);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 8), mat(0xb0402a)); tank.position.set(-0.16, 0.4, -0.14); tank.castShadow = true; g.add(tank);
    p.head = pivot(g, 0, 0.5, 0);
    box(p.head, 0.34, 0.24, 0.4, 0, 0, 0, 0x6b5a4a); box(p.head, 0.12, 0.12, 0.42, 0, 0.02, 0.36, 0x262c36);
    p.pilot = box(p.head, 0.08, 0.08, 0.05, 0, 0.02, 0.58, 0x6ab0ff, 0x2a70ff); p.pilot.userData.noFlash = true;
  } else if (type === 'mortar') {
    base(g, 0x3a4048); box(g, 0.5, 0.2, 0.5, 0, 0.26, 0, 0x55606e);
    p.head = pivot(g, 0, 0.4, 0);
    const barrel = pivot(p.head, 0, 0.05, 0); barrel.rotation.x = -0.75;
    box(barrel, 0.22, 0.22, 0.62, 0, 0, 0.22, 0x2b3038); box(barrel, 0.26, 0.26, 0.08, 0, 0, 0.52, 0x8a96a6);
    box(p.head, 0.1, 0.2, 0.1, -0.2, 0, -0.1, 0xf2c14e, 0x3a2a00);
  } else if (type === 'cryo') {
    base(g, 0x34465a);
    box(g, 0.24, 0.36, 0.24, 0, 0.34, 0, 0x6c8aa6);
    p.head = pivot(g, 0, 0.6, 0);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.14, 0.14, 8), mat(0xaee9ff, 0x2a7ab0));
    dish.castShadow = true; p.head.add(dish);
    p.core = box(p.head, 0.12, 0.2, 0.12, 0, 0.14, 0, 0xffffff, 0x9ae6ff); p.core.userData.noFlash = true;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; box(g, 0.08, 0.24, 0.08, Math.cos(a) * 0.32, 0.3, Math.sin(a) * 0.32, 0xcff4ff, 0x4ab0e0).rotation.z = 0.3; }
  }
  if (type !== 'wall') p.pips = pips(g, level);
  g.userData.parts = p; return g;
}
export function setLevel(g, level) { g.userData.parts.pips?.children.forEach((m, i) => { m.visible = i < level; }); }
export function animateStructure(g, type, t, s) {
  const p = g.userData.parts;
  if (type === 'arc') { p.sparks.rotation.y = t * 4; p.orb.scale.setScalar(0.17 + Math.sin(t * 9) * 0.02 + (s.fired > 0 ? 0.06 : 0)); }
  if (type === 'cryo') p.core.scale.y = 1 + Math.sin(t * 5) * 0.2;
  if (type === 'flame') p.pilot.scale.setScalar(1 + Math.sin(t * 20) * 0.3);
  if (p.head && type === 'pulse') p.head.position.z = s.fired > 0 ? -0.05 : 0;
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
  p.column = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.0, 8), mat(0x6ffff0, 0x1fc0a8)); p.column.position.y = 1.3; g.add(p.column);
  box(g, 1.1, 0.24, 1.1, 0, 0.42, 0, 0x3a4452); box(g, 0.9, 0.2, 0.9, 0, 2.35, 0, 0x3a4452);
  p.rings = [];
  for (let i = 0; i < 2; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.85 + i * 0.2, 0.06, 4, 16), mat(0x9ffff6, 0x30d0c0));
    r.position.y = 1.0 + i * 0.7; r.rotation.x = Math.PI / 2; g.add(r); p.rings.push(r);
  }
  g.userData.parts = p; return g;
}
export function animateReactor(g, t, hpFrac) {
  const p = g.userData.parts;
  p.rings[0].rotation.z = t * 0.9; p.rings[1].rotation.z = -t * 1.3;
  p.rings[0].position.y = 1.0 + Math.sin(t * 1.5) * 0.12; p.rings[1].position.y = 1.7 + Math.sin(t * 1.5 + 2) * 0.12;
  p.column.scale.x = p.column.scale.z = 1 + Math.sin(t * 4) * 0.04 * (2 - hpFrac);
}
export function machine(id) {
  const g = new THREE.Group(), p = {};
  if (id === 'taller') {
    box(g, 1.0, 0.3, 1.0, 0, 0.15, 0, 0x3a4452); box(g, 0.8, 0.5, 0.8, 0, 0.55, 0, 0xd0702a);
    box(g, 0.5, 0.1, 0.5, 0, 0.82, 0, 0x262c36);
    p.arm = pivot(g, 0.3, 0.85, 0.3); box(p.arm, 0.1, 0.5, 0.1, 0, 0.25, 0, 0x8796a8);
    p.fore = pivot(p.arm, 0, 0.5, 0); box(p.fore, 0.4, 0.08, 0.08, -0.2, 0, 0, 0x8796a8);
    p.tip = box(p.fore, 0.08, 0.08, 0.08, -0.4, -0.06, 0, 0xffe27a, 0xffb020); p.tip.userData.noFlash = true;
  } else if (id === 'lab') {
    box(g, 1.0, 0.6, 0.5, 0, 0.3, -0.2, 0x3a4452);
    box(g, 0.8, 0.3, 0.04, 0, 0.75, -0.08, 0x5dff9c, 0x1f9050).rotation.x = -0.3;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 8), mat(0x9fe8ff, 0x104050, 0.35));
    tank.position.set(0, 0.6, 0.3); g.add(tank);
    box(g, 0.5, 0.12, 0.5, 0, 0.06, 0.3, 0x262c36);
    p.sample = shape(g, OCTA, [0.1, 0.18, 0.1], 0, 0.6, 0.3, 0xff6fd8, 0xb0108c); p.sample.userData.noFlash = true;
  } else if (id === 'refineria') {
    const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.7, 8), mat(0x6c5a3e)); vat.position.y = 0.35; vat.castShadow = true; g.add(vat);
    p.melt = box(g, 0.6, 0.05, 0.6, 0, 0.72, 0, 0xff8a2a, 0xff5a00); p.melt.userData.noFlash = true;
    box(g, 0.12, 0.9, 0.12, 0.5, 0.45, 0.3, 0x4a5568); box(g, 0.12, 0.12, 0.6, 0.5, 0.9, 0, 0x4a5568);
  } else if (id === 'antena') {
    box(g, 1.0, 0.3, 1.0, 0, 0.15, 0, 0x3a4452); box(g, 0.14, 1.4, 0.14, 0, 1.0, 0, 0x8796a8);
    p.dish = pivot(g, 0, 1.6, 0);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.18, 0.22, 10), mat(0xd5dde6)); d.rotation.x = -0.7; d.castShadow = true; p.dish.add(d);
    p.light = box(p.dish, 0.1, 0.1, 0.1, 0, 0.35, 0.2, 0xff4a4a, 0xff2020); p.light.userData.noFlash = true;
  }
  g.userData.parts = p; return g;
}
export function animateMachine(g, id, t, broken) {
  const p = g.userData.parts;
  if (broken) return;
  if (id === 'taller') { p.arm.rotation.y = Math.sin(t * 1.4) * 1.2; p.fore.rotation.z = Math.sin(t * 2.3) * 0.4; p.tip.visible = Math.sin(t * 20) > 0; }
  if (id === 'lab') { p.sample.rotation.y = t * 1.5; p.sample.position.y = 0.6 + Math.sin(t * 2) * 0.05; }
  if (id === 'refineria') p.melt.position.y = 0.72 + Math.sin(t * 3) * 0.015;
  if (id === 'antena') { p.dish.rotation.y = t * 0.5; p.light.visible = Math.sin(t * 4) > 0; }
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
  } else {
    const big = type === 'bastion', k = big ? 1.5 : 1;
    p.legL = pivot(b, -0.13 * k, 0.32 * k, 0); box(p.legL, 0.12 * k, 0.32 * k, 0.16 * k, 0, -0.16 * k, 0, 0x3b4452);
    p.legR = pivot(b, 0.13 * k, 0.32 * k, 0); box(p.legR, 0.12 * k, 0.32 * k, 0.16 * k, 0, -0.16 * k, 0, 0x3b4452);
    p.body = pivot(b, 0, 0.32 * k, 0); p.baseY = 0.32 * k;
    box(p.body, 0.44 * k, 0.3 * k, 0.34 * k, 0, 0.16 * k, 0, big ? 0x7a6a52 : 0x5d7a8c);
    box(p.body, 0.3 * k, 0.06 * k, 0.04, 0, 0.2 * k, 0.18 * k, big ? 0xff9a3c : 0x55f0ff, big ? 0xb04000 : 0x2fb8d8).userData.noFlash = true;
    box(p.body, 0.5 * k, 0.08 * k, 0.3 * k, 0, 0.33 * k, 0, 0x2b3038);
    if (big) { box(p.body, 0.1, 0.5, 0.56, -0.42, 0.14, 0.04, 0x9aa6b4); box(p.body, 0.1, 0.5, 0.56, 0.42, 0.14, 0.04, 0x9aa6b4); p.arm = pivot(p.body, 0, 0.2, 0.3); box(p.arm, 0.24, 0.24, 0.24, 0, 0, 0.1, 0x55606e); }
    else { p.arm = pivot(p.body, 0.22, 0.2, 0.1); box(p.arm, 0.08, 0.1, 0.36, 0, 0, 0.12, 0x262c36); p.muzzle = box(p.arm, 0.12, 0.12, 0.12, 0, 0, 0.34, 0xfff2b0, 0xffd060); p.muzzle.visible = false; p.muzzle.userData.noFlash = true; }
  }
  p.sel = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 20), new THREE.MeshBasicMaterial({ color: 0xf2c14e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
  p.sel.rotation.x = -Math.PI / 2; p.sel.position.y = 0.04; p.sel.visible = false; p.sel.userData.noFlash = true; g.add(p.sel);
  g.userData.parts = p; return g;
}
export function animateRobot(g, type, t, r) {
  const p = g.userData.parts, s = r.moving ? Math.sin(t * 12 + r.seed * 5) : 0;
  if (type === 'mechanic') { p.wheels.forEach(w => { if (r.moving) w.rotation.x += 0.3; }); p.arm.rotation.x = r.working ? Math.sin(t * 16) * 0.4 : -0.1; p.tool.visible = !r.working || Math.sin(t * 30) > 0; }
  else {
    p.legL.rotation.x = s * 0.6; p.legR.rotation.x = -s * 0.6; p.body.position.y = p.baseY + Math.abs(s) * 0.03;
    if (type === 'bastion') p.arm.position.z = r.attacking ? 0.3 + Math.abs(Math.sin(t * 10)) * 0.2 : 0.3;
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
    panel.rotation[along === 'x' ? 'z' : 'x'] = panel.userData.side * (1 - hpFrac) * 0.25 + (hpFrac < 0.3 ? Math.sin(t * 30) * 0.02 : 0);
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
