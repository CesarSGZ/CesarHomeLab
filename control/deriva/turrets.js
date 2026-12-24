// DERIVA: the models of everything you build (redone in December 2026: «más distinguibles y más guapas»). Each type has a silhouette
// you can tell from the other end of the station and its own colour (TURRET_COLOR) on the plinth, the lights and the muzzle:
//   pulse twin barrels · flame tanks and a flared nozzle · arc tesla coil · mortar a fat short tube · laser rings in a
//   row · rail two very long rails · rocket two pods and a radar · shield a hoop of panels ·
//   amplifier a tuning fork · medbay a capsule with arms · beacon a mast with a dish · belt chevrons that run · trap two doors over
//   the void · crane a jib with a claw · speaker a wall of cones. Fused ones (mk): bigger, on a gold base with pylons, a hoop and a crown.
// parts.head turns towards the target; parts.l10/l25/l50 are armour that appears with the level (setLevel). One tile wide, +z is forward.
import * as THREE from '../vendor/three.module.min.js';
import { box, shape, pivot, mat, geom, glowMat } from './models.js';

const CYL = new THREE.CylinderGeometry(1, 1, 1, 10), OCT = new THREE.CylinderGeometry(1, 1, 1, 8), HEX = new THREE.CylinderGeometry(1, 1, 1, 6), CONE = new THREE.CylinderGeometry(0.02, 1, 1, 7), FLARE = new THREE.CylinderGeometry(1, 0.5, 1, 10, 1), TAPER = new THREE.CylinderGeometry(0.62, 1, 1, 8);
const BALL = new THREE.IcosahedronGeometry(1, 1), OCTA = new THREE.OctahedronGeometry(1, 0), TORUS = new THREE.TorusGeometry(1, 0.16, 6, 18), THIN = new THREE.TorusGeometry(1, 0.07, 5, 24);
const DOME = new THREE.IcosahedronGeometry(1, 1), DOME_MAT = new THREE.MeshBasicMaterial({ color: 0x6a9aff, transparent: true, opacity: 0.07, depthWrite: false, wireframe: true }); DOME_MAT.userData.shared = true;
export const TURRET_COLOR = Object.freeze({ pulse: 0x55f0ff, flame: 0xff8a2a, arc: 0xb79aff, mortar: 0xe8b860, laser: 0xff5a96, rail: 0x5ab0ff, rocket: 0xff4a4a, shield: 0x6a9aff, amplifier: 0xd7ff5a, medbay: 0x5affa0, beacon: 0xffd24a, portal: 0xc98bff, wall: 0xf2c14e, lamp: 0xfff1c0, mine: 0xff3a3a, belt: 0x4affc8, trap: 0xff7a3a, crane: 0xffc02a, speaker: 0xff5ad0 });
const DARK = 0x1c222e, IRON = 0x39445a, STEEL = 0x66758e, PALE = 0xaab8cc, WHITE = 0xe6eef8;
const dim = (c, k = 0.5) => new THREE.Color(c).multiplyScalar(k).getHex();
const lit = m => { m.userData.noFlash = true; m.castShadow = false; return m; };
const glow = (p, geo, s, x, y, z, c) => lit(shape(p, geo, s, x, y, z, c, dim(c, 0.75)));
const gbox = (p, w, h, d, x, y, z, c) => lit(box(p, w, h, d, x, y, z, c, dim(c, 0.75)));
// A tube along z.
const tube = (p, geo, r, len, x, y, z, c, em = 0) => { const m = shape(p, geo, [r, len, r], x, y, z, c, em); m.rotation.x = Math.PI / 2; return m; };
const gtube = (p, geo, r, len, x, y, z, c) => lit(tube(p, geo, r, len, x, y, z, c, dim(c, 0.75)));
const hoop = (p, geo, r, x, y, z, c, flat = true) => { const m = lit(shape(p, geo, [r, r, r], x, y, z, c, dim(c, 0.75))); if (flat) m.rotation.x = Math.PI / 2; return m; };

// The plinth: dark octagon, a band of the turret's colour and four feet.
function plinth(g, c) {
  shape(g, OCT, [0.47, 0.12, 0.47], 0, 0.06, 0, DARK); shape(g, OCT, [0.4, 0.14, 0.4], 0, 0.17, 0, IRON); glow(g, OCT, [0.45, 0.06, 0.45], 0, 0.13, 0, c);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; box(g, 0.16, 0.1, 0.16, Math.cos(a) * 0.43, 0.05, Math.sin(a) * 0.43, STEEL).rotation.y = -a; }
}
// Armour by level: plates on the sides (10), gold (25), crystal fins (50). `at`: where the head is and how wide.
function dress(p, host, c, w = 0.28, y = 0, z = 0) {
  const a = p.l10 = pivot(host, 0, 0, 0), b = p.l25 = pivot(host, 0, 0, 0), d = p.l50 = pivot(host, 0, 0, 0);
  for (const s of [-1, 1]) {
    box(a, 0.06, 0.3, 0.42, s * (w + 0.05), y, z, PALE).rotation.z = -s * 0.12; gbox(a, 0.03, 0.06, 0.34, s * (w + 0.09), y + 0.02, z, c);
    box(b, 0.05, 0.08, 0.5, s * (w + 0.07), y + 0.17, z, 0xf2c14e, 0x5a4000); box(b, 0.05, 0.08, 0.5, s * (w + 0.07), y - 0.16, z, 0xf2c14e, 0x5a4000);
    for (let i = 0; i < 2; i++) { const f = glow(d, OCTA, [0.055, 0.26 - i * 0.07, 0.09], s * (w + 0.1), y + 0.3 - i * 0.05, z - 0.14 - i * 0.16, c); f.rotation.z = -s * 0.5; f.rotation.x = -0.45; }
  }
}

const B = {
  pulse(g, p, c) {
    shape(g, TAPER, [0.24, 0.26, 0.24], 0, 0.36, 0, IRON); p.head = pivot(g, 0, 0.62, 0); const h = p.head;
    shape(h, BALL, [0.3, 0.24, 0.32], 0, 0, -0.04, 0x2f86a6); box(h, 0.36, 0.12, 0.3, 0, 0.15, -0.08, 0x9adcf0); gbox(h, 0.3, 0.05, 0.05, 0, 0.05, 0.27, c); tube(h, CYL, 0.15, 0.2, 0, 0, -0.34, IRON);
    p.barrels = []; for (const x of [-0.14, 0.14]) { const b = pivot(h, x, -0.02, 0.2); tube(b, CYL, 0.075, 0.34, 0, 0, 0.12, IRON); tube(b, CYL, 0.05, 0.34, 0, 0, 0.38, DARK); gtube(b, CYL, 0.072, 0.06, 0, 0, 0.5, c); gtube(b, CYL, 0.08, 0.03, 0, 0, 0.26, c); p.barrels.push(b); }
    dress(p, h, c, 0.3, 0, -0.06);
  },
  flame(g, p, c) {
    for (const s of [-1, 1]) { shape(g, CYL, [0.15, 0.46, 0.15], s * 0.25, 0.44, -0.2, 0xc8402a); shape(g, BALL, [0.15, 0.1, 0.15], s * 0.25, 0.67, -0.2, 0xe0583a); box(g, 0.32, 0.05, 0.05, s * 0.25, 0.45, -0.07, 0xf2c14e); }
    shape(g, TAPER, [0.2, 0.2, 0.2], 0, 0.33, 0.06, IRON); p.head = pivot(g, 0, 0.55, 0.06); const h = p.head;
    box(h, 0.34, 0.28, 0.36, 0, 0, 0, 0x7a5238); for (let i = 0; i < 3; i++) gbox(h, 0.36, 0.035, 0.05, 0, 0.07 - i * 0.07, -0.08, 0xff5a1a); tube(h, CYL, 0.09, 0.3, 0, 0, 0.3, DARK); tube(h, FLARE, 0.2, 0.2, 0, 0, 0.5, STEEL); tube(h, CYL, 0.21, 0.04, 0, 0, 0.6, IRON);
    p.pilot = gtube(h, CYL, 0.13, 0.05, 0, 0, 0.6, c); p.pilot.userData.keep = true; box(h, 0.05, 0.05, 0.4, 0.13, 0.15, 0.28, 0xb87a3a); dress(p, h, c, 0.2, 0, 0);
  },
  arc(g, p, c) {
    for (let i = 0; i < 5; i++) { const r = 0.3 - i * 0.04; shape(g, CYL, [r * 0.72, 0.12, r * 0.72], 0, 0.3 + i * 0.13, 0, 0x2a2440); shape(g, TORUS, [r, r, r * 1.2], 0, 0.3 + i * 0.13, 0, 0xc98444).rotation.x = Math.PI / 2; }
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, x = Math.cos(a), z = Math.sin(a), m = shape(g, TAPER, [0.05, 0.85, 0.05], x * 0.36, 0.6, z * 0.36, STEEL); m.rotation.set(z * 0.22, 0, -x * 0.22 + 0); glow(g, OCTA, [0.06, 0.12, 0.06], x * 0.28, 1.05, z * 0.28, c); }
    p.head = pivot(g, 0, 1.12, 0); p.orb = glow(p.head, BALL, 0.2, 0, 0, 0, c); p.orb.userData.keep = true; glow(p.head, BALL, 0.1, 0, 0, 0, 0xffffff); p.sparks = pivot(p.head, 0, 0, 0);
    for (let i = 0; i < 4; i++) { const a = i * 1.571; glow(p.sparks, OCTA, [0.035, 0.09, 0.035], Math.cos(a) * 0.32, (i % 2) * 0.1 - 0.05, Math.sin(a) * 0.32, 0xffffff); } dress(p, g, c, 0.3, 0.42, 0);
  },
  mortar(g, p, c) {
    box(g, 0.62, 0.14, 0.62, 0, 0.3, 0, 0x5a5a4a); for (const s of [-1, 1]) { const l = box(g, 0.12, 0.1, 0.5, s * 0.36, 0.16, 0.24, STEEL); l.rotation.y = s * 0.4; } p.head = pivot(g, 0, 0.48, 0); const h = p.head;
    for (const s of [-1, 1]) box(h, 0.09, 0.36, 0.3, s * 0.27, 0.02, 0, IRON); const b = p.barrel = pivot(h, 0, 0.08, -0.04); b.rotation.x = -0.82; tube(b, CYL, 0.22, 0.62, 0, 0, 0.2, 0x8a6e3a); tube(b, CYL, 0.26, 0.12, 0, 0, 0.5, 0xc8a860); gtube(b, CYL, 0.255, 0.035, 0, 0, 0.38, c); tube(b, CYL, 0.17, 0.03, 0, 0, 0.57, 0x050608); shape(b, BALL, [0.22, 0.22, 0.2], 0, 0, -0.12, 0x5a5a4a);
    for (let i = 0; i < 3; i++) { const x = -0.2 + i * 0.2; shape(g, CYL, [0.07, 0.2, 0.07], x, 0.45, -0.36, 0xb08a4a); glow(g, CONE, [0.07, 0.12, 0.07], x, 0.61, -0.36, c); } dress(p, h, c, 0.32, 0.04, 0);
  },
  laser(g, p, c) {
    shape(g, TAPER, [0.16, 0.42, 0.16], 0, 0.42, 0, 0x4a3a58); p.head = pivot(g, 0, 0.74, 0); const h = p.head; shape(h, BALL, [0.22, 0.22, 0.3], 0, 0, -0.12, 0xa83a6a); tube(h, TAPER, 0.13, 0.5, 0, 0, 0.16, 0x5a2a48);
    p.rings = []; for (let i = 0; i < 3; i++) { const r = hoop(h, TORUS, 0.2 - i * 0.04, 0, 0, 0.16 + i * 0.17, i % 2 ? 0xffffff : c, false); r.userData.keep = true; p.rings.push(r); }
    p.lens = glow(h, BALL, [0.085, 0.085, 0.06], 0, 0, 0.66, 0xffffff); p.lens.userData.keep = true; for (const s of [-1, 1]) { const f = box(h, 0.03, 0.34, 0.26, s * 0.2, 0.08, -0.22, 0x8a4a6a); f.rotation.z = -s * 0.5; gbox(h, 0.02, 0.28, 0.03, s * 0.25, 0.14, -0.1, c).rotation.z = -s * 0.5; } dress(p, h, c, 0.2, 0, -0.14);
  },
  rail(g, p, c) {
    shape(g, CYL, [0.28, 0.16, 0.28], 0, 0.32, 0, IRON); box(g, 0.3, 0.2, 0.3, 0, 0.44, 0, STEEL); p.head = pivot(g, 0, 0.66, 0); const h = p.head; box(h, 0.4, 0.3, 0.5, 0, 0, -0.26, 0x2a5a9a); box(h, 0.3, 0.1, 0.4, 0, 0.19, -0.26, 0x9ac8f4); for (const s of [-1, 1]) tube(h, CYL, 0.08, 0.4, s * 0.25, -0.02, -0.3, 0x24344a);
    for (const s of [-1, 1]) { box(h, 0.075, 0.15, 1.15, s * 0.115, 0.02, 0.5, 0x2a3850); box(h, 0.08, 0.05, 1.15, s * 0.115, 0.11, 0.5, PALE); gbox(h, 0.02, 0.05, 1.1, s * 0.07, 0.02, 0.5, c); }
    for (let i = 0; i < 4; i++) box(h, 0.36, 0.24, 0.06, 0, 0.02, 0.1 + i * 0.25, i % 2 ? STEEL : IRON); p.charge = glow(h, OCTA, [0.08, 0.08, 0.16], 0, 0.02, 1.04, 0xffffff); p.charge.userData.keep = true; dress(p, h, c, 0.3, 0, -0.26);
  },
  rocket(g, p, c) {
    shape(g, TAPER, [0.22, 0.3, 0.22], 0, 0.38, 0, IRON); p.head = pivot(g, 0, 0.68, 0); const h = p.head; box(h, 0.16, 0.26, 0.4, 0, 0, -0.04, STEEL);
    for (const s of [-1, 1]) { const q = pivot(h, s * 0.26, 0.02, 0.02); q.rotation.x = -0.18; box(q, 0.28, 0.42, 0.46, 0, 0, 0, 0x9a2c2c); box(q, 0.3, 0.06, 0.48, 0, 0.21, 0, PALE); for (let i = 0; i < 6; i++) { const x = (i % 2 ? 1 : -1) * 0.065, y = -0.13 + Math.floor(i / 2) * 0.13; tube(q, CYL, 0.055, 0.05, x, y, 0.23, 0x0a0c10); const m = gtube(q, CONE, 0.045, 0.12, x, y, 0.28, i % 3 ? c : 0xffffff); m.rotation.x = Math.PI / 2; } }
    p.radar = pivot(h, 0, 0.26, -0.16); shape(p.radar, CYL, [0.02, 0.14, 0.02], 0, 0, 0, STEEL); const d = shape(p.radar, FLARE, [0.14, 0.07, 0.14], 0, 0.1, 0.04, WHITE); d.rotation.x = 1.2; glow(p.radar, BALL, 0.03, 0, 0.13, 0.1, c); dress(p, h, c, 0.4, 0.02, -0.04);
  },
  shield(g, p, c) {
    shape(g, TAPER, [0.14, 0.5, 0.14], 0, 0.46, 0, STEEL); p.head = pivot(g, 0, 0.92, 0); p.core = glow(p.head, OCTA, [0.15, 0.24, 0.15], 0, 0, 0, 0xffffff); p.core.userData.keep = true; p.hoop = pivot(p.head, 0, 0, 0); hoop(p.hoop, THIN, 0.38, 0, 0, 0, c);
    for (let i = 0; i < 6; i++) { const w = pivot(p.hoop, 0, 0, 0); w.rotation.y = i * 1.047; const q = shape(w, HEX, [0.17, 0.03, 0.17], 0, 0, 0.4, 0x2a4a8a, 0x10204a); q.rotation.x = Math.PI / 2 - 0.25; const e = glow(w, HEX, [0.1, 0.035, 0.1], 0, 0, 0.405, c); e.rotation.x = Math.PI / 2 - 0.25; }
    p.dome = new THREE.Mesh(DOME, DOME_MAT); p.dome.scale.setScalar(3.5); p.dome.userData.noFlash = true; g.add(p.dome); dress(p, g, c, 0.26, 0.38, 0);
  },
  amplifier(g, p, c) {
    shape(g, CYL, [0.22, 0.2, 0.22], 0, 0.34, 0, 0x3a4a34); for (const s of [-1, 1]) { const a = box(g, 0.11, 0.3, 0.14, s * 0.17, 0.52, 0, STEEL); a.rotation.z = -s * 0.5; box(g, 0.11, 0.66, 0.14, s * 0.27, 0.94, 0, PALE); gbox(g, 0.03, 0.6, 0.05, s * 0.21, 0.94, 0, c); glow(g, OCTA, [0.06, 0.12, 0.06], s * 0.27, 1.36, 0, c); }
    p.head = pivot(g, 0, 1.0, 0); p.core = glow(p.head, BALL, 0.13, 0, 0, 0, 0xffffff); p.core.userData.keep = true; p.waves = [0, 1, 2].map(() => { const w = hoop(p.head, THIN, 0.2, 0, 0, 0, c); w.userData.keep = true; return w; }); dress(p, g, c, 0.28, 0.4, 0);
  },
  medbay(g, p, c) {
    shape(g, CYL, [0.28, 0.5, 0.28], 0, 0.46, 0, WHITE); shape(g, BALL, [0.28, 0.16, 0.28], 0, 0.71, 0, WHITE); glow(g, CYL, [0.287, 0.05, 0.287], 0, 0.5, 0, c); for (let i = 0; i < 4; i++) { const w = pivot(g, 0, 0.46, 0); w.rotation.y = i * 1.571; gbox(w, 0.06, 0.2, 0.02, 0, -0.02, 0.28, c); gbox(w, 0.2, 0.06, 0.02, 0, -0.02, 0.28, c); }
    p.head = pivot(g, 0, 0.95, 0); gbox(p.head, 0.42, 0.13, 0.13, 0, 0.1, 0, c); gbox(p.head, 0.13, 0.42, 0.13, 0, 0.1, 0, c); p.arms = [-1, 1].map(s => { const a = pivot(g, s * 0.28, 0.6, 0); box(a, 0.07, 0.07, 0.07, 0, 0, 0, IRON); const f = box(a, 0.3, 0.05, 0.05, s * 0.14, 0.08, 0, STEEL); f.rotation.z = s * 0.5; glow(a, OCTA, [0.05, 0.09, 0.05], s * 0.28, 0.06, 0, c); return a; });
    p.ring = hoop(g, THIN, 0.42, 0, 0.2, 0, c); p.ring.userData.keep = true; dress(p, g, c, 0.28, 0.34, 0);
  },
  beacon(g, p, c) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094, m = shape(g, TAPER, [0.045, 0.9, 0.045], Math.cos(a) * 0.2, 0.6, Math.sin(a) * 0.2, 0xb08a2a); m.rotation.set(-Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); } shape(g, CYL, [0.035, 0.7, 0.035], 0, 0.95, 0, PALE); for (let i = 0; i < 3; i++) hoop(g, THIN, 0.2 - i * 0.05, 0, 0.5 + i * 0.2, 0, i % 2 ? PALE : c);
    p.head = pivot(g, 0, 1.12, 0); const d = shape(p.head, FLARE, [0.27, 0.12, 0.27], 0, 0.06, 0.08, WHITE); d.rotation.x = 1.15; const e = glow(p.head, FLARE, [0.2, 0.08, 0.2], 0, 0.07, 0.11, c); e.rotation.x = 1.15; tube(p.head, CYL, 0.015, 0.2, 0, 0.1, 0.2, IRON); glow(p.head, BALL, 0.05, 0, 0.14, 0.3, 0xffffff); p.light = glow(g, BALL, 0.085, 0, 1.4, 0, c); p.light.userData.keep = true; dress(p, g, c, 0.26, 0.36, 0);
  },
  portal(g, p, c) {
    shape(g, OCT, [0.48, 0.08, 0.48], 0, 0.04, 0, 0x241c3a); for (const s of [-1, 1]) { const a = shape(g, TAPER, [0.1, 1.05, 0.13], s * 0.41, 0.55, 0, 0x4a3c74); a.rotation.z = s * 0.08; glow(g, OCTA, [0.06, 0.16, 0.06], s * 0.38, 1.18, 0, c); gbox(g, 0.02, 0.7, 0.04, s * 0.33, 0.55, 0, c); } const t = box(g, 0.66, 0.1, 0.16, 0, 1.1, 0, 0x5a4a88); t.castShadow = true;
    p.ring = lit(new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 6, 26), mat(c, dim(c, 0.75)))); p.ring.position.y = 0.58; g.add(p.ring); p.disc = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); p.disc.position.y = 0.58; p.disc.userData.noFlash = p.disc.userData.keep = true; g.add(p.disc);
  },
  belt(g, p, c) {
    p.flat = true; box(g, 0.98, 0.05, 0.98, 0, 0.025, 0, DARK); for (const x of [-1, 1]) { box(g, 0.08, 0.1, 0.98, x * 0.45, 0.05, 0, STEEL); gbox(g, 0.03, 0.03, 0.98, x * 0.45, 0.11, 0, c); } for (let i = 0; i < 7; i++) box(g, 0.8, 0.02, 0.03, 0, 0.055, -0.42 + i * 0.14, IRON);
    p.run = [0, 1, 2].map(i => { const a = pivot(g, 0, 0.075, 0); for (const x of [-1, 1]) gbox(a, 0.3, 0.02, 0.075, x * 0.11, 0, -0.07, c).rotation.y = x * 0.75; a.userData.keep = true; a.userData.i = i; return a; });
  },
  trap(g, p, c) {
    p.flat = true; for (const x of [-1, 1]) { box(g, 0.09, 0.09, 1, x * 0.46, 0.045, 0, STEEL); box(g, 0.84, 0.09, 0.09, 0, 0.045, x * 0.46, STEEL); for (let i = 0; i < 4; i++) { box(g, 0.095, 0.02, 0.11, x * 0.46, 0.095, -0.36 + i * 0.24, 0xf2c14e); box(g, 0.11, 0.02, 0.095, -0.36 + i * 0.24, 0.095, x * 0.46, 0xf2c14e); } }
    p.hole = lit(box(g, 0.84, 0.01, 0.84, 0, 0.012, 0, 0x030308)); p.doors = [-1, 1].map(x => { const d = pivot(g, x * 0.42, 0.06, 0); box(d, 0.42, 0.05, 0.84, -x * 0.21, 0, 0, IRON); for (let i = 0; i < 3; i++) box(d, 0.36, 0.02, 0.06, -x * 0.21, 0.03, -0.26 + i * 0.26, 0x4a566c); gbox(d, 0.04, 0.03, 0.7, -x * 0.38, 0.03, 0, c); return d; }); p.led = glow(g, BALL, 0.05, 0.42, 0.13, 0.42, c); p.led.userData.keep = true;
  },
  crane(g, p, c) {
    shape(g, OCT, [0.17, 0.7, 0.17], 0, 0.55, 0, STEEL); for (let i = 0; i < 3; i++) shape(g, OCT, [0.2, 0.05, 0.2], 0, 0.32 + i * 0.24, 0, c); const h = p.head = pivot(g, 0, 1.5, 0); box(h, 0.46, 0.34, 0.5, 0, 0, -0.05, IRON); gbox(h, 0.3, 0.14, 0.03, 0, 0.05, 0.21, 0x9fe8ff); box(h, 0.4, 0.34, 0.36, 0, -0.02, -0.52, 0x2c3340); gbox(h, 0.42, 0.06, 0.38, 0, 0.1, -0.52, c);
    for (const x of [-1, 1]) { box(h, 0.05, 0.05, 1.9, x * 0.12, 0.26, 0.75, c); box(h, 0.05, 0.05, 1.9, x * 0.12, 0.44, 0.75, c); } for (let i = 0; i < 7; i++) { const b = box(h, 0.04, 0.26, 0.04, i % 2 ? 0.12 : -0.12, 0.35, i * 0.27, PALE); b.rotation.x = i % 2 ? 0.7 : -0.7; }
    const t = p.trolley = pivot(h, 0, 0.24, 1.3); box(t, 0.34, 0.1, 0.22, 0, 0, 0, DARK); p.rope = shape(t, CYL, [0.018, 1, 0.018], 0, -0.5, 0, PALE); p.rope.userData.keep = true; const k = p.claw = pivot(t, 0, -0.9, 0); box(k, 0.2, 0.12, 0.2, 0, 0, 0, STEEL); glow(k, BALL, 0.05, 0, -0.07, 0, 0xff4a4a);
    p.fingers = [0, 1, 2, 3].map(i => { const f = pivot(k, Math.sin(i * 1.571) * 0.09, -0.04, Math.cos(i * 1.571) * 0.09); f.rotation.y = i * 1.571; const q = pivot(f, 0, 0, 0); box(q, 0.07, 0.26, 0.05, 0, -0.12, 0.05, c); box(q, 0.06, 0.14, 0.05, 0, -0.28, 0.01, PALE); return q; }); dress(p, h, c, 0.24, 0.1, -0.3);
  },
  speaker(g, p, c) {
    box(g, 0.78, 1.15, 0.5, 0, 0.82, 0, 0x181420); box(g, 0.84, 0.07, 0.56, 0, 1.42, 0, IRON); for (const x of [-1, 1]) gbox(g, 0.03, 1.1, 0.03, x * 0.4, 0.82, 0.26, c); p.cones = [];
    for (const z of [-1, 1]) for (const [y, r] of [[0.6, 0.29], [1.16, 0.17]]) { const rim = shape(g, TORUS, [r, r, r * 0.7], 0, y, z * 0.26, STEEL); rim.castShadow = false; const q = pivot(g, 0, y, z * 0.25); const cone = tube(q, FLARE, r * 0.9, 0.1, 0, 0, 0, 0x2c2436); cone.rotation.x = z * Math.PI / 2; glow(q, BALL, [r * 0.36, r * 0.36, r * 0.22], 0, 0, z * 0.02, c); p.cones.push(q); }
    p.bars = [0, 1, 2, 3, 4].map(i => { const b = gbox(g, 0.09, 0.2, 0.09, -0.26 + i * 0.13, 1.56, 0, c); b.userData.keep = true; return b; }); dress(p, g, c, 0.42, 0.9, 0);
  },
  wall(g, p, c) {
    box(g, 0.94, 0.16, 0.94, 0, 0.08, 0, 0x2a303c); box(g, 0.86, 0.5, 0.86, 0, 0.4, 0, 0x5a6678); box(g, 0.94, 0.1, 0.94, 0, 0.68, 0, 0x7a889c); for (const x of [-1, 1]) for (const z of [-1, 1]) { box(g, 0.14, 0.74, 0.14, x * 0.42, 0.38, z * 0.42, 0x39445a); gbox(g, 0.09, 0.05, 0.09, x * 0.42, 0.78, z * 0.42, c); }
    for (const z of [-1, 1]) for (let i = 0; i < 3; i++) { const m = box(g, 0.1, 0.34, 0.02, -0.22 + i * 0.22, 0.4, z * 0.44, i % 2 ? 0x1c222e : 0xd8a838); m.rotation.z = 0.6; } for (const x of [-1, 1]) for (let i = 0; i < 3; i++) { const m = box(g, 0.02, 0.34, 0.1, x * 0.44, 0.4, -0.22 + i * 0.22, i % 2 ? 0x1c222e : 0xd8a838); m.rotation.x = 0.6; }
    const a = p.l10 = pivot(g, 0, 0, 0), b = p.l25 = pivot(g, 0, 0, 0), d = p.l50 = pivot(g, 0, 0, 0); box(a, 0.62, 0.12, 0.62, 0, 0.78, 0, PALE); box(b, 0.66, 0.05, 0.66, 0, 0.74, 0, 0xf2c14e, 0x5a4000); for (const [x, z] of [[0, 0], [0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]]) glow(d, CONE, [0.07, x ? 0.22 : 0.34, 0.07], x, 0.94, z, 0x9ff6ff);
  },
  lamp(g, p, c) {
    shape(g, OCT, [0.13, 0.05, 0.13], 0, 0.025, 0, DARK); shape(g, TAPER, [0.035, 0.6, 0.035], 0, 0.32, 0, STEEL); for (let i = 0; i < 4; i++) { const a = i * 1.571; box(g, 0.02, 0.15, 0.02, Math.cos(a) * 0.1, 0.7, Math.sin(a) * 0.1, IRON); } shape(g, OCT, [0.14, 0.03, 0.14], 0, 0.62, 0, IRON); shape(g, CONE, [0.16, 0.1, 0.16], 0, 0.82, 0, IRON); p.bulb = glow(g, BALL, [0.08, 0.09, 0.08], 0, 0.7, 0, c); p.bulb.userData.keep = true;
  },
  mine(g, p, c) {
    shape(g, OCT, [0.3, 0.07, 0.3], 0, 0.035, 0, 0x3a3a30); shape(g, OCT, [0.2, 0.06, 0.2], 0, 0.09, 0, 0x55554a); for (let i = 0; i < 6; i++) { const a = i * 1.047; box(g, 0.05, 0.07, 0.05, Math.cos(a) * 0.26, 0.07, Math.sin(a) * 0.26, 0xd8a838).rotation.y = -a; } p.led = glow(g, BALL, 0.06, 0, 0.13, 0, c); p.led.userData.keep = true;
  },
};
export function build(type) {
  const g = new THREE.Group(), p = {}, c = TURRET_COLOR[type] || 0xffffff; if (!['wall', 'lamp', 'mine', 'portal', 'belt', 'trap'].includes(type)) plinth(g, c); B[type]?.(g, p, c); g.userData.parts = p; return g;
}
const rel = (o, kx, ky = kx, kz = kx) => { const b = o.userData.s0 || (o.userData.s0 = o.scale.clone()); o.scale.set(b.x * kx, b.y * ky, b.z * kz); };
export function animate(g, type, t, s = {}) {
  const p = g.userData.parts, fire = s.fired > 0; if (p.mk) p.mk.rotation.y = t * 0.6;
  if (type === 'pulse') p.barrels?.forEach((b, i) => { b.position.z = 0.2 - (fire && Math.floor(t * 12) % 2 === i ? 0.1 : 0); });
  else if (type === 'arc') { p.sparks.rotation.y = t * 4; p.sparks.rotation.x = Math.sin(t * 2) * 0.4; rel(p.orb, 1 + Math.sin(t * 9) * 0.1 + (fire ? 0.35 : 0)); }
  else if (type === 'flame') rel(p.pilot, 0.75 + Math.abs(Math.sin(t * 20)) * 0.35 + (fire ? 0.3 : 0));
  else if (type === 'mortar') p.barrel.position.z = fire ? -0.16 : -0.04;
  else if (type === 'laser') { const on = s.beam ? 1 : 0; p.rings.forEach((r, i) => { r.rotation.z = t * (on ? 9 : 1.5) * (i % 2 ? -1 : 1); rel(r, 1 + Math.sin(t * (on ? 22 : 3) - i) * 0.08); }); rel(p.lens, 1 + on * (0.6 + Math.sin(t * 40) * 0.2)); }
  else if (type === 'rail') rel(p.charge, 0.5 + (1 - Math.max(0, Math.min(1, (s.cool || 0) * 2.5))) * 1.2);
  else if (type === 'rocket') p.radar.rotation.y = t * 1.8;
  else if (type === 'shield') { p.core.rotation.y = t * 2; p.hoop.rotation.y = t * 0.5; p.hoop.position.y = Math.sin(t * 1.6) * 0.04; p.dome.rotation.y = t * 0.2; }
  else if (type === 'amplifier') { rel(p.core, 1 + Math.sin(t * 6) * 0.2); p.waves.forEach((w, i) => { const k = (t * 0.9 + i / 3) % 1; w.scale.setScalar(0.12 + k * 0.42); w.position.y = -0.1 + k * 0.5; }); }
  else if (type === 'medbay') { p.head.rotation.y = t * 1.5; p.head.position.y = 0.95 + Math.sin(t * 2) * 0.04; p.arms.forEach((a, i) => { a.rotation.z = Math.sin(t * 3 + i * 2) * 0.35; }); rel(p.ring, 1 + (t * 0.8 % 1) * 1.5); }
  else if (type === 'beacon') { p.head.rotation.y = t * 2.4; p.light.visible = Math.sin(t * 7) > -0.2; }
  else if (type === 'portal') { p.ring.rotation.z = t * 2; p.disc.material.opacity = 0.25 + Math.sin(t * 4) * 0.12; }
  else if (type === 'belt') p.run.forEach((a, i) => { const k = (t * (fire ? 1.5 : 0.7) + i / 3) % 1; a.position.z = -0.42 + k * 0.84; a.scale.setScalar(Math.min(1, k * 6, (1 - k) * 6) + 0.01); });
  else if (type === 'trap') { const k = s.op > 0 ? Math.min(1, s.op * 3, (1.3 - s.op) * 6) : 0; p.doors.forEach((d, i) => { d.rotation.z = (i ? 1 : -1) * k * 1.45; }); p.led.visible = (s.cool || 0) <= 0 || Math.sin(t * 5) > 0.6; }
  else if (type === 'crane') { const h = s.hook, want = h ? Math.max(0.4, Math.min(1.7, h[0])) : 1 + Math.sin(t * 0.5) * 0.25, drop = h ? Math.max(0.25, 1.7 - h[1]) : 0.85 + Math.sin(t * 1.3) * 0.05; p.trolley.position.z += (want - p.trolley.position.z) * 0.2; const y = p.claw.position.y += (-drop - p.claw.position.y) * 0.3; p.rope.scale.y = -y; p.rope.position.y = y / 2; p.fingers.forEach(f => { f.rotation.x = h ? 0.15 : 0.75; }); }
  else if (type === 'speaker') { const k = Math.max(0, (s.fired || 0) / 0.22); p.cones.forEach((q, i) => { q.scale.setScalar(1 + k * (i % 2 ? 0.12 : 0.2)); }); p.bars.forEach((b, i) => { b.scale.y = 0.4 + (0.6 + Math.sin(t * 9 + i * 1.7) * 0.4) * (0.5 + k * 1.6); b.position.y = 1.46 + b.scale.y * 0.1; }); }
  else if (type === 'mine') { const on = Math.sin(t * 6) > 0; if (p.led.visible !== on) { p.led.visible = on; g.userData.stamp = on; } }
}
// The second life of two of them (M.EVOLUTIONS): what is added to the model when its research is done.
const halo = (g, c, r, y) => { const m = new THREE.Mesh(geom('TorusGeometry', r, 0.025, 5, 28), glowMat(c, 0.85)); m.rotation.x = Math.PI / 2; m.position.y = y; m.userData.noFlash = m.userData.keep = true; g.add(m); return m; };
export function evolve(g, type) {
  const p = g.userData.parts, c = TURRET_COLOR[type]; if (p.evo) return; const e = p.evo = new THREE.Group(); e.userData.keep = true; g.add(e);
  if (type === 'arc') { p.evoA = halo(e, c, 0.5, 0.72); p.evoB = halo(e, 0xffffff, 0.34, 1.12); for (let i = 0; i < 3; i++) { const a = i * 2.094; box(e, 0.06, 0.5, 0.06, Math.sin(a) * 0.46, 0.5, Math.cos(a) * 0.46, 0x3a3258); shape(e, OCTA, [0.07, 0.14, 0.07], Math.sin(a) * 0.46, 0.84, Math.cos(a) * 0.46, 0xffffff, c).userData.noFlash = true; } }
  else if (type === 'pulse') { p.evoA = halo(e, c, 0.46, 0.98); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; shape(e, OCTA, [0.06, 0.2, 0.06], Math.sin(a) * 0.46, 0.98, Math.cos(a) * 0.46, 0xffffff, c).userData.noFlash = true; } }
}
export function animateEvo(g, t) { const p = g.userData.parts; if (!p.evo) return; if (p.evoA) { p.evoA.rotation.z = t * 1.4; p.evoA.scale.setScalar(1 + Math.sin(t * 3) * 0.05); } if (p.evoB) { p.evoB.rotation.set(t * 1.3, t * 0.9, 0); p.evoA.rotation.set(-t * 0.8, t * 0.6, 0); } if (!p.evoB) p.evo.rotation.y = t * 0.5; }
// Fused: the same gun, bigger, on a gold base. Mk II: four pylons. Mk III: a hoop and armour. Mk IV: a crown of blades that turns.
const GOLD = 0xffd24a;
export function mk(g, type, fu) {
  const p = g.userData.parts, c = TURRET_COLOR[type], u = g.userData; u.k0 = [1, 1.2, 1.42, 1.66][fu]; shape(g, OCT, [0.53, 0.09, 0.53], 0, 0.045, 0, 0x4a3a16); glow(g, OCT, [0.545, 0.03, 0.545], 0, 0.1, 0, GOLD);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = Math.sin(a) * 0.47, z = Math.cos(a) * 0.47; shape(g, TAPER, [0.07, 0.34 + fu * 0.07, 0.07], x, 0.2 + fu * 0.03, z, 0x8a6a20); glow(g, OCTA, [0.055, 0.11 + fu * 0.02, 0.055], x, 0.46 + fu * 0.07, z, fu > 1 ? 0xffffff : c); }
  const e = p.mk = pivot(g, 0, 0, 0); if (fu > 1) { hoop(e, THIN, 0.56, 0.36, 0, 0, GOLD).position.set(0, 0.34, 0); for (let i = 0; i < 6; i++) { const a = i * 1.047; box(e, 0.16, 0.13, 0.05, Math.sin(a) * 0.56, 0.34, Math.cos(a) * 0.56, 0xb88a2a).rotation.y = a; } }
  if (fu > 2) for (let i = 0; i < 5; i++) { const a = i * 1.257; const b = glow(e, OCTA, [0.05, 0.24, 0.05], Math.sin(a) * 0.62, 0.86, Math.cos(a) * 0.62, 0xfff0b0); b.rotation.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3); }
}
