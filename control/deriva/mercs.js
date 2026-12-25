// DERIVA: the mercenaries (data in ../deriva-raids.js). Their bodies, how they move and what they do at home.
//   hero(id)          the body: a shared skeleton (legs, torso, head, two arms, weapon) dressed as each one.
//   poseHero(g, t, s) the animation. s: { moving, act, k (0-1 of the act), down, rage }. Acts: smash, slash, cast, shoot, spin, stab.
//   Mercs             the ones you have, on the station: they roam, fight the thickest group and use three skills each on a clock.
// In a raid the same bodies are the last boss (raid.js). Their damage is a share of each creature's life (Powers.dmgOf).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';

const { box, shape, pivot } = { box: (...a) => V.box(...a), shape: (...a) => V.shape(...a), pivot: (...a) => V.pivot(...a) };
const OCTA = new THREE.OctahedronGeometry(1, 0), ICO = new THREE.IcosahedronGeometry(1, 0), SPIKE = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), CYL = new THREE.CylinderGeometry(1, 1, 1, 8), TAPER = new THREE.CylinderGeometry(0.55, 1, 1, 7), RING = new THREE.TorusGeometry(1, 0.09, 5, 20), LEAF = new THREE.OctahedronGeometry(1, 0);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, rnd = a => a[Math.floor(Math.random() * a.length)];
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const lit = m => { m.userData.noFlash = true; return m; };

// ---------------- Bodies (about 1.7 tall; the game's marine is 1) ----------------
function rig({ leg = 0.62, hip = 0.15, wide = 0.3, dark = 0x22262e, skin = 0x8796a8, limb = 0.15 }) {
  const g = new THREE.Group(), p = { b: pivot(g, 0, 0, 0), glow: [], hang: [], own: [] };
  for (const [k, s] of [['legL', -1], ['legR', 1]]) { const l = p[k] = pivot(p.b, s * hip, leg, 0); box(l, limb, leg * 0.52, limb * 1.15, 0, -leg * 0.26, 0, dark); const kn = pivot(l, 0, -leg * 0.5, 0); p[`${k}k`] = kn; box(kn, limb * 1.1, leg * 0.42, limb * 1.2, 0, -leg * 0.2, 0, skin); box(kn, limb * 1.25, leg * 0.16, limb * 1.9, 0, -leg * 0.42, 0.05, dark); }
  p.torso = pivot(p.b, 0, leg, 0); p.leg = leg;
  p.head = pivot(p.torso, 0, 0.66, 0);
  for (const [k, s] of [['armL', -1], ['armR', 1]]) { const a = p[k] = pivot(p.torso, s * wide, 0.52, 0); box(a, limb * 0.9, 0.3, limb * 0.9, 0, -0.15, 0, dark); const f = p[`${k}f`] = pivot(a, 0, -0.3, 0); box(f, limb, 0.28, limb, 0, -0.14, 0, skin); p[k === 'armL' ? 'handL' : 'handR'] = pivot(f, 0, -0.28, 0.02); }
  return { g, p };
}
const BODY = {
  // Iron, a lit furnace in her chest, two chimneys on her back and a hammer as tall as she is.
  brasa() {
    const IRON = 0x3a3234, PLATE = 0x6a4a3a, HOT = 0xff8a2a, GL = 0xff4a00, { g, p } = rig({ leg: 0.56, hip: 0.19, wide: 0.44, dark: 0x241c1e, skin: PLATE, limb: 0.21 }), T = p.torso;
    box(T, 0.6, 0.34, 0.42, 0, 0.14, 0, IRON); box(T, 0.76, 0.36, 0.5, 0, 0.45, 0, PLATE); box(T, 0.5, 0.42, 0.06, 0, 0.02, 0.24, 0x5a2a1a); box(T, 0.5, 0.05, 0.07, 0, -0.16, 0.25, 0xd0a060);
    box(T, 0.36, 0.26, 0.05, 0, 0.44, 0.25, 0x1a0a06); for (let i = 0; i < 4; i++) p.glow.push(lit(box(T, 0.05, 0.22, 0.06, -0.12 + i * 0.08, 0.44, 0.265, HOT, GL)));
    for (const s of [-1, 1]) { shape(T, ICO, [0.27, 0.22, 0.27], s * 0.47, 0.62, 0, IRON); shape(T, SPIKE, [0.07, 0.2, 0.07], s * 0.52, 0.78, 0, 0xd0a060); const c = shape(T, CYL, [0.09, 0.5, 0.09], s * 0.18, 0.78, -0.3, 0x2a2224); c.rotation.x = -0.25; p.glow.push(lit(shape(T, CYL, [0.07, 0.04, 0.07], s * 0.18, 1.04, -0.36, HOT, GL))); }
    const H = p.head; box(H, 0.28, 0.27, 0.28, 0, 0.14, 0, 0x9a6a4a); box(H, 0.31, 0.11, 0.1, 0, 0.17, 0.13, 0x241c1e); for (const s of [-1, 1]) p.glow.push(lit(box(H, 0.09, 0.05, 0.03, s * 0.075, 0.17, 0.19, 0xffe0a0, 0xffa030)));
    for (let i = 0; i < 7; i++) { const f = lit(shape(H, SPIKE, [0.07, 0.3 + (i % 3) * 0.08, 0.07], (i - 3) * 0.045, 0.24, -0.04 - Math.abs(i - 3) * 0.02, i % 2 ? 0xffc040 : HOT, GL)); f.rotation.set(-0.5 - (i % 2) * 0.25, 0, -(i - 3) * 0.16); p.hang.push(f); }
    const w = p.weapon = pivot(p.handR, 0, 0, 0.04); w.rotation.x = Math.PI / 2; shape(w, CYL, [0.045, 1.5, 0.045], 0, 0.32, 0, 0x4a3020); box(w, 0.5, 0.36, 0.36, 0, 1.08, 0, 0x4a4448); for (const s of [-1, 1]) { box(w, 0.08, 0.42, 0.42, s * 0.27, 1.08, 0, 0x8a7a70); p.glow.push(lit(box(w, 0.05, 0.22, 0.22, s * 0.32, 1.08, 0, HOT, GL))); } p.glow.push(lit(box(w, 0.4, 0.06, 0.38, 0, 1.08, 0, HOT, GL)));
    p.two = true; return [g, p];
  },
  // Slim, white steel, a horned mask, two curved blades and a cloak of ice feathers.
  boreal() {
    const STEEL = 0xd8ecf8, DEEP = 0x2a4a6a, ICE = 0xbff4ff, GL = 0x55c8ff, { g, p } = rig({ leg: 0.74, hip: 0.11, wide: 0.27, dark: DEEP, skin: STEEL, limb: 0.12 }), T = p.torso;
    box(T, 0.3, 0.26, 0.2, 0, 0.1, 0, DEEP); box(T, 0.44, 0.32, 0.27, 0, 0.42, 0, STEEL); lit(shape(T, OCTA, [0.08, 0.13, 0.06], 0, 0.43, 0.15, ICE, GL)); box(T, 0.36, 0.06, 0.24, 0, 0.0, 0, 0x8fb8d8);
    for (const s of [-1, 1]) { const sk = shape(T, SPIKE, [0.12, 0.46, 0.05], s * 0.12, -0.02, 0.09, DEEP); sk.rotation.x = Math.PI; for (let i = 0; i < 3; i++) { const f = shape(T, SPIKE, [0.05, 0.3 - i * 0.06, 0.05], s * (0.27 + i * 0.05), 0.55 - i * 0.02, -0.02, i ? ICE : STEEL, i ? GL : 0); f.rotation.z = -s * (0.5 + i * 0.35); } }
    const c = p.cape = pivot(T, 0, 0.56, -0.15); for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { const f = shape(c, LEAF, [0.075, 0.2, 0.02], (i - 2) * 0.11 * (1 + r * 0.14), -0.12 - r * 0.24, -0.04 - r * 0.05, (r + i) % 2 ? 0x8fc8e8 : STEEL, r === 3 ? GL : 0x0a2a40); f.rotation.z = (i - 2) * 0.08; }
    const H = p.head; box(H, 0.22, 0.26, 0.22, 0, 0.14, 0, DEEP); box(H, 0.2, 0.22, 0.05, 0, 0.14, 0.12, STEEL); for (const s of [-1, 1]) { const e = lit(box(H, 0.075, 0.03, 0.03, s * 0.055, 0.17, 0.15, 0xffffff, GL)); e.rotation.z = s * 0.25; p.glow.push(e); const h = shape(H, SPIKE, [0.04, 0.4, 0.04], s * 0.1, 0.24, -0.02, ICE, GL); h.rotation.set(-0.5, 0, -s * 0.35); } for (let i = 0; i < 4; i++) { const h = shape(H, LEAF, [0.05, 0.22, 0.03], (i - 1.5) * 0.05, 0.05 - i % 2 * 0.06, -0.14, 0xeaf8ff); p.hang.push(h); }
    for (const [hand, s] of [[p.handL, -1], [p.handR, 1]]) { const w = pivot(hand, 0, 0, 0.02); w.rotation.x = Math.PI / 2 - 0.25; box(w, 0.05, 0.22, 0.05, 0, 0, 0, DEEP); box(w, 0.2, 0.04, 0.07, 0, 0.12, 0, STEEL); for (let i = 0; i < 5; i++) { const b = lit(box(w, 0.075 - i * 0.008, 0.24, 0.02, s * i * i * 0.012, 0.25 + i * 0.22, 0, ICE, GL)); b.rotation.z = -s * i * 0.09; p.glow.push(b); } if (s > 0) p.weapon = w; else p.weaponL = w; }
    return [g, p];
  },
  // Antlers in flower, a cloak of leaves and a living staff.
  zarza() {
    const BARK = 0x5a4030, MOSS = 0x4a7a30, LEAFY = 0x7ac040, PETAL = 0xff7ab0, GL = 0x60c020, { g, p } = rig({ leg: 0.66, hip: 0.13, wide: 0.29, dark: 0x3a2a20, skin: BARK, limb: 0.13 }), T = p.torso;
    box(T, 0.34, 0.3, 0.22, 0, 0.12, 0, BARK); box(T, 0.44, 0.3, 0.28, 0, 0.42, 0, MOSS); for (let i = 0; i < 5; i++) { const v = box(T, 0.03, 0.34, 0.03, -0.16 + i * 0.08, 0.28, 0.15 - Math.abs(i - 2) * 0.015, i % 2 ? LEAFY : BARK); v.rotation.z = (i - 2) * 0.2; } const core = lit(shape(T, ICO, 0.085, 0, 0.42, 0.16, 0xe8ffb0, 0x9dff5a)); p.glow.push(core);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + r * 0.3, f = shape(T, LEAF, [0.09, 0.26, 0.03], Math.sin(a) * (0.2 + r * 0.05), -0.12 - r * 0.17, Math.cos(a) * (0.15 + r * 0.05), (i + r) % 3 ? MOSS : LEAFY); f.rotation.set(Math.cos(a) * -0.35, a, 0); p.hang.push(f); }
    const c = p.cape = pivot(T, 0, 0.58, -0.14); for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) shape(c, LEAF, [0.12, 0.2, 0.025], (i - 2) * 0.13, -0.08 - r * 0.2, -0.05 - r * 0.045, (r * 2 + i) % 3 ? MOSS : 0x2f5a24).rotation.z = (i - 2) * 0.14; for (const s of [-1, 1]) shape(T, ICO, [0.17, 0.13, 0.17], s * 0.3, 0.6, 0, LEAFY);
    const H = p.head; box(H, 0.23, 0.26, 0.22, 0, 0.14, 0, 0xb8946a); box(H, 0.25, 0.1, 0.24, 0, 0.27, -0.01, MOSS); for (const s of [-1, 1]) { p.glow.push(lit(box(H, 0.055, 0.045, 0.03, s * 0.06, 0.16, 0.12, 0xe8ffb0, 0x9dff5a))); const a = pivot(H, s * 0.09, 0.3, 0); a.rotation.z = -s * 0.45; box(a, 0.045, 0.36, 0.045, 0, 0.18, 0, BARK); const a2 = pivot(a, 0, 0.3, 0); a2.rotation.z = s * 0.7; box(a2, 0.035, 0.26, 0.035, 0, 0.12, 0, BARK); const a3 = pivot(a, 0, 0.18, 0); a3.rotation.z = -s * 0.9; box(a3, 0.03, 0.2, 0.03, 0, 0.1, 0, BARK); for (const [q, y] of [[a2, 0.27], [a3, 0.22], [a, 0.38]]) { for (let i = 0; i < 4; i++) { const f = shape(q, LEAF, [0.03, 0.065, 0.02], Math.sin(i * 1.57) * 0.045, y, Math.cos(i * 1.57) * 0.045, PETAL, 0x7a1040); f.rotation.x = Math.cos(i * 1.57) * 0.8; f.rotation.z = -Math.sin(i * 1.57) * 0.8; } lit(shape(q, ICO, 0.025, 0, y + 0.02, 0, 0xffe066, 0xffc020)); } }
    const w = p.weapon = pivot(p.handR, 0, 0, 0.03); w.rotation.x = Math.PI / 2 - 0.5; for (let i = 0; i < 6; i++) { const s = box(w, 0.06, 0.32, 0.06, Math.sin(i * 1.3) * 0.03, -0.4 + i * 0.28, Math.cos(i * 1.3) * 0.03, i % 2 ? BARK : 0x6a5038); s.rotation.z = Math.sin(i * 2) * 0.16; } const fl = p.flower = pivot(w, 0, 1.28, 0); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, q = pivot(fl, 0, 0, 0); q.rotation.y = a; const f = shape(q, LEAF, [0.07, 0.17, 0.03], 0, 0.1, 0.1, PETAL, 0x8a1850); f.rotation.x = 0.7; p.own.push(f); } p.glow.push(lit(shape(fl, ICO, 0.09, 0, 0.08, 0, 0xffe066, 0xffc020)));
    return [g, p];
  },
  // A long coat, goggles, two coils on her back and a rail rifle longer than she is tall.
  voltia() {
    const COAT = 0x2a3058, TRIM = 0xe8b830, EL = 0xffe878, GL = 0xffc020, { g, p } = rig({ leg: 0.7, hip: 0.12, wide: 0.28, dark: 0x1c2038, skin: 0x3a4478, limb: 0.13 }), T = p.torso;
    box(T, 0.36, 0.3, 0.22, 0, 0.12, 0, 0x1c2038); box(T, 0.46, 0.34, 0.29, 0, 0.42, 0, COAT); box(T, 0.06, 0.62, 0.02, -0.07, 0.26, 0.15, TRIM); box(T, 0.06, 0.62, 0.02, 0.07, 0.26, 0.15, TRIM); box(T, 0.4, 0.06, 0.24, 0, 0.0, 0, 0x8a6a20); p.glow.push(lit(box(T, 0.09, 0.07, 0.04, 0, 0.0, 0.13, EL, GL)));
    for (const s of [-1, 1]) { const t = pivot(T, s * 0.13, -0.04, -0.02); box(t, 0.2, 0.62, 0.04, 0, -0.28, -0.1, COAT); box(t, 0.2, 0.05, 0.045, 0, -0.57, -0.1, TRIM); box(t, 0.04, 0.5, 0.2, s * 0.1, -0.24, 0, COAT); p.hang.push(t); box(T, 0.2, 0.09, 0.28, s * 0.27, 0.6, 0, TRIM); const c = pivot(T, s * 0.14, 0.5, -0.22); c.rotation.set(-0.35, 0, -s * 0.2); shape(c, CYL, [0.05, 0.5, 0.05], 0, 0.25, 0, 0x4a5478); for (let i = 0; i < 3; i++) { const r = shape(c, RING, [0.09, 0.09, 0.2], 0, 0.14 + i * 0.12, 0, 0xd07a30); r.rotation.x = Math.PI / 2; } p.glow.push(lit(shape(c, ICO, 0.075, 0, 0.55, 0, EL, GL))); (p.coils ||= []).push(c); }
    const H = p.head; box(H, 0.23, 0.25, 0.22, 0, 0.14, 0, 0xc89070); box(H, 0.25, 0.1, 0.06, 0, 0.17, 0.1, 0x1c2038); for (const s of [-1, 1]) { const l = lit(shape(H, CYL, [0.055, 0.04, 0.055], s * 0.065, 0.17, 0.14, 0x9ff6ff, 0x40a0ff)); l.rotation.x = Math.PI / 2; p.glow.push(l); } for (let i = 0; i < 9; i++) { const h = shape(H, SPIKE, [0.055, 0.2 + (i % 3) * 0.07, 0.055], ((i % 3) - 1) * 0.08, 0.24, 0.07 - Math.floor(i / 3) * 0.08, i % 2 ? 0xffe066 : 0xf2b020, 0x3a2800); h.rotation.set(-0.35 - Math.floor(i / 3) * 0.45, 0, -((i % 3) - 1) * 0.45); } box(T, 0.34, 0.12, 0.28, 0, 0.64, -0.01, 0xd04a3a); const sc = box(T, 0.1, 0.5, 0.04, 0.12, 0.42, -0.2, 0xd04a3a); p.hang.push(sc);
    const w = p.weapon = pivot(p.handR, 0, 0, 0.05); w.rotation.x = Math.PI + 0.06; box(w, 0.1, 0.5, 0.16, 0, 0.05, 0, 0x2a2f44); box(w, 0.08, 0.2, 0.12, 0, -0.26, -0.03, 0x8a6a20); for (const s of [-1, 1]) box(w, 0.035, 1.25, 0.06, s * 0.055, 0.85, 0, 0x6a748c); for (let i = 0; i < 5; i++) p.glow.push(lit(box(w, 0.06, 0.05, 0.075, 0, 0.42 + i * 0.23, 0, EL, GL))); box(w, 0.05, 0.3, 0.06, 0, 0.1, 0.13, 0x1c2038); lit(box(w, 0.04, 0.03, 0.05, 0, 0.26, 0.13, 0xff5a5a, 0xff2020)); p.muzzle = pivot(w, 0, 1.5, 0); p.two = true; return [g, p];
  },
  // No legs: a hood, a white mask and rags that end in smoke. Two hooked knives.
  umbra() {
    const RAG = 0x2a1c48, DEEP = 0x140c26, EDGE = 0x6a4aa8, GL = 0x9a40ff, { g, p } = rig({ leg: 0.7, hip: 0.1, wide: 0.26, dark: DEEP, skin: RAG, limb: 0.11 }), T = p.torso; p.legL.visible = p.legR.visible = false; p.float = true;
    box(T, 0.34, 0.34, 0.22, 0, 0.38, 0, RAG); box(T, 0.26, 0.28, 0.18, 0, 0.1, 0, DEEP); for (const s of [-1, 1]) { const st = box(T, 0.05, 0.5, 0.03, s * 0.07, 0.34, 0.12, EDGE, 0x1a0a30); st.rotation.z = s * 0.3; const sh = shape(T, SPIKE, [0.1, 0.3, 0.08], s * 0.2, 0.54, 0, DEEP); sh.rotation.z = -s * 1.2; }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + r * 0.4, q = pivot(T, Math.sin(a) * (0.15 - r * 0.02), -0.04 - r * 0.2, Math.cos(a) * (0.12 - r * 0.02)), f = shape(q, SPIKE, [0.085 - r * 0.012, 0.42, 0.03], 0, 0, 0, r === 2 ? EDGE : r ? DEEP : RAG, r === 2 ? 0x3a1470 : 0); f.rotation.x = Math.PI; q.userData.a = a; q.userData.r = r; p.hang.push(q); }
    const H = p.head; shape(H, ICO, [0.21, 0.24, 0.21], 0, 0.15, -0.03, DEEP); const hood = shape(H, SPIKE, [0.2, 0.4, 0.22], 0, 0.17, -0.06, RAG); hood.rotation.x = -0.55; box(H, 0.17, 0.23, 0.04, 0, 0.12, 0.145, 0xf0ecff); box(H, 0.02, 0.23, 0.045, 0.03, 0.12, 0.148, 0x6a5a8a); for (const s of [-1, 1]) { const e = lit(box(H, 0.06, 0.028, 0.03, s * 0.045, 0.15, 0.16, 0xd0a0ff, GL)); e.rotation.z = s * 0.4; p.glow.push(e); }
    for (const [hand, s] of [[p.handL, -1], [p.handR, 1]]) { const w = pivot(hand, 0, 0, 0.02); w.rotation.x = Math.PI / 2; box(w, 0.04, 0.2, 0.04, 0, 0, 0, 0x0a0614); for (let i = 0; i < 5; i++) { const b = lit(box(w, 0.06 - i * 0.008, 0.15, 0.018, s * i * i * 0.02, 0.16 + i * 0.125, 0, i > 2 ? 0xe0c0ff : EDGE, i > 2 ? GL : 0x3a1470)); b.rotation.z = -s * i * 0.18; p.glow.push(b); } if (s > 0) p.weapon = w; else p.weaponL = w; }
    p.orbs = []; for (let i = 0; i < 3; i++) { const o = lit(shape(g, OCTA, 0.06, 0, 1, 0, 0xc080ff, GL)); p.orbs.push(o); } return [g, p];
  },
};
export function hero(id, scale = 1) {
  const [g, p] = (BODY[id] || BODY.brasa)(); g.userData.parts = p; g.userData.hero = id; V.bake(g); g.scale.setScalar(scale);
  g.traverse(o => { if (o.isMesh && o.scale.length() < 0.2) o.castShadow = false; }); return g;
}
// The pose of a moment. Everything is set from zero each frame, so acts never leave anything crooked.
export function poseHero(g, t, s = {}) {
  const p = g.userData.parts, id = g.userData.hero, w = s.moving ? Math.sin(t * 10) : 0, k = clamp(s.k ?? 0), act = s.act, br = Math.sin(t * 2.2) * 0.02;
  const P = { armL: [0.15, 0, -0.14], armR: [0.15, 0, 0.14], fL: -0.35, fR: -0.35, torso: [0, 0, 0], y: 0, spin: 0 };
  if (id === 'voltia') { P.armR = [-1.15, -0.25, 0.1]; P.fR = -0.35; P.armL = [-1.25, 0.65, 0]; P.fL = -0.3; } else if (id === 'brasa') { P.armR = [-0.3, 0, 0.25]; P.fR = -0.9; P.armL = [0.1, 0, -0.3]; } else if (id === 'zarza') { P.armR = [-0.5, 0, 0.2]; P.fR = -0.7; }
  if (s.moving) { P.armL[0] += w * 0.45; if (id !== 'voltia' && id !== 'brasa') P.armR[0] -= w * 0.45; P.torso[0] = 0.12; P.y = Math.abs(Math.cos(t * 10)) * 0.05; }
  if (act === 'smash') { const up = smooth(k / 0.45), dn = smooth((k - 0.5) / 0.14), back = smooth((k - 0.75) / 0.25), a = (-2.7 * up + 3.1 * dn) * (1 - back); P.armR = [a - 0.3 * (1 - back), 0, 0.1]; P.armL = [a - 0.2 * (1 - back), 0, -0.1]; P.fL = P.fR = -0.3; P.torso[0] = (-0.35 * up + 0.95 * dn) * (1 - back); P.y = Math.sin(Math.min(1, k / 0.62) * Math.PI) * (s.leap || 0.1); }
  else if (act === 'slash') { const a = smooth(k / 0.3) * -1.2 + smooth((k - 0.3) / 0.3) * 2.8; P.armR = [-1.3, a - 0.3, 0.5]; P.armL = [-1.3, -a + 0.3, -0.5]; P.fL = P.fR = -0.2; P.torso = [0.2, a * 0.35, 0]; }
  else if (act === 'spin') { P.spin = smooth(k) * Math.PI * 4; P.armR = [-0.2, 0, 1.5]; P.armL = [-0.2, 0, -1.5]; P.fL = P.fR = -0.1; }
  else if (act === 'cast') { const a = Math.sin(Math.min(1, k * 1.15) * Math.PI); P.armR = [-2.5 * a, 0, 0.35 * a]; P.armL = [-2.5 * a, 0, -0.35 * a]; P.fL = P.fR = -0.2; P.torso[0] = -0.2 * a; P.y = 0.16 * a; }
  else if (act === 'shoot') { const r = k > 0.5 ? (1 - k) * 2 : 0; P.armR = [-1.45 - r * 0.25, -0.15, 0.05]; P.fR = -0.08 - r * 0.5; P.armL = [-1.5, 0.6, 0]; P.torso[0] = -0.1 * r; }
  else if (act === 'stab') { const a = Math.sin(clamp(k) * Math.PI); P.armR = [-1.6 * a, 0, 0.1]; P.armL = [-1.6 * a, 0, -0.1]; P.fL = P.fR = -0.1; P.torso[0] = 0.5 * a; }
  const kn = s.down || 0; if (kn) { P.torso = [0.45 * kn, 0, 0]; P.y = -p.leg * 0.45 * kn; P.armL = [0.2, 0, -0.1]; P.armR = [-0.6 * kn, 0, 0.1]; P.fR = -0.5; }
  p.torso.rotation.set(P.torso[0], P.torso[1] + (s.look || 0), P.torso[2] + w * 0.03); p.torso.position.y = p.leg + br; p.b.position.y = P.y + (p.float ? 0.16 + Math.sin(t * 2.6) * 0.07 : 0); p.b.rotation.y = P.spin;
  p.armL.rotation.set(...P.armL); p.armR.rotation.set(...P.armR); p.armLf.rotation.x = P.fL; p.armRf.rotation.x = P.fR; p.head.rotation.x = -P.torso[0] * 0.6 + br; p.head.rotation.y = Math.sin(t * 0.7) * (s.moving || act ? 0 : 0.25);
  p.legL.rotation.x = w * 0.75 - kn * 1.5; p.legR.rotation.x = -w * 0.75 + kn * 0.25; p.legLk.rotation.x = Math.max(0, -w) * 0.8 + kn * 1.5; p.legRk.rotation.x = Math.max(0, w) * 0.8 + kn * 1.35;
  if (p.cape) p.cape.rotation.x = 0.12 + (s.moving ? 0.45 : 0) + Math.sin(t * 3) * 0.05 + (act ? 0.25 : 0);
  const flare = 1 + 0.25 * Math.sin(t * 6) + (s.rage ? 0.5 : 0) + (g.userData.hit || 0) * 0.9; g.userData.hit = Math.max(0, (g.userData.hit || 0) - 0.08);
  for (const m of p.glow) { const b = m.userData.s0 ||= m.scale.clone(); m.scale.copy(b).multiplyScalar(0.9 + 0.12 * flare); }
  if (id === 'brasa') p.hang.forEach((f, i) => { f.scale.y = 0.3 + (i % 3) * 0.08 + Math.sin(t * 14 + i * 2) * 0.06 + (s.rage ? 0.14 : 0); });
  else if (id === 'umbra') { p.hang.forEach((q, i) => { q.rotation.x = Math.sin(t * 3 + i) * 0.16 - Math.cos(q.userData.a) * 0.1 * q.userData.r + (s.moving ? 0.5 : 0); q.rotation.z = Math.cos(t * 2.4 + i * 1.7) * 0.16; }); p.orbs.forEach((o, i) => { const a = t * 2 + i * 2.09; o.position.set(Math.cos(a) * 0.7, 1.1 + Math.sin(t * 3 + i) * 0.2, Math.sin(a) * 0.7); }); }
  else p.hang.forEach((f, i) => { f.rotation.x = (f.userData.rx ??= f.rotation.x) + Math.sin(t * 2.6 + i) * 0.05 + (s.moving ? -0.18 : 0); });
  if (p.flower) p.flower.rotation.y = t * 0.8;
}

// ---------------- At home ----------------
const inside = e => e.hp > 0 && (e.state === 'inside' || e.state === 'door' || e.state === 'entering') && !e.def.eater && (e.vis ?? 1) > 0.3 && !(e.inv > 0 || e.under);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export class Mercs {
  constructor(g) { this.g = g; this.units = []; this.fx = []; }
  // After loading, hiring or levelling up: one body for each in the save.
  sync() {
    const g = this.g, list = g.mission ? [] : M.mercList(g.save); for (const u of this.units) if (!list.some(m => m.id === u.id)) { g.scene.remove(u.mesh); g.allies = g.allies.filter(a => a !== u); } this.units = this.units.filter(u => list.some(m => m.id === u.id));
    list.forEach((m, i) => { const d = M.MERCS[m.id]; let u = this.units.find(x => x.id === m.id);
      if (!u) { const mesh = hero(m.id, 1.02), a = 0.8 + i * 1.1; g.scene.add(mesh); u = { merc: true, id: m.id, def: d, mesh, pos: v3(Math.sin(a) * 4, 0, 3.2 + Math.cos(a) * 1.4), dir: v3(0, 0, 1), cool: 0, clocks: d.skills.map((x, j) => 3 + j * 4), act: null, actT: 0, actD: 1, down: 0, moving: false, seed: Math.random(), maxHp: 1, hp: 1, dmg: 0, kills: 0 }; this.units.push(u); }
      if (u.mesh.parent !== g.scene) g.scene.add(u.mesh); u.m = m; u.k = M.mercK(m); });
  }
  clear() { for (const u of this.units) this.g.scene.remove(u.mesh); this.units = []; for (const f of this.fx) for (const o of f.objs) this.g.scene.remove(o); this.fx = []; }
  waveStart() { const g = this.g, k = M.dmgScale(M.effWave(g.save, g.save.wave + 1)) * M.alertDmg(g.save); for (const u of this.units) { u.maxHp = u.hp = 110 * k * u.def.tough * u.k; u.down = 0; u.dmg = 0; u.kills = 0; u.clocks = u.def.skills.map((x, j) => 2.5 + j * 3); if (!g.allies.includes(u)) g.allies.push(u); } if (this.units.length) g.after(3, () => { const u = rnd(this.units); if (u && g.phase === 'wave') g.floatText(`«${u.def.line}»`, u.pos.x, 2.6, u.pos.z, 'say'); }); }
  waveEnd() { for (const u of this.units) { u.down = 0; u.hp = u.maxHp; u.mesh.visible = true; } for (const f of this.fx) { for (const o of f.objs) this.g.scene.remove(o); f.end?.(); } this.fx = []; }
  hurt(u, dmg) {
    if (u.down > 0 || u.actT > 0) return; const g = this.g; u.hp -= dmg; u.mesh.userData.hit = 1;
    if (u.hp <= 0) { u.hp = 0; u.down = M.MERC_DOWN; g.allies = g.allies.filter(a => a !== u); g.explosionFx(u.pos.x, u.pos.z, 1, u.def.color, 0.6); g.note(`${u.def.name} cae`, 'warn'); g.floatText(`${u.def.name}: vuelvo en ${M.MERC_DOWN} s`, u.pos.x, 2, u.pos.z, 'say'); }
  }
  hit(u, e, share, boss) { const g = this.g; if (!e || e.hp <= 0) return; const before = e.hp, d = Math.max(1, g.pw.dmgOf(e, Math.min(0.95, share * u.k), boss * u.k)); g.hitEnemy(e, d, 'ally'); u.dmg += Math.min(d, before); if (e.hp <= 0) u.kills++; }
  foes(at, r) { return this.g.enemies.filter(e => inside(e) && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < r); }
  cast(u, j, e) { return SKILLS[u.id][j](this, u, e); }
  play(u, act, secs, leap = 0) { u.act = act; u.actT = u.actD = secs; u.leap = leap; }
  fxRun(secs, step, objs = [], end = null) { for (const o of objs) this.g.scene.add(o); this.fx.push({ t: 0, secs, step, objs, end }); }
  tick(dt) {
    if (!this.units.length) return; const g = this.g;
    for (const f of this.fx) { f.t += dt; f.step(Math.min(1, f.t / f.secs), dt, f.t); if (f.t >= f.secs) { for (const o of f.objs) g.scene.remove(o); f.end?.(); f.done = true; } } this.fx = this.fx.filter(f => !f.done);
    if (g.phase !== 'wave') { this.idle(dt); return; }
    for (const u of this.units) {
      if (u.down > 0) { u.down -= dt; if (u.down <= 0) { u.hp = u.maxHp; g.allies.push(u); g.ringFx(u.pos.x, 0.2, u.pos.z, u.def.color, 3, 0.7); g.burst(u.pos.x, 0.8, u.pos.z, u.def.color, 24, 4); } continue; }
      u.cool -= dt; for (let j = 0; j < u.clocks.length; j++) u.clocks[j] -= dt; if (u.actT > 0) { u.actT -= dt; if (u.busy) continue; } if (u.pet && u.busy) continue;
      // Where to go: with you, or at the thickest group of the station (looked up twice a second).
      if ((u.think = (u.think || 0) - dt) <= 0) { u.think = 0.5; u.target = this.pick(u); }
      const e = u.target && g.enemies.includes(u.target) && inside(u.target) ? u.target : null, d = e ? Math.hypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z) : 99, reach = u.def.range + (e?.def.radius || 0);
      const home = u.m.m === 'follow' && !g.player.dead ? g.player.pos : null, goal = e && d > reach * 0.85 ? e.pos : !e && home && Math.hypot(home.x - u.pos.x, home.z - u.pos.z) > 3 ? home : null;
      if (e && u.def.range > 5 && d < 3) this.walk(u, { x: u.pos.x * 2 - e.pos.x, z: u.pos.z * 2 - e.pos.z }, dt, true); else if (goal) this.walk(u, goal, dt); else u.moving = false;
      if (e) { u.dir.set(e.pos.x - u.pos.x, 0, e.pos.z - u.pos.z); if (d <= reach && u.cool <= 0) { u.cool = u.def.every; this.basic(u, e); } for (let j = 0; j < u.clocks.length; j++) if (u.clocks[j] <= 0 && !u.busy && (d < 11 || u.id === 'umbra')) { if (this.cast(u, j, e) !== false) { u.clocks[j] = u.def.skills[j].every * (1 + Math.random() * 0.15); u.think = 0.2; } else u.clocks[j] = 1.5; break; } }
    }
  }
  pick(u) {
    const g = this.g, boss = g.spRun?.boss, near = u.m.m === 'follow' && !g.player.dead ? g.player.pos : u.pos, list = g.enemies.filter(e => inside(e) && !e.def.static && (u.m.m !== 'follow' || Math.hypot(e.pos.x - near.x, e.pos.z - near.z) < 12)); if (!list.length) return null; if (boss && list.includes(boss) && Math.hypot(boss.pos.x - u.pos.x, boss.pos.z - u.pos.z) < 14) return boss;
    // The reactor under attack: those not following you go there first (the thickest group at it).
    if (u.m.m !== 'follow' && g.coreFoes?.length) { const at = g.coreFoes.filter(e => inside(e)); if (at.length) { let b = null, bn = -1; for (const e of at) { let n = 0; for (const o of at) if (Math.abs(o.pos.x - e.pos.x) < 3 && Math.abs(o.pos.z - e.pos.z) < 3) n++; if (n > bn) { bn = n; b = e; } } return b; } }
    let best = null, bs = -1; const step = Math.max(1, Math.floor(list.length / 40)); for (let i = Math.floor(Math.random() * step); i < list.length; i += step) { const e = list[i]; let n = e.lead ? 5 : 1; for (let j = 0; j < list.length; j += step) if (Math.abs(list[j].pos.x - e.pos.x) < 3 && Math.abs(list[j].pos.z - e.pos.z) < 3) n++; const s = n / (4 + Math.hypot(e.pos.x - near.x, e.pos.z - near.z)); if (s > bs) { bs = s; best = e; } } return best;
  }
  walk(u, goal, dt, straight = false) {
    const g = this.g, step = straight ? goal : g.robotGoalStep(u, goal); if (step.tp) { if (Math.hypot(Math.round(u.pos.x) - u.pos.x, Math.round(u.pos.z) - u.pos.z) < 0.3) { u.portalLock = null; g.usePortal(u, u.pos); return; } step.x = Math.round(u.pos.x); step.z = Math.round(u.pos.z); }
    const dx = step.x - u.pos.x, dz = step.z - u.pos.z, l = Math.hypot(dx, dz); u.moving = l > 0.03; if (!u.moving) return; const s = Math.min(l, u.def.speed * dt) / l, nx = u.pos.x + dx * s, nz = u.pos.z + dz * s; if (!g.solidAround(nx, u.pos.z, 0.2)) u.pos.x = nx; if (!g.solidAround(u.pos.x, nz, 0.2)) u.pos.z = nz; u.dir.set(dx, 0, dz);
  }
  idle(dt) {
    const g = this.g; this.units.forEach((u, i) => { u.actT = Math.max(0, u.actT - dt); if ((u.idleT = (u.idleT || 0) - dt) <= 0) { u.idleT = 5 + Math.random() * 8; const a = Math.random() * 6.28, r = 3 + Math.random() * 2; u.goal = { x: Math.round(Math.sin(a) * r), z: Math.round(Math.cos(a) * r) }; if (!g.walkable(u.goal.x, u.goal.z)) u.goal = null; } if (u.goal && Math.hypot(u.goal.x - u.pos.x, u.goal.z - u.pos.z) > 0.4) this.walk(u, u.goal, dt * 0.45); else u.moving = false; });
  }
  basic(u, e) {
    const g = this.g, c = u.def.color, x = e.pos.x, z = e.pos.z;
    if (u.id === 'brasa') { this.play(u, 'smash', 0.6); g.after(0.32, () => { g.explosionFx(x, z, 0.7, c, 0.3); for (const o of this.foes({ x, z }, 1.8)) this.hit(u, o, 0.12, 0.0006); }); }
    else if (u.id === 'zarza') { this.play(u, 'cast', 0.5); this.bolt(u, e, 0x9dff5a, 0.14, 0.0006); }
    else if (u.id === 'voltia') { this.play(u, 'shoot', 0.4); g.lightning([v3(u.pos.x + u.dir.x * 0.1, 1.1, u.pos.z), v3(x, 0.7, z)], c); g.burst(x, 0.7, z, c, 5, 3); this.hit(u, e, 0.3, 0.0012); }
    else { this.play(u, u.id === 'umbra' ? 'stab' : 'slash', 0.34); slashArc(this, u.pos, Math.atan2(u.dir.x, u.dir.z), c); for (const o of this.foes({ x: (x + u.pos.x) / 2, z: (z + u.pos.z) / 2 }, 1.5)) this.hit(u, o, 0.07, 0.00035); }
  }
  bolt(u, e, color, share, boss) { const m = new THREE.Mesh(OCTA, addM(color, 0.95)); m.scale.setScalar(0.2); const from = v3(u.pos.x, 1.4, u.pos.z); this.fxRun(Math.max(0.12, Math.hypot(e.pos.x - from.x, e.pos.z - from.z) / 16), k => { m.position.set(from.x + (e.pos.x - from.x) * k, 1.4 - 0.8 * k + Math.sin(k * 3.14) * 0.5, from.z + (e.pos.z - from.z) * k); if (Math.random() < 0.6) this.g.burst(m.position.x, m.position.y, m.position.z, color, 1, 0.5); }, [m], () => { this.g.burst(e.pos.x, 0.6, e.pos.z, color, 8, 3); for (const o of this.foes(e.pos, 1.3)) this.hit(u, o, share, boss); }); }
  visuals(dt) {
    const t = this.g.animT; for (const u of this.units) {
      const m = u.mesh, want = Math.atan2(u.dir.x, u.dir.z); let d = want - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * Math.min(1, dt * 12); m.position.set(u.pos.x, 0, u.pos.z); u.kneel = THREE.MathUtils.lerp(u.kneel || 0, u.down > 0 ? 1 : 0, Math.min(1, dt * 6));
      poseHero(m, t + u.seed * 7, { moving: u.moving, act: u.actT > 0 ? u.act : null, k: 1 - u.actT / u.actD, down: u.kneel > 0.02 ? u.kneel : 0, leap: u.leap });
    }
  }
}
export function slashArc(host, at, yaw, color, r = 1.7) { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.55, r, 20, 1, -0.9, 1.8), addM(color, 0.8)); m.rotation.set(-Math.PI / 2, 0, yaw - Math.PI / 2, 'YXZ'); m.rotation.set(-Math.PI / 2, 0, yaw - Math.PI / 2); m.position.set(at.x, 0.7, at.z); host.fxRun(0.2, k => { m.material.opacity = 0.8 * (1 - k); m.scale.setScalar(0.8 + k * 0.4); }, [m], () => m.geometry.dispose()); }
const line = (color, w, L) => { const m = new THREE.Mesh(V.BOX, addM(color, 0.95)); m.scale.set(w, w, L); return m; };

// What each skill does. (h: the Mercs, u: the one that does it, e: what it is fighting.) Returning false means «not now».
const SKILLS = {
  brasa: [(h, u, e) => {
    const g = h.g, from = u.pos.clone(), to = v3(e.pos.x, 0, e.pos.z); if (!g.walkable(Math.round(to.x), Math.round(to.z))) return false; u.busy = true; h.play(u, 'smash', 0.8, 1.6); h.fxRun(0.5, k => { u.pos.lerpVectors(from, to, smooth(k)); }, [], () => { u.busy = false; g.explosionFx(to.x, to.z, 2.4, 0xff7a2a, 0.4); W.shockwave(g, to.x, to.z, { color: 0xff7a2a, radius: 4.5, secs: 0.6, push: 0.6, stun: 0.5 }); for (const o of h.foes(to, 4)) h.hit(u, o, 0.45, 0.004); });
  }, (h, u, e) => {
    const g = h.g, a = Math.atan2(e.pos.x - u.pos.x, e.pos.z - u.pos.z), L = 8, m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, L), addM(0xff5a10, 0.75)), o = u.pos.clone(); m.rotation.set(-Math.PI / 2, 0, a); m.position.set(o.x + Math.sin(a) * L / 2, 0.08, o.z + Math.cos(a) * L / 2); h.play(u, 'smash', 0.6); let tick = 0.3;
    h.fxRun(6, (k, dt) => { m.material.opacity = (0.5 + Math.random() * 0.3) * (1 - k * k); if (Math.random() < dt * 30) { const s = Math.random() * L; g.burst(o.x + Math.sin(a) * s, 0.2, o.z + Math.cos(a) * s, Math.random() < 0.5 ? 0xffb040 : 0xff5a10, 1, 2.4); } if ((tick -= dt) <= 0) { tick = 0.4; for (const x of g.enemies) { if (!inside(x) || x.def.air) continue; const dx = x.pos.x - o.x, dz = x.pos.z - o.z, s = dx * Math.sin(a) + dz * Math.cos(a), l = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (s > 0 && s < L && l < 0.95) h.hit(u, x, 0.06, 0.0004); } } }, [m]);
  }, (h, u) => {
    const g = h.g, hurt = [...g.structures.filter(s => !s.dead).map(o => ({ o, x: o.x, z: o.z })), ...[...g.hatches.values()].filter(x => !x.broken).map(o => ({ o, x: o.cx, z: o.cz }))].filter(s => s.o.hp < s.o.maxHp * 0.75 && Math.hypot(s.x - u.pos.x, s.z - u.pos.z) < 7).sort((a, b) => a.o.hp / a.o.maxHp - b.o.hp / b.o.maxHp).slice(0, 4); if (!hurt.length) return false; h.play(u, 'smash', 0.6); for (const { o, x, z } of hurt) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.25); g.burst(x, 0.9, z, 0xffd060, 12, 3); g.ringFx(x, 0.2, z, 0xffd060, 1.4, 0.5); }
  }],
  boreal: [(h, u) => {
    const g = h.g, l = h.foes(u.pos, 7).filter(o => g.walkable(Math.round(o.pos.x), Math.round(o.pos.z))).sort(() => Math.random() - 0.5).slice(0, 6); if (l.length < 2) return false; u.busy = true; h.play(u, 'slash', 0.13 * l.length + 0.1); let i = -1, a = u.pos.clone(), b = a;
    h.fxRun(0.13 * l.length, k => { const j = Math.min(l.length - 1, Math.floor(k * l.length)); if (j !== i) { if (i >= 0) { const o = l[i]; h.hit(u, o, 0.4, 0.002); slashArc(h, b, Math.random() * 6, 0x9ff6ff, 1.6); g.burst(b.x, 0.7, b.z, 0xd0faff, 8, 3); } i = j; a = u.pos.clone(); b = l[j].pos.clone(); u.dir.set(b.x - a.x, 0, b.z - a.z); } const f = k * l.length - j; u.pos.lerpVectors(a, b, clamp(f)); if (g.frameN % 2) g.burst(u.pos.x, 0.7, u.pos.z, 0x9ff6ff, 2, 0.6); }, [], () => { u.busy = false; h.hit(u, l[l.length - 1], 0.4, 0.002); });
  }, (h, u) => { const g = h.g, l = h.foes(u.pos, 6); if (l.length < 5) return false; h.play(u, 'cast', 0.8); W.shockwave(g, u.pos.x, u.pos.z, { color: 0xbff4ff, radius: 6, secs: 0.7, tilt: false }); W.crystalRain(g, u.pos.x, u.pos.z, { color: 0xbff4ff, radius: 5, n: 14, secs: 1.2 }); for (const o of l) { if (!o.def.boss) o.holdT = Math.max(o.holdT || 0, 3); o.slow = Math.max(o.slow || 0, 4); h.hit(u, o, 0.1, 0.001); g.burst(o.pos.x, 0.6, o.pos.z, 0xd0faff, 3, 1.4); } },
  (h, u) => { const g = h.g; if (!h.foes(u.pos, 7).length) return false; h.play(u, 'spin', 0.7); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, m = new THREE.Mesh(OCTA, addM(0xbff4ff, 0.95)); m.scale.set(0.1, 0.1, 0.45); m.rotation.y = a; const o = u.pos.clone(), seen = new Set(); h.fxRun(0.6, k => { const x = o.x + Math.sin(a) * k * 8, z = o.z + Math.cos(a) * k * 8; m.position.set(x, 0.8, z); for (const q of g.near(x, z)) if (!seen.has(q) && inside(q) && Math.hypot(q.pos.x - x, q.pos.z - z) < 0.9) { seen.add(q); h.hit(u, q, 0.2, 0.001); } }, [m]); } }],
  zarza: [(h, u, e) => {
    const g = h.g, x = e.pos.x, z = e.pos.z, l = h.foes({ x, z }, 3.4); h.play(u, 'cast', 0.7); const objs = []; for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, r = Math.random() * 3.2, s = new THREE.Mesh(SPIKE, V.mat(i % 3 ? 0x4a7a30 : 0x8a3060, i % 3 ? 0x103008 : 0x601030)); s.position.set(x + Math.sin(a) * r, 0, z + Math.cos(a) * r); s.rotation.set((Math.random() - 0.5) * 0.9, 0, (Math.random() - 0.5) * 0.9); s.userData.h = 0.7 + Math.random() * 0.9; objs.push(s); }
    h.fxRun(3, k => { const q = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1; for (const s of objs) s.scale.set(0.12, Math.max(0.01, s.userData.h * q), 0.12); }, objs); g.ringFx(x, 0.1, z, 0x9dff5a, 3.4, 0.6); for (const o of l) { if (!o.def.boss) o.holdT = Math.max(o.holdT || 0, 3); h.hit(u, o, 0.3, 0.003); }
  }, (h, u) => {
    const g = h.g, near = o => Math.hypot((o.pos?.x ?? o.x) - u.pos.x, (o.pos?.z ?? o.z) - u.pos.z) < 7, l = [...g.structures.filter(s => !s.dead), ...g.robots, ...g.machines.filter(m => !m.dead), ...g.allies].filter(o => o.hp < o.maxHp && near(o)); if (l.length < 2) return false; h.play(u, 'cast', 0.9); g.ringFx(u.pos.x, 0.15, u.pos.z, 0xff9ac8, 7, 0.9); for (const o of l) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.12); g.burst(o.pos?.x ?? o.x, 0.9, o.pos?.z ?? o.z, 0xff9ac8, 3, 1.4); } const p = g.player; if (!p.dead && near(p)) p.hp = Math.min(g.playerMax(), p.hp + g.playerMax() * 0.12);
  }, (h, u, e) => {
    const g = h.g, f = new THREE.Group(), x = u.pos.x + Math.sign(e.pos.x - u.pos.x || 1) * 1.2, z = u.pos.z, jaw = []; shape(f, TAPER, [0.12, 1, 0.12], 0, 0.5, 0, 0x4a7a30); for (let i = 0; i < 8; i++) { const q = pivot(f, 0, 1, 0); q.rotation.y = (i / 8) * 6.283; shape(q, LEAF, [0.16, 0.5, 0.07], 0, 0.3, 0.2, i % 2 ? 0xd04080 : 0xff7ab0, 0x601030); jaw.push(q); } lit(shape(f, ICO, 0.2, 0, 1.1, 0, 0xffe066, 0xffb020)); f.position.set(x, 0, z); h.play(u, 'cast', 0.6); let eat = 0.6;
    h.fxRun(10, (k, dt, t) => { f.scale.setScalar(Math.min(1, t * 3, (10 - t) * 3) * 1.3); const open = 0.3 + Math.abs(Math.sin(t * 3.14)) * 0.6; for (const q of jaw) q.children[0].rotation.x = open; if ((eat -= dt) <= 0) { eat = 1; const v = h.foes({ x, z }, 4).filter(o => !o.def.boss && !o.lead && !o.def.static).sort((a, b) => b.hp - a.hp)[0]; if (v) { g.lightning([v3(v.pos.x, 0.5, v.pos.z), v3(x, 1.2, z)], 0xff7ab0); g.burst(x, 1.3, z, 0xff7ab0, 10, 2); h.hit(u, v, 9, 0); } } }, [f]);
  }],
  voltia: [(h, u, e) => {
    const g = h.g, a = Math.atan2(e.pos.x - u.pos.x, e.pos.z - u.pos.z), L = 26, o = u.pos.clone(), m = line(0xffe878, 0.3, L), c = line(0xffffff, 0.1, L); for (const q of [m, c]) { q.position.set(o.x + Math.sin(a) * L / 2, 1, o.z + Math.cos(a) * L / 2); q.rotation.y = a; } h.play(u, 'shoot', 0.6); g.addShake(0.25); g.sound.noise?.(0.3, 0.06, 1800); h.fxRun(0.35, k => { m.scale.x = m.scale.y = 0.45 * (1 - k); m.material.opacity = 1 - k; c.material.opacity = 1 - k; }, [m, c]); for (const x of [...g.enemies]) { if (!inside(x)) continue; const dx = x.pos.x - o.x, dz = x.pos.z - o.z, s = dx * Math.sin(a) + dz * Math.cos(a), l = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (s > 0 && s < L && l < 0.8 + (x.def.radius || 0)) h.hit(u, x, 0.55, 0.005); }
  }, (h, u) => { const g = h.g, l = h.foes(u.pos, 14).sort((a, b) => b.hp - a.hp).slice(0, 10); if (l.length < 3) return false; h.play(u, 'cast', 0.9); l.forEach((o, i) => g.after(0.25 + i * 0.07, () => { if (g.phase !== 'wave') return; g.lightning([v3(o.pos.x, 9, o.pos.z), v3(o.pos.x, 0.4, o.pos.z)], 0xffe878); g.burst(o.pos.x, 0.5, o.pos.z, 0xffe878, 10, 4); for (const q of h.foes(o.pos, 1.4)) h.hit(u, q, q === o ? 0.5 : 0.2, 0.002); })); },
  (h, u) => { const g = h.g, l = g.structures.filter(s => !s.dead && s.type !== 'wall' && Math.hypot(s.x - u.pos.x, s.z - u.pos.z) < 8); if (l.length < 2) return false; h.play(u, 'cast', 0.8); for (const s of l) { s.volt = 8; g.lightning([v3(u.pos.x, 1.6, u.pos.z), v3(s.x, 1, s.z)], 0xffe878); } }],
  umbra: [(h, u) => {
    const g = h.g, e = h.foes(u.pos, 40).filter(o => !o.def.boss && !o.def.static && g.walkable(Math.round(o.pos.x), Math.round(o.pos.z))).sort((a, b) => b.hp - a.hp)[0]; if (!e) return false; g.burst(u.pos.x, 0.9, u.pos.z, 0xb070ff, 20, 3); const s = v3(e.pos.x - Math.sign(e.dir?.x || 1) * 0.7, 0, e.pos.z - Math.sign(e.dir?.z || 1) * 0.3); if (g.walkable(Math.round(s.x), Math.round(s.z))) u.pos.copy(s); else u.pos.set(e.pos.x, 0, e.pos.z); g.burst(u.pos.x, 0.9, u.pos.z, 0xb070ff, 20, 3); u.target = e; h.play(u, 'stab', 0.4); slashArc(h, e.pos, Math.random() * 6, 0xd0a0ff, 1.9); h.hit(u, e, 0.8, 0);
  }, (h, u) => {
    const g = h.g; if (h.foes(u.pos, 6).length < 3) return false; const sh = [0, 1, 2, 3].map(() => { const m = hero('umbra', 0.95); m.traverse(o => { if (o.isMesh) { o.material = addM(0x8a4aff, 0.35); o.castShadow = false; } }); return m; }); let tick = 0;
    h.fxRun(6, (k, dt, t) => { sh.forEach((m, i) => { const a = t * 3 + i * 1.57; m.position.set(u.pos.x + Math.sin(a) * 2.4, 0, u.pos.z + Math.cos(a) * 2.4); m.rotation.y = a + 1.2; poseHero(m, t + i, { act: 'stab', k: (t * 2 + i * 0.25) % 1 }); }); if ((tick -= dt) <= 0) { tick = 0.5; const l = h.foes(u.pos, 3.6); for (const o of l) h.hit(u, o, 0.07, 0.0005); if (l[0]) slashArc(h, l[0].pos, Math.random() * 6, 0xb070ff, 1.3); } }, sh);
  }, (h, u, e) => {
    const g = h.g, x = e.pos.x, z = e.pos.z, m = V.rift(); m.position.set(x, 0, z); h.play(u, 'cast', 0.8); let tick = 0; h.fxRun(3, (k, dt, t) => { m.scale.setScalar(2.2 * Math.min(1, t * 3, (3 - t) * 3)); m.rotation.y = t * 5; for (const o of h.foes({ x, z }, 5)) { if (o.def.static || o.def.boss) continue; const dx = x - o.pos.x, dz = z - o.pos.z, d = Math.hypot(dx, dz) || 1; if (d > 0.5 && (o.def.air || g.enemyOk(o.def, o.pos.x + (dx / d) * 3 * dt, o.pos.z + (dz / d) * 3 * dt))) { o.pos.x += (dx / d) * 3 * dt; o.pos.z += (dz / d) * 3 * dt; } } if ((tick -= dt) <= 0) { tick = 0.3; for (const o of h.foes({ x, z }, 3)) h.hit(u, o, 0.05, 0.0005); } }, [m], () => { W.shockwave(g, x, z, { color: 0xb070ff, radius: 5, secs: 0.6, tilt: false }); });
  }],
};
