// DERIVA — endless mode engine. Three.js rendered at low resolution (pixel art in 3D), HTML HUD on top.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import { Sound } from './audio.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const fmt = n => Math.floor(n).toLocaleString('es-ES');
const ICON = {
  scrap: '<svg class="ico" viewBox="0 0 10 10"><path d="M5 .6 9 2.9v4.2L5 9.4 1 7.1V2.9z" fill="#f2c14e"/><circle cx="5" cy="5" r="1.5" fill="#4a3300"/></svg>',
  shard: '<svg class="ico" viewBox="0 0 10 10"><path d="M5 .4 8.6 5 5 9.6 1.4 5z" fill="#ff6fd8"/><path d="M5 .4 6.4 5 5 9.6z" fill="#c03aa0"/></svg>',
  power: '<svg class="ico" viewBox="0 0 10 10"><path d="M6 .3 1.8 5.6h2.6L3.6 9.7 8.2 4.2H5.5z" fill="#55f0ff"/></svg>',
};
const cost = (scrap, shards = 0, power = 0) => [scrap ? `<span class="cost">${ICON.scrap}${fmt(scrap)}</span>` : '', shards ? `<span class="cost">${ICON.shard}${fmt(shards)}</span>` : '', power ? `<span class="cost">${ICON.power}${power}</span>` : ''].join('');
const ENEMY_COLOR = { moth: 0xb07aff, brood: 0xff7ad6, roller: 0x6ff3ff, jelly: 0x49e0d0, glutton: 0xff9a3c, weaver: 0xff4fd8, herald: 0x9ff6ff, drill: 0xffb020, stalker: 0xff3b3b };
const PLAYER = { hp: 120, speed: 4.4, dmg: 7, rate: 6, range: 7.5, dashSpeed: 13, dashTime: 0.18, dashCool: 2, respawn: 5 };
const PANEL_KEYS = { t: 'taller', l: 'lab', m: 'station', o: 'logros' };
const CONTROLS = [['WASD', 'moverte (disparas solo)'], ['Espacio', 'esquivar'], ['1-6', 'construir'], ['Clic', 'construir / seleccionar'],
  ['Clic dcho.', 'cancelar · enviar robot'], ['G · H', 'robots: seguidme · quietos'], ['T · L · M · O', 'robots, laboratorio, estación, logros'],
  ['Enter', 'siguiente oleada'], ['X', 'velocidad x2'], ['F', 'pantalla completa'], ['Rueda', 'zoom'], ['Esc', 'cerrar menús / pausa']];

export function mount(root, options) { return new Game(root, options); }

class Game {
  constructor(root, { api, user }) {
    this.root = root; this.api = api; this.user = user; this.name = user?.username || 'Marine';
    this.version = 0; this.save = M.newSave(); this.phase = 'loading'; this.paused = false; this.active = true;
    this.time = 0; this.animT = 0; this.speed = 1; this.zoom = 17; this.px = 3; this.tool = null; this.moving = null; this.selected = null; this.panel = null;
    this.keys = new Set(); this.mouse = { x: 0, y: 0, inside: false }; this.aim = new THREE.Vector3();
    this.enemies = []; this.bullets = []; this.structures = []; this.machines = []; this.robots = []; this.effects = []; this.floaters = [];
    this.hatches = new Map(); this.holes = new Map(); this.labels = []; this.shake = 0; this.saveTimer = 0; this.lastSaved = Date.now(); this.dark = 0;
    this.sound = new Sound(); this.robotPaths = new Map(); this.nextWhisper = 40; this.schedule = []; this.spawnIdx = 0;
    try { this.px = clamp(Number(localStorage.getItem('deriva:px')) || 3, 2, 4); } catch {}
    this.buildDom(); this.setupThree(); this.bindInput();
    this.last = performance.now(); this.frame = this.frame.bind(this); requestAnimationFrame(this.frame);
    this.load();
  }

  // ---------------- DOM ----------------
  buildDom() {
    this.root.innerHTML = `<div class="dv-stage" tabindex="0">
      <canvas class="dv-canvas"></canvas>
      <div class="dv-world"></div>
      <div class="dv-hud">
        <div class="dv-tl"><strong data-wave>OLEADA 0</strong><small data-best></small><span data-status></span></div>
        <div class="dv-tr"><span class="dv-res" title="Chatarra: para construir, mejorar y reparar">${ICON.scrap}<b data-scrap>0</b></span><span class="dv-res" title="Esquirlas: para investigar">${ICON.shard}<b data-shards>0</b></span>
          <span class="dv-res" title="Energía usada / disponible. Mejora el reactor para tener más.">${ICON.power}<b data-power>0/0</b></span>
          <button type="button" data-act="speed" title="Velocidad (X)">x1</button><button type="button" data-act="fullscreen" title="Pantalla completa (F)">⛶</button><button type="button" data-act="menu" title="Pausa">❚❚</button></div>
        <div class="dv-boss" data-boss hidden><label></label><div><i></i></div></div>
        <div class="dv-bars"><div class="dv-bar dv-hp"><label>${esc(this.name)}</label><div><i data-hp></i></div></div>
          <div class="dv-bar dv-core"><label>REACTOR</label><div><i data-core></i></div></div><div class="dv-dash" data-dash>ESQUIVA</div></div>
        <div class="dv-tools" data-tools></div>
        <div class="dv-next" data-next></div>
        <aside class="dv-panel" data-panel hidden></aside>
        <div class="dv-tip" data-tip hidden></div>
        <div class="dv-sub" data-sub hidden></div>
        <div class="dv-toasts" data-toasts></div>
        <div class="dv-banner" data-banner></div>
        <div class="dv-down" data-down hidden></div>
        <div class="dv-overlay" data-overlay></div>
      </div></div>`;
    const q = s => this.root.querySelector(s);
    this.stage = q('.dv-stage'); this.canvas = q('.dv-canvas'); this.worldLayer = q('.dv-world');
    this.el = { wave: q('[data-wave]'), best: q('[data-best]'), status: q('[data-status]'), scrap: q('[data-scrap]'), shards: q('[data-shards]'), power: q('[data-power]'),
      hp: q('[data-hp]'), core: q('[data-core]'), dash: q('[data-dash]'), tools: q('[data-tools]'), next: q('[data-next]'), panel: q('[data-panel]'), tip: q('[data-tip]'),
      sub: q('[data-sub]'), toasts: q('[data-toasts]'), banner: q('[data-banner]'), overlay: q('[data-overlay]'), boss: q('[data-boss]'), down: q('[data-down]'), speed: q('[data-act="speed"]') };
    this.stage.addEventListener('click', e => this.onClick(e));
    this.stage.addEventListener('input', e => {
      if (!e.target.closest('[data-vol]')) return;
      const music = Number(this.root.querySelector('[data-vol="music"]').value) / 100, sfx = Number(this.root.querySelector('[data-vol="sfx"]').value) / 100;
      this.sound.setVolumes(music, sfx);
    });
    this.overlay('<div class="dv-card"><h1>DERIVA</h1><p>Conectando con la estación…</p></div>');
  }
  overlay(html) { this.el.overlay.innerHTML = html || ''; this.el.overlay.hidden = !html; }

  // ---------------- Three.js ----------------
  setupThree() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02030a);
    this.camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 400);
    this.camTarget = new THREE.Vector3(0, 0, 3);
    this.hemi = new THREE.HemisphereLight(0x9fb4ff, 0x20142a, 1.3); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffe2c4, 2.0);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
    sun.shadow.bias = -0.002; scene.add(sun, sun.target);
    this.coreLight = new THREE.PointLight(0x3ff0d0, 30, 12, 1.6); this.coreLight.position.set(0, 2.2, 0); scene.add(this.coreLight);
    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 11, 0.5, 0.45, 1.2); scene.add(this.flashlight, this.flashlight.target);
    this.playerLight = new THREE.PointLight(0xa8e6ff, 4, 3.5, 1.8); scene.add(this.playerLight);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 6, 1.8); scene.add(this.flashLight);
    this.redLights = [[-17, 0], [12, 0], [0, -3.5]].map(([x, z]) => { const l = new THREE.PointLight(0xff2a2a, 0, 14, 1.4); l.position.set(x, 2.5, z); scene.add(l); return l; });
    this.buildSpace();
    this.raycaster = new THREE.Raycaster(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const N = this.pN = 1200;
    this.parts = new THREE.InstancedMesh(V.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    this.parts.frustumCulled = false; this.pData = Array.from({ length: N }, () => ({ life: 0, max: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.1, g: 1 }));
    this.pNext = 0; this.dummy = new THREE.Object3D(); this.tmpColor = new THREE.Color();
    for (let i = 0; i < N; i++) { this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.parts.setMatrixAt(i, this.dummy.matrix); this.parts.setColorAt(i, this.tmpColor.set(0xffffff)); }
    scene.add(this.parts);
    this.player = { pos: new THREE.Vector3(0, 0, 3), hp: PLAYER.hp, dead: 0, dashT: 0, dashCool: 0, dashDir: new THREE.Vector3(), fireCool: 0, hurt: 0, mesh: V.marine(), moving: false, firing: false, flashT: 0, yaw: 0, target: null, muzzleT: 0 };
    scene.add(this.player.mesh);
    this.reactor = V.reactor(); scene.add(this.reactor);
    this.ghost = new THREE.Group(); scene.add(this.ghost); this.ghost.visible = false;
    this.ghostBox = V.box(this.ghost, 0.9, 0.1, 0.9, 0, 0.06, 0, 0x55f0ff, 0x2fb8d8, 0.5);
    this.ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    this.ghostRing.rotation.x = -Math.PI / 2; this.ghostRing.position.y = 0.03; this.ghost.add(this.ghostRing);
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.65, 24), new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    this.selRing.rotation.x = -Math.PI / 2; this.selRing.position.y = 0.04; this.selRing.visible = false; scene.add(this.selRing);
    this.postMark = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.35, 4), new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    this.postMark.rotation.x = -Math.PI / 2; this.postMark.position.y = 0.05; this.postMark.visible = false; scene.add(this.postMark);
    new ResizeObserver(() => this.resize()).observe(this.stage);
    this.resize();
  }
  buildSpace() {
    const stars = new THREE.BufferGeometry(), n = 2400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 300; pos[i * 3 + 1] = -30 - Math.random() * 30; pos[i * 3 + 2] = (Math.random() - 0.5) * 300;
      c.setHSL(0.55 + Math.random() * 0.2, 0.5, 0.4 + Math.random() * 0.5); col.set([c.r, c.g, c.b], i * 3);
    }
    stars.setAttribute('position', new THREE.BufferAttribute(pos, 3)); stars.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.space = new THREE.Group();
    this.space.add(new THREE.Points(stars, new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, vertexColors: true })));
    const geo = new THREE.IcosahedronGeometry(38, 3), pc = [], p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 38, band = Math.sin(y * 9) * 0.5 + 0.5; c.setRGB(lerp(0.18, 0.34, band), lerp(0.09, 0.18, band), lerp(0.22, 0.3, band)); pc.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    const planet = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    planet.position.set(60, -85, 34); this.space.add(planet);
    const ring = new THREE.Mesh(new THREE.RingGeometry(46, 62, 64, 1), new THREE.MeshBasicMaterial({ color: 0x6a4f90, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    ring.position.copy(planet.position); ring.rotation.x = -1.2; ring.rotation.y = 0.3; this.space.add(ring);
    const dust = new THREE.BufferGeometry(), dp = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) dp.set([(Math.random() - 0.5) * 90, -2 - Math.random() * 6, (Math.random() - 0.5) * 90], i * 3);
    dust.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(dust, new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, color: 0x5a6a98 }));
    this.scene.add(this.space, this.dust);
  }
  resize() {
    const w = Math.max(1, this.stage.clientWidth), h = Math.max(1, this.stage.clientHeight);
    this.renderer.setSize(Math.ceil(w / this.px), Math.ceil(h / this.px), false);
    this.aspect = w / h; this.viewW = w; this.viewH = h; this.updateCamera();
  }
  updateCamera() { const hh = this.zoom / 2, c = this.camera; c.left = -hh * this.aspect; c.right = hh * this.aspect; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix(); }

  // ---------------- Input ----------------
  bindInput() {
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
    window.addEventListener('keydown', e => {
      if (!this.active || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab', 'escape'].includes(k)) e.preventDefault();
      this.keys.add(k);
      if (k === 'escape') { this.escape(); return; }
      if (!this.playing()) return;
      const type = Object.keys(M.STRUCTURES).find(t => M.STRUCTURES[t].key === k);
      if (type) this.setTool(this.tool === type ? null : type);
      if (PANEL_KEYS[k]) this.openPanel(this.panel === PANEL_KEYS[k] ? null : PANEL_KEYS[k]);
      if (k === 'enter' && this.phase === 'build') this.startWave();
      if (k === 'x') this.toggleSpeed();
      if (k === 'f') this.toggleFullscreen();
      if (k === ' ') this.dash();
      if (k === 'g') this.orderAll('follow');
      if (k === 'h') this.orderAll('guard');
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); if (this.phase === 'wave' && this.active) this.togglePause(true); });
    const move = e => { const r = this.canvas.getBoundingClientRect(); this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1; this.mouse.cx = e.clientX - r.left; this.mouse.cy = e.clientY - r.top; };
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerenter', () => { this.mouse.inside = true; });
    this.canvas.addEventListener('pointerleave', () => { this.mouse.inside = false; this.el.tip.hidden = true; });
    this.canvas.addEventListener('pointerdown', e => {
      move(e); this.mouse.inside = true; this.stage.focus({ preventScroll: true });
      if (!this.playing()) return;
      if (e.button === 2) { this.rightClick(); return; }
      if (e.button !== 0) return;
      if (this.moving) { this.dropMoving(); return; }
      if (this.tool) { this.place(); return; }
      const t = this.hoverTile(), hit = this.thingAt(t);
      if (hit) { this.select(hit); return; }
      if (this.holoAt(t)) { this.openPanel('station'); return; }
      if (this.selected) { this.selected = null; if (this.panel === 'select') this.openPanel(null); }
    });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom + Math.sign(e.deltaY) * 1.5, 9, 30); this.updateCamera(); }, { passive: false });
    document.addEventListener('fullscreenchange', () => {
      const full = document.fullscreenElement === this.stage;
      this.stage.classList.toggle('is-full', full);
      // In fullscreen, Esc belongs to the game (it closes menus first) instead of leaving fullscreen straight away.
      if (full) navigator.keyboard?.lock?.(['Escape']).catch(() => {}); else navigator.keyboard?.unlock?.();
      setTimeout(() => this.resize(), 50);
    });
  }
  escape() {
    if (this.paused) { this.togglePause(false); return; }
    if (this.moving) { this.cancelMove(); return; }
    if (this.tool) { this.setTool(null); return; }
    if (this.panel || this.selected) { this.selected = null; this.openPanel(null); return; }
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    this.togglePause();
  }
  playing() { return (this.phase === 'build' || this.phase === 'wave') && !this.paused; }
  hoverTile() {
    this.raycaster.setFromCamera(new THREE.Vector2(this.mouse.x, this.mouse.y), this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, p)) return null;
    return { x: Math.round(p.x), z: Math.round(p.z), point: p };
  }
  thingAt(t) {
    if (!t) return null;
    let best = null, bd = 0.7;
    for (const r of this.robots) { const d = Math.hypot(r.pos.x - t.point.x, r.pos.z - t.point.z); if (d < bd) { bd = d; best = r; } }
    if (best) return { kind: 'robot', ref: best };
    const s = this.structures.find(s => s.x === t.x && s.z === t.z); if (s) return { kind: 'structure', ref: s };
    const m = this.machines.find(m => m.x === t.x && m.z === t.z); if (m) return { kind: 'machine', ref: m };
    if (M.isCoreTile(t.x, t.z)) return { kind: 'reactor', ref: { x: 0, z: 0 } };
    for (const h of this.hatches.values()) if (h.def.tiles.some(([x, z]) => Math.abs(x - t.point.x) < 0.8 && Math.abs(z - t.point.z) < 0.8)) return { kind: 'hatch', ref: h };
    for (const h of this.holes.values()) if (Math.abs(h.x - t.point.x) < 0.8 && Math.abs(h.z - t.point.z) < 0.8) return { kind: 'hole', ref: h };
    return null;
  }
  holoAt(t) { return t && Object.keys(M.MODULES).find(id => !M.moduleLevel(this.save, id) && M.MODULES[id].areas.some(a => (r => t.x >= r.x0 && t.x <= r.x1 && t.z >= r.z0 && t.z <= r.z1)(M.AREAS[a]))); }
  rightClick() {
    if (this.moving) { this.cancelMove(); return; }
    if (this.tool) { this.setTool(null); return; }
    const t = this.hoverTile();
    if (this.selected?.kind === 'robot' && t && this.walkable(t.x, t.z)) { this.order(this.selected.ref, 'guard', t.point); this.sound.ui(); return; }
    this.selected = null; if (this.panel === 'select') this.openPanel(null);
  }
  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act, arg = b.dataset.arg;
    this.sound.ui();
    const sel = this.selected?.ref;
    const actions = {
      fullscreen: () => this.toggleFullscreen(), menu: () => this.togglePause(), speed: () => this.toggleSpeed(),
      resume: () => this.togglePause(false), continue: () => this.enterGame(), newgame: () => this.confirmNew(), reallynew: () => this.newRun(),
      title: () => this.toTitle(), tool: () => this.setTool(this.tool === arg ? null : arg), panel: () => this.openPanel(this.panel === arg ? null : arg),
      close: () => { this.openPanel(null); this.selected = null; }, next: () => this.startWave(), repairall: () => this.repairAll(),
      upgrade: () => this.upgradeSelected(), repair: () => this.repairSelected(), sell: () => this.sellSelected(), move: () => this.startMove(),
      dock: () => this.dock(arg), modup: () => this.upgradeModule(arg), reactor: () => this.upgradeReactor(), research: () => this.research(arg),
      hatchup: () => this.hatchUpgrade(sel), robot: () => this.buildRobot(arg), follow: () => this.order(sel, 'follow'), guard: () => this.order(sel, 'guard', sel?.pos),
      allfollow: () => this.orderAll('follow'), allguard: () => this.orderAll('guard'), dismantle: () => this.dismantleRobot(), retry: () => this.retry(),
      pixel: () => { this.px = Number(arg); try { localStorage.setItem('deriva:px', String(this.px)); } catch {} this.resize(); this.togglePause(true); },
    };
    actions[act]?.();
  }
  toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else this.stage.requestFullscreen?.().catch(() => this.toast('Tu navegador no deja usar la pantalla completa aquí.'));
  }
  toggleSpeed() { this.speed = this.speed === 1 ? 2 : 1; this.el.speed.textContent = `x${this.speed}`; this.el.speed.classList.toggle('on', this.speed === 2); }
  setActive(active) {
    this.active = active; this.sound.suspend(!active);
    if (!active) { this.keys.clear(); if (this.phase === 'wave') this.togglePause(true); this.persist(true); }
    else { this.last = performance.now(); setTimeout(() => this.resize(), 30); }
  }

  // ---------------- Save / load ----------------
  async load() {
    let loaded = null;
    try { const r = await this.api.load(); loaded = r.save; this.version = r.version || 0; }
    catch {
      try { loaded = JSON.parse(localStorage.getItem(`deriva:backup:${this.user?.id}`) || 'null'); } catch {}
      this.toast('Sin conexión con el servidor: se usará la copia de este navegador.');
    }
    if (loaded) { try { this.save = M.normaliseSave(loaded); } catch { this.save = M.newSave(); } }
    this.applySave(); this.toTitle();
  }
  serialise() {
    const s = this.save;
    s.structures = this.structures.map(x => ({ type: x.type, x: x.x, z: x.z, lvl: x.lvl, hp: x.dead ? 0 : Math.round((x.hp / x.maxHp) * 1000) / 1000 }));
    s.robots = this.robots.map(r => ({ type: r.type, x: Math.round(r.post.x * 10) / 10, z: Math.round(r.post.z * 10) / 10, mode: r.mode, hp: Math.round((r.hp / r.maxHp) * 1000) / 1000 }));
    s.core = Math.max(0, Math.round((this.coreHp / this.coreMax) * 1000) / 1000);
    for (const m of this.machines) s.machines[m.id] = Math.round((m.hp / m.maxHp) * 1000) / 1000;
    for (const h of this.hatches.values()) s.hatches[h.def.id] = { lvl: h.lvl, hp: h.broken ? 0 : Math.round((h.hp / h.maxHp) * 1000) / 1000 };
    s.holes = [...this.holes.values()].map(h => [h.x, h.z, h.nx, h.nz]);
    return s;
  }
  persist(now = false) {
    if (this.phase === 'wave' || this.phase === 'loading' || this.phase === 'failed') return;
    if (!now) { this.saveTimer = 1.2; return; }
    this.saveTimer = 0;
    this.serialise();
    this.save.stats.playMs += Math.max(0, Date.now() - this.lastSaved); this.lastSaved = Date.now();
    const copy = JSON.parse(JSON.stringify(this.save));
    try { localStorage.setItem(`deriva:backup:${this.user?.id}`, JSON.stringify(copy)); } catch {}
    const attempt = async retry => {
      try { const r = await this.api.store(copy, this.version); this.version = r.version; }
      catch (e) {
        if (e.status === 409 && retry && Number.isInteger(e.version)) { this.version = e.version; return attempt(false); }
        if (e.status !== 409) this.toast('No se pudo guardar en el servidor. Lo reintento en la próxima.');
      }
    };
    this.saving = (this.saving || Promise.resolve()).then(() => attempt(true));
  }
  applySave() {
    for (const list of [this.structures, this.machines, this.robots, this.enemies, this.bullets]) for (const o of list) this.scene.remove(o.mesh);
    for (const s of this.structures) if (s.scaf) this.scene.remove(s.scaf);
    for (const fx of this.effects) this.scene.remove(fx.obj);
    this.enemies = []; this.bullets = []; this.effects = []; this.structures = []; this.machines = []; this.robots = []; this.hatches.clear();
    const s = this.save;
    for (const [id, m] of Object.entries(M.MODULES)) if (M.moduleLevel(s, id)) this.addMachine(id, m.machine, s.machines[id] ?? 1);
    this.buildStation();
    for (const x of s.structures) this.addStructure(x.type, x.x, x.z, x.lvl, x.hp, true);
    for (const r of s.robots) this.addRobot(r.type, new THREE.Vector3(r.x, 0, r.z), r.mode, r.hp);
    this.coreMax = M.coreMaxHp(s); this.coreHp = this.coreMax * s.core;
    const p = this.player; p.pos.set(0, 0, 3); p.hp = PLAYER.hp; p.dead = 0; p.mesh.visible = true; this.camTarget.copy(p.pos);
    this.fieldsDirty = true; this.selected = null;
    this.renderTools(); this.renderNext(); this.updateHud(true);
  }
  toTitle() {
    if ((this.phase === 'wave' || this.phase === 'failed') && this.snapshot) this.restoreSnapshot();
    this.phase = 'title'; this.paused = false; this.openPanel(null); this.sound.setTension(0);
    const s = this.save, started = s.wave > 0 || s.structures.length > 0, got = Object.keys(s.achievements).length;
    this.overlay(`<div class="dv-card dv-title"><small>MISSION CONTROL PRESENTA</small><h1>DERIVA</h1><p class="dv-sub">Modo infinito</p>
      <p>Estación Lázaro, a la deriva sobre Tántalo. La tripulación ya no está. Algo vive en el cristal del anillo, y ha olido el calor de tu reactor.</p>
      <p>Aguanta todas las oleadas que puedas. Cada oleada superada se guarda.</p>
      <div class="dv-actions">${started ? `<button type="button" class="dv-btn primary" data-act="continue">Continuar · oleada ${s.wave + 1}</button><button type="button" class="dv-btn" data-act="newgame">Empezar de cero</button>`
        : '<button type="button" class="dv-btn primary" data-act="continue">Empezar</button>'}
        <button type="button" class="dv-btn" data-act="fullscreen">Pantalla completa</button></div>
      <p class="dv-meta">Récord: oleada ${s.best} · ${got}/${M.ACHIEVEMENTS.length} logros · ${fmt(s.stats.kills)} Vítreos eliminados · guardado en tu cuenta (${esc(this.name)})</p>
      <ul class="dv-controls">${CONTROLS.map(([k, t]) => `<li><kbd>${k}</kbd>${t}</li>`).join('')}</ul>
      <p class="dv-meta">Pensado para PC con teclado y ratón. Mejor con sonido.</p></div>`);
  }
  confirmNew() {
    this.overlay(`<div class="dv-card"><h2>¿Empezar de cero?</h2><p>Pierdes la estación, las mejoras y la oleada a la que has llegado. Se quedan los logros, el récord y las estadísticas.</p>
      <div class="dv-actions"><button type="button" class="dv-btn danger" data-act="reallynew">Sí, empezar de cero</button><button type="button" class="dv-btn" data-act="title">Volver</button></div></div>`);
  }
  newRun() {
    const keep = { achievements: this.save.achievements, stats: { ...this.save.stats, runs: this.save.stats.runs + 1 }, best: this.save.best, seen: this.save.seen };
    this.save = Object.assign(M.newSave(), keep); this.snapshot = null; this.phase = 'build'; this.applySave(); this.persist(true); this.enterGame();
  }
  enterGame() {
    this.overlay(''); this.phase = 'build'; this.paused = false; this.stage.focus({ preventScroll: true });
    this.sound.start(); this.sound.setTension(0);
    this.renderTools(); this.renderNext(); this.updateHud(true);
    if (this.save.wave === 0 && this.save.structures.length === 0) { this.whisper(M.WHISPERS.first); setTimeout(() => this.toast('Pulsa 1 y haz clic en el hangar para poner tu primera torreta. Tú disparas solo a lo que se acerque.'), 2500); }
  }
  togglePause(force) {
    if (!['build', 'wave'].includes(this.phase)) return;
    this.paused = force ?? !this.paused;
    if (this.paused) {
      const vol = (id, v) => `<input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-vol="${id}">`;
      this.overlay(`<div class="dv-card"><h2>Pausa</h2><div class="dv-actions"><button type="button" class="dv-btn primary" data-act="resume">Seguir</button>
        <button type="button" class="dv-btn" data-act="fullscreen">Pantalla completa</button><button type="button" class="dv-btn" data-act="title">Menú principal</button></div>
        <div class="dv-settings"><label>Música ${vol('music', this.sound.music)}</label><label>Efectos ${vol('sfx', this.sound.sfx)}</label>
        <label>Tamaño del píxel ${[2, 3, 4].map(n => `<button type="button" class="dv-chip ${this.px === n ? 'on' : ''}" data-act="pixel" data-arg="${n}">${n}</button>`).join('')}</label></div>
        <ul class="dv-controls">${CONTROLS.map(([k, t]) => `<li><kbd>${k}</kbd>${t}</li>`).join('')}</ul>
        <p class="dv-meta">${this.phase === 'wave' ? 'Si sales a mitad de oleada, la repetirás desde el principio.' : 'La partida se guarda sola en tu cuenta.'}</p></div>`);
    } else { this.overlay(''); this.last = performance.now(); }
  }

  // ---------------- Station ----------------
  buildStation(dockId) {
    if (this.station) { this.scene.remove(this.station); this.station.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
    for (const l of this.labels) l.el.remove();
    this.labels = [];
    const keepHatch = new Map([...this.hatches].map(([id, h]) => [id, { hp: h.hp, lvl: h.lvl, broken: h.broken }]));
    this.hatches.clear(); this.holes.clear();
    this.station = new THREE.Group(); this.scene.add(this.station);
    const s = this.save, areas = M.builtAreas(s); this.floor = M.floorTiles(areas); this.areaGroups = {};
    const hatchKeys = new Map(); for (const h of M.activeHatches(s)) for (const [x, z] of h.tiles) hatchKeys.set(M.tileKey(x, z), h);
    const holeKeys = new Set(s.holes.map(([x, z]) => M.tileKey(x, z)));
    const claimed = new Set(), fMat = new THREE.MeshLambertMaterial({ color: 0xffffff }), wMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const d = this.dummy, c = this.tmpColor; this.wallIndex = new Map(); this.hull = [];
    for (const id of areas) {
      const a = M.AREAS[id], g = new THREE.Group(); this.station.add(g); this.areaGroups[id] = g;
      V.box(g, a.x1 - a.x0 + 2.6, 0.8, a.z1 - a.z0 + 2.6, (a.x0 + a.x1) / 2, -0.52, (a.z0 + a.z1) / 2, 0x141922).castShadow = false;
      const tiles = [], walls = [];
      for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) {
        tiles.push([x, z]);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const k = M.tileKey(x + dx, z + dz);
          if (this.floor.has(k) || claimed.has(k)) continue;
          claimed.add(k); if (!hatchKeys.has(k)) walls.push([x + dx, z + dz]);
        }
      }
      const fl = new THREE.InstancedMesh(V.BOX, fMat, tiles.length); fl.receiveShadow = true;
      tiles.forEach(([x, z], i) => {
        d.position.set(x, -0.06, z); d.scale.set(0.95, 0.12, 0.95); d.rotation.set(0, 0, 0); d.updateMatrix(); fl.setMatrixAt(i, d.matrix);
        const h = ((x * 73856093) ^ (z * 19349663)) >>> 0, ring = id === 'core' && Math.max(Math.abs(x), Math.abs(z)) === 2;
        const hazard = id === 'hangar' && (x === -10 || x === -24) && (z & 1) === 0;
        c.set(ring ? 0x3d4352 : hazard ? 0x4a3d1c : [0x262c3a, 0x2a3040, 0x23293a, 0x2c3344][h % 4]); fl.setColorAt(i, c);
      });
      g.add(fl);
      if (walls.length) {
        const wb = new THREE.InstancedMesh(V.BOX, wMat, walls.length), wc = new THREE.InstancedMesh(V.BOX, wMat, walls.length);
        wb.castShadow = wb.receiveShadow = true; wc.castShadow = true;
        walls.forEach(([x, z], i) => {
          const gone = holeKeys.has(M.tileKey(x, z));
          d.position.set(x, gone ? -50 : 0.5, z); d.scale.set(gone ? 0 : 1, gone ? 0 : 1, gone ? 0 : 1); d.updateMatrix(); wb.setMatrixAt(i, d.matrix); wb.setColorAt(i, c.set(0x343d4e));
          d.position.set(x, gone ? -50 : 1.04, z); d.scale.set(gone ? 0 : 1.02, gone ? 0 : 0.1, gone ? 0 : 1.02); d.updateMatrix(); wc.setMatrixAt(i, d.matrix);
          wc.setColorAt(i, c.set(((x * 7 + z * 13) & 7) === 0 ? 0x7a2a2a : 0x56637a));
          this.wallIndex.set(M.tileKey(x, z), { wb, wc, i });
        });
        g.add(wb, wc);
      }
      if (id === 'ecor') for (let x = a.x0; x <= a.x1; x += 3) V.box(g, 0.5, 0.03, 0.08, x, 0.01, 0, 0xff3a3a, 0xa01010).castShadow = false;
      if (id === 'wcor' || id === 'ncor' || id === 'scor' || id === 'rcor') {
        const along = a.x1 - a.x0 > a.z1 - a.z0, len = along ? a.x1 - a.x0 : a.z1 - a.z0;
        for (let i = 0; i <= len; i += 2) V.box(g, along ? 0.5 : 0.08, 0.03, along ? 0.08 : 0.5, along ? a.x0 + i : (a.x0 + a.x1) / 2, 0.01, along ? (a.z0 + a.z1) / 2 : a.z0 + i, 0x55f0ff, 0x2fb8d8).castShadow = false;
      }
      if (id === 'hangar') for (const [x, z] of [[-22, -6], [-22, 6], [-12, -6], [-12, 6]]) { V.box(g, 1.6, 0.9, 1.2, x, 0.45, z, 0x3a3f4a); V.box(g, 1.62, 0.1, 1.22, x, 0.92, z, 0x6a5a3a); }
    }
    // Hull tiles a drill can open: outer walls with floor on exactly one side, away from the hatches.
    for (const [key] of this.wallIndex) {
      const x = Math.floor(key / (M.GRID * 2 + 1)) - M.GRID, z = (key % (M.GRID * 2 + 1)) - M.GRID;
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => this.floor.has(M.tileKey(x + dx, z + dz)));
      if (sides.length !== 1) continue;
      const [dx, dz] = sides[0];
      if (this.floor.has(M.tileKey(x - dx, z - dz)) || this.wallIndex.has(M.tileKey(x - dx, z - dz)) || hatchKeys.has(M.tileKey(x - dx, z - dz))) continue;
      if ([...hatchKeys.values()].some(h => h.tiles.some(([hx, hz]) => Math.abs(hx - x) + Math.abs(hz - z) <= 1))) continue;
      this.hull.push({ x, z, nx: -dx, nz: -dz });
    }
    for (const h of M.activeHatches(s)) {
      const [x0, z0] = h.tiles[0], [x1, z1] = h.tiles[h.tiles.length - 1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const mesh = V.hatch(h.tiles.length, h.nx); mesh.position.set(cx, 0, cz); this.areaGroups[h.area].add(mesh);
      const kept = keepHatch.get(h.id), saved = s.hatches[h.id] || { lvl: 1, hp: 1 }, lvl = kept?.lvl || saved.lvl || 1, maxHp = M.hatchHp(lvl, s.research);
      const hp = kept ? kept.hp : maxHp * (saved.hp ?? 1);
      this.hatches.set(h.id, { def: h, mesh, lvl, maxHp, hp, broken: kept ? kept.broken : hp <= 0, cx, cz, flashT: 0, warn: false });
    }
    this.passKeys = new Set([...hatchKeys.keys()]);
    for (const [x, z, nx, nz] of s.holes) this.addHole(x, z, nx, nz, false);
    this.holos = [];
    for (const [id, mod] of Object.entries(M.MODULES)) {
      if (M.moduleLevel(s, id)) continue;
      const state = M.moduleState(s, id), color = state === 'available' ? 0x55f0ff : 0x55607a;
      for (const aid of mod.areas) {
        const a = M.AREAS[aid], w = a.x1 - a.x0 + 1, dd = a.z1 - a.z0 + 1, g = new THREE.Group();
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.06, depthWrite: false }));
        plane.rotation.x = -Math.PI / 2; g.add(plane);
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.6, dd)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 }));
        edges.position.y = 0.3; g.add(edges); g.position.set((a.x0 + a.x1) / 2, -0.02, (a.z0 + a.z1) / 2); this.station.add(g);
        this.holos.push({ id, plane, edges, state });
      }
      const a = M.AREAS[mod.areas[1]];
      const label = state === 'available' ? `${mod.name.toUpperCase()}<span>${cost(mod.cost)}</span><small>Clic para acoplar</small>` : `${mod.name.toUpperCase()}<small>Tras la oleada ${mod.unlock}</small>`;
      this.addLabel(`<span class="dv-holo ${state}">${label}</span>`, new THREE.Vector3((a.x0 + a.x1) / 2, 0.8, (a.z0 + a.z1) / 2));
    }
    for (const m of this.machines) m.mesh.visible = true;
    if (dockId) {
      const a = M.AREAS[M.MODULES[dockId].areas[1]], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, len = Math.hypot(cx, cz) || 1;
      this.dockAnim = { ids: M.MODULES[dockId].areas, mod: dockId, t: 0, from: new THREE.Vector3((cx / len) * 10, -2, (cz / len) * 10) };
      for (const aid of this.dockAnim.ids) this.areaGroups[aid].position.copy(this.dockAnim.from);
      const m = this.machines.find(m => m.id === dockId); if (m) m.mesh.visible = false;
    }
    this.fieldsDirty = true;
  }
  addHole(x, z, nx, nz, fresh) {
    const key = M.tileKey(x, z), w = this.wallIndex.get(key);
    if (w) { const d = this.dummy; d.position.set(0, -50, 0); d.scale.setScalar(0); d.updateMatrix(); w.wb.setMatrixAt(w.i, d.matrix); w.wc.setMatrixAt(w.i, d.matrix); w.wb.instanceMatrix.needsUpdate = true; w.wc.instanceMatrix.needsUpdate = true; }
    const mesh = V.hole(); mesh.position.set(x, 0, z); this.station.add(mesh);
    this.holes.set(key, { x, z, nx, nz, mesh });
    this.passKeys.add(key);
    if (fresh) { this.burst(x, 0.6, z, 0xff7a2a, 40, 4); this.shake = 0.5; this.sound.boom(); this.whisper('VERA: Han perforado el casco. Ese agujero se queda abierto hasta que lo soldes.'); }
  }
  weldHole(h) {
    const w = this.wallIndex.get(M.tileKey(h.x, h.z)), d = this.dummy;
    if (w) { d.position.set(h.x, 0.5, h.z); d.scale.set(1, 1, 1); d.updateMatrix(); w.wb.setMatrixAt(w.i, d.matrix); d.position.set(h.x, 1.04, h.z); d.scale.set(1.02, 0.1, 1.02); d.updateMatrix(); w.wc.setMatrixAt(w.i, d.matrix); w.wb.instanceMatrix.needsUpdate = true; w.wc.instanceMatrix.needsUpdate = true; }
    this.station.remove(h.mesh); this.holes.delete(M.tileKey(h.x, h.z)); this.passKeys.delete(M.tileKey(h.x, h.z));
  }
  addLabel(html, pos) { const el = document.createElement('div'); el.className = 'dv-label'; el.innerHTML = html; this.worldLayer.append(el); this.labels.push({ el, pos }); }
  addMachine(id, [x, z], hpFrac = 1) {
    const mesh = V.machine(id); mesh.position.set(x, 0, z); this.scene.add(mesh);
    const m = { id, x, z, hp: M.MACHINE_HP * hpFrac, maxHp: M.MACHINE_HP, mesh, dead: hpFrac <= 0, flashT: 0 };
    if (m.dead) mesh.rotation.z = 0.2;
    this.machines.push(m);
  }
  addStructure(type, x, z, lvl = 1, hpFrac = 1, instant = false) {
    const st = M.structureStats(type, lvl, this.save.research), mesh = V.structure(type, lvl); mesh.position.set(x, 0, z); this.scene.add(mesh);
    const s = { type, x, z, lvl, maxHp: st.hp, hp: st.hp * hpFrac, mesh, cool: Math.random() * 0.5, fired: 0, off: 0, dead: false, flashT: 0, aim: 0, build: 0, buildMax: 1, scaf: null };
    this.structures.push(s);
    if (hpFrac <= 0) this.killStructure(s, true);
    else if (!instant) this.startBuild(s, type === 'wall' ? 1.5 : M.BUILD_TIME);
    return s;
  }
  startBuild(s, secs) {
    s.build = secs; s.buildMax = secs;
    if (!s.scaf) { s.scaf = V.scaffold(); this.scene.add(s.scaf); }
    s.scaf.position.set(s.x, 0, s.z);
  }
  addRobot(type, at, mode = 'follow', hpFrac = 1) {
    const st = M.robotStats(type, this.save.research), mesh = V.robot(type);
    const r = { type, pos: at.clone(), post: { x: at.x, z: at.z }, mode, hp: st.hp * hpFrac, maxHp: st.hp, mesh, cool: 0, seed: Math.random(), off: 0, flashT: 0,
      moving: false, working: false, attacking: false, muzzleT: 0, repair: null, dir: new THREE.Vector3(0, 0, 1), selected: false };
    mesh.position.copy(r.pos); this.scene.add(mesh); this.robots.push(r); return r;
  }
  computeFields() {
    const extra = new Map();
    for (const s of this.structures) if (!s.dead) extra.set(M.tileKey(s.x, s.z), s.type === 'wall' ? 6 : 10);
    for (const m of this.machines) extra.set(M.tileKey(m.x, m.z), Infinity);
    this.structAt = new Map(this.structures.filter(s => !s.dead).map(s => [M.tileKey(s.x, s.z), s]));
    this.groundField = M.costField(this.floor, extra);
    this.airField = M.costField(this.floor);
    this.robotPaths.clear(); this.fieldsDirty = false;
  }
  // Player and robots: walls, reactor, machines and turrets block; barricades let allies through.
  walkable(x, z) {
    const k = M.tileKey(x, z);
    if (!this.floor.has(k) || M.isCoreTile(x, z)) return false;
    if (this.machines.some(m => m.x === x && m.z === z)) return false;
    const s = this.structAt?.get(k); return !s || s.type === 'wall';
  }
  solid(x, z) { return !this.walkable(Math.round(x), Math.round(z)); }
  solidAround(x, z, r) { return this.solid(x - r, z - r) || this.solid(x + r, z - r) || this.solid(x - r, z + r) || this.solid(x + r, z + r); }

  // ---------------- Building ----------------
  powerUsed() { return this.structures.reduce((t, s) => t + M.STRUCTURES[s.type].power, 0) + this.robots.reduce((t, r) => t + M.ROBOTS[r.type].power, 0); }
  powerFree() { return M.powerCap(this.save) - this.powerUsed(); }
  locked(type) { const r = M.STRUCTURES[type].research; return Boolean(r && !this.save.research[r]); }
  setTool(type) {
    if (type && this.locked(type)) { this.toast(`Investiga «${M.RESEARCH[M.STRUCTURES[type].research].name}» en el laboratorio.`); type = null; }
    this.tool = type; this.moving = null;
    if (type) { this.selected = null; if (this.panel === 'select') this.openPanel(null); }
    this.updateGhostRange(type ? M.structureStats(type, 1, this.save.research).range : 0);
    this.renderTools();
  }
  updateGhostRange(range) { this.ghostRing.visible = range > 0; this.ghostRing.scale.setScalar(range || 1); }
  placeable(t, ignore) {
    if (!t) return false;
    const p = this.player.pos;
    if (Math.abs(p.x - t.x) < 0.8 && Math.abs(p.z - t.z) < 0.8) return false;
    return M.canPlace({ modules: this.save.modules, structures: this.structures.filter(s => s !== ignore), holes: [...this.holes.values()].map(h => [h.x, h.z, h.nx, h.nz]) }, t.x, t.z);
  }
  placeProblem(t) {
    const d = M.STRUCTURES[this.tool];
    if (!this.placeable(t)) return 'Aquí no se puede construir';
    if (d.power > this.powerFree()) return 'Sin energía: mejora el reactor';
    if (this.save.scrap < d.cost) return 'Te falta chatarra';
    return '';
  }
  place() {
    const t = this.hoverTile(), type = this.tool, d = M.STRUCTURES[type], problem = this.placeProblem(t);
    if (problem) { this.toast(`${problem}.`); return; }
    this.save.scrap -= d.cost; this.save.stats.built++;
    this.addStructure(type, t.x, t.z, 1, 1);
    this.sound.build(); this.burst(t.x, 0.3, t.z, 0x55f0ff, 10, 2);
    this.fieldsDirty = true; this.checkAchievements(); this.updateHud(true); this.persist();
    if (!this.keys.has('shift')) this.setTool(null);
  }
  select(hit) {
    for (const r of this.robots) r.selected = false;
    if (hit.kind === 'robot') hit.ref.selected = true;
    this.selected = hit; this.tool = null; this.moving = null; this.openPanel('select');
  }
  startMove() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure' || s.dead) return;
    this.moving = s; this.tool = null; this.selected = null; this.openPanel(null); this.updateGhostRange(M.structureStats(s.type, s.lvl, this.save.research).range);
    this.toast('Haz clic donde quieras moverla. Es gratis. Clic derecho o Esc para cancelar.');
  }
  cancelMove() { this.moving = null; this.ghost.visible = false; }
  dropMoving() {
    const s = this.moving, t = this.hoverTile();
    if (!this.placeable(t, s)) { this.toast('Ahí no se puede colocar.'); return; }
    s.x = t.x; s.z = t.z; s.mesh.position.set(t.x, 0, t.z);
    this.startBuild(s, 1.5); this.moving = null; this.fieldsDirty = true; this.sound.build(); this.persist();
    this.select({ kind: 'structure', ref: s });
  }
  upgradeSelected() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure' || s.dead || s.type === 'wall') return;
    if (s.lvl >= M.maxLevel(this.save) || s.build > 0) return;
    const c = M.upgradeCost(s.type, s.lvl); if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= c; s.lvl++;
    const st = M.structureStats(s.type, s.lvl, this.save.research), f = s.hp / s.maxHp; s.maxHp = st.hp; s.hp = st.hp * f;
    V.setLevel(s.mesh, s.lvl); this.startBuild(s, M.UPGRADE_TIME); this.sound.build();
    this.openPanel('select'); this.updateHud(true); this.persist();
  }
  repairSelected() {
    const sel = this.selected; if (!sel) return;
    const c = this.repairCostOf(sel); if (!c) return;
    if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= c; this.fix(sel); this.sound.build();
    if (this.selected) this.openPanel('select'); else this.openPanel(null);
    this.renderNext(); this.updateHud(true); this.persist();
  }
  repairCostOf({ kind, ref }) {
    if (kind === 'structure') return M.repairCost({ type: ref.type, lvl: ref.lvl, hp: ref.dead ? 0 : ref.hp / ref.maxHp });
    if (kind === 'machine') return M.machineRepairCost(ref.hp / ref.maxHp);
    if (kind === 'reactor') return M.coreRepairCost(this.save, this.coreHp / this.coreMax);
    if (kind === 'hatch') return M.hatchRepairCost(ref.lvl, ref.broken ? 0 : ref.hp / ref.maxHp);
    if (kind === 'hole') return M.HOLE_WELD;
    if (kind === 'robot') return Math.ceil(M.ROBOTS[ref.type].cost * 0.4 * (1 - ref.hp / ref.maxHp));
    return 0;
  }
  fix({ kind, ref }) {
    let at = ref;
    if (kind === 'structure') { if (ref.dead) { this.scene.remove(ref.mesh); ref.mesh = V.structure(ref.type, ref.lvl); ref.mesh.position.set(ref.x, 0, ref.z); this.scene.add(ref.mesh); ref.dead = false; this.fieldsDirty = true; this.startBuild(ref, M.BUILD_TIME); } ref.hp = ref.maxHp; }
    if (kind === 'machine') { ref.hp = ref.maxHp; ref.dead = false; ref.mesh.rotation.set(0, 0, 0); }
    if (kind === 'reactor') { this.coreHp = this.coreMax; at = { x: 0, z: 0 }; }
    if (kind === 'hatch') { ref.hp = ref.maxHp; ref.broken = false; at = { x: ref.cx, z: ref.cz }; }
    if (kind === 'hole') { this.weldHole(ref); if (this.selected?.ref === ref) this.selected = null; }
    if (kind === 'robot') { ref.hp = ref.maxHp; at = ref.pos; }
    this.burst(at.x, 0.5, at.z, 0x6dff9c, 14, 2);
  }
  allRepairs() {
    const list = [];
    for (const s of this.structures) list.push({ kind: 'structure', ref: s });
    for (const m of this.machines) list.push({ kind: 'machine', ref: m });
    for (const h of this.hatches.values()) list.push({ kind: 'hatch', ref: h });
    for (const h of this.holes.values()) list.push({ kind: 'hole', ref: h });
    for (const r of this.robots) list.push({ kind: 'robot', ref: r });
    list.push({ kind: 'reactor', ref: {} });
    return list.map(x => ({ ...x, cost: this.repairCostOf(x) })).filter(x => x.cost > 0);
  }
  repairAll() {
    const list = this.allRepairs(), total = list.reduce((t, x) => t + x.cost, 0);
    if (!total) return;
    if (this.save.scrap < total) { this.toast('Te falta chatarra para repararlo todo. Repara lo más urgente desde su panel.'); return; }
    this.save.scrap -= total; list.forEach(x => this.fix(x)); this.sound.build(); this.renderNext(); this.updateHud(true); this.persist();
  }
  sellSelected() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure') return;
    const value = M.sellValue({ type: s.type, lvl: s.lvl, hp: s.dead ? 0 : s.hp / s.maxHp });
    this.save.scrap += value; this.scene.remove(s.mesh); if (s.scaf) this.scene.remove(s.scaf); this.structures = this.structures.filter(x => x !== s);
    this.burst(s.x, 0.3, s.z, 0x8796a8, 12, 2); if (value) this.floatText(`+${fmt(value)}`, s.x, 1, s.z, 'scrap');
    this.selected = null; this.openPanel(null); this.fieldsDirty = true; this.updateHud(true); this.persist();
  }
  hatchUpgrade(h) {
    if (!h || h.lvl >= 4) return;
    const c = M.hatchUpgradeCost(h.lvl);
    if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= c; const f = h.broken ? 1 : h.hp / h.maxHp; h.lvl++; h.maxHp = M.hatchHp(h.lvl, this.save.research); h.hp = h.maxHp * f; h.broken = false;
    this.burst(h.cx, 0.8, h.cz, 0xf2c14e, 20, 2); this.sound.build(); this.openPanel('select'); this.renderNext(); this.updateHud(true); this.persist();
  }
  dock(id) {
    const mod = M.MODULES[id]; if (!mod || M.moduleState(this.save, id) !== 'available') return;
    if (this.phase !== 'build') { this.toast('Los módulos se acoplan entre oleadas.'); return; }
    if (this.save.scrap < mod.cost) { this.toast('Te falta chatarra.'); return; }
    this.serialise();
    this.save.scrap -= mod.cost; this.save.modules[id] = 1; this.save.machines[id] = 1;
    this.addMachine(id, mod.machine); this.buildStation(id); this.sound.boom();
    this.banner(`${mod.name.toUpperCase()} ACOPLADO`, mod.text);
    this.checkAchievements(); this.openPanel('station'); this.renderTools(); this.renderNext(); this.updateHud(true); this.persist();
  }
  upgradeModule(id) {
    const lvl = M.moduleLevel(this.save, id); if (!lvl || lvl >= M.MODULE_MAX) return;
    const c = M.moduleCost(id, lvl);
    if (this.save.scrap < c.scrap || this.save.shards < c.shards) { this.toast('No te llega para mejorar el módulo.'); return; }
    this.save.scrap -= c.scrap; this.save.shards -= c.shards; this.save.modules[id] = lvl + 1;
    const m = this.machines.find(m => m.id === id); if (m) this.burst(m.x, 1, m.z, 0xf2c14e, 30, 3);
    this.sound.build(); this.banner(`${M.MODULES[id].name.toUpperCase()} · NIVEL ${lvl + 1}`, ''); this.openPanel(this.panel); this.renderTools(); this.updateHud(true); this.persist();
  }
  upgradeReactor() {
    const lvl = this.save.reactor; if (lvl >= M.REACTOR_MAX) return;
    const c = M.reactorCost(lvl);
    if (this.save.scrap < c.scrap || this.save.shards < c.shards) { this.toast('No te llega para mejorar el reactor.'); return; }
    this.save.scrap -= c.scrap; this.save.shards -= c.shards; this.save.reactor++;
    const f = this.coreHp / this.coreMax; this.coreMax = M.coreMaxHp(this.save); this.coreHp = this.coreMax * f;
    this.burst(0, 1.5, 0, 0x3ff0d0, 50, 4); this.sound.build(); this.banner(`REACTOR · NIVEL ${this.save.reactor}`, '+3 de energía');
    this.openPanel(this.panel); this.renderTools(); this.updateHud(true); this.persist();
  }
  research(id) {
    const lvl = this.save.research[id] || 0, lab = M.moduleLevel(this.save, 'lab');
    if (!this.machineOk('lab')) { this.toast('Necesitas el laboratorio acoplado y en marcha.'); return; }
    if (lvl >= M.researchCap(id, lab)) { this.toast('Mejora el laboratorio para seguir investigando esto.'); return; }
    const c = M.researchCost(id, lvl); if (this.save.shards < c) { this.toast('Te faltan esquirlas.'); return; }
    this.save.shards -= c; this.save.research[id] = lvl + 1;
    const rs = this.save.research;
    if (id === 'nucleo') { const f = this.coreHp / this.coreMax; this.coreMax = M.coreMaxHp(this.save); this.coreHp = this.coreMax * f; }
    if (id === 'blindaje') {
      for (const s of this.structures) { const st = M.structureStats(s.type, s.lvl, rs), f = s.hp / s.maxHp; s.maxHp = st.hp; s.hp = st.hp * f; }
      for (const h of this.hatches.values()) { const f = h.hp / h.maxHp; h.maxHp = M.hatchHp(h.lvl, rs); h.hp = h.maxHp * f; }
    }
    if (id === 'robotica' || id === 'blindaje') for (const r of this.robots) { const st = M.robotStats(r.type, rs), f = r.hp / r.maxHp; r.maxHp = st.hp; r.hp = st.hp * f; }
    this.sound.build(); this.checkAchievements(); this.openPanel('lab'); this.renderTools(); this.updateHud(true); this.persist();
  }
  buildRobot(type) {
    const def = M.ROBOTS[type];
    if (!this.machineOk('taller')) { this.toast('Necesitas el taller acoplado y en marcha.'); return; }
    if (def.research && !this.save.research[def.research]) { this.toast('Primero investígalo en el laboratorio.'); return; }
    if (this.robots.length >= M.robotCap(this.save)) { this.toast('Mejora el taller para tener más robots.'); return; }
    if (def.power > this.powerFree()) { this.toast('Sin energía: mejora el reactor.'); return; }
    if (this.save.scrap < def.cost) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= def.cost;
    const m = this.machines.find(m => m.id === 'taller'), r = this.addRobot(type, new THREE.Vector3(m.x, 0, m.z + 1.2), 'follow');
    this.burst(r.pos.x, 0.8, r.pos.z, 0xff9a3c, 16, 2); this.sound.build(); this.checkAchievements(); this.openPanel('taller'); this.updateHud(true); this.persist();
  }
  dismantleRobot() {
    const r = this.selected?.ref; if (!r || this.selected.kind !== 'robot') return;
    const value = Math.floor(M.ROBOTS[r.type].cost * (r.hp / r.maxHp));
    this.save.scrap += value; this.scene.remove(r.mesh); this.robots = this.robots.filter(x => x !== r);
    this.floatText(`+${fmt(value)}`, r.pos.x, 1, r.pos.z, 'scrap'); this.selected = null; this.openPanel(null); this.updateHud(true); this.persist();
  }
  order(r, mode, at) {
    if (!r) return;
    r.mode = mode; if (mode === 'guard') r.post = { x: at.x, z: at.z };
    if (this.selected?.ref === r) this.openPanel('select');
    this.persist();
  }
  orderAll(mode) {
    if (!this.robots.length) return;
    for (const r of this.robots) { r.mode = mode; if (mode === 'guard') r.post = { x: r.pos.x, z: r.pos.z }; }
    this.toast(mode === 'follow' ? 'Robots: seguidme.' : 'Robots: quietos y vigilad donde estáis.'); this.persist();
  }
  machineOk(id) { const m = this.machines.find(m => m.id === id); return Boolean(m && !m.dead); }

  // ---------------- Waves ----------------
  startWave() {
    if (this.phase !== 'build') return;
    this.setTool(null); this.cancelMove(); this.selected = null; this.openPanel(null);
    this.persist(true);
    this.snapshot = JSON.parse(JSON.stringify(this.save));
    const n = this.save.wave + 1;
    this.schedule = M.waveSchedule(n, this.save); this.spawnIdx = 0; this.waveT = 0;
    this.waveStats = { coreHit: false, hatchLost: false, n };
    const fresh = M.newEnemiesIn(n, this.save);
    fresh.forEach((t, i) => { this.save.seen.push(t); if (M.WHISPERS.newEnemy[t]) setTimeout(() => this.whisper(M.WHISPERS.newEnemy[t]), 1500 + i * 6500); });
    this.phase = 'wave'; this.sound.alarm(); this.sound.setTension(0.6);
    const bosses = M.bossesFor(n);
    this.banner(`OLEADA ${n}`, bosses.length ? `Jefe: ${bosses.map(b => M.ENEMIES[b].name).join(' y ')}` : `${this.schedule.length} Vítreos en camino`);
    this.renderNext(); this.updateHud(true);
  }
  spawn(item, at) {
    const type = item.type, def = M.ENEMIES[type], n = this.save.wave + 1, elite = Boolean(item.elite);
    const mesh = V.enemy(type), hp = def.hp * M.hpScale(n) * (elite ? 2.5 : 1);
    const e = { type, def, hp, maxHp: hp, dmg: def.dmg * M.dmgScale(n) * (elite ? 1.4 : 1), elite, mesh, pos: new THREE.Vector3(), state: 'inside', cool: 0.5, slow: 0, seed: Math.random(),
      roll: 0, unfold: 0, flashT: 0, attacking: false, drilling: false, special: 3 + Math.random() * 2, dir: new THREE.Vector3(0, 0, 1), think: 0, target: null, summoned: false,
      vis: def.stalker ? 0 : 1, hitT: 0, scale: elite ? 1.25 : 1, eaten: 0, through: false };
    if (elite) V.eliteAura(mesh, def.radius + 0.2);
    mesh.scale.setScalar(e.scale);
    const hatchList = [...this.hatches.values()];
    if (at) e.pos.copy(at);
    else if (def.drill) {
      const h = this.hull[Math.floor(Math.random() * this.hull.length)] || { x: -25, z: 5, nx: -1, nz: 0 };
      e.hull = h; e.pos.set(h.x + h.nx * 16, 0, h.z + h.nz * 16); e.state = 'approach'; e.goal = new THREE.Vector3(h.x + h.nx * 0.9, 0, h.z + h.nz * 0.9);
    } else if (def.stalker || type === 'jelly') {
      // They drift straight through the hull somewhere near their breach.
      const h = this.hatches.get(item.breach) || hatchList[0], side = (Math.random() - 0.5) * 8;
      e.pos.set(h.cx + h.def.nx * 16 + (h.def.nz ? side : 0), 0, h.cz + h.def.nz * 16 + (h.def.nx ? side : 0));
      const cx = h.cx - h.def.nx * 3, cz = h.cz - h.def.nz * 3, inside = [...this.floor.values()].filter(t => Math.hypot(t.x - cx, t.z - cz) < 4);
      const t = inside[Math.floor(Math.random() * inside.length)] || { x: Math.round(h.cx - h.def.nx * 2), z: Math.round(h.cz - h.def.nz * 2) };
      e.state = 'phase'; e.goal = new THREE.Vector3(t.x, 0, t.z);
    } else {
      const h = this.hatches.get(item.breach) || hatchList[0], hole = this.pickHole();
      if (hole) e.entry = { x: hole.x, z: hole.z, nx: hole.nx, nz: hole.nz };
      else { const [tx, tz] = h.def.tiles[Math.floor(Math.random() * h.def.tiles.length)]; e.entry = { x: tx, z: tz, nx: h.def.nx, nz: h.def.nz }; e.hatch = h; }
      const side = (Math.random() - 0.5) * 6;
      e.pos.set(e.entry.x + e.entry.nx * 16 + (e.entry.nz ? side : 0), 0, e.entry.z + e.entry.nz * 16 + (e.entry.nx ? side : 0));
      e.state = 'approach'; e.goal = new THREE.Vector3(e.entry.x + e.entry.nx * 0.9, 0, e.entry.z + e.entry.nz * 0.9);
    }
    mesh.position.copy(e.pos); this.scene.add(mesh); this.enemies.push(e);
    if (def.boss) { this.banner(def.name.toUpperCase(), def.text, 'boss'); this.shake = 0.6; this.sound.boss(); this.sound.setTension(1); }
    return e;
  }
  // Some of the creatures sent at a door prefer a hole in the hull if there is one.
  pickHole() { const holes = [...this.holes.values()]; return holes.length && Math.random() < 0.35 ? holes[Math.floor(Math.random() * holes.length)] : null; }
  waveCleared() {
    const n = this.save.wave + 1, reward = M.waveReward(n, this.save), s = this.save;
    s.wave = n; s.best = Math.max(s.best, n); s.scrap += reward.scrap; s.shards += reward.shards;
    for (const [w, id] of [[5, 'oleada5'], [10, 'oleada10'], [20, 'oleada20'], [30, 'oleada30'], [50, 'oleada50']]) if (n >= w) this.unlock(id);
    if (n >= 5 && !this.waveStats.coreHit) this.unlock('intacto');
    if (n >= 5 && !this.waveStats.hatchLost) this.unlock('muralla');
    const p = this.player; p.hp = PLAYER.hp; if (p.dead) { p.dead = 0; p.pos.set(0, 0, 3); p.mesh.visible = true; }
    for (const b of this.bullets) this.scene.remove(b.mesh); this.bullets = [];
    this.phase = 'build'; this.sound.setTension(0); this.persist(true);
    this.banner(`OLEADA ${n} SUPERADA`, `+${fmt(reward.scrap)} chatarra · +${reward.shards} esquirlas`);
    const unlocked = Object.entries(M.MODULES).find(([, m]) => m.unlock === n);
    if (unlocked) { this.buildStation(); setTimeout(() => this.toast(`${unlocked[1].name}: ya puedes acoplarlo. Pulsa M o haz clic en el holograma.`), 2000); }
    if (this.allRepairs().length) setTimeout(() => this.toast('Nada se repara solo: revisa compuertas, torretas y el reactor.'), 3200);
    this.renderTools(); this.renderNext(); this.updateHud(true);
  }
  fail() {
    this.phase = 'failed'; this.save.stats.fails++; this.shake = 1; this.sound.boom(); this.sound.setTension(0);
    this.burst(0, 1.5, 0, 0x3ff0d0, 120, 6);
    this.overlay(`<div class="dv-card"><small>OLEADA ${this.save.wave + 1}</small><h2>El reactor ha caído</h2><p>VERA guardó una copia de la estación de antes de la oleada. Puedes repetirla o empezar de cero.</p>
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="retry">Repetir la oleada</button><button type="button" class="dv-btn danger" data-act="newgame">Empezar de cero</button><button type="button" class="dv-btn" data-act="title">Menú</button></div>
      <p class="dv-meta">Récord: oleada ${this.save.best}</p></div>`);
  }
  restoreSnapshot() {
    const keep = { fails: this.save.stats.fails, achievements: this.save.achievements, seen: this.save.seen };
    this.save = M.normaliseSave(this.snapshot); this.save.stats.fails = keep.fails; this.save.achievements = keep.achievements; this.save.seen = keep.seen;
    this.hatches.clear(); this.applySave();
  }
  retry() { this.restoreSnapshot(); this.overlay(''); this.phase = 'build'; this.persist(true); this.updateHud(true); }

  // ---------------- HUD ----------------
  whisper(text) {
    const el = this.el.sub; el.textContent = text; el.hidden = false; el.className = `dv-sub${text.startsWith('RADIO') ? ' radio' : ''}`;
    clearTimeout(this.subTimer); this.subTimer = setTimeout(() => { el.hidden = true; }, 6000);
  }
  renderTools() {
    const s = this.save;
    this.el.tools.innerHTML = Object.entries(M.STRUCTURES).map(([t, d]) => { const lock = this.locked(t); return `<button type="button" class="dv-tool ${this.tool === t ? 'on' : ''} ${lock ? 'locked' : ''} ${s.scrap < d.cost ? 'poor' : ''}" data-act="tool" data-arg="${t}" title="${esc(d.text)}">
        <kbd>${d.key}</kbd><i class="ic-${t}"></i><span>${esc(d.name)}</span><b>${lock ? 'Investigar' : cost(d.cost, 0, d.power)}</b></button>`; }).join('')
      + '<span class="dv-sep"></span>' + [['taller', 'T', 'Robots'], ['lab', 'L', 'Laboratorio'], ['station', 'M', 'Estación'], ['logros', 'O', 'Logros']].map(([p, k, n]) =>
        `<button type="button" class="dv-tool small ${this.panel === p ? 'on' : ''} ${(p === 'taller' || p === 'lab') && !M.moduleLevel(s, p) ? 'locked' : ''}" data-act="panel" data-arg="${p}"><kbd>${k}</kbd><span>${n}</span></button>`).join('');
  }
  renderNext() {
    const s = this.save, n = s.wave + 1;
    if (this.phase === 'wave') { this.el.next.innerHTML = ''; this.el.next.hidden = true; return; }
    this.el.next.hidden = false;
    const sched = M.waveSchedule(n, s), counts = {}; sched.forEach(e => { counts[e.type] = (counts[e.type] || 0) + 1; });
    const fresh = M.newEnemiesIn(n, s), breaches = M.waveBreaches(n, s), repair = this.allRepairs().reduce((t, x) => t + x.cost, 0), elites = sched.filter(e => e.elite).length;
    this.el.next.innerHTML = `<div class="dv-next-card"><small>PRÓXIMA</small><b>OLEADA ${n}${M.bossesFor(n).length ? ' · JEFE' : ''}</b>
      <div class="dv-foes">${Object.entries(counts).map(([t, c]) => `<span class="dv-foe foe-${t}"><i></i>${c}× ${esc(M.ENEMIES[t].name)}${fresh.includes(t) ? ' <em>NUEVO</em>' : ''}</span>`).join('')}</div>
      ${elites ? `<p class="warn">${elites} de élite (más duros)</p>` : ''}
      <p>Entran por: ${breaches.map(h => esc(h.name)).join(', ')}${counts.drill ? ' · y por donde taladren' : ''}</p>
      ${repair ? `<button type="button" class="dv-btn small" data-act="repairall">Reparar todo · ${cost(repair)}</button>` : ''}
      <button type="button" class="dv-btn primary" data-act="next">Siguiente oleada ▶</button><kbd>Enter</kbd></div>`;
    for (const h of this.hatches.values()) h.warn = breaches.some(b => b.id === h.def.id);
  }
  openPanel(name) {
    this.panel = name; const el = this.el.panel, s = this.save;
    if (name !== 'select') for (const r of this.robots) r.selected = false;
    if (!name) { el.hidden = true; el.innerHTML = ''; this.renderTools(); return; }
    el.hidden = false;
    const head = (title, sub) => `<header><div><small>${sub}</small><h3>${title}</h3></div><button type="button" class="dv-x" data-act="close">✕</button></header>`;
    const btn = (act, label, c, ok, cls = '', arg = '') => `<button type="button" class="dv-btn small ${cls}" data-act="${act}" ${arg ? `data-arg="${arg}"` : ''} ${ok ? '' : 'disabled'}>${label}${c ? ` · ${c}` : ''}</button>`;
    const hpRow = (hp, max) => `<div class="dv-hpline"><i style="width:${clamp(hp / max, 0, 1) * 100}%"></i><span>${fmt(Math.max(0, hp))} / ${fmt(max)}</span></div>`;
    if (name === 'select' && this.selected) {
      const { kind, ref } = this.selected, rc = this.repairCostOf(this.selected);
      const repairBtn = rc ? btn('repair', kind === 'hole' ? 'Soldar' : 'Reparar', cost(rc), s.scrap >= rc) : '';
      if (kind === 'structure') {
        const d = M.STRUCTURES[ref.type], st = M.structureStats(ref.type, ref.lvl, s.research), max = M.maxLevel(s), uc = M.upgradeCost(ref.type, ref.lvl);
        const value = M.sellValue({ type: ref.type, lvl: ref.lvl, hp: ref.dead ? 0 : ref.hp / ref.maxHp }), inv = M.invested(ref.type, ref.lvl);
        const up = ref.type === 'wall' || ref.dead ? '' : ref.lvl < max ? btn('upgrade', `Mejorar a nivel ${ref.lvl + 1}`, cost(uc), s.scrap >= uc && !ref.build, 'primary') : `<p class="dv-meta">Nivel máximo.${(s.research.ingenieria || 0) < 3 ? ' Investiga Ingeniería para subir más.' : ''}</p>`;
        el.innerHTML = head(d.name, ref.type === 'wall' ? 'BARRICADA' : `NIVEL ${ref.lvl} DE ${max}`) + `<p>${esc(d.text)}</p>${ref.dead ? '<p class="warn">Destruida. Repárala o retira los restos.</p>' : hpRow(ref.hp, ref.maxHp)}
          ${st.dmg ? `<dl><dt>Daño</dt><dd>${st.dmg.toFixed(1)}</dd><dt>Alcance</dt><dd>${st.range.toFixed(1)}</dd><dt>Disparos por segundo</dt><dd>${st.rate.toFixed(1)}</dd><dt>Energía</dt><dd>${d.power}</dd></dl>` : ''}
          <div class="dv-actions col">${up}${repairBtn}${!ref.dead ? btn('move', 'Mover (gratis)', '', true) : ''}
          ${btn('sell', ref.dead ? 'Retirar los restos' : 'Vender', value ? `+${cost(value)}` : '', true, 'danger')}</div>
          <p class="dv-meta">Invertido: ${fmt(inv)}. Al venderla entera recuperas todo; si está dañada, la parte que le queda.</p>`;
      } else if (kind === 'robot') {
        const d = M.ROBOTS[ref.type];
        el.innerHTML = head(d.name, ref.mode === 'follow' ? 'TE SIGUE' : 'VIGILANDO') + `<p>${esc(d.text)}</p>${hpRow(ref.hp, ref.maxHp)}
          <div class="dv-actions col">${btn('follow', 'Seguirme', '', ref.mode !== 'follow', ref.mode === 'follow' ? '' : 'primary')}${btn('guard', 'Vigilar aquí', '', true)}${repairBtn}${btn('dismantle', 'Desmontar', `+${cost(Math.floor(d.cost * ref.hp / ref.maxHp))}`, true, 'danger')}</div>
          <p class="dv-meta">Con el robot seleccionado, clic derecho en el suelo para mandarlo a vigilar allí. Si te alejas mucho, se queda vigilando donde está.</p>`;
      } else if (kind === 'machine') {
        const mod = M.MODULES[ref.id], lvl = M.moduleLevel(s, ref.id), c = M.moduleCost(ref.id, lvl);
        el.innerHTML = head(mod.name, `MÓDULO · NIVEL ${lvl}`) + `<p>${esc(mod.text)}</p>${hpRow(ref.hp, ref.maxHp)}${ref.dead ? '<p class="warn">Averiado: no funciona hasta que lo repares.</p>' : ''}
          <div class="dv-actions col">${lvl < M.MODULE_MAX ? btn('modup', `Mejorar a nivel ${lvl + 1}`, cost(c.scrap, c.shards), s.scrap >= c.scrap && s.shards >= c.shards, 'primary', ref.id) : ''}${repairBtn}
          ${ref.id === 'taller' || ref.id === 'lab' ? btn('panel', 'Abrir', '', true, '', ref.id) : ''}</div>`;
      } else if (kind === 'reactor') {
        const c = M.reactorCost(s.reactor);
        el.innerHTML = head('Reactor', `NIVEL ${s.reactor}`) + `<p>El corazón de la estación. Si cae, pierdes la oleada. Cada nivel da +3 de energía y +25 % de vida.</p>${hpRow(this.coreHp, this.coreMax)}
          <dl><dt>Energía</dt><dd>${this.powerUsed()} / ${M.powerCap(s)}</dd></dl>
          <div class="dv-actions col">${s.reactor < M.REACTOR_MAX ? btn('reactor', `Mejorar a nivel ${s.reactor + 1}`, cost(c.scrap, c.shards), s.scrap >= c.scrap && s.shards >= c.shards, 'primary') : ''}${repairBtn}</div>`;
      } else if (kind === 'hatch') {
        const uc = M.hatchUpgradeCost(ref.lvl);
        el.innerHTML = head(ref.def.name, `COMPUERTA · NIVEL ${ref.lvl}`) + `<p>Los Vítreos tienen que romperla para entrar. Mientras aguanta, se amontonan fuera, al alcance de tus torretas.</p>
          ${ref.broken ? '<p class="warn">Rota: entran sin parar hasta que la arregles.</p>' : hpRow(ref.hp, ref.maxHp)}
          <div class="dv-actions col">${ref.lvl < 4 ? btn('hatchup', `Reforzar a nivel ${ref.lvl + 1}`, cost(uc), s.scrap >= uc, 'primary') : ''}${repairBtn}</div>`;
      } else if (kind === 'hole') {
        el.innerHTML = head('Agujero en el casco', 'PERFORADO') + `<p>Lo abrió un perforador. Por aquí pueden entrar más Vítreos hasta que lo soldes.</p><div class="dv-actions col">${repairBtn}</div>`;
      }
    } else if (name === 'taller') {
      const ok = this.machineOk('taller'), cap = M.robotCap(s);
      el.innerHTML = head('Robots', `${this.robots.length}/${cap} · ENERGÍA LIBRE ${this.powerFree()}`) + (M.moduleLevel(s, 'taller') ? '<p>Haz clic en un robot para darle órdenes. G: todos te siguen. H: todos se quedan vigilando.</p>' : `<p>Acopla el taller (tras la oleada ${M.MODULES.taller.unlock}) para fabricar robots.</p>`) +
        Object.entries(M.ROBOTS).map(([t, d]) => { const lock = d.research && !s.research[d.research]; return `<div class="dv-item"><div><b>${esc(d.name)}</b><p>${esc(d.text)}</p><small>${this.robots.filter(x => x.type === t).length} en servicio · ${d.power} de energía</small></div>
          <button type="button" class="dv-btn small" data-act="robot" data-arg="${t}" ${!ok || lock || s.scrap < d.cost || this.robots.length >= cap || d.power > this.powerFree() ? 'disabled' : ''}>${lock ? 'Investigar' : cost(d.cost)}</button></div>`; }).join('') +
        (this.robots.length ? `<div class="dv-actions">${btn('allfollow', 'Todos: seguidme', '', true)}${btn('allguard', 'Todos: quietos', '', true)}</div>` : '');
    } else if (name === 'lab') {
      const ok = this.machineOk('lab'), lab = M.moduleLevel(s, 'lab');
      el.innerHTML = head('Laboratorio', `NIVEL ${lab} · ${fmt(s.shards)} ESQUIRLAS`) + (lab ? '<p>Las esquirlas salen de cada oleada, de los Vítreos de élite, de los grandes y de los jefes.</p>' : `<p>Acopla el laboratorio (tras la oleada ${M.MODULES.lab.unlock}) para investigar.</p>`) +
        Object.entries(M.RESEARCH).map(([id, r]) => {
          const lvl = s.research[id] || 0, cap = M.researchCap(id, lab), done = lvl >= r.max, c = M.researchCost(id, lvl);
          return `<div class="dv-item ${done ? 'done' : ''}"><div><b>${esc(r.name)}${r.max > 1 ? ` <em>${lvl}/${r.max}</em>` : ''}</b><p>${esc(r.text)}</p>${!done && lvl >= cap && lab ? '<small>Mejora el laboratorio para seguir</small>' : ''}</div>
            ${done ? '<span class="dv-ok">Hecho</span>' : `<button type="button" class="dv-btn small" data-act="research" data-arg="${id}" ${!ok || s.shards < c || lvl >= cap ? 'disabled' : ''}>${cost(0, c)}</button>`}</div>`;
        }).join('');
    } else if (name === 'station') {
      const rc = M.reactorCost(s.reactor);
      el.innerHTML = head('Estación', `ENERGÍA ${this.powerUsed()}/${M.powerCap(s)}`) +
        `<div class="dv-item"><div><b>Reactor · nivel ${s.reactor}</b><p>+3 de energía y +25 % de vida por nivel.</p></div>${s.reactor < M.REACTOR_MAX ? `<button type="button" class="dv-btn small primary" data-act="reactor" ${s.scrap >= rc.scrap && s.shards >= rc.shards ? '' : 'disabled'}>${cost(rc.scrap, rc.shards)}</button>` : '<span class="dv-ok">Máx.</span>'}</div>` +
        Object.entries(M.MODULES).map(([id, m]) => {
          const st = M.moduleState(s, id), lvl = M.moduleLevel(s, id), c = M.moduleCost(id, lvl);
          const action = st === 'available' ? `<button type="button" class="dv-btn small primary" data-act="dock" data-arg="${id}" ${s.scrap < m.cost || this.phase !== 'build' ? 'disabled' : ''}>Acoplar · ${cost(m.cost)}</button>`
            : st === 'built' ? (lvl < M.MODULE_MAX ? `<button type="button" class="dv-btn small" data-act="modup" data-arg="${id}" ${s.scrap >= c.scrap && s.shards >= c.shards ? '' : 'disabled'}>Nivel ${lvl + 1} · ${cost(c.scrap, c.shards)}</button>` : '<span class="dv-ok">Máx.</span>') : '<span class="dv-lock">Bloqueado</span>';
          return `<div class="dv-item ${st}"><div><b>${esc(m.name)}${lvl ? ` · nivel ${lvl}` : ''}</b><p>${esc(m.text)}</p><small>${st === 'locked' ? `Tras la oleada ${m.unlock}` : st === 'available' ? 'Añade salas y función, pero también compuertas nuevas' : ''}</small></div>${action}</div>`;
        }).join('') + '<p class="dv-meta">Haz clic en compuertas, reactor, módulos y torretas para repararlos o mejorarlos.</p>';
    } else if (name === 'logros') {
      const st = s.stats;
      el.innerHTML = head('Logros', `${Object.keys(s.achievements).length}/${M.ACHIEVEMENTS.length}`) + `<div class="dv-ach">${M.ACHIEVEMENTS.map(a => `<div class="${s.achievements[a.id] ? 'got' : ''}"><i></i><b>${esc(a.name)}</b><p>${esc(a.text)}</p></div>`).join('')}</div>
        <dl><dt>Récord</dt><dd>Oleada ${s.best}</dd><dt>Vítreos eliminados</dt><dd>${fmt(st.kills)}</dd><dt>Jefes</dt><dd>${st.bosses}</dd><dt>Construcciones</dt><dd>${fmt(st.built)}</dd><dt>Reactores perdidos</dt><dd>${st.fails}</dd><dt>Partidas</dt><dd>${st.runs}</dd></dl>
        <h4>Bestiario</h4>${Object.entries(M.ENEMIES).filter(([t]) => s.seen.includes(t)).map(([t, e]) => `<div class="dv-item"><div><b><span class="dv-foe foe-${t}"><i></i></span>${esc(e.name)}</b><p>${esc(e.text)}</p></div></div>`).join('') || '<p>Todavía no has visto a ninguno.</p>'}`;
    }
    this.renderTools();
  }
  updateHud(force) {
    const s = this.save, p = this.player;
    const set = (el, v) => { if (el.textContent !== String(v)) el.textContent = v; };
    set(this.el.scrap, fmt(s.scrap)); set(this.el.shards, fmt(s.shards));
    const used = this.powerUsed(), cap = M.powerCap(s); set(this.el.power, `${used}/${cap}`); this.el.power.classList.toggle('full', used >= cap);
    set(this.el.wave, this.phase === 'wave' ? `OLEADA ${s.wave + 1}` : `OLEADA ${s.wave}`);
    set(this.el.best, `RÉCORD ${s.best}`);
    const left = this.phase === 'wave' ? this.enemies.length + (this.schedule.length - this.spawnIdx) : 0;
    set(this.el.status, this.phase === 'wave' ? `${left} Vítreos por eliminar` : 'Preparación: construye, mejora y repara');
    this.el.hp.style.width = `${clamp(p.hp / PLAYER.hp, 0, 1) * 100}%`;
    this.el.core.style.width = `${clamp(this.coreHp / this.coreMax, 0, 1) * 100}%`;
    this.el.dash.classList.toggle('ready', p.dashCool <= 0);
    const boss = this.enemies.find(e => e.def.boss);
    this.el.boss.hidden = !boss;
    if (boss) { set(this.el.boss.querySelector('label'), boss.def.name.toUpperCase()); this.el.boss.querySelector('i').style.width = `${(boss.hp / boss.maxHp) * 100}%`; }
    const sig = Object.values(M.STRUCTURES).map(d => (s.scrap >= d.cost ? 1 : 0)).join('');
    if (force || sig !== this.poorSig) { this.poorSig = sig; this.renderTools(); }
    this.el.down.hidden = !p.dead;
    if (p.dead) set(this.el.down, `Te han derribado · vuelves en ${Math.ceil(p.dead)}…`);
  }
  toast(text) {
    const t = document.createElement('div'); t.className = 'dv-toast'; t.textContent = text; this.el.toasts.append(t);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4800);
  }
  banner(title, sub, kind = '') {
    this.el.banner.innerHTML = `<div class="dv-banner-in ${kind}"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
    clearTimeout(this.bannerTimer); this.bannerTimer = setTimeout(() => { this.el.banner.innerHTML = ''; }, 2800);
  }
  unlock(id) {
    if (this.save.achievements[id]) return;
    this.save.achievements[id] = Date.now();
    const a = M.ACHIEVEMENTS.find(a => a.id === id);
    const t = document.createElement('div'); t.className = 'dv-toast ach'; t.innerHTML = `<small>LOGRO DESBLOQUEADO</small><b>${esc(a.name)}</b><span>${esc(a.text)}</span>`;
    this.el.toasts.append(t); setTimeout(() => t.classList.add('out'), 4600); setTimeout(() => t.remove(), 5200);
  }
  checkAchievements() {
    const s = this.save;
    if (s.stats.kills >= 1) this.unlock('primer');
    if (s.stats.kills >= 1000) this.unlock('mil');
    if (s.stats.kills >= 10000) this.unlock('diezmil');
    if (this.structures.filter(x => !x.dead && x.type !== 'wall').length >= 10) this.unlock('ingeniero');
    if (this.robots.length >= 6) this.unlock('ejercito');
    if (Object.keys(M.MODULES).every(m => M.moduleLevel(s, m))) this.unlock('arquitecto');
    if (Object.values(s.research).reduce((t, l) => t + l, 0) >= 20) this.unlock('cientifico');
  }

  // ---------------- Simulation ----------------
  frame(now) {
    requestAnimationFrame(this.frame);
    if (!this.active) { this.last = now; return; }
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.animT += dt;
    if (this.playing()) this.update(dt * (this.phase === 'wave' ? this.speed : 1));
    this.visuals(dt);
    if (this.saveTimer > 0 && (this.saveTimer -= dt) <= 0) this.persist(true);
    this.renderer.render(this.scene, this.camera);
  }
  update(dt) {
    this.time += dt;
    if (this.fieldsDirty) this.computeFields();
    this.updatePlayer(dt);
    if (this.phase === 'wave') {
      this.waveT += dt;
      while (this.spawnIdx < this.schedule.length && this.schedule[this.spawnIdx].t <= this.waveT && this.enemies.length < 220) this.spawn(this.schedule[this.spawnIdx++]);
      if ((this.nextWhisper -= dt) <= 0) { this.nextWhisper = 50 + Math.random() * 70; this.whisper(M.WHISPERS.radio[Math.floor(Math.random() * M.WHISPERS.radio.length)]); }
    }
    this.updateEnemies(dt); this.updateStructures(dt); this.updateRobots(dt); this.updateBullets(dt);
    if (this.phase === 'wave' && this.spawnIdx >= this.schedule.length && this.enemies.length === 0) this.waveCleared();
    if (this.phase === 'wave' && this.coreHp <= 0) this.fail();
    this.updateHud();
  }
  dash() {
    const p = this.player; if (p.dead || p.dashCool > 0 || !this.playing()) return;
    const dir = this.moveDir(); if (dir.lengthSq() === 0) dir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    p.dashDir.copy(dir); p.dashT = PLAYER.dashTime; p.dashCool = PLAYER.dashCool;
    this.burst(p.pos.x, 0.3, p.pos.z, 0x55f0ff, 10, 2);
  }
  moveDir() {
    const k = this.keys, d = new THREE.Vector3((k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0), 0, (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0));
    return d.lengthSq() ? d.normalize() : d;
  }
  targetable(e, from, range) {
    if (e.vis < 0.5 || e.state === 'approach' || e.state === 'phase') return false;
    return Math.hypot(e.pos.x - from.x, e.pos.z - from.z) < range;
  }
  nearestEnemy(from, range, filter) {
    let best = null, bd = range;
    for (const e of this.enemies) { if (!this.targetable(e, from, bd) || (filter && !filter(e))) continue; bd = Math.hypot(e.pos.x - from.x, e.pos.z - from.z); best = e; }
    return best;
  }
  updatePlayer(dt) {
    const p = this.player;
    p.dashCool = Math.max(0, p.dashCool - dt); p.hurt += dt;
    if (p.dead) {
      p.dead -= dt; p.mesh.visible = false;
      if (p.dead <= 0) { p.dead = 0; p.hp = PLAYER.hp; p.pos.set(0, 0, 3); p.mesh.visible = true; this.burst(0, 0.5, 3, 0x55f0ff, 20, 3); }
      return;
    }
    const dir = p.dashT > 0 ? p.dashDir : this.moveDir(), speed = p.dashT > 0 ? PLAYER.dashSpeed : PLAYER.speed;
    p.dashT = Math.max(0, p.dashT - dt);
    const nx = p.pos.x + dir.x * speed * dt, nz = p.pos.z + dir.z * speed * dt;
    if (!this.solidAround(nx, p.pos.z, 0.28)) p.pos.x = nx;
    if (!this.solidAround(p.pos.x, nz, 0.28)) p.pos.z = nz;
    p.moving = dir.lengthSq() > 0;
    if (p.hurt > 4 && p.hp < PLAYER.hp) p.hp = Math.min(PLAYER.hp, p.hp + dt * 6);
    // Auto-aim: the closest creature you can see.
    if (!p.target || !this.enemies.includes(p.target) || !this.targetable(p.target, p.pos, PLAYER.range + 0.5)) p.target = this.nearestEnemy(p.pos, PLAYER.range);
    const target = p.target;
    let want = p.yaw;
    if (target) want = Math.atan2(target.pos.x - p.pos.x, target.pos.z - p.pos.z); else if (p.moving) want = Math.atan2(dir.x, dir.z);
    let diff = want - p.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); p.yaw += diff * Math.min(1, dt * 14);
    p.mesh.rotation.y = p.yaw; p.mesh.position.copy(p.pos);
    p.fireCool -= dt; p.firing = Boolean(target) && Math.abs(diff) < 0.5;
    if (p.firing && p.fireCool <= 0) {
      p.fireCool = 1 / PLAYER.rate;
      const a = p.yaw + (Math.random() - 0.5) * 0.05, dmg = PLAYER.dmg * (1 + 0.15 * (this.save.research.calibre || 0)) * (1 + 0.04 * this.save.wave);
      const from = new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 0.6 + Math.cos(p.yaw) * 0.06, 0.66, p.pos.z + Math.cos(p.yaw) * 0.6 - Math.sin(p.yaw) * 0.06);
      this.shoot(from, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(24), dmg, 'player', 0x9ff6ff, 0.5);
      p.mesh.userData.parts.muzzle.visible = true; p.muzzleT = 0.04; this.sound.shot();
      this.flashLight.position.copy(from); this.flashLight.intensity = 6; this.flashLight.color.set(0x9ff6ff);
    }
    if ((p.muzzleT -= dt) <= 0) p.mesh.userData.parts.muzzle.visible = false;
  }
  hurtPlayer(dmg) {
    const p = this.player; if (p.dead || p.dashT > 0) return;
    p.hp -= dmg; p.hurt = 0; p.flashT = 0.08; this.shake = Math.max(this.shake, 0.15); this.sound.hurt();
    if (p.hp <= 0) { p.dead = PLAYER.respawn; p.hp = 0; p.target = null; this.burst(p.pos.x, 0.6, p.pos.z, 0xe0782f, 30, 4); }
  }
  coreDistance(pos) { return Math.hypot(Math.max(0, Math.abs(pos.x) - 1.5), Math.max(0, Math.abs(pos.z) - 1.5)); }
  stepAlong(e, field) {
    const tx = Math.round(e.pos.x), tz = Math.round(e.pos.z), here = field.get(M.tileKey(tx, tz));
    if (here === undefined) return null;
    if (here === 0) return { x: 0, z: 0 };
    const ground = field === this.groundField;
    let best = null, bd = here;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue;
      const k = M.tileKey(tx + dx, tz + dz), d = field.get(k); if (d === undefined) continue;
      if (dx && dz) {
        const a = M.tileKey(tx + dx, tz), b = M.tileKey(tx, tz + dz);
        if (field.get(a) === undefined || field.get(b) === undefined || (ground && (this.structAt.has(a) || this.structAt.has(b) || this.structAt.has(k)))) continue;
      }
      const score = d + (dx && dz ? 0.4 : 0);
      if (score < bd) { bd = score; best = { x: tx + dx, z: tz + dz, k }; }
    }
    return best;
  }
  pickTarget(e) {
    const p = this.player, def = e.def, reach = def.range + def.radius * e.scale;
    if (!def.boss) for (const r of this.robots) if (r.type === 'bastion' && Math.hypot(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < M.ROBOTS.bastion.taunt) return { kind: 'robot', ref: r, chase: true };
    if (!p.dead) { const d = Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z); if (d < reach + 0.3) return { kind: 'player' }; if (def.hunts && d < def.hunts) return { kind: 'hunt' }; }
    for (const r of this.robots) if (Math.hypot(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < reach + 0.35) return { kind: 'robot', ref: r };
    if (def.breaker) {
      let best = null, bd = reach + 0.55;
      for (const s of this.structures) { if (s.dead) continue; const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s }; } }
      for (const m of this.machines) { if (m.dead) continue; const d = Math.hypot(m.x - e.pos.x, m.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'machine', ref: m }; } }
      if (best) return best;
    }
    if (this.coreDistance(e.pos) < reach) return { kind: 'core' };
    return null;
  }
  updateEnemies(dt) {
    const list = this.enemies, p = this.player;
    for (const e of list) {
      const def = e.def; e.slow = Math.max(0, e.slow - dt); e.hitT = Math.max(0, e.hitT - dt);
      let speed = def.speed * (e.slow > 0 ? 0.5 : 1), goal = null; e.attacking = false; e.drilling = false;
      if (def.stalker) {
        let seen = e.hitT > 0 || (!p.dead && Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 2.6) || this.robots.some(r => Math.hypot(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < 2.2);
        if (!seen && !p.dead && this.dark > 0.3) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; if (Math.hypot(dx, dz) < 9) { const a = Math.atan2(dx, dz) - p.yaw; seen = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45; } }
        e.vis = lerp(e.vis, seen ? 1 : 0.06, dt * 6);
      }
      if (e.state === 'approach') {
        speed = Math.max(speed, 2.4); goal = e.goal;
        if (e.pos.distanceTo(e.goal) < 0.3) e.state = def.drill ? 'drilling' : e.hatch && !e.hatch.broken ? 'door' : 'entering';
      } else if (e.state === 'phase') {
        goal = e.goal; speed = def.speed * 0.9;
        if (e.pos.distanceTo(e.goal) < 0.3) e.state = 'inside';
      } else if (e.state === 'door') {
        const h = e.hatch; e.attacking = true;
        if (h.broken) e.state = 'entering';
        else if ((e.cool -= dt) <= 0) { e.cool = 1 / def.rate; this.damageHatch(h, e.dmg); }
      } else if (e.state === 'drilling') {
        e.drilling = true; e.attacking = true; e.special -= dt;
        if (Math.random() < dt * 14) this.burst(e.hull.x + e.hull.nx * 0.5, 0.5, e.hull.z + e.hull.nz * 0.5, 0xffb020, 2, 2);
        if (Math.random() < dt * 6) this.sound.drill();
        if (e.special <= -1.5) {
          if (!this.holes.has(M.tileKey(e.hull.x, e.hull.z))) this.addHole(e.hull.x, e.hull.z, e.hull.nx, e.hull.nz, true);
          e.entry = { x: e.hull.x, z: e.hull.z, nx: e.hull.nx, nz: e.hull.nz }; e.state = 'entering';
        }
      }
      if (e.state === 'entering') {
        const en = e.entry, mid = new THREE.Vector3(en.x, 0, en.z), inPos = new THREE.Vector3(en.x - en.nx, 0, en.z - en.nz);
        if (!e.through && e.pos.distanceTo(mid) < 0.3) e.through = true;
        goal = e.through ? inPos : mid;
        if (e.through && e.pos.distanceTo(inPos) < 0.25) e.state = 'inside';
      }
      if (e.state === 'inside') {
        if ((e.think -= dt) <= 0) { e.target = this.pickTarget(e); e.think = 0.2 + Math.random() * 0.15; }
        const t = e.target;
        if (t && (t.kind === 'hunt' || t.chase)) {
          const pos = t.kind === 'hunt' ? p.pos : t.ref.pos, d = Math.hypot(pos.x - e.pos.x, pos.z - e.pos.z);
          if ((p.dead && t.kind === 'hunt') || (t.chase && !this.robots.includes(t.ref))) e.target = null;
          else if (d < def.range + def.radius * e.scale + 0.3) this.enemyAttack(e, t.kind === 'hunt' ? { kind: 'player' } : t, dt);
          else {
            const step = new THREE.Vector3(pos.x - e.pos.x, 0, pos.z - e.pos.z).normalize().multiplyScalar(0.6).add(e.pos);
            goal = this.floor.has(M.tileKey(Math.round(step.x), Math.round(step.z))) ? pos : (this.stepAlong(e, this.airField) || pos);
          }
        } else if (t) this.enemyAttack(e, t, dt);
        else {
          const step = this.stepAlong(e, def.air ? this.airField : this.groundField) || this.stepAlong(e, this.airField);
          const blocker = !def.air && step?.k !== undefined && this.structAt.get(step.k);
          if (blocker && Math.hypot(blocker.x - e.pos.x, blocker.z - e.pos.z) < 1.2 + def.radius) { e.target = { kind: 'structure', ref: blocker }; this.enemyAttack(e, e.target, dt); }
          else if (this.coreDistance(e.pos) < def.range + def.radius * e.scale) this.enemyAttack(e, { kind: 'core' }, dt);
          else goal = step || { x: 0, z: 0 };
        }
        if (def.emp && (e.special -= dt) <= 0) { e.special = 5; this.emp(e); }
        if (e.type === 'weaver' && (e.special -= dt) <= 0) { e.special = 6; for (let i = 0; i < 4; i++) this.spawn({ type: 'brood' }, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5))); this.burst(e.pos.x, 0.6, e.pos.z, 0xff4fd8, 20, 3); }
        if (e.type === 'herald') {
          if ((e.special -= dt) <= 0) { e.special = 3; this.heraldVolley(e); }
          if (!e.summoned && e.hp < e.maxHp / 2) { e.summoned = true; for (let i = 0; i < 6; i++) this.spawn({ type: 'roller' }, e.pos.clone().add(new THREE.Vector3(Math.cos(i * 1.05) * 1.5, 0, Math.sin(i * 1.05) * 1.5))); this.banner('EL HERALDO LLAMA AL ENJAMBRE', ''); }
        }
      }
      if (goal) {
        const v = new THREE.Vector3(goal.x - e.pos.x, 0, goal.z - e.pos.z), len = v.length();
        if (len > 0.001) {
          v.multiplyScalar(Math.min(len, speed * dt) / len);
          if (e.state === 'inside') {
            for (const o of list) { if (o === e || o.state !== 'inside') continue; const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue; const d2 = dx * dx + dz * dz, r = def.radius + o.def.radius; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); v.x += (dx / d) * (r - d) * 0.3; v.z += (dz / d) * (r - d) * 0.3; } }
            const ok = (x, z) => { const k = M.tileKey(Math.round(x), Math.round(z)); return this.floor.has(k) && !M.isCoreTile(Math.round(x), Math.round(z)) && (def.air || !this.structAt.has(k)); };
            const nx = e.pos.x + v.x, nz = e.pos.z + v.z;
            if (ok(nx, e.pos.z)) e.pos.x = nx; if (ok(e.pos.x, nz)) e.pos.z = nz;
          } else e.pos.add(v);
          if (v.lengthSq() > 1e-8) e.dir.lerp(v.normalize(), 0.25);
          if (e.type === 'roller') e.roll += (speed * dt) / 0.3;
        }
      }
      e.unfold = lerp(e.unfold, e.attacking ? 1 : 0, dt * 8);
      if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false);
    }
  }
  enemyAttack(e, t, dt) {
    e.attacking = true;
    let tx = 0, tz = 0;
    if (t.kind === 'player') { tx = this.player.pos.x; tz = this.player.pos.z; if (this.player.dead || Math.hypot(tx - e.pos.x, tz - e.pos.z) > e.def.range + e.def.radius * e.scale + 0.6) { e.target = null; return; } }
    else if (t.kind === 'structure' || t.kind === 'machine') { if (t.ref.dead) { e.target = null; return; } tx = t.ref.x; tz = t.ref.z; }
    else if (t.kind === 'robot') { if (!this.robots.includes(t.ref)) { e.target = null; return; } tx = t.ref.pos.x; tz = t.ref.pos.z; }
    const v = new THREE.Vector3(tx - e.pos.x, 0, tz - e.pos.z); if (v.lengthSq() > 1e-6) e.dir.lerp(v.normalize(), 0.2);
    if ((e.cool -= dt) > 0) return;
    e.cool = 1 / e.def.rate;
    const dmg = e.dmg;
    if (t.kind === 'player') this.hurtPlayer(dmg);
    else if (t.kind === 'core') { this.coreHp -= dmg; this.waveStats.coreHit = true; this.shake = Math.max(this.shake, 0.12); this.burst(e.pos.x * 0.6, 1, e.pos.z * 0.6, 0x3ff0d0, 6, 2); V.flash(this.reactor, true); this.reactorFlash = 0.06; }
    else if (t.kind === 'structure') { if (this.damageStructure(t.ref, dmg)) this.feed(e); }
    else if (t.kind === 'machine') { if (this.damageMachine(t.ref, dmg)) this.feed(e); }
    else if (t.kind === 'robot') { if (this.damageRobot(t.ref, dmg)) this.feed(e); }
  }
  feed(e) {
    if (!e.def.grows || e.eaten >= 6) return;
    e.eaten++; e.maxHp *= 1.15; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25); e.dmg *= 1.1; e.scale *= 1.1; e.mesh.scale.setScalar(e.scale);
    this.burst(e.pos.x, 0.8, e.pos.z, 0xff9a3c, 16, 2);
  }
  damageHatch(h, dmg) {
    h.hp -= dmg; h.flashT = 0.06; V.flash(h.mesh, true);
    if (Math.random() < 0.3) this.burst(h.cx + h.def.nx * 0.4, 0.6, h.cz + h.def.nz * 0.4, 0xffe27a, 3, 2);
    if (h.hp <= 0 && !h.broken) {
      h.broken = true; h.hp = 0; this.waveStats.hatchLost = true; this.shake = 0.5; this.sound.boom();
      this.burst(h.cx, 0.6, h.cz, 0x9fa8b8, 50, 5); this.whisper(`VERA: Ha caído la compuerta: ${h.def.name}.`);
    }
  }
  emp(e) {
    this.ringFx(e.pos.x, 0.5, e.pos.z, 0x49e0d0, 2.8, 0.5);
    for (const s of this.structures) if (!s.dead && Math.hypot(s.x - e.pos.x, s.z - e.pos.z) < 2.8) s.off = 2.5;
    for (const r of this.robots) if (Math.hypot(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < 2.8) r.off = 2.5;
    if (!this.player.dead && Math.hypot(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z) < 2.8) this.hurtPlayer(4);
  }
  heraldVolley(e) {
    const target = this.player.dead ? new THREE.Vector3(0, 0, 0) : this.player.pos, base = Math.atan2(target.x - e.pos.x, target.z - e.pos.z);
    for (let i = -4; i <= 4; i++) { const a = base + i * 0.2; this.shoot(new THREE.Vector3(e.pos.x, 1.2, e.pos.z), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(5), 12 * M.dmgScale(this.save.wave + 1), 'enemy', 0xff6fd8, 4); }
    this.ringFx(e.pos.x, 2.2, e.pos.z, 0xff6fd8, 1.6, 0.3);
  }
  damageStructure(s, dmg) { s.hp -= dmg; s.flashT = 0.07; V.flash(s.mesh, true); if (s.hp <= 0 && !s.dead) { this.killStructure(s); return true; } return false; }
  killStructure(s, silent) {
    s.dead = true; s.hp = 0; s.build = 0; this.scene.remove(s.mesh); if (s.scaf) { this.scene.remove(s.scaf); s.scaf = null; }
    const g = new THREE.Group(); for (let i = 0; i < 5; i++) V.box(g, 0.18 + Math.random() * 0.2, 0.1 + Math.random() * 0.12, 0.18 + Math.random() * 0.2, (Math.random() - 0.5) * 0.6, 0.06, (Math.random() - 0.5) * 0.6, i % 2 ? 0x2b3038 : 0x4a5566).rotation.y = Math.random() * 3;
    g.position.set(s.x, 0, s.z); s.mesh = g; this.scene.add(g); this.fieldsDirty = true;
    if (!silent) { this.burst(s.x, 0.5, s.z, 0xff9a3c, 26, 4); this.shake = Math.max(this.shake, 0.2); this.sound.boom(); if (this.selected?.ref === s) this.openPanel('select'); }
  }
  damageMachine(m, dmg) {
    m.hp -= dmg; m.flashT = 0.07; V.flash(m.mesh, true);
    if (m.hp <= 0 && !m.dead) { m.dead = true; m.hp = 0; m.mesh.rotation.z = 0.2; this.burst(m.x, 0.8, m.z, 0xff9a3c, 40, 4); this.sound.boom(); this.toast(`¡${M.MODULES[m.id].name} averiado! No funcionará hasta que lo repares.`); return true; }
    return false;
  }
  damageRobot(r, dmg) {
    r.hp -= dmg; r.flashT = 0.07; V.flash(r.mesh, true);
    if (r.hp <= 0) { this.scene.remove(r.mesh); this.robots = this.robots.filter(x => x !== r); this.burst(r.pos.x, 0.6, r.pos.z, 0xd5dde6, 24, 3); this.sound.boom(); this.toast(`Has perdido un robot (${M.ROBOTS[r.type].name}).`); if (this.selected?.ref === r) { this.selected = null; this.openPanel(null); } return true; }
    return false;
  }
  hitEnemy(e, dmg, source) {
    if (e.hp <= 0) return;
    e.hp -= dmg; e.flashT = 0.05; e.hitT = 0.8; V.flash(e.mesh, true);
    if (e.hp <= 0) this.killEnemy(e, source);
  }
  killEnemy(e) {
    this.enemies = this.enemies.filter(x => x !== e); this.scene.remove(e.mesh);
    const s = this.save, def = e.def, n = s.wave + 1, scrap = M.killScrap(e.type, n, s, e.elite);
    s.scrap += scrap; s.stats.kills++;
    if (scrap) this.floatText(`+${scrap}`, e.pos.x, 1, e.pos.z, 'scrap');
    const shards = (def.shard >= 1 ? def.shard : (Math.random() < (def.shard || 0) ? 1 : 0)) + (e.elite ? 1 : 0) + (def.boss ? Math.floor(n / 5) : 0);
    if (shards) { s.shards += shards; this.floatText(`+${shards}`, e.pos.x + 0.3, 1.4, e.pos.z, 'shard'); }
    const big = def.boss ? 4 : def.radius > 0.5 ? 2 : 1;
    this.burst(e.pos.x, def.air ? 0.9 : 0.4, e.pos.z, ENEMY_COLOR[e.type], 12 * big, 2.5 * big);
    this.burst(e.pos.x, def.air ? 0.9 : 0.4, e.pos.z, 0xffffff, 3 * big, 2 * big);
    this.sound.kill();
    if (def.boss) { s.stats.bosses++; this.unlock(e.type === 'weaver' ? 'tejedora' : 'heraldo'); this.shake = 1; this.sound.boom(); this.banner(`${def.name.toUpperCase()} HA CAÍDO`, `+${scrap} chatarra · +${shards} esquirlas`); }
    if (this.player.target === e) this.player.target = null;
    this.checkAchievements();
  }
  shoot(from, vel, dmg, source, color, life, extra = {}) {
    const mesh = new THREE.Mesh(V.BOX, V.mat(color, color));
    const big = source === 'enemy' || extra.shell; mesh.scale.set(big ? 0.22 : 0.07, big ? 0.22 : 0.07, big ? 0.22 : 0.42);
    mesh.position.copy(from); mesh.rotation.y = Math.atan2(vel.x, vel.z); this.scene.add(mesh);
    this.bullets.push({ mesh, pos: from.clone(), vel, dmg, source, life, max: life, color, ...extra });
  }
  updateBullets(dt) {
    const keep = [];
    for (const b of this.bullets) {
      b.pos.addScaledVector(b.vel, dt); b.life -= dt;
      if (b.shell) { const k = 1 - b.life / b.max; b.pos.y = 0.6 + Math.sin(k * Math.PI) * 3; }
      b.mesh.position.copy(b.pos);
      let hit = false;
      if (b.shell) {
        if (b.life <= 0) { hit = true; this.ringFx(b.pos.x, 0.2, b.pos.z, 0xffb060, b.splash, 0.3); this.burst(b.pos.x, 0.3, b.pos.z, 0xffb060, 16, 3); for (const e of [...this.enemies]) if (e.state !== 'approach' && e.state !== 'phase' && Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) < b.splash) this.hitEnemy(e, b.dmg, 'turret'); }
      } else {
        const k = M.tileKey(Math.round(b.pos.x), Math.round(b.pos.z)), wall = !this.floor.has(k) && !this.passKeys.has(k);
        if (b.source === 'enemy') {
          const p = this.player;
          if (!p.dead && Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) < 0.45) { this.hurtPlayer(b.dmg); hit = true; }
          for (const r of this.robots) if (!hit && Math.hypot(r.pos.x - b.pos.x, r.pos.z - b.pos.z) < 0.45) { this.damageRobot(r, b.dmg); hit = true; }
          for (const s of this.structures) if (!hit && !s.dead && Math.abs(s.x - b.pos.x) < 0.5 && Math.abs(s.z - b.pos.z) < 0.5) { this.damageStructure(s, b.dmg); hit = true; }
          if (!hit && M.isCoreTile(Math.round(b.pos.x), Math.round(b.pos.z))) { this.coreHp -= b.dmg; this.waveStats.coreHit = true; hit = true; }
          if (!hit && wall && b.life < b.max - 0.4) hit = true;
        } else {
          for (const e of this.enemies) { if (e.state === 'approach' || e.state === 'phase') continue; if (Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) < e.def.radius * e.scale + 0.15) { this.hitEnemy(e, b.dmg, b.source); hit = true; break; } }
          if (!hit && wall && this.floor.has(M.tileKey(Math.round(b.pos.x - b.vel.x * 0.04), Math.round(b.pos.z - b.vel.z * 0.04)))) hit = true;
        }
      }
      if (hit || b.life <= 0) { this.scene.remove(b.mesh); if (hit && !b.shell) this.burst(b.pos.x, b.pos.y, b.pos.z, b.color, 3, 1.5); }
      else keep.push(b);
    }
    this.bullets = keep;
  }
  updateStructures(dt) {
    for (const s of this.structures) {
      if (s.dead) continue;
      if (s.flashT > 0 && (s.flashT -= dt) <= 0) V.flash(s.mesh, false);
      if (s.build > 0) {
        s.build -= dt;
        if (s.build <= 0) { s.build = 0; if (s.scaf) { this.scene.remove(s.scaf); s.scaf = null; } this.burst(s.x, 0.6, s.z, 0x55f0ff, 10, 2); }
        continue;
      }
      s.fired = Math.max(0, s.fired - dt);
      if (s.type === 'wall') continue;
      if (s.off > 0) { s.off -= dt; if (Math.random() < dt * 8) this.burst(s.x, 0.9, s.z, 0x49e0d0, 1, 1); continue; }
      const st = M.structureStats(s.type, s.lvl, this.save.research), from = { x: s.x, z: s.z };
      const target = this.nearestEnemy(from, st.range, st.minRange ? e => Math.hypot(e.pos.x - s.x, e.pos.z - s.z) > st.minRange : null);
      const head = s.mesh.userData.parts.head;
      if (target && head) { const want = Math.atan2(target.pos.x - s.x, target.pos.z - s.z); let diff = want - s.aim; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); s.aim += diff * Math.min(1, dt * 12); head.rotation.y = s.aim; }
      if ((s.cool -= dt) > 0 || !target) continue;
      s.cool = 1 / st.rate; s.fired = 0.08;
      if (s.type === 'pulse') {
        const f = new THREE.Vector3(s.x + Math.sin(s.aim) * 0.5, 0.6, s.z + Math.cos(s.aim) * 0.5), v = new THREE.Vector3(target.pos.x - f.x, 0, target.pos.z - f.z).normalize().multiplyScalar(18);
        this.shoot(f, v, st.dmg, 'turret', 0x55f0ff, 0.5);
      } else if (s.type === 'flame') {
        for (const e of [...this.enemies]) { if (!this.targetable(e, from, st.range)) continue; const a = Math.atan2(e.pos.x - s.x, e.pos.z - s.z) - s.aim; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < st.cone) this.hitEnemy(e, st.dmg, 'turret'); }
        for (let i = 0; i < 3; i++) { const id = this.pNext = (this.pNext + 1) % this.pN, q = this.pData[id], a = s.aim + (Math.random() - 0.5) * st.cone * 1.6, sp = 4 + Math.random() * 2; Object.assign(q, { x: s.x + Math.sin(s.aim) * 0.5, y: 0.55, z: s.z + Math.cos(s.aim) * 0.5, vx: Math.sin(a) * sp, vy: 0.4, vz: Math.cos(a) * sp, life: st.range / sp, s: 0.14, g: 0 }); q.max = q.life; this.parts.setColorAt(id, this.tmpColor.set(Math.random() < 0.5 ? 0xff8a2a : 0xffd060)); }
        this.parts.instanceColor.needsUpdate = true;
      } else if (s.type === 'arc') {
        const hitList = [target]; let cur = target;
        while (hitList.length < st.chain) { let next = null, nd = 2.6; for (const e of this.enemies) { if (hitList.includes(e) || !this.targetable(e, cur.pos, nd)) continue; nd = cur.pos.distanceTo(e.pos); next = e; } if (!next) break; hitList.push(next); cur = next; }
        this.lightning([new THREE.Vector3(s.x, 1.0, s.z), ...hitList.map(e => new THREE.Vector3(e.pos.x, e.def.air ? 0.9 : 0.4, e.pos.z))], 0xd9ccff);
        hitList.forEach(e => this.hitEnemy(e, st.dmg, 'turret'));
        this.flashLight.position.set(s.x, 1.2, s.z); this.flashLight.intensity = 8; this.flashLight.color.set(0xb7a6ff);
      } else if (s.type === 'cryo') {
        this.ringFx(s.x, 0.3, s.z, 0xaee9ff, st.range, 0.35);
        for (const e of [...this.enemies]) if (this.targetable(e, from, st.range)) { e.slow = 1.3; this.hitEnemy(e, st.dmg, 'turret'); }
      } else if (s.type === 'mortar') {
        const dx = target.pos.x - s.x, dz = target.pos.z - s.z, flight = 1.1;
        this.shoot(new THREE.Vector3(s.x, 0.8, s.z), new THREE.Vector3(dx / flight, 0, dz / flight), st.dmg, 'turret', 0xffb060, flight, { shell: true, splash: st.splash });
        this.burst(s.x, 1, s.z, 0x8a96a6, 6, 1.5);
      }
    }
    for (const m of this.machines) if (m.flashT > 0 && (m.flashT -= dt) <= 0) V.flash(m.mesh, false);
    for (const h of this.hatches.values()) if (h.flashT > 0 && (h.flashT -= dt) <= 0) V.flash(h.mesh, false);
  }
  robotGoalStep(r, goal) {
    const gx = Math.round(goal.x), gz = Math.round(goal.z), key = M.tileKey(gx, gz);
    let field = this.robotPaths.get(key);
    if (!field) {
      field = new Map(); const q = [];
      if (this.walkable(gx, gz)) { field.set(key, 0); q.push([gx, gz]); }
      for (let i = 0; i < q.length; i++) { const [x, z] = q[i], d = field.get(M.tileKey(x, z)); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = M.tileKey(x + dx, z + dz); if (field.has(k) || !this.walkable(x + dx, z + dz)) continue; field.set(k, d + 1); q.push([x + dx, z + dz]); } }
      if (this.robotPaths.size > 60) this.robotPaths.clear();
      this.robotPaths.set(key, field);
    }
    const tx = Math.round(r.pos.x), tz = Math.round(r.pos.z), here = field.get(M.tileKey(tx, tz));
    if (here === undefined || here <= 1) return goal;
    let best = null, bd = here;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const d = field.get(M.tileKey(tx + dx, tz + dz)); if (d === undefined) continue;
      if (dx && dz && (field.get(M.tileKey(tx + dx, tz)) === undefined || field.get(M.tileKey(tx, tz + dz)) === undefined)) continue;
      if (d < bd) { bd = d; best = { x: tx + dx, z: tz + dz }; }
    }
    return best || goal;
  }
  repairTargets() {
    const out = [];
    for (const s of this.structures) if (!s.dead && !s.build && s.hp < s.maxHp) out.push({ x: s.x, z: s.z, ref: s, heal: a => { s.hp = Math.min(s.maxHp, s.hp + a); } });
    for (const m of this.machines) if (!m.dead && m.hp < m.maxHp) out.push({ x: m.x, z: m.z, ref: m, heal: a => { m.hp = Math.min(m.maxHp, m.hp + a); } });
    for (const h of this.hatches.values()) if (!h.broken && h.hp < h.maxHp) out.push({ x: h.cx - h.def.nx, z: h.cz - h.def.nz, ref: h, heal: a => { h.hp = Math.min(h.maxHp, h.hp + a); } });
    for (const r of this.robots) if (r.hp < r.maxHp) out.push({ x: r.pos.x, z: r.pos.z, ref: r, heal: a => { r.hp = Math.min(r.maxHp, r.hp + a); } });
    if (this.coreHp < this.coreMax) out.push({ x: 0, z: 2.3, ref: this.reactor, heal: a => { this.coreHp = Math.min(this.coreMax, this.coreHp + a); } });
    return out;
  }
  updateRobots(dt) {
    const p = this.player, list = this.robots, followers = list.filter(r => r.mode === 'follow');
    const repairs = list.some(r => r.type === 'mechanic') ? this.repairTargets() : [];
    for (const r of [...list]) {
      if (r.flashT > 0 && (r.flashT -= dt) <= 0) V.flash(r.mesh, false);
      const def = M.ROBOTS[r.type], st = M.robotStats(r.type, this.save.research);
      r.muzzleT -= dt; r.working = false; r.attacking = false;
      if (r.off > 0) { r.off -= dt; r.moving = false; if (Math.random() < dt * 8) this.burst(r.pos.x, 0.8, r.pos.z, 0x49e0d0, 1, 1); continue; }
      // Following: a slot round the player. If it falls too far behind, it stays guarding where it is.
      if (r.mode === 'follow') {
        if (p.dead) r.post = { x: r.pos.x, z: r.pos.z };
        else {
          const i = followers.indexOf(r), a = p.yaw + Math.PI + (i - (followers.length - 1) / 2) * 0.7;
          r.post = { x: p.pos.x + Math.sin(a) * 1.4, z: p.pos.z + Math.cos(a) * 1.4 };
          if (Math.hypot(p.pos.x - r.pos.x, p.pos.z - r.pos.z) > 12) { r.mode = 'guard'; r.post = { x: r.pos.x, z: r.pos.z }; this.toast(`${def.name} se ha quedado atrás vigilando.`); }
        }
      }
      let goal = r.post;
      if (r.type === 'mechanic') {
        // Repair whatever is closest to you; stay on it until it is whole or something else gets closer to you.
        const anchor = p.dead ? r.pos : p.pos, dist = t => Math.hypot(t.x - anchor.x, t.z - anchor.z);
        let best = (r.repair && repairs.find(t => t.ref === r.repair.ref)) || null;
        for (const t of repairs) if (t.ref !== r && (!best || dist(t) < dist(best) - 1)) best = t;
        r.repair = best;
        if (best) {
          goal = { x: best.x, z: best.z };
          if (Math.hypot(best.x - r.pos.x, best.z - r.pos.z) < def.range + (best.ref === this.reactor ? 1.2 : 0.6)) { best.heal(st.heal * dt); r.working = true; goal = null; r.dir = new THREE.Vector3(best.x - r.pos.x, 0, best.z - r.pos.z).normalize(); if (Math.random() < dt * 14) this.burst(lerp(r.pos.x, best.x, 0.7), 0.6, lerp(r.pos.z, best.z, 0.7), 0x6dff9c, 1, 0.8); }
        }
      } else {
        const enemy = this.nearestEnemy(r.pos, r.type === 'bastion' ? 3.5 : def.range);
        if (enemy) {
          const d = Math.hypot(enemy.pos.x - r.pos.x, enemy.pos.z - r.pos.z);
          r.dir = new THREE.Vector3(enemy.pos.x - r.pos.x, 0, enemy.pos.z - r.pos.z).normalize();
          if (r.type === 'bastion') {
            if (d > def.range && Math.hypot(enemy.pos.x - r.post.x, enemy.pos.z - r.post.z) < 4.5) goal = enemy.pos;
            else if (d <= def.range) { goal = null; r.attacking = true; if ((r.cool -= dt) <= 0) { r.cool = 1 / def.rate; this.hitEnemy(enemy, st.dmg, 'robot'); this.ringFx(enemy.pos.x, 0.3, enemy.pos.z, 0xff9a3c, 0.8, 0.2); } }
          } else if ((r.cool -= dt) <= 0) {
            r.cool = 1 / def.rate; r.muzzleT = 0.05;
            this.shoot(new THREE.Vector3(r.pos.x + r.dir.x * 0.4, 0.55, r.pos.z + r.dir.z * 0.4), r.dir.clone().multiplyScalar(18), st.dmg, 'robot', 0xffd060, 0.45);
          }
        }
      }
      r.moving = false;
      if (goal && Math.hypot(goal.x - r.pos.x, goal.z - r.pos.z) > 0.25) {
        const step = this.robotGoalStep(r, goal), v = new THREE.Vector3(step.x - r.pos.x, 0, step.z - r.pos.z), len = v.length();
        if (len > 0.01) {
          v.multiplyScalar(Math.min(len, def.speed * dt) / len);
          for (const o of list) { if (o === r) continue; const dx = r.pos.x - o.pos.x, dz = r.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.36 && d2 > 1e-6) { const d = Math.sqrt(d2); v.x += (dx / d) * (0.6 - d) * 0.2; v.z += (dz / d) * (0.6 - d) * 0.2; } }
          const nx = r.pos.x + v.x, nz = r.pos.z + v.z;
          if (!this.solidAround(nx, r.pos.z, 0.2)) r.pos.x = nx; if (!this.solidAround(r.pos.x, nz, 0.2)) r.pos.z = nz;
          r.moving = true;
          if (!r.attacking && !(r.type === 'soldier' && this.nearestEnemy(r.pos, def.range))) r.dir = v.normalize();
        }
      }
    }
  }

  // ---------------- Effects ----------------
  burst(x, y, z, color, n, speed = 2) {
    const c = this.tmpColor.set(color);
    for (let i = 0; i < n; i++) {
      const id = this.pNext = (this.pNext + 1) % this.pN, p = this.pData[id];
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (0.3 + Math.random() * 0.7);
      Object.assign(p, { x, y, z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * s, vy: Math.abs(u) * s * 0.8 + 0.5, vz: Math.sin(a) * Math.sqrt(1 - u * u) * s, life: 0.4 + Math.random() * 0.5, s: 0.05 + Math.random() * 0.08, g: 1 });
      p.max = p.life; this.parts.setColorAt(id, c);
    }
    this.parts.instanceColor.needsUpdate = true;
  }
  ringFx(x, y, z, color, radius, life) {
    const obj = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    obj.rotation.x = -Math.PI / 2; obj.position.set(x, y, z); this.scene.add(obj);
    this.effects.push({ obj, life, max: life, kind: 'ring', radius });
  }
  lightning(points, color) {
    const pts = [];
    for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1]; for (let k = 0; k < 5; k++) { const q = a.clone().lerp(b, k / 5); if (k) q.add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)); pts.push(q); } }
    pts.push(points[points.length - 1]);
    const obj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true }));
    this.scene.add(obj); this.effects.push({ obj, life: 0.14, max: 0.14, kind: 'line' });
  }
  floatText(text, x, y, z, kind) {
    if (this.floaters.length > 60) return;
    const el = document.createElement('div'); el.className = `dv-float ${kind}`; el.innerHTML = `${esc(text)}${kind === 'shard' ? ICON.shard : ICON.scrap}`; this.worldLayer.append(el);
    this.floaters.push({ el, pos: new THREE.Vector3(x, y, z), life: 1 });
  }
  project(pos) { const v = pos.clone().project(this.camera); return [(v.x + 1) / 2 * this.viewW, (1 - v.y) / 2 * this.viewH]; }
  visuals(dt) {
    const t = this.animT, p = this.player, wave = this.phase === 'wave';
    // Horror lighting: dark rooms, red emergency lights and a flickering ceiling during waves.
    this.dark = lerp(this.dark, wave ? 1 : 0, dt * 1.5);
    const flicker = wave && Math.random() < 0.03 ? 0.4 : 1;
    this.hemi.intensity = lerp(1.3, 0.3, this.dark) * flicker; this.sun.intensity = lerp(2.0, 0.45, this.dark);
    this.redLights.forEach((l, i) => { l.intensity = this.dark * (10 + Math.sin(t * 2.6 + i * 2) * 7); });
    this.flashlight.intensity = p.dead ? 0 : lerp(4, 70, this.dark);
    this.flashlight.position.set(p.pos.x, 1.2, p.pos.z); this.flashlight.target.position.set(p.pos.x + Math.sin(p.yaw) * 5, 0, p.pos.z + Math.cos(p.yaw) * 5);
    this.camTarget.lerp(p.pos, Math.min(1, dt * 5));
    const sx = (Math.random() - 0.5) * this.shake, sz = (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 2.5);
    this.camera.position.set(this.camTarget.x + sx, 17, this.camTarget.z + 16 + sz); this.camera.lookAt(this.camTarget.x + sx, 0, this.camTarget.z + sz);
    this.sun.position.set(this.camTarget.x - 9, 20, this.camTarget.z + 6); this.sun.target.position.set(this.camTarget.x, 0, this.camTarget.z);
    this.space.position.set(this.camTarget.x * 0.6, 0, this.camTarget.z * 0.6); this.space.rotation.y = t * 0.004;
    this.dust.position.set(this.camTarget.x * 0.3 + Math.sin(t * 0.05) * 3, 0, this.camTarget.z * 0.3 + (t * 0.15) % 40);
    this.playerLight.position.set(p.pos.x, 1.6, p.pos.z);
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 60);
    this.coreLight.intensity = 22 + Math.sin(t * 4) * 6 * (2 - this.coreHp / (this.coreMax || 1));
    V.animateMarine(p.mesh, t, p.moving, p.firing);
    if (p.flashT > 0) { V.flash(p.mesh, true); if ((p.flashT -= dt) <= 0) V.flash(p.mesh, false); }
    V.animateReactor(this.reactor, t, this.coreHp / (this.coreMax || 1));
    if (this.reactorFlash > 0 && (this.reactorFlash -= dt) <= 0) V.flash(this.reactor, false);
    for (const e of this.enemies) {
      e.mesh.position.set(e.pos.x, 0, e.pos.z);
      if (e.dir.lengthSq() > 0.0001) { const want = Math.atan2(e.dir.x, e.dir.z); let diff = want - e.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); e.mesh.rotation.y += diff * Math.min(1, dt * 10); }
      if (e.type === 'herald') e.mesh.userData.parts.pupil.position.x = clamp((p.pos.x - e.pos.x) * 0.03, -0.18, 0.18);
      V.animateEnemy(e.mesh, e.type, t, e);
      if (e.slow > 0 && Math.random() < dt * 6) this.burst(e.pos.x, 0.6, e.pos.z, 0xaee9ff, 1, 0.5);
    }
    for (const s of this.structures) {
      if (s.dead) continue;
      V.animateStructure(s.mesh, s.type, t, s);
      if (s.build > 0) { const k = 1 - s.build / s.buildMax; s.mesh.scale.setScalar(0.35 + 0.65 * ease(k)); if (Math.random() < dt * 10) this.burst(s.x + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.8, s.z + (Math.random() - 0.5) * 0.8, 0xffe27a, 1, 1); }
      else if (s.mesh.scale.x !== 1) s.mesh.scale.setScalar(1);
    }
    for (const m of this.machines) V.animateMachine(m.mesh, m.id, t, m.dead);
    for (const r of this.robots) {
      r.mesh.position.set(r.pos.x, 0, r.pos.z);
      const want = Math.atan2(r.dir.x, r.dir.z); let diff = want - r.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); r.mesh.rotation.y += diff * Math.min(1, dt * 10);
      V.animateRobot(r.mesh, r.type, t, r);
    }
    for (const h of this.hatches.values()) {
      V.setHatchState(h.mesh, h.hp / h.maxHp, h.broken, t);
      const alarm = (this.phase === 'build' && h.warn) || (wave && (h.broken || h.hp < h.maxHp));
      h.mesh.userData.parts.light.material = alarm && Math.sin(t * 8) > 0 ? V.ALARM_ON : V.ALARM_OFF;
      if (h.broken && wave && Math.random() < dt * 6) this.burst(h.cx, 0.8, h.cz, 0xffe27a, 1, 1.5);
    }
    for (const h of this.holos || []) { h.edges.material.opacity = h.state === 'available' ? 0.5 + Math.sin(t * 3) * 0.25 : 0.18; h.plane.material.opacity = h.state === 'available' ? 0.05 + Math.sin(t * 3) * 0.03 : 0.02; }
    if (this.dockAnim) {
      const da = this.dockAnim; da.t = Math.min(1, da.t + dt / 1.6);
      for (const id of da.ids) this.areaGroups[id]?.position.copy(da.from).multiplyScalar(1 - ease(da.t));
      if (da.t >= 1) { const m = this.machines.find(m => m.id === da.mod); if (m) { m.mesh.visible = true; this.burst(m.x, 0.5, m.z, 0xffe27a, 40, 4); } this.shake = 0.4; this.dockAnim = null; }
    }
    // Ghost and cursor tip while building or moving.
    const placing = this.tool || this.moving;
    if (placing && this.mouse.inside && this.playing()) {
      const tile = this.hoverTile();
      if (tile) {
        this.ghost.visible = true; this.ghost.position.set(tile.x, 0, tile.z);
        const problem = this.moving ? (this.placeable(tile, this.moving) ? '' : 'Aquí no se puede colocar') : this.placeProblem(tile), col = problem ? 0xff4a4a : 0x55f0ff;
        this.ghostBox.material = V.mat(col, col, 0.5); this.ghostRing.material.color.set(col);
        const d = M.STRUCTURES[this.moving ? this.moving.type : this.tool];
        const tip = `<b>${esc(d.name)}</b>${this.moving ? '<span>Mover: gratis</span>' : `<span>${cost(d.cost, 0, d.power)}</span>`}${problem ? `<em>${problem}</em>` : ''}`;
        if (this.el.tip.innerHTML !== tip) this.el.tip.innerHTML = tip;
        this.el.tip.hidden = false; this.el.tip.style.transform = `translate(${this.mouse.cx + 18}px, ${this.mouse.cy + 14}px)`;
      }
    } else { this.ghost.visible = false; this.el.tip.hidden = true; }
    const sel = this.selected; let sp = null;
    if (sel?.kind === 'structure' || sel?.kind === 'machine' || sel?.kind === 'hole') sp = sel.ref; else if (sel?.kind === 'hatch') sp = { x: sel.ref.cx - sel.ref.def.nx, z: sel.ref.cz - sel.ref.def.nz }; else if (sel?.kind === 'reactor') sp = { x: 0, z: 0 };
    this.selRing.visible = Boolean(sp); if (sp) { this.selRing.position.set(sp.x, 0.04, sp.z); this.selRing.rotation.z = t; this.selRing.scale.setScalar(sel.kind === 'reactor' ? 3 : 1); }
    const rob = sel?.kind === 'robot' ? sel.ref : null; this.postMark.visible = Boolean(rob && rob.mode === 'guard'); if (this.postMark.visible) { this.postMark.position.set(rob.post.x, 0.05, rob.post.z); this.postMark.rotation.z = t * 2; }
    // Particles.
    const dm = this.dummy;
    for (let i = 0; i < this.pN; i++) {
      const q = this.pData[i]; if (q.life <= 0) { if (q.max) { q.max = 0; dm.scale.setScalar(0); dm.position.set(0, -50, 0); dm.updateMatrix(); this.parts.setMatrixAt(i, dm.matrix); } continue; }
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy -= dt * 3 * q.g; q.vx *= 0.97; q.vz *= 0.97; if (q.y < 0.03) { q.y = 0.03; q.vy *= -0.3; }
      dm.position.set(q.x, q.y, q.z); dm.scale.setScalar(q.s * Math.max(0, q.life / q.max)); dm.rotation.set(q.x * 3, q.z * 3, 0); dm.updateMatrix(); this.parts.setMatrixAt(i, dm.matrix);
    }
    this.parts.instanceMatrix.needsUpdate = true;
    for (const fx of this.effects) { fx.life -= dt; const k = 1 - fx.life / fx.max; if (fx.kind === 'ring') { fx.obj.scale.setScalar(0.2 + k * fx.radius); fx.obj.material.opacity = 0.8 * (1 - k); } else fx.obj.material.opacity = fx.life / fx.max; if (fx.life <= 0) { this.scene.remove(fx.obj); fx.obj.geometry.dispose(); fx.obj.material.dispose(); } }
    this.effects = this.effects.filter(fx => fx.life > 0);
    for (const l of this.labels) { const [x, y] = this.project(l.pos); l.el.style.transform = `translate(${x}px, ${y}px)`; }
    for (const f of this.floaters) { f.life -= dt; f.pos.y += dt * 0.9; const [x, y] = this.project(f.pos); f.el.style.transform = `translate(${x}px, ${y}px)`; f.el.style.opacity = Math.min(1, f.life * 2); if (f.life <= 0) f.el.remove(); }
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.drawBars();
  }
  drawBars() {
    if (!this.barPool) this.barPool = [];
    const items = [];
    for (const e of this.enemies) if (!e.def.boss && e.hp < e.maxHp && e.vis > 0.5) items.push([e.pos, e.def.air ? 1.5 : 1.1, e.hp / e.maxHp, e.elite ? 'foe elite' : 'foe']);
    for (const s of this.structures) { if (s.dead) continue; if (s.build > 0) items.push([{ x: s.x, z: s.z }, 1.3, 1 - s.build / s.buildMax, 'build']); else if (s.hp < s.maxHp) items.push([{ x: s.x, z: s.z }, 1.2, s.hp / s.maxHp, s.off > 0 ? 'off' : 'own']); }
    for (const m of this.machines) if (!m.dead && m.hp < m.maxHp) items.push([{ x: m.x, z: m.z }, 1.6, m.hp / m.maxHp, 'own']);
    for (const r of this.robots) if (r.hp < r.maxHp) items.push([r.pos, 1.3, r.hp / r.maxHp, 'own']);
    for (const h of this.hatches.values()) if (!h.broken && h.hp < h.maxHp) items.push([{ x: h.cx, z: h.cz }, 1.6, h.hp / h.maxHp, 'door']);
    while (this.barPool.length < items.length) { const el = document.createElement('div'); el.className = 'dv-hpbar'; el.innerHTML = '<i></i>'; this.worldLayer.append(el); this.barPool.push(el); }
    const v = new THREE.Vector3();
    this.barPool.forEach((el, i) => {
      const it = items[i]; if (!it) { if (!el.hidden) el.hidden = true; return; }
      el.hidden = false; const [x, y] = this.project(v.set(it[0].x, it[1], it[0].z));
      el.style.transform = `translate(${x}px, ${y}px)`; const cls = `dv-hpbar ${it[3]}`; if (el.className !== cls) el.className = cls; el.firstChild.style.width = `${Math.max(0, it[2]) * 100}%`;
    });
  }
}
