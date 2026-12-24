// DERIVA: assaults on the station of a friend, from the Muelle de asalto (César, 21-12-2026: «ir hacia las bases de tus amigos como las
// fragatas pero más pros, acoplando un módulo a sus bases en función de lo desarrolladas que las tengan, para que puedas literal enviar desde
// ahí soldados»). A world apart, like the raids (g.raid holds it, so the engine sends it the frame, the keys and the buttons): their station
// as they left it (floor, barricades, turrets, robots and reactor), your shuttle docked at the hatch you choose and your squads coming out
// of it. You command them like a strategy game: pick a squad (1-6 or its card), click where it goes or what it hits; Space sends everybody
// at the reactor. Their defence fights on its own. Their reactor down is a victory; you go home with what you broke.
// Balance in units, like raid.js: how developed their station is against yours (devK) sets how hard they hit and how much they take,
// so it plays the same at wave 375 and at 3000. Nothing of theirs is touched: they only get a note of what you did.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import { TRADES, dress } from './marines.js';
import { hero, poseHero } from './mercs.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const key = (x, z) => (x + 200) * 1000 + z + 200;
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
export const ASSAULT_SECS = 240, ASSAULT_WAVES = 2;
// Fitted with a commander that only sends everybody at the reactor: against a station like yours it should break against the defence.
const HARD = { life: 1.5, dmg: 2.4, core: 2600 };
// Your support from the shuttle: a barrage and a crate of medicine, where you point.
const SUPPORT = { q: { name: 'Bombardeo', cool: 22, r: 3.2, color: 0xff8a3a }, e: { name: 'Botiquín', cool: 26, r: 4, color: 0x6dff9c } };
// What their pieces are worth in a fight, in units (life, damage a second, reach). Turrets of the same type are stronger the higher their
// level is within their own station (lvlK), and the whole station the more developed it is against yours (devK).
const TURRET = { pulse: [40, 1, 5], flame: [55, 2.2, 2.7], arc: [40, 1.5, 4.6], mortar: [45, 2.6, 9], laser: [45, 2.4, 6], rail: [50, 2.2, 12], rocket: [70, 3, 10], medbay: [60, 0, 5], beacon: [60, 0, 3], shield: [70, 0, 4.5], amplifier: [70, 0, 2.5], portal: [40, 0, 0], wall: [26, 0, 0] };
// Your squads: what each body is worth (life, damage a second, reach, speed).
const BODY = { marine: [32, 1.25, 5.5, 3.6], robot: [48, 1.8, 6, 4.2], merc: [180, 5.5, 2.2, 4.6] };

export class Assault {
  constructor(g, base) { this.g = g; this.base = base; this.t = 0; this.phase = 'dock'; this.done = false; this.hold = false; this.units = []; this.foes = []; this.shots = []; this.squads = []; this.sel = 0; this.broke = 0; this.fx = []; this.waves = 0; this.cool = { q: 0, e: 0 }; this.armed = null; }
  // ---------------- In and out ----------------
  start() {
    const g = this.g; for (const fx of g.effects) if (fx.obj) g.scene.remove(fx.obj); g.effects = []; for (const f of g.floaters) f.el.remove(); g.floaters = [];
    this.home = { scene: g.scene, timers: g.timers, pos: g.player.pos.clone(), cam: g.camTarget.clone(), zoom: g.zoom }; g.timers = []; g.phase = 'raid'; g.paused = false; g.raid = this;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x05070f); g.scene = s; for (const o of [g.chunks, g.flashLight]) s.add(o); g.player.mesh.visible = false;
    s.add(new THREE.HemisphereLight(0xc8d8ff, 0x2a2440, 1.5)); const sun = new THREE.DirectionalLight(0xfff0dc, 1.6); sun.position.set(14, 30, 18); s.add(sun);
    this.devK = clamp(Math.pow(Math.max(1, this.base.best) / Math.max(1, g.save.best), 0.8), 0.45, 2.5);
    this.build(); this.army(); this.hud(); g.stage.classList.add('is-raid', 'is-assault'); g.zoom = g.touch ? 30 : 36; g.lastZoom = 0; g.camTarget.set(0, 0, 0);
    this.onDown = e => this.pointer(e); this.onWheel = e => { e.preventDefault(); e.stopPropagation(); g.zoom = clamp(g.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 14, 90); };
    g.canvas.addEventListener('pointerdown', this.onDown); g.stage.addEventListener('wheel', this.onWheel, { passive: false, capture: true });
    g.sound.start(); g.sound.setWave(Math.max(g.save.wave + 1, this.base.wave + 1)); g.sound.setTension(0.6);
    g.cinematic({ eyebrow: 'MUELLE DE ASALTO', title: `ESTACIÓN DE ${this.base.name.toUpperCase()}`, sub: 'Elige la compuerta donde se acopla tu lanzadera: desde ahí saldrán tus escuadras.', kind: 'era', secs: 3.4 });
  }
  leave() {
    if (this.left) return; this.left = true; const g = this.g, h = this.home; g.canvas.removeEventListener('pointerdown', this.onDown); g.stage.removeEventListener('wheel', this.onWheel, { capture: true });
    for (const fx of g.effects) if (fx.obj) this.scene.remove(fx.obj); g.effects = []; for (const f of g.floaters) f.el.remove(); g.floaters = []; for (const q of [...g.pData, ...g.dData]) q.life = Math.min(q.life, 0.01);
    g.timers = h.timers; g.scene = h.scene; for (const o of [g.chunks, g.player.mesh]) h.scene.add(o); g.flashLight.removeFromParent(); this.scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    this.el?.remove(); g.stage.classList.remove('is-raid', 'is-assault'); g.raid = null; g.player.mesh.visible = true; g.camTarget.copy(h.cam); g.zoom = h.zoom; g.lastZoom = 0; g.phase = 'build'; g.overlay('');
    g.sound.setTension(0); g.sound.setWave(g.save.wave + 1); g.renderAbilities(); g.renderTools(); g.renderNext(); g.updateHud(true); g.flashScreen('#e8fbff', 0.6);
  }
  // ---------------- Their station ----------------
  build() {
    const g = this.g, b = this.base, s = this.scene, fake = { modules: b.modules || {}, wave: b.wave, best: b.best, mission: null }, areas = M.builtAreas(fake), floor = this.floor = new Map(), deco = M.decorTiles(areas);
    for (const t of M.floorTiles(areas).values()) if (!deco.has(M.tileKey(t.x, t.z))) floor.set(key(t.x, t.z), t);
    this.solid = new Map(); const dm = new THREE.Object3D(), c = new THREE.Color(), tiles = [...floor.values()];
    const fl = new THREE.InstancedMesh(V.BOX, new THREE.MeshLambertMaterial({ color: 0xffffff }), tiles.length);
    tiles.forEach((t, i) => { dm.position.set(t.x, -0.2, t.z); dm.scale.set(0.97, 0.4, 0.97); dm.updateMatrix(); fl.setMatrixAt(i, dm.matrix); c.set(M.AREAS[t.area]?.tint || 0x2a3142).multiplyScalar(1.5 + ((t.x * 7 + t.z * 13) % 5) * 0.06); fl.setColorAt(i, c); }); s.add(fl);
    const walls = []; for (const t of tiles) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!floor.has(key(t.x + dx, t.z + dz))) walls.push([t.x + dx * 0.55, t.z + dz * 0.55, dx !== 0]);
    const wm = new THREE.InstancedMesh(V.BOX, new THREE.MeshLambertMaterial({ color: 0x3a4456 }), walls.length); walls.forEach(([x, z, alongZ], i) => { dm.position.set(x, 0.45, z); dm.scale.set(alongZ ? 0.12 : 1, 1.1, alongZ ? 1 : 0.12); dm.updateMatrix(); wm.setMatrixAt(i, dm.matrix); }); s.add(wm);
    // Their reactor.
    this.core = { x: 0, z: 0, hp: HARD.core * this.devK, maxHp: HARD.core * this.devK, mesh: V.reactor() }; s.add(this.core.mesh); for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) this.solid.set(key(x, z), this.core);
    // Their pieces (the save already keeps them inside their floor).
    const lv = (b.structures || []).filter(x => x[0] !== 'wall').map(x => x[3]).sort((p, q) => p - q), med = Math.max(1, lv[lv.length >> 1] || 1);
    for (const [type, x, z, lvl] of b.structures || []) {
      const T = TURRET[type]; if (!T || !floor.has(key(x, z)) || this.solid.has(key(x, z))) continue; const k = Math.pow(Math.max(1, lvl) / med, 0.5) * this.devK, mesh = V.structure(type, Math.min(lvl, 60)); mesh.position.set(x, 0, z); s.add(mesh);
      const f = { kind: 'turret', type, x, z, pos: { x, z }, hp: T[0] * k * HARD.life, maxHp: T[0] * k * HARD.life, dps: T[1] * k * HARD.dmg, range: T[2], cool: Math.random(), mesh, aim: 0, fired: 0, value: type === 'wall' ? 0.2 : 1 + Math.log2(1 + lvl / med), r: 0.5 };
      this.foes.push(f); this.solid.set(key(x, z), f);
    }
    // Their robots wait round the reactor (copies, up to twelve).
    (b.robots || []).filter(r => r[0] !== 'mechanic' && r[0] !== 'aegis').slice(0, 12).forEach(([type, lvl], i) => { const a = (i / 12) * Math.PI * 2, x = Math.sin(a) * 3.4, z = Math.cos(a) * 3.4, mesh = V.robot(type); mesh.position.set(x, 0, z); s.add(mesh); const st = M.ROBOTS[type] || {}; this.foes.push({ kind: 'robot', type, pos: v3(x, 0, z), hp: 50 * this.devK * HARD.life, maxHp: 50 * this.devK * HARD.life, dps: 1.6 * this.devK * HARD.dmg, range: Math.max(1.6, (st.range || 2) * 0.8), speed: (st.speed || 5) * 0.7, cool: 0, mesh, seed: Math.random(), value: 1.5, r: 0.4, moving: false }); });
    this.totalValue = this.foes.reduce((t, f) => t + f.value, 0) || 1;
    // The hatches where your shuttle can dock.
    this.hatches = M.activeHatches(fake).map(h => { const m = h.tiles[h.tiles.length >> 1]; return { id: h.id, name: h.name, x: m[0], z: m[1], nx: h.nx, nz: h.nz, area: h.area }; });
    this.marks = this.hatches.map(h => { const o = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32), addM(0x55c8ff, 0.8)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; o.add(ring); const beam = new THREE.Mesh(V.BOX, addM(0x55c8ff, 0.35)); beam.scale.set(0.2, 4, 0.2); beam.position.y = 2; o.add(beam); o.position.set(h.x + h.nx * 1.5, 0, h.z + h.nz * 1.5); s.add(o); return o; });
  }
  free(x, z) { const k = key(Math.round(x), Math.round(z)); return this.floor.has(k) && !this.solid.has(k); }
  // ---------------- Your army ----------------
  army() {
    const g = this.g, s = g.save, slots = M.assaultSlots(M.moduleLevel(s, 'asalto')), list = [];
    for (const m of M.mercList(s)) list.push({ kind: 'merc', id: m.id, name: M.MERCS[m.id].name, k: M.mercK(m) });
    const byType = {}; for (const r of g.robots) if (r.type !== 'mechanic' && r.type !== 'aegis') (byType[r.type] ||= []).push(r.lvl);
    for (const [type, l] of Object.entries(byType).sort((a, b) => b[1].length - a[1].length)) list.push({ kind: 'robot', id: type, name: `${M.ROBOTS[type].name}s`, n: Math.min(4, l.length) });
    const trades = ['fusilero', 'granadero', 'escudera', 'tirador', 'medica', 'zapador']; let i = 0; while (list.length < slots) list.push({ kind: 'marine', id: trades[i % trades.length], name: `${TRADES[trades[i++ % trades.length]].name}s`, n: 4 });
    this.plan = list.slice(0, slots);
    // How strong your side is: research in marines, robots and mercenaries, as a soft factor (never more than ×1.5).
    const R = s.research || {}; this.youK = clamp(1 + 0.012 * ((R.aliados || 0) + (R.robotica || 0) * 0.5 + (R.escuadrones || 0)), 1, 1.5);
  }
  deploy(h) {
    const g = this.g; this.dock = h; this.phase = 'fight'; for (const m of this.marks) this.scene.remove(m);
    const ship = V.frigateShip ? V.frigateShip({}) : new THREE.Group(); ship.scale.setScalar(0.7); ship.position.set(h.x + h.nx * 4, 0.6, h.z + h.nz * 4); ship.rotation.y = Math.atan2(-h.nx, -h.nz); this.scene.add(ship); this.ship = ship;
    g.addShake(0.8); g.sound.boom?.(); g.explosionFx(h.x, h.z, 2, 0x55c8ff, 0.6); g.ringFx(h.x, 0.3, h.z, 0x55c8ff, 4, 0.7);
    // The hatch is open: its tiles become floor of the fight.
    for (let q = 0; q <= 3; q++) for (let w = -1; w <= 1; w++) { const x = h.x + h.nx * q + (h.nz ? w : 0), z = h.z + h.nz * q + (h.nx ? w : 0); if (!this.floor.has(key(x, z))) this.floor.set(key(x, z), { x, z, area: 'dock' }); }
    this.wave(); this.sq0 = this.squads[0]; g.camTarget.set(h.x * 0.7, 0, h.z * 0.7);
    g.cinematic({ eyebrow: 'ACOPLADOS', title: 'ADELANTE', sub: 'Elige escuadra (1-6) y haz clic donde quieras que vaya o en lo que quieras que ataque. Espacio: todos al reactor.', kind: 'win', secs: 2.6 });
  }
  wave() {
    const h = this.dock; if (!h || this.waves >= ASSAULT_WAVES + 1) return; this.waves++;
    this.plan.forEach((p, si) => {
      let sq = this.squads[si]; if (!sq) sq = this.squads[si] = { i: si, plan: p, order: { kind: 'core' }, units: [] };
      const n = p.kind === 'merc' ? 1 : p.n, B = BODY[p.kind];
      for (let j = 0; j < n; j++) {
        const x = h.x - h.nx * 0.5 + (h.nz ? (j - n / 2) * 0.6 : 0) + (Math.random() - 0.5) * 0.3, z = h.z - h.nz * 0.5 + (h.nx ? (j - n / 2) * 0.6 : 0) + (Math.random() - 0.5) * 0.3;
        let mesh; if (p.kind === 'merc') mesh = hero(p.id, 1); else if (p.kind === 'robot') mesh = V.robot(p.id); else { const t = TRADES[p.id]; mesh = dress(V.marine(t.armor, t.accent), p.id); }
        mesh.position.set(x, 0, z); this.scene.add(mesh); const t = p.kind === 'marine' ? TRADES[p.id] : null, k = (p.k || 1) * this.youK;
        const u = { sq, kind: p.kind, id: p.id, mesh, pos: v3(x, 0, z), dir: v3(-h.nx, 0, -h.nz), hp: B[0] * k * (t?.hp || 1), maxHp: B[0] * k * (t?.hp || 1), dps: B[1] * k * (t ? t.dmg * t.rate : 1), range: t ? t.range : p.kind === 'robot' ? Math.max(2, (M.ROBOTS[p.id].range || 4) * 0.8) : B[2], speed: t ? t.speed : B[3], cool: Math.random() * 0.5, seed: Math.random(), skill: 4 + Math.random() * 3, moving: false, firing: false };
        sq.units.push(u); this.units.push(u);
      }
    });
    if (this.waves > 1) this.g.whisper('MUELLE DE ASALTO: llegan refuerzos por la lanzadera.');
  }
  // A field of steps to (x, z) over their floor: barricades and turrets cost more (they are broken on the way), never impossible.
  flowTo(x, z) {
    const X = Math.round(x), Z = Math.round(z), dist0 = new Map(), q = [[0, X, Z]]; dist0.set(key(X, Z), 0);
    for (let i = 0; i < q.length; i++) { const [d, cx, cz] = q[i]; if (i > 60000) break; if (d > dist0.get(key(cx, cz))) continue; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, nz = cz + dz, k = key(nx, nz); if (!this.floor.has(k)) continue; const s = this.solid.get(k), nd = d + (s ? (s === this.core ? 1 : 6) : 1); if (nd < (dist0.get(k) ?? Infinity)) { dist0.set(k, nd); q.push([nd, nx, nz]); } } }
    return dist0;
  }
  step(u, goal, dt) {
    const field = goal.field; if (!field) return; const X = Math.round(u.pos.x), Z = Math.round(u.pos.z); let best = null, bd = field.get(key(X, Z)) ?? Infinity;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = key(X + dx, Z + dz), d = field.get(k); if (d === undefined || d >= bd) continue; if (dx && dz && (!this.free(X + dx, Z) || !this.free(X, Z + dz))) continue; bd = d; best = { x: X + dx, z: Z + dz, k }; }
    if (!best) return; const blocker = this.solid.get(best.k); if (blocker && blocker.hp > 0) { u.block = blocker; return; }
    const vx = best.x - u.pos.x, vz = best.z - u.pos.z, l = Math.hypot(vx, vz) || 1, sp = u.speed * dt; u.pos.x += (vx / l) * Math.min(l, sp); u.pos.z += (vz / l) * Math.min(l, sp); u.dir.set(vx, 0, vz).normalize(); u.moving = true;
  }
  // ---------------- Every frame ----------------
  frame(real) {
    const g = this.g, dt = Math.min(0.05, real); g.animT += dt;
    if (!this.hold && !this.done) { this.t += dt; for (const t of g.timers) { t.t -= dt; if (t.t <= 0) { t.done = true; try { t.fn(); } catch (e) { console.error(e); } } } g.timers = g.timers.filter(t => !t.done); if (this.phase === 'fight') this.update(dt); }
    this.visuals(dt, real); this.hudTick();
  }
  update(dt) {
    for (const k of Object.keys(this.cool)) this.cool[k] = Math.max(0, this.cool[k] - dt);
    if (this.t > 20 * this.waves && this.waves <= ASSAULT_WAVES) this.wave();
    for (const sq of this.squads) { const o = sq.order; if (o.kind === 'core' && !o.field) { o.field = this.coreField ||= this.flowTo(0, 0); } else if (o.kind === 'move' && !o.field) o.field = this.flowTo(o.x, o.z); else if (o.kind === 'hit' && (!o.ref || o.ref.hp <= 0)) sq.order = { kind: 'core' }; }
    for (const u of this.units) this.unit(u, dt);
    for (const f of this.foes) if (f.hp > 0) { if (f.kind === 'turret') this.turret(f, dt); else this.robot(f, dt); }
    this.units = this.units.filter(u => u.hp > 0); for (const sq of this.squads) sq.units = sq.units.filter(u => u.hp > 0);
    if (this.core.hp <= 0) this.finish(true); else if (this.t >= ASSAULT_SECS || (!this.units.length && this.waves > ASSAULT_WAVES)) this.finish(false);
  }
  nearestFoe(at, range, pred = null) { let b = null, bd = range; if (this.core.hp > 0 && dist(at, this.core) - 1.3 < bd && (!pred || pred(this.core))) { bd = dist(at, this.core) - 1.3; b = this.core; } for (const f of this.foes) { if (f.hp <= 0 || (pred && !pred(f))) continue; const d = dist(at, f.pos) - (f.r || 0.4); if (d < bd) { bd = d; b = f; } } return b; }
  unit(u, dt) {
    const g = this.g, sq = u.sq, o = sq.order; u.cool -= dt; u.moving = false; u.firing = false; u.skill -= dt;
    // In reach of something of theirs: fire (what the squad was sent at first, then what blocks the way, then the nearest).
    let tgt = o.kind === 'hit' && o.ref?.hp > 0 && dist(u.pos, o.ref.pos || o.ref) - (o.ref.r || 1.3) <= u.range ? o.ref : u.block?.hp > 0 && dist(u.pos, u.block.pos) - 0.5 <= u.range ? u.block : this.nearestFoe(u.pos, u.range, f => f.kind !== 'turret' || f.type !== 'wall');
    if (!tgt && u.block?.hp > 0 && dist(u.pos, u.block.pos) - 0.5 <= u.range) tgt = u.block;
    if (tgt) { const p = tgt.pos || tgt; u.dir.set(p.x - u.pos.x, 0, p.z - u.pos.z).normalize(); u.firing = true; if (u.cool <= 0) { u.cool = u.kind === 'merc' ? 0.6 : 0.4; this.fire(u, tgt, u.dps * (u.kind === 'merc' ? 0.6 : 0.4)); } if (u.kind === 'merc' && u.skill <= 0) this.skill(u, tgt); return; }
    u.block = null;
    const goal = o.kind === 'hit' ? (o.field ||= this.flowTo((o.ref.pos || o.ref).x, (o.ref.pos || o.ref).z)) && o : o; this.step(u, goal, dt);
    // Nobody on top of anybody.
    for (const w of u.sq.units) { if (w === u) continue; const dx = u.pos.x - w.pos.x, dz = u.pos.z - w.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.3 && d2 > 1e-6) { const d = Math.sqrt(d2), k = (0.55 - d) * 0.5; const nx = u.pos.x + (dx / d) * k, nz = u.pos.z + (dz / d) * k; if (this.free(nx, nz)) { u.pos.x = nx; u.pos.z = nz; } } }
  }
  fire(u, tgt, dmg) {
    const g = this.g, p = tgt.pos || tgt, from = v3(u.pos.x + u.dir.x * 0.4, u.kind === 'robot' ? 0.8 : 0.7, u.pos.z + u.dir.z * 0.4);
    const color = u.kind === 'merc' ? M.MERCS[u.id].color : u.kind === 'robot' ? 0xffd060 : TRADES[u.id].shot;
    if (u.kind === 'marine' && u.id === 'medica') { const w = u.sq.units.concat(this.units).filter(x => x.hp < x.maxHp && dist(x.pos, u.pos) < 5).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (w) { w.hp = Math.min(w.maxHp, w.hp + dmg * 2.5); g.lightning([from, v3(w.pos.x, 0.8, w.pos.z)], 0x6dff9c); return; } }
    g.lightning([from, v3(p.x, 0.6, p.z)], color); if (Math.random() < 0.4) g.burst(p.x, 0.7, p.z, color, 3, 2);
    if (u.kind === 'marine' && u.id === 'granadero') { for (const f of this.foes) if (f.hp > 0 && dist(f.pos, p) < 1.6) this.hurt(f, dmg * 0.6); g.explosionFx(p.x, p.z, 0.8, 0xffb060, 0.4); }
    this.hurt(tgt, dmg);
  }
  skill(u, tgt) {
    const g = this.g, p = tgt.pos || tgt, c = M.MERCS[u.id].color; u.skill = 5 + Math.random() * 2;
    g.explosionFx(p.x, p.z, 2.2, c, 0.5); g.ringFx(p.x, 0.3, p.z, c, 3.2, 0.5); g.addShake(0.3); g.floatText(M.MERCS[u.id].skills[0].name.toUpperCase(), u.pos.x, 2.4, u.pos.z, 'count');
    for (const f of this.foes) if (f.hp > 0 && dist(f.pos, p) < 3.2) this.hurt(f, u.dps * 4); if (dist(this.core, p) < 3.5) this.hurt(this.core, u.dps * 4);
  }
  hurt(f, dmg) {
    if (f.hp <= 0) return; f.hp -= dmg; f.flash = 0.06;
    if (f.hp <= 0) {
      const g = this.g, p = f.pos || f;
      if (f === this.core) { g.explosionFx(0, 0, 5, 0x3ff0d0, 1.5); g.addShake(1.4); return; }
      this.broke += f.value; g.explosionFx(p.x, p.z, f.kind === 'robot' ? 1 : 1.4, 0xffb060, 0.6); g.debris?.(p.x, 0.5, p.z, 0x6d7d91, 10, 4); this.scene.remove(f.mesh);
      if (f.kind === 'turret') { this.solid.delete(key(f.x, f.z)); this.coreField = null; for (const sq of this.squads) if (sq.order.kind !== 'hit') sq.order.field = null; }
    }
  }
  turret(f, dt) {
    if (!f.dps) return; f.cool -= dt; f.fired = Math.max(0, f.fired - dt); let best = null, bd = f.range;
    for (const u of this.units) { if (u.hp <= 0) continue; const d = dist(u.pos, f.pos); if (d < bd) { bd = d; best = u; } } if (!best) return;
    f.aim = Math.atan2(best.pos.x - f.x, best.pos.z - f.z); const head = f.mesh.userData.parts?.head; if (head) head.rotation.y = f.aim;
    if (f.cool > 0) return; f.cool = 0.5; f.fired = 0.08; const g = this.g, dmg = f.dps * 0.5;
    const col = { flame: 0xff8a2a, arc: 0xd9ccff, mortar: 0xffb060, laser: 0xff6a9a, rail: 0x8fdfff, rocket: 0xff8a3a }[f.type] || 0x55f0ff;
    g.lightning([v3(f.x, 0.9, f.z), v3(best.pos.x, 0.6, best.pos.z)], col);
    if (f.type === 'mortar' || f.type === 'rocket') { for (const u of this.units) if (u.hp > 0 && dist(u.pos, best.pos) < 1.4) this.hurtUnit(u, dmg * 0.7); g.explosionFx(best.pos.x, best.pos.z, 0.8, col, 0.4); }
    else if (f.type === 'arc') { let n = 0; for (const u of this.units) if (u.hp > 0 && n < 3 && dist(u.pos, best.pos) < 2.4) { n++; this.hurtUnit(u, dmg * 0.7); } }
    else this.hurtUnit(best, dmg);
  }
  robot(f, dt) {
    f.cool -= dt; f.moving = false; let best = null, bd = 9; for (const u of this.units) { if (u.hp <= 0) continue; const d = dist(u.pos, f.pos); if (d < bd) { bd = d; best = u; } } if (!best) return;
    f.dir = v3(best.pos.x - f.pos.x, 0, best.pos.z - f.pos.z).normalize(); if (bd > f.range) { const nx = f.pos.x + f.dir.x * f.speed * dt, nz = f.pos.z + f.dir.z * f.speed * dt; if (this.free(nx, nz)) { f.pos.x = nx; f.pos.z = nz; f.moving = true; } return; }
    if (f.cool > 0) return; f.cool = 0.5; this.g.lightning([v3(f.pos.x, 0.8, f.pos.z), v3(best.pos.x, 0.6, best.pos.z)], 0xff6a6a); this.hurtUnit(best, f.dps * 0.5);
  }
  hurtUnit(u, dmg) { if (u.hp <= 0) return; u.hp -= dmg; u.flash = 0.06; if (u.hp <= 0) { const g = this.g; g.burst(u.pos.x, 0.8, u.pos.z, 0xff5a5a, 12, 3); this.scene.remove(u.mesh); } }
  // ---------------- What you see ----------------
  visuals(dt, real) {
    const g = this.g, t = g.animT;
    for (const u of this.units) { const m = u.mesh; m.position.set(u.pos.x, 0, u.pos.z); const want = Math.atan2(u.dir.x, u.dir.z); let d = want - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * Math.min(1, dt * 10);
      if (u.kind === 'merc') poseHero(m, t + u.seed * 7, { moving: u.moving, act: u.firing ? 'slash' : null, k: (t * 2) % 1 }); else if (u.kind === 'robot') V.animateRobot(m, u.id, t, u); else V.animateMarine(m, t + u.seed * 5, u.moving, u.firing);
      if (this.sq0 === u.sq) { u.ring ||= (() => { const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 20), addM(0x6dff9c, 0.9)); r.rotation.x = -Math.PI / 2; r.position.y = 0.04; m.add(r); return r; })(); u.ring.visible = true; } else if (u.ring) u.ring.visible = false; }
    for (const f of this.foes) if (f.hp > 0) { if (f.kind === 'turret') V.animateStructure(f.mesh, f.type, t, f); else { f.mesh.position.set(f.pos.x, 0, f.pos.z); f.mesh.rotation.y = Math.atan2(f.dir?.x || 0, f.dir?.z || 1); V.animateRobot(f.mesh, f.type, t, f); } }
    V.animateReactor?.(this.core.mesh, t, Math.max(0, this.core.hp / this.core.maxHp));
    if (this.phase === 'dock') this.marks.forEach((m, i) => { m.children[0].scale.setScalar(1 + Math.sin(t * 4 + i) * 0.12); m.children[1].material.opacity = 0.25 + Math.sin(t * 3 + i) * 0.1; });
    // Camera: WASD or the arrows move it; it starts on their reactor.
    const k = g.keys, sp = g.zoom * 0.9 * real; if (k.has('w') || k.has('arrowup')) g.camTarget.z -= sp; if (k.has('s') || k.has('arrowdown')) g.camTarget.z += sp; if (k.has('a') || k.has('arrowleft')) g.camTarget.x -= sp; if (k.has('d') || k.has('arrowright')) g.camTarget.x += sp;
    if (Math.abs(g.zoom - (g.lastZoom || 0)) > 0.001) { g.lastZoom = g.zoom; const h = g.zoom / 2, c = g.camera; c.left = -h * g.aspect; c.right = h * g.aspect; c.top = h; c.bottom = -h; c.updateProjectionMatrix(); }
    g.camera.position.set(g.camTarget.x, 110, g.camTarget.z + 96); g.camera.lookAt(g.camTarget.x, 0, g.camTarget.z);
    g.tickFx(dt); g.flashLight.intensity = Math.max(0, g.flashLight.intensity - dt * 60);
  }
  // ---------------- Commands ----------------
  pointer(e) {
    const g = this.g; if (this.done || this.hold) return; const t = g.hoverTile(); if (!t) return; const p = t.point;
    if (this.phase === 'dock') { let best = null, bd = 4; for (const h of this.hatches) { const d = Math.hypot(h.x + h.nx * 1.5 - p.x, h.z + h.nz * 1.5 - p.z); if (d < bd) { bd = d; best = h; } } if (best) this.deploy(best); return; }
    if (this.armed) { this.support(this.armed, p); return; }
    const sq = this.squads[this.sel]; if (!sq) return; const f = this.nearestFoe(p, 1.2);
    sq.order = f ? { kind: 'hit', ref: f } : { kind: 'move', x: p.x, z: p.z }; g.ringFx(p.x, 0.1, p.z, f ? 0xff5a5a : 0x6dff9c, 1, 0.4);
  }
  key(k) {
    if (k === 'escape') { this.pause(); return; } if (this.phase !== 'fight') return;
    const i = Number(k) - 1; if (i >= 0 && i < this.squads.length) { this.sel = i; this.sq0 = this.squads[i]; this.renderSquads(); return; }
    if (SUPPORT[k]) { const t = this.g.hoverTile(); if (t && this.g.mouse.inside) this.support(k, t.point); else this.arm(k); return; }
    if (k === ' ') { for (const sq of this.squads) sq.order = { kind: 'core' }; this.g.whisper('Todas las escuadras: ¡al reactor!'); }
  }
  // Support falls where you point: the keys use the mouse at once; the buttons (and the phone) wait for your next click.
  arm(id) { if (this.phase !== 'fight' || this.cool[id] > 0) return; this.armed = this.armed === id ? null : id; this.renderSquads(); }
  support(id, p) {
    this.armed = null; if (this.cool[id] > 0) return; const g = this.g, S = SUPPORT[id]; this.cool[id] = S.cool; g.ringFx(p.x, 0.15, p.z, S.color, S.r, 0.8); this.renderSquads();
    if (id === 'e') { for (const u of this.units) if (dist(u.pos, p) < S.r) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.6); g.burst(u.pos.x, 1, u.pos.z, S.color, 6, 1.6); } return; }
    for (let i = 0; i < 6; i++) g.timers.push({ t: 0.5 + i * 0.13, fn: () => { const a = Math.random() * 6.28, r = Math.random() * S.r * 0.8, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; g.explosionFx(x, z, 1.7, S.color, 0.5); g.addShake(0.25); g.sound.boom?.(); for (const f of this.foes) if (f.hp > 0 && dist(f.pos, { x, z }) < 2) this.hurt(f, 26 * this.youK); if (Math.hypot(x, z) < 3) this.hurt(this.core, 26 * this.youK); } });
  }
  ability() {} dash() {}
  act(arg) { const [a, v] = arg.split(':'); if (a === 'sq') { this.sel = Number(v); this.sq0 = this.squads[this.sel]; this.renderSquads(); } else if (a === 'all') this.key(' '); else if (a === 'sup') this.arm(v); else if (a === 'pause') this.pause(); else if (a === 'resume') { this.hold = false; this.g.overlay(''); } else if (a === 'quit') { this.hold = false; this.g.overlay(''); this.finish(false); } else if (a === 'home') this.leave(); }
  pause() { if (this.done) return; this.hold = true; this.g.overlay(`<div class="dv-card"><h2>Asalto a ${esc(this.base.name)}</h2><p>Clic en una compuerta para acoplarte. Luego: 1-6 o su ficha para elegir escuadra, clic para mandarla (en algo suyo, para atacarlo). Espacio: todos al reactor. Q: bombardeo donde apuntas. E: botiquín que cura a los tuyos. WASD mueve la cámara y la rueda acerca.</p><div class="dv-actions"><button type="button" class="dv-btn primary" data-act="raid" data-arg="resume">Seguir</button><button type="button" class="dv-btn danger" data-act="raid" data-arg="quit">Retirarse</button></div></div>`); }
  // ---------------- The end ----------------
  finish(won) {
    if (this.done) return; this.done = true; const g = this.g, s = g.save, frac = clamp(this.broke / this.totalValue, 0, 1), n = s.wave + 1;
    const pay = Math.round(M.waveIncome(n, s) * (0.6 * frac + (won ? 1.4 : 0)) * Math.sqrt(this.devK)), shards = Math.round(M.waveReward(n, s).shards * (won ? 1.5 : 0.4 * frac));
    s.scrap += pay; s.shards += shards; s.stats.assaults = (s.stats.assaults || 0) + 1; if (won) s.stats.assaultsWon = (s.stats.assaultsWon || 0) + 1; (s.asl ||= {})[this.base.name] = n;
    g.api.raids?.({ action: 'assault', to: this.base.name, result: { won, broke: Math.round(frac * 100), core: Math.round(Math.max(0, this.core.hp / this.core.maxHp) * 100), secs: Math.round(this.t) } }).catch?.(() => {});
    if (won) { g.flashScreen('#e8fffa', 0.8); g.sound.stinger?.('victory'); }
    g.overlay(`<div class="dv-card ${won ? 'win' : ''}"><small>MUELLE DE ASALTO</small><h2>${won ? `El reactor de ${esc(this.base.name)} ha caído` : 'Retirada'}</h2><p>Has roto el ${Math.round(frac * 100)} % de su defensa${won ? ' y su reactor' : ''} en ${Math.round(this.t)} s.</p><p class="dv-ok">+${g.fmt(pay)} chatarra · +${g.fmt(shards)} esquirlas</p><p class="dv-meta">A ${esc(this.base.name)} le llegará el aviso. A esta estación puedes volver dentro de ${M.ASSAULT_COOLDOWN} oleadas.</p><div class="dv-actions"><button type="button" class="dv-btn primary" data-act="raid" data-arg="home">Volver a la Lázaro</button></div></div>`);
    g.persist(true);
  }
  // ---------------- HUD ----------------
  hud() {
    const el = this.el = document.createElement('div'); el.className = 'dv-asl'; el.innerHTML = `<div class="dv-asl-top"><b>ASALTO · ${esc(this.base.name)}</b><span data-asl-time></span><span>Reactor <i class="dv-asl-bar"><em data-asl-core></em></i></span><span data-asl-broke></span><button type="button" class="dv-btn small" data-act="raid" data-arg="all">Todos al reactor (Espacio)</button><button type="button" class="dv-btn small" data-act="raid" data-arg="pause">Pausa</button></div><div class="dv-asl-sq" data-asl-sq></div>`;
    this.g.stage.append(el); this.renderSquads();
    // On press, not on click: the cards are redrawn twice a second and a slow click would land on one already gone.
    el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-asl]'); if (b && !b.disabled) { e.preventDefault(); this.act(b.dataset.asl); } });
  }
  renderSquads() {
    const box = this.el?.querySelector('[data-asl-sq]'); if (!box) return;
    box.innerHTML = (this.squads.length ? this.squads : this.plan.map((p, i) => ({ i, plan: p, units: [] }))).map(sq => { const p = sq.plan, hp = sq.units.reduce((t, u) => t + Math.max(0, u.hp), 0), max = sq.units.reduce((t, u) => t + u.maxHp, 0) || 1;
      return `<button type="button" class="dv-asl-card ${sq.i === this.sel ? 'on' : ''}" data-asl="sq:${sq.i}"><kbd>${sq.i + 1}</kbd><b>${esc(p.name)}</b><small>${this.phase === 'dock' ? `${p.kind === 'merc' ? 'Mercenaria' : `${p.kind === 'merc' ? 1 : p.n} ${p.kind === 'robot' ? 'robots' : 'marines'}`}` : `${sq.units.length} en pie`}</small><i><em style="width:${Math.round((hp / max) * 100)}%"></em></i></button>`; }).join('') + (this.phase === 'dock' ? '' : Object.entries(SUPPORT).map(([k, S]) => `<button type="button" class="dv-asl-card sup ${this.armed === k ? 'on' : ''}" data-asl="sup:${k}" ${this.cool[k] > 0 ? 'disabled' : ''}><kbd>${k.toUpperCase()}</kbd><b>${S.name}</b><small>${this.cool[k] > 0 ? `${Math.ceil(this.cool[k])} s` : this.armed === k ? 'Elige dónde' : 'Listo'}</small></button>`).join(''));
  }
  hudTick() {
    if (!this.el || (this.hudT = (this.hudT || 0) + 1) % 6) return; const left = Math.max(0, ASSAULT_SECS - this.t), q = s => this.el.querySelector(s);
    q('[data-asl-time]').textContent = this.phase === 'dock' ? 'Elige compuerta' : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; q('[data-asl-core]').style.width = `${Math.round(Math.max(0, this.core.hp / this.core.maxHp) * 100)}%`; q('[data-asl-broke]').textContent = `Defensa rota: ${Math.round((this.broke / this.totalValue) * 100)} %`;
    if (this.hudT % 30 === 0) this.renderSquads();
  }
}
