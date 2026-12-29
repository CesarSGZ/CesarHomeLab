// ANIQUILACIÓN PLANETARIA: everything that goes from one place to another and what happens when it is a moon. Ships and pods crossing between worlds, soldiers who go
// up a beam into their transport and come down again, the blow that breaks a planet, and where each Comandante is. Only for the eyes; `w` is the game in orbital.js.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';
import { skyAt, fallAt } from './orbital-world.js';
import { CRACK } from './orbital-break.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => k * k * (3 - 2 * k), hex = c => `#${c.toString(16).padStart(6, '0')}`, rand = (a, b) => a + Math.random() * (b - a);
export function star(c, x, y, r, fill, edge = '#fff', wide = 2) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = wide + 2.5; c.strokeStyle = '#05080f'; c.stroke(); c.lineWidth = wide; c.strokeStyle = edge; c.stroke(); if (fill) { c.fillStyle = fill; c.fill(); } }

export class Trips {
  constructor(w, orbit) { this.w = w; this.orbit = orbit; this.crew = []; this.down = new Map(); this.busy = new Map(); this.low = new Set(); this.pulses = []; this.blows = []; this.shown = new Set(); this.told = new Set(); this.caps = new Map(); this.t = 0; this.sign = ''; }
  // ---------------- From one world to another ----------------
  // Where something under way is at k (0 to 1): it leaves straight up, comes down straight, and goes round the worlds, never through them. From the middle of the world in view.
  path(e, k, out = V3()) {
    const S = this.w.S, w = this.w, q = e.tr, a = w.place(q.from, V3()), b = w.place(q.to, V3()), Ra = S.bodies[q.from].R, Rb = S.bodies[q.to].R, ha = q.pod ? 1 : this.orbit(Ra), hb = q.pod ? 0.6 : this.orbit(Rb), A = w.at(q.from, e, Ra + ha), B = w.at(q.to, q, Rb + hb), n = A.clone().sub(a).normalize(), m = B.clone().sub(b).normalize(), L = A.distanceTo(B), z = 1 - k;
    out.set(0, 0, 0).addScaledVector(A, z * z * z + 3 * z * z * k).addScaledVector(n, 3 * z * z * k * Math.min(L * 0.5, Ra * 1.7 + 20)).addScaledVector(B, k * k * k + 3 * z * k * k).addScaledVector(m, 3 * z * k * k * Math.min(L * 0.5, Rb * 1.7 + 20));
    for (const [c, r] of [[a, Ra + ha * 0.9], [b, Rb + hb * 0.9]]) { const d = out.distanceTo(c); if (d < r) out.sub(c).multiplyScalar(r / Math.max(0.01, d)).add(c); } return out;
  }
  how(e) { const x = clamp(1 - (e.tr.t - (this.w.alpha ?? 1) * O.TICK) / e.tr.T, 0, 1), T = e.tr.T || (e.tr.pod ? O.POD : O.TRANSIT), y = e.tr.T ? x : clamp(1 - (e.tr.t - (this.w.alpha ?? 1) * O.TICK) / T, 0, 1); return e.tr.pod ? y * 0.45 + soft(y) * 0.55 : soft(y); }
  // put: how the game draws a piece (see draw in orbital.js).
  draw(put, colour, dt) {
    const w = this.w, S = w.S, fx = w.fx, sys = w.view.sys, eye = w.cam.position.clone().sub(w.sky), p = V3(), q = V3(), d = V3(), up = V3(), side = V3(); let n = 0;
    for (const e of S.ents) {
      if (!e.tr || e.hp <= 0 || !w.see(e) || S.bodies[e.tr.to].dead) continue; const U = O.UNITS[e.k], big = U.big || 1, k = this.how(e), c = colour(e); this.path(e, k, p); this.path(e, Math.max(0, k - 0.012), q); d.copy(p).sub(q); if (d.lengthSq() < 1e-6) { this.path(e, 0.02, d).sub(p); } d.normalize(); up.set(e.x, e.y, e.z).lerp(q.set(e.tr.x, e.tr.y, e.tr.z), k); if (Math.abs(up.clone().normalize().dot(d)) > 0.97) up.addScaledVector(side.set(d.y, d.z, d.x), 0.5); up.normalize();
      // They go in formation, each in its place, and close up to arrive.
      side.crossVectors(d, up).normalize(); const far = p.distanceTo(eye), s = sys ? Math.max(1, far * 0.012 / big) : 1, open = Math.sin(k * Math.PI) * (sys ? far * 0.012 : 2.2 * big); p.addScaledVector(side, (e.i % 5 - 2) * open).addScaledVector(up, (Math.floor(e.i / 5) % 3 - 1) * open * 0.7);
      put(e.k, false, p, up, d, s, s, 0, c, sys ? 0.35 : 0.06, e.i, 0); const z = 0.5 * big * s, a = p.clone().addScaledVector(d, -z), L = (e.tr.pod ? 9 : 5) * big * (0.35 + Math.sin(k * Math.PI)) * (0.9 + Math.random() * 0.2) * s * (sys ? 0.6 : 1), th = sys ? 0.4 : 1;
      const hot = e.tr.pod ? 0xffa050 : 0x5fb8ff; fx.line(a.clone().addScaledVector(d, -L), a, 0.24 * big * s * th, hot, 1.7); fx.line(a.clone().addScaledVector(d, -L * 0.45), a, 0.12 * big * s * th, 0xffffff, sys ? 1.2 : 2.4); fx.dot(a, Math.max(0.6 * big * s, far * 0.0055), hot, 1.3);
      if (!sys && far < 260 && n++ < 40 && Math.random() < dt * 22) fx.add(a, e.tr.pod ? 0xffb070 : 0x9fd8ff, 1.1, { v: d.clone().multiplyScalar(-2), s0: 0.22 * big, s1: 0.8 * big, k: 0.42, kind: 1, solid: 0.3 });
      // A pod comes in burning.
      if (e.tr.pod && k > 0.86) { const f = (k - 0.86) / 0.14; fx.dot(p, 2.6 * big * f * s, 0xff8a3a, 2); fx.line(p.clone().addScaledVector(d, -16 * f * s), p, 0.7 * big * s, 0xff6a20, 1.8 * f); }
    }
    this.board(put, dt);
  }
  // ---------------- Up and down from a transport ----------------
  // A transport comes down when somebody is on the way to it, while they board and when it is about to leave them.
  height(e, R, g) { return this.low.has(e.i) || (this.busy.get(e.i) || 0) > this.w.time ? Math.max(g, 0) + 1.25 * (O.UNITS[e.k].big || 1) : null; }
  // How much higher than its place somebody who is being let down still is.
  drop(e, h, R, dt) {
    const q = this.down.get(e.i); if (!q) return 0; q.t += dt; const ship = this.w.pose.get(q.ship), r = ship?.b === e.b ? ship.r - R : 8, k = clamp(q.t / q.T, 0, 1), up = Math.max(0, r - h - 0.4) * (1 - soft(k)); if (k >= 1) { this.down.delete(e.i); return 0; }
    if (ship?.at && ship.b === e.b && q.t > 0) { const n = V3(e.x, e.y, e.z).normalize(), a = n.clone().multiplyScalar(R + h + up + 0.3); this.beam(ship.at, n.multiplyScalar(R + h), a, 0xffd890); } return up;
  }
  beam(ship, ground, body, color) { const fx = this.w.fx, k = 0.8 + Math.random() * 0.25; fx.line(ground, ship, 0.75, color, 0.32 * k); fx.line(ground, ship, 0.28, 0xffffff, 0.4 * k); fx.dot(ground, 1.5, color, 0.7 * k); fx.dot(body, 0.95, color, 0.9 * k); }
  board(put, dt) {
    const w = this.w; this.crew = this.crew.filter(q => q.t < q.T && q.b === w.view.b); for (const q of this.crew) {
      // They wait on the ground until the ship is down, run to it and jump in, one after another.
      const ship = w.pose.get(q.ship), R = w.S.bodies[q.b].R; if (!ship?.at || ship.b !== q.b) { q.t += dt; continue; } this.busy.set(q.ship, Math.max(this.busy.get(q.ship) || 0, w.time + 0.8)); const up = q.at.clone().normalize(), high = ship.at.length() - q.at.length(), big = O.UNITS[q.k].big || 1; q.wait = (q.wait || 0) + dt; if (q.t > 0 || high < 3.4 || q.wait > 4) q.t += dt; const k = clamp(q.t / q.T, 0, 1), run = clamp(k / 0.6, 0, 1), hop = clamp((k - 0.6) / 0.4, 0, 1), foot = ship.at.clone().setLength(q.at.length()), way = foot.clone().sub(q.at), L = way.length(), edge = foot.clone().addScaledVector(way.clone().normalize(), -Math.min(L, 1.5)), a = q.at.clone().lerp(edge, run).setLength(q.at.length()); if (hop) a.lerp(ship.at, hop).addScaledVector(up, 0.9 * Math.sin(Math.PI * hop)); if (L > 0.05 && k > 0) q.d.lerp(way.normalize(), 1 - Math.exp(-dt * 8)).normalize();
      const s = 1 - 0.7 * clamp((hop - 0.55) / 0.45, 0, 1); put(q.k, false, a, up, q.d, s, s, 0, q.c, 0.3 * hop, q.t * 11, k > 0 && !hop ? 1 : 0, 0); if (high < 5) { w.fx.dot(ship.at.clone().addScaledVector(up, -0.5), 1.4, 0xffd890, 0.7); if (run < 1 && k > 0 && Math.random() < dt * 14) w.fx.dust(a, up, 0.35 * big, w.worlds[q.b].look.sand, 1); } if (k > 0.93 && !q.in) { q.in = true; w.fx.flash(ship.at, 1.6, 0x9ff0ff, 0.22, 1.6); if (R && w.view.d < 90 && w.time - (this.blipT || 0) > 0.1) { this.blipT = w.time; w.g.sound.blip(620, 0.09, 0.03, 'sine'); } } }
  }
  event(e) {
    const w = this.w; if (e.k === 'aboard') { this.busy.set(e.to, w.time + 1.9); const st = w.pose.get(e.i); if (st?.at && e.b === w.view.b && this.crew.length < 40) this.crew.push({ k: e.t, b: e.b, at: st.at.clone(), d: st.d.clone(), ship: e.to, c: O.COLORS[O.sideOf(w.S, e.s).color], t: 0, T: 0.95 + 0.12 * (this.crew.filter(q => q.ship === e.to).length % 5) }); }
    else if (e.k === 'ashore') { this.busy.set(e.from, w.time + 3.2); this.down.set(e.i, { ship: e.from, t: -0.5 - 0.16 * e.n, T: 1.2 }); }
    // Through a portal nothing is seen on the way: a flash runs from one to the other in the view of the system.
    else if (e.k === 'warp') { if (this.gate && this.gate.b !== e.b) { const p = this.pulses.find(q => q.a === this.gate.b && q.b === e.b && w.time - q.T < 0.25); if (p) p.n++; else if (this.pulses.length < 24) this.pulses.push({ a: this.gate.b, b: e.b, T: w.time, n: 1 }); this.gate = null; } else this.gate = e; }
  }
  // ---------------- The blow ----------------
  // m has just fallen on t and breaks it.
  strike(m, t, hit) {
    const w = this.w, n = V3(hit[1], hit[2], hit[3]).normalize(), b = w.S.bodies[t]; this.blows.push({ b: t, n, r: w.S.bodies[m].R, t: 0, open: false }); w.worlds[t].struck({ x: n.x, y: n.y, z: n.z }, w.S.bodies[m].R * 1.5);
    const fx = w.fx, r = w.S.bodies[m].R, p = this.at(t).addScaledVector(n, b.R), rich = fx.max > 2000 ? 1 : 0.4, u = V3().crossVectors(n, Math.abs(n.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0)).normalize(), v = V3().crossVectors(n, u);
    w.light.flash = Math.max(w.light.flash, w.view.b === t || w.view.sys ? 0.34 : 0.15); fx.flash(p, r * 3.6, 0xffe2b8, 0.8, 1.7); fx.flash(p, r * 2, 0xff9a48, 2.2, 1.5);
    if (w.view.b === t && !w.view.sys) { w.nukes.blast(t, p, r * 1.7, 0x8a7060, 8); w.shake = Math.max(w.shake, 4); w.g.sound.noise(7, 0.4, 55, 0.35); w.g.sound.noise(3, 0.26, 190, 0.5); }
    // A crown of molten rock, thrown up and out, and behind it the slow smoke.
    for (let i = 0; i < 190 * rich; i++) { const a = Math.random() * 6.2832, s = rand(0.35, 1.25), d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), vel = d.clone().multiplyScalar(r * 1.5 * s).addScaledVector(n, r * rand(0.7, 2.6) * s); fx.add(p.clone().addScaledVector(d, r * 0.7), i % 3 ? 0xff8a30 : 0xffe0a0, rand(1.8, 4.2), { v: vel, up: n, grav: r * 0.32, drag: 0.22, s0: r * rand(0.012, 0.035), s1: r * 0.008, k: 3.2, kind: 2, len: 0.16 }); }
    for (let i = 0; i < 90 * rich; i++) { const a = Math.random() * 6.2832, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), s = rand(0.3, 1.1), hot = i % 3 !== 0; fx.add(p.clone().addScaledVector(d, r * 0.6 * s), hot ? (i % 2 ? 0xff6a1c : 0xffb040) : 0x2a201c, rand(2, hot ? 3.6 : 6.5), { v: d.multiplyScalar(r * 0.95 * s).addScaledVector(n, r * rand(0.25, 1.1)), up: n, grav: r * 0.1, drag: 0.55, s0: r * 0.24, s1: r * rand(0.55, 1), k: hot ? 2 : 0.6, solid: hot ? 0.25 : 1, kind: 1 }); }
  }
  at(i) { return this.w.place(i, V3()); }
  tick(dt) {
    const w = this.w, S = w.S, fx = w.fx; w.view.sys && (this.cine = null);
    // While it cracks, fire comes out along the way; then it opens, and all that was inside comes out at once.
    this.blows = this.blows.filter(q => (q.t += dt) < CRACK + 7); for (const q of this.blows) {
      const b = S.bodies[q.b], c = this.at(q.b), rich = fx.max > 2000 ? 1 : 0.4; if (q.t < CRACK) { const front = q.t / CRACK * 3.0; for (let i = 0; i < 3; i++) { if (Math.random() > dt * 34 * rich) continue; const d = V3().randomDirection(), a = Math.acos(clamp(d.dot(q.n), -1, 1)); if (a > front) continue; const p = c.clone().addScaledVector(d, b.R * 1.005); fx.fire(p, d, b.R * rand(0.04, 0.1), 3); fx.sparks(p, d, 0xffb060, 4, b.R * 0.3, 1.1); fx.flash(p, b.R * 0.2, 0xffc070, 0.25, 1.8); } if (w.view.b === q.b) w.shake = Math.max(w.shake, 0.35 + q.t * 0.4); }
      else if (!q.open) { q.open = true; if (w.view.b === q.b || w.view.sys) w.light.flash = 0.3; fx.flash(c, b.R * 2.3, 0xffcf98, 1.1, 1.3); for (let i = 0; i < 330 * rich; i++) { const d = V3().randomDirection().addScaledVector(q.n, 0.35).normalize(), s = rand(0.25, 1.15); fx.add(c.clone().addScaledVector(d, b.R * rand(0.5, 1)), i % 4 ? 0xff7a26 : 0xffe6b0, rand(2.2, 6.4), { v: d.clone().multiplyScalar(b.R * s), up: d, drag: 0.12, s0: b.R * rand(0.006, 0.02), s1: b.R * 0.004, k: 3, kind: 2, len: 0.2 }); } for (let i = 0; i < 70 * rich; i++) { const d = V3().randomDirection(); fx.add(c.clone().addScaledVector(d, b.R * 0.7), i % 2 ? 0xff5a18 : 0x3a2620, rand(3, 7), { v: d.multiplyScalar(b.R * rand(0.15, 0.5)), drag: 0.3, s0: b.R * 0.18, s1: b.R * rand(0.4, 0.75), k: i % 2 ? 0.9 : 0.4, solid: i % 2 ? 0.2 : 0.8, kind: 1 }); } }
    }
    // A moon about to arrive: whoever is there sees it from a good place; whoever is not, is told and can go with one key.
    S.bodies.forEach((m, i) => {
      const z = m.smash; if (!z) { this.shown.delete(i); this.told.delete(i); return; } if (z.o || m.dead) return; const t = S.bodies[z.t], there = !w.view.sys && (w.view.b === z.t || w.view.b === i), n = V3(z.x, z.y, z.z).normalize();
      if (z.left < 11 && !this.told.has(i)) { this.told.add(i); if (!there) w.alert(`${m.name} choca contra ${t.name} en 10 segundos. Pulsa L para verlo.`, 'bad', { b: z.t, ...this.seat(n), d: this.back(m, t) }); }
      if (z.left < 5.6 && there && !this.shown.has(i) && O.breaks(m, t)) { this.shown.add(i); if (w.view.b !== z.t) w.look(z.t); w.glide = null; this.cine = { p: V3().copy(this.seat(n)), n, d: this.back(m, t), t: 0 }; }
    });
    const blow = !w.view.sys && [...this.shown].some(i => !S.bodies[i].dead); if (blow !== this.blow) { this.blow = blow; w.el.classList.toggle('is-blow', blow); }
    // The player has the camera back as soon as it is in place, or sooner if they touch it.
    const c = this.cine, v = w.view; if (c) { c.t += dt; const k = 1 - Math.exp(-dt * 3.2); v.p.lerp(c.p, k).normalize(); v.up.lerp(V3().crossVectors(c.p, c.n).normalize().multiplyScalar(w.w < w.h ? 0.25 : 0.9).add(c.n).normalize(), k); v.up.addScaledVector(v.p, -v.up.dot(v.p)).normalize(); v.want = c.d; if (c.t > 2 || w.drag || ['w', 'a', 's', 'd'].some(q => w.keys?.has(q))) this.cine = null; }
    if ((this.t -= dt) <= 0) { this.t = 0.25; this.look(); }
  }
  back(m, t) { return (t.R * 3.9 + m.R * 3) * (this.w.w < this.w.h ? 1.5 : 1); }
  // From where the blow is seen best: with the place on the edge of the world and the moon coming in from above.
  seat(n) { const a = V3().crossVectors(n, Math.abs(n.y) < 0.8 ? V3(0, 1, 0) : V3(1, 0, 0)).normalize(), p = a.multiplyScalar(0.86).addScaledVector(n, 0.42).normalize(); return { x: p.x, y: p.y, z: p.z }; }
  look() {
    const w = this.w, S = w.S; this.low.clear(); for (const e of S.ents) { const o = e.q?.[0]; if (!o || e.hp <= 0 || e.tr) continue; const R = S.bodies[e.b].R; if (o.o === 'ld') { const t = O.byId(S, o.t); if (t && t.b === e.b && O.chord(e, t) * R < 26) this.low.add(t.i); } else if (e.in?.length && o.o === 'mv' && o.b === e.b && e.q.length === 1 && O.chord(e, o) * R < 13) this.low.add(e.i); }
    for (const [i, T] of this.busy) if (T < w.time) this.busy.delete(i); for (const i of this.down.keys()) if (!O.byId(S, i)) this.down.delete(i); this.pulses = this.pulses.filter(q => w.time - q.T < 1.4);
    // Each Comandante: where it is, or where it was seen last.
    for (const s of S.sides) { if (s.wild) continue; if (!s.alive) { this.caps.delete(s.i); continue; } const e = S.ents.find(q => q.s === s.i && q.hp > 0 && (q.k === 'capitana' || q.in?.some(z => z[0] === 'capitana'))), was = this.caps.get(s.i); if (e && w.see(e)) this.caps.set(s.i, { s: s.i, b: e.tr ? e.tr.to : e.b, x: e.tr ? e.tr.x : e.x, y: e.tr ? e.tr.y : e.y, z: e.tr ? e.tr.z : e.z, now: true, e: e.tr ? null : e.i }); else if (was) { was.now = false; was.e = null; if (S.bodies[was.b].dead || (w.worlds[was.b].seenNow?.[w.worlds[was.b].T.cell(was)])) this.caps.delete(s.i); } }
    const sign = [...this.caps.values()].map(q => `${q.s}${q.b}${q.now}`).join(); if (sign !== this.sign) { this.sign = sign; w.drawBodies(); }
  }
  // The stars of those who are in a world, for the list of worlds.
  stars(i) { return [...this.caps.values()].filter(q => q.b === i).map(q => { const s = this.w.S.sides[q.s]; return `<u class="ow-cap ${q.now ? '' : 'was'}" style="color:${hex(O.COLORS[s.color])}" title="${q.now ? 'Está aquí el Comandante de' : 'Aquí se vio por última vez el Comandante de'} ${s.name.replace(/[<>&"]/g, '')}">★</u>`; }).join(''); }
  // Over the world: the star and the name of each one, on top of everything.
  names(c) {
    const w = this.w, S = w.S, R = S.bodies[w.view.b].R; c.textAlign = 'center'; for (const q of this.caps.values()) { if (q.b !== w.view.b) continue; const e = q.e !== null && O.byId(S, q.e), at = e && w.pose.get(e.i)?.at, p = at ? at.clone().normalize() : V3(q.x, q.y, q.z).normalize(), r = at ? at.length() : R; if (e && w.pod?.hides(e)) continue; if (!w.facing(p, r)) continue; const s = w.project(p, r), far = w.view.d > 60, z = far ? 13 + 1.5 * Math.sin(w.time * 3) : 9, y = far ? s.y : s.y - clamp(900 / w.view.d, 8, 46) - 16, S1 = S.sides[q.s], col = hex(O.COLORS[S1.color]); if (s.x < -20 || s.y < -20 || s.x > w.w + 20 || s.y > w.h + 40) continue;
      c.globalAlpha = q.now ? 1 : 0.6; star(c, s.x, y, z, q.now ? col : null, q.now ? '#ffffff' : col, 1.6); c.font = '700 13px "Chakra Petch",sans-serif'; c.lineWidth = 3.5; c.strokeStyle = '#05080f'; const name = `${q.s === w.me ? 'Tú' : S1.name}${q.now ? '' : ' (visto aquí)'}`; c.strokeText(name, s.x, y - z - 6); c.fillStyle = col; c.fillText(name, s.x, y - z - 6); c.globalAlpha = 1; } c.lineWidth = 1;
  }
  // In the view of the system: who is on the way, how many and how long they have left; the portals; the way of each moon.
  wide(c, scr) {
    const w = this.w, S = w.S, groups = new Map(), v = V3(), draw = (n, f) => { c.beginPath(); for (let i = 0; i <= n; i++) { const q = scr(f(i / n)); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.stroke(); }; for (const e of S.ents) { if (!e.tr || e.hp <= 0 || !w.see(e)) continue; const id = `${e.tr.from}>${e.tr.to}|${e.s}|${e.tr.pod ? 1 : 0}`, g = groups.get(id); if (g) { g.n++; g.left = Math.max(g.left, e.tr.t); } else groups.set(id, { e, n: 1, left: e.tr.t }); }
    c.textAlign = 'center'; for (const { e, n, left } of groups.values()) { const col = hex(O.COLORS[O.sideOf(S, e.s).color]); c.strokeStyle = `${col}99`; c.lineWidth = 1.6; c.setLineDash([3, 7]); c.lineDashOffset = -w.time * 26; draw(28, k => this.path(e, k, v).add(w.sky)); c.setLineDash([]); const q = scr(this.path(e, this.how(e), v).add(w.sky)); c.font = '700 13px "Chakra Petch",sans-serif'; c.lineWidth = 3; c.strokeStyle = '#05080f'; const t = `${n > 1 ? `${n} unidades` : O.UNITS[e.k].name} · ${Math.ceil(left)} s`; c.strokeText(t, q.x, q.y - 18); c.fillStyle = col; c.fillText(t, q.x, q.y - 18); }
    for (const q of this.pulses) { const k = (w.time - q.T) / 1.1, a = skyAt(S, q.a, w.when()), b = skyAt(S, q.b, w.when()), f = z => v.copy(a).lerp(b, z).add(V3(0, Math.sin(z * Math.PI) * a.distanceTo(b) * 0.12, 0)); c.strokeStyle = `rgba(127,232,255,${clamp(1.2 - k, 0, 1) * 0.6})`; c.lineWidth = 2; draw(20, f); if (k < 1) { const s = scr(f(soft(k))); c.fillStyle = '#dffaff'; c.shadowColor = '#7fe8ff'; c.shadowBlur = 14; c.beginPath(); c.arc(s.x, s.y, 5, 0, 7); c.fill(); c.shadowBlur = 0; } }
    S.bodies.forEach((m, i) => { const z = m.smash; if (!z || m.dead) return; const x0 = fallAt(S, i, w.when()), now = scr(skyAt(S, i, w.when())), col = z.o ? '#7fc8ff' : '#ff7a5a'; c.strokeStyle = col; c.lineWidth = 2.4; c.setLineDash([10, 8]); c.lineDashOffset = -w.time * 40; draw(44, k => skyAt(S, i, w.when(), v, x0 + (1 - x0) * k)); c.setLineDash([]); c.font = '700 14px "Chakra Petch",sans-serif'; c.strokeStyle = '#05080f'; c.lineWidth = 3.5; const t = z.o ? `Cambia de órbita · ${Math.ceil(z.left)} s` : `Impacto en ${Math.ceil(z.left)} s`; c.strokeText(t, now.x, now.y - 26); c.fillStyle = col; c.fillText(t, now.x, now.y - 26); });
    for (const [i, x, y, r] of w.names) { const l = [...this.caps.values()].filter(q => q.b === i); l.forEach((q, n) => { const px = x + (n - (l.length - 1) / 2) * 24; c.globalAlpha = q.now ? 1 : 0.55; star(c, px, y - r - 14, 10, q.now ? hex(O.COLORS[S.sides[q.s].color]) : null, q.now ? '#fff' : hex(O.COLORS[S.sides[q.s].color]), 1.4); }); c.globalAlpha = 1; } c.lineWidth = 1;
  }
}
