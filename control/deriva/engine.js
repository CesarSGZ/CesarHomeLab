// DERIVA — story mode engine. Three.js rendered at low resolution (pixel art in 3D), HTML HUD on top.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const ENEMY_COLOR = { moth: 0xb07aff, brood: 0xff7ad6, roller: 0x6ff3ff, jelly: 0x49e0d0, glutton: 0xff9a3c, weaver: 0xff4fd8, herald: 0x9ff6ff };
const PLAYER = { hp: 100, speed: 4.3, dmg: 5, rate: 7, dashSpeed: 13, dashTime: 0.18, dashCool: 2, respawn: 4 };
const PANEL_KEYS = { t: 'taller', l: 'lab', m: 'modules', o: 'logros' };
const CONTROLS = [['WASD', 'moverte'], ['Ratón', 'apuntar'], ['Clic', 'disparar / construir'], ['Espacio', 'esquivar'], ['1-4', 'elegir torreta'],
  ['Clic dcho.', 'seleccionar / cancelar'], ['T · L · M · O', 'taller, laboratorio, módulos, logros'], ['Enter', 'siguiente oleada'], ['X', 'velocidad x2'],
  ['F', 'pantalla completa'], ['Rueda', 'zoom'], ['Esc', 'pausa']];

export function mount(root, options) { return new Game(root, options); }

class Game {
  constructor(root, { api, user }) {
    this.root = root; this.api = api; this.user = user; this.name = user?.username || 'Marine';
    this.version = 0; this.save = M.newSave(); this.phase = 'loading'; this.paused = false; this.active = true;
    this.time = 0; this.animT = 0; this.speed = 1; this.zoom = 14; this.px = 3; this.tool = null; this.selected = null; this.panel = null;
    this.keys = new Set(); this.mouse = { x: 0, y: 0, down: false, inside: false }; this.aim = new THREE.Vector3();
    this.enemies = []; this.bullets = []; this.structures = []; this.machines = []; this.drones = []; this.effects = []; this.floaters = [];
    this.windows = new Map(); this.labels = []; this.dialogQueue = []; this.shake = 0; this.saveTimer = 0; this.lastSaved = Date.now();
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
        <div class="dv-tl"><small>CAPÍTULO 1 · LO QUE CANTA EN EL CRISTAL</small><strong data-wave>OLEADA 0/10</strong><span data-status></span></div>
        <div class="dv-tr"><span class="dv-res dv-scrap" title="Chatarra: para construir"><i></i><b data-scrap>0</b></span><span class="dv-res dv-shard" title="Esquirlas: para investigar"><i></i><b data-shards>0</b></span>
          <button type="button" data-act="speed" title="Velocidad (X)">x1</button><button type="button" data-act="fullscreen" title="Pantalla completa (F)">⛶</button><button type="button" data-act="menu" title="Pausa (Esc)">❚❚</button></div>
        <div class="dv-boss" data-boss hidden><label></label><div><i></i></div></div>
        <div class="dv-bars"><div class="dv-bar dv-hp"><label>${esc(this.name)}</label><div><i data-hp></i></div></div>
          <div class="dv-bar dv-core"><label>NÚCLEO</label><div><i data-core></i></div></div><div class="dv-dash" data-dash>ESQUIVA</div></div>
        <div class="dv-tools" data-tools></div>
        <div class="dv-next" data-next></div>
        <aside class="dv-panel" data-panel hidden></aside>
        <div class="dv-dialog" data-dialog hidden><canvas class="dv-portrait" width="16" height="16"></canvas><div><b></b><p></p><small>Clic o Espacio para seguir</small></div></div>
        <div class="dv-toasts" data-toasts></div>
        <div class="dv-banner" data-banner></div>
        <div class="dv-down" data-down hidden></div>
        <div class="dv-overlay" data-overlay></div>
      </div></div>`;
    const q = s => this.root.querySelector(s);
    this.stage = q('.dv-stage'); this.canvas = q('.dv-canvas'); this.worldLayer = q('.dv-world');
    this.el = { wave: q('[data-wave]'), status: q('[data-status]'), scrap: q('[data-scrap]'), shards: q('[data-shards]'), hp: q('[data-hp]'), core: q('[data-core]'),
      dash: q('[data-dash]'), tools: q('[data-tools]'), next: q('[data-next]'), panel: q('[data-panel]'), dialog: q('[data-dialog]'), toasts: q('[data-toasts]'),
      banner: q('[data-banner]'), overlay: q('[data-overlay]'), boss: q('[data-boss]'), down: q('[data-down]'), speed: q('[data-act="speed"]') };
    this.portrait = q('.dv-portrait').getContext('2d');
    this.stage.addEventListener('click', e => this.onClick(e));
    this.overlay('<div class="dv-card"><h1>DERIVA</h1><p>Conectando con la estación…</p></div>');
  }
  overlay(html) { this.el.overlay.innerHTML = html || ''; this.el.overlay.hidden = !html; }

  // ---------------- Three.js ----------------
  setupThree() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x03050b);
    this.camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 400);
    this.camTarget = new THREE.Vector3(0, 0, 2);
    scene.add(new THREE.HemisphereLight(0x9fb4ff, 0x20142a, 1.6));
    const sun = this.sun = new THREE.DirectionalLight(0xffe2c4, 2.4);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
    sun.shadow.bias = -0.002; scene.add(sun, sun.target);
    this.coreLight = new THREE.PointLight(0x3ff0d0, 30, 12, 1.6); this.coreLight.position.set(0, 2.2, 0); scene.add(this.coreLight);
    this.playerLight = new THREE.PointLight(0xa8e6ff, 10, 6, 1.8); scene.add(this.playerLight);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 6, 1.8); scene.add(this.flashLight);
    this.buildSpace();
    this.raycaster = new THREE.Raycaster(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    // Particles: one instanced mesh of tiny cubes.
    const N = this.pN = 900;
    this.parts = new THREE.InstancedMesh(V.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    this.parts.frustumCulled = false; this.pData = Array.from({ length: N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.1 }));
    this.pNext = 0; this.dummy = new THREE.Object3D(); this.tmpColor = new THREE.Color();
    for (let i = 0; i < N; i++) { this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.parts.setMatrixAt(i, this.dummy.matrix); this.parts.setColorAt(i, this.tmpColor.set(0xffffff)); }
    scene.add(this.parts);
    // Player
    this.player = { pos: new THREE.Vector3(0, 0, 2.6), hp: PLAYER.hp, dead: 0, dashT: 0, dashCool: 0, dashDir: new THREE.Vector3(), fireCool: 0, hurt: 0, mesh: V.marine(), moving: false, firing: false, flashT: 0 };
    scene.add(this.player.mesh);
    this.reactor = V.reactor(); scene.add(this.reactor);
    this.ghost = new THREE.Group(); scene.add(this.ghost); this.ghost.visible = false;
    this.ghostBox = V.box(this.ghost, 0.9, 0.1, 0.9, 0, 0.06, 0, 0x55f0ff, 0x2fb8d8, 0.5);
    this.ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48), new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    this.ghostRing.rotation.x = -Math.PI / 2; this.ghostRing.position.y = 0.03; this.ghost.add(this.ghostRing);
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.65, 24), new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    this.selRing.rotation.x = -Math.PI / 2; this.selRing.position.y = 0.04; this.selRing.visible = false; scene.add(this.selRing);
    new ResizeObserver(() => this.resize()).observe(this.stage);
    this.resize();
  }
  buildSpace() {
    const stars = new THREE.BufferGeometry(), n = 2200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 260; pos[i * 3 + 1] = -30 - Math.random() * 30; pos[i * 3 + 2] = (Math.random() - 0.5) * 260;
      c.setHSL(0.55 + Math.random() * 0.2, 0.5, 0.5 + Math.random() * 0.5); col.set([c.r, c.g, c.b], i * 3);
    }
    stars.setAttribute('position', new THREE.BufferAttribute(pos, 3)); stars.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.space = new THREE.Group();
    this.space.add(new THREE.Points(stars, new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, vertexColors: true })));
    // Tántalo, the dead gas giant, with banded faces.
    const geo = new THREE.IcosahedronGeometry(38, 3), pc = [], p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 38, band = Math.sin(y * 9) * 0.5 + 0.5; c.setRGB(lerp(0.22, 0.42, band), lerp(0.12, 0.24, band), lerp(0.28, 0.38, band)); pc.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    const planet = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    planet.position.set(55, -85, 30); this.planet = planet; this.space.add(planet);
    const ring = new THREE.Mesh(new THREE.RingGeometry(46, 62, 64, 1), new THREE.MeshBasicMaterial({ color: 0x8a6fb0, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    ring.position.copy(planet.position); ring.rotation.x = -1.2; ring.rotation.y = 0.3; this.space.add(ring);
    const dust = new THREE.BufferGeometry(), dp = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) dp.set([(Math.random() - 0.5) * 80, -2 - Math.random() * 6, (Math.random() - 0.5) * 80], i * 3);
    dust.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(dust, new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, color: 0x6a7aa8 }));
    this.scene.add(this.space, this.dust);
  }
  resize() {
    const w = Math.max(1, this.stage.clientWidth), h = Math.max(1, this.stage.clientHeight);
    this.renderer.setSize(Math.ceil(w / this.px), Math.ceil(h / this.px), false);
    this.aspect = w / h; this.viewW = w; this.viewH = h; this.updateCamera();
  }
  updateCamera() {
    const hh = this.zoom / 2, c = this.camera;
    c.left = -hh * this.aspect; c.right = hh * this.aspect; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
  }

  // ---------------- Input ----------------
  bindInput() {
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
    window.addEventListener('keydown', e => {
      if (!this.active || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
      if (this.el.dialog.hidden === false && (k === ' ' || k === 'enter')) { this.advanceDialog(); return; }
      this.keys.add(k);
      if (k === 'escape') { if (this.tool) this.setTool(null); else if (this.panel) this.openPanel(null); else this.togglePause(); }
      if (!this.playing()) return;
      if (['1', '2', '3', '4'].includes(k)) { const type = Object.keys(M.STRUCTURES).find(t => M.STRUCTURES[t].key === k); this.setTool(this.tool === type ? null : type); }
      if (PANEL_KEYS[k]) this.openPanel(this.panel === PANEL_KEYS[k] ? null : PANEL_KEYS[k]);
      if (k === 'enter' && this.phase === 'build') this.startWave();
      if (k === 'x') this.toggleSpeed();
      if (k === 'f') this.toggleFullscreen();
      if (k === ' ') this.dash();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; if (this.phase === 'wave' && this.active) this.togglePause(true); });
    const move = e => { const r = this.canvas.getBoundingClientRect(); this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1; this.mouse.cx = e.clientX - r.left; this.mouse.cy = e.clientY - r.top; };
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerenter', () => { this.mouse.inside = true; });
    this.canvas.addEventListener('pointerleave', () => { this.mouse.inside = false; });
    this.canvas.addEventListener('pointerdown', e => {
      move(e); this.stage.focus({ preventScroll: true });
      if (!this.playing()) return;
      if (e.button === 2) { this.rightClick(); return; }
      if (e.button !== 0) return;
      if (this.tool) { this.place(); return; }
      const hit = this.thingAt(this.hoverTile());
      if (hit && this.phase === 'build') { this.select(hit); return; }
      const holo = this.holoAt(this.hoverTile());
      if (holo && this.phase === 'build') { this.openPanel('modules'); return; }
      this.mouse.down = true;
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom + Math.sign(e.deltaY) * 1.2, 8, 22); this.updateCamera(); }, { passive: false });
    document.addEventListener('fullscreenchange', () => { this.stage.classList.toggle('is-full', document.fullscreenElement === this.stage); setTimeout(() => this.resize(), 50); });
  }
  playing() { return (this.phase === 'build' || this.phase === 'wave') && !this.paused && this.el.dialog.hidden; }
  hoverTile() {
    this.raycaster.setFromCamera(new THREE.Vector2(this.mouse.x, this.mouse.y), this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, p)) return null;
    return { x: Math.round(p.x), z: Math.round(p.z), point: p };
  }
  thingAt(t) {
    if (!t) return null;
    const s = this.structures.find(s => s.x === t.x && s.z === t.z);
    if (s) return { kind: 'structure', ref: s };
    const m = this.machines.find(m => m.x === t.x && m.z === t.z);
    if (m) return { kind: 'machine', ref: m };
    return null;
  }
  holoAt(t) {
    if (!t) return null;
    return Object.keys(M.MODULES).find(id => !this.save.modules.includes(id) && (a => t.x >= a.x0 && t.x <= a.x1 && t.z >= a.z0 && t.z <= a.z1)(M.AREAS[id]));
  }
  rightClick() {
    if (this.tool) { this.setTool(null); return; }
    const hit = this.thingAt(this.hoverTile());
    if (hit) this.select(hit); else { this.selected = null; if (this.panel === 'select') this.openPanel(null); }
  }
  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act, arg = b.dataset.arg;
    const actions = {
      fullscreen: () => this.toggleFullscreen(), menu: () => this.togglePause(), speed: () => this.toggleSpeed(),
      resume: () => this.togglePause(false), continue: () => this.enterGame(), newgame: () => this.confirmNew(), reallynew: () => this.newGame(),
      title: () => this.toTitle(), tool: () => this.setTool(this.tool === arg ? null : arg), panel: () => this.openPanel(this.panel === arg ? null : arg),
      close: () => { this.openPanel(null); this.selected = null; }, next: () => this.startWave(), repairall: () => this.repairAll(),
      upgrade: () => this.upgradeSelected(), repair: () => this.repairSelected(), sell: () => this.sellSelected(),
      dock: () => this.dock(arg), research: () => this.research(arg), drone: () => this.buildDrone(arg), retry: () => this.retry(),
      pixel: () => { this.px = Number(arg); try { localStorage.setItem('deriva:px', String(this.px)); } catch {} this.resize(); this.togglePause(true); },
      dialog: () => this.advanceDialog(), replay: () => this.replay(),
    };
    actions[act]?.();
  }
  toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else this.stage.requestFullscreen?.().catch(() => this.toast('Tu navegador no deja usar la pantalla completa aquí.'));
  }
  toggleSpeed() { this.speed = this.speed === 1 ? 2 : 1; this.el.speed.textContent = `x${this.speed}`; this.el.speed.classList.toggle('on', this.speed === 2); }
  setActive(active) {
    this.active = active;
    if (!active) { this.keys.clear(); this.mouse.down = false; if (this.phase === 'wave') this.togglePause(true); this.persist(true); }
    else { this.last = performance.now(); setTimeout(() => this.resize(), 30); }
  }

  // ---------------- Save / load ----------------
  async load() {
    let loaded = null;
    try { const r = await this.api.load(); loaded = r.save; this.version = r.version || 0; }
    catch (e) {
      try { loaded = JSON.parse(localStorage.getItem(`deriva:backup:${this.user?.id}`) || 'null'); } catch {}
      this.toast('Sin conexión con el servidor: se usará la copia de este navegador.');
    }
    if (loaded) { try { this.save = M.normaliseSave(loaded); } catch { this.save = M.newSave(); } }
    this.applySave(); this.toTitle();
  }
  serialise() {
    this.save.structures = this.structures.map(s => ({ type: s.type, x: s.x, z: s.z, lvl: s.lvl, hp: s.dead ? 0 : Math.round((s.hp / s.maxHp) * 1000) / 1000 }));
    this.save.drones = this.drones.map(d => d.type);
    return this.save;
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
    for (const s of this.structures) this.scene.remove(s.mesh);
    for (const m of this.machines) this.scene.remove(m.mesh);
    for (const d of this.drones) this.scene.remove(d.mesh);
    for (const e of this.enemies) this.scene.remove(e.mesh);
    for (const b of this.bullets) this.scene.remove(b.mesh);
    for (const fx of this.effects) this.scene.remove(fx.obj);
    this.enemies = []; this.bullets = []; this.effects = []; this.structures = []; this.machines = []; this.drones = [];
    this.buildStation();
    for (const s of this.save.structures) this.addStructure(s.type, s.x, s.z, s.lvl, s.hp);
    for (const [id, m] of Object.entries(M.MODULES)) if (this.save.modules.includes(id)) this.addMachine(id, m.machine);
    this.save.drones.forEach(t => this.addDrone(t, new THREE.Vector3(0, 0, 0)));
    this.coreMax = M.coreMaxHp(this.save); this.coreHp = this.coreMax;
    const p = this.player; p.pos.set(0, 0, 2.6); p.hp = PLAYER.hp; p.dead = 0; this.camTarget.copy(p.pos);
    this.fieldsDirty = true; this.selected = null;
    this.renderTools(); this.renderNext(); this.updateHud(true);
  }
  toTitle() {
    if ((this.phase === 'wave' || this.phase === 'failed') && this.snapshot) { const fails = this.save.stats.fails; this.save = M.normaliseSave(this.snapshot); this.save.stats.fails = fails; this.retrying = true; this.applySave(); }
    this.phase = 'title'; this.paused = false; this.openPanel(null); this.el.dialog.hidden = true; this.typing = null; this.dialogQueue = []; this.storyPending = false;
    const s = this.save, started = s.wave > 0 || s.structures.length > 0, got = Object.keys(s.achievements).length;
    this.overlay(`<div class="dv-card dv-title"><small>MISSION CONTROL PRESENTA</small><h1>DERIVA</h1><p class="dv-sub">Capítulo 1 · Lo que canta en el cristal</p>
      <p>Despiertas en la estación Lázaro, a la deriva sobre el gigante muerto Tántalo. Tu escuadra no responde. Algo vive en el cristal.</p>
      <div class="dv-actions">${started ? `<button type="button" class="dv-btn primary" data-act="continue">${s.done ? 'Ver la estación' : `Continuar · oleada ${Math.min(M.CHAPTER_WAVES, s.wave + 1)}`}</button><button type="button" class="dv-btn" data-act="newgame">Nueva partida</button>`
        : '<button type="button" class="dv-btn primary" data-act="continue">Empezar</button>'}
        <button type="button" class="dv-btn" data-act="fullscreen">Pantalla completa</button></div>
      <p class="dv-meta">${got}/${M.ACHIEVEMENTS.length} logros · ${s.stats.kills} Vítreos eliminados · guardado en tu cuenta (${esc(this.name)})</p>
      <ul class="dv-controls">${CONTROLS.map(([k, t]) => `<li><kbd>${k}</kbd>${t}</li>`).join('')}</ul>
      <p class="dv-meta">Pensado para PC con teclado y ratón.</p></div>`);
  }
  confirmNew() {
    this.overlay(`<div class="dv-card"><h2>¿Empezar de cero?</h2><p>Se borra la estación y la oleada a la que has llegado. Los logros y las estadísticas se quedan.</p>
      <div class="dv-actions"><button type="button" class="dv-btn danger" data-act="reallynew">Sí, nueva partida</button><button type="button" class="dv-btn" data-act="title">Volver</button></div></div>`);
  }
  newGame() {
    const keep = { achievements: this.save.achievements, stats: this.save.stats };
    this.save = Object.assign(M.newSave(), keep); this.applySave(); this.phase = 'build'; this.persist(true); this.enterGame();
  }
  replay() { this.newGame(); }
  enterGame() {
    this.overlay(''); this.phase = 'build'; this.paused = false; this.stage.focus({ preventScroll: true });
    this.renderTools(); this.renderNext(); this.updateHud(true);
    if (this.save.wave === 0 && this.save.structures.length === 0) this.dialog(M.STORY.intro, () => this.toast('Pulsa 1 y haz clic en el pasillo oeste para poner tu primera torreta.'));
    if (this.save.done) this.toast('Capítulo 1 completado. Puedes seguir mirando la estación o empezar una nueva partida.');
  }
  togglePause(force) {
    if (!['build', 'wave'].includes(this.phase)) return;
    this.paused = force ?? !this.paused;
    if (this.paused) {
      this.overlay(`<div class="dv-card"><h2>Pausa</h2><div class="dv-actions"><button type="button" class="dv-btn primary" data-act="resume">Seguir</button>
        <button type="button" class="dv-btn" data-act="fullscreen">Pantalla completa</button><button type="button" class="dv-btn" data-act="title">Menú principal</button></div>
        <p class="dv-meta">Tamaño del píxel: ${[2, 3, 4].map(n => `<button type="button" class="dv-chip ${this.px === n ? 'on' : ''}" data-act="pixel" data-arg="${n}">${n}</button>`).join('')}</p>
        <ul class="dv-controls">${CONTROLS.map(([k, t]) => `<li><kbd>${k}</kbd>${t}</li>`).join('')}</ul>
        <p class="dv-meta">${this.phase === 'wave' ? 'Si sales a mitad de oleada, la repetirás desde el principio.' : 'La partida se guarda sola en tu cuenta.'}</p></div>`);
    } else { this.overlay(''); this.last = performance.now(); }
  }

  // ---------------- Station ----------------
  buildStation(dockId) {
    if (this.station) { this.scene.remove(this.station); this.station.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
    for (const l of this.labels) l.el.remove();
    this.labels = []; this.windows.clear();
    this.station = new THREE.Group(); this.scene.add(this.station);
    const areas = M.builtAreas(this.save); this.floor = M.floorTiles(areas); this.areaGroups = {};
    const winAt = new Map(M.activeWindows(areas).map(w => [M.tileKey(w.x, w.z), w]));
    const claimed = new Set(), fMat = new THREE.MeshLambertMaterial({ color: 0xffffff }), wMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const d = this.dummy, c = this.tmpColor;
    for (const id of areas) {
      const a = M.AREAS[id], g = new THREE.Group(); this.station.add(g); this.areaGroups[id] = g;
      V.box(g, a.x1 - a.x0 + 2.6, 0.8, a.z1 - a.z0 + 2.6, (a.x0 + a.x1) / 2, -0.52, (a.z0 + a.z1) / 2, 0x161b25).castShadow = false;
      V.box(g, a.x1 - a.x0 + 2.2, 0.3, a.z1 - a.z0 + 2.2, (a.x0 + a.x1) / 2, -1.0, (a.z0 + a.z1) / 2, 0x0e1219).castShadow = false;
      const tiles = [], walls = [];
      for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) {
        tiles.push([x, z]);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const k = M.tileKey(x + dx, z + dz);
          if (this.floor.has(k) || claimed.has(k)) continue;
          claimed.add(k); if (!winAt.has(k)) walls.push([x + dx, z + dz]);
        }
      }
      const fl = new THREE.InstancedMesh(V.BOX, fMat, tiles.length); fl.receiveShadow = true;
      tiles.forEach(([x, z], i) => {
        d.position.set(x, -0.06, z); d.scale.set(0.95, 0.12, 0.95); d.rotation.set(0, 0, 0); d.updateMatrix(); fl.setMatrixAt(i, d.matrix);
        const h = ((x * 73856093) ^ (z * 19349663)) >>> 0, ring = id === 'core' && Math.max(Math.abs(x), Math.abs(z)) === 2;
        c.set(ring ? 0x3d4352 : [0x2b3242, 0x2e3546, 0x283041, 0x313949][h % 4]); fl.setColorAt(i, c);
      });
      g.add(fl);
      if (walls.length) {
        const wb = new THREE.InstancedMesh(V.BOX, wMat, walls.length), wc = new THREE.InstancedMesh(V.BOX, wMat, walls.length);
        wb.castShadow = wb.receiveShadow = true; wc.castShadow = true;
        walls.forEach(([x, z], i) => {
          d.position.set(x, 0.42, z); d.scale.set(1, 0.84, 1); d.updateMatrix(); wb.setMatrixAt(i, d.matrix); wb.setColorAt(i, c.set(0x3a4456));
          d.position.set(x, 0.88, z); d.scale.set(1.02, 0.1, 1.02); d.updateMatrix(); wc.setMatrixAt(i, d.matrix);
          wc.setColorAt(i, c.set(((x * 7 + z * 13) & 7) === 0 ? 0x8a6a2a : 0x5d6b80));
        });
        g.add(wb, wc);
      }
      // Light strips along the corridors and round the core.
      if (id.startsWith('c') && id !== 'core') {
        const along = a.x1 - a.x0 > a.z1 - a.z0;
        for (let i = 0; i < 6; i += 2) { const x = along ? a.x0 + i : (a.x0 + a.x1) / 2, z = along ? (a.z0 + a.z1) / 2 : a.z0 + i; V.box(g, along ? 0.5 : 0.08, 0.03, along ? 0.08 : 0.5, x + (along ? 0.5 : 0), 0.01, z + (along ? 0 : 0.5), 0x55f0ff, 0x2fb8d8).castShadow = false; }
      }
    }
    for (const w of M.activeWindows(areas)) {
      const mesh = V.windowPane(w.nx); mesh.position.set(w.x, 0, w.z); this.areaGroups[w.area].add(mesh);
      this.windows.set(w.id, { def: w, mesh, crack: 0, broken: false });
    }
    this.windowKeys = new Set(M.activeWindows(areas).map(w => M.tileKey(w.x, w.z)));
    this.holos = [];
    for (const [id, mod] of Object.entries(M.MODULES)) {
      if (this.save.modules.includes(id)) continue;
      const a = M.AREAS[id], w = a.x1 - a.x0 + 1, dd = a.z1 - a.z0 + 1, state = M.moduleState(this.save, id), g = new THREE.Group();
      const color = state === 'available' ? 0x55f0ff : 0x55607a;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: state === 'available' ? 0.1 : 0.04, depthWrite: false }));
      plane.rotation.x = -Math.PI / 2; g.add(plane);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.6, dd)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: state === 'available' ? 0.7 : 0.25 }));
      edges.position.y = 0.3; g.add(edges);
      g.position.set((a.x0 + a.x1) / 2, -0.02, (a.z0 + a.z1) / 2); this.station.add(g);
      this.holos.push({ id, g, plane, edges, state });
      const label = state === 'available' ? `${mod.name.toUpperCase()} · ${mod.cost.scrap}⚙${mod.cost.shards ? ` ${mod.cost.shards}◆` : ''}<small>Clic para acoplar</small>` : `${mod.name.toUpperCase()}<small>Tras la oleada ${mod.unlock}</small>`;
      this.addLabel(`<span class="dv-holo ${state}">${label}</span>`, new THREE.Vector3((a.x0 + a.x1) / 2, 0.8, (a.z0 + a.z1) / 2));
    }
    for (const m of this.machines) m.mesh.visible = true;
    if (dockId) {
      const a = M.AREAS[dockId], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, len = Math.hypot(cx, cz) || 1;
      this.dockAnim = { id: dockId, t: 0, from: new THREE.Vector3((cx / len) * 9, -2, (cz / len) * 9) };
      this.areaGroups[dockId].position.copy(this.dockAnim.from);
      const m = this.machines.find(m => m.id === dockId); if (m) m.mesh.visible = false;
    }
    this.fieldsDirty = true;
  }
  addLabel(html, pos) { const el = document.createElement('div'); el.className = 'dv-label'; el.innerHTML = html; this.worldLayer.append(el); this.labels.push({ el, pos }); }
  addMachine(id, [x, z]) {
    const mesh = V.machine(id); mesh.position.set(x, 0, z); this.scene.add(mesh);
    this.machines.push({ id, x, z, hp: M.MACHINE_HP, maxHp: M.MACHINE_HP, mesh, dead: false, flashT: 0 });
  }
  addStructure(type, x, z, lvl = 1, hpFrac = 1) {
    const st = M.structureStats(type, lvl), mesh = V.structure(type, lvl); mesh.position.set(x, 0, z); this.scene.add(mesh);
    const s = { type, x, z, lvl, maxHp: st.hp, hp: st.hp * hpFrac, mesh, cool: Math.random() * 0.5, fired: 0, off: 0, dead: false, flashT: 0, aim: 0 };
    this.structures.push(s); if (hpFrac <= 0) this.killStructure(s, true);
    return s;
  }
  addDrone(type, at) {
    const mesh = V.drone(type), d = { type, hp: M.DRONES[type].hp, maxHp: M.DRONES[type].hp, mesh, pos: at.clone(), cool: 0, seed: Math.random(), off: 0, flashT: 0, heal: null };
    mesh.position.copy(d.pos); this.scene.add(mesh); this.drones.push(d); return d;
  }
  computeFields() {
    const blocked = new Set([...this.structures.filter(s => !s.dead).map(s => M.tileKey(s.x, s.z)), ...this.machines.map(m => M.tileKey(m.x, m.z))]);
    this.blocked = blocked;
    this.groundField = M.flowField(this.floor, blocked);
    this.airField = M.flowField(this.floor, new Set());
    this.fieldsDirty = false;
  }
  solid(x, z) {
    const k = M.tileKey(Math.round(x), Math.round(z));
    return !this.floor.has(k) || this.blocked?.has(k) || M.isCoreTile(Math.round(x), Math.round(z));
  }
  solidAround(x, z, r) { return this.solid(x - r, z - r) || this.solid(x + r, z - r) || this.solid(x - r, z + r) || this.solid(x + r, z + r); }

  // ---------------- Building ----------------
  setTool(type) {
    if (type && M.STRUCTURES[type].research && !this.save.research.includes(M.STRUCTURES[type].research)) { this.toast(`Investiga «${M.RESEARCH[M.STRUCTURES[type].research].name}» en el laboratorio.`); type = null; }
    this.tool = type; this.ghost.visible = Boolean(type);
    if (type) { this.selected = null; if (this.panel === 'select') this.openPanel(null); }
    const range = type ? M.structureStats(type, 1).range : 0;
    this.ghostRing.visible = range > 0; this.ghostRing.scale.setScalar(range || 1);
    this.renderTools();
  }
  placeable(t) {
    if (!t) return false;
    if (this.structures.some(s => s.x === t.x && s.z === t.z)) return false;
    const p = this.player.pos;
    if (Math.abs(p.x - t.x) < 0.8 && Math.abs(p.z - t.z) < 0.8) return false;
    return M.canPlace({ modules: this.save.modules, structures: this.structures.filter(s => !s.dead) }, t.x, t.z);
  }
  place() {
    const t = this.hoverTile(), type = this.tool, cost = M.STRUCTURES[type].cost;
    if (!this.placeable(t)) { this.toast('Ahí no se puede construir: cerraría el paso o está ocupado.'); return; }
    if (this.save.scrap < cost) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= cost; this.save.stats.built++;
    const s = this.addStructure(type, t.x, t.z, 1, 1);
    s.mesh.scale.setScalar(0.01); s.grow = 0;
    this.burst(t.x, 0.3, t.z, 0x55f0ff, 14, 2);
    this.fieldsDirty = true; this.checkAchievements(); this.updateHud(true); this.persist();
    if (!this.keys.has('shift') && this.save.scrap < cost) this.setTool(null);
  }
  select(hit) { this.selected = hit; this.setTool(null); this.openPanel('select'); }
  repairCost(s) {
    const base = M.STRUCTURES[s.type].cost;
    return s.dead ? Math.ceil(base * 0.5) : Math.ceil((1 - s.hp / s.maxHp) * base * 0.3);
  }
  upgradeSelected() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure' || s.dead) return;
    if (s.lvl >= M.maxLevel(this.save)) return;
    const cost = M.upgradeCost(s.type, s.lvl); if (this.save.scrap < cost) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= cost; s.lvl++;
    const st = M.structureStats(s.type, s.lvl), frac = s.hp / s.maxHp; s.maxHp = st.hp; s.hp = st.hp * frac;
    V.setLevel(s.mesh, s.lvl); this.burst(s.x, 0.6, s.z, 0xf2c14e, 18, 2.5); this.openPanel('select'); this.updateHud(true); this.persist();
  }
  repairSelected() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure') return;
    const cost = this.repairCost(s); if (!cost) return;
    if (this.save.scrap < cost) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= cost; this.reviveStructure(s); this.openPanel('select'); this.updateHud(true); this.persist();
  }
  reviveStructure(s) {
    if (s.dead) { this.scene.remove(s.mesh); s.mesh = V.structure(s.type, s.lvl); s.mesh.position.set(s.x, 0, s.z); this.scene.add(s.mesh); s.dead = false; this.fieldsDirty = true; }
    s.hp = s.maxHp; this.burst(s.x, 0.4, s.z, 0x6dff9c, 10, 2);
  }
  repairAll() {
    const list = this.structures.filter(s => this.repairCost(s) > 0), total = list.reduce((n, s) => n + this.repairCost(s), 0);
    if (!total) return; if (this.save.scrap < total) { this.toast('Te falta chatarra para repararlo todo.'); return; }
    this.save.scrap -= total; list.forEach(s => this.reviveStructure(s)); this.renderNext(); this.updateHud(true); this.persist();
  }
  sellSelected() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure') return;
    const value = s.dead ? 0 : M.sellValue(s);
    this.save.scrap += value; this.scene.remove(s.mesh); this.structures = this.structures.filter(x => x !== s);
    this.burst(s.x, 0.3, s.z, 0x8796a8, 12, 2); if (value) this.floatText(`+${value}⚙`, s.x, 1, s.z, 'scrap');
    this.selected = null; this.openPanel(null); this.fieldsDirty = true; this.updateHud(true); this.persist();
  }
  dock(id) {
    const mod = M.MODULES[id]; if (!mod || M.moduleState(this.save, id) !== 'available') return;
    if (this.phase !== 'build') { this.toast('Los módulos se acoplan entre oleadas.'); return; }
    if (this.save.scrap < mod.cost.scrap || this.save.shards < mod.cost.shards) { this.toast('No te llega para acoplar este módulo.'); return; }
    this.save.scrap -= mod.cost.scrap; this.save.shards -= mod.cost.shards; this.save.modules.push(id);
    this.addMachine(id, mod.machine); this.buildStation(id);
    this.banner(`${mod.name.toUpperCase()} ACOPLADO`, mod.text);
    this.checkAchievements(); this.openPanel('modules'); this.renderTools(); this.renderNext(); this.updateHud(true); this.persist();
  }
  research(id) {
    const r = M.RESEARCH[id]; if (!r || this.save.research.includes(id)) return;
    if (!this.machineOk('lab')) { this.toast('Necesitas el laboratorio acoplado y en marcha.'); return; }
    if (this.save.shards < r.cost) { this.toast('Te faltan esquirlas.'); return; }
    this.save.shards -= r.cost; this.save.research.push(id);
    if (id === 'armor') { const f = this.coreHp / this.coreMax; this.coreMax = M.coreMaxHp(this.save); this.coreHp = this.coreMax * f; }
    this.banner('INVESTIGACIÓN COMPLETA', r.name); this.checkAchievements(); this.openPanel('lab'); this.renderTools(); this.updateHud(true); this.persist();
  }
  buildDrone(type) {
    const def = M.DRONES[type];
    if (!this.machineOk('taller')) { this.toast('Necesitas el taller acoplado y en marcha.'); return; }
    if (def.research && !this.save.research.includes(def.research)) { this.toast('Primero investígalo en el laboratorio.'); return; }
    if (this.drones.length >= M.droneCap(this.save)) { this.toast('Has llegado al máximo de drones.'); return; }
    if (this.save.scrap < def.cost) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= def.cost;
    const m = this.machines.find(m => m.id === 'taller'); this.addDrone(type, new THREE.Vector3(m.x, 0, m.z));
    this.burst(m.x, 1.2, m.z, 0xff9a3c, 16, 2); this.checkAchievements(); this.openPanel('taller'); this.updateHud(true); this.persist();
  }
  machineOk(id) { const m = this.machines.find(m => m.id === id); return Boolean(m && !m.dead); }

  // ---------------- Waves ----------------
  startWave() {
    if (this.phase !== 'build' || this.storyPending) return;
    const can = M.canStartWave(this.save); if (!can.ok) { this.toast(can.reason); return; }
    this.setTool(null); this.openPanel(null);
    this.persist(true);
    this.snapshot = JSON.parse(JSON.stringify(this.save));
    const n = this.save.wave + 1;
    this.schedule = M.waveSchedule(n, this.save); this.spawnIdx = 0; this.waveT = 0;
    this.waveStats = { coreHit: false, rifle: 0, n };
    for (const w of this.windows.values()) { w.crack = 0; w.broken = false; }
    const go = () => { this.phase = 'wave'; this.banner(`OLEADA ${n}`, M.WAVES[n].boss ? `Jefe: ${M.ENEMIES[M.WAVES[n].boss].name}` : 'Defiende el núcleo'); this.renderNext(); this.updateHud(true); };
    const lines = !this.retrying && M.STORY.before[n];
    this.retrying = false;
    if (lines) this.dialog(lines, go); else go();
  }
  spawn(type, win, at) {
    const def = M.ENEMIES[type], mesh = V.enemy(type), e = { type, def, hp: def.hp, maxHp: def.hp, mesh, pos: new THREE.Vector3(), state: 'inside', win, cool: 0.5, slow: 0, seed: Math.random(),
      roll: 0, unfold: 0, flashT: 0, attacking: false, special: 3 + Math.random() * 2, dir: new THREE.Vector3(0, 0, 1), think: 0, target: null, summoned: false };
    if (at) e.pos.copy(at);
    else {
      const w = this.windows.get(win).def, side = (Math.random() - 0.5) * 6;
      e.pos.set(w.x + w.nx * 15 + (w.nz ? side : 0), 0, w.z + w.nz * 15 + (w.nx ? side : 0));
      e.state = 'approach';
    }
    mesh.position.copy(e.pos); this.scene.add(mesh); this.enemies.push(e);
    if (def.boss) { this.banner(def.name.toUpperCase(), def.text, 'boss'); this.shake = 0.6; }
    return e;
  }
  waveCleared() {
    const n = this.save.wave + 1, reward = M.waveReward(n, this.save);
    this.save.wave = n; this.save.scrap += reward.scrap; this.save.shards += reward.shards;
    if (n >= 3 && !this.waveStats.coreHit) this.unlock('intacto');
    if (this.waveStats.rifle >= 40) this.unlock('rambo');
    for (const w of this.windows.values()) { w.crack = 0; w.broken = false; }
    for (const m of this.machines) { if (m.dead) { m.dead = false; m.mesh.rotation.set(0, 0, 0); } m.hp = m.maxHp; }
    this.coreHp = this.coreMax; this.player.hp = PLAYER.hp;
    if (this.player.dead) { this.player.dead = 0; this.player.pos.set(0, 0, 2.6); }
    for (const b of this.bullets) this.scene.remove(b.mesh); this.bullets = [];
    this.phase = 'build'; this.persist(true);
    this.banner(`OLEADA ${n} SUPERADA`, `+${reward.scrap}⚙${reward.shards ? `  +${reward.shards}◆` : ''}`);
    this.renderTools(); this.renderNext(); this.updateHud(true);
    const after = n === M.CHAPTER_WAVES ? M.STORY.ending : M.STORY.after[n];
    this.storyPending = true;
    setTimeout(() => this.dialog(after || [], () => {
      this.storyPending = false;
      if (n === M.CHAPTER_WAVES) { this.save.done = true; this.unlock('capitulo1'); this.persist(true); this.ended(); }
      else if (Object.values(M.MODULES).some(m => m.unlock === n)) this.toast('Hay un módulo nuevo listo para acoplar. Pulsa M o haz clic en el holograma.');
    }), 1400);
  }
  ended() {
    this.phase = 'title';
    const s = this.save.stats;
    this.overlay(`<div class="dv-card dv-title"><small>FIN DEL CAPÍTULO 1</small><h1>SILENCIO</h1><p class="dv-sub">La Lázaro lleva tres años en silencio. Y tú acabas de despertar.</p>
      <p>Capítulo 2 en camino. Gracias por jugar esta primera versión, cabo ${esc(this.name)}.</p>
      <p class="dv-meta">${s.kills} Vítreos · ${s.bosses} jefes · ${s.built} construcciones · ${Object.keys(this.save.achievements).length}/${M.ACHIEVEMENTS.length} logros</p>
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="continue">Ver la estación</button><button type="button" class="dv-btn" data-act="replay">Rejugar el capítulo</button></div></div>`);
  }
  fail() {
    this.phase = 'failed'; this.save.stats.fails++; this.mouse.down = false; this.shake = 1;
    this.burst(0, 1.5, 0, 0x3ff0d0, 80, 6);
    this.overlay(`<div class="dv-card"><small>OLEADA ${this.save.wave + 1}</small><h2>El núcleo ha caído</h2><p>VERA ha guardado una copia de la estación de antes de la oleada.</p>
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="retry">Reintentar la oleada</button><button type="button" class="dv-btn" data-act="title">Menú principal</button></div></div>`);
  }
  retry() {
    const fails = this.save.stats.fails;
    this.save = M.normaliseSave(this.snapshot); this.save.stats.fails = fails; this.retrying = true;
    this.applySave(); this.overlay(''); this.phase = 'build'; this.persist(true); this.updateHud(true);
  }

  // ---------------- Dialogue ----------------
  dialog(lines, done) {
    if (!lines.length) { done?.(); return; }
    this.dialogQueue = lines.map(([who, text]) => [who, M.fillName(text, this.name)]); this.dialogDone = done; this.mouse.down = false;
    this.el.dialog.hidden = false; this.el.dialog.onclick = () => this.advanceDialog(); this.nextLine();
  }
  nextLine() {
    const [who, text] = this.dialogQueue.shift();
    this.el.dialog.querySelector('b').textContent = who === 'TÚ' ? `CABO ${this.name.toUpperCase()}` : who;
    this.el.dialog.className = `dv-dialog who-${who === 'TÚ' ? 'you' : who.toLowerCase()}`;
    this.typing = { text, shown: 0 }; this.drawPortrait(who);
  }
  advanceDialog() {
    if (this.typing && this.typing.shown < this.typing.text.length) { this.typing.shown = this.typing.text.length; return; }
    if (this.dialogQueue.length) { this.nextLine(); return; }
    this.el.dialog.hidden = true; this.typing = null; const done = this.dialogDone; this.dialogDone = null; this.last = performance.now(); done?.();
  }
  drawPortrait(who) {
    const g = this.portrait; g.clearRect(0, 0, 16, 16);
    const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    px(0, 0, '#0b1220', 16, 16);
    if (who === 'VERA') { px(4, 3, '#16495a', 8, 10); px(3, 4, '#16495a', 10, 8); px(5, 5, '#55f0ff', 6, 6); px(6, 6, '#e8fdff', 4, 4); px(7, 7, '#0b1220', 2, 2); px(2, 13, '#2fb8d8', 12, 1); }
    else if (who === 'TÚ') { px(4, 2, '#8796a8', 8, 9); px(3, 4, '#8796a8', 10, 6); px(4, 6, '#55f0ff', 8, 2); px(5, 6, '#c9fbff', 2, 1); px(2, 11, '#6d7d91', 12, 5); px(5, 12, '#e0782f', 6, 1); }
    else { this.radioNoise = true; }
  }

  // ---------------- Panels & HUD ----------------
  renderTools() {
    const s = this.save, locked = t => M.STRUCTURES[t].research && !s.research.includes(M.STRUCTURES[t].research);
    this.el.tools.innerHTML = Object.entries(M.STRUCTURES).map(([t, d]) => `<button type="button" class="dv-tool ${this.tool === t ? 'on' : ''} ${locked(t) ? 'locked' : ''} ${s.scrap < d.cost ? 'poor' : ''}" data-act="tool" data-arg="${t}" title="${esc(d.text)}">
        <kbd>${d.key}</kbd><i class="ic-${t}"></i><span>${esc(d.name)}</span><b>${locked(t) ? 'Investigar' : `${d.cost}⚙`}</b></button>`).join('')
      + `<span class="dv-sep"></span>` + [['taller', 'T', 'Taller'], ['lab', 'L', 'Laboratorio'], ['modules', 'M', 'Módulos'], ['logros', 'O', 'Logros']].map(([p, k, n]) =>
        `<button type="button" class="dv-tool small ${this.panel === p ? 'on' : ''} ${(p === 'taller' || p === 'lab') && !s.modules.includes(p) ? 'locked' : ''}" data-act="panel" data-arg="${p}"><kbd>${k}</kbd><span>${n}</span></button>`).join('');
  }
  renderNext() {
    const s = this.save, n = s.wave + 1;
    if (this.phase === 'wave') { this.el.next.innerHTML = ''; this.el.next.hidden = true; return; }
    this.el.next.hidden = false;
    if (n > M.CHAPTER_WAVES) { this.el.next.innerHTML = '<div class="dv-next-card"><b>CAPÍTULO 1 COMPLETADO</b><p>El capítulo 2 está en camino.</p></div>'; return; }
    const def = M.WAVES[n], breaches = M.waveBreaches(n, s), can = M.canStartWave(s);
    const repair = this.structures.reduce((t, x) => t + this.repairCost(x), 0);
    const counts = def.groups.map(([t, c]) => `<span class="dv-foe foe-${t}"><i></i>${c > 1 ? `${c}× ` : ''}${esc(M.ENEMIES[t].name)}</span>`).join('');
    this.el.next.innerHTML = `<div class="dv-next-card"><small>PRÓXIMA</small><b>OLEADA ${n}${def.boss ? ' · JEFE' : ''}</b><div class="dv-foes">${counts}</div>
      <p>Brechas: ${breaches.map(w => esc(M.AREAS[w.area].name)).join(', ')}</p>
      ${repair ? `<button type="button" class="dv-btn small" data-act="repairall">Reparar todo · ${repair}⚙</button>` : ''}
      <button type="button" class="dv-btn primary" data-act="next" ${can.ok ? '' : 'disabled'}>${can.ok ? 'Siguiente oleada ▶' : esc(can.reason)}</button><kbd>Enter</kbd></div>`;
    for (const w of this.windows.values()) w.warn = breaches.some(b => b.id === w.def.id);
  }
  openPanel(name) {
    this.panel = name; const el = this.el.panel, s = this.save;
    if (!name) { el.hidden = true; el.innerHTML = ''; this.renderTools(); return; }
    el.hidden = false;
    const head = (title, sub) => `<header><div><small>${sub}</small><h3>${title}</h3></div><button type="button" class="dv-x" data-act="close">✕</button></header>`;
    if (name === 'select' && this.selected) {
      const { kind, ref } = this.selected;
      if (kind === 'machine') { const mod = M.MODULES[ref.id]; el.innerHTML = head(mod.name, 'MÓDULO') + `<p>${esc(mod.text)}</p><p>Vida: ${Math.ceil(ref.hp)}/${ref.maxHp}${ref.dead ? ' · Averiado hasta el final de la oleada' : ''}</p>` + (ref.id === 'taller' || ref.id === 'lab' ? `<button type="button" class="dv-btn primary" data-act="panel" data-arg="${ref.id}">Abrir</button>` : ''); return; }
      const d = M.STRUCTURES[ref.type], st = M.structureStats(ref.type, ref.lvl), up = ref.lvl < M.maxLevel(s), upCost = M.upgradeCost(ref.type, ref.lvl), rc = this.repairCost(ref);
      el.innerHTML = head(d.name, `NIVEL ${ref.lvl}`) + `<p>${esc(d.text)}</p>
        <dl><dt>Vida</dt><dd>${ref.dead ? 'Destruida' : `${Math.ceil(ref.hp)}/${ref.maxHp}`}</dd>${st.dmg ? `<dt>Daño</dt><dd>${st.dmg.toFixed(1)}</dd><dt>Alcance</dt><dd>${st.range.toFixed(1)}</dd>` : ''}</dl>
        <div class="dv-actions col">${up && !ref.dead ? `<button type="button" class="dv-btn primary" data-act="upgrade" ${s.scrap < upCost ? 'disabled' : ''}>Mejorar a nivel ${ref.lvl + 1} · ${upCost}⚙</button>` : (!ref.dead && ref.type !== 'wall' && ref.lvl < 3 ? '<p class="dv-meta">Investiga «Torretas Mk III» para el nivel 3.</p>' : '')}
        ${rc ? `<button type="button" class="dv-btn" data-act="repair" ${s.scrap < rc ? 'disabled' : ''}>Reparar · ${rc}⚙</button>` : ''}
        <button type="button" class="dv-btn danger" data-act="sell">${ref.dead ? 'Retirar los restos' : `Vender · +${M.sellValue(ref)}⚙`}</button></div>`;
    } else if (name === 'taller') {
      const ok = this.machineOk('taller');
      el.innerHTML = head('Taller', `DRONES ${this.drones.length}/${M.droneCap(s)}`) + (s.modules.includes('taller') ? '' : '<p>Acopla el taller (tras la oleada 1) para fabricar drones.</p>') +
        Object.entries(M.DRONES).map(([t, d]) => { const lock = d.research && !s.research.includes(d.research); return `<div class="dv-item"><div><b>${esc(d.name)}</b><p>${esc(d.text)}</p><small>${this.drones.filter(x => x.type === t).length} en servicio</small></div>
          <button type="button" class="dv-btn small" data-act="drone" data-arg="${t}" ${!ok || lock || s.scrap < d.cost || this.drones.length >= M.droneCap(s) ? 'disabled' : ''}>${lock ? 'Investigar' : `${d.cost}⚙`}</button></div>`; }).join('');
    } else if (name === 'lab') {
      const ok = this.machineOk('lab');
      el.innerHTML = head('Laboratorio', `${s.shards} ESQUIRLAS`) + (s.modules.includes('lab') ? '<p>Las esquirlas salen de los Vítreos grandes, de los jefes y de cada oleada.</p>' : '<p>Acopla el laboratorio (tras la oleada 2) para investigar.</p>') +
        Object.entries(M.RESEARCH).map(([id, r]) => { const done = s.research.includes(id); return `<div class="dv-item ${done ? 'done' : ''}"><div><b>${esc(r.name)}</b><p>${esc(r.text)}</p></div>
          ${done ? '<span class="dv-ok">Hecho</span>' : `<button type="button" class="dv-btn small" data-act="research" data-arg="${id}" ${!ok || s.shards < r.cost ? 'disabled' : ''}>${r.cost}◆</button>`}</div>`; }).join('');
    } else if (name === 'modules') {
      el.innerHTML = head('Módulos', 'AMPLÍA LA ESTACIÓN') + '<p>Cada módulo añade sala y función, pero también ventanas nuevas por donde entrar.</p>' +
        Object.entries(M.MODULES).map(([id, m]) => { const st = M.moduleState(s, id); return `<div class="dv-item ${st}"><div><b>${esc(m.name)}</b><p>${esc(m.text)}</p><small>${st === 'locked' ? `Disponible tras la oleada ${m.unlock}` : st === 'built' ? 'Acoplado' : 'Listo para acoplar'}</small></div>
          ${st === 'available' ? `<button type="button" class="dv-btn small primary" data-act="dock" data-arg="${id}" ${s.scrap < m.cost.scrap || s.shards < m.cost.shards || this.phase !== 'build' ? 'disabled' : ''}>${m.cost.scrap}⚙${m.cost.shards ? ` ${m.cost.shards}◆` : ''}</button>` : st === 'built' ? '<span class="dv-ok">✓</span>' : '<span class="dv-lock">🔒</span>'}</div>`; }).join('');
    } else if (name === 'logros') {
      const st = s.stats;
      el.innerHTML = head('Logros', `${Object.keys(s.achievements).length}/${M.ACHIEVEMENTS.length}`) + `<div class="dv-ach">${M.ACHIEVEMENTS.map(a => `<div class="${s.achievements[a.id] ? 'got' : ''}"><i></i><b>${esc(a.name)}</b><p>${esc(a.text)}</p></div>`).join('')}</div>
        <dl><dt>Vítreos eliminados</dt><dd>${st.kills}</dd><dt>Con tu rifle</dt><dd>${st.rifleKills}</dd><dt>Jefes</dt><dd>${st.bosses}</dd><dt>Construcciones</dt><dd>${st.built}</dd><dt>Núcleos perdidos</dt><dd>${st.fails}</dd></dl>
        <h4>Bestiario</h4>${Object.entries(M.ENEMIES).map(([t, e]) => `<div class="dv-item"><div><b><span class="dv-foe foe-${t}"><i></i></span>${esc(e.name)}</b><p>${esc(e.text)}</p></div></div>`).join('')}`;
    }
    this.renderTools();
  }
  updateHud(force) {
    const s = this.save, p = this.player;
    const set = (el, v) => { if (el.textContent !== String(v)) el.textContent = v; };
    set(this.el.scrap, s.scrap); set(this.el.shards, s.shards);
    set(this.el.wave, this.phase === 'wave' ? `OLEADA ${s.wave + 1}/${M.CHAPTER_WAVES}` : `OLEADA ${Math.min(s.wave, M.CHAPTER_WAVES)}/${M.CHAPTER_WAVES}`);
    const left = this.phase === 'wave' ? this.enemies.length + (this.schedule.length - this.spawnIdx) : 0;
    set(this.el.status, this.phase === 'wave' ? `${left} Vítreos por eliminar` : 'Preparación: construye y mejora');
    this.el.hp.style.width = `${clamp(p.hp / PLAYER.hp, 0, 1) * 100}%`;
    this.el.core.style.width = `${clamp(this.coreHp / this.coreMax, 0, 1) * 100}%`;
    this.el.dash.classList.toggle('ready', p.dashCool <= 0);
    const boss = this.enemies.find(e => e.def.boss);
    this.el.boss.hidden = !boss;
    if (boss) { set(this.el.boss.querySelector('label'), boss.def.name.toUpperCase()); this.el.boss.querySelector('i').style.width = `${(boss.hp / boss.maxHp) * 100}%`; }
    if (force) { this.scrapShown = s.scrap; this.renderToolsIfPoorChanged(true); }
    else this.renderToolsIfPoorChanged();
    this.el.down.hidden = !p.dead;
    if (p.dead) set(this.el.down, `Te han derribado · vuelves en ${Math.ceil(p.dead)}…`);
  }
  renderToolsIfPoorChanged(force) {
    const sig = Object.values(M.STRUCTURES).map(d => (this.save.scrap >= d.cost ? 1 : 0)).join('');
    if (force || sig !== this.poorSig) { this.poorSig = sig; this.renderTools(); }
  }
  toast(text) {
    const t = document.createElement('div'); t.className = 'dv-toast'; t.textContent = text; this.el.toasts.append(t);
    setTimeout(() => t.classList.add('out'), 3600); setTimeout(() => t.remove(), 4200);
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
    if (s.stats.kills >= 100) this.unlock('cien');
    if (s.stats.kills >= 500) this.unlock('quinientos');
    if (this.structures.filter(x => !x.dead && x.type !== 'wall').length >= 6) this.unlock('ingeniero');
    if (this.drones.length >= 3) this.unlock('flota');
    if (Object.keys(M.MODULES).every(m => s.modules.includes(m))) this.unlock('arquitecto');
    if (s.research.length >= 4) this.unlock('cientifico');
  }

  // ---------------- Simulation ----------------
  frame(now) {
    requestAnimationFrame(this.frame);
    if (!this.active) { this.last = now; return; }
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.animT += dt;
    const running = this.playing();
    if (running) this.update(dt * (this.phase === 'wave' ? this.speed : 1));
    if (this.typing) { this.typing.shown = Math.min(this.typing.text.length, this.typing.shown + dt * 70); this.el.dialog.querySelector('p').textContent = this.typing.text.slice(0, Math.floor(this.typing.shown)); }
    if (this.radioNoise && !this.el.dialog.hidden && this.el.dialog.classList.contains('who-radio')) {
      const g = this.portrait; for (let i = 0; i < 40; i++) { const v = Math.random() * 120 | 0; g.fillStyle = `rgb(${v},${v + 20},${v + 30})`; g.fillRect(Math.random() * 16 | 0, Math.random() * 16 | 0, 1, 1); }
    }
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
      while (this.spawnIdx < this.schedule.length && this.schedule[this.spawnIdx].t <= this.waveT) { const s = this.schedule[this.spawnIdx++]; this.spawn(s.type, s.window); }
    }
    this.updateEnemies(dt); this.updateStructures(dt); this.updateDrones(dt); this.updateBullets(dt);
    for (const s of this.structures) if (s.grow !== undefined) { s.grow = Math.min(1, s.grow + dt * 4); s.mesh.scale.setScalar(ease(s.grow) * (1 + Math.sin(s.grow * Math.PI) * 0.15)); if (s.grow >= 1) delete s.grow; }
    if (this.phase === 'wave' && this.spawnIdx >= this.schedule.length && this.enemies.length === 0) this.waveCleared();
    if (this.phase === 'wave' && this.coreHp <= 0) this.fail();
    this.updateHud();
  }
  dash() {
    const p = this.player; if (p.dead || p.dashCool > 0 || !this.playing()) return;
    const dir = this.moveDir(); if (dir.lengthSq() === 0) dir.set(this.aim.x - p.pos.x, 0, this.aim.z - p.pos.z).normalize();
    p.dashDir.copy(dir); p.dashT = PLAYER.dashTime; p.dashCool = PLAYER.dashCool;
    this.burst(p.pos.x, 0.3, p.pos.z, 0x55f0ff, 10, 2);
  }
  moveDir() {
    const k = this.keys, d = new THREE.Vector3((k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0), 0, (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0));
    return d.lengthSq() ? d.normalize() : d;
  }
  updatePlayer(dt) {
    const p = this.player;
    const t = this.hoverTile(); if (t) this.aim.copy(t.point);
    p.dashCool = Math.max(0, p.dashCool - dt); p.hurt += dt;
    if (p.dead) {
      p.dead -= dt; p.mesh.visible = false;
      if (p.dead <= 0) { p.dead = 0; p.hp = PLAYER.hp; p.pos.set(0, 0, 2.6); p.mesh.visible = true; this.burst(0, 0.5, 2.6, 0x55f0ff, 20, 3); }
      return;
    }
    const dir = p.dashT > 0 ? p.dashDir : this.moveDir(), speed = p.dashT > 0 ? PLAYER.dashSpeed : PLAYER.speed;
    p.dashT = Math.max(0, p.dashT - dt);
    const nx = p.pos.x + dir.x * speed * dt, nz = p.pos.z + dir.z * speed * dt;
    if (!this.solidAround(nx, p.pos.z, 0.28)) p.pos.x = nx;
    if (!this.solidAround(p.pos.x, nz, 0.28)) p.pos.z = nz;
    p.moving = dir.lengthSq() > 0;
    if (p.hurt > 3 && p.hp < PLAYER.hp) p.hp = Math.min(PLAYER.hp, p.hp + dt * 8);
    const yaw = Math.atan2(this.aim.x - p.pos.x, this.aim.z - p.pos.z);
    p.mesh.rotation.y = yaw; p.mesh.position.copy(p.pos);
    p.fireCool -= dt; p.firing = this.mouse.down && !this.tool;
    if (p.firing && p.fireCool <= 0) {
      p.fireCool = 1 / PLAYER.rate;
      const a = yaw + (Math.random() - 0.5) * 0.06, dmg = PLAYER.dmg * (this.save.research.includes('rifle') ? 1.4 : 1);
      const from = new THREE.Vector3(p.pos.x + Math.sin(yaw) * 0.6 + Math.cos(yaw) * 0.06, 0.66, p.pos.z + Math.cos(yaw) * 0.6 - Math.sin(yaw) * 0.06);
      this.shoot(from, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(24), dmg, 'player', 0x9ff6ff, 0.7);
      p.mesh.userData.parts.muzzle.visible = true; p.muzzleT = 0.04;
      this.flashLight.position.copy(from); this.flashLight.intensity = 6; this.flashLight.color.set(0x9ff6ff);
    }
    if ((p.muzzleT -= dt) <= 0) p.mesh.userData.parts.muzzle.visible = false;
  }
  hurtPlayer(dmg) {
    const p = this.player; if (p.dead || p.dashT > 0) return;
    p.hp -= dmg; p.hurt = 0; p.flashT = 0.08; this.shake = Math.max(this.shake, 0.15);
    if (p.hp <= 0) { p.dead = PLAYER.respawn; p.hp = 0; this.burst(p.pos.x, 0.6, p.pos.z, 0xe0782f, 30, 4); this.mouse.down = false; }
  }
  coreDistance(pos) { const dx = Math.max(0, Math.abs(pos.x) - 1.5), dz = Math.max(0, Math.abs(pos.z) - 1.5); return Math.hypot(dx, dz); }
  stepAlong(e, field) {
    const tx = Math.round(e.pos.x), tz = Math.round(e.pos.z), here = field.get(M.tileKey(tx, tz));
    if (here === undefined) return null;
    if (here === 0) return new THREE.Vector3(0, 0, 0);
    let best = null, bd = here;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue;
      const d = field.get(M.tileKey(tx + dx, tz + dz)); if (d === undefined) continue;
      if (dx && dz && (field.get(M.tileKey(tx + dx, tz)) === undefined || field.get(M.tileKey(tx, tz + dz)) === undefined)) continue;
      const score = d + (dx && dz ? 0.4 : 0);
      if (score < bd) { bd = score; best = new THREE.Vector3(tx + dx, 0, tz + dz); }
    }
    return best;
  }
  pickTarget(e) {
    const p = this.player, def = e.def, reach = def.range + def.radius;
    if (!p.dead) { const d = Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z); if (d < reach + 0.3) return { kind: 'player', d }; if (def.hunts && d < def.hunts) return { kind: 'hunt', d }; }
    if (def.air && def.hunts) for (const dr of this.drones) if (Math.hypot(dr.pos.x - e.pos.x, dr.pos.z - e.pos.z) < reach + 0.4) return { kind: 'drone', ref: dr };
    const stuck = !def.air && this.groundField.get(M.tileKey(Math.round(e.pos.x), Math.round(e.pos.z))) === undefined;
    if (def.breaker || stuck) {
      let best = null, bd = reach + 0.55 + (stuck ? 1.5 : 0);
      for (const s of this.structures) { if (s.dead) continue; const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s }; } }
      for (const m of this.machines) { if (m.dead) continue; const d = Math.hypot(m.x - e.pos.x, m.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'machine', ref: m }; } }
      if (best) return best;
    }
    if (this.coreDistance(e.pos) < reach) return { kind: 'core' };
    return null;
  }
  updateEnemies(dt) {
    const list = this.enemies;
    for (const e of list) {
      const def = e.def, slowF = e.slow > 0 ? 0.5 : 1; e.slow = Math.max(0, e.slow - dt);
      let speed = def.speed * slowF, goal = null;
      e.attacking = false;
      if (e.state === 'approach') {
        const w = this.windows.get(e.win); if (!w) { e.state = 'inside'; continue; }
        const out = new THREE.Vector3(w.def.x + w.def.nx * 0.9, 0, w.def.z + w.def.nz * 0.9);
        if (e.pos.distanceTo(out) < 0.25) { e.state = w.broken ? 'entering' : 'breaking'; }
        else goal = out; speed = Math.max(speed, 2.2);
      }
      if (e.state === 'breaking') {
        const w = this.windows.get(e.win); e.attacking = true;
        if (w.broken) e.state = 'entering';
        else { w.crack += dt / (def.boss ? 0.6 : 1.5); if (w.crack >= 1) this.breakWindow(w); }
      }
      if (e.state === 'entering') {
        const w = this.windows.get(e.win).def, inPos = new THREE.Vector3(w.x - w.nx, 0, w.z - w.nz);
        if (e.pos.distanceTo(inPos) < 0.2) e.state = 'inside'; else goal = inPos;
      }
      if (e.state === 'inside') {
        if ((e.think -= dt) <= 0) { e.target = this.pickTarget(e); e.think = 0.2 + Math.random() * 0.1; }
        const t = e.target;
        if (t && t.kind === 'hunt' && !this.player.dead) {
          const p = this.player.pos, d = Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
          if (d < def.range + def.radius + 0.3) { e.target = { kind: 'player' }; }
          else {
            const step = new THREE.Vector3(p.x - e.pos.x, 0, p.z - e.pos.z).normalize().multiplyScalar(0.6).add(e.pos);
            goal = this.solid(step.x, step.z) && !M.isCoreTile(Math.round(step.x), Math.round(step.z)) ? this.stepAlong(e, this.airField) : p.clone();
          }
        }
        if (t && t.kind !== 'hunt') { this.enemyAttack(e, t, dt); }
        else if (!goal) {
          const field = def.air ? this.airField : this.groundField;
          goal = this.stepAlong(e, field) || this.stepAlong(e, this.airField) || new THREE.Vector3(0, 0, 0);
          if (this.coreDistance(e.pos) < def.range + def.radius) { goal = null; this.enemyAttack(e, { kind: 'core' }, dt); }
        }
        if (def.emp && (e.special -= dt) <= 0) { e.special = 5; this.emp(e); }
        if (e.type === 'weaver' && (e.special -= dt) <= 0) { e.special = 7; for (let i = 0; i < 3; i++) this.spawn('brood', null, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5))); this.burst(e.pos.x, 0.6, e.pos.z, 0xff4fd8, 20, 3); }
        if (e.type === 'herald') {
          if ((e.special -= dt) <= 0) { e.special = 3.5; this.heraldVolley(e); }
          if (!e.summoned && e.hp < e.maxHp / 2) { e.summoned = true; for (let i = 0; i < 4; i++) this.spawn('roller', null, e.pos.clone().add(new THREE.Vector3(Math.cos(i * 1.57) * 1.5, 0, Math.sin(i * 1.57) * 1.5))); this.banner('EL HERALDO LLAMA AL ENJAMBRE', ''); }
        }
      }
      if (goal) {
        const v = new THREE.Vector3(goal.x - e.pos.x, 0, goal.z - e.pos.z), len = v.length();
        if (len > 0.001) {
          v.multiplyScalar(Math.min(len, speed * dt) / len);
          if (e.state === 'inside') {
            for (const o of list) { if (o === e || o.state !== 'inside') continue; const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, d2 = dx * dx + dz * dz, r = def.radius + o.def.radius; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); v.x += (dx / d) * (r - d) * 0.3; v.z += (dz / d) * (r - d) * 0.3; } }
            const nx = e.pos.x + v.x, nz = e.pos.z + v.z, ok = (x, z) => { const k = M.tileKey(Math.round(x), Math.round(z)); return this.floor.has(k) && !M.isCoreTile(Math.round(x), Math.round(z)) && (def.air || !this.blocked.has(k)); };
            if (ok(nx, e.pos.z)) e.pos.x = nx; if (ok(e.pos.x, nz)) e.pos.z = nz;
          } else e.pos.add(v);
          e.dir.lerp(v.normalize(), 0.25);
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
    if (t.kind === 'player') { tx = this.player.pos.x; tz = this.player.pos.z; if (this.player.dead || Math.hypot(tx - e.pos.x, tz - e.pos.z) > e.def.range + e.def.radius + 0.5) { e.target = null; return; } }
    else if (t.kind === 'structure' || t.kind === 'machine') { if (t.ref.dead) { e.target = null; return; } tx = t.ref.x; tz = t.ref.z; }
    else if (t.kind === 'drone') { if (!this.drones.includes(t.ref)) { e.target = null; return; } tx = t.ref.pos.x; tz = t.ref.pos.z; }
    e.dir.lerp(new THREE.Vector3(tx - e.pos.x, 0, tz - e.pos.z).normalize(), 0.2);
    if ((e.cool -= dt) > 0) return;
    e.cool = 1 / e.def.rate;
    const dmg = e.def.dmg;
    if (t.kind === 'player') this.hurtPlayer(dmg);
    else if (t.kind === 'core') { this.coreHp -= dmg; this.waveStats.coreHit = true; this.shake = Math.max(this.shake, 0.12); this.burst(e.pos.x * 0.6, 1, e.pos.z * 0.6, 0x3ff0d0, 6, 2); V.flash(this.reactor, true); this.reactorFlash = 0.06; }
    else if (t.kind === 'structure') this.damageStructure(t.ref, dmg);
    else if (t.kind === 'machine') this.damageMachine(t.ref, dmg);
    else if (t.kind === 'drone') this.damageDrone(t.ref, dmg);
  }
  breakWindow(w) {
    w.broken = true; w.crack = 1; const d = w.def;
    this.burst(d.x, 0.5, d.z, 0x9fe8ff, 30, 4); this.shake = Math.max(this.shake, 0.25);
  }
  emp(e) {
    this.ringFx(e.pos.x, 0.5, e.pos.z, 0x49e0d0, 2.8, 0.5);
    for (const s of this.structures) if (!s.dead && Math.hypot(s.x - e.pos.x, s.z - e.pos.z) < 2.8) s.off = 2.5;
    for (const d of this.drones) if (Math.hypot(d.pos.x - e.pos.x, d.pos.z - e.pos.z) < 2.8) d.off = 2.5;
    if (!this.player.dead && Math.hypot(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z) < 2.8) this.hurtPlayer(3);
  }
  heraldVolley(e) {
    const target = this.player.dead ? new THREE.Vector3(0, 0, 0) : this.player.pos, base = Math.atan2(target.x - e.pos.x, target.z - e.pos.z);
    for (let i = -3; i <= 3; i++) { const a = base + i * 0.22; this.shoot(new THREE.Vector3(e.pos.x, 1.2, e.pos.z), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(5), 10, 'enemy', 0xff6fd8, 4); }
    this.ringFx(e.pos.x, 2.2, e.pos.z, 0xff6fd8, 1.6, 0.3);
  }
  damageStructure(s, dmg) { s.hp -= dmg; s.flashT = 0.07; V.flash(s.mesh, true); if (s.hp <= 0) this.killStructure(s); }
  killStructure(s, silent) {
    s.dead = true; s.hp = 0; this.scene.remove(s.mesh);
    const g = new THREE.Group(); for (let i = 0; i < 5; i++) V.box(g, 0.18 + Math.random() * 0.2, 0.1 + Math.random() * 0.12, 0.18 + Math.random() * 0.2, (Math.random() - 0.5) * 0.6, 0.06, (Math.random() - 0.5) * 0.6, i % 2 ? 0x2b3038 : 0x4a5566).rotation.y = Math.random() * 3;
    g.position.set(s.x, 0, s.z); s.mesh = g; this.scene.add(g); this.fieldsDirty = true;
    if (!silent) { this.burst(s.x, 0.5, s.z, 0xff9a3c, 26, 4); this.shake = Math.max(this.shake, 0.2); if (this.selected?.ref === s) this.openPanel('select'); }
  }
  damageMachine(m, dmg) {
    m.hp -= dmg; m.flashT = 0.07; V.flash(m.mesh, true);
    if (m.hp <= 0 && !m.dead) { m.dead = true; m.hp = 0; m.mesh.rotation.z = 0.2; this.burst(m.x, 0.8, m.z, 0xff9a3c, 40, 4); this.toast(`¡${M.MODULES[m.id].name} averiado! Vuelve a funcionar al acabar la oleada.`); }
  }
  damageDrone(d, dmg) {
    d.hp -= dmg; d.flashT = 0.07; V.flash(d.mesh, true);
    if (d.hp <= 0) { this.scene.remove(d.mesh); this.drones = this.drones.filter(x => x !== d); this.burst(d.pos.x, 1.4, d.pos.z, 0xd5dde6, 20, 3); this.toast(`Has perdido un ${M.DRONES[d.type].name.toLowerCase()}.`); }
  }
  hitEnemy(e, dmg, source) {
    if (e.hp <= 0) return;
    e.hp -= dmg; e.flashT = 0.06; V.flash(e.mesh, true);
    if (e.hp <= 0) this.killEnemy(e, source);
  }
  killEnemy(e, source) {
    this.enemies = this.enemies.filter(x => x !== e); this.scene.remove(e.mesh);
    const s = this.save, def = e.def, scrap = M.killScrap(e.type, s);
    s.scrap += scrap; s.stats.kills++;
    if (source === 'player') { s.stats.rifleKills++; this.waveStats.rifle++; }
    if (scrap) this.floatText(`+${scrap}⚙`, e.pos.x, 1, e.pos.z, 'scrap');
    const shards = def.shard >= 1 ? def.shard : (Math.random() < (def.shard || 0) ? 1 : 0);
    if (shards) { s.shards += shards; this.floatText(`+${shards}◆`, e.pos.x + 0.3, 1.4, e.pos.z, 'shard'); }
    const big = def.boss ? 4 : def.radius > 0.5 ? 2 : 1;
    this.burst(e.pos.x, def.air ? 0.9 : 0.4, e.pos.z, ENEMY_COLOR[e.type], 14 * big, 2.5 * big);
    this.burst(e.pos.x, def.air ? 0.9 : 0.4, e.pos.z, 0xffffff, 4 * big, 2 * big);
    if (def.boss) { s.stats.bosses++; this.unlock(e.type === 'weaver' ? 'tejedora' : 'heraldo'); this.shake = 1; this.banner(`${def.name.toUpperCase()} HA CAÍDO`, `+${scrap}⚙ +${shards}◆`); }
    this.checkAchievements();
  }
  shoot(from, vel, dmg, source, color, life) {
    const mesh = new THREE.Mesh(V.BOX, V.mat(color, color));
    const big = source === 'enemy'; mesh.scale.set(big ? 0.22 : 0.07, big ? 0.22 : 0.07, big ? 0.22 : 0.42);
    mesh.position.copy(from); mesh.rotation.y = Math.atan2(vel.x, vel.z); this.scene.add(mesh);
    this.bullets.push({ mesh, pos: from.clone(), vel, dmg, source, life, color });
  }
  updateBullets(dt) {
    const keep = [];
    for (const b of this.bullets) {
      b.pos.addScaledVector(b.vel, dt); b.life -= dt; b.mesh.position.copy(b.pos);
      let hit = false;
      const k = M.tileKey(Math.round(b.pos.x), Math.round(b.pos.z)), wall = !this.floor.has(k), win = wall && this.windowKeys.has(k);
      if (b.source === 'enemy') {
        const p = this.player;
        if (!p.dead && Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) < 0.45) { this.hurtPlayer(b.dmg); hit = true; }
        for (const d of this.drones) if (!hit && Math.hypot(d.pos.x - b.pos.x, d.pos.z - b.pos.z) < 0.4) { this.damageDrone(d, b.dmg); hit = true; }
        for (const s of this.structures) if (!hit && !s.dead && Math.abs(s.x - b.pos.x) < 0.5 && Math.abs(s.z - b.pos.z) < 0.5) { this.damageStructure(s, b.dmg); hit = true; }
        if (!hit && M.isCoreTile(Math.round(b.pos.x), Math.round(b.pos.z))) { this.coreHp -= b.dmg; this.waveStats.coreHit = true; hit = true; }
        if (!hit && wall && !win && b.life < 3.6) hit = true;
      } else {
        for (const e of this.enemies) { if (Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) < e.def.radius + 0.15) { this.hitEnemy(e, b.dmg, b.source); hit = true; break; } }
        if (!hit && wall && !win) hit = true;
      }
      if (hit || b.life <= 0) { this.scene.remove(b.mesh); if (hit) this.burst(b.pos.x, b.pos.y, b.pos.z, b.color, 4, 1.5); }
      else keep.push(b);
    }
    this.bullets = keep;
  }
  updateStructures(dt) {
    for (const s of this.structures) {
      if (s.dead) continue;
      if (s.flashT > 0 && (s.flashT -= dt) <= 0) V.flash(s.mesh, false);
      s.fired = Math.max(0, s.fired - dt);
      if (s.type === 'wall') continue;
      if (s.off > 0) { s.off -= dt; if (Math.random() < dt * 8) this.burst(s.x, 0.9, s.z, 0x49e0d0, 1, 1); continue; }
      const st = M.structureStats(s.type, s.lvl);
      let target = null, bd = st.range;
      for (const e of this.enemies) { if (e.state === 'approach') continue; const d = Math.hypot(e.pos.x - s.x, e.pos.z - s.z); if (d < bd) { bd = d; target = e; } }
      const head = s.mesh.userData.parts.head;
      if (target && head) { const want = Math.atan2(target.pos.x - s.x, target.pos.z - s.z); let diff = want - s.aim; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); s.aim += diff * Math.min(1, dt * 12); head.rotation.y = s.aim; }
      if ((s.cool -= dt) > 0 || !target) continue;
      s.cool = 1 / st.rate; s.fired = 0.08;
      if (s.type === 'pulse') {
        const from = new THREE.Vector3(s.x + Math.sin(s.aim) * 0.5, 0.6, s.z + Math.cos(s.aim) * 0.5), v = new THREE.Vector3(target.pos.x - from.x, 0, target.pos.z - from.z).normalize().multiplyScalar(18);
        this.shoot(from, v, st.dmg, 'turret', 0x55f0ff, 0.6);
      } else if (s.type === 'arc') {
        const hitList = [target]; let cur = target;
        while (hitList.length < st.chain) { let next = null, nd = 2.6; for (const e of this.enemies) { if (hitList.includes(e) || e.state === 'approach') continue; const d = cur.pos.distanceTo(e.pos); if (d < nd) { nd = d; next = e; } } if (!next) break; hitList.push(next); cur = next; }
        const pts = [new THREE.Vector3(s.x, 1.0, s.z), ...hitList.map(e => new THREE.Vector3(e.pos.x, e.def.air ? 0.9 : 0.4, e.pos.z))];
        this.lightning(pts, 0xd9ccff); hitList.forEach(e => this.hitEnemy(e, st.dmg, 'turret'));
        this.flashLight.position.set(s.x, 1.2, s.z); this.flashLight.intensity = 8; this.flashLight.color.set(0xb7a6ff);
      } else if (s.type === 'cryo') {
        this.ringFx(s.x, 0.3, s.z, 0xaee9ff, st.range, 0.35);
        for (const e of [...this.enemies]) if (e.state !== 'approach' && Math.hypot(e.pos.x - s.x, e.pos.z - s.z) < st.range) { e.slow = 1.3; this.hitEnemy(e, st.dmg, 'turret'); }
      }
    }
    for (const m of this.machines) if (m.flashT > 0 && (m.flashT -= dt) <= 0) V.flash(m.mesh, false);
  }
  updateDrones(dt) {
    let i = 0;
    for (const d of this.drones) {
      if (d.flashT > 0 && (d.flashT -= dt) <= 0) V.flash(d.mesh, false);
      const def = M.DRONES[d.type];
      let goal;
      d.heal = null;
      if (d.type === 'sentinel') {
        const center = this.player.dead ? new THREE.Vector3(0, 0, 0) : this.player.pos, a = this.animT * 0.8 + i * 2.1;
        goal = new THREE.Vector3(center.x + Math.cos(a) * 1.4, 0, center.z + Math.sin(a) * 1.4);
        if (d.off > 0) d.off -= dt;
        else if ((d.cool -= dt) <= 0) {
          let target = null, bd = def.range;
          for (const e of this.enemies) { if (e.state === 'approach') continue; const dd = Math.hypot(e.pos.x - d.pos.x, e.pos.z - d.pos.z); if (dd < bd) { bd = dd; target = e; } }
          if (target) { d.cool = 1 / def.rate; const from = new THREE.Vector3(d.pos.x, 1.3, d.pos.z), v = new THREE.Vector3(target.pos.x - d.pos.x, 0, target.pos.z - d.pos.z).normalize().multiplyScalar(16); this.shoot(from, v, def.dmg, 'drone', 0xffb46a, 0.5); d.mesh.rotation.y = Math.atan2(v.x, v.z); }
        }
      } else {
        let best = null, bf = 0.999;
        for (const s of this.structures) { if (s.dead) continue; const f = s.hp / s.maxHp; if (f < bf) { bf = f; best = { pos: new THREE.Vector3(s.x, 0, s.z), heal: a => { s.hp = Math.min(s.maxHp, s.hp + a); } }; } }
        for (const m of this.machines) { if (m.dead) continue; const f = m.hp / m.maxHp; if (f < bf) { bf = f; best = { pos: new THREE.Vector3(m.x, 0, m.z), heal: a => { m.hp = Math.min(m.maxHp, m.hp + a); } }; } }
        if (this.coreHp / this.coreMax < bf) best = { pos: new THREE.Vector3(1.6, 0, 1.6), heal: a => { this.coreHp = Math.min(this.coreMax, this.coreHp + a); } };
        goal = best ? best.pos.clone().add(new THREE.Vector3(0.6, 0, 0.6)) : new THREE.Vector3(-1.8 + i, 0, 2);
        if (d.off > 0) d.off -= dt;
        else if (best && d.pos.distanceTo(goal) < 1.2) { best.heal(def.heal * dt); d.heal = best.pos; }
      }
      const v = goal.sub(d.pos); const len = v.length();
      if (len > 0.05) d.pos.addScaledVector(v, Math.min(1, (dt * 4.5) / Math.max(len, 0.5)) * (len > 4 ? 1.6 : 1));
      i++;
    }
  }

  // ---------------- Effects ----------------
  burst(x, y, z, color, n, speed = 2) {
    const c = this.tmpColor.set(color);
    for (let i = 0; i < n; i++) {
      const id = this.pNext = (this.pNext + 1) % this.pN, p = this.pData[id];
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (0.3 + Math.random() * 0.7);
      Object.assign(p, { x, y, z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * s, vy: Math.abs(u) * s * 0.8 + 0.5, vz: Math.sin(a) * Math.sqrt(1 - u * u) * s, life: 0.4 + Math.random() * 0.5, s: 0.05 + Math.random() * 0.08 });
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
    for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1]; for (let k = 0; k < 5; k++) { const p = a.clone().lerp(b, k / 5); if (k) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)); pts.push(p); } }
    pts.push(points[points.length - 1]);
    const obj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true }));
    this.scene.add(obj); this.effects.push({ obj, life: 0.14, max: 0.14, kind: 'line' });
  }
  floatText(text, x, y, z, kind) {
    const el = document.createElement('div'); el.className = `dv-float ${kind}`; el.textContent = text; this.worldLayer.append(el);
    this.floaters.push({ el, pos: new THREE.Vector3(x, y, z), life: 1 });
  }
  project(pos) {
    const v = pos.clone().project(this.camera);
    return [(v.x + 1) / 2 * this.viewW, (1 - v.y) / 2 * this.viewH];
  }
  visuals(dt) {
    const t = this.animT, p = this.player;
    // Camera follows the marine, leaning a little toward the cursor.
    const look = p.pos.clone().lerp(this.aim, this.phase === 'wave' ? 0.18 : 0.1);
    this.camTarget.lerp(look, Math.min(1, dt * 5));
    const sx = (Math.random() - 0.5) * this.shake, sz = (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 2.5);
    this.camera.position.set(this.camTarget.x + sx, 17, this.camTarget.z + 16 + sz); this.camera.lookAt(this.camTarget.x + sx, 0, this.camTarget.z + sz);
    this.sun.position.set(this.camTarget.x - 9, 20, this.camTarget.z + 6); this.sun.target.position.set(this.camTarget.x, 0, this.camTarget.z);
    this.space.position.set(this.camTarget.x * 0.6, 0, this.camTarget.z * 0.6); this.space.rotation.y = t * 0.004;
    this.dust.position.set(this.camTarget.x * 0.3 + Math.sin(t * 0.05) * 3, 0, this.camTarget.z * 0.3 + t * 0.15 % 40);
    this.playerLight.position.set(p.pos.x, 1.6, p.pos.z);
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 60);
    this.coreLight.intensity = 26 + Math.sin(t * 4) * 6 * (2 - this.coreHp / (this.coreMax || 1));
    V.animateMarine(p.mesh, t, p.moving, p.firing);
    if (p.flashT > 0) { V.flash(p.mesh, true); if ((p.flashT -= dt) <= 0) V.flash(p.mesh, false); }
    V.animateReactor(this.reactor, t, this.coreHp / (this.coreMax || 1));
    if (this.reactorFlash > 0 && (this.reactorFlash -= dt) <= 0) V.flash(this.reactor, false);
    for (const e of this.enemies) {
      e.mesh.position.set(e.pos.x, 0, e.pos.z);
      if (e.dir.lengthSq() > 0.0001) { const want = Math.atan2(e.dir.x, e.dir.z); let diff = want - e.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); e.mesh.rotation.y += diff * Math.min(1, dt * 10); }
      if (e.type === 'herald') { const pp = e.mesh.userData.parts.pupil, dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z; pp.position.x = clamp(dx * 0.03, -0.18, 0.18); }
      V.animateEnemy(e.mesh, e.type, t, e);
      if (e.slow > 0 && Math.random() < dt * 6) this.burst(e.pos.x, 0.6, e.pos.z, 0xaee9ff, 1, 0.5);
    }
    for (const s of this.structures) if (!s.dead) V.animateStructure(s.mesh, s.type, t, s);
    for (const m of this.machines) V.animateMachine(m.mesh, m.id, t, m.dead || this.machines.length === 0);
    for (const d of this.drones) {
      d.mesh.position.set(d.pos.x, 0, d.pos.z); V.animateDrone(d.mesh, t, d.seed);
      if (d.heal && Math.random() < dt * 20) this.burst(lerp(d.pos.x, d.heal.x, Math.random()), lerp(1.3, 0.4, Math.random()), lerp(d.pos.z, d.heal.z, Math.random()), 0x6dff9c, 1, 0.3);
      if (d.off > 0 && Math.random() < dt * 8) this.burst(d.pos.x, 1.4, d.pos.z, 0x49e0d0, 1, 1);
    }
    // Windows: cracks and alarms.
    for (const w of this.windows.values()) {
      const parts = w.mesh.userData.parts, n = Math.floor(w.crack * 5.99);
      parts.glass.visible = !w.broken; parts.cracks.forEach((c, i) => { c.visible = !w.broken && i < n; });
      const alarm = (this.phase === 'build' && w.warn) || (this.phase === 'wave' && (w.broken || w.crack > 0));
      parts.alarm.material = alarm && Math.sin(t * 8) > 0 ? V.ALARM_ON : V.ALARM_OFF;
      if (w.broken && this.phase === 'wave' && Math.random() < dt * 10) this.burst(w.def.x, 0.5, w.def.z, 0x9fe8ff, 1, 1);
    }
    for (const h of this.holos || []) { const a = h.state === 'available' ? 0.55 + Math.sin(t * 3) * 0.25 : 0.2; h.edges.material.opacity = a; h.plane.material.opacity = h.state === 'available' ? 0.06 + Math.sin(t * 3) * 0.04 : 0.03; }
    if (this.dockAnim) {
      const da = this.dockAnim; da.t = Math.min(1, da.t + dt / 1.6);
      this.areaGroups[da.id]?.position.copy(da.from).multiplyScalar(1 - ease(da.t));
      if (da.t >= 1) { const m = this.machines.find(m => m.id === da.id); if (m) { m.mesh.visible = true; const a = M.AREAS[da.id]; this.burst(m.x, 0.5, m.z, 0xffe27a, 40, 4); this.burst((a.x0 + a.x1) / 2, 0.4, (a.z0 + a.z1) / 2, 0x55f0ff, 30, 3); } this.shake = 0.4; this.dockAnim = null; }
    }
    // Ghost of the structure being placed.
    if (this.tool && this.mouse.inside) {
      const tile = this.hoverTile();
      if (tile) { this.ghost.visible = true; this.ghost.position.set(tile.x, 0, tile.z); const ok = this.placeable(tile) && this.save.scrap >= M.STRUCTURES[this.tool].cost; const col = ok ? 0x55f0ff : 0xff4a4a; this.ghostBox.material = V.mat(col, col, 0.5); this.ghostRing.material.color.set(col); }
    } else this.ghost.visible = false;
    const sel = this.selected?.ref; this.selRing.visible = Boolean(sel); if (sel) { this.selRing.position.set(sel.x, 0.04, sel.z); this.selRing.rotation.z = t; }
    // Particles.
    const dm = this.dummy;
    for (let i = 0; i < this.pN; i++) {
      const q = this.pData[i]; if (q.life <= 0) { if (q.max) { q.max = 0; dm.scale.setScalar(0); dm.position.set(0, -50, 0); dm.updateMatrix(); this.parts.setMatrixAt(i, dm.matrix); } continue; }
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy -= dt * 3; q.vx *= 0.97; q.vz *= 0.97; if (q.y < 0.03) { q.y = 0.03; q.vy *= -0.3; }
      dm.position.set(q.x, q.y, q.z); dm.scale.setScalar(q.s * Math.max(0, q.life / q.max)); dm.rotation.set(q.x * 3, q.z * 3, 0); dm.updateMatrix(); this.parts.setMatrixAt(i, dm.matrix);
    }
    this.parts.instanceMatrix.needsUpdate = true;
    for (const fx of this.effects) { fx.life -= dt; const k = 1 - fx.life / fx.max; if (fx.kind === 'ring') { fx.obj.scale.setScalar(0.2 + k * fx.radius); fx.obj.material.opacity = 0.8 * (1 - k); } else fx.obj.material.opacity = fx.life / fx.max; if (fx.life <= 0) { this.scene.remove(fx.obj); fx.obj.geometry.dispose(); fx.obj.material.dispose(); } }
    this.effects = this.effects.filter(fx => fx.life > 0);
    // HTML layer: labels, floating numbers and health bars.
    for (const l of this.labels) { const [x, y] = this.project(l.pos); l.el.style.transform = `translate(${x}px, ${y}px)`; }
    for (const f of this.floaters) { f.life -= dt; f.pos.y += dt * 0.9; const [x, y] = this.project(f.pos); f.el.style.transform = `translate(${x}px, ${y}px)`; f.el.style.opacity = Math.min(1, f.life * 2); if (f.life <= 0) f.el.remove(); }
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.drawBars();
  }
  drawBars() {
    if (!this.barPool) this.barPool = [];
    const items = [];
    for (const e of this.enemies) if (!e.def.boss && e.hp < e.maxHp) items.push([e.pos, e.def.air ? 1.5 : 1.1, e.hp / e.maxHp, 'foe']);
    for (const s of this.structures) if (!s.dead && s.hp < s.maxHp) items.push([new THREE.Vector3(s.x, 0, s.z), 1.2, s.hp / s.maxHp, s.off > 0 ? 'off' : 'own']);
    for (const m of this.machines) if (!m.dead && m.hp < m.maxHp) items.push([new THREE.Vector3(m.x, 0, m.z), 1.6, m.hp / m.maxHp, 'own']);
    for (const d of this.drones) if (d.hp < d.maxHp) items.push([d.pos, 2, d.hp / d.maxHp, 'own']);
    while (this.barPool.length < items.length) { const el = document.createElement('div'); el.className = 'dv-hpbar'; el.innerHTML = '<i></i>'; this.worldLayer.append(el); this.barPool.push(el); }
    this.barPool.forEach((el, i) => {
      const it = items[i]; if (!it) { if (!el.hidden) el.hidden = true; return; }
      el.hidden = false; const [x, y] = this.project(new THREE.Vector3(it[0].x, it[1], it[0].z));
      el.style.transform = `translate(${x}px, ${y}px)`; el.className = `dv-hpbar ${it[3]}`; el.firstChild.style.width = `${Math.max(0, it[2]) * 100}%`;
    });
  }
}
