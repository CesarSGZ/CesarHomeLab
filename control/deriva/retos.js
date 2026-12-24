// DERIVA: what keeps a wave alive between two bosses.
//   Challenges: one small one per wave (M.challengeFor). Several in a row pay more each time; every five, a capsule with a present falls.
//   The last charge (M.CHARGE): when nobody else is coming and few are left, they all run for the reactor at once, instead of a minute and a half hunting them down.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { fmt } from './cifras.js';

const { max, min, hypot, sin, PI } = Math, YOURS = new Set(['player', 'grenade', 'orbital', 'nova', 'giant', 'ball']);
const runs = e => e.state !== 'approach' && !(e.def.boss || e.def.static || e.def.frigate || e.def.sentry || e.def.solo || e.def.spRole || e.def.rooted || e.def.eater || e.def.driven || e.spBoss || e.def.freak || e.champ);

export class Retos {
  constructor(g) {
    this.g = g; this.c = null; this.cap = null; this.rush = null; this.el = document.createElement('div'); this.el.className = 'dv-reto'; this.el.hidden = true; (g.stage.querySelector?.('.dv-tl') || g.stage).appendChild(this.el);
  }
  dead() { let n = 0; for (const s of this.g.structures) if (s.dead) n++; return n; }
  start(n) {
    const g = this.g; if (this.cap) this.open(); this.rush = null; this.spawnedAt = 0; this.c = g.mission ? null : M.challengeFor(n, g.save, g.schedule); this.state = 'live'; this.mine = 0; this.times = []; this.best = 0; this.used = 0; this.t = 0; this.lost = 0; this.had = this.dead(); this.sig = ''; this.hideT = 0; this.show();
  }
  killed(e, source) {
    if (YOURS.has(source)) this.mine++; if (!this.c || this.state !== 'live') return; const now = this.g.waveT;
    if (this.c.id === 'racha') { const l = this.times; l.push(now); while (l.length && now - l[0] > 5) l.shift(); this.best = max(this.best, l.length); if (l.length >= this.c.k) this.done(); } else if (this.c.id === 'mano' && this.mine >= this.c.k) this.done();
  }
  used1() { this.used++; if (this.c?.id === 'manos') this.lose(); }
  done() { if (this.state !== 'live') return; this.state = 'ok'; this.g.sound.blip?.(880, 0.25, 0.1, 'triangle', 0.5); this.show(); }
  lose() { if (this.state !== 'live') return; this.state = 'no'; this.show(); }
  tick(dt) {
    const g = this.g; this.capsule(dt); if (this.hideT > 0 && (this.hideT -= dt) <= 0) { this.el.hidden = true; } if (g.phase !== 'wave') return; if ((this.t -= dt) > 0) return; this.t = 0.25; this.lastCharge();
    const c = this.c; if (!c || this.state !== 'live') return; const w = g.waveStats;
    if ((c.id === 'limpio' && w.coreHit) || (c.id === 'compuertas' && w.hatchLost) || (c.id === 'rapido' && g.waveT > c.k) || (c.id === 'pie' && (g.bb?.deaths || 0) > 0)) this.lose();
    else if (c.id === 'entero') { this.lost = max(this.lost, this.dead() - this.had); if (this.lost > c.k) this.lose(); } else if (c.id === 'lejos') { for (const e of g.enemies) if (e.state === 'inside' && e.hp > 0 && !e.def.freak && g.coreDistance(e.pos) < 6.5) { this.lose(); break; } } this.show();
  }
  // At the end of a wave you won: what it pays.
  won(n) {
    const g = this.g, s = g.save, c = this.c; this.rush = null; if (!c) return; if (this.state === 'live' && !['mano', 'racha'].includes(c.id)) this.state = 'ok'; const r = s.reto ||= { s: 0, best: 0, won: 0 };
    if (this.state !== 'ok') { if (r.s > 1) g.after(3, () => g.toast(`Reto fallado: pierdes la racha de ${r.was}.`)); r.was = r.s; r.s = 0; this.state = 'no'; this.show(); this.hideT = 5; this.c = null; return; }
    r.s++; r.won++; r.best = max(r.best, r.s); const pay = M.challengePay(n, s, r.s); s.shards += pay; this.paid = pay; this.show(); this.hideT = 7; this.c = null; g.unlock('reto1'); if (r.s >= 10) g.unlock('reto10'); if (r.s >= 25) g.unlock('reto25');
    if (r.s % M.CAPSULE_EVERY === 0) g.after(2.2, () => this.drop());
  }
  failed() { const r = this.g.save.reto; if (r) r.s = 0; this.stop(); }
  stop() { this.c = null; this.rush = null; this.el.hidden = true; }
  show() {
    const c = this.c, el = this.el, g = this.g; if (!c) { el.hidden = true; return; } const s = this.state, streak = g.save.reto?.s || 0;
    const left = c.id === 'rapido' ? `${max(0, Math.ceil(c.k - g.waveT))} s` : c.id === 'mano' ? `${min(this.mine, c.k)}/${c.k}` : c.id === 'racha' ? `${this.times.length}/${c.k}` : c.id === 'entero' ? `${this.lost}/${c.k}` : '';
    const html = s === 'ok' ? `<b>¡Reto cumplido!</b><span>${this.paid && g.phase !== 'wave' ? `Racha ${streak} · +${fmt(this.paid)} esquirlas` : c.name}</span>` : s === 'no' ? `<b>Reto fallado</b><span>${c.name}</span>` : `<b>${c.name}</b><i>${left}</i><span>${c.text}</span>${streak ? `<em>Racha ${streak}</em>` : ''}`;
    if (html !== this.sig) { this.sig = html; el.innerHTML = html; el.dataset.state = s; } el.hidden = false;
  }
  // ---------------- The last charge ----------------
  lastCharge() {
    const g = this.g; if (g.mission || g.spawnIdx < g.schedule.length || g.spRun || !M.isOpen(g.save, 'carga', g.save.wave + 1)) { this.quiet = 0; return; }
    if (this.rush) { for (const e of g.enemies) if (!e.rush && runs(e)) this.unleash(e); return; }
    this.quiet = (this.quiet || 0) + 0.25; if (this.quiet < M.CHARGE.wait) return; let n = 0; for (const e of g.enemies) if (runs(e)) n++; else if (e.def.boss) return; if (!n || (n > min(M.CHARGE.cap, max(6, g.schedule.length * M.CHARGE.share)) && this.quiet < M.CHARGE.late)) return;
    this.rush = { n, at: g.waveT }; for (const e of g.enemies) if (runs(e)) this.unleash(e); if (n < 4) return; g.note?.(`Última carga: ${n} a la carrera`); g.sound.setTension?.(1); g.sound.alarm?.(); g.vignette?.('255,60,20', 0.5); g.shake = max(g.shake || 0, 0.25);
    g.banner(`¡ÚLTIMA CARGA!`, `Los ${n} que quedan se lanzan a la vez a por el reactor`, 'boss');
  }
// Whoever is hammering at a hatch forces it open and slips in, and each one runs as fast as it needs to get there in about M.CHARGE.secs: they arrive together.
  unleash(e) {
    const g = this.g, h = e.state === 'door' && e.hatch; e.rush = true; e.target = null; e.slow = 0; e.popT = 0.35; if (h) { if (!h.forced || g.waveT - h.forced > 3) { h.forced = g.waveT; g.damageHatch(h, h.maxHp * 0.12); g.ringFx(e.pos.x, 0.3, e.pos.z, 0xff5a2a, 2.2, 0.6); g.debris(e.pos.x, 0.8, e.pos.z, 0x8a96a6, 10, 4); } e.state = 'entering'; e.through = false; }
    const f = e.def.air ? g.airField : g.groundField, d = f?.get(M.tileKey(Math.round(e.pos.x), Math.round(e.pos.z))) ?? hypot(e.pos.x, e.pos.z) * 1.3, now = e.def.speed * e.speedK || 1; e.speedK *= max(M.CHARGE.speed, min(M.CHARGE.top / now, d / M.CHARGE.secs / now)); if (g.inView?.(e.pos.x, e.pos.z, 1)) { g.burst(e.pos.x, 0.8, e.pos.z, 0xff5a2a, 6, 2.4); g.ringFx(e.pos.x, 0.12, e.pos.z, 0xff5a2a, 1.2, 0.5); }
  }
  // ---------------- The capsule ----------------
  drop() {
    const g = this.g; if (this.cap || g.phase !== 'build' || g.mission) return; const taken = new Set(g.structures.map(s => M.tileKey(s.x, s.z))), t = M.freeTileNear(g.saveLike(), 0, 4, taken) || { x: 0, z: 4 };
    const m = new THREE.Group(), gold = V.mat(0xd9a530), dark = V.mat(0x3a3020), glow = V.glowMat(0xffe08a), add = (geo, mt, y, s) => { const o = new THREE.Mesh(geo, mt); o.position.y = y; o.scale.set(...s); m.add(o); return o; }, G = V.geom;
    add(G('CylinderGeometry', 0.5, 0.5, 1, 10), gold, 0.7, [0.8, 0.8, 0.8]); add(G('ConeGeometry', 0.5, 1, 10), gold, 1.35, [0.8, 0.5, 0.8]); add(G('CylinderGeometry', 0.5, 0.5, 1, 10), glow, 0.7, [0.84, 0.1, 0.84]); add(G('CylinderGeometry', 0.5, 0.5, 1, 10), glow, 0.42, [0.84, 0.05, 0.84]); for (let i = 0; i < 3; i++) { const f = add(G('BoxGeometry', 1, 1, 1), dark, 0.25, [0.08, 0.5, 0.3]); f.position.x = sin(i * 2.094) * 0.42; f.position.z = Math.cos(i * 2.094) * 0.42; f.rotation.y = i * 2.094; }
    m.position.set(t.x, 16, t.z); g.scene.add(m); this.cap = { m, x: t.x, z: t.z, y: 16, v: 0, t: 0 }; g.toast('Cinco retos seguidos: cae una cápsula junto al reactor. Tócala para abrirla.'); g.sound.blip?.(520, 0.6, 0.08, 'sine', -0.6);
  }
  capsule(dt) {
    const c = this.cap, g = this.g; if (!c) return; c.t += dt; if (c.y > 0) { c.v += dt * 16; c.y = max(0, c.y - c.v * dt); c.m.position.y = c.y; if (c.y <= 0) { g.explosionFx(c.x, c.z, 1.4, 0xffd24a, 0.6); g.shake = max(g.shake || 0, 0.3); g.debris(c.x, 0.3, c.z, 0x8a96a6, 14, 4); } return; }
    c.m.rotation.y = c.t * 0.8; c.m.position.y = 0.06 + sin(c.t * 3) * 0.05; if (Math.random() < dt * 5) g.burst(c.x, 1.4, c.z, 0xffe08a, 1, 0.8); const p = g.player; if (!p.dead && hypot(p.pos.x - c.x, p.pos.z - c.z) < 1.2) this.open();
  }
  tapped(x, z) { const c = this.cap; if (!c || c.y > 0 || hypot(x - c.x, z - c.z) > 1.1) return false; this.open(); return true; }
  open() {
    const c = this.cap, g = this.g; if (!c) return; this.cap = null; g.scene.remove(c.m); const r = M.openCapsule(g.save, g.structures); for (const s of r.ups || []) { s.lvl++; s.stc = null; g.refit(s); g.ringFx(s.x, 0.2, s.z, 0xffd24a, 2, 0.7); }
    if (r.fix) { for (const x of [...g.structures]) if (!x.dead) x.hp = x.maxHp; for (const h of g.hatches.values()) if (!h.broken) h.hp = h.maxHp; g.coreHp = g.coreMax; } g.boostSig = null; W.sunburst(g, c.x, c.z, { color: 0xffd24a, size: 11 }); g.explosionFx(c.x, c.z, 1, 0xffe08a, 0.5); g.sound.stinger?.('victory'); g.updateHud(true); g.persist(); g.toast(`Cápsula: ${r.text}`);
  }
}
