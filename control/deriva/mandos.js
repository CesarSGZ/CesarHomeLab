// DERIVA: at the controls of a turret. You get in, aim with the mouse (from above or through its sight in first person) and each kind is fired in its own way.
// What it hits with is yours (your weapon's damage and half) plus two and a half times what the turret does by itself: worth it early and late.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';

const { max, min, hypot, sin, cos, atan2, PI, abs } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const KINDS = {
  pulse: 'Mantén pulsado: cada vez dispara más deprisa. Si se pone al rojo, se para a enfriar.',
  flame: 'Mantén pulsado: un chorro ancho que lo quema todo delante de ti.',
  arc: 'Mantén pulsado: el rayo cae en el que señalas y salta a los que tiene cerca.',
  mortar: 'Haz clic: el proyectil cae justo donde apuntas.',
  laser: 'Mantén pulsado y barre: atraviesa a todos los que pilla en línea y va a más.',
  rail: 'Mantén para cargar y suelta. Si sueltas justo cuando brilla, pega el doble.',
  rocket: 'Mantén pulsado y pasa por encima de los Vítreos para marcarlos. Al soltar, un misil para cada uno.',
};
const COLOR = { pulse: 0x55f0ff, flame: 0xff8a3a, arc: 0xb7a6ff, mortar: 0xffb060, laser: 0xff5ab0, rail: 0x8fdfff, rocket: 0xff6a4a };

export class Gunner {
  constructor(g) {
    this.g = g; this.s = null; this.marks = []; this._down = false; this.aim = { x: 0, z: 0 }; const el = this.el = document.createElement('div'); el.className = 'dv-mandos'; el.hidden = true; el.innerHTML = '<div><b></b><span></span><i><u></u></i></div><button type="button" class="dv-btn small">Salir · Intro</button>'; el.querySelector?.('button')?.addEventListener('click', () => this.exit()); g.stage.appendChild(el);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })); this.ring.rotation.x = -PI / 2; this.ring.renderOrder = 9; this.ring.visible = false; g.scene.add(this.ring);
    this.locks = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(this.ring.geometry, this.ring.material); m.rotation.x = -PI / 2; m.renderOrder = 9; m.visible = false; g.scene.add(m); return m; });
  }
  get on() { return Boolean(this.s); }
  get down() { const v = this.g.helmet; return v?.on ? v.trigger : this._down; }
  set down(b) { this._down = b; }
  can(s) { return Boolean(s && KINDS[s.type] && !s.dead && !(s.build > 0) && M.isOpen(this.g.save, 'mandos')); }
  // The one you mean: the one under the mouse, or the nearest to you.
  pick() {
    const g = this.g, t = g.helmet?.on ? null : g.mouse?.inside && g.hoverTile?.(), u = t && g.structures.find(s => s.x === t.x && s.z === t.z); if (this.can(u)) return u;
    let best = null, bd = 6; for (const s of g.structures) if (this.can(s)) { const d = hypot(s.x - g.player.pos.x, s.z - g.player.pos.z); if (d < bd) { bd = d; best = s; } } return best;
  }
  toggle(s = null) { if (this.on) { this.exit(); return; } const u = s || this.pick(); if (u) this.enter(u); else this.g.toast('No tienes ninguna torreta cerca. Pon el ratón encima de una y pulsa Intro.'); }
  enter(s) {
    const g = this.g, p = g.player; if (!this.can(s) || p.dead || !g.playing() || g.mech || g.giant) return false; if (g.phase !== 'wave') { g.toast('Se maneja durante la oleada.'); return false; }
    this.s = s; this.from = [p.pos.x, p.pos.z]; this.heat = this.jam = this.spin = this.ch = this.cd = this.tk = 0; this._down = false; this.marks.length = 0; this.beam = null; this.kills = 0; g.openPanel(null); g.selected = null; g.setTool(null); g.setDozer?.(null); g.stage.focus?.({ preventScroll: true });
    g.burst(p.pos.x, 0.8, p.pos.z, COLOR[s.type], 16, 3); p.pos.set(s.x, 0, s.z); g.ringFx(s.x, 0.2, s.z, COLOR[s.type], 2.4, 0.5); g.sound.blip?.(300, 0.25, 0.12, 'square', 0.6); this.ring.material.color.set(COLOR[s.type]);
    const [b, t] = [this.el.querySelector('b'), this.el.querySelector('span')]; if (b) b.textContent = `A los mandos: ${M.pieceName(s)}`; if (t) t.textContent = KINDS[s.type]; this.el.hidden = false; g.stage.classList.add('is-manning'); g.unlock('mandos1'); return true;
  }
  exit(broken = false) {
    const g = this.g, s = this.s, p = g.player; if (!s) return; this.s = null; this.beam = null; this._down = false; this.el.hidden = true; this.ring.visible = false; for (const m of this.locks) m.visible = false; g.stage.classList.remove('is-manning'); this.unmount();
    let to = null; for (let r = 1; r <= 2 && !to; r++) for (let i = 0; i < 8 && !to; i++) { const a = i * PI / 4, x = s.x + Math.round(sin(a)) * r, z = s.z + Math.round(cos(a)) * r; if (!g.solidAround(x, z, 0.28)) to = [x, z]; } [p.pos.x, p.pos.z] = to || this.from; p.mesh.visible = !p.dead; if (g.helmet?.on) g.helmet.trigger = false;
    if (broken) { p.hp = max(1, p.hp - g.playerMax() * 0.35); p.hurt = 0; g.shake = max(g.shake || 0, 0.5); g.toast('Te han reventado la torreta. ¡Fuera!'); }
  }
  // Damage per second at the controls.
  dps(s, st) { const n = s.type === 'rocket' ? 4 : 1; return this.g.rifleDps() * 1.5 + 2.5 * st.dmg * (st.rate || 1) * (st.multi || 1) * n * (s.boostK || 1); }
  hit(e, d) { const g = this.g, n = g.enemies.length; g.by = null; g.hitEnemy(e, d, 'player'); if (g.enemies.length < n) this.kills++; }
  tick(dt) {
    const g = this.g, s = this.s, p = g.player; if (!s) return; if (s.dead || !g.structures.includes(s)) { this.exit(true); return; } if (g.phase !== 'wave' || p.dead) { this.exit(); return; }
    p.pos.set(s.x, 0, s.z); p.moving = p.firing = false; p.target = null; p.mesh.visible = false; p.hurt += dt; p.dashT = p.webbed = p.confused = 0; p.dashCool = max(0, p.dashCool - dt); if (p.hurt > 4) p.hp = min(g.playerMax(), p.hp + dt * g.playerMax() * M.youRegen(g.save));
    const v = g.helmet?.on ? g.helmet : null, st = g.statsNow(s), R = this.R = max(5, st.range) + 2.5, c = COLOR[s.type]; let yaw, at;
    if (v) { v.think(); const q = v.lock; at = q ? q.pos : v.point(R); yaw = q ? atan2(q.pos.x - s.x, q.pos.z - s.z) : v.yaw + PI; } else { const t = g.hoverTile?.(); at = t?.point || at || this.aim; yaw = atan2(at.x - s.x, at.z - s.z); }
    let dx = at.x - s.x, dz = at.z - s.z; const d0 = hypot(dx, dz) || 1, d = min(d0, R); dx = sin(yaw); dz = cos(yaw); const ax = this.aim.x = s.x + dx * d, az = this.aim.z = s.z + dz * d; s.aim = yaw; s.beam = s.beams = null; const head = s.mesh.userData.parts?.head; if (head) head.rotation.y = yaw - s.mesh.rotation.y;
    const down = this.down && !g.noAir && !(s.off > 0), dps = this.dps(s, st), fire = () => { s.fired = 0.08; }; this.beam = null; if (this.jam > 0 && (this.jam -= dt) <= 0) this.heat = 0; this.cd = max(0, this.cd - dt);
    const heatUp = (up, cool) => { if (this.jam > 0) return false; this.heat = clamp(this.heat + (down ? dt * up : -dt * cool), 0, 1); if (this.heat >= 1) { this.jam = 1.8; g.sound.blip?.(120, 0.5, 0.12, 'sawtooth', -0.6); g.burst(s.x, 1.3, s.z, 0xffffff, 20, 2); return false; } return down; };
    if (s.type === 'pulse') {
      const go = heatUp(0.17, 0.5); this.spin = clamp(this.spin + (go ? dt * 0.8 : -dt * 1.6), 0, 1);
      if (go && this.cd <= 0) { const rate = 7 + 11 * this.spin; this.cd = 1 / rate; fire(); this.side = -(this.side || 1); const o = 0.13 * this.side, a = yaw + (Math.random() - 0.5) * 0.05; if (v) v.slope = v.shotAt().slope; g.shoot(new THREE.Vector3(s.x + cos(yaw) * o + dx * 0.7, v ? v.eyeY - 0.25 : 0.9, s.z - sin(yaw) * o + dz * 0.7), new THREE.Vector3(sin(a), 0, cos(a)).multiplyScalar(27), dps * 1.3 / 15, 'player', c, R / 27, { pierceLeft: 2 }); g.sound.shot?.(); if (v) v.kick = 0.6; }
    } else if (s.type === 'laser') {
      const go = heatUp(0.13, 0.45); this.spin = clamp(this.spin + (go ? dt * 0.6 : -dt * 2), 0, 1); if (go) { fire(); this.beam = { pos: { x: s.x + dx * R, z: s.z + dz * R }, def: { air: false } }; if ((this.tk -= dt) <= 0) { this.tk = 0.1; let q = dps * (0.5 + 0.7 * this.spin) * 0.1; for (const e of this.line(R, 0.45)) { this.hit(e, q); q = max(q * 0.86, dps * 0.006); } if (Math.random() < 0.3) g.sound.blip?.(700 + this.spin * 500, 0.08, 0.03, 'sawtooth', 0); } }
    } else if (s.type === 'rail') {
      if (down && this.cd <= 0) { const was = this.ch; this.ch = min(2, this.ch + dt / 0.85); if (was < 1 && this.ch >= 1) { g.sound.blip?.(1500, 0.12, 0.1, 'sine', 0.2); g.glowFx(s.x + dx, 1, s.z + dz, 0xffffff, 1.2, 0.25); } if (Math.random() < 0.5) g.burst(s.x + dx * 0.9, 0.9, s.z + dz * 0.9, c, 1, 0.8); }
      else if (this.ch > 0.3) { const k = this.ch >= 1 && this.ch < 1.26 ? 2 : min(1.2, this.ch), L = R * 1.7; this.ch = 0; this.cd = 0.18; fire(); let q = dps * k; for (const e of this.line(L, 0.7)) { this.hit(e, q); q = max(q * 0.78, dps * 0.04); } const a = new THREE.Vector3(s.x + dx * 0.8, v ? v.eyeY - 0.3 : 0.9, s.z + dz * 0.8), b = new THREE.Vector3(s.x + dx * L, 0.7, s.z + dz * L); g.lightning([a, b], k === 2 ? 0xffffff : c, k === 2 ? 2.6 : 1.5); g.lightning([a, b], c, 1); g.shake = max(g.shake || 0, 0.12 * k); g.sound.blip?.(k === 2 ? 1900 : 1300, 0.2, 0.12, 'sawtooth', 0.25); if (v) v.kick = 1.4; if (k === 2) g.floatText('¡PERFECTO!', s.x, 2.4, s.z, 'count'); } else this.ch = 0;
    } else if (s.type === 'mortar') {
      if (down && this.cd <= 0) { this.cd = 0.7; fire(); const fl = 0.35 + d * 0.045; g.shoot(new THREE.Vector3(s.x, 0.9, s.z), new THREE.Vector3((ax - s.x) / fl, 0, (az - s.z) / fl), dps * 0.85, 'player', c, fl, { shell: true, splash: st.splash * 1.35, ricochet: true, arc: 1 + d * 0.2 }); g.burst(s.x, 1.2, s.z, 0xb8c2d0, 10, 2); g.sound.blip?.(140, 0.2, 0.14, 'sine', -0.5); if (v) v.kick = 1.2; }
    } else if (s.type === 'rocket') {
      const top = 6 + (s.fu || 0) * 2, l = this.marks; for (let i = l.length - 1; i >= 0; i--) if (!g.alive(l[i])) l.splice(i, 1);
      if (down && this.cd <= 0) { for (const e of g.foesIn(v ? s.x : ax, v ? s.z : az, v ? R : 1.5)) { if (l.length >= top) break; if (l.includes(e) || !g.targetable(e, s, R)) continue; if (v) { const q = atan2(e.pos.x - s.x, e.pos.z - s.z) - yaw; if (abs(atan2(sin(q), cos(q))) > 0.09) continue; } l.push(e); g.sound.blip?.(900 + l.length * 70, 0.05, 0.07, 'square', 0); } }
      else if (!down && l.length) { this.cd = 0.55; fire(); const each = dps * 1.5 / max(3, l.length); l.forEach((e, i) => g.shoot(new THREE.Vector3(s.x, 1.1, s.z), new THREE.Vector3(sin(yaw + (i - l.length / 2) * 0.35), 0.8, cos(yaw + (i - l.length / 2) * 0.35)).multiplyScalar(8), each, 'player', 0xff8a3a, 3, { homing: e, splash: st.splash, ricochet: true })); l.length = 0; g.sound.noise?.(0.4, 0.12, 700); if (v) v.kick = 1; }
    } else if (s.type === 'arc') {
      if (down && this.cd <= 0) { let e = null, bd = v ? 0.35 : 2.6; for (const o of g.foesIn(s.x, s.z, R)) { if (!g.targetable(o, s, R)) continue; let q; if (v) { const a = atan2(o.pos.x - s.x, o.pos.z - s.z) - yaw; q = abs(atan2(sin(a), cos(a))); } else q = hypot(o.pos.x - ax, o.pos.z - az); if (q < bd) { bd = q; e = o; } }
        this.cd = 0.2; if (e) { fire(); const l = [e], n = 6 + 2 * (s.fu || 0); let cur = e; while (l.length < n) { let nx = null, nd = 2.9; for (const o of g.foesIn(cur.pos.x, cur.pos.z, 2.9)) { const q = hypot(o.pos.x - cur.pos.x, o.pos.z - cur.pos.z); if (q < nd && !l.includes(o) && g.alive(o)) { nd = q; nx = o; } } if (!nx) break; l.push(nx); cur = nx; } g.lightning([new THREE.Vector3(s.x, v ? v.eyeY - 0.4 : 1.2, s.z), ...l.map(o => new THREE.Vector3(o.pos.x, 0.5, o.pos.z))], c, 1.4); for (const o of l) { g.chillHit(o, 0.6, s, 0.3); this.hit(o, dps * 0.2 * 0.6); } g.sound.zap?.(); if (v) v.kick = 0.4; } }
    } else if (s.type === 'flame') {
      if (heatUp(0.1, 0.4)) { fire(); const L = R - 0.6; for (let i = 0; i < 2; i++) { const a = yaw + (Math.random() - 0.5) * 0.8, q = 0.8 + Math.random() * L; g.burst(s.x + sin(a) * q, 0.4 + Math.random() * 0.5, s.z + cos(a) * q, Math.random() < 0.4 ? 0xffd24a : 0xff6a20, 3, 1.8); } if ((this.tk -= dt) <= 0) { this.tk = 0.1; for (const e of g.foesIn(s.x, s.z, L + 0.4)) { const a = atan2(e.pos.x - s.x, e.pos.z - s.z) - yaw; if (g.targetable(e, s, L + 0.4) && abs(atan2(sin(a), cos(a))) < 0.55) this.hit(e, dps * 0.075); } if (Math.random() < 0.4) g.sound.noise?.(0.12, 0.05, 500); } }
    }
  }
  line(L, w) { const g = this.g, s = this.s, dx = sin(s.aim), dz = cos(s.aim), out = []; for (const e of g.enemies) { if (!g.targetable(e, s, L)) continue; const x = e.pos.x - s.x, z = e.pos.z - s.z, f = x * dx + z * dz; if (f > 0 && f < L && abs(x * dz - z * dx) < w + (e.def.radius || 0.3) * (e.scale || 1) * 0.8) { e.lineAt = f; out.push(e); } } return out.sort((a, b) => a.lineAt - b.lineAt); }
  // Once per picture: the sight on the floor and the bar.
  draw() {
    const s = this.s, g = this.g; if (!s) return; const v = g.helmet?.on, r = this.ring, st = g.statsNow(s), k = s.type === 'mortar' ? st.splash * 1.35 : s.type === 'rocket' ? 1.5 : s.type === 'arc' ? 0.9 : 0.42, pulse = this.down ? 0.86 : 1; r.visible = !v || s.type === 'mortar'; r.position.set(this.aim.x, 0.12, this.aim.z); r.scale.setScalar(k * pulse);
    this.locks.forEach((m, i) => { const e = this.marks[i]; m.visible = Boolean(e); if (e) { m.position.set(e.pos.x, 0.15, e.pos.z); m.scale.setScalar(0.6 + 0.08 * sin(g.animT * 14)); } });
    const u = this.u ||= this.el.querySelector('u'), q = Math.round((this.jam > 0 ? 1 : s.type === 'rail' ? min(1, this.ch) : s.type === 'rocket' ? this.marks.length / (6 + (s.fu || 0) * 2) : s.type === 'mortar' ? 1 - this.cd / 0.7 : this.heat) * 50) * 2, hot = this.jam > 0 ? 'jam' : s.type === 'rail' && this.ch >= 1 && this.ch < 1.26 ? 'now' : ''; if (u && (q !== this.q || hot !== this.hot)) { this.q = q; this.hot = hot; u.style.width = `${q}%`; this.el.dataset.hot = hot; }
  }
  // First person: its own barrels in front of you instead of the rifle.
  hold(h) {
    const s = this.s; if (!this.mount || this.mount.of !== s) { this.unmount(); const g = V.structure(s.type, s.lvl), head = g.userData.parts.head || g, m = new THREE.Group(); head.removeFromParent(); head.position.set(0, 0, 0); head.rotation.set(0, PI, 0); head.scale.setScalar(s.type === 'arc' ? 0.5 : 0.62); m.add(head); m.of = s; this.mount = m; h.weapon.add(m); }
    this.mount.position.set(0, s.type === 'mortar' ? -0.62 : -0.5, -0.72 + h.kick * 0.06 + (this.ch || 0) * 0.03); this.mount.rotation.set(-h.kick * 0.03, 0, Math.random() * 0.004 * (this.spin || 0)); h.gun.visible = false;
  }
  unmount() { const m = this.mount, h = this.g.helmet; if (m) { m.removeFromParent(); this.mount = null; } if (h?.gun) h.gun.visible = true; }
}
