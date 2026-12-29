// DERIVA: the Tamer on the station (its data and rules: ../deriva-tamer.js).
//   Tamer        the ones you have caught that are out fighting: the same walk as the mercenaries (mercs.js), one instinct each (two if hybrid),
//                and the cage: thrown into a fight, it keeps the best Vítreo that falls inside.
//   corralHtml   the Corral panel: who you have, who fights, melting two into one and the collection.
// They wear the very bodies of the Vítreos, in ice blue, with their name on top: nobody should take one for an enemy.
// Their damage is a share of each creature's life (Powers.dmgOf), small on purpose: they are company and tricks, not the main guns.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { Mercs } from './mercs.js';
import { Foe } from './fichas.js';
import { icon } from './icons.js';
import { th } from './thumbs.js';

const CY = 0x7fe8ff, GOLD = 0xffdf70, MIX = 0xc8a0ff, hex = c => `#${c.toString(16).padStart(6, '0')}`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, v3 = (x, y, z) => new THREE.Vector3(x, y, z), rnd = l => l[Math.floor(Math.random() * l.length)];
const inside = e => e.hp > 0 && (e.state === 'inside' || e.state === 'door' || e.state === 'entering') && !e.def.eater && (e.vis ?? 1) > 0.3 && !(e.inv > 0 || e.under), plain = e => !e.def.boss && !e.def.static && !e.lead && !e.elite;
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const BAR = new THREE.CylinderGeometry(0.05, 0.05, 1, 6).translate(0, 0.5, 0), HOOP = new THREE.TorusGeometry(1, 0.03, 6, 40), BALL = new THREE.IcosahedronGeometry(1, 1);

const tint = V.tamed;
function label(text, color) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56; const x = cv.getContext('2d'); x.font = '700 30px B612, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = 'rgba(4,8,18,.92)'; x.strokeText(text, 128, 38, 248); x.fillStyle = color; x.fillText(text, 128, 38, 248);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(2.35, 0.514, 1); s.renderOrder = 9; return s;
}
const wash = s => { s.material.map?.dispose(); s.material.dispose(); };
// How big it is when fully grown (radius in tiles) and how much of that a cub has: a small one and a giant end up comparable.
const adult = def => clamp(0.3 + (def.radius || 0.4) * 0.42, 0.38, 0.78), grown = l => 0.62 + 0.38 * (l - 1) / (M.PET_LV - 1);
const colorOf = p => (p.s ? GOLD : CY), kindsOf = p => [M.instinctOf(p.t, M.ENEMIES[p.t]), ...(p.u ? [M.instinctOf(p.u, M.ENEMIES[p.u])] : [])];
const TALK = ['¿Prrr?', '¡Ñam!', 'Grrr', '…', '¡Brrrp!', '¿Ñi?', '¡Kra!'];

export class Tamer extends Mercs {
  constructor(g) { super(g); this.cage = null; this.left = 1; this.mate = 0; }
  body(type) { return this.g.template(type); }
  make(p) {
    const g = this.g, d = M.ENEMIES[p.t], mesh = new THREE.Group(), hold = new THREE.Group(), body = tint(this.body(p.t), colorOf(p)), kinds = kindsOf(p), r = d.radius || 0.4; mesh.add(hold); hold.add(body);
    const box = new THREE.Box3().setFromObject(body), top = clamp(Number.isFinite(box.max.y) ? box.max.y : 1, 0.4, 3.4); let second = null;
    if (p.u) { const e = M.ENEMIES[p.u]; second = tint(this.body(p.u), p.s ? 0xfff0c0 : MIX); const s = 0.72 * r / (e.radius || 0.4), b2 = new THREE.Box3().setFromObject(second); second.scale.setScalar(s); second.position.set(0, top * 0.82 - (Number.isFinite(b2.min.y) ? b2.min.y : 0) * s - 0.12 * top, -r * 0.25); hold.add(second); }
    V.eliteAura(mesh, 0.5, colorOf(p)); g.scene.add(mesh); const fx = Object.assign(new Foe(), { type: p.t, def: d, hp: 1, maxHp: 1, unfold: 1, seed: (p.id * 0.377) % 1 }), a = p.id * 1.7;
    const u = { merc: true, pet: true, id: 'pet', key: `${p.t}|${p.u || ''}|${p.s || 0}`, p, m: p, kinds, mesh, hold, body, second, fx, top: top * (p.u ? 1.5 : 1), tag: null, tagKey: '', pos: v3(Math.sin(a) * 3.4, 0, Math.cos(a) * 3.4 + 0.6), dir: v3(0, 0, 1), cool: 0, clocks: kinds.map((_, j) => 2 + j * 3), act: null, actT: 0, actD: 1, leap: 0, down: 0, gone: 0, moving: false, seed: fx.seed, fat: 0, fatV: 0, joy: 0, nap: 0, maxHp: 1, hp: 1, kills: 0, dmg: 0,
      def: { name: M.petName(p), color: colorOf(p), speed: clamp(d.speed, 2, 4.4), range: 0.95 + r * 0.5, every: 0.95, tough: 1.3 + r * 2, air: Boolean(d.air || d.ghost), radius: r, line: rnd(TALK), skills: kinds.map(k => M.INSTINCTS[k]) } };
    fx.pos = u.pos; fx.dir = u.dir; return u;
  }
  drop(u) { this.g.scene.remove(u.mesh); this.g.allies = this.g.allies.filter(a => a !== u); if (u.tag) wash(u.tag); }
  sync() {
    const g = this.g, list = g.mission || !g.save ? [] : M.activePets(g.save), n = (g.save?.wave || 0) + 1, keyOf = p => `${p.t}|${p.u || ''}|${p.s || 0}`;
    this.units = this.units.filter(u => { const p = list.find(x => x.id === u.p.id); if (p && keyOf(p) === u.key) return true; this.drop(u); return false; });
    for (const p of list) {
      let u = this.units.find(x => x.p.id === p.id); if (!u) { u = this.make(p); this.units.push(u); } if (u.mesh.parent !== g.scene) g.scene.add(u.mesh); u.p = u.m = p; u.lv = M.petLv(p, n); u.base = M.petK(p, n); u.stand = M.petStand(p, n); u.k = u.base * (1 + 0.05 * u.fat); u.size = adult(M.ENEMIES[p.t]) * grown(u.lv) / (M.ENEMIES[p.t].radius || 0.4);
      const key = `${M.petName(p)} ${p.l}`; if (u.tagKey !== key) { if (u.tag) { u.mesh.remove(u.tag); wash(u.tag); } u.tag = label(`${M.petName(p)} · ${p.l}`, hex(p.u ? 0xe0ccff : colorOf(p))); u.tagKey = key; u.mesh.add(u.tag); }
    }
  }
  clear() { for (const u of [...this.units]) this.drop(u); this.units = []; for (const f of this.fx) for (const o of f.objs) this.g.scene.remove(o); this.fx = []; this.shutCage(); }
  waveStart() { this.sync(); this.left = M.isOpen(this.g.save, 'tamer') ? M.cagesOf(this.g.save) : 0; this.g.cool.cage = 0; for (const u of this.units) { u.fat = u.gone = 0; u.busy = false; u.hoard = 0; u.k = u.base; u.def.line = rnd(TALK); } super.waveStart(); }
  waveEnd() { super.waveEnd(); for (const u of this.units) { u.p.k = (u.p.k || 0) + (u.kills || 0); u.kills = 0; u.fat = u.gone = 0; u.busy = false; u.act = null; u.actT = 0; } this.shutCage(); }
  // A wave won: they grow. The ones that go up a level say so.
  won() { const g = this.g, up = M.growPets(g.save); this.sync(); for (const p of up) { const u = this.units.find(x => x.p.id === p.id); if (u) g.after(1.2, () => this.levelUp(u)); } }
  levelUp(u) { const g = this.g, c = u.def.color; u.joy = 1.6; g.ringFx(u.pos.x, 0.15, u.pos.z, c, 2, 0.7); g.burst(u.pos.x, 0.8, u.pos.z, c, 22, 4); g.floatText(`${u.def.name}: nivel ${u.p.l}`, u.pos.x, 1.9, u.pos.z, 'say'); [520, 660, 880].forEach((f, i) => g.after(i * 0.09, () => g.sound.blip?.(f, 0.12, 0.05, 'triangle', 0))); }
  melted(p) { const g = this.g, u = this.units.find(x => x.p.id === p.id), x = u?.pos.x ?? 0, z = u?.pos.z ?? 3; g.unlock('domador_hibrido'); W.implode(g, x, z, { color: MIX, secs: 0.7, radius: 4, n: 90 }); g.after(0.7, () => { g.flashScreen('#e0ccff', 0.4); W.shockwave(g, x, z, { color: MIX, radius: 6, secs: 0.8, tilt: false }); g.burst(x, 1, z, MIX, 50, 5); if (u) u.joy = 2; g.sound.stinger?.('victory'); g.floatText(`${M.petName(p)} ya no es el mismo`, x, 2.2, z, 'say'); }); }
  hurt(u, dmg) {
    // However many are on top of it, it only loses so much a second (petStand): it falls when it has been in the thick of it for a while, not at once.
    if (u.down > 0 || u.busy || u.gone > 0) return; const g = this.g, d = Math.min(dmg, u.guard ?? u.maxHp * 0.08); u.guard = (u.guard ?? u.maxHp * 0.08) - d; u.hp -= d; u.calm = 0; if (d > u.maxHp * 0.004) u.hitT = 0.15; if (u.hp > 0) return;
    u.hp = 0; u.down = M.petDown(g.save); g.allies = g.allies.filter(a => a !== u); g.burst(u.pos.x, 0.6, u.pos.z, u.def.color, 26, 4); g.note(`${u.def.name} cae`, 'warn'); g.floatText(`${u.def.name} se esconde ${Math.round(u.down)} s`, u.pos.x, 1.8, u.pos.z, 'say');
  }
  cast(u, j, e) { return INSTINCT[u.kinds[j]](this, u, e); }
  basic(u, e) { this.play(u, 'bite', 0.34); this.g.after(0.15, () => { if (e.hp > 0 && this.g.phase === 'wave') { this.hit(u, e, 0.055, 0.0003); this.g.burst(e.pos.x, 0.6, e.pos.z, u.def.color, 3, 2.4); } }); }
  // The ones that fly cross walls; the rest go like the robots.
  walk(u, goal, dt, straight = false) {
    if (!u.def.air) { super.walk(u, goal, dt, straight); return; } const dx = goal.x - u.pos.x, dz = goal.z - u.pos.z, l = Math.hypot(dx, dz); u.moving = l > 0.05; if (!u.moving) return; const s = Math.min(l, u.def.speed * dt) / l; u.pos.x += dx * s; u.pos.z += dz * s; u.dir.set(dx, 0, dz);
  }
  tick(dt) { if (this.cage) this.tickCage(dt); for (const u of this.units) { u.guard = Math.min(u.maxHp * 0.08, (u.guard ?? 0) + u.maxHp * dt / u.stand); if ((u.calm = (u.calm || 0) + dt) > 2 && u.down <= 0 && u.hp > 0) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.05 * dt); if (u.gone > 0 && (u.gone -= dt) <= 0) { u.busy = false; this.g.ringFx(u.pos.x, 0.2, u.pos.z, u.def.color, 1.8, 0.5); this.g.burst(u.pos.x, 0.6, u.pos.z, u.def.color, 18, 3); } } super.tick(dt); }
  // Between waves they potter around the reactor: they look at you if you come close, hop, and now and then lie down for a nap.
  idle(dt) {
    const g = this.g, p = g.player.pos; super.idle(dt); for (const u of this.units) {
      if (u.nap > 0) { u.nap -= dt; u.moving = false; u.goal = null; if ((u.zz = (u.zz || 0) - dt) <= 0) { u.zz = 2.2; g.floatText('z', u.pos.x + 0.2, 1.1, u.pos.z, 'say'); } }
      const near = !g.player.dead && Math.hypot(p.x - u.pos.x, p.z - u.pos.z) < 2.4; if (near) { u.nap = 0; u.goal = null; u.moving = false; u.dir.set(p.x - u.pos.x, 0, p.z - u.pos.z); }
      if ((u.whim = (u.whim ?? 3 + Math.random() * 6) - dt) <= 0) { u.whim = 7 + Math.random() * 12; if (near || Math.random() < 0.6) u.joy = 0.9; else u.nap = 7 + Math.random() * 6; }
    }
  }
  // A click on one between waves strokes it. True: it was one of them.
  tapped(x, z) {
    const g = this.g; if (g.phase !== 'build') return false; let u = null, bd = 0.85; for (const o of this.units) { const d = Math.hypot(o.pos.x - x, o.pos.z - z); if (d < bd) { bd = d; u = o; } } if (!u) return false;
    const r = M.strokePet(g.save, u.p.id, g.save.wave + 1); u.joy = 1.6; u.nap = 0; for (let i = 0; i < 3; i++) g.after(i * 0.14, () => g.floatText('♥', u.pos.x - 0.35 + i * 0.35, 1.3 + (i % 2) * 0.25, u.pos.z, 'love')); g.burst(u.pos.x, 0.8, u.pos.z, 0xff9ac8, 10, 2); [430, 560, 500].forEach((f, i) => g.after(i * 0.07, () => g.sound.blip?.(f, 0.1, 0.045, 'sine', 1.2)));
    if (r) { this.sync(); g.persist(); if (r.up) g.after(0.4, () => this.levelUp(u)); else g.floatText(`${u.def.name} está contento`, u.pos.x, 2.1, u.pos.z, 'say'); if (g.panel === 'corral') g.openPanel('corral'); } return true;
  }

  // ---------------- The cage ----------------
  throwCage() {
    const g = this.g, s = g.save; if (this.cage) return false;
    if (this.left <= 0) { g.toast(M.cagesOf(s) > 1 ? 'Ya has usado las jaulas de esta oleada.' : 'Ya has usado la jaula de esta oleada.'); return false; }
    if (M.petsOf(s).list.length >= M.PET_MAX) { g.toast('El corral está lleno. Entre oleadas puedes soltar a alguno o fundir a dos.'); return false; }
    const at = g.abilityTarget(9); if (!at) { g.toast('No hay dónde lanzarla.'); return false; }
    const R = M.cageRadius(s), o = new THREE.Group(), ball = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: CY })), ice = o => new THREE.MeshBasicMaterial({ color: 0x35c4ff, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false }), floor = new THREE.Mesh(new THREE.CircleGeometry(R, 40), ice(0.16)), ring = new THREE.Mesh(new THREE.RingGeometry(R * 0.93, R, 48), ice(0.95)), hoop = new THREE.Mesh(HOOP, ice(0.95)), bars = new THREE.InstancedMesh(BAR, ice(0.8), 14), m4 = new THREE.Matrix4();
    ball.scale.setScalar(0.16); floor.rotation.x = ring.rotation.x = hoop.rotation.x = -Math.PI / 2; floor.position.y = 0.05; ring.position.y = 0.06; hoop.scale.setScalar(R); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; m4.makeTranslation(Math.sin(a) * R, 0, Math.cos(a) * R); bars.setMatrixAt(i, m4); } bars.frustumCulled = false;
    const net = new THREE.Group(); net.add(floor, ring, hoop, bars); net.visible = false; net.position.set(at.x, 0, at.z); o.add(ball, net); g.scene.add(o);
    this.cage = { o, ball, net, ring, hoop, bars, from: { x: g.player.pos.x, z: g.player.pos.z }, x: at.x, z: at.z, R, t: 0, state: 'fly', best: null, val: 0, ghost: null, tag: null, n: 0 }; g.sound.blip?.(260, 0.35, 0.05, 'triangle', 2.4); return true;
  }
  shutCage() { const c = this.cage; if (!c) return; this.g.scene.remove(c.o); for (const m of [c.ball, c.ring, c.hoop, c.bars, c.net.children[0]]) m.material.dispose(); c.bars.dispose(); if (c.tag) wash(c.tag); this.cage = null; }
  // Everything that dies says so here: the best one of the cage is kept (it dies all the same; what stays is its cub).
  fell(e) {
    const c = this.cage; if (!c || c.state !== 'open' || e.sp || e.summoned || Math.hypot(e.pos.x - c.x, e.pos.z - c.z) > c.R + (e.def.radius || 0)) return; const d = M.ENEMIES[e.type]; if (!M.catchable(e.type, d)) return; const g = this.g, v = M.petValue(e.type, d, e, M.petsOf(g.save).seen); c.n++; g.burst(e.pos.x, 0.8, e.pos.z, CY, 4, 2); if (v <= c.val) return;
    c.val = v; if (c.best !== e.type) { if (c.ghost) c.net.remove(c.ghost); if (c.tag) { c.net.remove(c.tag); wash(c.tag); } c.ghost = tint(this.body(e.type), CY); c.ghost.scale.setScalar(0.62 / (d.radius || 0.4) * 0.8); c.ghost.position.y = 0.5; c.tag = label(d.name, M.petsOf(g.save).seen.includes(e.type) ? '#bfefff' : '#ffe27a'); c.tag.scale.multiplyScalar(1.2); c.tag.position.y = 3.2; c.net.add(c.ghost, c.tag); g.sound.blip?.(500 + Math.min(500, v * 3), 0.12, 0.05, 'triangle', 1.3); }
    c.best = e.type;
  }
  tickCage(dt) {
    const c = this.cage, g = this.g; c.t += dt;
    if (c.state === 'fly') {
      const k = clamp(c.t / 0.5); c.ball.position.set(c.from.x + (c.x - c.from.x) * k, 0.9 + Math.sin(k * Math.PI) * 2 - 0.7 * k, c.from.z + (c.z - c.from.z) * k); if (Math.random() < 0.7) g.burst(c.ball.position.x, c.ball.position.y, c.ball.position.z, CY, 1, 0.5); if (k < 1) return;
      c.state = 'open'; c.t = 0; c.ball.visible = false; c.net.visible = true; g.ringFx(c.x, 0.1, c.z, CY, c.R, 0.4); g.burst(c.x, 0.4, c.z, CY, 24, 4); g.sound.blip?.(180, 0.4, 0.06, 'square', 2); return;
    }
    if (c.state === 'open') {
      const up = smooth(c.t / 0.35), left = clamp(1 - c.t / M.CAGE_SECS); c.bars.scale.y = 2.3 * up; c.hoop.position.y = 2.3 * up; c.net.rotation.y += dt * 0.5; c.ring.material.opacity = 0.55 + 0.4 * Math.abs(Math.sin(c.t * (3 + 6 * (1 - left)))); c.net.children[0].material.opacity = 0.14 + 0.16 * (1 - left);
      if (c.ghost) { c.ghost.rotation.y -= dt * 2.4; c.ghost.position.y = 0.55 + Math.sin(c.t * 4) * 0.12; } if (c.t < M.CAGE_SECS) return;
      if (!c.best) { g.floatText('Vuelve vacía', c.x, 1.6, c.z, 'say'); g.toast('La jaula ha vuelto vacía: lánzala donde estén cayendo.'); g.cool.cage = 3; this.shutCage(); return; } c.state = 'close'; c.t = 0; this.left--; g.sound.blip?.(620, 0.5, 0.06, 'sawtooth', 0.4); return;
    }
    const k = clamp(c.t / 0.6); c.net.scale.set(1 - 0.86 * smooth(k), 1 - 0.5 * smooth(k), 1 - 0.86 * smooth(k)); c.net.rotation.y += dt * (2 + 16 * k); if (k < 1) return; const type = c.best, x = c.x, z = c.z; this.shutCage(); this.keep(type, x, z);
  }
  keep(type, x, z) {
    const g = this.g, s = g.save, r = M.addPet(s, type, s.wave + 1); if (!r) return null; const p = r.pet, d = M.ENEMIES[type], c = colorOf(p), name = M.petName(p), k = M.INSTINCTS[M.instinctOf(type, d)], n = M.petsOf(s).seen.length, step = r.first && M.PET_STEPS.find(q => q.at === n); this.sync();
    const u = this.units.find(q => q.p.id === p.id); if (u) { if (u.def.air || g.walkable(Math.round(x), Math.round(z))) u.pos.set(x, 0, z); u.joy = 2; u.maxHp = u.hp = 110 * M.dmgScale(M.effWave(s, s.wave + 1)) * u.def.tough * u.k; if (g.phase === 'wave') g.allies.push(u); }
    W.shockwave(g, x, z, { color: c, radius: 4, secs: 0.6, tilt: false }); g.burst(x, 0.8, z, c, 40, 5); g.note(`Atrapas a ${name} (${d.name})`, 'good'); g.floatText(`¡${name} es tuyo!`, x, 2.4, z, 'say'); [392, 523, 659, 784].forEach((f, i) => g.after(i * 0.08, () => g.sound.blip?.(f, 0.16, 0.06, 'triangle', 0)));
    const el = document.createElement('div'); g.stage.querySelector('.dv-news.mini')?.remove(); el.className = 'dv-news mini k-pet'; el.style.setProperty('--c', hex(c)); el.innerHTML = `<header><small>${p.s ? 'BRILLANTE EN EL CORRAL' : r.first ? 'ESPECIE NUEVA EN EL CORRAL' : 'EN EL CORRAL'}</small></header><div class="dv-news-main">${th(`pet:${type}${p.s ? ':oro' : ''}`, 'dv-petpic')}<div><h3>${esc(name)}</h3><p>${esc(d.name)} · nivel ${p.l}${p.on ? ' · ya lucha contigo' : ' · descansa en el corral'}</p></div></div><ul class="dv-traits"><li><b>${icon(k.icon, hex(k.color))} ${esc(k.name)}</b><span>${esc(k.text)}</span></li></ul>${step ? `<p class="dv-ok">Colección ${n}: ${esc(step.name)}. ${esc(step.text)}</p>` : ''}`;
    g.stage.querySelector('.dv-hud').append(el); clearTimeout(g.midT); g.midT = setTimeout(() => g.hideMid(), step ? 11000 : 8000); g.helmet?.say?.(`${name} es tuyo: ${d.name}, ${k.name.toLowerCase()}`, 4); g.unlock('domador'); if (n >= 25) g.unlock('domador_arca'); if (type === 'goldling') g.unlock('domador_oro'); if (M.petsOf(s).got === 1) g.after(2.5, () => g.whisper?.('VERA: Has metido un Vítreo en casa. Y le has puesto nombre. Estupendo.')); if (step) g.renderTools?.(); g.persist?.(); return p;
  }

  visuals(dt) {
    const g = this.g, t = g.animT; for (const u of this.units) {
      const m = u.mesh, want = Math.atan2(u.dir.x, u.dir.z); let d = want - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * Math.min(1, dt * 11); u.joy = Math.max(0, u.joy - dt); u.hitT = Math.max(0, (u.hitT || 0) - dt); u.fatV += (u.fat - u.fatV) * Math.min(1, dt * 4); u.sleep = (u.sleep || 0) + ((u.down > 0 ? 1 : u.nap > 0 ? 0.6 : 0) - (u.sleep || 0)) * Math.min(1, dt * 5);
      const k = u.actT > 0 ? 1 - u.actT / u.actD : 0, w = Math.sin(k * Math.PI), s = u.size * (1 + 0.05 * u.fatV); let y = 0, push = 0, lean = 0, sy = 1, sx = 1;
      if (u.actT > 0) { if (u.act === 'bite') { push = w * 0.42; lean = w * 0.4; } else if (u.act === 'leap') { y = w * (u.leap || 1.4); sy = 1 + 0.25 * w; sx = 1 - 0.1 * w; } else if (u.act === 'cast') { sy = 1 + 0.2 * w; sx = 1 - 0.08 * w; lean = -0.2 * w; } else if (u.act === 'spin') m.rotation.y += dt * 22; else if (u.act === 'dash') { sy = 0.82; lean = 0.35; } }
      if (u.joy > 0) { const h = Math.abs(Math.sin(t * 9)); y += h * 0.32; sy *= 0.92 + 0.16 * h; } if (u.moving && !u.def.air) y += Math.abs(Math.sin(t * 11 + u.seed * 7)) * 0.06; if (u.hitT > 0) { sy *= 0.86; sx *= 1.1; } sy *= 1 - 0.55 * u.sleep; if (u.nap > 0 || u.down > 0) sy *= 1 + 0.04 * Math.sin(t * 2.4);
      m.visible = !(u.gone > 0); m.position.set(u.pos.x + Math.sin(m.rotation.y) * push, y, u.pos.z + Math.cos(m.rotation.y) * push); u.hold.rotation.x = lean; u.hold.scale.set(s * sx, s * sy, s * sx); u.tag.position.y = u.top * s * sy + 0.48; u.tag.material.opacity = u.down > 0 ? 0.45 : 1; { const eye = g.helmet?.on ? Math.hypot(u.pos.x - g.player.pos.x, u.pos.z - g.player.pos.z) : 0, q = eye ? Math.min(1.5, 0.12 + eye * 0.17) : 2.35; u.tag.visible = !eye || eye > 1; if (g.helmet?.on && eye < 0.55 + u.size * 0.5) m.visible = false; if (Math.abs(u.tag.scale.x - q) > 0.01) u.tag.scale.set(q, q * 0.21875, 1); }
      u.fx.attacking = u.act === 'bite' && u.actT > 0; u.fx.speedNow = u.moving ? u.def.speed : 0; if (u.moving) u.fx.roll += dt * u.def.speed * 2.2; V.animateEnemy(u.body, u.p.t, t + u.seed * 7, u.fx); if (u.second) V.animateEnemy(u.second, u.p.u, t + u.seed * 3, u.fx2 ||= Object.assign(new Foe(), { type: u.p.u, def: M.ENEMIES[u.p.u], hp: 1, maxHp: 1, unfold: 1, seed: 0.6, pos: u.pos, dir: u.dir }));
      if (u.p.s && Math.random() < dt * 5) g.burst(u.pos.x + (Math.random() - 0.5) * 0.7, 0.4 + Math.random() * 0.8, u.pos.z + (Math.random() - 0.5) * 0.7, GOLD, 1, 0.8);
    }
  }
}

// ---------------- Instincts ----------------
// (h: the Tamer, u: the one that does it, e: what it is fighting.) Returning false means «not now».
const shove = (g, o, dx, dz) => { if (o.def.boss || o.def.static || o.def.noslow) return; const x = o.pos.x + dx, z = o.pos.z + dz; if (g.enemyOk(o.def, x, z)) { o.pos.x = x; o.pos.z = z; } }, hold = (o, s) => { if (!o.def.boss) o.holdT = Math.max(o.holdT || 0, s); };
const defences = (g, u, r) => g.structures.filter(s => !s.dead && Math.hypot(s.x - u.pos.x, s.z - u.pos.z) < r);
const INSTINCT = {
  manada: (h, u, e) => {
    const g = h.g, kids = []; h.play(u, 'cast', 0.7); g.sound.blip?.(700, 0.25, 0.04, 'triangle', 1.6); for (let i = 0; i < 4; i++) { const o = tint(h.body(u.p.t), u.def.color), a = i * 1.57; o.scale.setScalar(u.size * 0.42); o.position.set(u.pos.x + Math.sin(a) * 0.7, 0, u.pos.z + Math.cos(a) * 0.7); kids.push({ o, t: 0.2 * i, e: null }); g.burst(o.position.x, 0.4, o.position.z, u.def.color, 6, 2); }
    const fx = Object.assign(new Foe(), { type: u.p.t, def: M.ENEMIES[u.p.t], hp: 1, maxHp: 1, unfold: 1, seed: 0.2 }); h.fxRun(8, (k, dt, t) => { for (const q of kids) { q.t -= dt; const p = q.o.position; if (!q.e || q.e.hp <= 0 || !inside(q.e)) q.e = h.foes({ x: p.x, z: p.z }, 7).filter(plain)[0] || null; if (q.e) { const dx = q.e.pos.x - p.x, dz = q.e.pos.z - p.z, l = Math.hypot(dx, dz) || 1; q.o.rotation.y = Math.atan2(dx, dz); if (l > 0.6) { p.x += dx / l * Math.min(l, 4.6 * dt); p.z += dz / l * Math.min(l, 4.6 * dt); } else if (q.t <= 0) { q.t = 0.8; h.hit(u, q.e, 0.035, 0.0001); g.burst(q.e.pos.x, 0.5, q.e.pos.z, u.def.color, 2, 2); } } p.y = Math.abs(Math.sin(t * 12 + q.t)) * 0.12; fx.pos = p; V.animateEnemy(q.o, u.p.t, t * 1.4 + kids.indexOf(q), fx); } if (k > 0.94) for (const q of kids) q.o.scale.setScalar(u.size * 0.42 * (1 - k) / 0.06); }, kids.map(q => q.o));
  },
  embestida: (h, u, e) => {
    // Of twelve directions, the clear one with the most of them in its way.
    const g = h.g, from = u.pos.clone(), l = h.foes(u.pos, 8), free = (x, z) => (u.def.air ? g.floor.has(M.tileKey(Math.round(x), Math.round(z))) : g.walkable(Math.round(x), Math.round(z))); let sx = 0, sz = 0, L = 0, most = 0;
    for (let i = 0; i < 12; i++) { const a = Math.atan2(e.pos.x - from.x, e.pos.z - from.z) + i * Math.PI / 6, x = Math.sin(a), z = Math.cos(a); let d = 0; while (d < 8 && free(from.x + x * (d + 0.5), from.z + z * (d + 0.5))) d += 0.5; if (d < 2) continue; let n = 0; for (const o of l) { const px = o.pos.x - from.x, pz = o.pos.z - from.z, f = px * x + pz * z; if (f > 0 && f < d + 1 && Math.abs(px * z - pz * x) < 1.25) n++; } if (n > most) { most = n; sx = x; sz = z; L = d; } } if (!most) return false;
    u.busy = true; u.dir.set(sx, 0, sz); h.play(u, 'dash', 0.62); const hit = new Set(); g.sound.blip?.(120, 0.5, 0.07, 'sawtooth', 2.2); h.fxRun(0.55, k => { const q = smooth(k); u.pos.set(from.x + sx * L * q, 0, from.z + sz * L * q); g.burst(u.pos.x - sx * 0.4, 0.2, u.pos.z - sz * 0.4, u.def.color, 2, 1.6); for (const o of h.foes(u.pos, 1.25)) if (!hit.has(o)) { hit.add(o); if (hit.size <= 12) h.hit(u, o, 0.24, 0.0015); shove(g, o, sx * 1.6, sz * 1.6); hold(o, 0.5); } }, [], () => { u.busy = false; if (g.phase === 'wave') g.ringFx(u.pos.x, 0.15, u.pos.z, u.def.color, 1.8, 0.4); });
  },
  pisoton: (h, u, e) => {
    if (h.foes(e.pos, 3).length < 3 && !e.def.boss) return false; const g = h.g, from = u.pos.clone(), to = v3(e.pos.x, 0, e.pos.z); if (!u.def.air && !g.walkable(Math.round(to.x), Math.round(to.z))) return false; u.busy = true; h.play(u, 'leap', 0.6, 2.2);
    h.fxRun(0.6, k => { u.pos.lerpVectors(from, to, smooth(k)); }, [], () => { u.busy = false; if (g.phase !== 'wave') return; W.shockwave(g, to.x, to.z, { color: u.def.color, radius: 3.4, secs: 0.45, tilt: false }); g.sound.boom?.(); g.addShake(0.12); for (const o of h.foes(to, 3.2).slice(0, 14)) { h.hit(u, o, 0.16, 0.001); hold(o, 1.4); } });
  },
  escarcha: (h, u, e) => {
    const g = h.g, a = Math.atan2(e.pos.x - u.pos.x, e.pos.z - u.pos.z), l = h.foes(u.pos, 5.2).filter(o => { const d = Math.atan2(o.pos.x - u.pos.x, o.pos.z - u.pos.z) - a; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.6; }).slice(0, 16); if (l.length < 2 && !e.def.boss) return false; h.play(u, 'cast', 0.8); g.sound.noise?.(0.4, 0.05);
    const p = u.pos.clone(); h.fxRun(0.5, k => { for (let i = 0; i < 3; i++) { const b = a + (Math.random() - 0.5) * 1.1, r = 5 * k; g.burst(p.x + Math.sin(b) * r, 0.6, p.z + Math.cos(b) * r, Math.random() < 0.5 ? 0xd8fbff : 0x9fe8ff, 1, 1.4); } }); for (const o of l) { h.hit(u, o, 0.1, 0.0008); hold(o, 2); o.slow = Math.max(o.slow || 0, 3.5); }
  },
  escupitajo: (h, u, e) => {
    const g = h.g, m = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0xb8ff60 })), from = u.pos.clone(), x = e.pos.x, z = e.pos.z; m.scale.setScalar(0.17); h.play(u, 'cast', 0.45); h.fxRun(0.45, k => { m.position.set(from.x + (x - from.x) * k, 0.8 + Math.sin(k * Math.PI) * 1.6 - 0.6 * k, from.z + (z - from.z) * k); }, [m], () => {
      m.material.dispose(); if (g.phase !== 'wave') return; const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 26), new THREE.MeshBasicMaterial({ color: 0x9fe83a, transparent: true, opacity: 0.5, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.045, z); let tick = 0; g.burst(x, 0.4, z, 0xb8ff60, 14, 3);
      h.fxRun(4.5, (k, dt) => { pool.material.opacity = 0.5 * (1 - k * k); pool.scale.setScalar(Math.min(1, 0.4 + k * 8)); if (Math.random() < dt * 9) g.burst(x + (Math.random() - 0.5) * 2.6, 0.1, z + (Math.random() - 0.5) * 2.6, 0xd0ff80, 1, 1.4); if ((tick -= dt) <= 0) { tick = 0.5; for (const o of h.foes({ x, z }, 1.8).slice(0, 10)) h.hit(u, o, 0.022, 0.0001); } }, [pool], () => { pool.geometry.dispose(); pool.material.dispose(); });
    });
  },
  reventon: (h, u, e) => {
    if (h.foes(e.pos, 2.4).length < 3 && !e.def.boss) return false; const g = h.g, from = u.pos.clone(), to = v3(e.pos.x, 0, e.pos.z); if (!u.def.air && !g.walkable(Math.round(to.x), Math.round(to.z))) return false; u.busy = true; h.play(u, 'spin', 0.5);
    h.fxRun(0.45, k => { u.pos.lerpVectors(from, to, smooth(k)); }, [], () => { u.gone = 2.2; if (g.phase !== 'wave') return; g.explosionFx(to.x, to.z, 2.4, 0xff8a5a, 0.4); g.sound.boom?.(); for (const o of h.foes(to, 2.6).slice(0, 14)) { h.hit(u, o, 0.3, 0.002); shove(g, o, Math.sign(o.pos.x - to.x) * 0.7, Math.sign(o.pos.z - to.z) * 0.7); } });
  },
  emboscada: (h, u) => {
    const g = h.g, l = h.foes(u.pos, 11).filter(o => !o.def.static && (u.def.air || g.walkable(Math.round(o.pos.x), Math.round(o.pos.z)))), e = l.find(o => o.def.boss) || l.sort((a, b) => b.hp - a.hp)[0]; if (!e) return false; g.burst(u.pos.x, 0.7, u.pos.z, 0xd09aff, 16, 3); u.pos.set(e.pos.x - Math.sign(e.dir?.x || 1) * 0.6, 0, e.pos.z - Math.sign(e.dir?.z || 1) * 0.3); u.dir.set(e.pos.x - u.pos.x, 0, e.pos.z - u.pos.z);
    h.play(u, 'bite', 0.4); g.after(0.18, () => { if (g.phase !== 'wave' || e.hp <= 0) return; for (const q of [-0.5, 0, 0.5]) g.lightning([v3(e.pos.x + q - 0.4, 1.3, e.pos.z - 0.3), v3(e.pos.x + q + 0.4, 0.2, e.pos.z + 0.3)], 0xe8c8ff); h.hit(u, e, 0.6, 0.004); g.sound.blip?.(900, 0.12, 0.05, 'sawtooth', 0.3); });
  },
  glotoneria: (h, u) => {
    const g = h.g, r = (u.def.radius || 0.4) + 0.2, e = h.foes(u.pos, 3.2).filter(o => plain(o) && (o.def.radius || 0.4) <= r).sort((a, b) => b.hp - a.hp)[0]; if (!e || u.fat >= 10) return false; h.play(u, 'cast', 0.5); hold(e, 0.6); u.dir.set(e.pos.x - u.pos.x, 0, e.pos.z - u.pos.z); const x = e.pos.x, z = e.pos.z, m = e.mesh;
    h.fxRun(0.3, k => { if (e.hp > 0) { e.pos.x = x + (u.pos.x - x) * k * 0.8; e.pos.z = z + (u.pos.z - z) * k * 0.8; if (m) m.rotation.z = k * 2; } }, [], () => { if (m) m.rotation.z = 0; if (g.phase !== 'wave' || e.hp <= 0) return; const b = e.hp; g.hitEnemy(e, b + 1, 'ally'); u.dmg += b; u.kills++; u.fat++; u.k = u.base * (1 + 0.05 * u.fat); g.burst(u.pos.x, 0.8, u.pos.z, 0xff8ad0, 14, 3); g.floatText('¡Ñam!', u.pos.x, 1.6, u.pos.z, 'say'); g.sound.blip?.(160, 0.16, 0.07, 'square', 0.5); });
  },
  nana: (h, u) => {
    const g = h.g, l = defences(g, u, 5.5).filter(s => s.hp < s.maxHp * 0.98).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 14); if (!l.length) return false; h.play(u, 'cast', 1.4); [523, 659, 587, 784].forEach((f, i) => g.after(i * 0.22, () => g.sound.blip?.(f, 0.3, 0.035, 'sine', 0))); g.ringFx(u.pos.x, 0.12, u.pos.z, 0xffd0f0, 5.5, 1.2);
    for (let i = 0; i < 4; i++) g.after(i * 0.25, () => g.floatText('♪', u.pos.x + Math.sin(i * 1.9) * 0.9, 1.4 + i * 0.15, u.pos.z + Math.cos(i * 1.9) * 0.6, 'love')); for (const s of l) { s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.1 * u.k); g.burst(s.x, 0.9, s.z, 0xffd0f0, 3, 1.2); }
  },
  escudo: (h, u) => {
    const g = h.g, R = 3.3, l = defences(g, u, R); if (l.length < 2 || !h.foes(u.pos, 5).length) return false; h.play(u, 'cast', 0.7); const m = new THREE.Mesh(new THREE.SphereGeometry(R, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), addM(0x8ac4ff, 0.22)), x = u.pos.x, z = u.pos.z; m.position.set(x, 0, z); for (const s of l) s.safeT = g.time + 5; g.sound.blip?.(300, 0.5, 0.05, 'sine', 1.6);
    h.fxRun(5, (k, dt, t) => { m.scale.setScalar(smooth(t * 4)); m.material.opacity = (0.14 + 0.05 * Math.sin(t * 5)) * (k > 0.85 ? (1 - k) / 0.15 : 1); }, [m], () => { m.geometry.dispose(); m.material.dispose(); });
  },
  remolino: (h, u, e) => {
    const g = h.g, x = e.pos.x, z = e.pos.z; if (h.foes({ x, z }, 4.5).filter(o => !o.def.boss).length < 4) return false; h.play(u, 'cast', 0.9); W.implode(g, x, z, { color: 0xb48aff, secs: 1.2, radius: 4.5, n: 60 }); g.sound.blip?.(420, 1, 0.05, 'sine', 0.3); let tick = 0;
    h.fxRun(2, (k, dt) => { for (const o of h.foes({ x, z }, 4.6)) { if (o.def.boss || o.def.static || o.def.noslow) continue; const dx = x - o.pos.x, dz = z - o.pos.z, l = Math.hypot(dx, dz); if (l > 0.5) { const s = Math.min(l, 3.4 * dt) / l; shove(g, o, dx * s, dz * s); } } if ((tick -= dt) <= 0) { tick = 0.5; for (const o of h.foes({ x, z }, 1.6).slice(0, 12)) h.hit(u, o, 0.025, 0.0002); } });
  },
  chispazo: (h, u, e) => {
    const g = h.g, l = [e]; let at = e; while (l.length < 7) { const next = h.foes(at.pos, 3.4).find(o => !l.includes(o)); if (!next) break; l.push(next); at = next; } h.play(u, 'cast', 0.5); let from = v3(u.pos.x, 0.8, u.pos.z); for (const o of l) { const to = v3(o.pos.x, 0.7, o.pos.z); g.lightning([from, to], 0xffe878); from = to; h.hit(u, o, 0.16, 0.0012); hold(o, 0.8); } g.sound.noise?.(0.2, 0.05);
    for (const s of defences(g, u, 4.5)) if (s.type !== 'wall') { s.volt = Math.max(s.volt || 0, 5); g.burst(s.x, 1, s.z, 0xffe878, 2, 1.6); }
  },
  chatarrero: (h, u) => {
    const g = h.g, s = g.save; if ((u.hoard || 0) >= 8) return false; u.hoard = (u.hoard || 0) + 1; const v = Math.max(5, Math.round(M.waveIncome(s.wave + 1, s) * 0.006 * u.k * (u.p.t === 'goldling' || u.p.u === 'goldling' ? 2 : 1))); h.play(u, 'cast', 0.6); s.scrap += v; g.debris?.(u.pos.x, 0.2, u.pos.z, 0x8a94a6, 6, 2.4); g.floatText(`+${g.fmt(v)}`, u.pos.x, 1.5, u.pos.z, 'scrap'); g.sound.blip?.(760, 0.1, 0.04, 'square', 1.5);
  },
};

// ---------------- The panel ----------------
export function corralHtml(g) {
  const s = g.save, c = M.petsOf(s), n = s.wave + 1, on = M.activePets(s).length, slots = M.petSlots(s), open = M.petStep(s, 'fuse'), pick = c.list.find(p => p.id === g.tamer.mate), wave = g.phase !== 'build', met = Object.keys(M.ENEMIES).filter(t => M.catchable(t, M.ENEMIES[t]) && (s.seen || []).includes(t));
  let h = `<section class="dv-cagehelp">${icon('cage', hex(CY))}<div><b>Cómo se consigue una cría</b><ol><li>En plena oleada, pulsa «+» (o el botón de la jaula) y lanza la jaula donde estén cayendo (${M.cagesOf(s) > 1 ? 'dos por oleada' : 'una por oleada'}).</li><li>Durante ${M.CAGE_SECS} segundos, mata Vítreos dentro. Te quedas con el más raro.</li><li>Aquí eliges quién lucha: ${slots} a la vez. Suben de nivel con cada oleada que ganas y nunca se pierden: si caen, vuelven solas.</li></ol><button type="button" class="dv-btn small" data-act="gloss" data-arg="pets">Todo sobre las crías</button></div></section>`;
  h += `<h4>${icon('paw', hex(CY))} Corral · ${c.list.length} de ${M.PET_MAX}<em>${on} de ${slots} luchando</em></h4>${c.list.length ? '' : '<p class="dv-meta">Todavía no tienes ninguno.</p>'}`;
  if (pick) h += `<p class="dv-ok">Elige con quién fundes a ${esc(M.petName(pick))}. Se queda su cuerpo y su nombre, y gana el instinto del otro. <button type="button" class="dv-btn small" data-act="petfuse" data-arg="0">Cancelar</button></p>`;
  for (const p of c.list) {
    const d = M.ENEMIES[p.t], cc = hex(p.u ? MIX : colorOf(p)), lv = M.petLv(p, n), ks = kindsOf(p), top = p.l >= M.PET_LV, sure = g.tamer.sure === p.id, can = pick && M.canFuse(s, pick.id, p.id), mine = open && !p.u && p.l >= M.PET_FUSE && c.list.some(q => M.canFuse(s, p.id, q.id));
    h += `<section class="dv-merc dv-pet ${p.on ? 'on' : ''} ${pick && !can && pick !== p ? 'dim' : ''}" style="--c:${cc}"><div class="dv-pethead"><span class="dv-petpair">${th(`pet:${p.t}${p.s ? ':oro' : ''}`, 'big')}${p.u ? th(`pet:${p.u}:mix`, 'two') : ''}</span><div><b>${esc(M.petName(p))}${p.s ? ' ✦' : ''}</b><small>${esc(d.name)}${p.u ? ` + ${esc(M.ENEMIES[p.u].name)}` : ''} · nivel ${p.l}${lv < p.l ? ` (ahora ${lv})` : ''}${p.k ? ` · ${g.fmt(p.k)} bajas` : ''}</small><i class="dv-petbar"><u style="width:${top ? 100 : Math.round(100 * (p.x || 0) / M.petNeed(p.l))}%"></u></i></div></div>
      <ul class="dv-skills">${ks.map(k => { const q = M.INSTINCTS[k]; return `<li>${icon(q.icon, hex(q.color))}<span><b>${esc(q.name)} <em>cada ${q.every} s</em></b>${esc(q.text)}</span></li>`; }).join('')}</ul>
      <div class="dv-actions">${pick ? (can ? `<button type="button" class="dv-btn small primary" data-act="petmelt" data-arg="${pick.id}:${p.id}">Fundir con ${esc(M.petName(pick))}</button>` : '') : `<button type="button" class="dv-btn small ${p.on ? '' : 'primary'}" data-act="peton" data-arg="${p.id}" ${wave || (!p.on && on >= slots) ? 'disabled' : ''}>${p.on ? 'Que descanse' : on >= slots ? 'No quedan correas' : 'Que luche'}</button>${p.on ? `<button type="button" class="dv-btn small" data-act="petmode" data-arg="${p.id}">${p.m === 'follow' ? 'Va contigo' : 'Va por libre'}</button>` : ''}${mine ? `<button type="button" class="dv-btn small" data-act="petfuse" data-arg="${p.id}" ${wave ? 'disabled' : ''}>Fundir…</button>` : ''}<button type="button" class="dv-btn small" data-act="petfree" data-arg="${p.id}" ${wave ? 'disabled' : ''}>${sure ? '¿Seguro? Se va para siempre' : 'Soltar'}</button>`}</div></section>`;
  }
  const next = M.PET_STEPS.find(q => q.at > c.seen.length); h += `<h4>${icon('book', '#f2c14e')} Colección · ${c.seen.length}</h4><p class="dv-meta">${next ? `Con ${next.at} especies distintas: <b>${esc(next.name)}</b>. ${esc(next.text)}` : 'Lo has abierto todo.'}</p><ul class="dv-petsteps">${M.PET_STEPS.map(q => `<li class="${c.seen.length >= q.at ? 'on' : ''}" title="${esc(q.text)}"><b>${q.at}</b>${esc(q.name)}</li>`).join('')}</ul>`;
  h += `<div class="dv-petgrid">${met.map(t => { const has = c.seen.includes(t), q = M.INSTINCTS[M.instinctOf(t, M.ENEMIES[t])]; return `<span class="${has ? 'on' : ''}" title="${esc(M.ENEMIES[t].name)} · ${esc(q.name)}${has ? '' : ' · te falta'}">${th(`pet:${t}`)}<small>${esc(M.ENEMIES[t].name)}</small></span>`; }).join('')}</div>`; return h;
}
