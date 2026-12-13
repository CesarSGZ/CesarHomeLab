// DERIVA: the milestone bosses with a body of their own (El Leviatán lives in models.js). Each one: a builder and an animator.
//   worldeater  El Tragamundos: stands outside the hull (its mesh is fixed to the edge it grabbed: local z = 0 is the edge, +z goes
//               into the station) and bites the floor. e.eat says what it is doing (see EaterRun in eater.js).
//   nightmaw    El Devorador de Luz: an abyss fish with a stolen sun in its throat. e.belly (0-1) is how much light it has drunk.
//   blacksun    El Eclipse: a black sun with an eye inside, rings and three moons. e.lid (0 open, 1 shut), e.moonsOut.
// `parts.grand` tells the engine: no squash, lean, crown, floor ring nor white flash (it would be permanent under constant
// fire); its own light flares instead (userData.hit).
import * as THREE from '../vendor/three.module.min.js';
import { box, shape, pivot } from './models.js';

const OCTA = new THREE.OctahedronGeometry(1, 0), ICO = new THREE.IcosahedronGeometry(1, 0), ICO1 = new THREE.IcosahedronGeometry(1, 1);
const SPIKE = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), CYL = new THREE.CylinderGeometry(1, 1, 1, 8), TAPER = new THREE.CylinderGeometry(0.7, 1, 1, 8);
const ARCH = new THREE.CylinderGeometry(0.82, 1.1, 1, 14, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2); // half a ring of armour, open below
const WHITE = new THREE.Color(0xffffff), E = 0x010101; // E: «this glows» for bake()
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const glow = m => { m.userData.noFlash = true; return m; };
const tmpHue = new THREE.Color(), hex = h => tmpHue.setHex(h), V1 = new THREE.Vector3();
const bone = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, specular: 0x8a6a4a, shininess: 26 });
const oily = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, specular: 0x8a78c0, shininess: 60 });
// They show part of their own colour with no light on them: these fights are fought in the dark.
const selfLit = (m, k) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(2)};`); }; m.customProgramCacheKey = () => `self${k}`; };
selfLit(bone, 0.3); selfLit(oily, 0.85);
// A limb between two points.
function limb(parent, a, b, r, color, geo = TAPER) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = shape(parent, geo, [r, d.length(), r], ...A.clone().add(B).multiplyScalar(0.5).toArray(), color);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
// Give a baked copy its own lights: every glowing mesh takes the material of the group its pivot belongs to.
function wake(g, skin, groupOf) {
  if (g.userData.lights) return g.userData.lights;
  const L = g.userData.lights = {};
  g.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.color || o.userData.keep) return;
    if (!o.material.isMeshBasicMaterial) { o.material = skin; return; }
    const id = groupOf(o); o.material = L[id] ||= new THREE.MeshBasicMaterial({ vertexColors: true });
  });
  return L;
}
const under = (o, set) => { for (let n = o; n; n = n.parent) if (set.has(n)) return set.get(n); return null; };

// ---------------- El Tragamundos ----------------
const EAT_HUES = [0xff6a2a, 0xff4a1a, 0xff2418], NECK = 6, TSEG = 13, TLEN = 0.95;
// The whips: base of each one, its side and its row.
export const TENTS = [-1, 1].flatMap(sx => [0, 1].map(q => ({ base: [sx * (3.4 + q * 2.6), -1.2 - q * 0.6, -4.6 - q * 1.6], side: sx, q })));
// The mouth's rim: a horseshoe open towards its throat. k from -1 to 1.
const rim = (k, rx, rz) => { const a = k * 1.45; return [Math.sin(a) * rx, Math.cos(a) * rz, a]; };
export function worldeater() {
  const g = new THREE.Group(), p = { grand: true, eater: true, neck: [], arms: [], mands: [], rows: [], tents: [] };
  const FLESH = 0x4a1a28, DARK = 0x1c0a12, BONE = 0xb89a78, BONE2 = 0x8a6c52, PALE = 0xe6d2b0, TOOTH = 0xf6ead0, G1 = 0xffffff, G2 = 0xb0b0b0;
  // ---- The body: a hill of overlapping shells that goes down into the dark ----
  const body = p.body = pivot(g, 0, 0, 0);
  shape(body, ICO1, [6.6, 4.2, 5.4], 0, -4.6, -8, DARK);
  for (let i = 0; i < 6; i++) {
    const r = 4.3 + 1.5 * Math.sin((i + 0.6) / 6 * Math.PI) - i * 0.12, row = pivot(body, 0, -3.1 - i * 0.42, -3.2 - i * 2.05); row.rotation.x = -0.12 - i * 0.05; p.rows.push(row);
    shape(row, ARCH, [r * 1.02, r * 0.78, 2.3], 0, 0, 0, DARK); glow(shape(row, ARCH, [r * 1.0, r * 0.805, 2.24], 0, 0, 0.14, G2, E));
    shape(row, ARCH, [r * 1.05, r * 0.83, 2.0], 0, 0, -0.1, i % 2 ? BONE : BONE2); shape(row, ARCH, [r * 0.62, r * 0.93, 1.7], 0, 0, -0.1, i % 2 ? PALE : BONE);
    for (let q = -2; q <= 2; q++) {
      const a = q * 0.5, h = 1.9 - Math.abs(q) * 0.42, sp = shape(row, SPIKE, [0.34, h, 0.5], Math.sin(a) * r * 0.98, Math.cos(a) * r * 0.82, -0.3, q ? BONE2 : 0x5a3a30); sp.rotation.set(-0.6, 0, -a);
      if (!q) { const c = glow(shape(row, SPIKE, [0.18, h * 1.25, 0.28], 0, r * 0.84, -0.42, G1, E)); c.rotation.x = -0.6; }
    }
    for (const sx of [-1, 1]) for (let q = 0; q < 3; q++) glow(shape(row, OCTA, [0.16, 0.16, 0.34], sx * r * (1.02 - q * 0.09), r * (0.18 + q * 0.2), 0.3, G1, E));
  }
  // ---- The neck: rings that stretch between the body and the head ----
  for (let i = 0; i < NECK; i++) {
    const s = pivot(g, 0, 0, -3), r = 2.5 - i * 0.1; shape(s, CYL, [r * 0.94, 1.1, r * 0.8], 0, 0, 0, FLESH).rotation.x = Math.PI / 2;
    shape(s, ARCH, [r * 1.02, r * 0.9, 0.8], 0, 0, 0, i % 2 ? BONE2 : 0x6a4c40); glow(shape(s, ARCH, [r, r * 0.87, 0.95], 0, 0, 0.08, G2, E));
    shape(s, SPIKE, [0.22, 1.0, 0.34], 0, r * 0.8, -0.1, PALE).rotation.x = -0.7; p.neck.push(s);
  }
  // ---- The head ----
  const H = p.headP = pivot(g, 0, 1.7, -0.6);
  shape(H, ICO1, [2.9, 1.5, 2.3], 0, 0.1, -0.9, FLESH);
  p.throat = glow(shape(H, ICO1, [1.7, 0.9, 1.3], 0, -0.15, 0.1, G1, E)); p.throat.userData.keep = true;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const [x, z] = rim(-1 + i / 4, 1.75 - r * 0.45, 0.9 - r * 0.4); for (const up of [1, -1]) shape(H, SPIKE, [0.1, 0.5, 0.1], x, up * 0.62 - 0.1, z - 0.2, TOOTH).rotation.z = up > 0 ? Math.PI : 0; } // teeth down the throat
  const U = p.upper = pivot(H, 0, 0.25, -0.9), D = p.lower = pivot(H, 0, -0.45, -0.9);
  // Upper jaw: a broad armoured snout, three plates, a horned brow and six eyes on top (the camera looks from above).
  shape(U, ICO1, [2.55, 0.85, 2.7], 0, 0.45, 1.25, FLESH); shape(U, ICO, [2.5, 0.72, 2.35], 0, 0.72, 1.1, BONE2);
  shape(U, ICO, [1.75, 0.62, 2.1], 0, 1.02, 1.05, BONE); shape(U, ICO, [0.85, 0.5, 1.75], 0, 1.34, 0.9, PALE);
  for (let i = 0; i < 6; i++) {
    const y = 1.62 - Math.abs(i - 2) * 0.07; shape(U, SPIKE, [0.2, 0.95 - i * 0.09, 0.32], 0, y, 0.1 + i * 0.44, 0x5a3a30).rotation.x = -0.75;
    glow(shape(U, SPIKE, [0.1, 1.15 - i * 0.1, 0.18], 0, y + 0.02, 0.03 + i * 0.44, G1, E)).rotation.x = -0.75;
  }
  for (const sx of [-1, 1]) {
    for (const [x, y, z, s] of [[1.0, 1.25, 1.75, 0.3], [1.52, 1.1, 1.0, 0.38], [1.9, 0.95, 0.15, 0.26]]) {
      shape(U, ICO, [s * 1.5, s * 0.9, s * 1.6], sx * x, y - 0.06, z, DARK); glow(shape(U, OCTA, [s * 0.8, s * 0.75, s * 1.25], sx * x, y + 0.14, z + 0.06, G1, E)).rotation.y = -sx * 0.5;
      shape(U, SPIKE, [s * 0.7, s * 2.6, s * 0.4], sx * (x + s * 0.5), y + 0.16, z + s, PALE).rotation.set(-1.35, 0, -sx * 0.25);
    }
    glow(shape(U, OCTA, [0.14, 0.1, 0.3], sx * 0.42, 1.05, 2.95, G2, E)); // nostrils
    // Horns: they sweep out and forward like a bull's, in pieces with rings and a burning tip.
    let hp = pivot(U, sx * 2.1, 0.9, -0.5); hp.rotation.set(-0.25, 0, -sx * 1.3);
    for (let q = 0; q < 6; q++) {
      const w = 0.5 - q * 0.075, l = 0.82; shape(hp, TAPER, [w, l, w], 0, l / 2, 0, q % 2 ? 0x4a3430 : 0x2c1c1e); shape(hp, CYL, [w * 1.12, 0.12, w * 1.12], 0, 0.06, 0, PALE);
      if (q === 5) glow(shape(hp, SPIKE, [0.13, 0.7, 0.13], 0, l, 0, G1, E)); const nx = pivot(hp, 0, l, 0); nx.rotation.set(0.34, 0, sx * 0.06); hp = nx;
    }
  }
  for (let i = 0; i < 13; i++) { const [x, z, a] = rim(-1 + i / 6, 2.35, 2.75), big = i % 3 === 0; shape(U, SPIKE, [big ? 0.3 : 0.2, big ? 1.55 : 0.95, big ? 0.24 : 0.17], x, 0.25, z + 0.95, big ? PALE : TOOTH).rotation.set(Math.PI, a * 0.2, 0); }
  // Lower jaw: passes under the floor when it bites.
  shape(D, ICO1, [2.35, 0.6, 2.6], 0, -0.4, 1.2, DARK); shape(D, ICO, [2.1, 0.45, 2.3], 0, -0.62, 1.25, BONE2); glow(shape(D, ICO1, [1.5, 0.2, 1.7], 0, -0.02, 1.1, G2, E)); // a tongue of fire
  for (let i = 0; i < 12; i++) { const [x, z, a] = rim(-1 + (i + 0.5) / 6, 2.1, 2.5), big = i % 3 === 1; shape(D, SPIKE, [big ? 0.28 : 0.19, big ? 1.35 : 0.85, big ? 0.22 : 0.16], x, -0.2, z + 0.95, big ? PALE : TOOTH).rotation.y = a; }
  for (const sx of [-1, 1]) for (let q = 0; q < 2; q++) { // mandibles: hooks that close on what it is eating
    const m = pivot(H, sx * (2.5 - q * 0.2), -0.15 - q * 0.5, 0.2 - q * 0.5); m.userData.side = sx; m.userData.q = q; p.mands.push(m);
    limb(m, [0, 0, 0], [sx * 0.95, 0.15, 1.3], 0.34, BONE2); limb(m, [sx * 0.95, 0.15, 1.3], [sx * 0.55, 0.1, 2.5], 0.26, BONE);
    shape(m, SPIKE, [0.2, 1.5, 0.2], sx * 0.6, 0.1, 2.4, PALE).rotation.set(Math.PI / 2, 0, sx * 0.75); glow(shape(m, OCTA, [0.17, 0.17, 0.17], sx * 0.98, 0.45, 1.3, G1, E));
  }
  p.bite = pivot(H, 0, -0.1, 1.7); // what it is chewing hangs from here
  // ---- The arms that hold the hull ----
  for (const sx of [-1, 1]) {
    const A = pivot(g, sx * 4.6, -1.6, -3.4); A.userData.side = sx; p.arms.push(A);
    const el = [sx * 1.9, 4.5, 0.7], wr = [sx * 0.75, 2.05, 3.9];
    shape(A, ICO1, [1.5, 1.4, 1.5], 0, 0.1, 0, FLESH); limb(A, [0, 0, 0], el, 0.95, FLESH); limb(A, el, wr, 0.72, FLESH); shape(A, ICO, [1.0, 1.0, 1.0], ...el, BONE); shape(A, SPIKE, [0.4, 1.9, 0.4], ...el, PALE).rotation.set(-0.7, 0, -sx * 0.5);
    for (let q = 0; q < 3; q++) {
      const k = 0.2 + q * 0.27; shape(A, ICO, [0.95 - q * 0.1, 0.55, 0.8], el[0] * k + sx * 0.2, el[1] * k + 0.35, el[2] * k + 0.35, q % 2 ? BONE : BONE2).rotation.z = -sx * 0.4;
      const k2 = 0.25 + q * 0.25, fx = mix(el[0], wr[0], k2), fy = mix(el[1], wr[1], k2), fz = mix(el[2], wr[2], k2); shape(A, ICO, [0.78, 0.4, 0.72], fx, fy + 0.42, fz, q % 2 ? BONE2 : BONE).rotation.x = 0.6;
      glow(shape(A, OCTA, [0.12, 0.12, 0.5], fx + sx * 0.62, fy + 0.15, fz, G1, E)).rotation.x = 0.6;
    }
    shape(A, ICO1, [1.0, 0.6, 0.95], wr[0], wr[1], wr[2] + 0.2, BONE2);
    for (let f = 0; f < 5; f++) {
      const a = f === 4 ? -sx * 1.5 : (f - 1.5) * 0.42, kx = Math.sin(a), kz = Math.cos(a), at = (r, y) => [wr[0] + kx * r, wr[1] + y, wr[2] + 0.3 + kz * r * 0.95], b1 = at(1.6, 0.55), b2 = at(2.15, -0.45);
      limb(A, at(0.6, 0.15), b1, 0.36, BONE2); limb(A, b1, b2, 0.28, BONE); shape(A, ICO, [0.36, 0.32, 0.36], ...b1, PALE); shape(A, SPIKE, [0.22, 1.15, 0.22], ...b2, 0x2c1c1e).rotation.set(Math.PI - kz * 0.25, 0, kx * 0.25);
    }
  }
  // ---- Whips: long tentacles with a blade at the tip ----
  for (const T of TENTS) {
    const segs = [];
    for (let i = 0; i < TSEG; i++) {
      const s = pivot(g, T.base[0], T.base[1], T.base[2]), r = 0.66 * (1 - i / TSEG * 0.68); shape(s, CYL, [r, TLEN * 1.12, r], 0, 0, TLEN / 2, FLESH).rotation.x = Math.PI / 2; shape(s, ARCH, [r * 1.15, r * 1.15, TLEN * 0.7], 0, 0, TLEN / 2, i % 2 ? BONE2 : 0x6a4c40);
      if (i % 2) glow(shape(s, OCTA, [0.09, 0.12, 0.2], 0, r * 1.15, TLEN / 2, G1, E));
      if (i === TSEG - 1) { shape(s, SPIKE, [0.62, 2.6, 0.18], 0, 0, TLEN * 0.8, PALE).rotation.x = Math.PI / 2; glow(shape(s, SPIKE, [0.24, 2.9, 0.24], 0, 0.06, TLEN * 0.8, G1, E)).rotation.x = Math.PI / 2; }
      segs.push(s);
    }
    p.tents.push(segs);
  }
  g.userData.crystals = true; g.userData.parts = p; return g;
}
export function animateWorldeater(g, t, e) {
  const p = g.userData.parts, live = e.mesh === g;
  const L = g.userData.lights || wake(g, bone, (map => o => under(o, map) || 'arm')(new Map([...p.rows.map((s, i) => [s, `r${i}`]), ...p.neck.map((s, i) => [s, `n${i}`]), ...p.arms.map(s => [s, 'arm']), [p.upper, 'eyes'], [p.lower, 'mouth'], ...p.tents.flat().map(s => [s, 'whip'])])));
  const phase = e.sp?.fury ? 2 : e.sp?.phase || 0, hue = (g.userData.hue ||= new THREE.Color(EAT_HUES[0])); hue.lerp(hex(EAT_HUES[phase]), 0.04);
  const thr = g.userData.throatMat ||= (p.throat.material = new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const intro = live && e.intro > 0 ? 5 - e.intro : 99, dead = e.deadT ?? -1, act = e.eat || null;
  // ---- Entrance: one claw, the other, and then the head comes up and roars ----
  const rise = smooth((intro - 1.7) / 1.5), roar = intro < 99 ? smooth((intro - 2.9) / 0.4) * (1 - smooth((intro - 4.4) / 0.6)) : 0;
  const fall = dead >= 0 ? smooth((dead - 1.1) / 1.9) : 0, sinkY = -15 * fall - (1 - rise) * 10, sinkZ = -6 * fall - (1 - rise) * 1.5;
  p.body.position.set(Math.sin(t * 0.7) * 0.12, sinkY + Math.sin(t * 1.3) * 0.16, sinkZ); p.body.rotation.set(-fall * 0.6, Math.sin(t * 0.5) * 0.03, fall * 0.25);
  // ---- The head: rest, wind up, lunge, snap, tear, chew ----
  const restX = Math.sin(t * 0.8) * 0.5, restYaw = Math.sin(t * 0.6) * 0.14;
  let hx = restX, hy = 2.15 + Math.sin(t * 1.3) * 0.22, hz = -0.5, pitch = 0.1, yaw = restYaw, roll = Math.sin(t * 0.9) * 0.05, open = 0.16 + Math.max(0, Math.sin(t * 1.6)) * 0.1, chew = 0;
  if (act?.kind === 'bite') {
    const { tx, tz, wind, snap, t: at } = act, w = smooth(at / wind), l = clamp((at - wind) / (snap - wind)), a = Math.atan2(tx - hx, tz + 7), after = at - snap, gx = tx - Math.sin(a) * 2.0, gz = tz - 2.0;
    hx = mix(hx, tx * 0.45, w); hy = mix(hy, 4.5, w); hz = mix(hz, -1.6, w); pitch = mix(pitch, -0.42, w); yaw = mix(yaw, a, w); open = mix(open, 1.05, w); roll *= 1 - w;
    if (at > wind) { const k = l * l; hx = mix(hx, gx, k); hy = mix(hy, 0.55, k); hz = mix(hz, gz, k); pitch = mix(pitch, 0.34, k); open = 1.05; }
    if (after >= 0) { // shut, tear sideways, drag back and chew
      const tear = clamp((after - 0.1) / 0.75), back = smooth((after - 0.45) / 0.9), sh = Math.sin(after * 26) * (1 - back) * clamp(after * 6);
      open = after < 0.12 ? mix(1.05, 0.02, after / 0.12) : 0.05; roll = sh * 0.3; hx = mix(gx, restX, back) + sh * 0.4; hy = mix(0.55, 3.1, smooth(tear)); hz = mix(gz, -0.6, back); pitch = mix(0.34, -0.2, back); yaw = mix(a, restYaw, back);
      chew = clamp((after - 1.3) / 0.2) * (1 - clamp((after - 2.5) / 0.3)); open = mix(open, 0.26 + 0.24 * Math.sin(after * 13), chew); hy -= chew * 0.5; roll += Math.sin(after * 6.5) * 0.12 * chew;
    }
  } else if (act?.kind === 'spew') {
    const k = clamp(act.t / act.wind), out = clamp((act.t - act.wind) / 0.5); pitch = mix(0.1, -0.75, smooth(k)) + out * 0.5; hy += smooth(k) * 2.2 - out; open = k < 0.8 ? 0.1 + 0.1 * Math.sin(act.t * 20) : 1.1 - out * 0.3; hz -= smooth(k) * 0.8 * (1 - out);
  } else if (act?.kind === 'lash') { const w = smooth(act.t / act.wind); pitch -= 0.25 * w; open += 0.3 * w; }
  else if (e.pulling) { open = 1.1; pitch = 0.05; hy = 1.5; roll = Math.sin(t * 30) * 0.03; }
  if (roar > 0) { hy += roar * 3.0; pitch = mix(pitch, -0.55, roar); open = mix(open, 1.2, roar); roll += Math.sin(t * 34) * 0.06 * roar; hx += Math.sin(t * 29) * 0.1 * roar; }
  if (dead >= 0) { const r = smooth(dead / 0.5); hy += 2.6 * r; pitch = mix(pitch, -0.8, r); open = 1.2; roll = Math.sin(t * 30) * 0.12 * (1 - fall) + fall * 0.8; hx += Math.sin(t * 23) * 0.25 * (1 - fall); }
  hy += sinkY; hz += sinkZ;
  // A little lag so nothing jumps from one pose to another, except the bite itself.
  const want = { hx, hy, hz, pitch, yaw, roll, open }, C = g.userData.cur ||= { ...want }, fast = !live || dead >= 0 || intro < 99 || (act?.kind === 'bite' && act.t > act.wind && act.t < act.snap + 0.5) ? 1 : 0.35; for (const k in want) C[k] += (want[k] - C[k]) * fast;
  p.headP.position.set(C.hx, C.hy, C.hz); p.headP.rotation.set(C.pitch, C.yaw, C.roll); p.upper.rotation.x = -C.open * 0.62; p.lower.rotation.x = C.open * 0.62;
  p.mands.forEach(m => { const sx = m.userData.side, grab = chew > 0.1 ? Math.abs(Math.sin(t * 9 + m.userData.q * 1.5)) : 0; m.rotation.set(-0.1 + C.open * 0.15, sx * (C.open * 0.55 - grab * 0.35 + Math.sin(t * 2 + m.userData.q) * 0.06), 0); });
  // The neck follows on a curve between the body and the back of the head.
  V1.set(0, 0.1, -2.2).applyEuler(p.headP.rotation).add(p.headP.position);
  const ay = sinkY - 2.2, az = sinkZ - 5.2, bx = V1.x, by = V1.y, bz = V1.z, mx = bx / 2, my = Math.max(ay, by) + 1.2, mz = mix(az, bz, 0.35), q = (a, m, b, k) => (1 - k) ** 2 * a + 2 * k * (1 - k) * m + k * k * b, stretch = Math.max(1, Math.hypot(bx, by - ay, bz - az) / 4.6);
  p.neck.forEach((n, i) => { const k = (i + 0.4) / NECK, k2 = Math.min(1, k + 0.05), x = q(0, mx, bx, k), y = q(ay, my, by, k), z = q(az, mz, bz, k), dx = q(0, mx, bx, k2) - x, dy = q(ay, my, by, k2) - y, dz = q(az, mz, bz, k2) - z; n.position.set(x, y, z); n.rotation.order = 'YXZ'; n.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), Math.sin(t * 2 - i * 0.6) * 0.05); n.scale.set(1, 1, stretch); });
  // ---- Arms: they come over the edge and dig in; they shiver when it tears; they let go when it dies ----
  p.arms.forEach((A, i) => {
    const sx = A.userData.side, at = intro - (i ? 1.25 : 0.55), up = clamp((at + 0.55) / 0.4), down = clamp(at / 0.16), hid = intro < 99 ? 1 - up : 0, raised = intro < 99 ? up * (1 - down * down) : 0;
    const pull = act?.kind === 'bite' && act.t > act.snap && act.t < act.snap + 0.9 ? Math.sin(act.t * 26) * 0.04 : 0, off = dead >= 0 ? smooth((dead - 0.5 - i * 0.45) / 0.5) : 0;
    A.position.set(sx * 4.6, -1.6 - hid * 9 + (dead >= 0 ? sinkY : 0), -3.4 + (dead >= 0 ? sinkZ : 0) - hid * 2); A.rotation.set(-raised * 1.0 + pull - off * 1.1 + Math.sin(t * 1.3 + i) * 0.012, pull * sx, sx * (raised * 0.12 + off * 0.3));
  });
  // ---- Whips ----
  p.tents.forEach((segs, ti) => {
    const T = TENTS[ti], mine = act?.kind === 'lash' && act.whip === ti, hidden = intro < 99 ? 1 - smooth((intro - 2.4) / 1.2) : 0; let px = T.base[0], py = T.base[1] + sinkY - hidden * 9, pz = T.base[2] + sinkZ;
    const w = mine ? smooth(act.t / act.wind) : 0, hit = mine ? clamp((act.t - act.wind) / 0.16) : 0, rec = mine ? smooth((act.t - act.wind - 0.75) / 0.8) : 0, k = hit * (1 - rec), aYaw = mine ? Math.atan2(act.tx - px, act.tz - pz) : 0;
    for (let i = 0; i < segs.length; i++) {
      // At rest it stands behind the creature like a scorpion's sting; winding up it rears; then it falls flat along the line.
      const f = i / (segs.length - 1), sw = Math.sin(t * 1.5 - i * 0.42 + ti * 1.7) * (0.1 + f * 0.32); let el = 1.5 - f * 1.7 + Math.sin(t * 1.1 - i * 0.3 + ti) * 0.1, yw = T.side * (0.75 - f * 0.9) + sw;
      if (mine) { const r = Math.max(k, w * (1 - rec)); el = mix(mix(el, 1.75 - f * 0.5, w * (1 - rec)), i < 2 ? 0.55 - i * 0.2 : i < 5 ? -0.28 : 0, k); yw = mix(yw, aYaw, r); }
      if (dead >= 0) el += Math.sin(t * 12 + i) * 0.3 * (1 - fall);
      const S = segs[i], c = Math.cos(el) * TLEN; S.position.set(px, py, pz); S.rotation.order = 'YXZ'; S.rotation.set(-el, yw, 0); px += Math.sin(yw) * c; pz += Math.cos(yw) * c; py += Math.sin(el) * TLEN; if (mine && k > 0.6 && pz > 0) py = Math.max(0.5, py);
    }
  });
  // ---- Light: a gulp runs from the mouth to the back after every bite ----
  const gulp = act?.kind === 'bite' && act.t > act.snap + 1.4 ? (act.t - act.snap - 1.4) / 1.5 : -1, flare = (g.userData.hit ? 0.25 : 0) + roar * 0.8 + (dead >= 0 ? 0.8 + Math.sin(t * 40) * 0.5 : 0), beat = 0.95 + 0.25 * Math.sin(t * 2.4);
  for (const id in L) {
    const m = L[id], i = id[0] === 'n' ? Number(id[1]) / 12 : id[0] === 'r' ? 0.5 + Number(id[1]) / 12 : -1, run = gulp >= 0 && i >= 0 ? Math.exp(-(((i - gulp) * 7) ** 2)) * 1.8 : 0, k = (id === 'eyes' ? 1.35 + 0.2 * Math.sin(t * 5) : id === 'mouth' ? 0.8 + C.open * 0.7 : beat * 0.85) + flare + run;
    m.color.copy(hue).multiplyScalar(Math.max(0.25, k)); if (id === 'eyes' || run > 0.3) m.color.lerp(WHITE, id === 'eyes' ? 0.4 : Math.min(0.6, run * 0.4));
  }
  thr.color.copy(hue).multiplyScalar(0.7 + C.open * 0.9 + flare * 0.5).lerp(WHITE, clamp(C.open * 0.45));
}

// ---------------- El Devorador de Luz ----------------
const NM = 9; // rings of the tail
const VEIL = (() => { const g = new THREE.BufferGeometry(), P = [[0, 0.9], [0.5, 1.0], [1, 0.55], [0.86, 0.1], [0.95, -0.35], [0.7, -0.42], [0.66, -0.95], [0.42, -0.72], [0.3, -1.35], [0.12, -0.85], [0, -0.6]], v = []; for (let i = 1; i < P.length - 1; i++) for (const tri of [[0, i, i + 1], [0, i + 1, i]]) for (const k of tri) v.push(P[k][0], Math.sin(P[k][0] * 2.8) * 0.12, P[k][1]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
let HALO = null, RAYS = null;
function haloTex() {
  if (HALO) return HALO; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.55)'); gr.addColorStop(0.55, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  HALO = new THREE.CanvasTexture(c); HALO.colorSpace = THREE.SRGBColorSpace; return HALO;
}
const sprite = (parent, map, s, color, opacity) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.setScalar(s); m.userData.s0 = s; parent.add(m); return m; };
const halo = (parent, s, color, opacity) => sprite(parent, haloTex(), s, color, opacity);
export const glowSprite = (s, color, opacity = 1) => halo(new THREE.Group(), s, color, opacity);
// Copies share their materials (cloneModel): what each one colours on its own needs its own.
const ownMats = list => { for (const o of list) if (o) o.material = o.material.clone(); };
// clone() copies userData through JSON, so the base size of every sprite survives.
export function nightmaw() {
  const g = new THREE.Group(), p = { grand: true, tail: [], wings: [], lure: [], drips: [] }, b = p.b = pivot(g, 0, 2.3, 0);
  const INK = 0x120c1e, HIDE = 0x2a1e44, EDGE = 0x55408a, PALE = 0x8a74c4, TOOTH = 0xffe9c0, G1 = 0xffffff, G2 = 0xb0b0b0, G3 = 0x6a6a6a;
  // ---- Head: nearly all mouth ----
  const H = p.headP = pivot(b, 0, 0, 0.4);
  shape(H, ICO1, [1.75, 1.25, 1.6], 0, 0.15, -0.5, INK); shape(H, ICO, [1.5, 1.0, 1.5], 0, 0.55, -0.45, HIDE); shape(H, ICO, [0.95, 0.85, 1.35], 0, 0.85, -0.4, EDGE);
  for (let i = 0; i < 5; i++) { shape(H, SPIKE, [0.14, 1.15 - i * 0.12, 0.3], 0, 1.35 - i * 0.1, 0.35 - i * 0.5, HIDE).rotation.x = -0.7; glow(shape(H, SPIKE, [0.07, 1.35 - i * 0.14, 0.16], 0, 1.37 - i * 0.1, 0.28 - i * 0.5, G2, E)).rotation.x = -0.7; }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) { glow(shape(H, OCTA, [0.17 - i * 0.025, 0.1, 0.3 - i * 0.04], sx * (0.82 + i * 0.22), 0.78 - i * 0.12, 0.72 - i * 0.42, G1, E)).rotation.set(0.2, -sx * 0.5, 0); shape(H, SPIKE, [0.12, 0.85, 0.22], sx * (0.9 + i * 0.22), 0.84 - i * 0.12, 0.6 - i * 0.42, PALE).rotation.set(-1.25, 0, -sx * 0.4); }
    shape(H, SPIKE, [0.2, 2.2, 0.2], sx * 0.95, 0.75, -0.8, EDGE).rotation.set(-1.0, 0, -sx * 0.55); glow(shape(H, SPIKE, [0.08, 2.4, 0.08], sx * 0.95, 0.82, -0.82, G3, E)).rotation.set(-1.0, 0, -sx * 0.55);
  }
  const U = p.upper = pivot(H, 0, 0.35, -0.2), D = p.lower = pivot(H, 0, -0.15, -0.5);
  shape(U, ICO, [1.35, 0.45, 1.3], 0, 0.12, 0.75, HIDE); shape(U, ICO, [0.8, 0.4, 1.15], 0, 0.3, 0.75, EDGE);
  for (let i = 0; i < 11; i++) { const [x, z, a] = rim(-1 + i / 5, 1.2, 1.3); shape(U, SPIKE, [0.07, i % 2 ? 0.55 : 1.0, 0.07], x, 0.02, z + 0.55, TOOTH).rotation.set(Math.PI - 0.12, 0, -Math.sin(a) * 0.12); }
  // The lower jaw sticks out far in front, with needles longer than the head.
  shape(D, ICO1, [1.55, 0.6, 1.75], 0, -0.55, 0.95, INK); shape(D, ICO, [1.35, 0.4, 1.6], 0, -0.78, 1.0, HIDE); for (let i = 0; i < 3; i++) glow(shape(D, OCTA, [0.1, 0.1, 0.4], (i - 1) * 0.55, -1.12, 1.1, G2, E));
  for (let i = 0; i < 12; i++) { const [x, z, a] = rim(-1 + (i + 0.5) / 6, 1.42, 1.65); shape(D, SPIKE, [0.09, i % 3 === 1 ? 1.75 : 0.85, 0.09], x, -0.5, z + 0.8, TOOTH).rotation.set(0.16, 0, Math.sin(a) * 0.2); }
  // ---- The stolen sun in its throat ----
  p.sun = glow(shape(H, ICO1, 0.62, 0, -0.1, 0.55, G1, E)); p.sun.userData.keep = true; p.sunHalo = pivot(H, 0, -0.05, 0.7); halo(p.sunHalo, 5.5, 0xffa040, 0.55); halo(p.sunHalo, 2.4, 0xffe6b0, 0.8);
  // ---- The lure: a rod over its brow with a lantern ----
  let lp = pivot(H, 0, 1.3, 0.35); lp.rotation.x = -0.5; for (let q = 0; q < 7; q++) { limb(lp, [0, 0, 0], [0, 0.46, 0], 0.07 - q * 0.006, EDGE, CYL); lp.userData.ph = q; p.lure.push(lp); lp = pivot(lp, 0, 0.45, 0); }
  p.lampOrb = glow(shape(lp, ICO1, 0.24, 0, 0.1, 0, G1, E)); p.lampOrb.userData.keep = true; for (let i = 0; i < 5; i++) { const a = i * 1.257; shape(lp, SPIKE, [0.05, 0.6, 0.05], Math.cos(a) * 0.26, -0.1, Math.sin(a) * 0.26, PALE).rotation.set(Math.sin(a) * -0.3, 0, Math.cos(a) * 0.3); } p.lampHalo = halo(lp, 2.6, 0xffb860, 0.75); p.lampHalo.position.y = 0.1;
  // ---- Tail of rings, each with its crest ----
  for (let i = 0; i < NM; i++) {
    const k = i / (NM - 1), r = 1.35 * Math.pow(1 - k, 0.8) + 0.14, s = pivot(g, 0, 2.3, -1.2 - i * 0.62); p.tail.push(s);
    shape(s, CYL, [r, 0.75, r * 0.86], 0, 0, 0, INK).rotation.x = Math.PI / 2; shape(s, ARCH, [r * 1.08, r * 0.98, 0.62], 0, 0, 0.04, i % 2 ? HIDE : 0x1e1634); glow(shape(s, ARCH, [r * 1.02, r * 0.93, 0.72], 0, 0, -0.05, G3, E));
    shape(s, SPIKE, [0.1, 0.5 + r * 0.6, 0.26], 0, r * 0.85, 0, EDGE).rotation.x = -0.75; for (const sx of [-1, 1]) glow(shape(s, OCTA, [0.08, 0.08, 0.2], sx * r, 0.05, 0, G1, E));
    if (i === NM - 1) for (let q = -2; q <= 2; q++) { shape(s, SPIKE, [0.16, 2.1 - Math.abs(q) * 0.35, 0.05], 0, 0, -0.1, q % 2 ? HIDE : EDGE).rotation.set(-Math.PI / 2, 0, q * 0.36); glow(shape(s, SPIKE, [0.04, 2.3 - Math.abs(q) * 0.35, 0.05], 0, 0.04, -0.1, G2, E)).rotation.set(-Math.PI / 2, 0, q * 0.36); }
  }
  // ---- Veils: three pairs of torn wings, wide like a manta's, with ribs of light ----
  for (const sx of [-1, 1]) for (let q = 0; q < 3; q++) {
    const f = pivot(b, sx * (1.15 - q * 0.22), 0.15 - q * 0.1, -0.6 - q * 1.25), w = [4.3, 3.3, 2.1][q]; f.userData.side = sx; f.userData.q = q; p.wings.push(f);
    shape(f, VEIL, [sx * w, 1.4, w * 0.62], 0, 0, 0, q % 2 ? 0x2a1e44 : 0x1c1432); shape(f, VEIL, [sx * w * 0.8, 1.4, w * 0.5], 0, 0.06, 0.06, q % 2 ? 0x3a2a60 : 0x2a1e44);
    for (const [rx, rz, l, ry] of [[0.5, 0.42, 1.0, 0.1], [0.46, 0.05, 0.95, 0.38], [0.34, -0.3, 0.8, 0.75], [0.17, -0.42, 0.62, 1.15]]) glow(box(f, w * l, 0.05, 0.07, sx * w * rx, 0.16, w * 0.62 * rz, G2, E)).rotation.y = sx * ry;
    glow(shape(f, OCTA, [0.14, 0.14, 0.14], sx * w * 0.97, 0.1, w * 0.34, G1, E));
  }
  // Strands that hang and drip light.
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4, d = pivot(b, Math.cos(a) * 0.95, -0.7, Math.sin(a) * 0.8 - 0.7); d.userData.ph = i; box(d, 0.05, 1.5 + (i % 3) * 0.3, 0.05, 0, -0.75, 0, EDGE); glow(shape(d, OCTA, [0.08, 0.16, 0.08], 0, -1.55 - (i % 3) * 0.3, 0, G1, E)); p.drips.push(d); }
  g.userData.crystals = true; g.userData.parts = p; return g;
}
export function animateNightmaw(g, t, e) {
  const p = g.userData.parts, live = e.mesh === g;
  const L = g.userData.lights || wake(g, oily, (map => o => under(o, map) || 'h')(new Map([...p.tail.map((s, i) => [s, `t${i}`]), ...p.wings.map(s => [s, `w${s.userData.q}`]), [p.headP, 'h'], ...p.drips.map(s => [s, 'd'])])));
  if (!g.userData.own) { g.userData.own = true; for (const o of [p.sun, p.lampOrb]) o.material = new THREE.MeshBasicMaterial({ color: 0xffffff }); ownMats(p.sunHalo.children); }
  const phase = e.sp?.fury ? 2 : e.sp?.phase || 0, hue = (g.userData.hue ||= new THREE.Color(0xffa040)); hue.lerp(hex([0xffa040, 0xff6a30, 0xff3048][phase]), 0.04);
  const drink = e.drinking ? 1 : 0, intro = live && e.intro > 0 ? 1 - e.intro / 3.2 : 1, dead = e.deadT ?? -1, D = dead >= 0 ? clamp(dead / 2.2) : 0, cast = e.castT > 0 ? 1 - e.castT / 1.6 : -1;
  const belly = g.userData.belly = (g.userData.belly ?? 0.25) + ((e.belly ?? (live ? 0.12 : 0.6)) - (g.userData.belly ?? 0.25)) * 0.12;
  const want = drink || dead >= 0 ? 1 : e.attacking || cast >= 0 ? 0.75 : intro < 0.8 && intro > 0.3 ? 1 : 0.18 + Math.max(0, Math.sin(t * 1.3)) * 0.12, open = g.userData.open = (g.userData.open || 0) + (want - (g.userData.open || 0)) * 0.12;
  const y = 2.3 + Math.sin(t * 1.4) * 0.28 + (1 - smooth(intro)) * 7 + drink * 0.5 - smooth(D) * 0.8;
  p.b.position.y = y; p.b.rotation.set(Math.sin(t * 1.1) * 0.05 - drink * 0.16 + (1 - smooth(intro)) * 0.5, 0, Math.sin(t * 0.9) * 0.09 + (dead >= 0 ? Math.sin(t * 30) * 0.12 : 0));
  p.headP.rotation.set(drink * -0.12, Math.sin(t * 0.8 + (e.seed || 0) * 4) * 0.18 * (1 - open), 0); p.upper.rotation.x = -open * 0.6; p.lower.rotation.x = open * 0.55 + (drink ? Math.sin(t * 20) * 0.03 : 0);
  // The tail swims behind: it trails the way it turns.
  const turn = g.userData.ry === undefined ? 0 : Math.atan2(Math.sin(g.rotation.y - g.userData.ry), Math.cos(g.rotation.y - g.userData.ry)); g.userData.ry = g.rotation.y; const bend = g.userData.bend = (g.userData.bend || 0) * 0.94 + clamp(-turn, -0.2, 0.2);
  let px = 0, py = y, pz = -1.2, yaw = 0; p.tail.forEach((s, i) => { yaw += bend * 0.35 + Math.sin(t * 2.3 - i * 0.55) * 0.07 * (1 + i * 0.25); const pit = Math.sin(t * 1.4 - i * 0.4) * 0.12 - 0.05; s.position.set(px, py, pz); s.rotation.set(pit, yaw, 0); px -= Math.sin(yaw) * 0.6; pz -= Math.cos(yaw) * 0.6; py += Math.sin(pit) * 0.6; });
  p.wings.forEach(f => { const s = f.userData.side, q = f.userData.q, a = Math.sin(t * (2.1 + drink * 1.6) - q * 0.75); f.rotation.set(0, s * (0.12 + q * 0.2 - (1 - smooth(intro)) * 0.9), s * (0.12 + a * (0.34 - q * 0.05) + drink * 0.25 - smooth(D) * 0.9)); });
  p.lure.forEach(l => { const q = l.userData.ph; l.rotation.x = (q ? 0.36 : -0.5) + Math.sin(t * 1.7 - q * 0.5) * 0.06; l.rotation.z = Math.sin(t * 1.2 - q * 0.4) * 0.07; });
  p.drips.forEach(d => { d.rotation.set(Math.sin(t * 2 + d.userData.ph) * 0.22, 0, Math.cos(t * 1.7 + d.userData.ph * 1.3) * 0.2); });
  // Light: it lives on what it has drunk. Pulses run from the tail to the mouth while it drinks.
  const burst = dead >= 0 ? 1 + D * 2.2 + Math.sin(t * 45) * 0.4 : 0, hit = g.userData.hit ? 0.3 : 0;
  p.sun.scale.setScalar((0.42 + belly * 0.55) * (1 + Math.sin(t * 7) * 0.05) * (1 + burst * 0.55)); p.sun.material.color.copy(hue).multiplyScalar(0.9 + belly * 0.8 + burst).lerp(WHITE, 0.12 + belly * 0.3);
  for (const h of p.sunHalo.children) { h.scale.setScalar(h.userData.s0 * (0.55 + belly * 1.25 + open * 0.2 + burst * 0.9)); h.material.opacity = clamp(0.25 + belly * 0.6 + burst * 0.4); h.material.color.copy(hue).lerp(WHITE, 0.3); }
  p.lampOrb.material.color.copy(hue).multiplyScalar(1.1 + 0.3 * Math.sin(t * 5)).lerp(WHITE, 0.45);
  for (const id in L) { const m = L[id], i = id[0] === 't' ? Number(id[1]) : id[0] === 'w' ? Number(id[1]) * 2 : 0, run = drink ? Math.max(0, Math.sin(t * 9 + i * 0.8)) * 0.9 : 0; m.color.copy(hue).multiplyScalar(0.5 + belly * 0.9 + 0.2 * Math.sin(t * 2.6 - i * 0.5) + run + hit + burst); if (id === 'h') m.color.lerp(WHITE, 0.25); }
}

// ---------------- El Eclipse ----------------
function coronaTex() {
  if (RAYS) return RAYS; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.translate(256, 256); x.globalCompositeOperation = 'lighter';
  const g0 = x.createRadialGradient(0, 0, 84, 0, 0, 200); g0.addColorStop(0, 'rgba(255,255,255,.95)'); g0.addColorStop(0.12, 'rgba(255,255,255,.4)'); g0.addColorStop(0.5, 'rgba(255,255,255,.1)'); g0.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g0; x.fillRect(-256, -256, 512, 512);
  for (let i = 0; i < 190; i++) {
    const a = rnd() * 6.283, l = 110 + Math.pow(rnd(), 2.2) * 142, w = 0.012 + rnd() * 0.05, gr = x.createRadialGradient(0, 0, 80, 0, 0, l), at = (an, r) => [Math.cos(an) * r, Math.sin(an) * r]; gr.addColorStop(0, `rgba(255,255,255,${0.1 + rnd() * 0.28})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.beginPath(); x.moveTo(...at(a - w, 82)); x.quadraticCurveTo(...at(a + w * 2, l * 0.6), ...at(a + w * 3, l)); x.quadraticCurveTo(...at(a + w * 4, l * 0.6), ...at(a + w, 82)); x.fill();
  }
  RAYS = new THREE.CanvasTexture(c); RAYS.colorSpace = THREE.SRGBColorSpace; return RAYS;
}
const SUN_R = 1.75, BALL = new THREE.SphereGeometry(1, 40, 28), LID = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), CAP = th => new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, th).rotateX(Math.PI / 2), BLACK = new THREE.MeshBasicMaterial({ color: 0x030106 });
const corona = (parent, s, color, opacity) => sprite(parent, coronaTex(), s, color, opacity);
const keepMesh = (parent, geo, mat, s = 1) => { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(s); m.userData.keep = m.userData.noFlash = true; parent.add(m); return m; };
// One of its moons, to throw.
export function moon() { const m = new THREE.Group(); keepMesh(m, BALL, BLACK, 1); corona(m, 5.9, 0xb080ff, 0.95); return m; }
export function coronaSprite(s, color, opacity = 1) { return corona(new THREE.Group(), s, color, opacity); }
export function blacksun() {
  const g = new THREE.Group(), p = { grand: true, still: true, rings: [], moons: [], moonCor: [], shards: [], edges: [] }, b = p.b = pivot(g, 0, 3.6, 0);
  const IRON = 0x241c36, STEEL = 0x4a3c6c, GOLD = 0xc9a256, G1 = 0xffffff, G2 = 0xb0b0b0;
  // ---- The disc and its corona (sprites: from any side you see a ring of fire round a black hole) ----
  p.cor = pivot(b, 0, 0, 0); corona(p.cor, 10.4, 0x9a5cff, 0.95); corona(p.cor, 8.4, 0xffb0ff, 0.7); halo(p.cor, 9.5, 0x7a40ff, 0.55);
  p.ball = keepMesh(b, BALL, BLACK, SUN_R);
  // ---- The eye: an iris of fire under two black lids ----
  const ey = p.eye = pivot(b, 0, 0, 0); p.iris = pivot(ey, 0, 0, 0);
  const cap = (th, k, color) => keepMesh(p.iris, CAP(th), new THREE.MeshBasicMaterial({ color }), SUN_R * k);
  p.irisA = cap(0.78, 1.004, 0x7a40ff); p.irisB = cap(0.56, 1.009, 0xffffff);
  for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; const m = shape(p.iris, OCTA, [0.035, 0.26 + (i % 2) * 0.1, 0.03], Math.cos(a) * 0.82, Math.sin(a) * 0.82, SUN_R * 0.9, 0x2a1060); m.rotation.set(Math.sin(a) * 0.5, -Math.cos(a) * 0.5, a - Math.PI / 2); }
  p.pupil = keepMesh(p.iris, OCTA, BLACK, 1); p.pupil.scale.set(0.2, 0.72, 0.22); p.pupil.position.z = SUN_R * 0.93;
  p.lidU = pivot(ey, 0, 0, 0); p.lidD = pivot(ey, 0, 0, 0); const TOR = new THREE.TorusGeometry(SUN_R * 1.035, 0.035, 5, 64);
  for (const [l, up] of [[p.lidU, 1], [p.lidD, -1]]) { const m = keepMesh(l, LID, BLACK, SUN_R * 1.035); if (up < 0) m.rotation.x = Math.PI; const edge = keepMesh(l, TOR, new THREE.MeshBasicMaterial({ color: 0xc090ff }), 1); edge.rotation.x = Math.PI / 2; p.edges.push(edge); }
  // ---- The astrolabe: three broken rings of iron with marks of light ----
  for (let q = 0; q < 3; q++) {
    const R = 2.55 + q * 0.62, r = pivot(b, 0, 0, 0), n = 30 + q * 6, gap = [4, 7, 5][q]; r.userData.q = q; p.rings.push(r);
    for (let i = 0; i < n; i++) {
      if (i % Math.floor(n / 3) < gap - 2) continue; const a = (i / n) * Math.PI * 2, w = (Math.PI * 2 * R / n) * 1.04, x = Math.cos(a) * R, z = Math.sin(a) * R, ry = -a + Math.PI / 2;
      box(r, w, 0.16, 0.3 - q * 0.04, x, 0, z, i % 4 ? IRON : STEEL).rotation.y = ry; box(r, w, 0.05, 0.42 - q * 0.04, x, 0.07, z, i % 4 ? STEEL : GOLD).rotation.y = ry;
      if (i % 2 === 0) glow(box(r, w * 0.35, 0.12, 0.12, x, 0.1, z, i % 4 ? G2 : G1, E)).rotation.y = ry;
      if (i % 5 === 0) shape(r, SPIKE, [0.11, 0.62, 0.11], Math.cos(a) * (R + 0.12), 0, Math.sin(a) * (R + 0.12), STEEL).rotation.set(Math.sin(a) * Math.PI / 2, 0, -Math.cos(a) * Math.PI / 2);
    }
  }
  // Shards of a broken crown, floating.
  for (let i = 0; i < 12; i++) { const s = pivot(b, 0, 0, 0); s.userData.a = i * Math.PI / 6; s.userData.ph = i * 1.7; shape(s, OCTA, [0.13, 0.55 + (i % 3) * 0.2, 0.13], 0, 0, 0, IRON); glow(shape(s, OCTA, [0.05, 0.7 + (i % 3) * 0.25, 0.05], 0.07, 0, 0.05, G1, E)); p.shards.push(s); }
  // ---- Three moons with their own thin ring of fire ----
  for (let i = 0; i < 3; i++) { const m = pivot(b, 0, 0, 0); keepMesh(m, BALL, BLACK, 0.46); p.moonCor.push(corona(m, 2.7, 0xb080ff, 0.95)); for (let k = 0; k < 5; k++) { const a = k * 1.26 + i; shape(m, OCTA, [0.09, 0.3, 0.09], Math.cos(a) * 0.5, Math.sin(k * 2) * 0.2, Math.sin(a) * 0.5, STEEL).rotation.z = a; } p.moons.push(m); }
  // Light on the floor under it.
  p.pool = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.1, 64), new THREE.MeshBasicMaterial({ color: 0x9a5cff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); p.pool.rotation.x = -Math.PI / 2; p.pool.position.y = 0.06; p.pool.userData.noFlash = true; g.add(p.pool);
  g.userData.crystals = true; g.userData.parts = p; return g;
}
export function animateBlacksun(g, t, e) {
  const p = g.userData.parts, live = e.mesh === g, L = g.userData.lights || wake(g, oily, (map => o => under(o, map) || 's')(new Map(p.rings.map((r, i) => [r, `r${i}`]))));
  if (!g.userData.own) { g.userData.own = true; ownMats([...p.cor.children, ...p.moonCor, p.irisA, p.irisB, ...p.edges, p.pool]); }
  const phase = e.sp?.fury ? 2 : e.sp?.phase || 0, hue = (g.userData.hue ||= new THREE.Color(0x9a5cff)); hue.lerp(hex([0x9a5cff, 0xff4ad0, 0xff2a3a][phase]), 0.04);
  const intro = live && e.intro > 0 ? 1 - e.intro / 3.2 : 1, dead = e.deadT ?? -1, D = dead >= 0 ? clamp(dead / 2.4) : 0, cast = e.castT > 0 ? Math.sin((1 - e.castT / 1.6) * Math.PI) : 0;
  const blink = Math.sin(t * 0.61 + (e.seed || 0) * 9) > 0.985 ? 1 : 0, lid = g.userData.lid = (g.userData.lid ?? 1) + ((e.lid ?? (intro < 0.55 ? 1 : blink)) - (g.userData.lid ?? 1)) * 0.16, shut = e.lid ? 1 : 0;
  p.b.position.set(dead >= 0 ? Math.sin(t * 40) * 0.1 * (1 - D) : 0, 3.6 + Math.sin(t * 0.9) * 0.22 + (1 - smooth(intro)) * 6 + shut * 0.7, 0);
  const size = (intro < 1 ? 0.3 + 0.7 * smooth(intro * 1.3) : 1) * (D > 0.55 ? Math.max(0.02, 1 - (D - 0.55) / 0.3) : 1 + D * 0.2); p.b.scale.setScalar(size);
  // It looks where it is going to strike (the front of the sphere you see from the camera is up and to the south).
  const look = e.look || { x: Math.sin(t * 0.7) * 3, z: 7 + Math.sin(t * 0.43) * 2 }, lx = live ? 0.72 : 0.3; p.eye.rotation.order = 'YXZ'; p.eye.rotation.y += (clamp(Math.atan2(look.x, look.z), -0.85, 0.85) - p.eye.rotation.y) * 0.08; p.eye.rotation.x += (-lx + (live ? 0.12 : 0.05) * Math.sin(t * 0.9) - p.eye.rotation.x) * 0.08;
  const gap = (1 - lid) * (0.8 + cast * 0.2); p.lidU.rotation.x = -gap; p.lidD.rotation.x = gap; p.iris.visible = lid < 0.97; p.pupil.scale.x = 0.2 * (1 - 0.45 * cast + 0.2 * Math.sin(t * 3)); p.iris.rotation.z = Math.sin(t * 0.5) * 0.08;
  const a0 = g.userData.sp = (g.userData.sp || 0) + 0.016 * (1 + cast * 3 + shut * 2.5 + phase * 0.4) * (live ? 1 : 0.6);
  p.rings.forEach((r, i) => { const s = i % 2 ? -1 : 1; r.rotation.set(0.35 + Math.sin(t * 0.35 + i) * 0.5 + i * 0.3, a0 * (0.8 - i * 0.16) * s, Math.cos(t * 0.3 + i * 2) * 0.45 * s); r.scale.setScalar(1 + cast * 0.06 + D * 0.9); });
  p.shards.forEach((s, i) => { const a = s.userData.a + a0 * 0.35, R = 4.55 + Math.sin(t * 1.2 + s.userData.ph) * 0.25 + D * 4; s.position.set(Math.cos(a) * R, Math.sin(t * 0.8 + s.userData.ph) * 0.7, Math.sin(a) * R); s.rotation.set(t * 0.6 + i, a, 0.5); });
  p.moons.forEach((m, i) => { const a = a0 * 0.95 + i * 2.094, R = 3.75 + D * 3; m.visible = (e.moonsOut || 0) <= i && dead < 0; m.position.set(Math.cos(a) * R, Math.sin(a * 1.3 + i) * 0.9, Math.sin(a) * R); m.rotation.y = -t; });
  const hit = g.userData.hit ? 0.25 : 0, fire = 1 + shut * 0.75 + cast * 0.45 + hit + D * 1.6, [c1, c2, h1] = p.cor.children, br = 1 + Math.sin(t * 2.2) * 0.035;
  c1.material.rotation = t * 0.05; c2.material.rotation = -t * 0.08; c1.scale.setScalar(c1.userData.s0 * size * br * (0.85 + fire * 0.15)); c2.scale.setScalar(c2.userData.s0 * size * (2 - br) * (0.8 + fire * 0.2)); h1.scale.setScalar(h1.userData.s0 * size * (0.8 + fire * 0.25));
  c1.material.color.copy(hue).multiplyScalar(fire); c2.material.color.copy(hue).lerp(WHITE, 0.55).multiplyScalar(fire * 0.9); h1.material.color.copy(hue); h1.material.opacity = 0.35 + fire * 0.15; for (const s of p.moonCor) { s.material.color.copy(hue).lerp(WHITE, 0.3); s.material.rotation = t * 0.3; }
  p.irisA.material.color.copy(hue).multiplyScalar(1 + cast * 0.6); p.irisB.material.color.copy(hue).lerp(WHITE, 0.65 + cast * 0.3); for (const o of p.edges) o.material.color.copy(hue).lerp(WHITE, 0.35).multiplyScalar(0.7 + fire * 0.4);
  p.pool.material.color.copy(hue); p.pool.material.opacity = (0.25 + 0.15 * Math.sin(t * 2.2)) * size; p.pool.scale.setScalar(1 + cast * 0.2);
  for (const id in L) L[id].color.copy(hue).lerp(WHITE, 0.2).multiplyScalar(0.75 + 0.3 * Math.sin(t * 3 + (id === 's' ? 0 : Number(id[1]) * 2)) + (fire - 1) + hit);
}

export const GRAND = { worldeater: [worldeater, animateWorldeater], nightmaw: [nightmaw, animateNightmaw], blacksun: [blacksun, animateBlacksun] };
