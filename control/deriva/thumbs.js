// DERIVA: small pictures of the real 3D models (turrets, robots, creatures, machines) to use as icons: what you see in the bar is what
// you get on the floor. Each one is drawn once, on a canvas of its own, and kept as an image. th('turret:pulse') gives the HTML at once
// (an empty box if it is not drawn yet); tick() draws two or three per frame and fills the boxes on screen.
import * as THREE from '../vendor/three.module.min.js';
import * as V from './models.js';
import { hero, poseHero } from './mercs.js';
import { animateTrader, trader } from './mercader.js';

const SIZE = 104, cache = new Map(), bad = new Set();
export function th(id, cls = '') { const src = cache.get(id); return src ? `<img class="dv-th ${cls}" src="${src}" alt="" draggable="false">` : `<span class="dv-th ${cls}" data-th="${id}"></span>`; }
export class Thumbs {
  constructor(g) { this.g = g; this.queue = []; }
  init() {
    this.canvas = document.createElement('canvas'); this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); this.r.setPixelRatio(1); this.r.setSize(SIZE, SIZE, false);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 400); this.scene.add(new THREE.HemisphereLight(0xd8e4ff, 0x3a2a50, 2.1)); const sun = new THREE.DirectionalLight(0xfff0dc, 2.8); sun.position.set(3, 7, 6); const rim = new THREE.DirectionalLight(0x8ab8ff, 1.6); rim.position.set(-5, 3, -4); this.scene.add(sun, rim);
  }
  build(id) {
    const [kind, type, look] = id.split(':'); let o, dir = [0.8, 0.62, 1.2], zoom = 1;
    if (kind === 'turret') { o = V.structure(type, 1); V.animateStructure(o, type, 0.6, { fired: 0, cool: 0 }); const p = o.userData.parts; if (p.dome) p.dome.visible = false; if (p.head) p.head.rotation.y = ['shield', 'medbay', 'beacon', 'arc', 'cryo', 'amplifier', 'singularity'].includes(type) ? 0.3 : 0.75; if (p.pips) p.pips.visible = false; dir = [0.35, 0.6, 1.2]; zoom = 0.93; }
    else if (kind === 'robot') { o = V.robot(type); V.animateRobot(o, type, 0.5, { seed: 0.3, cool: 0, mode: 'follow', lvl: 1 }); }
    else if (kind === 'merc') { o = hero(type); poseHero(o, 0.6, {}); dir = [0.45, 0.4, 1.3]; zoom = 0.8; }
    else if (kind === 'machine') { o = V.machine(type); V.animateMachine(o, type, 0.5, false); dir = [0.8, 0.7, 1.2]; }
    else if (kind === 'npc') { o = trader(); animateTrader(o, 0.6); dir = [0.4, 0.3, 1.3]; zoom = 0.86; }
    else { o = V.enemy(type); if (kind === 'pet') V.tamed(o, look === 'oro' ? 0xffdf70 : look === 'mix' ? 0xc8a0ff : 0x7fe8ff); try { V.animateEnemy(o, type, 0.7, { seed: 0.4, vis: 1, unfold: 1, roll: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), hp: 1, maxHp: 1, def: this.g.enemyDef(type), type }); } catch {} dir = [0.75, 0.5, 1.3]; zoom = 0.95; }
    return { o, dir, zoom };
  }
  draw(id) {
    if (!this.r) this.init(); const { o, dir, zoom } = this.build(id); this.scene.add(o); o.updateMatrixWorld(true);
    const box = new THREE.Box3(); o.traverse(m => { if (m.isMesh && m.visible && !(m.material?.transparent && m.material.opacity < 0.2)) { let n = m, vis = true; while (n) { if (!n.visible) vis = false; n = n.parent; } if (vis) box.expandByObject(m); } }); if (box.isEmpty()) box.setFromObject(o);
    const c = box.getCenter(new THREE.Vector3()), r = Math.max(0.3, box.getSize(new THREE.Vector3()).length() / 2) * zoom, d = r / Math.sin((this.cam.fov / 2) * Math.PI / 180) * 0.86; this.cam.position.copy(c).addScaledVector(new THREE.Vector3(...dir).normalize(), d); this.cam.near = d / 50; this.cam.far = d * 6; this.cam.updateProjectionMatrix(); this.cam.lookAt(c);
    this.r.render(this.scene, this.cam); cache.set(id, this.canvas.toDataURL('image/png')); this.scene.remove(o);
  }
  // Fills the empty boxes on screen, a few per frame so it never stutters.
  tick(stage, n = 2) {
    if ((this.wait = (this.wait || 0) - 1) > 0) return; const list = stage.querySelectorAll('span[data-th]'); if (!list.length) { this.wait = 12; return; } let left = n;
    for (const el of list) { const id = el.dataset.th; if (bad.has(id)) { el.removeAttribute('data-th'); continue; } if (!cache.has(id)) { if (left-- <= 0) continue; try { this.draw(id); } catch (err) { bad.add(id); continue; } } const img = document.createElement('img'); img.className = el.className; img.src = cache.get(id); img.alt = ''; img.draggable = false; el.replaceWith(img); }
  }
}
