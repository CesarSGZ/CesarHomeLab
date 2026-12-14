// DERIVA: two milestone bosses with a body of their own, what they leave in the station and what they do.
//   broodqueen   La Madre del Enjambre (100): comes down from the dark on a thread. cocoon (wraps your turrets), nuptial (flies up and
//                dives on what you have most crowded), gale (her wings sweep everything away); in her last phase she tears her own
//                belly off (sp_heir): she is faster, and what is inside is about to be born.
//   abysseye     El Guardián del Abismo (500): a pit opens and an eye the size of a hangar looks out of it; one tentacle (sp_tentacle)
//                in each of the other zones. While any stands the lid is down and it takes a fifth. grasp (pulls turrets under),
//                maelstrom, ink, gaze.
// parts.grand tells the engine not to squash, lean or flash them (their own lights flare: userData.hit).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';

const { box, shape, pivot } = { box: (...a) => V.box(...a), shape: (...a) => V.shape(...a), pivot: (...a) => V.pivot(...a) };
const OCTA = new THREE.OctahedronGeometry(1, 0), ICO = new THREE.IcosahedronGeometry(1, 0), ICO1 = new THREE.IcosahedronGeometry(1, 1), BALL = new THREE.SphereGeometry(1, 16, 12), SPIKE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), TAPER = new THREE.CylinderGeometry(0.66, 1, 1, 7).translate(0, 0.5, 0), DISC = new THREE.CircleGeometry(1, 48), RING = new THREE.RingGeometry(0.86, 1, 56);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const glowM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 });
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const raw = (parent, geo, m, s, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.position.set(x, y, z); o.userData.noFlash = o.userData.keep = true; parent.add(o); return o; };
const lit = m => { m.userData.noFlash = true; return m; };

// ---------------- La Madre del Enjambre ----------------
const WING = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.6, 0.9, 2.2, 1.5, 3.6, 1.1); s.bezierCurveTo(4.1, 0.5, 3.4, -0.3, 2.3, -0.5); s.bezierCurveTo(1.2, -0.6, 0.4, -0.35, 0, 0); return new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2); })();
export function broodqueen() {
  const g = new THREE.Group(), p = { grand: true, legs: [], knees: [], wings: [], eggs: [], mands: [], own: [] }, b = p.b = pivot(g, 0, 2.2, 0);
  const SHELL = 0x5a1f4a, DARK = 0x2a0f26, EDGE = 0x9a3a78, PALE = 0xf0b8d8, G = 0xff9ade;
  // Thorax and head, low and forward.
  shape(b, ICO1, [1.0, 0.8, 1.15], 0, 0, 0.3, DARK); shape(b, ICO, [0.95, 0.75, 1.0], 0, 0.22, 0.3, SHELL); for (let i = 0; i < 4; i++) { shape(b, SPIKE, [0.16, 0.7 - i * 0.08, 0.26], 0, 0.75 - i * 0.04, 0.9 - i * 0.42, EDGE).rotation.x = -0.6; lit(shape(b, OCTA, [0.07, 0.07, 0.2], 0.42, 0.6, 0.9 - i * 0.42, G, G)); lit(shape(b, OCTA, [0.07, 0.07, 0.2], -0.42, 0.6, 0.9 - i * 0.42, G, G)); }
  const H = p.headP = pivot(b, 0, -0.1, 1.35); shape(H, ICO1, [0.72, 0.6, 0.75], 0, 0, 0.2, SHELL); shape(H, ICO, [0.55, 0.4, 0.5], 0, 0.34, 0.1, EDGE);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) lit(shape(H, ICO, [0.15 - i * 0.025, 0.13 - i * 0.02, 0.1], s * (0.3 + i * 0.12), 0.24 - i * 0.14, 0.72 - i * 0.14, 0xffe0f4, G)); const m = pivot(H, s * 0.32, -0.25, 0.65); shape(m, SPIKE, [0.14, 0.75, 0.14], 0, 0, 0, PALE).rotation.set(1.35, 0, s * 0.45); p.mands.push(m);
    let a = pivot(H, s * 0.25, 0.45, 0.2); a.rotation.set(0.5, 0, -s * 0.5); for (let i = 0; i < 4; i++) { shape(a, TAPER, [0.07 - i * 0.012, 0.5, 0.07 - i * 0.012], 0, 0, 0, i % 2 ? EDGE : SHELL); const n = pivot(a, 0, 0.5, 0); n.rotation.x = 0.35; if (i === 3) lit(shape(n, OCTA, [0.08, 0.2, 0.08], 0, 0.1, 0, G, G)); a = n; }
    for (let i = 0; i < 3; i++) { // legs: three joints, they hang and twitch
      const A = pivot(b, s * 0.75, -0.2, 0.9 - i * 0.65); A.userData.s = s; A.userData.i = i; A.rotation.z = -s * 1.0; shape(A, TAPER, [0.15, 1.5, 0.15], 0, 0, 0, SHELL); const K = pivot(A, 0, 1.5, 0); K.rotation.z = -s * 1.5; shape(K, TAPER, [0.11, 1.7, 0.11], 0, 0, 0, DARK); shape(K, ICO, [0.17, 0.17, 0.17], 0, 0, 0, EDGE); lit(shape(K, OCTA, [0.05, 0.3, 0.05], s * 0.1, 0.7, 0, G, G)); const F = pivot(K, 0, 1.7, 0); F.rotation.z = -s * 0.35; shape(F, SPIKE, [0.08, 0.85, 0.08], 0, 0, 0, PALE); p.knees.push(K); p.legs.push(A);
    }
    for (let i = 0; i < 2; i++) { const w = pivot(b, s * 0.5, 0.65, 0.1 - i * 0.65); w.userData.s = s; w.userData.i = i; const m = raw(w, WING, addM(i ? 0xff6fd8 : 0xffb0e8, 0.34), [s * (1 - i * 0.2), 1, 1 - i * 0.15]); p.own.push(m); for (let q = 0; q < 3; q++) { const v = lit(box(w, 2.6 - q * 0.4, 0.02, 0.035, s * 1.5, 0.01, -0.2 - q * 0.3, G, G)); v.rotation.y = s * (0.28 - q * 0.22); } p.wings.push(w); }
  }
  // The belly: a lantern full of eggs.
  const B = p.belly = pivot(b, 0, 0.1, -0.7); B.rotation.x = -0.25; shape(B, ICO1, [0.5, 0.45, 0.5], 0, 0, 0, DARK); p.own.push(raw(B, BALL, new THREE.MeshLambertMaterial({ color: 0xff7ac8, emissive: 0x7a1a50, transparent: true, opacity: 0.5, depthWrite: false }), [1.5, 1.3, 1.9], 0, -0.1, -1.7));
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.5 + (i % 3) * 0.28, e = raw(B, BALL, glowM(i % 2 ? 0xffd0ee : 0xff8ad0), [0.24, 0.32, 0.24], Math.cos(a) * r, -0.1 + Math.sin(a) * r * 0.8, -1.7 + ((i * 7) % 5 - 2) * 0.42); p.eggs.push(e); }
  for (let i = 0; i < 4; i++) { const m = shape(B, new THREE.TorusGeometry(1, 0.07, 5, 22), [1.5 - Math.abs(i - 1.5) * 0.18, 1.3 - Math.abs(i - 1.5) * 0.16, 1], 0, -0.1, -0.7 - i * 0.66, SHELL); m.castShadow = false; } shape(B, SPIKE, [0.16, 0.9, 0.16], 0, -0.2, -3.5, PALE).rotation.x = -Math.PI / 2;
  p.thread = raw(g, V.BOX, addM(0xffd0f0, 0.5), [0.05, 30, 0.05], 0, 18, -0.4); p.shadow = raw(g, DISC, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }), 2.2, 0, 0.07, -0.6); p.shadow.rotation.x = -Math.PI / 2;
  g.userData.crystals = true; g.userData.parts = p; return g;
}
const ownMats = (g, p) => { if (g.userData.own) return; g.userData.own = true; for (const o of p.own) o.material = o.material.clone(); };
export function animateBroodqueen(g, t, e) {
  const p = g.userData.parts, live = e.mesh === g, intro = live && e.intro > 0 ? 1 - e.intro / 3.2 : 1, dead = e.deadT ?? -1, D = dead >= 0 ? clamp(dead / 2.2) : 0, cast = e.castT > 0 ? Math.sin((1 - e.castT / 1.6) * Math.PI) : 0, fly = e.fly || 0; ownMats(g, p);
  p.b.position.y = 2.2 + Math.sin(t * 1.5) * 0.2 + (1 - smooth(intro)) * 13 + fly * 15 - D * 1.5; p.b.rotation.set(-cast * 0.25 + fly * 0.5 + D * 0.5, Math.sin(t * 0.8) * 0.08, Math.sin(t * 1.1) * 0.05 + D * 0.7);
  const beat = e.gale ? 34 : fly > 0.02 || intro < 1 ? 26 : 13; p.wings.forEach(w => { w.rotation.z = w.userData.s * (0.25 + Math.sin(t * beat + w.userData.i) * (e.gale ? 0.75 : 0.45)); w.rotation.y = w.userData.s * (0.25 - w.userData.i * 0.5); });
  p.legs.forEach((A, li) => { const { s, i } = A.userData, k = p.knees[li], q = Math.sin(t * 2.2 + i * 1.7 + s); A.rotation.z = -s * (1.0 + q * 0.08 + cast * 0.35 - fly * 0.5); A.rotation.x = (i - 1) * 0.28 + q * 0.07; k.rotation.z = -s * (1.5 + Math.sin(t * 3 + i) * 0.1 + fly * 0.7 - cast * 0.4); });
  p.mands.forEach((m, i) => { m.rotation.y = (i ? -1 : 1) * Math.abs(Math.sin(t * (cast ? 14 : 3))) * 0.35; }); p.headP.rotation.set(Math.sin(t * 1.3) * 0.12 - cast * 0.3, Math.sin(t * 0.9) * 0.25, 0);
  p.belly.visible = !e.noBelly; const br = 1 + Math.sin(t * (2.4 + (e.sp?.phase || 0) * 1.6)) * 0.05 + cast * 0.1; p.belly.scale.setScalar(br); p.eggs.forEach((q, i) => { const k = 1 + Math.sin(t * 4 + i * 1.3) * 0.18; q.scale.set(0.24 * k, 0.32 * k, 0.24 * k); });
  p.thread.visible = intro < 1 || (live && e.hang); p.thread.material.opacity = 0.5 * (1 - smooth((intro - 0.85) / 0.15)); p.shadow.scale.setScalar(2.2 * (1 - fly * 0.55)); p.shadow.material.opacity = 0.4 - fly * 0.15; p.own.forEach((m, i) => { if (i < 4) m.material.opacity = 0.3 + (g.userData.hit ? 0.25 : 0) + cast * 0.2; });
}

// ---------------- El Guardián del Abismo ----------------
export function abysseye() {
  const g = new THREE.Group(), p = { grand: true, still: true, arms: [], chains: [], own: [], teeth: [] }, SKIN = 0x2f7f94, DARK = 0x1c4a5c, EDGE = 0x6ad0e0, G = 0x2ad0ff;
  p.pit = raw(g, DISC, new THREE.MeshBasicMaterial({ color: 0x01060a }), 3.5, 0, 0.06, 0); p.pit.rotation.x = -Math.PI / 2; p.rim = raw(g, RING, addM(G, 0.8), 3.9, 0, 0.09, 0); p.rim.rotation.x = -Math.PI / 2; p.own.push(p.rim);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, r = 3.5 + (i % 3) * 0.16, m = box(g, 0.75, 0.16, 0.5, Math.sin(a) * r, 0.14, Math.cos(a) * r, i % 2 ? 0x3a4250 : 0x2a3140); m.rotation.set(0.35 + (i % 4) * 0.14, a, 0); }
  const b = p.b = pivot(g, 0, 1.2, 0); shape(b, ICO1, [3.0, 2.2, 3.0], 0, -0.9, 0, DARK);
  // The face looks up and to the south, where you see it from.
  const face = p.face = pivot(b, 0, 0.5, 0); face.rotation.x = -0.8; p.eye = pivot(face, 0, 0, 0); raw(p.eye, BALL, new THREE.MeshPhongMaterial({ color: 0xd8f4f0, specular: 0xffffff, shininess: 80, emissive: 0x1a3a40 }), 2.05); const I = p.iris = pivot(p.eye, 0, 0, 0); p.own.push(raw(I, DISC, glowM(0x1aa0d0), 1.36, 0, 0, 1.62)); p.own.push(raw(I, DISC, glowM(0x8af0ff), 0.96, 0, 0, 1.86)); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, m = raw(I, V.BOX, glowM(0x0a5a80), [0.05, 0.34, 0.01], Math.cos(a) * 1.1, Math.sin(a) * 1.1, 1.8); m.rotation.z = a - Math.PI / 2; } p.pupil = raw(I, DISC, glowM(0x000204), [0.3, 0.62, 1], 0, 0, 1.96); raw(I, DISC, glowM(0xffffff), 0.13, 0.34, 0.4, 2.0);
  // Two lids of plates with teeth for lashes.
  p.lids = [1, -1].map(s => { const L = pivot(face, 0, 0, 0), half = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), m = shape(L, half, [2.25, 2.2 * s, 2.25], 0, 0, 0, SKIN); m.material = m.material.clone(); m.material.side = THREE.DoubleSide; m.material.emissive = new THREE.Color(0x0e3440); m.userData.keep = true; for (let i = 0; i < 9; i++) { const a = -1.25 + i * 0.312; shape(L, SPIKE, [0.17, 0.62 + (i % 2) * 0.25, 0.17], Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2, 0xd8e8d8).rotation.set(Math.PI / 2 - 0.25, 0, -a); } for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + r, y = 0.5 + r * 0.55, q = Math.sqrt(Math.max(0, 1 - (y / 2.2) ** 2)) * 2.28; lit(shape(L, OCTA, [0.13, 0.13, 0.13], Math.sin(a) * q, y * s, Math.cos(a) * q, r % 2 ? EDGE : G, r % 2 ? 0x103a48 : G)); } return L; });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.2, A = pivot(g, Math.sin(a) * 2.9, -0.2, Math.cos(a) * 2.9); A.rotation.y = a; const segs = []; let par = A; for (let q = 0; q < 6; q++) { const s = pivot(par, 0, q ? 0.62 : 0, 0), w = 0.36 - q * 0.05; shape(s, TAPER, [w, 0.7, w], 0, 0, 0, q % 2 ? SKIN : DARK); lit(shape(s, OCTA, [0.06, 0.1, 0.06], 0, 0.3, -w * 0.9, G, G)); segs.push(s); par = s; } shape(par, SPIKE, [0.1, 0.5, 0.1], 0, 0.6, 0, 0xd8e8d8); p.chains.push(segs); A.userData.ph = i; p.arms.push(A); }
  g.userData.crystals = true; g.userData.parts = p; return g;
}
export function animateAbysseye(g, t, e) {
  const p = g.userData.parts, live = e.mesh === g, intro = live && e.intro > 0 ? 1 - e.intro / 3.2 : 1, dead = e.deadT ?? -1, D = dead >= 0 ? clamp(dead / 2.6) : 0, cast = e.castT > 0 ? Math.sin((1 - e.castT / 1.6) * Math.PI) : 0; ownMats(g, p);
  const up = smooth((intro - 0.25) / 0.55), gap = g.userData.gap = mix(g.userData.gap ?? 0, dead >= 0 ? 1 : intro < 0.8 ? 0 : e.guard ? 0.13 + cast * 0.25 : Math.sin(t * 0.7) > 0.985 ? 0.1 : 1, 0.12);
  p.pit.scale.setScalar(3.5 * smooth(intro / 0.35) * (1 - D * 0.5)); p.rim.scale.setScalar(3.9 * smooth(intro / 0.35)); p.rim.material.opacity = 0.5 + Math.sin(t * 3) * 0.25 + cast * 0.3; p.b.position.y = 1.2 - (1 - up) * 5 - D * 6 + Math.sin(t * 1.1) * 0.14 + (dead >= 0 ? Math.sin(t * 38) * 0.08 * (1 - D) : 0);
  p.lids[0].rotation.x = -gap * 1.15; p.lids[1].rotation.x = gap * 1.05; const look = e.look || { x: Math.sin(t * 0.6) * 5, z: 6 + Math.cos(t * 0.4) * 3 }, yaw = clamp(Math.atan2(look.x, look.z), -0.8, 0.8);
  p.eye.rotation.order = 'YXZ'; p.eye.rotation.y += (yaw - p.eye.rotation.y) * 0.1; p.eye.rotation.x += (0.1 + Math.sin(t * 0.8) * 0.12 - p.eye.rotation.x) * 0.1; p.pupil.scale.set(0.3 * (1 - cast * 0.5 + Math.sin(t * 2) * 0.12), 0.62 + cast * 0.2, 1); p.own[1].material.color.setHex(e.sp?.phase === 2 ? 0xd0204a : 0x1aa0d0); p.own[2].material.color.setHex(g.userData.hit ? 0xffffff : e.sp?.phase === 2 ? 0xff8a9a : 0x8af0ff);
  p.arms.forEach((A, ai) => { const segs = p.chains[ai], ph = A.userData.ph; A.position.y = -0.2 - (1 - up) * 4 - D * 5; segs.forEach((s, i) => { s.rotation.x = (i ? 0.12 : 0.45) + Math.sin(t * 1.7 - i * 0.6 + ph) * 0.2 - cast * 0.18 - (e.pulling ? Math.sin(t * 12 + ph) * 0.08 : 0); s.rotation.z = Math.cos(t * 1.3 - i * 0.5 + ph * 2) * 0.16; }); });
}

// ---------------- What they leave in the station ----------------
export function spTentacle() {
  const g = new THREE.Group(), p = { segs: [], grand: true, still: true }; const pit = raw(g, DISC, new THREE.MeshBasicMaterial({ color: 0x01060a }), 1.25, 0, 0.06, 0); pit.rotation.x = -Math.PI / 2; p.rim = raw(g, RING, addM(0x2ad0ff, 0.8), 1.4, 0, 0.08, 0); p.rim.rotation.x = -Math.PI / 2;
  p.b = pivot(g, 0, 0, 0); let par = p.b; for (let i = 0; i < 10; i++) { const s = pivot(par, 0, i ? 0.6 : 0, 0), w = 0.58 - i * 0.048; shape(s, TAPER, [w, 0.7, w], 0, 0, 0, i % 2 ? 0x2f7f94 : 0x20586c, 0x0a2630); shape(s, ICO, [w * 0.7, 0.2, w * 0.5], 0, 0.3, -w * 0.5, 0x6ad0e0); for (const x of [-1, 1]) lit(shape(s, ICO, [0.1, 0.1, 0.07], x * w * 0.4, 0.3, w * 0.85, 0x9af4ff, 0x2ad0ff)); p.segs.push(s); par = s; } shape(par, SPIKE, [0.18, 1.0, 0.18], 0, 0.55, 0, 0xd8e8d8); g.userData.parts = p; return g;
}
function animateTentacle(g, t, e) {
  const p = g.userData.parts, age = e.age ?? 9, up = smooth(age / 0.9), ph = (e.seed || 0) * 9, hit = e.slamT > 0 ? clamp(1 - e.slamT / 0.55) : 0, bend = hit > 0 ? (hit < 0.45 ? -0.12 * (hit / 0.45) : 0.2 * (1 - (hit - 0.45) / 0.55) + 0.12) : 0; p.b.position.y = -6 * (1 - up) - (e.deadT !== undefined ? smooth(e.deadT / 1.2) * 7 : 0); if (e.aim !== undefined) { const d = e.aim - p.b.rotation.y; p.b.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * 0.14; }
  p.segs.forEach((s, i) => { s.rotation.x = bend + (e.holding ? 0.2 + i * 0.03 : 0) + Math.sin(t * 1.5 - i * 0.45 + ph) * 0.1; s.rotation.z = Math.cos(t * 1.2 - i * 0.4 + ph) * 0.09; }); p.rim.material.opacity = 0.5 + Math.sin(t * 4 + ph) * 0.3;
}
export function spCocoon() {
  const g = new THREE.Group(), b = pivot(g, 0, 0.75, 0), p = { b }; shape(b, BALL, [0.62, 0.85, 0.62], 0, 0, 0, 0xead0e0, 0x3a1a30); for (let i = 0; i < 8; i++) { const a = i * 0.785, m = box(b, 0.05, 1.9, 0.05, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0xffffff, 0x6a4a60); m.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4 + 0.2); } for (let i = 0; i < 6; i++) { const a = i * 1.047, m = box(g, 0.04, 0.04, 1.0, Math.cos(a) * 0.75, 0.15, Math.sin(a) * 0.75, 0xffe0f0, 0x6a4a60); m.rotation.y = -a + Math.PI / 2; m.rotation.x = 0.35; } p.heart = lit(shape(b, OCTA, [0.22, 0.34, 0.22], 0, 0, 0.42, 0xff6fd8, 0xff6fd8)); g.userData.parts = p; return g;
}
export function spHeir() {
  const g = new THREE.Group(), b = pivot(g, 0, 1.3, 0), p = { b, eggs: [], grand: true, still: true }; raw(b, BALL, new THREE.MeshLambertMaterial({ color: 0xff5ab8, emissive: 0x8a1a5a, transparent: true, opacity: 0.55, depthWrite: false }), [1.9, 1.5, 2.3]); for (let i = 0; i < 4; i++) shape(b, new THREE.TorusGeometry(1, 0.07, 5, 22), [1.9 - Math.abs(i - 1.5) * 0.28, 1.5 - Math.abs(i - 1.5) * 0.22, 1], 0, 0, -1.2 + i * 0.8, 0x5a1f4a);
  p.child = raw(b, ICO1, glowM(0xffe0f4), [0.7, 0.55, 1.0]); for (let i = 0; i < 8; i++) { const a = i * 0.785; p.eggs.push(raw(b, BALL, glowM(0xff9ade), 0.22, Math.cos(a) * 1.15, Math.sin(a) * 0.85, (i % 3 - 1) * 0.9)); } for (let i = 0; i < 9; i++) { const a = i * 0.698, m = box(g, 0.5, 0.1, 0.5, Math.cos(a) * 1.9, 0.06, Math.sin(a) * 1.9, 0x7a2a58, 0x3a0a28); m.rotation.y = a; } g.userData.parts = p; return g;
}
const pulse = (g, t, e) => { const p = g.userData.parts, left = e.hatchT ?? 9, k = Math.sin(t * (left < 3 ? 22 : 5)) * (left < 3 ? 0.09 : 0.035); p.b.scale.set(1 + k, 1 - k, 1 + k); if (p.child) { p.child.rotation.y = t * (left < 5 ? 5 : 1.2); p.child.scale.setScalar(0.6 + (1 - clamp(left / 22)) * 0.5); } };
export const DEEP = { broodqueen: [broodqueen, animateBroodqueen], abysseye: [abysseye, animateAbysseye], sp_tentacle: [spTentacle, animateTentacle], sp_cocoon: [spCocoon, pulse], sp_heir: [spHeir, pulse] };

// ---------------- What they do (registered by setpieces.js through installDeep, so the modules do not need each other to load) ----------------
export function installDeep({ ATTACKS, SetPieceRun, W, area, boom, densest, spread }) {
  const alive = g => g.phase === 'wave', turrets = g => g.structures.filter(s => !s.dead && s.type !== 'wall'), v3 = (x, y, z) => new THREE.Vector3(x, y, z), life = c => c.sp?.bossLife || c.e.maxHp;
  const push = (g, p, dx, dz) => { if (g.walkable(Math.round(p.x + dx), Math.round(p.z + dz))) { p.x += dx; p.z += dz; } };
  const everyone = g => [...(g.player.dead ? [] : [g.player.pos]), ...g.robots.map(r => r.pos), ...g.allies.map(a => a.pos)];

  // ---- La Madre ----
  ATTACKS.cocoon = c => {
    const { g, e } = c, list = turrets(g).filter(s => !s.cocoon).sort((a, b) => Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - Math.hypot(b.x - e.pos.x, b.z - e.pos.z)).slice(0, 14).sort(() => Math.random() - 0.5).slice(0, 3 + c.phase * 2); if (!list.length) return false;
    if (!c.sp?.toldCocoon) { if (c.sp) c.sp.toldCocoon = true; g.banner('CAPULLOS', 'Ha envuelto tus torretas. Rompe los capullos antes de que nazcan sus crías y volverán a disparar.', 'bad'); }
    list.forEach((s, i) => g.after(i * 0.18, () => {
      if (!alive(g) || !g.enemies.includes(e) || s.dead) return; const silk = new THREE.Mesh(V.BOX, addM(0xffd0f0, 0.85)); g.scene.add(silk);
      g.hz.custom(h => {
        const k = clamp(h.t / 0.45), a = v3(e.pos.x, 2.2, e.pos.z), b = v3(s.x, 0.7, s.z).lerp(a, 1 - k), L = Math.max(0.1, a.distanceTo(b)); silk.position.copy(a).add(b).multiplyScalar(0.5); silk.scale.set(0.07, 0.07, L); silk.lookAt(b); silk.material.opacity = h.t > 0.45 ? 0.85 * (1 - (h.t - 0.45) * 3) : 0.85;
        if (k >= 1 && !h.done2) { h.done2 = true; if (!s.dead && !s.cocoon && alive(g)) { const q = g.spawn({ type: 'sp_cocoon', sp: true }, v3(s.x, 0, s.z)); q.state = 'inside'; q.boss = e; q.host2 = s; q.hp = q.maxHp = Math.max(q.maxHp, life(c) * 0.012); q.hatchT = 10 - c.phase; q.popT = 0.35; s.cocoon = q; s.off = 99; g.burst(s.x, 0.8, s.z, 0xffd0f0, 16, 2.5); g.ringFx(s.x, 0.2, s.z, 0xff6fd8, 1.4, 0.4); } }
        if (h.t > 0.78) h.done = true;
      }, [silk], () => silk.material.dispose());
    })); return true;
  };
  ATTACKS.nuptial = c => {
    const { g, e } = c; if (e.fly > 0) return false; const to = densest(g, null), from = { x: e.pos.x, z: e.pos.z }, r = 4.2, air = 2.5 - c.phase * 0.25; e.under = true; e.inv = 99; e.holdT = 99; e.fly = 0.001; g.sound.boss(); g.whisper('VERA: ¡Ha echado a volar! Va a caer sobre lo que más tienes junto. ¡Fuera del círculo!');
    W.shockwave(g, from.x, from.z, { color: 0xff6fd8, radius: 6, secs: 0.6, tilt: true }); g.after(0.5, () => { if (alive(g) && g.enemies.includes(e)) g.hz.circle(to.x, to.z, r, air, null, 0xff6fd8); });
    g.hz.custom(h => {
      if (!g.enemies.includes(e) || !alive(g)) { h.done = true; return; } const T = air + 0.5, rise = smooth(h.t / 0.7), fall = clamp((h.t - T + 0.28) / 0.28); e.fly = Math.max(0.001, rise * (1 - fall * fall)); const k = smooth((h.t - 0.6) / (T - 1.1)); e.pos.x = mix(from.x, to.x, k); e.pos.z = mix(from.z, to.z, k); if (Math.random() < 0.4) g.burst(e.pos.x + (Math.random() - 0.5) * 3, 0.5 + Math.random() * 5, e.pos.z, 0xffb0e8, 1, 0.8); if (h.t >= T) h.done = true;
    }, [], () => {
      e.fly = 0; if (!g.enemies.includes(e)) return; e.under = false; e.inv = 0.4; e.holdT = 1.2; if (!alive(g)) return; e.pos.set(to.x, 0, to.z); boom(g, to.x, to.z, r, e.dmg * 4 * c.k, e.type, 0xff6fd8, 3); W.impact(g, '#ffd0f0'); W.shockwave(g, to.x, to.z, { color: 0xff6fd8, radius: r + 4, secs: 0.9 }); W.cracks(g, to.x, to.z, { color: 0xff6fd8, n: 9, len: 7, secs: 5 }); g.addShake(1.4); g.sound.boom(); g.debris(to.x, 0.4, to.z, 0x5a1f4a, 30, 8);
      if (c.phase === 2) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, x = Math.round(to.x + Math.cos(a) * 2.4), z = Math.round(to.z + Math.sin(a) * 2.4); if (!g.walkable(x, z)) continue; const egg = g.spawn({ type: 'sp_egg', sp: true }, v3(x, 0, z)); egg.state = 'inside'; egg.hatchT = 9; egg.boss = e; egg.hp = egg.maxHp = Math.max(egg.maxHp, life(c) * 0.02); }
    }); return true;
  };
  ATTACKS.gale = c => {
    const { g, e } = c, at = densest(g, { x: e.pos.x, z: e.pos.z }), a = Math.atan2(at.x - e.pos.x, at.z - e.pos.z), dx = Math.sin(a), dz = Math.cos(a), secs = 3.2; e.gale = true; e.holdT = secs + 0.2; e.dir.set(dx, 0, dz); g.banner('VENDAVAL', 'Sus alas lo barren todo: te empuja a ti y a tus robots, y tus torretas no atinan.', 'bad');
    g.hz.custom((h, dt) => {
      if (!g.enemies.includes(e) || !alive(g) || h.t > secs) { h.done = true; return; } const inCone = p => { const x = p.x - e.pos.x, z = p.z - e.pos.z, f = x * dx + z * dz; return f > 0 && f < 15 && Math.abs(x * dz - z * dx) < 2 + f * 0.45; };
      for (const p of everyone(g)) if (inCone(p)) push(g, p, dx * 5 * dt, dz * 5 * dt); for (const s of turrets(g)) if (inCone(s)) s.gustT = 0.3; for (const f of g.flares) if (inCone(f)) f.t = Math.min(f.t, 0.1); g.addShake(0.12);
      for (let i = 0; i < 3; i++) { const f = Math.random() * 12, w = (Math.random() - 0.5) * (3 + f * 0.8); g.burst(e.pos.x + dx * f + dz * w, 0.4 + Math.random() * 1.6, e.pos.z + dz * f - dx * w, 0xffd0f0, 1, 5); }
    }, [], () => { e.gale = false; }); return true;
  };

  // ---- El Guardián ----
  ATTACKS.tentacles = c => {
    const { g, e } = c; if (e.tents?.some(t => g.enemies.includes(t))) return false; const spots = spread(g, 4 + c.phase, e.pos).filter(t => !g.machines.some(m => Math.hypot(m.x - t.x, m.z - t.z) < 2.6)); if (!spots.length) return false;
    e.tents = spots.map(t => { const q = g.spawn({ type: 'sp_tentacle', sp: true }, v3(t.x, 0, t.z)); q.state = 'inside'; q.boss = e; q.age = 0; q.hp = q.maxHp = Math.max(q.maxHp, life(c) * 0.035); q.coolT = 2 + Math.random() * 2; W.shockwave(g, t.x, t.z, { color: 0x2ad0ff, radius: 4, secs: 0.7 }); g.debris(t.x, 0.3, t.z, 0x3a4250, 18, 6); g.ping(t.x, t.z, 'Tentáculo', '#2ad0ff'); return q; });
    e.guard = true; g.addShake(0.9); g.sound.boom(); g.cinematic({ title: 'TENTÁCULOS', sub: `Hay ${e.tents.length}, repartidos por tus zonas. Con uno en pie, el ojo sigue cerrado y solo recibe una quinta parte del daño.`, kind: 'boss', secs: 2.8 }); return true;
  };
  ATTACKS.grasp = c => {
    const { g, e } = c, hands = (e.tents || []).filter(t => g.enemies.includes(t) && !t.holding), from = hands.length ? hands : [e], list = []; for (const h of from) { const s = turrets(g).filter(x => !x.sunk && !list.some(q => q.s === x) && Math.hypot(x.x - h.pos.x, x.z - h.pos.z) < 7.5).sort((a, b) => b.lvl - a.lvl)[0]; if (s) list.push({ h, s }); } if (!list.length) return false;
    g.whisper('VERA: ¡Las está arrastrando al fondo! Corta el tentáculo que la sujeta y vuelve.');
    for (const { h, s } of list.slice(0, 2 + c.phase)) g.hz.circle(s.x, s.z, 1, 1.3, () => {
      if (!alive(g) || s.dead || !g.enemies.includes(h)) return; s.sunk = true; s.off = 99; h.holding = s; h.aim = Math.atan2(s.x - h.pos.x, s.z - h.pos.z); const hole = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: 0x01060a, transparent: true, opacity: 0.92, depthWrite: false })); hole.rotation.x = -Math.PI / 2; hole.position.set(s.x, 0.05, s.z); g.scene.add(hole);
      g.hz.custom((q, dt) => { const k = clamp(q.t / 7); hole.scale.setScalar(0.95 * smooth(q.t * 2)); s.sinkY = -1.5 * k + Math.sin(q.t * 18) * 0.03; if (Math.random() < dt * 8) g.burst(s.x, 0.3, s.z, 0x2ad0ff, 1, 1.5); if (!g.enemies.includes(h)) { q.freed = true; q.done = true; } else if (s.dead || !alive(g)) q.done = true; else if (k >= 1) { g.killStructure(s); g.floatText('HUNDIDA', s.x, 1.6, s.z, 'count'); q.done = true; } }, [hole], q => { s.sinkY = 0; s.sunk = false; h.holding = null; if (!s.dead) s.off = 0; if (q.freed) { g.ringFx(s.x, 0.2, s.z, 0x6dff9c, 1.6, 0.5); g.floatText('LIBERADA', s.x, 1.6, s.z, 'shard'); } });
    }, 0x2ad0ff); return true;
  };
  ATTACKS.maelstrom = c => {
    const { g, e } = c, secs = 4.2, R = 9 + c.phase, discs = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 40, 1, i * 2, 4.2), addM(i === 1 ? 0xffffff : 0x2ad0ff, 0.4)); m.rotation.x = -Math.PI / 2; m.position.set(e.pos.x, 0.12 + i * 0.03, e.pos.z); g.scene.add(m); return m; }); e.pulling = true; e.holdT = secs + 1.4; g.banner('REMOLINO', 'Arrastra a ti y a tus robots hacia el pozo. Cuando pare, escupirá lo que se ha tragado.', 'bad');
    g.hz.custom((h, dt) => {
      if (!g.enemies.includes(e) || !alive(g)) { h.done = true; return; } discs.forEach((m, i) => { m.rotation.z = -h.t * (3 + i * 1.6); m.scale.setScalar(R * (1 - i * 0.24) * smooth(h.t * 1.5)); m.material.opacity = 0.35 * Math.min(1, (secs - h.t) * 2); });
      for (const p of everyone(g)) { const x = e.pos.x - p.x, z = e.pos.z - p.z, d = Math.hypot(x, z); if (d < R && d > 2.6) push(g, p, (x / d) * 3.1 * dt - (z / d) * 1.8 * dt, (z / d) * 3.1 * dt + (x / d) * 1.8 * dt); } g.addShake(0.1); if (Math.random() < dt * 30) { const a = Math.random() * 6.28, r = 3 + Math.random() * (R - 3); g.burst(e.pos.x + Math.cos(a) * r, 0.5, e.pos.z + Math.sin(a) * r, 0x9af4ff, 1, 1); } if (h.t > secs) h.done = true;
    }, discs, () => { e.pulling = false; for (const m of discs) m.material.dispose(); if (!alive(g) || !g.enemies.includes(e)) return; area(g, e.pos.x, e.pos.z, 4, e.dmg * 2 * c.k, e.type); g.explosionFx(e.pos.x, e.pos.z, 4, 0x2ad0ff, 1); ATTACKS.meteors({ ...c, color: 0x2ad0ff }); }); return true;
  };
  const lampSafe = (g, p) => g.lamps.some(l => !l.off && Math.hypot(l.x - p.x, l.z - p.z) < 3.5);
  ATTACKS.ink = c => {
    const { g, e } = c, list = turrets(g).sort(() => Math.random() - 0.5).slice(0, 6 + c.phase * 3); if (!list.length) return false; g.whisper('VERA: ¡Tinta! Lo que tenga un foco al lado se la sacude.');
    list.forEach((s, i) => { const at = i * 0.09, fly = 1.2; g.hz.circle(s.x, s.z, 1.5, at + fly, () => {}, 0x3a8aa0); g.after(at, () => { if (!alive(g) || !g.enemies.includes(e)) return; const b = new THREE.Mesh(BALL, V.mat(0x05080c, 0x0a2a34)); b.scale.setScalar(0.34); g.scene.add(b); const x0 = e.pos.x, z0 = e.pos.z;
      g.hz.custom(h => { const k = clamp(h.t / fly); b.position.set(mix(x0, s.x, k), 2.4 + Math.sin(k * Math.PI) * 7 - 2 * k, mix(z0, s.z, k)); if (Math.random() < 0.4) g.burst(b.position.x, b.position.y, b.position.z, 0x0a3a48, 1, 0.5); if (k >= 1) h.done = true; }, [b], () => {
        if (!alive(g)) return; const safe = lampSafe(g, s), o = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: 0x020508, transparent: true, opacity: 0.88, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(s.x, 0.1 + i * 0.002, s.z); g.scene.add(o); g.burst(s.x, 0.4, s.z, 0x0a3a48, 18, 4); const T = safe ? 1.2 : 7; if (!s.dead) { s.off = Math.max(s.off || 0, T); g.damageStructure(s, s.maxHp * (safe ? 0.04 : 0.14), true); }
        g.hz.custom(h => { o.scale.setScalar(1.6 * smooth(h.t * 5) * Math.min(1, (T + 0.5 - h.t) * 2)); if (h.t > T + 0.5) h.done = true; }, [o]); }); }); }); return true;
  };
  ATTACKS.gaze = c => {
    const { g, e } = c, to = densest(g, null, 4), a = Math.atan2(to.x - e.pos.x, to.z - e.pos.z), L = 30, w = 4.4; e.look = { x: to.x - e.pos.x, z: to.z - e.pos.z }; e.holdT = 3.4; g.banner('LA MIRADA', 'Lo que pille de frente se queda de piedra. ¡Apártate de la franja!', 'bad'); g.sound.alarm();
    g.hz.line(e.pos.x + Math.sin(a) * 3, e.pos.z + Math.cos(a) * 3, a, L, w, 2.1, () => {
      e.look = null; if (!alive(g) || !g.enemies.includes(e)) return; W.impact(g, '#c0f4ff'); g.addShake(1.1); g.sound.boom(); const ray = new THREE.Mesh(V.BOX, addM(0x9af4ff, 0.8)); ray.scale.set(w, 0.5, L); ray.position.set(e.pos.x + Math.sin(a) * L / 2, 1.2, e.pos.z + Math.cos(a) * L / 2); ray.rotation.y = a; g.scene.add(ray); g.hz.custom(h => { ray.material.opacity = 0.8 * (1 - h.t * 2); ray.scale.x = w * (1 - h.t); if (h.t > 0.5) h.done = true; }, [ray], () => ray.material.dispose());
      const inRay = p => { const x = p.x - e.pos.x, z = p.z - e.pos.z, f = x * Math.sin(a) + z * Math.cos(a); return f > 1 && f < L && Math.abs(x * Math.cos(a) - z * Math.sin(a)) < w / 2; }; for (const s of turrets(g)) if (inRay(s)) { s.off = Math.max(s.off || 0, 8); g.damageStructure(s, s.maxHp * 0.3, true); const st = V.structure(s.type, s.lvl); st.traverse(o => { if (o.isMesh) o.material = V.mat(0x9aa4a8); }); st.scale.setScalar(1.03); st.position.set(s.x, 0, s.z); g.scene.add(st); g.hz.custom(h => { if (s.dead || h.t > 8) h.done = true; }, [st], () => g.debris(s.x, 0.6, s.z, 0x9aa4a8, 8, 3)); }
      for (const r of [...g.robots]) if (inRay(r.pos)) { r.stunT = Math.max(r.stunT || 0, 4); g.damageRobot(r, r.maxHp * 0.25, true); } if (!g.player.dead && inRay(g.player.pos)) g.hurtPlayer(g.playerMax() * 0.5);
    }, 0x9af4ff); return true;
  };

  // ---- Hooks of the milestone run ----
  SetPieceRun.phased = (run, ph) => {
    const { g, boss: e } = run; if (e.type !== 'broodqueen' || ph !== 2 || e.noBelly) return; e.noBelly = true; e.speedK *= 1.5; const x = Math.round(e.pos.x), z = Math.round(e.pos.z), q = g.spawn({ type: 'sp_heir', sp: true }, v3(x, 0, z)); q.state = 'inside'; q.boss = e; q.hatchT = 22; q.hp = q.maxHp = Math.max(q.maxHp, run.bossLife * 0.08); g.debris(x, 1.2, z, 0xff6fd8, 50, 8); g.explosionFx(x, z, 3, 0xff6fd8, 1);
    g.after(2.4, () => { if (alive(g) && g.enemies.includes(q)) { g.cinematic({ title: 'SE HA ARRANCADO EL VIENTRE', sub: 'Ella corre más. Y lo que ha dejado atrás nacerá en unos segundos: rómpelo.', kind: 'boss', secs: 2.6, focus: { x, z } }); g.ping(x, z, 'La heredera', '#ff6fd8'); } });
  };
  // Where the Guardian opens its pit: the middle of a wide zone, away from machines. What stood there falls in.
  SetPieceRun.rootAt = g => {
    let best = null, bs = -1; for (const t of g.floor.values()) { const a = M.AREAS[t.area]; if (!a?.wide || t.x - a.x0 < 4 || a.x1 - t.x < 4 || t.z - a.z0 < 4 || a.z1 - t.z < 4 || g.machines.some(m => Math.hypot(m.x - t.x, m.z - t.z) < 5.5)) continue; const n = turrets(g).filter(s => Math.hypot(s.x - t.x, s.z - t.z) < 8).length + Math.random() * 6 - Math.hypot(t.x - (a.x0 + a.x1) / 2, t.z - (a.z0 + a.z1) / 2) * 0.4 + 20; if (n > bs) { bs = n; best = t; } } return best;
  };
  SetPieceRun.rooted = run => { const { g, boss: e } = run; for (const s of [...g.structures]) if (!s.dead && Math.hypot(s.x - e.pos.x, s.z - e.pos.z) < 3.3) g.killStructure(s); for (const p of everyone(g)) { const d = Math.hypot(p.x - e.pos.x, p.z - e.pos.z); if (d < 4) for (let k = 5; k > 0.5; k -= 0.5) { const x = e.pos.x + ((p.x - e.pos.x) / (d || 1) || 1) * k, z = e.pos.z + ((p.z - e.pos.z) / (d || 1)) * k; if (g.walkable(Math.round(x), Math.round(z))) { p.x = x; p.z = z; break; } } } };
}
// Their pieces, frame by frame (called by spStatic). Returns true when the type is one of these.
export function deepStatic(g, e, dt, { area }) {
  if (e.type === 'sp_cocoon') {
    const s = e.host2; if (!s || s.dead) { g.killEnemy(e, 'self'); return true; } s.off = Math.max(s.off || 0, 1);
    if ((e.hatchT -= dt) <= 0) { const n = g.save.wave + 1, type = n >= 300 ? 'swarmer' : 'brood'; for (let i = 0; i < 5 && g.enemies.length < M.MAX_ALIVE + 60; i++) { const a = i * 1.257, m = g.spawn({ type, sp: true, hk: 0.7 }, new THREE.Vector3(e.pos.x + Math.cos(a) * 0.8, 0, e.pos.z + Math.sin(a) * 0.8)); m.state = 'inside'; } g.explosionFx(e.pos.x, e.pos.z, 1.5, 0xff6fd8, 0.5); g.killEnemy(e, 'self'); g.damageStructure(s, s.maxHp * 0.45, true); }
    return true;
  }
  if (e.type === 'sp_heir') {
    e.hatchT -= dt; if (e.hatchT < 6 && Math.ceil(e.hatchT) !== e.cnt) { e.cnt = Math.ceil(e.hatchT); g.floatText(`${e.cnt}`, e.pos.x, 3, e.pos.z, 'count'); }
    if (e.hatchT <= 0) { const at = e.pos.clone(), boss = e.boss; g.killEnemy(e, 'self'); const h = g.spawn({ type: 'mother', sp: true }, at); h.state = 'inside'; h.hp = h.maxHp = Math.max(h.maxHp, (boss?.maxHp || h.maxHp) * 0.14); h.boss = null; h.rise = 0.8; g.explosionFx(at.x, at.z, 3.4, 0xff6fd8, 1); g.cinematic({ title: 'LA HEREDERA HA NACIDO', sub: 'Más pequeña, pero igual de hambrienta.', kind: 'boss', secs: 2 }); g.sound.boss(); }
    return true;
  }
  if (e.type === 'sp_tentacle') {
    e.age = (e.age || 0) + dt; if (e.slamT > 0) e.slamT -= dt; if (e.holding || e.age < 1.2 || (e.coolT -= dt) > 0) return true; e.coolT = 3.4 + Math.random() * 1.6;
    let t = null, bd = 6.5; const pool = [...g.structures.filter(s => !s.dead), ...g.robots.map(r => r.pos), ...(g.player.dead ? [] : [g.player.pos])]; for (const s of pool) { const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z) * (0.7 + Math.random() * 0.6); if (d < bd) { bd = d; t = s; } } if (!t) return true;
    const a = e.aim = Math.atan2(t.x - e.pos.x, t.z - e.pos.z), L = 6.4; g.hz.line(e.pos.x, e.pos.z, a, L, 1.5, 1.15, () => { if (g.phase !== 'wave' || !g.enemies.includes(e)) return; for (let d = 0.8; d < L; d += 1) area(g, e.pos.x + Math.sin(a) * d, e.pos.z + Math.cos(a) * d, 0.95, (e.boss?.dmg || 1) * 1.3, 'abysseye'); g.debris(e.pos.x + Math.sin(a) * 4, 0.3, e.pos.z + Math.cos(a) * 4, 0x4a5566, 12, 5); g.ringFx(e.pos.x + Math.sin(a) * 4.5, 0.2, e.pos.z + Math.cos(a) * 4.5, 0x2ad0ff, 2.6, 0.4); g.addShake(0.35); g.sound.boom(); }, 0x2ad0ff); g.after(0.9, () => { e.slamT = 0.55; });
    return true;
  }
  return false;
}
// One of their pieces has died: what it held is free.
export function deepDown(g, e) {
  if (e.type === 'sp_cocoon' && e.host2) { const s = e.host2; s.cocoon = null; if (!s.dead) { s.off = 0; g.burst(s.x, 0.9, s.z, 0xffd0f0, 14, 2.5); } e.host2 = null; }
  if (e.type === 'sp_tentacle' && e.boss && g.enemies.includes(e.boss)) { g.debris(e.pos.x, 1, e.pos.z, 0x1d4a5c, 24, 7); const left = (e.boss.tents || []).filter(t => t !== e && g.enemies.includes(t)).length; if (left) g.floatText(`QUEDAN ${left}`, e.pos.x, 2.6, e.pos.z, 'count'); else { const b = e.boss; b.guard = false; b.vuln = 8; b.holdT = 3; g.cinematic({ title: 'EL OJO SE ABRE', sub: 'Sin tentáculos recibe todo el daño, y los próximos 8 s un 50 % más. ¡Todo contra él!', kind: 'win', secs: 2.2, focus: { x: b.pos.x, z: b.pos.z } }); g.explosionFx(b.pos.x, b.pos.z, 3, 0x9af4ff, 1.5); } }
}
