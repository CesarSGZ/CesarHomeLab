// DERIVA in first person. The fight is the one of the tactical view and so is the picture: the same scene, with its turrets, creatures, shots and
// attacks, seen from your marine's eyes (until December 2026 it was a separate, darker world where every creature looked the same and turrets were
// little boxes). Round it goes the inside of the station (shell.js): tall walls, windows, roofs and door frames that from above would be in the way.
// This file is the eyes, the hands (aim, build, repair, upgrade) and the visor: what is behind you, what hurts you and what falls.
import * as T from '../vendor/three.module.min.js';
import { EYE_HEIGHT, Navigator } from './navigation.js';
import { Shell, clearView } from './shell.js';
import { rifleModel, animateRifle } from './armeria.js';
import { tileKey, STRUCTURES, isCoreTile, upgradeCost } from '../deriva-model.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const box = new T.BoxGeometry(), up = new T.Vector3(0, 1, 0), v3 = new T.Vector3(), FOG = 0x1b2440;
const RED = '#ff5a4a', AMBER = '#ffc45a', GREEN = '#6dffa8', CYAN = '#7ef0ff', WHITE = '#f2f7ff', BLUE = '#8fb8ff';
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// How much the rifle helps (key T). «Con ayuda»: the shot bends towards whoever is under the sight. «Automática»: it also fires by itself at
// the nearest one in front, like the tactical view does all round. «Libre»: the bullet goes exactly where you look.
export const AIMS = { ayuda: { name: 'Con ayuda', cone: 0.075 }, auto: { name: 'Automática', cone: 0.075 }, libre: { name: 'Libre', cone: 0 } };

export function bevel(radius=0.1) {
  const geo=new T.BoxGeometry(1,1,1,6,6,6), p=geo.attributes.position, n=geo.attributes.normal;
  const edge=0.5-radius;
  const bend=x=>Math.abs(x)<0.16?0:Math.sign(x)*(edge+radius*(Math.round(Math.abs(x)*6)-1)/2);
  for (let i=0;i<p.count;i++) {
    v3.set(bend(p.getX(i)),bend(p.getY(i)),bend(p.getZ(i)));
    const a=v3.clone().clampScalar(-edge,edge);
    v3.sub(a).normalize();
    n.setXYZ(i,v3.x,v3.y,v3.z);
    a.addScaledVector(v3,radius);
    p.setXYZ(i,a.x,a.y,a.z);
  }
  return geo;
}

export class Helmet {
  constructor(g) {
    this.g = g; this.mode = 'ayuda'; try { const m = localStorage.getItem('deriva:aim'); if (AIMS[m]) this.mode = m; } catch {}
    this.button = g.stage.querySelector('[data-helmet]'); this.button.hidden = g.touch; this.button.onclick = () => { this.resume = false; this.toggle(); };
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === g.canvas) { if (!this.on) document.exitPointerLock(); else { this.locked = true; this.fallback = false; } }
      else if (this.locked) { this.locked = false; if (this.on && !this.leaving) { this.exit(); if (g.phase === 'wave' && g.playing()) g.togglePause(true); } }
    });
    document.addEventListener('pointerlockerror', () => { if (this.on) this.fallback = true; });
    window.addEventListener('pointerup', e => { if (e.button === 0) { this.trigger = false; if (this.on && g.dozing) g.endDoze(); } if (e.button === 2) this.focus = false; });
    window.addEventListener('blur', () => this.exit());
  }
  canEnter() { const g = this.g; return g.playing() && !g.line && !g.raid && g.el.overlay.hidden && !g.player.dead && !g.dragBuild && !g.dozing; }
  // The parts you put on in the armoury, on top of this gun (which points to -z): rebuilt when they change.
  dressGun() {
    if (!this.gun) return;
    const b = this.g.save ? Object.values(this.g.save.rifle?.on || {}).join(',') : ''; if (b === this.kitKey && this.kit) return; this.kitKey = b;
    if (this.kit) this.gun.remove(this.kit); this.kit = rifleModel({ b: 'estandar', m: 'estandar', s: 'hierro', c: 'estandar', ...(this.g.save?.rifle?.on || {}) }, { bare: true }); this.kit.rotation.y = Math.PI; this.kit.position.set(0, 0.01, -0.06); this.gun.add(this.kit);
  }
  toggle() {
    const g = this.g; if (this.on) { this.resume = false; this.exit(); return; } if (!this.canEnter()) return;
    if (!this.eye) this.setup(); if (g.clean) g.combatView(false);
    g.openPanel(null); g.setTool(null); g.setDozer(null); g.cancelMove(); g.selected = null; g.stage.focus({ preventScroll: true }); g.pan = null; g.camFree = g.camFocus = null; g.sound.start();
    this.speed = g.speed; g.setSpeed(1); this.on = true; this.dressGun(); g.resize(); g.stage.classList.add('in-helmet'); this.hud.hidden = false;
    const back = this.resume && this.yaw !== undefined; this.resume = false;
    if (!back) {
      this.pitch = -0.1; this.yaw = g.player.yaw - Math.PI;
      const e = g.phase === 'wave' && g.nearestEnemy(g.player.pos, 14); if (e) this.yaw = Math.atan2(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z);
    }
    this.kick = this.hit = this.zoom = this.step = this.elapsed = this.beat = this.gasp = 0; this.hurts = []; this.trigger = this.focus = false; this.lock = null; this.near = 99; g.mouse.inside = true;
    this.fallback = !g.canvas.requestPointerLock; try { g.canvas.requestPointerLock?.()?.catch(() => { this.fallback = true; }); } catch { this.fallback = true; }
  }
  // back: come in again by itself as soon as whatever interrupted (a choice, being down) is over.
  exit(back = false) {
    if (!this.on) return; const g = this.g; this.on = this.trigger = this.focus = false; this.resume = back;
    this.leaving = true; if (document.pointerLockElement === g.canvas) document.exitPointerLock(); this.leaving = this.locked = false;
    g.setTool(null); g.setDozer(null); g.mouse.inside = false; g.el.tip.hidden = true; g.stage.classList.remove('in-helmet', 'visor-map', 'visor-tools');
    this.hud.hidden = true; g.setSpeed(this.speed); g.resize(); g.keys.clear(); g.player.target = null;
  }
  look(e) { if (!this.locked && !e.buttons) return; const k = this.focus ? 0.0011 : 0.0022; this.yaw -= e.movementX * k; this.pitch = clamp(this.pitch - e.movementY * k, -1.35, 1.2); }
  move(d) { return d.applyAxisAngle(up, this.yaw); }
  // Where the sight meets the floor, no further than `range` (abilities and building).
  // Higher at the controls of a turret, and much higher as a giant.
  get eyeY() { const g = this.g; return EYE_HEIGHT + (g.gunner?.on ? 0.55 : 0) + (g.giant ? 0.6 * g.giant.k : 0); }
  point(range) { const d = clamp(this.eyeY / Math.tan(Math.max(0.01, -this.pitch)), 0.6, range); return this.g.player.pos.clone().add(this.move(new T.Vector3(0, 0, -d))); }
  tile() { const p = this.point(9); return { x: Math.round(p.x), z: Math.round(p.z), point: p }; }

  // ---------------- Hands ----------------
  press(e) {
    const g = this.g; if (!this.locked && g.canvas.requestPointerLock) { try { g.canvas.requestPointerLock()?.catch(() => { this.fallback = true; }); } catch {} }
    if (e.button === 1) { this.yaw += Math.PI; return; }
    if (e.button === 2) { if (g.tool) g.setTool(null); else if (g.dozer) g.setDozer(null); else this.focus = true; return; }
    if (e.button !== 0) return; if (g.tool) { g.place(); return; } this.trigger = true;
  }
  wheel(e) { const g = this.g; if (g.tool && g.levelable(g.tool)) g.setBuildLevel(g.toolLevel() - Math.sign(e.deltaY)); }
  // Keys that mean something else with the visor on. Returns true when it is dealt with.
  key(k, repeat) {
    if (k === 'tab' || k === 'shift') return true;
    if (k === 't') {
      if (!repeat) { const l = Object.keys(AIMS); this.mode = l[(l.indexOf(this.mode) + 1) % l.length]; try { localStorage.setItem('deriva:aim', this.mode); } catch {} this.say(`Puntería: ${AIMS[this.mode].name}`); }
      return true;
    }
    if (k === 'f') { if (!repeat) this.work('up'); return true; } if (k === 'b') { if (!repeat) this.work('fix'); return true; }
    return k === 'x';
  }
  say(text, secs = 2) { this.note = { text, t: this.elapsed + secs }; }
  // Upgrade (F) or repair (B) what is under the sight, at the same price and with the same rules as from above.
  work(what) {
    const g = this.g, a = this.looked;
    if (!a) { if (what === 'fix' && g.phase === 'build') g.repairAll(); else this.say(what === 'fix' ? 'Mira de cerca lo que quieras reparar' : 'Mira de cerca lo que quieras mejorar'); return; }
    if (what === 'fix') { const c = g.repairCostOf(a); if (!c) { this.say('Está entero'); return; } if (g.save.scrap < c) { this.say('Te falta chatarra'); return; } }
    else { if (a.kind !== 'structure' && a.kind !== 'hatch') return; if (a.kind === 'structure' && g.save.scrap < upgradeCost(a.ref.type, a.ref.lvl)) { this.say('Te falta chatarra'); return; } }
    g.selected = a; if (what === 'fix') g.repairSelected(); else if (a.kind === 'hatch') g.hatchUpgrade(a.ref); else g.upgradeSelected(); g.selected = null;
  }

  // ---------------- Eyes ----------------
  // Who the sight is on: the one closest to it in angle, seen as a body with its height. cone: how far off it may be.
  under(range, cone) {
    const g = this.g, p = g.player.pos, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), slope = Math.tan(this.pitch); let best = null, score = Infinity;
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.under || !g.targetable(e, p, range)) continue; const x = e.pos.x - p.x, z = e.pos.z - p.z, f = -x * sin - z * cos; if (f < 0.05) continue;
      const r = e.def.radius * (e.scale || 1), side = Math.max(0, Math.abs(x * cos - z * sin) - r - 0.08), top = Math.max(1.2, r * 3) + e.mesh.position.y, y = EYE_HEIGHT + slope * f, high = y > top ? y - top : y < 0 ? -y : 0;
      const d = Math.hypot(x, z), off = Math.hypot(side, high * 0.7) / Math.max(1, d); if (off > cone) continue;
      const s = off * 8 + d * 0.02 + (e.def.boss ? -0.05 : 0); if (s < score && this.clear(e.pos.x, e.pos.z)) { score = s; best = e; }
    }
    return best;
  }
  // Direction of the next shot: yaw of the bullet and how much it climbs per tile.
  shotAt() {
    const p = this.g.player.pos, e = this.lock; if (!e || e.hp <= 0) return { yaw: this.yaw + Math.PI, slope: Math.tan(this.pitch) };
    const x = e.pos.x - p.x, z = e.pos.z - p.z, d = Math.max(0.35, Math.hypot(x, z)), top = Math.max(1.2, e.def.radius * (e.scale || 1) * 3) + e.mesh.position.y, y = clamp(this.eyeY + Math.tan(this.pitch) * d, 0.3, top * 0.8);
    return { yaw: Math.atan2(x, z), slope: (y - this.eyeY) / d };
  }
  // Once per step of the game, before the rifle: who is locked and whether it fires.
  think() {
    const g = this.g, p = g.player.pos, A = AIMS[this.mode]; this.lock = this.mode === 'libre' ? null : this.under(11, A.cone); if (g.tool || g.dozer) return false; if (this.mode !== 'auto') return this.trigger;
    if (!this.lock) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), front = e => { const x = e.pos.x - p.x, z = e.pos.z - p.z; return (-x * sin - z * cos) / (Math.hypot(x, z) || 1) > 0.72 && this.clear(e.pos.x, e.pos.z); };
      const b = g.bossIn(p, 7.5); this.lock = b && front(b) ? b : g.nearestEnemy(p, 7.5, front);
    }
    return Boolean(this.lock) || this.trigger;
  }
  shot(charged) { this.kick = 1; this.hot = charged; const s = this.g.sound; s.blip(charged ? 156 : 118, 0.12, 0.08, 'triangle', 0.3); s.noise(0.09, 0.05, 900); }
  // What of yours is under the sight, up close.
  lookAtOwn() {
    const g = this.g, p = g.player.pos, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), s = Math.tan(this.pitch);
    if (this.ownAt !== g.structures.length || (this.ownN = (this.ownN || 0) + 1) > 30) { this.ownN = 0; this.ownAt = g.structures.length; this.own = new Map(g.structures.map(x => [tileKey(x.x, x.z), x])); }
    for (let d = 0.7; d < 7; d += 0.2) {
      const x = p.x - sin * d, z = p.z - cos * d, y = this.eyeY + s * d; if (y < -0.1) break; if (y > 1.7) continue; const tx = Math.round(x), tz = Math.round(z), o = this.own.get(tileKey(tx, tz));
      if (o && y < (o.dead ? 0.5 : 1.35)) return { kind: 'structure', ref: o }; const m = g.machines.find(q => q.x === tx && q.z === tz); if (m) return { kind: 'machine', ref: m };
      if (isCoreTile(tx, tz)) return { kind: 'reactor', ref: { x: 0, z: 0 } };
      for (const h of g.hatches.values()) if (h.def.tiles.some(([a, b]) => Math.abs(a - x) < 0.6 && Math.abs(b - z) < 0.6)) return { kind: 'hatch', ref: h };
      for (const h of g.holes.values()) if (Math.abs(h.x - x) < 0.6 && Math.abs(h.z - z) < 0.6) return { kind: 'hole', ref: h };
    }
    return null;
  }
  clear(x, z) { const g = this.g, p = g.player.pos; return clearView(g.floor, g.passKeys, p.x, p.z, x, z); }
  sees(x, y, z, r) { for (const q of this.frustum.planes) if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant < -r) return false; return true; }
  setup() {
    this.nav = new Navigator(); this.shell = new Shell(); const c = this.eye = new T.PerspectiveCamera(82, 1, 0.06, 260); this.frustum = new T.Frustum(); this.matrix = new T.Matrix4(); c.userData.helmetFrustum = this.frustum;
    this.hidden = []; this.hurts = []; this.fog = new T.Fog(FOG, 20, 85);
    this.hud = document.createElement('canvas'); this.hud.className = 'dv-visor'; this.g.canvas.after(this.hud); this.ctx = this.hud.getContext('2d');
    // The sky round the station: a dome with stars and a band of nebula, instead of the flat sky of the tactical view.
    this.dome = new T.Mesh(new T.SphereGeometry(200, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { tint: { value: new T.Color(0x4a6aff) }, alarm: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 tint; uniform float alarm;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          vec3 v = normalize(d); float cloud = n(v * 3.0) * 0.6 + n(v * 7.0) * 0.3 + n(v * 15.0) * 0.1, band = exp(-pow((v.y - 0.28 - v.x * 0.25) * 3.2, 2.0));
          vec3 c = mix(vec3(0.042, 0.058, 0.13), vec3(0.016, 0.02, 0.055), smoothstep(0.0, 0.7, v.y));
          c += tint * band * smoothstep(0.35, 0.8, cloud) * 0.3 + vec3(0.5, 0.08, 0.06) * alarm * (1.0 - smoothstep(0.0, 0.5, abs(v.y))) * 0.22;
          vec3 q = v * 95.0, g = floor(q); float s = h(g);
          if (s > 0.985) c += vec3(0.8, 0.9, 1.0) * smoothstep(0.22, 0.0, length(fract(q) - 0.5)) * (0.35 + 0.65 * h(g + 3.0));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` }));
    this.dome.userData.plain = true; this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    this.fill = new T.HemisphereLight(0xbfd0ff, 0x3a3048, 1);
    this.weapon = new T.Scene(); this.gun = new T.Group(); this.weapon.add(this.gun, new T.HemisphereLight(0xd8ecff, 0x5a4660, 2.4));
    const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(-2, 4, 1); this.weapon.add(key); this.hand = new T.PerspectiveCamera(58, 1, 0.01, 4);
    const receiver=bevel(0.13);
    const block = (x,y,z,w,h,d,color,lit = false) => {
      const m = new T.Mesh(receiver, lit ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color, metalness: 0.38, roughness: 0.52}));
      m.position.set(x,y,z);
      m.scale.set(w,h,d);
      this.gun.add(m);
      return m;
    };
    const steel = 0x364250, dark = 0x10151d, bone = 0xa2adb0, glow = 0x63fff4;
    block(0,0,0,0.135,0.15,0.58,dark);
    block(0,0.042,0.022,0.15,0.08,0.36,steel);
    block(0,0.015,-0.36,0.084,0.085,0.26,steel);
    block(0,0.018,-0.48,0.109,0.11,0.11,dark);
    block(0,-0.091,-0.21,0.16,0.104,0.2,dark);
    block(-0.109,-0.165,-0.07,0.125,0.14,0.42,steel).rotation.y = -0.58;
    for (let i=0; i<5; i++) {
      block(0,0.02,-0.21-i*0.035,0.155,0.119,0.022,steel);
      block(0,0.086,0.02+i*0.034,0.094,0.013,0.021,dark);
    }
    for (const s of [-1,1]) {
      block(s*0.073,0.014,0.087,0.018,0.104,0.222,bone);
      block(s*0.083,0.024,0.083,0.005,0.018,0.125,0xff682f,true);
      block(s*0.054,0.136,-0.062,0.015,0.11,0.038,steel);
      block(s*0.043,0.13,-0.04,0.006,0.026,0.005,glow,true);
    }
    block(0,0.19,-0.062,0.117,0.015,0.038,steel);
    block(0,0.058,0.212,0.076,0.012,0.01,glow,true);
    for (let i=0;i<7;i++) {
      block(-0.078,0.008,-0.032-i*0.019,0.008,0.06,0.012,steel).rotation.x=-0.26;
      block(-0.044+i*0.014,0.031,0.296,0.009,0.023,0.005,i<5?glow:0xff7840,true);
    }
    block(0,-0.024,0.295,0.106,0.039,0.009,steel);
    for (const side of [-1,1]) {
      block(side*0.061,0.005,0.263,0.018,0.102,0.07,bone);
      block(side*0.06,0.055,0.264,0.02,0.012,0.074,0xff7840,true);
    }
    for (const sign of [-1,1]) {
      for (let i=0;i<5;i++) {
        const screw=new T.Mesh(new T.CylinderGeometry(0.006,0.006,0.014,8),new T.MeshStandardMaterial({color:0x9caab2,metalness:0.65}));
        screw.rotation.z=Math.PI/2;
        screw.position.set(sign*0.082,-0.009,0.016+i*0.042);
        this.gun.add(screw);
      }
    }
    const glove=new T.MeshStandardMaterial({color:0x202c34,roughness:0.74});
    const joint=new T.CapsuleGeometry(1,1.5,5,10);
    for (let i=0;i<4;i++) {
      const finger=new T.Mesh(joint,glove);
      finger.scale.set(0.022,0.032,0.021);
      finger.position.set(-0.085,-0.061,-0.32+i*0.044);
      finger.rotation.z=-0.39;
      this.gun.add(finger);
      block(-0.108,-0.05,-0.32+i*0.044,0.026,0.048,0.034,steel).rotation.z=-0.39;
    }
    const thumb=new T.Mesh(joint,glove);
    thumb.scale.set(0.025,0.046,0.024);
    thumb.rotation.x=-1.24; thumb.position.set(-0.107,0.012,-0.19);
    this.gun.add(thumb);
    block(-0.15,-0.125,-0.073,0.16,0.136,0.085,dark).rotation.y=-0.52;
    block(-0.151,-0.118,-0.073,0.162,0.136,0.015,glow,true).rotation.y=-0.52;
    const plate=document.createElement('canvas');
    plate.width=384;plate.height=104;
    const label=plate.getContext('2d');
    label.fillStyle='#111f27';label.fillRect(0,0,384,104);
    label.fillStyle='#d5eff2';label.font='bold 54px monospace';label.fillText('DV-07',14,63);
    label.fillStyle='#ffae52';label.fillRect(15,76,151,7);
    for (let i=0;i<18;i++) label.fillRect(194+i*10,19,3+i%5,63);
    const stamp=new T.CanvasTexture(plate);
    stamp.colorSpace=T.SRGBColorSpace;
    stamp.anisotropy=4;
    const badge=new T.Mesh(new T.PlaneGeometry(0.127,0.034),new T.MeshBasicMaterial({map:stamp}));
    badge.rotation.y=-Math.PI/2;
    badge.position.set(-0.083,0.055,0.08);
    this.gun.add(badge);
    this.flame = block(0,0.02,-0.58,0.11,0.12,0.21,0xffdf8b,true);
  }
  render(dt) {
    const g = this.g, p = g.player, c = this.eye, r = g.renderer, scene = g.scene, w = g.viewW, h = g.viewH; if (!w || !h) return; const t = this.elapsed += dt;
    this.zoom += ((this.focus ? 1 : 0) - this.zoom) * (1 - Math.exp(-16 * dt)); const a = this.zoom, building = Boolean(g.tool || g.dozer); this.lower = (this.lower || 0) + ((building ? 1 : 0) - (this.lower || 0)) * (1 - Math.exp(-12 * dt));
    if (p.moving) { const was = this.step; this.step += dt * 9; if (Math.floor(was / Math.PI) !== Math.floor(this.step / Math.PI)) g.sound.noise(0.07, 0.025, 260); }
    const bob = (p.moving ? Math.sin(this.step * 2) * 0.016 : Math.sin(t * 1.7) * 0.004) * (1 - a), jolt = Math.min(1, g.shake) ** 2 * 0.035;
    c.aspect = this.hand.aspect = w / h; c.fov = (w / h < 1.4 ? 88 : 76) - 28 * a + (p.dashT > 0 ? 7 : 0); c.updateProjectionMatrix(); this.hand.updateProjectionMatrix();
    c.position.set(p.pos.x, this.eyeY + bob, p.pos.z); c.rotation.set(this.pitch + this.kick * 0.008 + Math.sin(t * 47) * jolt, this.yaw + Math.cos(t * 41) * jolt, 0, 'YXZ'); c.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); this.looked = this.lookAtOwn(); this.display(w, h, dt);
    // The same scene with other light: at eye height the night of a wave would be black walls, so there is always enough to tell things apart.
    const { hemi, sun, flashlight: lamp, lifeBars, spaceFx } = g, night = g.eclipse && g.phase === 'wave';
    const keep = { fog: scene.fog, back: scene.background, sun: sun.intensity, lamp: lamp.intensity, reach: lamp.distance, angle: lamp.angle, auto: r.autoClear };
    const off = o => { if (o?.visible) { o.visible = false; this.hidden.push(o); } }, close = (o, d) => (o.x - p.pos.x) ** 2 + (o.z - p.pos.z) ** 2 < d;
    for (const o of [p.mesh, lifeBars.mesh, spaceFx.root, spaceFx.sky, spaceFx.dust, g.selRange]) off(o);
    for (const s of g.structures) if (Math.abs(s.x - p.pos.x) < 0.72 && Math.abs(s.z - p.pos.z) < 0.72) off(s.mesh); for (const b of g.robots) if (close(b.pos, 0.8)) off(b.mesh); for (const l of g.lamps) if (close(l, 0.5)) off(l.mesh);
    this.fog.far = night ? 26 : 85; this.fog.near = night ? 5 : 20; scene.fog = this.fog; scene.background = null; this.dome.position.copy(c.position); const al = this.dome.material.uniforms.alarm; al.value += ((g.spaceMood?.danger ? 1 : g.spaceMood?.boss ? 0.6 : 0) - al.value) * Math.min(1, dt * 2);
    this.fill.intensity = night ? 0.25 : Math.max(0, 1.3 - hemi.intensity); sun.intensity = night ? Math.max(sun.intensity, 0.1) : clamp(sun.intensity, 1, 1.35);
    lamp.position.copy(c.position); c.getWorldDirection(v3); lamp.target.position.copy(c.position).addScaledVector(v3, 5); lamp.intensity = night ? 90 : 16; lamp.distance = Math.max(20, lamp.distance); lamp.angle = 0.62;
    this.shell.update(g, t); scene.add(this.dome, this.fill, this.shell.root); g.batcher.camera = c;
    try { g.batcher.render(r, scene); r.autoClear = false; r.clearDepth(); this.hold(a, bob); r.render(this.weapon, this.hand); }
    finally {
      scene.remove(this.dome, this.fill, this.shell.root); g.batcher.camera = g.camera; for (const o of this.hidden) o.visible = true; this.hidden.length = 0;
      scene.fog = keep.fog; scene.background = keep.back; sun.intensity = keep.sun; lamp.intensity = keep.lamp; lamp.distance = keep.reach; lamp.angle = keep.angle; r.autoClear = keep.auto;
    }
    this.kick *= Math.exp(-19 * dt); this.hit = Math.max(0, this.hit - dt);
  }
  // The rifle, low and to the right: it says «I shoot» without covering who you shoot at.
  hold(a, bob) {
    if (this.g.gunner?.on) { this.g.gunner.hold(this); this.flame.visible = false; return; }
    if (this.kit) animateRifle(this.kit, this.g.animT || 0);
    const g = this.gun, l = this.lower; g.scale.setScalar(0.47); g.position.set((0.27 + Math.sin(this.step) * 0.006) * (1 - a), -0.225 + 0.085 * a + bob * 0.6 - 0.22 * l, -0.5 + this.kick * 0.035); g.rotation.set(this.kick * 0.05 - 0.5 * l, 0.1 * (1 - a), -0.03 * (1 - a));
    this.flame.visible = this.kick > 0.55; this.flame.material.color.set(this.hot ? 0xffb03a : 0x8cffff); this.flame.rotation.z = this.elapsed * 55;
  }
  // Where a bullet is seen to leave from, relative to the eye.
  muzzle() { return this.move(new T.Vector3(0.2 * (1 - this.zoom), -0.3, -0.5)); }
  // From the station to the visor, in pixels from its centre (null behind you).
  project(x, y, z) { const v = v3.set(x, y, z).applyMatrix4(this.eye.matrixWorldInverse); if (v.z > -0.05) return null; v.applyMatrix4(this.eye.projectionMatrix); return [v.x * this.g.viewW / 2, -v.y * this.g.viewH / 2]; }

  // ---------------- The visor ----------------
  display(w, h, dt) {
    const g = this.g, c = this.ctx, dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (this.hud.width !== cw || this.hud.height !== ch) { this.hud.width = cw; this.hud.height = ch; }
    const u = this.u = clamp(Math.min(h / 720, w / 1180), 0.82, 1.5), full = g.keys.has('tab'); this.W = w; this.H = h; g.stage.classList.toggle('visor-map', full); g.stage.classList.toggle('visor-tools', !full && (g.phase === 'build' || Boolean(g.tool || g.dozer)));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.textAlign = 'center'; c.lineJoin = 'round';
    if (full) this.nav.full(this, w, h); else { this.danger(w, h); this.things(u); this.foes(u); this.sight(u); this.nav.radar(this, w, h); this.lines(u, w, h); }
    c.restore(); this.breathe(dt);
  }
  text(s, x, y, color = WHITE, size = 13, max = undefined) {
    const c = this.ctx, u = this.u; c.font = `700 ${Math.round(size * u)}px "Chakra Petch",system-ui,sans-serif`; c.lineWidth = 3.5 * u; c.strokeStyle = 'rgba(3,8,18,.85)'; c.strokeText(s, x, y, max); c.fillStyle = color; c.fillText(s, x, y, max);
  }
  bar(x, y, w, h, k, color) { const c = this.ctx; c.fillStyle = 'rgba(3,8,18,.8)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); c.fillStyle = color; c.fillRect(x - w / 2, y, w * clamp(k, 0, 1), h); }
  // Blood at the edges with the hits, and an arc towards whoever gave them.
  danger(w, h) {
    const g = this.g, p = g.player, c = this.ctx, low = p.hp / g.playerMax(), k = Math.max(p.hurt < 0.5 ? 0.75 * (1 - p.hurt * 2) : 0, low < 0.35 ? 0.4 + 0.2 * Math.sin(this.elapsed * 7) : 0);
    if (k > 0.02) { const s = c.createRadialGradient(0, 0, h * 0.34, 0, 0, Math.hypot(w, h) * 0.55); s.addColorStop(0, 'rgba(190,10,10,0)'); s.addColorStop(1, `rgba(190,10,10,${k.toFixed(2)})`); c.fillStyle = s; c.fillRect(-w / 2, -h / 2, w, h); }
    for (const a of this.hurts) {
      const q = 1 - (this.elapsed - a.t) / 1.1; if (q <= 0) continue; c.save(); c.rotate(turn(this.yaw - a.yaw)); c.globalAlpha = q; c.strokeStyle = RED; c.lineWidth = 8 * this.u; c.beginPath(); c.arc(0, 0, h * 0.2, -Math.PI / 2 - 0.36, -Math.PI / 2 + 0.36); c.stroke(); c.restore();
    }
    this.hurts = this.hurts.filter(a => this.elapsed - a.t < 1.1);
  }
  struck(yaw) { const o = this.hurts.find(a => Math.abs(turn(a.yaw - yaw)) < 0.4); if (o) o.t = this.elapsed; else this.hurts.push({ yaw, t: this.elapsed }); if (this.hurts.length > 6) this.hurts.shift(); }
  // Your things: how much life what is damaged has left, what is broken, and the doors that are giving way.
  things(u) {
    const g = this.g, p = g.player.pos, wave = g.phase === 'wave', far = wave ? 13 : 18; let n = 0;
    for (const s of g.structures) {
      if (n > 40) break; const dx = s.x - p.x, dz = s.z - p.z, d2 = dx * dx + dz * dz; if (d2 > far * far || (!s.dead && s.hp >= s.maxHp && !(s.build > 0)) || (s.dead && s.type === 'wall' && d2 > 36)) continue;
      const q = this.project(s.x, s.dead ? 0.5 : 1.45, s.z); if (!q || Math.abs(q[0]) > this.W / 2 || !this.clear(s.x, s.z)) continue; n++; const k = 1 - Math.sqrt(d2) / far * 0.6, life = s.hp / s.maxHp;
      if (s.dead) this.text('✕', q[0], q[1], s.type === 'wall' ? '#c08070' : RED, 19 * k); else this.bar(q[0], q[1], 34 * u * k, 4 * u, s.build > 0 ? 1 - s.build / s.buildMax : life, s.build > 0 ? AMBER : s.off > 0 ? '#a48cff' : life < 0.35 ? RED : GREEN);
    }
    if (wave) for (const h of g.hatches.values()) {
      if (!h.broken && h.hp >= h.maxHp * 0.98) continue; const d = Math.hypot(h.cx - p.x, h.cz - p.z); if (d > 24) continue; const q = this.project(h.cx, 1.9, h.cz); if (!q || Math.abs(q[0]) > this.W / 2 - 40) continue;
      this.text(`${h.def.name} · ${h.broken ? 'ROTA' : `${Math.round(h.hp / h.maxHp * 100)} %`}`, q[0], q[1], h.broken ? RED : AMBER, d > 14 ? 11 : 13);
    }
  }
  // Life over the ones in front, the name of those that matter, and wedges round the sight for the ones you cannot see.
  foes(u) {
    const g = this.g, p = g.player.pos, c = this.ctx, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), ring = new Array(16).fill(0), hot = new Array(16).fill(99), list = []; let min = 99, pan = 0, behind = false;
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.under || (e.vis ?? 1) < 0.5) continue; const x = e.pos.x - p.x, z = e.pos.z - p.z, d = Math.hypot(x, z), big = Boolean(e.def.boss || e.lead || e.escort || e.champ); if (d > (big ? 60 : 16)) continue;
      const f = -x * sin - z * cos, s = x * cos - z * sin, seen = f > 0 && this.sees(e.pos.x, 0.8, e.pos.z, 0.5); if (d < min && e.state !== 'approach') { min = d; pan = s / Math.max(d, 0.01); behind = !seen; }
      if (seen) { if (big || d < 11) list.push([d - (big ? 50 : 0), e, d, big]); } else if (d < 13 && e.state !== 'approach') { const i = ((Math.round(Math.atan2(s, f) / (TAU / 16)) % 16) + 16) % 16; ring[i]++; hot[i] = Math.min(hot[i], d); }
    }
    this.near = min; this.pan = pan; this.behind = behind; list.sort((a, b) => a[0] - b[0]); list.length = Math.min(list.length, 40);
    let n = -1; for (const [, e, d, big] of list) {
      if (n > 24) break; if (!big && !this.clear(e.pos.x, e.pos.z)) continue; n++;
      const q = this.project(e.pos.x, (e.def.air ? 1.75 : 1.35) + e.def.radius * (e.scale || 1) * (big ? 1.6 : 0.5), e.pos.z); if (!q) continue; const x = clamp(q[0], -this.W / 2 + 70, this.W / 2 - 70), y = Math.max(q[1], -this.H * 0.36), k = clamp(1.25 - d / 14, 0.5, 1.1), life = e.hp / e.maxHp;
      if (big) { const ink = e.escort ? BLUE : e.lead ? AMBER : '#ff9ad0'; this.text(e.champ || e.def.name, x, y - 9 * u, ink, 14); if (e.tag) this.text(e.tag, x, y - 25 * u, WHITE, 10.5); this.bar(x, y - 3 * u, 84 * u, 6 * u, life, ink); }
      else if (life < 1 || e.elite || n < 14) this.bar(x, y, (e.elite ? 46 : 36) * u * k, (e.elite ? 5 : life < 1 ? 4 : 3) * u, life, e.elite ? '#ff8a3a' : RED);
    }
    const R = this.H * 0.27;
    for (let i = 0; i < 16; i++) if (ring[i]) {
      const a = i * TAU / 16, close = hot[i] < 3.5, x = Math.sin(a) * R * 1.25, y = -Math.cos(a) * R, s = (close ? 15 : 10) * u; c.save(); c.translate(x, y); c.rotate(Math.atan2(x, -y)); c.globalAlpha = close ? 0.7 + 0.3 * Math.sin(this.elapsed * 14) : 0.72;
      c.fillStyle = close ? RED : '#ff9a5a'; c.strokeStyle = 'rgba(3,8,18,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.8, s * 0.6); c.lineTo(-s * 0.8, s * 0.6); c.closePath(); c.fill(); c.stroke(); c.restore(); if (ring[i] > 1) this.text(String(ring[i]), x * 1.14, y * 1.14 + 4 * u, close ? RED : '#ffc09a', 12);
    }
  }
  sight(u) {
    const g = this.g, c = this.ctx, e = this.lock?.hp > 0 ? this.lock : this.mode === 'libre' ? this.under(11, 0) : null, color = this.hit ? (this.kill ? RED : '#fff') : e ? RED : CYAN; if (g.tool || g.dozer) { this.text('+', 0, 6 * u, CYAN, 20); return; }
    c.lineCap = 'round';
    for (const [ink, lw] of [['rgba(3,8,18,.75)', 4.5], [color, 2.2]]) {
      c.strokeStyle = ink; c.lineWidth = lw * u; const a = (6 + this.kick * 8 - (e ? 2 : 0)) * u, b = a + 8 * u, o = (this.kill ? 20 : 15) * u; c.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x * a, y * a); c.lineTo(x * b, y * b); }
      if (this.hit) for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.moveTo(x * 10 * u, y * 10 * u); c.lineTo(x * o, y * o); } c.stroke();
    }
    c.fillStyle = color; c.fillRect(-1.2, -1.2, 2.4, 2.4); const y = 46 * u;
    // Under the sight: who it is and how much life is left, or what of yours it is and what you can do with it.
    if (e) { this.text(e.def.name, 0, y, e.elite ? '#ffb080' : WHITE, 13); this.bar(0, y + 6 * u, 96 * u, 5 * u, e.hp / e.maxHp, RED); return; }
    const o = this.looked; if (!o) return; const r = o.ref, k = o.kind, fix = g.repairCostOf(o), acts = [], dead = r.dead || r.broken;
    const name = k === 'structure' ? `${STRUCTURES[r.type].name} · nivel ${r.lvl}` : k === 'hatch' ? `${r.def.name} · nivel ${r.lvl}` : k === 'machine' ? g.machineLabel(r.id) : k === 'reactor' ? 'Reactor' : 'Agujero en el casco', life = k === 'reactor' ? g.coreHp / g.coreMax : k === 'hole' || dead ? 0 : r.hp / r.maxHp;
    this.text(name, 0, y, GREEN, 13); this.bar(0, y + 6 * u, 96 * u, 5 * u, life, life < 0.35 ? RED : GREEN); if (fix) acts.push(`B reparar ${g.fmt(fix)}`); if (k === 'structure' && !dead && !(r.build > 0) && r.lvl < g.maxLvl()) acts.push(`F mejorar ${g.fmt(upgradeCost(r.type, r.lvl))}`);
    if (acts.length) this.text(acts.join('   ·   '), 0, y + 28 * u, g.save.scrap < fix ? '#ffb0a0' : '#d8f4ff', 12);
  }
  // One line of news, and the keys in a corner for whoever does not know them yet.
  lines(u, w, h) {
    const g = this.g, t = this.elapsed, c = this.ctx; if (this.note?.t > t) this.text(this.note.text, 0, -h * 0.17, AMBER, 15);
    if (g.phase === 'build' && !g.tool) this.text('Enter · empezar la oleada', 0, -h * 0.3, GREEN, 16); if (this.fallback) this.text('Arrastra el ratón para girar (haz clic para capturarlo)', 0, h * 0.33, '#d8e6ff', 12);
    // All of them while you prepare and in the first seconds; then only the two that get you out of trouble.
    const all = t < 12 || g.phase === 'build', l = [['F2', 'vista desde arriba'], ['Tab', 'plano'], ...(all ? [['T', `puntería: ${AIMS[this.mode].name.toLowerCase()}`], ['1–9', 'construir'], ['B · F', 'reparar · mejorar'], ['Mayús', 'camino al reactor']] : [])], top = -h / 2 + Math.min(92 * u, w * 0.13) * 2 + 52 * u;
    c.textAlign = 'right'; c.globalAlpha = all ? 0.95 : 0.6; l.forEach(([k, s], i) => this.text(`${s}   ${k}`, w / 2 - 16 * u, top + i * 17 * u, i ? '#c4d4ee' : WHITE, 11.5)); c.globalAlpha = 1; c.textAlign = 'center';
  }
  // What you hear: a growl on the side of the nearest one when you are not looking at it, and your heart when you are about to fall.
  breathe(dt) {
    const g = this.g, s = g.sound; if (g.phase !== 'wave') return; if ((this.beat -= dt) <= 0) { this.beat = 0.75; if (g.player.hp < g.playerMax() * 0.35) s.blip(71, 0.2, 0.09, 'sine', 0.52); }
    if ((this.gasp -= dt) > 0 || !(this.near < 5) || !this.behind || !s.ctx?.createStereoPanner) return; this.gasp = 0.9;
    const ac = s.ctx, now = ac.currentTime, voice = ac.createBufferSource(), throat = ac.createBiquadFilter(), gain = ac.createGain(), side = ac.createStereoPanner(); voice.buffer = s.noiseBuf; throat.type = 'bandpass'; throat.frequency.setValueAtTime(420, now); throat.frequency.exponentialRampToValueAtTime(95, now + 0.48);
    gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.4 - this.near * 0.05, now + 0.12); gain.gain.linearRampToValueAtTime(0, now + 0.56); side.pan.value = clamp(this.pan, -1, 1); voice.connect(throat).connect(gain).connect(side).connect(s.sfxBus); voice.start(); voice.stop(now + 0.57);
  }
}

/** Check the whole path, including the space between the visor and the muzzle. */
export function advanceRound(g,b,dt) {
  const pos = b.pos, time = Math.min(dt,b.life), speed = Math.hypot(b.vel.x,b.vel.z);
  const steps = Math.max(1,Math.ceil(speed*time/0.28));
  b.life -= time;
  for (let i=0;i<steps;i++) {
    pos.addScaledVector(b.vel,time/steps);
    if (pos.y < 0 || pos.y > 3.8) {
      g.burst(pos.x,clamp(pos.y,0.06,3.7),pos.z,b.color,4,1.7);
      return false;
    }
    const key = tileKey(Math.round(pos.x),Math.round(pos.z));
    if (!g.floor.has(key) && !g.passKeys.has(key)) {
      b.out = (b.out || 0) + speed*time/steps;
      if (b.out > 1.6) return false;
    }
    const nearby = g.near(pos.x,pos.z,g._manualBuf ||= []);
    for (const e of nearby) {
      if (e.hp <= 0 || e.state === 'approach' || e.leapT > 0 || b.hitSet?.has(e)) continue;
      const radius = e.def.radius*e.scale;
      if (pos.y > Math.max(1.25,radius*3)+e.mesh.position.y) continue;
      if ((pos.x-e.pos.x)**2 + (pos.z-e.pos.z)**2 > (radius+0.15)**2) continue;
      (b.hitSet ||= new Set()).add(e);
      const pierce = g.rifleHit(b,e);
      g.burst(pos.x,pos.y,pos.z,b.color,5,2);
      if (!pierce) return false;
    }
  }
  // Seen leaving the barrel, although it flies from the eye: the gap closes in its first few tiles.
  b.at.copy(pos);
  if (b.muzzle) { b.seen = (b.seen || 0) + speed * time; b.at.addScaledVector(b.muzzle, Math.max(0, 1 - b.seen / 5)); }
  b.unseen = b.max-b.life <= 0.025;
  return b.life > 0;
}
