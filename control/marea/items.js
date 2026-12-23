// ÚLTIMA SEÑAL: a little model of every thing there is, and the picture of it that the panels use. The pictures are taken from the models themselves, once.
import * as THREE from '../vendor/three.module.min.js';
import { BUILDS, WEAPONS, TOOLS, MATS, AMMO, THROWS, FOODS, ARMOR, RELICS, isShell, PLANS, TIERS } from '../marea-model.js';
import { GU, ready } from './glsl.js';
import { Kit, kitMat, solo } from './kit.js';
import { piece, draft, farNode } from './props.js';
import { held } from './guns.js';
import { ITEM } from './goods.js';

const GIFT = { fuerza: 'garrote', casco: 'corazon', muralla: 'pared1', polvorin: 'canon', viento: 'pluma', bolsillos: 'cuero', olfato: 'ambar', calma: 'arco', costra: 'armor3', chispa: 'celula', cosecha: 'trigo', dedos: 'bala' };
const geo = id => { if (ITEM[id]) { const k = new Kit(); ITEM[id](k); return [k.geo(), 0]; } if (id.startsWith('tool')) return [held('tool', +id.slice(4)), 1]; if (WEAPONS[id] || THROWS[id]) return [held(id), 1]; const s = id.match(/^(.*?)(\d)$/); if (s && PLANS[s[1]]) return [draft(s[1], +s[2]), 2]; if (s && BUILDS[s[1]] && isShell(s[1])) return [piece(s[1], +s[2]), 2]; if (BUILDS[id]) return [piece(id), 2]; const n = farNode(id); return n ? [n, 2] : null; };
export const IDS = () => [...Object.keys(PLANS).flatMap(t => TIERS.map((_, k) => t + k)), ...Object.keys(MATS), ...Object.keys(AMMO), ...Object.keys(THROWS), ...Object.keys(FOODS).filter(f => !MATS[f]), ...ARMOR.map((_, i) => `armor${i}`), ...Object.keys(RELICS), 'pluma', ...TOOLS.map((_, i) => `tool${i}`), ...Object.keys(WEAPONS), ...Object.keys(BUILDS).flatMap(b => (isShell(b) ? [0, 1, 2, 3].map(t => b + t) : [b]))];
const made = new Map(); let busy = null;
// While the picture is taken the light is that of a studio; then the world gets its own back.
const studio = (eye, f) => { const V = { uEye: [eye.x, eye.y, eye.z], uSunD: [0.42, 0.7, 0.58], uSunC: [2.2, 2.05, 1.85], uTop: [0.56, 0.58, 0.62], uLow: [0.5, 0.48, 0.46], uGlow: [1, 0.9, 0.8], uGnd: [0.24, 0.23, 0.21], uFog: [0, 0.02, 0, 0], uWet: [0, 0, 0, 0] }, was = {}; for (const k in V) { was[k] = GU[k].value.toArray(); GU[k].value.fromArray(V[k]); } const c = GU.uCasT.value.w, n = GU.uPN.value, d = GU.uSha.value; GU.uCasT.value.w = 0; GU.uPN.value = 0; GU.uSha.value = null; try { f(); } finally { for (const k in was) GU[k].value.fromArray(was[k]); GU.uCasT.value.w = c; GU.uPN.value = n; GU.uSha.value = d; } };
// Relics and builds may share a name (bandera): build pictures of those go with a dash.
export const pic = (id, b) => made.get(b && ITEM[id] ? `-${id}` : GIFT[id] && !made.has(id) ? GIFT[id] : id) || '';
export const giftPic = id => made.get(GIFT[id]) || '';
export function shoot(tick, size = 88) {
  if (busy) return busy; return (busy = (async () => {
    const c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(size, size, false); ready(); const s = new THREE.Scene(), mat = kitMat({}, { photo: true }), cam = new THREE.PerspectiveCamera(22, 1, 0.01, 400), v = new THREE.Vector3();
    const ids = [...IDS(), ...Object.keys(BUILDS).filter(t => ITEM[t]).map(t => `-${t}`)]; let i = 0, t = performance.now(); for (const id of ids) { i++; if (made.has(id)) continue; const q = id[0] === '-' ? [piece(id.slice(1)), 2] : geo(id); if (!q) continue; const [g, how] = q, m = solo(g, mat); g.computeBoundingBox(); const X = g.boundingBox; X.getCenter(v); m.castShadow = m.receiveShadow = false; const h = new THREE.Group(); h.add(m); m.position.copy(v).negate(); if (how === 1) { const long = X.max.y - X.min.y > X.max.z - X.min.z; h.rotation.set(0, long ? 0.5 : -1.35, long ? -0.75 : 0.42); if (!long) h.rotation.order = 'ZYX'; } else h.rotation.set(0.42, -0.62, 0, 'XYZ'); s.add(h); h.updateMatrixWorld(true); let R = 0; const p = g.attributes.position; for (let j = 0; j < p.count; j += 2) { v.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld); R = Math.max(R, Math.abs(v.x), Math.abs(v.y)); } cam.position.set(0, 0, R * 1.12 / Math.tan(11 * Math.PI / 180) + R * 0.5); cam.lookAt(0, 0, 0); studio(cam.position, () => r.render(s, cam)); made.set(id, c.toDataURL('image/webp', 0.86)); s.remove(h); m.geometry.dispose(); g.dispose(); if (performance.now() - t > 12) { tick?.(i / ids.length); await new Promise(f => setTimeout(f)); t = performance.now(); } }
    mat.dispose(); r.dispose(); r.forceContextLoss(); return made;
  })());
}
