// DERIVA · El Pasillo: what you see of the corridor (map of levels, the fight in 3D and its buttons). The rules are in
// ../deriva-pasillo.js and do not know this file exists: every step leaves a list of events and here they become light and sound.
// It borrows the renderer, the models and the sound of the main game, and has a scene of its own.
import * as THREE from '../vendor/three.module.min.js';
import * as P from '../deriva-pasillo.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import { Bars, Batcher } from './batch.js';
import { icon } from './icons.js';
import { th } from './thumbs.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MID = (P.LANES - 1) / 2, CORE_X = -2.3, TAU = Math.PI * 2;
const num = n => Math.floor(n).toLocaleString('es-ES');
const MODEL_LEVEL = [0, 1, 10, 25, 50]; // the armour the models put on in the main game, by level of here
const COLOR = { pulse: 0x55f0ff, soldier: 0xfff2b0, flame: 0xff8a2a, arc: 0xb7a6ff, mortar: 0xffc060, laser: 0xff6a9a, rail: 0x8fdfff, rocket: 0xff7a5a, sniper: 0xbfefff, bastion: 0xff9a3c, titan: 0xff9a3c, mechanic: 0x6dff9c, beacon: 0xf2c14e, extractor: 0xf2c14e, wall: 0x9aa6b4 };
const FOE_SCALE = { swarmer: 1.05, moth: 0.95, brute: 0.85, carapace: 0.72, jammer: 0.62, juggernaut: 0.78, ram: 0.66, necro: 0.95, glutton: 0.85, warden: 0.9, pirate: 1.1, raider: 1.15, goldling: 0.6, hydrahead: 0.9, drill: 0.8 };
const thumbOf = id => (P.PIECES[id].kind === 'robot' ? `robot:${id}` : id === 'extractor' ? 'machine:refineria' : `turret:${id}`);
const foePic = (t, cls = '') => th(`enemy:${P.FOES[t].model || t}`, cls);
const SHORT = { pulse: 'Pulso', wall: 'Barrera', flame: 'Llamas', arc: 'Arco', rail: 'Raíl', rocket: 'Cohetes', mechanic: 'Mecán.', extractor: 'Extract.' };
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', "'", '¡', 'r', 't', 'y'], POWER_KEYS = { orbital: 'q', frost: 'w', repair: 'e' }, POWER_ICON = { orbital: ['orbital', '#ff6a6a'], frost: ['snow', '#9fe8ff'], repair: ['wrench', '#6dff9c'] };
const stars = (n, of = 3) => `<span class="dl-stars">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;

// Seen from this far the robots were dark on dark: the same models with lighter paint.
const paints = new Map();
function lighter(g, k = 1.75) { g.traverse(o => { const m = o.material; if (!o.isMesh || !m?.color || m.transparent || m.emissive?.getHex()) return; let t = paints.get(m); if (!t) { t = m.clone(); t.color.multiplyScalar(k); t.userData.shared = m.userData.shared; paints.set(m, t); } o.material = t; }); return g; }

export class LineMode {
  constructor(game) {
    this.g = game; this.run = null; this.level = null; this.speed = 1; this.paused = false; this.tool = null; this.sel = null; this.hover = null; this.acc = 0; this.t = 0; this.pieces = new Map(); this.foes = new Map(); this.dying = []; this.bolts = []; this.shells = []; this.rings = []; this.shake = 0;
    this.buildScene(); this.buildDom();
  }
  get prog() { return (this.g.save.pasillo ||= P.newLine()); }
  get best() { return this.g.save.best || 0; }
  open() { this.g.line = this; this.g.stage.classList.add('is-line'); this.root.hidden = false; this.g.resize(); this.g.overlay(''); this.g.sound.start(); this.menu(); this.loadRanking(); this.g.stage.focus({ preventScroll: true }); }
  close() { this.endRun(); this.root.hidden = true; this.g.line = null; this.g.resize(); this.g.stage.classList.remove('is-line'); this.g.sound.setTension(0); this.g.sound.setBoss(false); this.g.toTitle(); }

  // ---------------- The scene ----------------
  buildScene() {
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x03040c); this.cam = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 200); this.basis = { u: new THREE.Vector3(), v: new THREE.Vector3() };
    this.hemi = new THREE.HemisphereLight(0xb4c6ff, 0x2a1a38, 1.7); s.add(this.hemi); const sun = this.sun = new THREE.DirectionalLight(0xffe8d0, 2.1); sun.position.set(4, 16, 9); sun.target.position.set(8, 0, MID); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -0.002; s.add(sun, sun.target);
    this.coreLight = new THREE.PointLight(0x3ff0d0, 40, 11, 1.5); this.coreLight.position.set(CORE_X, 2.4, MID); s.add(this.coreLight); this.gateLight = new THREE.PointLight(0xff3a6a, 40, 11, 1.5); this.gateLight.position.set(P.LENGTH + 1, 2, MID); s.add(this.gateLight); this.flashLight = new THREE.PointLight(0xffffff, 0, 9, 1.4); s.add(this.flashLight);
    const st = new Float32Array(900); for (let i = 0; i < 300; i++) { st[i * 3] = -30 + Math.random() * 80; st[i * 3 + 1] = -14 - Math.random() * 6; st[i * 3 + 2] = -35 + Math.random() * 80; } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(st, 3)); const sky = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbfd0ff, size: 2, sizeAttenuation: false })); sky.userData.plain = true; s.add(sky);
    this.batcher = new Batcher(this.cam); this.bars = new Bars(s, 260);
    // Sparks, shells and rays: one draw each.
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.userData.plain = true; m.count = 0; m.setColorAt(0, new THREE.Color()); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.add(m); return m; };
    this.sparkMesh = inst(V.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }), 900); this.boltMesh = inst(V.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }), 260); this.sparks = []; this.dummy = new THREE.Object3D(); this.col = new THREE.Color();
    this.ringPool = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(V.geom('RingGeometry', 0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData.plain = true; s.add(m); return m; });
    this.ballPool = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(V.geom('IcosahedronGeometry', 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.visible = false; m.userData.plain = true; s.add(m); return m; });
    this.core = V.reactor(); this.core.scale.setScalar(1.25); this.core.position.set(CORE_X, 0, MID); s.add(this.core);
    const flat = (g, c, o) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.userData.plain = true; m.visible = false; s.add(m); return m; };
    this.cursor = flat(new THREE.PlaneGeometry(0.94, 0.94), 0x55f0ff, 0.45); this.cursor.position.y = 0.05; this.range = flat(new THREE.CircleGeometry(1, 48), 0x55f0ff, 0.1); this.range.position.y = 0.04; this.edge = flat(new THREE.RingGeometry(0.975, 1, 72), 0x55f0ff, 0.8); this.edge.position.y = 0.045; this.mark = flat(new THREE.RingGeometry(0.52, 0.6, 4), 0xf2c14e, 0.95); this.mark.position.y = 0.05; this.mark.rotation.z = Math.PI / 4;
    this.floor = null; this.camPos = new THREE.Vector3();
  }
  // The corridor of a level: floor with its holes and good tiles, hull, side doors and the gate they come through.
  buildHall(level) {
    if (this.floor) this.scene.remove(this.floor); const g = this.floor = new THREE.Group(), voids = new Set(level.void.map(String)), pads = new Set(level.pad.map(String)), tint = [0x27324a, 0x2c2a48, 0x3a2638][Math.max(0, Math.min(2, (level.sector || 1) - 1))] || 0x27324a, doors = level.doors;
    const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex(), E = P.LENGTH + 1;
    for (let x = -4; x <= E; x++) for (let z = 0; z < P.LANES; z++) {
      const k = `${x},${z}`, build = x >= 0 && x < P.BUILD_COLS;
      if (voids.has(k)) { V.box(g, 0.98, 0.04, 0.98, x, -0.5, z, 0x05060c); for (const [dx, dz, w, d] of [[0, -0.47, 1, 0.05], [0, 0.47, 1, 0.05], [-0.47, 0, 0.05, 1], [0.47, 0, 0.05, 1]]) V.box(g, w, 0.07, d, x + dx, -0.01, z + dz, 0xff5a3a, 0x8a2010); for (let i = -1; i <= 1; i++) V.box(g, 0.98, 0.03, 0.05, x, -0.06, z + i * 0.28, 0x3a4250); continue; }
      V.box(g, 0.97, 0.2, 0.97, x, -0.1, z, shade(tint, build ? ((x + z) % 2 ? 1 : 0.86) : 0.55)); if (build) V.box(g, 0.62, 0.02, 0.62, x, 0.005, z, shade(tint, (x + z) % 2 ? 1.16 : 1.02));
      if (pads.has(k)) { V.box(g, 0.84, 0.03, 0.84, x, 0.015, z, 0x1a4a3a); for (const [dx, dz, w, d] of [[0, -0.42, 0.9, 0.06], [0, 0.42, 0.9, 0.06], [-0.42, 0, 0.06, 0.9], [0.42, 0, 0.06, 0.9]]) V.box(g, w, 0.05, d, x + dx, 0.03, z + dz, 0x6dff9c, 0x30c060); V.box(g, 0.34, 0.04, 0.08, x, 0.04, z, 0x6dff9c, 0x30c060); V.box(g, 0.08, 0.04, 0.34, x, 0.04, z, 0x6dff9c, 0x30c060); }
    }
    for (let x = -4; x <= E; x++) for (const side of [0, 1]) {
      if (doors.some(d => d[1] === side && Math.abs(d[0] - x) < 1)) continue; const z = side ? P.LANES - 0.1 : -0.9, h = side ? 0.5 : 1.7; // the near wall is low, so it hides nothing
      V.box(g, 0.98, h, 0.5, x, h / 2 - 0.1, z + (side ? 0.1 : -0.1), shade(tint, 1.1)); V.box(g, 0.98, 0.1, 0.56, x, h - 0.06, z + (side ? 0.1 : -0.1), shade(tint, 1.7)); if (x % 3 === 0) { V.box(g, 0.18, h + 0.2, 0.62, x, h / 2, z + (side ? 0.1 : -0.1), shade(tint, 0.8)); V.box(g, 0.5, 0.07, 0.06, x + 1, side ? 0.28 : 1.1, z + (side ? -0.18 : 0.18), x < 3 ? 0x3ff0d0 : x > 12 ? 0xff5a7a : 0x7aa6ff, x < 3 ? 0x1fb09a : x > 12 ? 0xb01030 : 0x3050b0); }
    }
    for (const [x, side] of doors) { const z = side ? P.LANES + 0.1 : -1.1; V.box(g, 1.9, 0.12, 1.7, x, -0.1, z + (side ? 0.5 : -0.5), 0x2a1420); for (const sx of [-1, 1]) { V.box(g, 0.26, side ? 0.9 : 2, 0.6, x + sx * 0.95, side ? 0.35 : 0.9, z, 0x5a3040); V.box(g, 0.08, side ? 0.6 : 1.6, 0.08, x + sx * 0.8, side ? 0.35 : 0.9, z + (side ? -0.3 : 0.3), 0xff4a6a, 0xc01030); } if (!side) V.box(g, 2.2, 0.3, 0.6, x, 2, z, 0x5a3040); for (let i = 0; i < 3; i++) V.box(g, 0.5 - i * 0.14, 0.02, 0.1, x, 0.02, side ? P.LANES - 1.2 - i * 0.22 : 0.2 + i * 0.22, 0xff4a6a, 0xa01030); }
    // The line of no return: whoever crosses it takes a life.
    V.box(g, 0.08, 0.04, P.LANES, -0.55, 0.02, MID, 0x3ff0d0, 0x1fb09a); for (let z = 0; z < P.LANES; z++) V.box(g, 0.02, 0.02, 0.5, P.BUILD_COLS - 0.5, 0.02, z, 0xff6a8a, 0x802040);
    // The far gate, split open and full of crystal.
    const r = P.rng(level.id.length * 31 + level.b0); for (let i = 0; i < 26; i++) { const c = V.shape(g, V.geom('OctahedronGeometry', 1, 0), [0.12 + r() * 0.2, 0.3 + r() * 0.9, 0.12 + r() * 0.2], E + 0.6 + r() * 0.9, 0.2 + r() * 0.4, -0.6 + r() * (P.LANES + 0.2), [0xff5a9a, 0x9a5aff, 0xff3a5a][i % 3], [0x901040, 0x4020a0, 0xa01020][i % 3]); c.rotation.set(r() - 0.5, r() * 3, r() - 0.5); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.matrixAutoUpdate = true; } }); V.bake(g); this.scene.add(g);
    const dark = Boolean(level.dark); this.hemi.intensity = dark ? 0.75 : 1.7; this.sun.intensity = dark ? 0.9 : 2.1; this.view = null;
  }
  // The camera fits the whole corridor in whatever the buttons leave free; on a phone held upright they come from the top.
  frameView() {
    const w = this.g.viewW || 1, h = this.g.viewH || 1, tall = h > w * 1.05, low = this.lowH = tall ? Math.max(this.tall ? this.lowH || 0 : 0, this.bottomH || 150) : (this.el.tools.offsetHeight || 90) + 18, key = `${w}x${h}${tall}${low}`; if (key === this.view) return; this.view = key; this.tall = tall; this.root.classList.toggle('tall', tall);
    const c = this.cam, at = new THREE.Vector3(8, 0, MID), off = tall ? new THREE.Vector3(-12, 17, 0) : new THREE.Vector3(0, 14, 14); c.position.copy(at).add(off); c.up.set(0, 1, 0); if (tall) c.up.set(1, 0, 0); c.lookAt(at); c.updateMatrixWorld(); this.home = c.position.clone();
    const u = this.basis.u.setFromMatrixColumn(c.matrixWorld, 0), v = this.basis.v.setFromMatrixColumn(c.matrixWorld, 1), box = { u0: 1e9, u1: -1e9, v0: 1e9, v1: -1e9 };
    for (const x of [-4.1, P.LENGTH + 0.9]) for (const z of [-0.9, P.LANES - 0.1]) for (const y of [0, 1.5]) { const p = new THREE.Vector3(x, y, z).sub(c.position), a = p.dot(u), b = p.dot(v); box.u0 = Math.min(box.u0, a); box.u1 = Math.max(box.u1, a); box.v0 = Math.min(box.v0, b); box.v1 = Math.max(box.v1, b); }
    const top = tall ? 58 : 52, bottom = low + 4, side = 8, k = Math.max((box.u1 - box.u0) / Math.max(80, w - side * 2), (box.v1 - box.v0) / Math.max(80, h - top - bottom)); this.unit = k;
    const cu = (box.u0 + box.u1) / 2, cv = (box.v0 + box.v1) / 2 - (bottom - top) / 2 * k; c.left = cu - w / 2 * k; c.right = cu + w / 2 * k; c.top = cv + h / 2 * k; c.bottom = cv - h / 2 * k; c.updateProjectionMatrix();
  }
  project(x, y, z) { const v = (this._v ||= new THREE.Vector3()).set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.g.viewW, (1 - v.y) / 2 * this.g.viewH]; }
  tileAt(e) {
    const r = this.g.canvas.getBoundingClientRect(), n = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), ray = (this._ray ||= new THREE.Raycaster()); ray.setFromCamera(n, this.cam);
    const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null; return { x: Math.round(p.x), z: Math.round(p.z), fx: p.x, fz: p.z };
  }

  // ---------------- The page ----------------
  buildDom() {
    const r = this.root = document.createElement('div'); r.className = 'dl'; r.hidden = true;
    r.innerHTML = `<div class="dl-field" data-field></div><div class="dl-floats" data-floats></div>
      <div class="dl-top"><span class="dl-stat life" title="Vidas del núcleo">${icon('heart', '#ff5a7a')}<b data-lives>20</b></span><span class="dl-stat cash" title="Chatarra">${icon('scrap', '#f2c14e')}<b data-cash>0</b></span><span class="dl-stat" title="Oleada">${icon('flag', '#9fb4ff')}<b data-wave>0/0</b></span><span class="dl-gap"></span>
        <button type="button" data-dl="speed" title="Velocidad (X)">x1</button><button type="button" data-dl="full" title="Pantalla completa (F)">${icon('expand')}</button><button type="button" data-dl="pause" title="Pausa (Esc)">${icon('pause')}</button></div>
      <div class="dl-boss" data-boss hidden><label></label><div><i></i></div></div><div class="dl-banner" data-banner></div><div class="dl-hint" data-hint hidden></div>
      <div class="dl-sel" data-sel hidden></div>
      <div class="dl-bottom" data-bottom><div class="dl-next" data-next></div><div class="dl-powers" data-powers></div><div class="dl-tools" data-tools></div></div>
      <div data-pre hidden></div><div class="dl-overlay" data-over></div>`;
    this.g.stage.append(r); const q = s => r.querySelector(s); this.el = { field: q('[data-field]'), floats: q('[data-floats]'), lives: q('[data-lives]'), cash: q('[data-cash]'), wave: q('[data-wave]'), speed: q('[data-dl=speed]'), boss: q('[data-boss]'), banner: q('[data-banner]'), hint: q('[data-hint]'), sel: q('[data-sel]'), next: q('[data-next]'), powers: q('[data-powers]'), tools: q('[data-tools]'), over: q('[data-over]'), pre: q('[data-pre]'), bottom: q('[data-bottom]'), top: q('.dl-top') };
    r.addEventListener('click', e => { const b = e.target.closest('[data-dl]'); e.stopPropagation(); if (!b || b.disabled) return; this.g.sound.ui(); this.act(b.dataset.dl, b.dataset.arg, b); });
    const f = this.el.field; f.addEventListener('pointermove', e => { this.hover = this.tileAt(e); }); f.addEventListener('pointerleave', () => { this.hover = null; });
    f.addEventListener('pointerdown', e => { e.preventDefault(); this.g.stage.focus({ preventScroll: true }); if (e.button === 2) { this.drop(); return; } const t = this.tileAt(e); this.hover = t; if (t) this.tap(t); }); f.addEventListener('contextmenu', e => e.preventDefault());
    new ResizeObserver(() => { this.bottomH = this.el.bottom.offsetHeight; r.style.setProperty('--dlb', `${this.bottomH}px`); }).observe(this.el.bottom);
  }
  overlay(html, cls = '') { this.el.over.innerHTML = html || ''; this.el.over.hidden = !html; this.el.over.className = `dl-overlay ${cls}`; this.el.over.scrollTop = 0; }
  act(a, arg, b) {
    const c = this.run, D = {
      exit: () => this.close(), menu: () => { this.endRun(); this.menu(); }, level: () => this.levelCard(arg), play: () => this.start(P.levelById(arg), b.dataset.hard === '1'), tree: () => this.treeCard(), buy: () => { if (P.buyTree(this.prog, arg, this.best)) { this.g.sound.build(); this.keep(); } this.treeCard(); }, reset: () => { this.prog.tree = {}; this.keep(); this.treeCard(); },
      speed: () => this.setSpeed(), pause: () => this.pause(!this.paused), resume: () => this.pause(false), again: () => this.start(this.level, this.hard), full: () => this.g.toggleFullscreen(), song: () => { b.textContent = `♪ ${this.g.sound.skipSong()}`; },
      tool: () => this.pick(arg), power: () => this.pickPower(arg), call: () => this.call(), boon: () => { if (c?.takeBoon(arg)) { this.overlay(''); this.g.sound.stinger('era'); this.renderTools(); this.renderNext(); } },
      up: () => { if (c && this.sel && c.upgrade(this.sel, arg || null)) { this.g.sound.build(); this.renderSel(); this.renderTools(); } else this.no('No te llega la chatarra.'); }, sell: () => { if (c && this.sel) { c.sell(this.sel); this.select(null); this.renderTools(); } }, aim: () => { const k = Object.keys(P.AIMS); this.sel.aim = k[(k.indexOf(this.sel.aim) + 1) % k.length]; this.renderSel(); }, unsel: () => this.select(null),
    }; D[a]?.();
  }
  key(k) {
    const c = this.run; if (!c) { if (k === 'escape') { if (this.el.over.querySelector('[data-dl=menu]')) this.menu(); else this.close(); } return; }
    if (k === 'escape') { if (this.tool || this.sel) { this.drop(); return; } if (!this.ended) this.pause(!this.paused); return; } if (this.paused || this.ended || c.offer) return;
    const i = KEYS.indexOf(k); if (i >= 0 && this.shown?.[i]) { this.pick(this.shown[i]); return; } for (const [id, q] of Object.entries(POWER_KEYS)) if (q === k) { this.pickPower(id); return; }
    if (k === 'enter' || k === ' ') this.call(); else if (k === 'x') this.setSpeed(); else if (k === 'f') this.g.toggleFullscreen(); else if (k === 'u' && this.sel && this.sel.lvl < 3) this.act('up', ''); else if (k === 's' && this.sel) this.act('sell');
  }
  keep() { const g = this.g; g.persist(true); }
  no(text) { this.hintText(text, 1800); this.g.sound.blip(160, 0.12, 0.05, 'square', 0.7); }
  hintText(text, ms = 2600) { const h = this.el.hint; h.textContent = text; h.hidden = !text; clearTimeout(this.hintT); this.hintHold = performance.now() + ms; if (text) this.hintT = setTimeout(() => { h.hidden = true; this.hintHold = 0; }, ms); }

  // ---------------- Map of levels ----------------
  menu() {
    const p = this.prog, best = this.best, sector = ['El muelle', 'Las tripas', 'El corazón'], free = P.starsFree(p, best), done = P.beaten(p), next = P.LEVELS.find(l => !p.stars[l.id] && P.levelOpen(l, p, best)), endless = P.levelOpen(P.ENDLESS, p, best);
    this.g.sound.setWave(3); this.g.sound.setTension(0); this.run = null;
    const node = l => { const open = P.levelOpen(l, p, best), st = p.stars[l.id] || 0, i = P.LEVELS.indexOf(l); return `<button type="button" class="dl-node ${open ? '' : 'locked'} ${l === next ? 'next' : ''} ${l.boss ? 'boss' : ''} ${st === 3 ? 'full' : ''}" data-dl="level" data-arg="${l.id}" ${open ? '' : 'disabled'}>${l.boss && (open || !l.need) ? foePic(l.boss, 'pic') : `<em>${open ? (i >= 0 ? i + 1 : '◆') : icon('lock', '#5a6a8a')}</em>`}<b>${esc(l.name)}</b>${open ? `${stars(st)}${p.hard[l.id] ? `<u title="Superado en pesadilla">${icon('skull', '#ff5a5a')}</u>` : ''}` : `<small>${l.need ? `Oleada ${l.need} del infinito` : `Supera el ${i}`}</small>`}</button>`; };
    this.overlay(`<div class="dl-menu"><header><button type="button" class="dv-btn small" data-dl="exit">← DERIVA</button><div><h1>EL PASILLO</h1><p>Vienen en línea recta. Tú solo colocas.</p></div><button type="button" class="dv-btn ${free ? 'primary' : ''}" data-dl="tree">★ ${free ? `${free} por gastar` : 'Mejoras'}</button></header>
      ${next ? `<button type="button" class="dl-go" data-dl="level" data-arg="${next.id}"><span>${done ? 'SIGUIENTE' : 'EMPIEZA AQUÍ'}</span><b>${P.LEVELS.indexOf(next) + 1}. ${esc(next.name)}</b><i>▶</i></button>` : ''}
      ${[1, 2, 3].map(s => `<section class="s${s}"><h2>${s}. ${sector[s - 1]}</h2><div class="dl-nodes">${P.LEVELS.filter(l => l.sector === s).map(node).join('')}</div></section>`).join('')}
      <section class="endless"><h2>Sin fin</h2><div class="dl-endless"><button type="button" class="dl-node wide ${endless ? '' : 'locked'}" data-dl="level" data-arg="sinfin" ${endless ? '' : 'disabled'}><em>${endless ? '∞' : icon('lock', '#5a6a8a')}</em><b>${endless ? `Récord: ${p.endless} oleadas` : 'Cerrado'}</b><small>${endless ? 'Cada cinco oleadas eliges una mejora.' : `Supera ${P.ENDLESS_FROM} niveles (llevas ${done}) o llega a la oleada 50 del modo infinito`}</small></button><div class="dl-rank" data-rank>${this.rankHtml()}</div></div></section>
      <section class="echo"><h2>Ecos de la Lázaro</h2><p>Se abren llegando lejos en el modo infinito. Tu récord allí: oleada ${best}. Cada 50 oleadas suman además una estrella (llevas ${P.starsFromWaves(best)}).</p><div class="dl-nodes">${P.ECHOES.map(node).join('')}</div></section></div>`, 'is-menu');
  }
  rankHtml() { const l = (this.rank || []).filter(x => x.line && (x.line.stars || x.line.endless)).sort((a, b) => b.line.endless - a.line.endless || b.line.stars - a.line.stars).slice(0, 6); return l.length ? l.map((x, i) => `<div class="${x.you ? 'you' : ''}"><span>${i + 1}</span><b>${esc(x.name)}</b><em>${x.line.endless ? `${x.line.endless} oleadas` : '—'}</em><u>★ ${x.line.stars}</u></div>`).join('') : '<p>Todavía nadie ha jugado aquí. El primer puesto está libre.</p>'; }
  async loadRanking() { try { this.rank = (await this.g.api.ranking())?.players || []; const el = this.el.over.querySelector('[data-rank]'); if (el) el.innerHTML = this.rankHtml(); } catch { /* without a ranking the map works the same */ } }
  levelCard(id) {
    const l = P.levelById(id), p = this.prog; if (!l || !P.levelOpen(l, p, this.best)) return; const st = p.stars[id] || 0, kinds = [...new Set([...l.roster.map(x => x[0])])], i = P.LEVELS.indexOf(l);
    const gift = i >= 0 && !st ? Object.entries({ ...P.PIECES, ...P.POWERS }).filter(([k, d]) => d.lvl === i + 1 && !P.pieceOpen(k, p, this.best)).map(([, d]) => d.name) : [];
    this.overlay(`<div class="dv-card dl-card"><small>${i >= 0 ? `NIVEL ${i + 1}` : l.endless ? 'SIN FIN' : `ECO · OLEADA ${l.need}`}</small><h2>${esc(l.name)}</h2>${l.boss ? `<div class="dl-bossbox">${foePic(l.boss, 'huge')}<div><b>${esc(P.FOES[l.boss].name)}</b><span>${esc(P.FOES[l.boss].text)}</span></div></div>` : ''}<p>${esc(l.text)}</p>
      ${l.endless ? `<p class="dv-ok">Tu récord: ${p.endless} oleadas</p>` : `<div class="dl-line">${stars(st)}<span>${l.waves} oleadas · ${P.LIVES} vidas</span></div>`}
      <div class="dl-foes">${kinds.slice(0, 12).map(t => `<span title="${esc(P.FOES[t].text)}">${foePic(t)}<small>${esc(P.FOES[t].name)}</small></span>`).join('')}</div>
      ${gift.length ? `<p class="dl-gift">Si lo superas, se abre: <b>${gift.map(esc).join(', ')}</b></p>` : ''}
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-dl="play" data-arg="${id}">Jugar ▶</button>${st === 3 ? `<button type="button" class="dv-btn danger" data-dl="play" data-arg="${id}" data-hard="1" title="Vítreos un 20 % más duros y 10 vidas">${icon('skull', '#ff5a5a')} Pesadilla${p.hard[id] ? ' ✓' : ' · 2 ★'}</button>` : ''}<button type="button" class="dv-btn" data-dl="menu">Volver</button></div>
      ${l.endless ? '' : `<p class="dv-meta">3 estrellas: perder 2 vidas como mucho. 2 estrellas: conservar la mitad.${st === 3 ? ' Pesadilla: Vítreos un 20 % más duros y 10 vidas.' : ''}</p>`}</div>`);
  }
  treeCard() {
    const p = this.prog, free = P.starsFree(p, this.best);
    this.overlay(`<div class="dv-card dl-card dl-treecard"><small>MEJORAS PARA SIEMPRE</small><h2>★ ${free} por gastar</h2><p>Ganadas: ${P.starsEarned(p, this.best)}. Puedes deshacerlo todo cuando quieras, gratis.</p><div class="dl-tree">${Object.entries(P.TREE).map(([id, d]) => { const l = p.tree[id] || 0, full = l >= d.max, c = P.treeCost(l); return `<button type="button" data-dl="buy" data-arg="${id}" class="${l ? 'has' : ''} ${full ? 'full' : ''}" ${full || free < c ? 'disabled' : ''}>${icon(d.icon, l ? '#f2c14e' : '#7a8ab0')}<div><b>${esc(d.name)}</b><span>${esc(d.text(Math.max(1, l)))}${l && !full ? ` → ${esc(d.text(l + 1).match(/[+−]?\d+( %)?/)?.[0] || '')}` : ''}</span></div><em>${full ? 'Al máximo' : `★ ${c}`}</em><u>${Array.from({ length: d.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</u></button>`; }).join('')}</div><div class="dv-actions"><button type="button" class="dv-btn primary" data-dl="menu">Listo</button>${P.starsSpent(p) ? '<button type="button" class="dv-btn" data-dl="reset">Devolver todas</button>' : ''}</div></div>`);
  }

  // ---------------- A game ----------------
  start(level, hard = false) {
    this.endRun(); const p = this.prog, best = this.best; this.level = level; this.hard = hard; this.buildHall(level);
    const open = l => Object.keys(l).filter(id => P.pieceOpen(id, p, best)); this.shown = open(P.PIECES);
    this.run = new P.Corridor(level, { pieces: this.shown, powers: open(P.POWERS), tree: p.tree, hard, seed: Math.floor(Math.random() * 1e9) }); this.paused = false; this.ended = false; this.acc = 0; this.met = new Set(); this.overlay(''); this.tool = null; this.sel = null; this.root.classList.add('playing');
    this.renderTools(); this.renderPowers(); this.renderNext(); this.hud(true); this.bottomH = this.el.bottom.offsetHeight; this.view = null; const s = this.g.sound; s.setWave(level.endless ? 12 : level.need || (P.LEVELS.indexOf(level) + 1) * 12); s.setTension(0); s.setBoss(false);
    this.banner(level.name.toUpperCase(), hard ? 'Pesadilla: más duros y solo 10 vidas' : level.text, 3400); this.warmUp(level); this.lesson = level.id === 'p1' && !p.stars.p1; this.el.hint.hidden = true;
  }
  // Everything that would make the first seconds of a fight stutter is done now: the little pictures of who is coming and one of each kind
  // of thing drawn under the floor for a moment, so the graphics card has its programs ready.
  warmUp(level) {
    const kinds = [...new Set([...level.roster.map(x => x[0]), ...(level.boss ? [level.boss] : []), 'goldling'])]; this.el.pre.innerHTML = kinds.map(t => foePic(t)).join(''); this.cool();
    const g = this.warm = new THREE.Group(), add = m => { m.traverse(o => { o.frustumCulled = false; }); g.add(m); return m; }; add(V.bake(V.enemy('roller'))); V.flash(add(V.bake(V.enemy('drill'))), true); V.flash(add(V.structure('arc', 50)), true); add(V.structure('laser', 25)); for (const t of kinds) if (P.FOES[t].boss || t === 'shade') add(V.enemy(t)); V.bossCrown(g, 0xff4a8a, 1.6); V.eliteAura(g, 1, 0xffffff); g.position.y = -60; this.scene.add(g); this.warmN = 4;
    for (const l of [this.ringPool, this.ballPool]) { l[0].visible = true; l[0].position.y = -60; l[0].frustumCulled = false; } this.spark(0, -60, 0, 0, 0, 0, 0xffffff, 0.01, 0.5, 0); this.bolt(0, -60, 0, 1, -60, 0, 0xffffff, 0.01, 0.2); this.bars.force = true;
  }
  cool() { if (!this.warm) return; this.scene.remove(this.warm); this.warm = null; for (const l of [this.ringPool, this.ballPool]) if (!this.rings.some(r => r.m === l[0])) l[0].visible = false; this.bars.force = false; }
  endRun() { for (const o of this.pieces.values()) this.scene.remove(o.mesh); for (const o of this.foes.values()) this.scene.remove(o.mesh); for (const o of this.dying) this.scene.remove(o.mesh); this.pieces.clear(); this.foes.clear(); this.dying = []; this.bolts = []; this.shells = []; this.sparks = []; this.el.floats.innerHTML = ''; this.run = null; this.sel = null; this.tool = null; this.root.classList.remove('playing'); this.el.sel.hidden = true; this.el.boss.hidden = true; this.el.hint.hidden = true; for (const m of [...this.ringPool, ...this.ballPool]) m.visible = false; this.rings = []; }
  pause(on) { if (!this.run || this.ended) return; this.paused = on; this.g.sound.setTension(on ? 0 : 0.5); if (!on) { if (this.run.offer) this.boonCard(); else this.overlay(''); return; }
    const l = this.level; this.overlay(`<div class="dv-card dl-card"><small>EN PAUSA</small><h2>${esc(l.name)}</h2><p>${l.endless ? `Oleada ${this.run.wave}. Si sales, se apunta hasta aquí.` : `Oleada ${this.run.wave} de ${l.waves}. Si sales, este intento se pierde.`}</p><div class="dv-actions"><button type="button" class="dv-btn primary" data-dl="resume">Seguir</button>${l.endless ? '' : '<button type="button" class="dv-btn" data-dl="again">Empezar de nuevo</button>'}<button type="button" class="dv-btn" data-dl="${l.endless ? 'quit' : 'menu'}">Salir al mapa</button><button type="button" class="dv-btn small" data-dl="song">♪ ${esc(this.g.sound.songName())}</button></div>
      <div class="dv-settings"><label>Música<input type="range" min="0" max="100" value="${Math.round(this.g.sound.music * 100)}" data-vol="music"></label><label>Efectos<input type="range" min="0" max="100" value="${Math.round(this.g.sound.sfx * 100)}" data-vol="sfx"></label></div></div>`);
    const q = this.el.over.querySelector('[data-dl=quit]'); if (q) q.onclick = e => { e.stopPropagation(); this.paused = false; this.finish(); };
    for (const i of this.el.over.querySelectorAll('[data-vol]')) i.addEventListener('input', e => { e.stopPropagation(); const v = k => Number(this.el.over.querySelector(`[data-vol=${k}]`).value) / 100; this.g.sound.setVolumes(v('music'), v('sfx')); });
  }
  away() { if (this.run && !this.ended && !this.paused && this.run.state === 'play') this.pause(true); } // the window lost the focus
  setSpeed() { this.speed = this.speed >= 3 ? 1 : this.speed + 1; this.el.speed.textContent = `x${this.speed}`; this.el.speed.classList.toggle('on', this.speed > 1); }
  call() { const c = this.run; if (!c || c.offer || this.ended) return; if (!c.canCall) return; if (c.call()) { this.lessonDone = true; this.renderNext(); } }
  pick(id) { const c = this.run; if (!c || !this.shown.includes(id)) return; if (c.money < c.cost(id) && this.tool?.id !== id) this.no('No te llega la chatarra.'); this.select(null); this.tool = this.tool?.id === id ? null : { id }; this.renderTools(); this.renderPowers(); if (this.tool) this.hintText(P.PIECES[id].text, 4200); }
  pickPower(id) { const c = this.run; if (!c || !c.powers.includes(id)) return; if (c.state !== 'play') { this.no('Los poderes se usan con la oleada en marcha.'); return; } if (c.cool[id] > 0) { this.no('Aún se está recargando.'); return; } if (!P.POWERS[id].aim) { c.power(id); this.renderPowers(); return; } this.select(null); this.tool = this.tool?.power === id ? null : { power: id }; this.renderTools(); this.renderPowers(); if (this.tool) this.hintText(P.POWERS[id].text); }
  drop() { this.tool = null; this.select(null); this.renderTools(); this.renderPowers(); }
  tap(t) {
    const c = this.run; if (!c || this.paused || this.ended || c.offer) return; if (this.tool?.power) { if (c.power(this.tool.power, t.fx, t.fz)) { this.tool = null; this.renderPowers(); } return; }
    const here = c.grid.get(`${t.x},${t.z}`); if (here) { this.tool = null; this.renderTools(); this.select(here === this.sel ? null : here); return; }
    if (!this.tool) { this.select(null); return; } const why = c.canPlace(this.tool.id, t.x, t.z);
    if (why) { this.no({ fuera: 'Ahí no se puede construir.', agujero: 'Ahí no hay suelo.', dinero: 'No te llega la chatarra.', tope: `Como mucho ${P.PIECES[this.tool.id].max}.`, encima: 'Hay un Vítreo encima.' }[why] || 'Ahí no.'); return; }
    c.place(this.tool.id, t.x, t.z); this.g.sound.build(); if (c.money < c.cost(this.tool.id)) this.tool = null; this.renderTools();
  }
  select(p) { this.sel = p; this.renderSel(); }
  // ---- buttons ----
  renderTools() {
    const c = this.run; if (!c) return; this.el.tools.innerHTML = this.shown.map((id, i) => { const d = P.PIECES[id], n = d.max ? c.list.filter(p => p.type === id).length : 0, cost = c.cost(id); return `<button type="button" class="dl-tool ${this.tool?.id === id ? 'on' : ''}" data-dl="tool" data-arg="${id}" data-cost="${cost}" ${d.max && n >= d.max ? 'disabled' : ''} title="${esc(d.name)}: ${esc(d.text)}">${this.g.touch || !KEYS[i] ? '' : `<kbd>${KEYS[i].toUpperCase()}</kbd>`}${th(thumbOf(id))}<span>${SHORT[id] || esc(d.name)}</span><b>${num(cost)}</b>${d.max ? `<i>${n}/${d.max}</i>` : ''}</button>`; }).join(''); this.afford(true);
  }
  afford(force = false) { const c = this.run, m = Math.floor(c.money); if (!force && m === this.lastMoney) return; this.lastMoney = m; for (const b of this.el.tools.children) b.classList.toggle('poor', m < Number(b.dataset.cost)); for (const b of this.el.sel.querySelectorAll('[data-price]')) b.classList.toggle('poor', m < Number(b.dataset.price)); }
  renderPowers() { const c = this.run; if (!c) return; this.el.powers.innerHTML = c.powers.map(id => `<button type="button" class="dl-power ${this.tool?.power === id ? 'on' : ''}" data-dl="power" data-arg="${id}" title="${esc(P.POWERS[id].name)}: ${esc(P.POWERS[id].text)}">${icon(...POWER_ICON[id])}${this.g.touch ? '' : `<kbd>${POWER_KEYS[id].toUpperCase()}</kbd>`}<i data-cool="${id}"></i></button>`).join(''); }
  renderNext() {
    const c = this.run, w = c.wave + 1; if (w > c.last) { this.el.next.innerHTML = '<div class="dl-last">ÚLTIMA OLEADA</div>'; return; }
    const groups = P.waveGroups(this.level, w), by = {}; for (const g of groups) by[g.type] = (by[g.type] || 0) + g.n; const fresh = Object.keys(by).filter(t => !this.met.has(t)), side = groups.some(g => g.side !== null), ready = c.state === 'ready';
    this.el.next.innerHTML = `<div class="dl-come">${Object.entries(by).map(([t, n]) => `<span class="${P.FOES[t].boss ? 'boss' : fresh.includes(t) ? 'new' : ''}" title="${esc(P.FOES[t].name)}: ${esc(P.FOES[t].text)}">${foePic(t)}<b>${P.FOES[t].boss ? esc(P.FOES[t].name) : n}</b></span>`).join('')}${side ? '<em>también por los lados</em>' : ''}</div>${fresh.length && (ready || w > 1) ? `<p>${fresh.slice(0, 2).map(t => `<b>${esc(P.FOES[t].name)}</b> ${esc(P.FOES[t].text)}`).join('<br>')}</p>` : ''}<button type="button" class="dl-call ${ready ? 'first' : ''}" data-dl="call"><b data-calltext>${ready ? 'Empezar ▶' : `Oleada ${w}`}</b><i data-callbar></i></button>`; this.callText = null;
  }
  renderSel() {
    const p = this.sel, el = this.el.sel, c = this.run; if (!p || p.dead || !c) { el.hidden = true; return; } el.hidden = false; const d = p.d, s = p.s, up = c.upCost(p), next = p.lvl < 3 ? P.pieceStats(p.type, p.lvl + 1, null, c.tree, c.mods) : null, shots = s.missiles || 1, dps = x => x.dmg * x.rate * (x.missiles || 1), row = [];
    if (s.rate) row.push(['Daño/s', num(dps(s)), next && num(dps(next) * (p.pad ? 1.3 : 1))]); if (s.heal) row.push(['Repara/s', num(s.heal), next && num(next.heal)]); if (s.income) row.push(['Por oleada', num(s.income), next && num(next.income)]); if (s.range) row.push(['Alcance', s.range.toFixed(1).replace('.', ','), next && next.range.toFixed(1).replace('.', ',')]); row.push(['Vida', `${num(Math.max(0, p.hp))}/${num(s.hp)}`, next && num(next.hp)]);
    const spec = p.spec ? d.spec[p.spec] : null;
    el.innerHTML = `<header>${th(thumbOf(p.type))}<div><b>${esc(spec ? `${d.name} · ${spec.name}` : d.name)}</b><small>${'●'.repeat(p.lvl)}${'○'.repeat(4 - p.lvl)} ${p.pad ? '· casilla buena +30 %' : ''}${p.haste ? ` · +${Math.round(p.haste * 100)} % cadencia` : ''}</small></div><button type="button" class="dv-x" data-dl="unsel">✕</button></header>
      <dl>${row.map(([k, v, n]) => `<dt>${k}</dt><dd>${v}${n ? ` <i>→ ${n}</i>` : ''}</dd>`).join('')}</dl>
      ${p.lvl < 3 ? `<button type="button" class="dv-btn primary" data-dl="up" data-price="${up}">Mejorar · ${num(up)}</button>` : p.lvl === 3 ? `<div class="dl-spec">${Object.entries(d.spec).map(([k, x]) => `<button type="button" data-dl="up" data-arg="${k}" data-price="${up}"><b>${esc(x.name)}</b><span>${esc(x.text)}</span><em>${num(up)}</em></button>`).join('')}</div>` : `<p>${esc(spec.text)}</p>`}
      <footer>${s.rate && !d.melee ? `<button type="button" class="dv-btn small" data-dl="aim" title="A quién dispara">${icon('target')} ${P.AIMS[p.aim]}</button>` : ''}<button type="button" class="dv-btn small" data-dl="sell">Vender · ${num(c.sellValue(p))}</button></footer>`; this.afford(true); this.selHp = Math.round(p.hp); const [x, y] = this.project(p.x, 0, p.z); el.classList.toggle('right', !this.tall && x < 330); el.classList.toggle('up', Boolean(this.tall) && y > this.g.viewH * 0.42);
  }
  hud(force = false) {
    const c = this.run, e = this.el, set = (el, v) => { if (el.textContent !== v) el.textContent = v; }; set(e.lives, String(c.lives)); set(e.cash, num(c.money)); set(e.wave, c.last === Infinity ? String(c.wave) : `${c.wave}/${c.last}`); this.afford(force);
    for (const i of e.powers.querySelectorAll('[data-cool]')) { const id = i.dataset.cool, k = clamp(c.cool[id] / (P.POWERS[id].cool * c.mods.cool), 0, 1); i.style.height = `${k * 100}%`; i.parentNode.classList.toggle('ready', k <= 0 && c.state === 'play'); }
    const t = e.next.querySelector('[data-calltext]'); if (t && c.state === 'play') { const can = c.canCall, txt = can ? `Llamar ya · +${c.callBonus}` : c.queue.length ? 'Están entrando…' : 'Espera…'; if (txt !== this.callText) { this.callText = txt; t.textContent = txt; t.parentNode.disabled = !can; } e.next.querySelector('[data-callbar]').style.width = `${can ? clamp(c.next / 18, 0, 1) * 100 : 0}%`; }
    const b = c.foes.find(x => x.d.boss); if (e.boss.hidden === Boolean(b)) e.boss.hidden = !b; if (b) { set(e.boss.querySelector('label'), b.d.name.toUpperCase() + (b.under > 0 ? ' · BAJO EL SUELO' : '')); e.boss.querySelector('i').style.width = `${clamp(b.hp / b.maxHp, 0, 1) * 100}%`; }
    if (this.sel && !e.sel.hidden && Math.abs(Math.round(this.sel.hp) - this.selHp) > 1 && (this.selWait = (this.selWait || 0) - 1) <= 0) { this.selWait = 20; const dd = [...e.sel.querySelectorAll('dt')].find(x => x.textContent === 'Vida')?.nextElementSibling; if (dd) dd.firstChild.textContent = `${num(Math.max(0, this.sel.hp))}/${num(this.sel.s.hp)}`; this.selHp = Math.round(this.sel.hp); }
    if (this.lesson && performance.now() > (this.hintHold || 0)) { const guns = c.list.filter(p => p.s.rate).length, front = c.list.some(p => ['wall', 'soldier'].includes(p.type)), txt = c.wave ? (c.wave === 1 && c.list.length && c.list.every(p => p.lvl === 1) ? 'Toca una pieza para mejorarla. Con cada baja ganas chatarra.' : '') : !guns ? 'Elige la Torreta de pulso abajo y toca una casilla del centro.' : !front ? 'Ahora pon un Soldado o una Barricada por delante para frenarlos.' : 'Pulsa Empezar cuando quieras. Luego puedes seguir construyendo.'; if (e.hint.textContent !== txt || e.hint.hidden !== !txt) { e.hint.textContent = txt; e.hint.hidden = !txt; } if (c.wave > 1) this.lesson = false; }
  }
  banner(title, sub = '', ms = 2200, kind = '') { const b = this.el.banner; b.className = `dl-banner ${kind}`; b.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; void b.offsetWidth; b.classList.add('on'); clearTimeout(this.banT); this.banT = setTimeout(() => b.classList.remove('on'), ms); }
  float(text, x, y, z, cls = '') { if (this.el.floats.childElementCount > 26) return; const [a, b] = this.project(x, y, z), s = document.createElement('span'); s.className = cls; s.textContent = text; s.style.left = `${a}px`; s.style.top = `${b}px`; this.el.floats.append(s); setTimeout(() => s.remove(), 950); }
  boonCard() { const c = this.run; this.overlay(`<div class="dv-card dl-card"><small>OLEADA ${c.wave} SUPERADA</small><h2>Elige una mejora</h2><div class="dl-boons">${c.offer.map(id => { const b = P.BOONS[id], n = c.boons.filter(x => x === id).length; return `<button type="button" data-dl="boon" data-arg="${id}">${icon(b.icon, '#f2c14e')}<b>${esc(b.name)}${n ? ` ×${n + 1}` : ''}</b><span>${esc(b.text)}</span></button>`; }).join('')}</div></div>`); }
  finish() {
    const c = this.run, l = this.level; if (!c || this.ended) return; this.ended = true; const r = c.result(), before = new Set([...Object.keys(P.PIECES), ...Object.keys(P.POWERS)].filter(id => P.pieceOpen(id, this.prog, this.best))), had = P.levelOpen(P.ENDLESS, this.prog, this.best), news = P.recordResult(this.prog, l, r, this.hard); this.keep();
    const gifts = [...Object.entries(P.PIECES), ...Object.entries(P.POWERS)].filter(([id]) => !before.has(id) && P.pieceOpen(id, this.prog, this.best)), top = [...c.list].sort((a, b) => b.dmg - a.dmg)[0], next = P.LEVELS[P.LEVELS.indexOf(l) + 1], s = this.g.sound; s.setBoss(false); s.setTension(0); if (r.won || news.record) s.stinger('victory'); else s.boom();
    const title = l.endless ? `${Math.max(0, r.wave - 1)} oleadas` : r.won ? (this.hard ? 'Pesadilla superada' : 'Nivel superado') : 'El núcleo ha caído';
    this.overlay(`<div class="dv-card dl-card dl-end ${r.won || news.record ? 'won' : 'lost'}"><small>${esc(l.name.toUpperCase())}</small><h2>${title}</h2>${l.endless ? `<p class="${news.record ? 'dv-ok' : ''}">${news.record ? '¡Récord nuevo!' : `Tu récord sigue en ${this.prog.endless}.`}</p>` : r.won ? `<div class="dl-bigstars">${[0, 1, 2].map(i => `<i class="${i < r.stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.28}s">★</i>`).join('')}</div><p>${r.lives} de ${c.maxLives} vidas${news.hard ? ' · +2 ★ por la pesadilla' : news.stars ? ` · +${news.stars} ★` : ''}</p>` : `<p>Llegaste a la oleada ${r.wave} de ${l.waves}. ${esc(this.advice(c))}</p>`}
      ${gifts.length ? `<div class="dl-gifts">${gifts.map(([id, d]) => `<div>${P.PIECES[id] ? th(thumbOf(id), 'big') : icon(...POWER_ICON[id])}<span><small>NUEVO</small><b>${esc(d.name)}</b>${esc(d.text)}</span></div>`).join('')}</div>` : ''}${!had && P.levelOpen(P.ENDLESS, this.prog, this.best) ? '<p class="dv-ok">Se ha abierto el modo Sin fin.</p>' : ''}
      ${top?.dmg > 0 ? `<p class="dv-meta">${num(r.kills)} Vítreos · la mejor pieza: ${esc(top.d.name)} (${num(top.kills)} bajas)</p>` : ''}
      <div class="dv-actions">${r.won && next && !this.hard ? `<button type="button" class="dv-btn primary" data-dl="level" data-arg="${next.id}">Siguiente nivel ▶</button>` : ''}<button type="button" class="dv-btn ${r.won && next && !this.hard ? '' : 'primary'}" data-dl="again">${r.won ? 'Repetir' : 'Otra vez'}</button>${P.starsFree(this.prog, this.best) ? `<button type="button" class="dv-btn" data-dl="tree">★ Gastar ${P.starsFree(this.prog, this.best)}</button>` : ''}<button type="button" class="dv-btn" data-dl="menu">Mapa</button></div></div>`);
  }
  // One thing to try, from what got through.
  advice(c) {
    const t = Object.entries(this.through || {}).sort((a, b) => b[1] - a[1])[0]?.[0], d = P.FOES[t], has = id => this.shown.includes(id); if (!d) return 'Mejorar pocas piezas suele rendir más que poner muchas.';
    const tip = d.boss ? 'Guarda el rayo orbital para él y mejora a nivel 4 lo que más daño le haga.' : d.hp < 30 ? `Pon daño en área${has('arc') ? ': la Bobina de arco' : has('flame') ? ': el Lanzallamas' : ''}.` : d.air ? 'Los que vuelan pasan por encima de todo: necesitas más torretas detrás.' : (d.armor || 0) >= 5 ? `Tiene coraza: busca golpes fuertes${has('sniper') ? ', como el Tirador' : has('mortar') ? ', como el Mortero' : ''}.` : d.stealth ? 'Es invisible: pon piezas repartidas por el camino o una Baliza.' : 'Frénalo con barricadas o soldados delante de las torretas.'; return `Lo que más se coló: ${d.name}. ${tip}`;
  }

  // ---------------- Every frame ----------------
  get fighting() { return Boolean(this.run && this.run.state === 'play' && !this.paused && !this.ended); }
  frame(real) {
    const g = this.g, c = this.run; this.t += real; this.sun.castShadow = g.sun.castShadow;
    if (c && !this.paused && !this.ended && !c.offer) {
      this.acc += real * this.speed; let n = 0; while (this.acc >= P.STEP && n++ < 12) { this.acc -= P.STEP; c.step(); if (c.over || c.offer) break; } if (n >= 12) this.acc = 0;
    }
    if (c) { this.frameView(); this.events(); const dt = this.paused ? 0 : real * this.speed; this.drawPieces(dt); this.drawFoes(dt, clamp(this.acc / P.STEP, 0, 1)); this.drawFx(dt); this.drawCursor(); this.hud(); V.animateReactor(this.core, this.t, c.lives / c.maxLives);
      this.coreLight.intensity = 34 + Math.sin(this.t * 3) * 8; this.gateLight.intensity = c.queue.length ? 60 + Math.sin(this.t * 14) * 25 : 26; this.flashLight.intensity = Math.max(0, this.flashLight.intensity - real * 260);
      this.shake = Math.max(0, this.shake - real * 2.2); this.cam.position.copy(this.home); if (this.shake) { const k = this.shake * this.shake * 0.5; this.cam.position.addScaledVector(this.basis.u, (Math.random() - 0.5) * k).addScaledVector(this.basis.v, (Math.random() - 0.5) * k); }
      if (g.sun.castShadow) g.renderer.shadowMap.needsUpdate = true; this.batcher.render(g.renderer, this.scene); if (this.warm && --this.warmN <= 0) this.cool(); }
    if (!this.fighting || c.t < 1) g.thumbs.tick(this.root, 4); else if (this.el.next.querySelector('span[data-th]')) g.thumbs.tick(this.el.next, 1);
  }
  events() {
    const c = this.run, s = this.g.sound; for (const e of c.drain()) switch (e.type) {
      case 'place': this.addPiece(e.p); this.burst(e.p.x, 0.2, e.p.z, 0x9fd8ff, 10, 2.2); this.ring(e.p.x, e.p.z, 0x55f0ff, 0.9, 0.35); break;
      case 'upgrade': this.addPiece(e.p); this.ring(e.p.x, e.p.z, 0xf2c14e, 1.3, 0.5); this.burst(e.p.x, 0.8, e.p.z, 0xf2c14e, 18, 3); break;
      case 'sell': this.dropPiece(e.p); this.burst(e.p.x, 0.4, e.p.z, 0xf2c14e, 12, 2.5); break;
      case 'broken': this.dropPiece(e.p); this.burst(e.p.x, 0.5, e.p.z, 0xff8a4a, 22, 3.5); this.ball(e.p.x, 0.4, e.p.z, 0xff8a4a, 0.7); s.boom(); if (this.sel === e.p) this.select(null); this.renderTools(); break;
      case 'spawn': this.addFoe(e.e); if (e.door) this.burst(e.e.x, 0.5, e.e.z, 0xff4a6a, 4, 2); if (e.e.d.boss) this.bossIn(e.e); break;
      case 'kill': this.foeDown(e.e, e.pay); break;
      case 'leak': this.through = { ...(this.through || {}), [e.e.type]: ((this.through || {})[e.e.type] || 0) + e.n }; this.dropFoe(e.e); this.shake = Math.min(1, this.shake + 0.35); this.ball(CORE_X + 0.8, 1, e.e.z, 0xff3a4a, 0.9); this.float(`−${e.n} ♥`, 0, 0.8, e.e.z, 'bad'); this.el.top.querySelector('.life').classList.remove('hit'); void this.el.top.offsetWidth; this.el.top.querySelector('.life').classList.add('hit'); s.hurt(); break;
      case 'escape': this.dropFoe(e.e); this.float('Se escapó', 0, 0.8, e.e.z, 'gold'); break;
      case 'wave': { this.through = {}; for (const g of P.waveGroups(this.level, e.n)) this.met.add(g.type); if (e.bonus) this.float(`+${e.bonus}`, 3, 1.5, MID, 'gold'); this.banner(e.n === c.last ? 'ÚLTIMA OLEADA' : `OLEADA ${e.n}`, e.n % 5 === 0 && !e.boss ? 'Viene fuerte' : ''); s.setTension(0.45 + Math.min(0.5, e.n * 0.03)); s.alarm(); this.renderNext(); break; }
      case 'income': this.float(`+${e.n}`, e.p.x, 1.3, e.p.z, 'gold'); this.burst(e.p.x, 1, e.p.z, 0xf2c14e, 5, 1.5); break;
      case 'clear': this.float(`Oleada limpia +${e.pay}`, 5, 1, MID, 'gold big'); s.bell(880, 0.04); if (this.sel) this.renderSel(); break;
      case 'offer': this.drop(); this.boonCard(); s.stinger('era'); break;
      case 'shot': { const o = this.pieces.get(e.p.id), col = COLOR[e.p.type], y = e.e.d.air ? 0.95 : 0.45; this.bolt(e.p.x, 0.72, e.p.z, e.x, y, e.z, col, e.p.type === 'sniper' ? 0.07 : 0.045, e.p.type === 'sniper' ? 0.16 : 0.07); if (o) o.muzzle = 0.06; if (e.p.s.splash) this.ball(e.x, y, e.z, 0xffb060, e.p.s.splash * 0.5); else if (Math.random() < 0.5) this.burst(e.x, y, e.z, col, 2, 1.6); if (e.p.type === 'sniper') s.hit(); else s.shot(); break; }
      case 'flame': for (let i = 0; i < 3; i++) { const a = e.p.yaw + (Math.random() - 0.5) * 0.8, v = 4.5 + Math.random() * 2; this.spark(e.p.x + Math.sin(a) * 0.4, 0.55, e.p.z + Math.cos(a) * 0.4, Math.sin(a) * v, 0.5 + Math.random() * 0.6, Math.cos(a) * v, [0xff8a2a, 0xffd060, 0xff4a1a][i], 0.13 + Math.random() * 0.1, e.p.s.range / v, 0); } break;
      case 'arc': { let [x, z] = [e.p.x, e.p.z], y = 1; for (const q of e.pts) { const yy = q[2] ? 0.95 : 0.5, mx = (x + q[0]) / 2 + (Math.random() - 0.5) * 0.4, mz = (z + q[1]) / 2 + (Math.random() - 0.5) * 0.4; this.bolt(x, y, z, mx, (y + yy) / 2 + 0.2, mz, 0xd8ccff, 0.05, 0.14); this.bolt(mx, (y + yy) / 2 + 0.2, mz, q[0], yy, q[1], 0xb7a6ff, 0.05, 0.14); [x, z] = q; y = yy; } s.hit(); break; }
      case 'rail': { const q = Math.min(e.dx > 0.01 ? (P.LENGTH + 0.8 - e.p.x) / e.dx : 18, e.dz > 0.01 ? (P.LANES - 0.5 - e.p.z) / e.dz : e.dz < -0.01 ? (-0.5 - e.p.z) / e.dz : 18), x = e.p.x + e.dx * q, z = e.p.z + e.dz * q; this.bolt(e.p.x, 0.7, e.p.z, x, 0.6, z, 0x8fdfff, 0.13, 0.22); this.bolt(e.p.x, 0.7, e.p.z, x, 0.6, z, 0xffffff, 0.05, 0.28); this.burst(x, 0.6, z, 0x8fdfff, 5, 2); s.blip(1400, 0.16, 0.05, 'sawtooth', 0.2); break; }
      case 'mortar': this.shells.push({ x0: e.p.x, z0: e.p.z, x: e.x, z: e.z, t: 0, d: 0.8, h: 3.4, col: 0xffd080, s: 0.2 }); s.blip(140, 0.14, 0.06, 'square', 0.5); break;
      case 'rocket': e.to.forEach((q, i) => this.shells.push({ x0: e.p.x + (i % 2 - 0.5) * 0.4, z0: e.p.z, e: q, x: q.x, z: q.z, t: -i * 0.05, d: 0.55, h: 1.6 + (i % 3) * 0.5, col: 0xff8a6a, s: 0.14, trail: true })); s.noise(0.2, 0.05, 900); break;
      case 'impact': this.ball(e.x, 0.3, e.z, e.kind === 'mortar' ? 0xffb050 : 0xff7a4a, e.r * 0.75); this.ring(e.x, e.z, 0xffc070, e.r, 0.3); this.burst(e.x, 0.3, e.z, 0xffa050, 6, 3); if (e.r > 1.6) { this.shake = Math.min(1, this.shake + 0.2); s.boom(); } else s.kill(); break;
      case 'punch': { const o = this.pieces.get(e.p.id); if (o) o.punch = 0.25; this.ring(e.p.x, e.p.z, 0xff9a3c, e.p.s.range, 0.22); s.hit(); break; }
      case 'bite': this.burst(e.p.x + 0.4, 0.45, e.p.z, 0xffd0a0, 3, 2); break;
      case 'spit': this.bolt(e.e.x, e.e.d.air ? 1.2 : 0.6, e.e.z, e.p.x, 0.5, e.p.z, e.big ? 0xff4a4a : 0xff80c0, e.big ? 0.1 : 0.05, 0.15); this.burst(e.p.x, 0.5, e.p.z, 0xff80c0, 3, 2); break;
      case 'boom': this.ball(e.x, 0.4, e.z, 0xc0ff5a, e.r * 0.9); this.ring(e.x, e.z, 0xd7ff5a, e.r, 0.35); this.burst(e.x, 0.4, e.z, 0xb0ff40, 14, 4); s.boom(); break;
      case 'ram': this.ball(e.p.x, 0.5, e.p.z, 0xffffff, 0.9); this.shake = Math.min(1, this.shake + 0.35); s.boom(); break;
      case 'heal': this.ring(e.e.x, e.e.z, 0x6dff9c, e.r, 0.6); break;
      case 'blink': this.burst(e.x, 1, e.e.z, 0xc98bff, 10, 2.5); this.burst(e.e.x, 1, e.e.z, 0xc98bff, 10, 2.5); break;
      case 'summon': this.ring(e.e.x, e.e.z, 0xff6fd8, 2, 0.6); break;
      case 'stomp': this.ring(e.e.x, e.e.z, 0xffb060, e.r, 0.5); this.ring(e.e.x, e.e.z, 0xffffff, e.r * 0.7, 0.35); this.burst(e.e.x, 0.1, e.e.z, 0x9a8a7a, 26, 4.5); this.shake = Math.min(1, this.shake + 0.5); s.boom(); break;
      case 'roar': this.ring(e.e.x, e.e.z, 0x9a5cff, e.r, 0.8); this.ring(e.e.x, e.e.z, 0xff4a8a, e.r * 0.8, 0.6); this.float('Torretas apagadas', e.e.x - 1.5, 2.5, e.e.z, 'bad'); this.shake = Math.min(1, this.shake + 0.3); s.boss(); break;
      case 'dive': case 'surface': this.burst(e.e.x, 0.1, e.e.z, 0x3f8aa0, 30, 5); this.ring(e.e.x, e.e.z, 0x55c8ff, 2.4, 0.6); s.boom(); break;
      case 'crit': this.burst(e.e.x, 0.9, e.e.z, 0xffe066, 5, 3); break;
      case 'power': this.powerFx(e); break;
      case 'won': this.burst(CORE_X, 2, MID, 0x3ff0d0, 70, 7); this.ring(CORE_X, MID, 0x3ff0d0, 5, 1); setTimeout(() => { if (this.run === c) this.finish(); }, 1300); break;
      case 'lost': this.ball(CORE_X, 1, MID, 0xffffff, 3.4); this.burst(CORE_X, 1.5, MID, 0x3ff0d0, 120, 9); this.shake = 1; s.boom(); setTimeout(() => { if (this.run === c) this.finish(); }, 1500); break;
    }
  }
  powerFx({ id, x, z }) {
    const s = this.g.sound; if (id === 'orbital') { const r = P.POWERS.orbital.radius; this.bolt(x, 14, z, x, 0, z, 0xffffff, 0.5, 0.35); this.bolt(x, 14, z, x, 0, z, 0xff6a5a, 1.1, 0.25); this.ball(x, 0.3, z, 0xffa070, r); this.ring(x, z, 0xff8a6a, r * 1.2, 0.5); this.burst(x, 0.3, z, 0xff8a5a, 40, 6); this.shake = Math.min(1, this.shake + 0.55); this.flashLight.position.set(x, 2.5, z); this.flashLight.intensity = 160; s.boom(); }
    else if (id === 'frost') { const r = P.POWERS.frost.radius; this.ring(x, z, 0x9fe8ff, r, 0.9); this.ring(x, z, 0xffffff, r * 0.7, 0.6); for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; this.spark(x + Math.cos(a) * d, 0.1, z + Math.sin(a) * d, 0, 1 + Math.random() * 1.5, 0, i % 2 ? 0x9fe8ff : 0xffffff, 0.12, 0.9, 1); } s.bell(1500, 0.05); }
    else { for (const p of this.run.list) { this.ring(p.x, p.z, 0x6dff9c, 0.8, 0.6); this.burst(p.x, 0.6, p.z, 0x6dff9c, 4, 1.6); } s.build(); } this.renderPowers();
  }
  bossIn(e) { this.banner(e.d.name.toUpperCase(), e.d.text, 3600, 'boss'); this.g.sound.setBoss(true, { wave: this.level.need || 50 + P.LEVELS.indexOf(this.level) * 20 }); this.g.sound.setTension(1); this.g.sound.boss(); this.shake = 0.7; this.ring(P.LENGTH, MID, 0xff3a6a, 4, 1); }
  // ---- pieces ----
  addPiece(p) {
    this.dropPiece(p); let mesh; if (p.d.kind === 'robot') { mesh = lighter(V.robot(p.type)); V.robotLook(mesh, p.type, [0, 1, 3, 6, 10][p.lvl], p.type === 'titan' ? { a: 'coloso', b: 'tormenta' }[p.spec] || null : { a: 'asalto', b: 'pesado' }[p.type === 'soldier' ? p.spec : ''] || null); mesh.scale.multiplyScalar(p.type === 'titan' ? 0.72 : p.type === 'bastion' ? 1.05 : 1.4); mesh.rotation.y = Math.PI / 2; V.eliteAura(mesh, 0.46 / mesh.scale.x, COLOR[p.type]); }
    else if (p.type === 'extractor') { mesh = V.bake(V.machine('refineria')); mesh.scale.setScalar(0.42 + p.lvl * 0.02); } else { mesh = V.bake(V.structure(p.type, MODEL_LEVEL[p.lvl])); V.setLevel(mesh, MODEL_LEVEL[p.lvl]); if (p.type === 'wall') mesh.rotation.y = Math.PI / 2; }
    mesh.position.set(p.x, 0, p.z); this.scene.add(mesh); this.pieces.set(p.id, { p, mesh, aim: Math.PI / 2, seed: Math.random(), pop: 0.3, muzzle: 0, punch: 0 });
  }
  dropPiece(p) { const o = this.pieces.get(p.id); if (o) { this.scene.remove(o.mesh); this.pieces.delete(p.id); } }
  drawPieces(dt) {
    const t = this.t; for (const o of this.pieces.values()) {
      const { p, mesh } = o, parts = mesh.userData.parts || {}; if (o.pop > 0) { o.pop = Math.max(0, o.pop - dt); o.base ??= mesh.scale.x; const k = 1 - o.pop / 0.3; mesh.scale.setScalar(o.base * (0.4 + 0.6 * k + Math.sin(k * Math.PI) * 0.22)); }
      if (p.s.rate || p.type === 'mechanic') { const want = p.working ? Math.atan2(p.working.x - p.x, p.working.z - p.z) : p.yaw || Math.PI / 2, df = Math.atan2(Math.sin(want - o.aim), Math.cos(want - o.aim)); o.aim += df * Math.min(1, dt * 14); if (p.d.kind === 'robot') mesh.rotation.y = o.aim; else if (parts.head) parts.head.rotation.y = o.aim; }
      o.muzzle -= dt; o.punch -= dt; if (p.d.kind === 'robot') { V.animateRobot(mesh, p.type, t, { moving: false, seed: o.seed, working: Boolean(p.working), cool: p.cool, fired: p.fired, mode: 'guard', lvl: p.lvl }); if (parts.muzzle) parts.muzzle.visible = o.muzzle > 0; if (parts.arm && p.d.melee) parts.arm.position.z = (o.armZ ??= parts.arm.position.z) + Math.max(0, o.punch) * 2.4; }
      else if (p.type === 'extractor') V.animateMachine(mesh, 'refineria', t, false); else V.animateStructure(mesh, p.type, t, p);
      if (p.working && Math.random() < dt * 14) { const q = p.working; this.bolt(p.x, 0.6, p.z, q.x, 0.4, q.z, 0x6dff9c, 0.03, 0.08); this.spark(q.x, 0.5, q.z, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0x6dff9c, 0.06, 0.3, 4); }
      if (p.beams && p.beam && !(p.jam > 0)) for (const q of p.beams) if (!q.gone) this.bolt(p.x, 0.85, p.z, q.x, q.d.air ? 0.95 : 0.5, q.z, p.heat > 0.7 ? 0xffd0e0 : 0xff6a9a, 0.04 + 0.08 * (p.heat || 0), 0.03);
      if (p.jam > 0 && Math.random() < dt * 8) this.spark(p.x + (Math.random() - 0.5) * 0.6, 0.7, p.z + (Math.random() - 0.5) * 0.6, 0, 0.8, 0, 0x9a5cff, 0.07, 0.5, 0);
      const hurt = p.hurtT > 0; if (hurt !== Boolean(o.lit)) { o.lit = hurt; V.flash(mesh, hurt); }
    }
  }
  // ---- creatures ----
  addFoe(e) {
    const type = e.d.model || e.type; let tpl = (this.templates ||= new Map()).get(type), mesh; if (['nightmaw', 'blacksun', 'worldeater', 'leviathan', 'shade'].includes(type)) mesh = V.enemy(type); else { if (!tpl) this.templates.set(type, tpl = V.bake(V.enemy(type))); mesh = V.cloneModel(tpl); }
    const k = e.d.scale || FOE_SCALE[e.type] || 1; mesh.scale.setScalar(k); if (e.d.boss) V.bossCrown(mesh, 0xff4a8a, 1.6); this.scene.add(mesh);
    const v = { mesh, e, k, yaw: -Math.PI / 2, lit: false, v: { type, def: M.ENEMIES[type] || {}, seed: e.seed, vis: 1, unfold: 0, roll: 0, pos: mesh.position, dir: new THREE.Vector3(-1, 0, 0), hp: 1, maxHp: 1, attacking: false, speedNow: 1, moving: true, state: 'inside', evo: 0, flashT: 0, scale: 1, castT: 0, intro: 0, inv: 0 } }; this.foes.set(e.id, v); this.placeFoe(v, 0, 1); return v;
  }
  dropFoe(e) { const o = this.foes.get(e.id); if (o) { this.scene.remove(o.mesh); this.foes.delete(e.id); } }
  foeDown(e, pay) {
    const o = this.foes.get(e.id), c = e.d.boss ? 0xff6fd8 : e.d.gold ? 0xffd84a : 0x9ff6ff, s = this.g.sound; if (o) { if (o.lit) V.flash(o.mesh, false); this.foes.delete(e.id); this.dying.push({ mesh: o.mesh, t: 0, k: o.k, d: e.d.boss ? 1.1 : 0.28 }); } this.burst(e.x, e.d.air ? 1 : 0.5, e.z, c, e.d.boss ? 90 : Math.min(14, 5 + e.d.cost * 0.3), e.d.boss ? 8 : 3.2);
    if (e.d.boss) { this.ball(e.x, 1, e.z, 0xffffff, 3); this.ring(e.x, e.z, 0xff6fd8, 5, 0.9); this.shake = 1; s.boom(); s.setBoss(false); s.stinger('victory'); this.banner(`${e.d.name.toUpperCase()} HA CAÍDO`, '', 2600, 'good'); } else s.kill(); if (e.d.gold && pay) { this.float(`+${num(pay)}`, e.x, 1.2, e.z, 'gold big'); s.bell(1320, 0.05); } else if (pay >= 8) this.float(`+${num(pay)}`, e.x, 1.1, e.z, 'gold');
  }
  placeFoe(o, dt, a) {
    const { e, mesh, v } = o, x = e.px + (e.x - e.px) * a, z = e.pz + (e.z - e.pz) * a, hop = e.hopping > 0 ? Math.sin((1 - e.hopping / 0.8) * Math.PI) * 1.1 : 0, jit = e.d.boss ? 0 : (e.seed - 0.5) * 0.5, off = e.d.boss ? 0 : (((e.seed * 7) % 1) - 0.5) * 0.34;
    mesh.position.set(x + jit * 0.5, hop - (e.under > 0 ? 3.2 : 0), z + off); const dz = e.z - e.pz, want = Math.atan2(-1, clamp(dz * 40, -1.4, 1.4)); o.yaw += (want - o.yaw) * Math.min(1, dt * 8); mesh.rotation.y = o.yaw;
    v.hp = e.hp; v.maxHp = e.maxHp; v.attacking = Boolean(e.attacking || e.stopped && !e.stun); v.roll += dt * (e.stopped ? 0 : 7); v.unfold += ((e.stopped ? 1 : 0) - v.unfold) * Math.min(1, dt * 8); v.speedNow = e.stopped ? 0.2 : 1; v.moving = !e.stopped;
  }
  drawFoes(dt, a) {
    for (const o of this.foes.values()) {
      const { e, mesh, v } = o; this.placeFoe(o, dt, a); const seen = e.seen; if (mesh.visible !== seen) { mesh.visible = seen; if (seen) this.burst(e.x, 0.7, e.z, 0x9a5cff, 8, 2); } if (!seen) { if (Math.random() < dt * 2.5) this.spark(e.x, 0.15, e.z, 0, 0.5, 0, 0x6a4aa0, 0.08, 0.7, 0); continue; }
      if (!(e.stun > 0)) { o.clock = (o.clock ?? e.seed * 10) + dt * (e.slowT > 0 ? e.slowK : 1); try { V.animateEnemy(mesh, v.type, o.clock, v); } catch { /* a creature that cannot move its parts still walks */ } } else if (Math.random() < dt * 6) this.spark(e.x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.6, e.z + (Math.random() - 0.5) * 0.5, 0, 0.4, 0, 0xbfefff, 0.1, 0.5, 0);
      if (e.slowT > 0 && Math.random() < dt * 3) this.spark(e.x, 0.3, e.z, (Math.random() - 0.5), 0.6, (Math.random() - 0.5), 0xb7c6ff, 0.06, 0.4, 0); if (e.burnT > 0 && Math.random() < dt * 9) this.spark(e.x, 0.5, e.z, (Math.random() - 0.5), 1.4, (Math.random() - 0.5), 0xff8a2a, 0.09, 0.4, 0);
      const lit = e.hurt > 0; if (lit !== o.lit) { o.lit = lit; V.flash(mesh, lit); }
    }
    for (const d of this.dying) { d.t += dt; const q = Math.min(1, d.t / d.d); d.mesh.scale.setScalar(Math.max(0.01, d.k * (1 + q * 0.25) * (1 - q * q))); d.mesh.rotation.z = q * 0.7; if (q >= 1) this.scene.remove(d.mesh); } this.dying = this.dying.filter(d => d.t < d.d);
  }
  // ---- light ----
  spark(x, y, z, vx, vy, vz, color, s, life, g = 7) { if (this.sparks.length >= 900) this.sparks.shift(); this.sparks.push({ x, y, z, vx, vy, vz, c: color, s, l: life, m: life, g }); }
  burst(x, y, z, color, n, v) { n = Math.ceil(n * (this.g.fxK ?? 1)); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (0.4 + Math.random() * 0.6); this.spark(x, y, z, Math.cos(a) * q, 1 + Math.random() * v * 0.7, Math.sin(a) * q, color, 0.06 + Math.random() * 0.09, 0.3 + Math.random() * 0.4); } }
  bolt(x0, y0, z0, x1, y1, z1, color, w, life) { if (this.bolts.length < 260) this.bolts.push({ x0, y0, z0, x1, y1, z1, c: color, w, l: life, m: life }); }
  ring(x, z, color, r, secs) { const m = this.ringPool.find(q => !q.visible); if (!m) return; m.visible = true; m.position.set(x, 0.07, z); m.material.color.set(color); this.rings.push({ m, r, t: 0, d: secs }); }
  ball(x, y, z, color, r) { const m = this.ballPool.find(q => !q.visible); if (!m) return; m.visible = true; m.position.set(x, y, z); m.material.color.set(color); this.rings.push({ m, r, t: 0, d: 0.26, ball: true }); }
  drawFx(dt) {
    const D = this.dummy, up = (m, n) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }; let n = 0;
    for (const s of this.sparks) { s.l -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y = Math.max(0.03, s.y + s.vy * dt); s.z += s.vz * dt; if (s.l <= 0) continue; D.position.set(s.x, s.y, s.z); D.rotation.set(s.x * 3, s.z * 3, 0); D.scale.setScalar(s.s * Math.min(1, s.l / s.m * 1.6)); D.updateMatrix(); this.sparkMesh.setMatrixAt(n, D.matrix); this.sparkMesh.setColorAt(n++, this.col.set(s.c)); }
    for (const s of this.shells) { s.t += dt; const q = clamp(s.t / s.d, 0, 1); if (s.t < 0 || n >= 895) continue; if (s.e && !s.e.gone) { s.x = s.e.x; s.z = s.e.z; } const x = s.x0 + (s.x - s.x0) * q, z = s.z0 + (s.z - s.z0) * q, y = 0.7 + Math.sin(q * Math.PI) * s.h - q * 0.4; D.position.set(x, y, z); D.rotation.set(q * 6, q * 4, 0); D.scale.setScalar(s.s); D.updateMatrix(); this.sparkMesh.setMatrixAt(n, D.matrix); this.sparkMesh.setColorAt(n++, this.col.set(s.col)); if (s.trail && dt) this.spark(x, y, z, 0, 0, 0, 0xffc0a0, 0.08, 0.22, 0); }
    up(this.sparkMesh, n); this.sparks = this.sparks.filter(s => s.l > 0); this.shells = this.shells.filter(s => s.t < s.d); n = 0;
    for (const b of this.bolts) { if (b.l <= 0) continue; const dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01, w = b.w * (0.35 + 0.65 * b.l / b.m); D.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); D.lookAt(b.x1, b.y1, b.z1); D.scale.set(w, w, len); D.updateMatrix(); this.boltMesh.setMatrixAt(n, D.matrix); this.boltMesh.setColorAt(n++, this.col.set(b.c)); b.l -= Math.max(dt, 0.001); } up(this.boltMesh, n); this.bolts = this.bolts.filter(b => b.l > 0);
    for (const r of this.rings) { r.t += dt; const q = Math.min(1, r.t / r.d), k = 1 - (1 - q) * (1 - q); r.m.scale.setScalar(Math.max(0.01, r.r * (r.ball ? 0.3 + 0.7 * k : k))); r.m.material.opacity = (r.ball ? 0.75 : 0.85) * (1 - q); if (q >= 1) r.m.visible = false; } this.rings = this.rings.filter(r => r.t < r.d);
    const c = this.run, B = this.bars; B.begin(this.cam, this.unit || 0.03); if (B.force) B.add(0, -60, 0, 0.5, 'foe'); for (const p of c.list) if (p.hp < p.s.hp * 0.995) B.add(p.x, p.type === 'titan' ? 1.8 : 1.25, p.z, p.hp / p.s.hp, p.jam > 0 ? 'off' : 'own'); for (const e of c.foes) if (e.seen && !(e.under > 0) && (e.hp < e.maxHp * 0.995 || e.d.boss)) B.add(e.x, e.d.boss ? 2.6 : e.d.air ? 1.5 : 1.15, e.z, e.hp / e.maxHp, e.d.boss || e.d.cost >= 30 ? 'foe elite' : 'foe'); B.end();
  }
  drawCursor() {
    const c = this.run, h = this.hover, tool = this.tool; let r = 0, x = 0, z = 0, color = 0x55f0ff; this.cursor.visible = false;
    if (tool?.power && h) { r = P.POWERS[tool.power].radius; x = h.fx; z = h.fz; color = tool.power === 'frost' ? 0x9fe8ff : 0xff6a5a; } else if (tool && h) { const why = c.canPlace(tool.id, h.x, h.z), ok = !why; if (why !== 'fuera') { this.cursor.visible = true; this.cursor.position.x = h.x; this.cursor.position.z = h.z; this.cursor.material.color.set(ok ? COLOR[tool.id] : 0xff3a3a); r = P.PIECES[tool.id].range ? P.pieceStats(tool.id, 1, null, c.tree, c.mods).range : 0; x = h.x; z = h.z; color = ok ? COLOR[tool.id] : 0xff3a3a; } }
    else if (this.sel) { r = this.sel.s.range; x = this.sel.x; z = this.sel.z; color = COLOR[this.sel.type]; } for (const m of [this.range, this.edge]) { m.visible = r > 0; m.position.x = x; m.position.z = z; m.scale.setScalar(Math.max(0.01, r)); m.material.color.set(color); } this.mark.visible = Boolean(this.sel); if (this.sel) { this.mark.position.x = this.sel.x; this.mark.position.z = this.sel.z; this.mark.scale.setScalar(1.05 + Math.sin(this.t * 5) * 0.05); }
  }
}
