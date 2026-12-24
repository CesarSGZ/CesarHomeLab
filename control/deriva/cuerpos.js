// DERIVA: what every big body is made of (titans.js, eones.js): shapes, pieces and the clock of a boss (how far in it is, how dead, how much of its attack).
// On its own so that nobody has to wait for anybody else to load.
import * as THREE from '../vendor/three.module.min.js';
import * as V from './models.js';

export const { box, shape, pivot } = { box: (...a) => V.box(...a), shape: (...a) => V.shape(...a), pivot: (...a) => V.pivot(...a) };
export const OCTA = new THREE.OctahedronGeometry(1, 0), ICO = new THREE.IcosahedronGeometry(1, 0), ICO1 = new THREE.IcosahedronGeometry(1, 1), SPIKE = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), TAPER = new THREE.CylinderGeometry(0.62, 1, 1, 7).translate(0, 0.5, 0), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), TORUS = new THREE.TorusGeometry(1, 0.06, 6, 32), DISC = new THREE.CircleGeometry(1, 40), RING = new THREE.RingGeometry(0.9, 1, 48), HALF = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k, P2 = Math.PI * 2;
export const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
export const raw = (parent, geo, m, s, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.position.set(x, y, z); o.userData.noFlash = o.userData.keep = true; parent.add(o); return o; }, lit = m => { m.userData.noFlash = true; return m; };
export const base = () => { const g = new THREE.Group(), p = { grand: true, glow: [] }; p.b = pivot(g, 0, 0, 0); g.userData.parts = p; return [g, p]; };
// A limb of two pieces: upper (pivot) with its lower piece hanging (pivot too).
export const limb = (parent, x, y, z, w, up, low, c1, c2) => { const a = pivot(parent, x, y, z); shape(a, TAPER, [w, up, w], 0, -up, 0, c1); const k = pivot(a, 0, -up, 0); shape(k, TAPER, [w * 1.15, low, w * 1.15], 0, -low, 0, c2); return [a, k]; };
// What every one shares: how far in it is, how dead, how much of its attack, whether it is walking.
export function moment(g, t, e) {
  const live = e.mesh === g, u = g.userData, x = e.pos?.x ?? 0, z = e.pos?.z ?? 0, mv = live && u.lx !== undefined ? Math.hypot(x - u.lx, z - u.lz) : 0; u.lx = x; u.lz = z; u.walk = mix(u.walk || 0, mv > 0.003 ? 1 : 0, 0.12); u.step = (u.step || 0) + u.walk * 0.07; u.hit = Math.max(0, (u.hit || 0) - 0.12);
  return { I: live && e.intro > 0 ? smooth(1 - e.intro / 3.2) : 1, D: e.deadT !== undefined ? clamp(e.deadT / 2.4) : 0, C: e.castT > 0 ? Math.sin((1 - e.castT / 1.6) * Math.PI) : 0, w: u.walk, s: u.step, ph: e.sp?.phase || 0, hit: u.hit };
}
export const glows = (p, t, m) => { const k = 1 + Math.sin(t * 5) * 0.07 + m.hit * 0.35 + m.C * 0.3; for (const o of p.glow) { const b = o.userData.s0 ||= o.scale.clone(); o.scale.copy(b).multiplyScalar(k); } };
