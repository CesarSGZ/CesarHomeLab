// ÚLTIMA SEÑAL: what happens by day away from the walls (S.hap, one at a time) and what there is to discover (repeaters, obelisks, black boxes).
// These are methods of Sim. Everything about the event that is going on is in S.hap, with its moments in S.played, so whoever plays along knows it too.
import * as M from '../marea-model.js';
import { FLAT } from './island.js';

const { MOBS, WEAPONS } = M, hyp = Math.hypot, add = (o, k, n) => { o[k] = (o[k] || 0) + n; };
export const EVENTS = {
  // Between one and the next there is time to breathe; none starts when it is about to get dark.
  hapStep(dt) {
    const S = this.S, h = S.hap; if (S.phase !== 'day') { if (h) this.hapEnd(0); return; }
    if (!h && S.day === 1 && !S.n && S.isle === 1) return this.firstDay(); if (!h) { if (S.day < 2 || !this.alive.length || S.played < S.hapAt || S.nem?.on) return; const left = this.dayLen() - S.t; if (S.t < 25 || this.mobs.some(m => m.boss)) return; const l = Object.entries(M.HAPS).filter(([k, d]) => d.from <= S.day && d.secs + 20 < left && k !== S.hapLast); if (!l.length) return; let r = this.rnd() * l.reduce((s, [, d]) => s + d.w, 0), id = l[0][0]; for (const [k, d] of l) { r -= d.w; if (r < 0) { id = k; break; } } this.hapNew(id); return; }
    const t = S.played - h.at; this[`hap_${h.k}`](h, t, dt); if (S.hap === h && S.played > h.end) this.hapEnd(h.k === 'eclipse' ? (S.st.kills || 0) - h.k0 >= 3 : h.k === 'iones' ? h.list.filter(q => q[2]).length >= 3 : 0);
  },
  // The first day is told in order: somebody who comes too near while one still has bare hands, and then something falls from the sky with the first gun inside.
  firstDay() {
    const S = this.S, k = S.st.first || 0, p = this.alive[0]; if (!p || k > 1) return;
    if (k < 1) { if (S.t < 34) return; for (let i = 0; i < 24; i++) { const a = p.yaw + Math.PI + (this.rnd() - 0.5) * (1 + i * 0.12), r = 24 - i * 0.3, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (this.isle.h(x, z) < 1 || this.isle.slope(x, z) > 0.7) continue; const m = this.spawn('cangrejo', x, z, { camp: 'hunt' }); if (!m) return; m.hunt = p.uid; m.mad = 1; m.hp = m.mhp *= 0.7; S.st.first = 1; this.say('first', p.uid, m.id, Math.round(x), Math.round(z)); return; } return; }
    if (S.t > 92 && !this.mobs.some(m => this.alive.some(q => hyp(q.x - m.x, q.z - m.z) < 20))) { S.st.first = 2; this.hapNew('capsula', 1); }
  },
  // Where: far enough to be a trip and not so much that nobody arrives.
  hapSpot(near = 70, far = 150) { const l = this.alive, p = l[Math.floor(this.rnd() * l.length)] || { x: 0, z: 0 }; let b = null; for (let i = 0; i < 90; i++) { const a = this.rnd() * 6.283, r = near + this.rnd() * (far - near), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, d = hyp(x, z); if (d < FLAT + 24 || d > 380 || this.isle.h(x, z) < 1.6 || this.isle.lava(x, z)) continue; const s = this.isle.slope(x, z) + (this.isle.pois.some(o => hyp(o.x - x, o.z - z) < 13) ? 1 : 0) + d * 0.0012; if (!b || s < b.s) b = { x, z, s }; if (i > 30 && b.s < 0.4) break; } return b || { x: 0, z: -(FLAT + 40) }; },
  hapNew(id, first) {
    const S = this.S, d = M.HAPS[id], s = id === 'eclipse' || id === 'iones' ? { x: 0, z: 0 } : first ? this.hapSpot(44, 84) : this.hapSpot(id === 'titan' ? 60 : 70, id === 'titan' ? 110 : 150), h = { k: id, x: Math.round(s.x * 10) / 10, z: Math.round(s.z * 10) / 10, at: Math.round(S.played * 10) / 10, end: Math.round((S.played + d.secs) * 10) / 10, lvl: this.hapLvl(s), list: [] }; if (first) { h.first = 1; h.lvl = 1; h.end = Math.round(S.played + Math.max(d.secs, this.dayLen() - S.t - 30)); } S.hap = h; S.hapLast = id;
    if (id === 'caravana' || id === 'titan') { const L = id === 'titan' ? 230 : 190; let best = null; for (let i = 0; i < 40; i++) { const a = this.rnd() * 6.283, x = h.x + Math.cos(a) * L, z = h.z + Math.sin(a) * L; if (hyp(x, z + 172) > 300) continue; let bad = 0; for (let q = 0; q <= 1; q += 0.06) { const X = h.x + (x - h.x) * q, Z = h.z + (z - h.z) * q; if (this.isle.h(X, Z) < 0.8) bad += 2; if (hyp(X, Z) < FLAT + 34) bad += 5; if (this.isle.lava(X, Z)) bad += 3; } if (!best || bad < best.bad) best = { x, z, bad }; if (!bad) break; } h.x2 = Math.round((best?.x ?? h.x + 60) * 10) / 10; h.z2 = Math.round((best?.z ?? h.z) * 10) / 10; }
    if (id === 'flores') { for (let i = 0; i < 60 && h.list.length < 10; i++) { const a = this.rnd() * 6.283, r = 3 + this.rnd() * 22, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (this.isle.h(x, z) > 1 && !this.isle.lava(x, z) && !h.list.some(q => hyp(q[0] - x, q[1] - z) < 3)) h.list.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, 0]); } }
    if (id === 'titan') { const k = (1 + 0.09 * S.n) * (1 + (S.isle - 1) * 0.6) * M.crowd(Math.max(1, this.people.length)).hp, b = M.BEASTS.errante; this.beasts.push({ id: this.id++, t: 'errante', d: b, x: h.x, z: h.z, y: this.isle.h(h.x, h.z), a: Math.atan2(h.x2 - h.x, h.z2 - h.z), hp: b.hp * k, mhp: b.hp * k, dmg: b.dmg * k * this.diff.dmg, v: b.v, r: b.r, h: b.h, cd: 1, kx: 0, kz: 0, act: 0, path: 1, cut: 8, wx: 0, wz: 0, wt: 0 }); }
    this.say('hap', id, h.x, h.z, first ? 1 : 0);
  },
  hapLvl(s) { return Math.max(1, Math.min(6, Math.round((this.S.faro.l + 1 + Math.floor(hyp(s.x, s.z) / 70)) / 2 + 0.3))); },
  hapEnd(won) {
    const S = this.S, h = S.hap; if (!h) return; S.hap = null; S.hapAt = S.played + 45 + this.rnd() * 55; for (const m of [...this.mobs]) if (m.camp === 'hap') { this.mobs.splice(this.mobs.indexOf(m), 1); this.say(m.brief ? 'die' : 'away', m.id, m.t, m.x, m.y, m.z, 0); } for (const m of [...this.beasts]) if (m.path) { this.beasts.splice(this.beasts.indexOf(m), 1); this.say('away', m.id); }
    if (won) { add(S.st, 'haps', 1); this.xp(35 + 9 * S.n); } this.say('hapend', h.k, won ? 1 : 0);
  },
  hapFoes(n, x, z, r, home) { const lv = Math.max(1, Math.min(this.S.n + 1, 2 + this.S.n)), pool = Object.entries(MOBS).filter(([k, m]) => m.from <= lv && m.cost < 8 && m.go !== 'burrow' && !m.boom && k !== 'erizo'); for (let i = 0; i < n && this.mobs.length < 70; i++) { const [t] = pool[Math.floor(this.rnd() ** 0.8 * pool.length)], a = this.rnd() * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.isle.h(X, Z) < 0) continue; const m = this.spawn(t, X, Z, { n: lv, camp: 'hap', home: home || [x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.5], el: this.rnd() < 0.05 + S_n(this) * 0.006 ? Object.keys(M.ELITES)[Math.floor(this.rnd() * 5)] : null }); m.brief = 1; } },
  // Whatever grew there does not grow there any more, for some days.
  hapFlat(x, z, r, days) { for (const n of this.isle.near(x, z, r + 1)) if (!this.S.gone[n.i] && hyp(n.x - x, n.z - z) < r) { this.S.gone[n.i] = this.S.day + days; this.say('node', n.i, 1); } },
  hapLeft() { return this.mobs.filter(m => m.camp === 'hap').length; },
  // What it gives grows with the lighthouse and with the night one has reached. Everybody who is near gets theirs.
  hapPrize(h, k = 1) { const S = this.S, B = { 1: 'cobre_m', 2: 'cobre', 3: 'hierro', 4: 'engranaje', 5: 'obsidiana', 6: 'cristal' }, out = { ambar: Math.round((5 + h.lvl * 3.5 + S.n * 1.3) * k), [B[h.lvl]]: Math.round((7 + S.n * 0.25) * k) }; if (h.lvl > 1) out[B[h.lvl - 1]] = Math.round((8 + S.n * 0.3) * k); return out; },
  hapGive(h, k, r = 40, w = 0) { for (const p of this.alive) if (hyp(p.x - h.x, p.z - h.z) < r) { this.give(p, this.hapPrize(h, k), 1); if (this.rnd() < w) { const l = Object.keys(WEAPONS).filter(i => WEAPONS[i].faro <= h.lvl + 1 && !p.arms.some(a => a.id === i)); if (l.length) { const id = l[Math.floor(this.rnd() * l.length)]; this.arm(p, id, Math.max(1, h.lvl - 1)); this.say('found', p.uid, id); } } } },

  // A stone from the sky: first the warning, then the blow, then pieces that shine, and then whoever comes to eat them.
  hap_meteoro(h, t) {
    const F = M.HAPS.meteoro.fall; if (!h.on && t > F) { h.on = 1; const y = this.isle.h(h.x, h.z); this.say('impact', h.x, y, h.z); for (const p of this.alive) { const d = hyp(p.x - h.x, p.z - h.z); if (d < 9) this.wound(p, 70 * (1 - d / 12), h); } for (let i = 0; i < 7; i++) { const a = i * 0.9 + this.rnd() * 0.4, r = 2.4 + this.rnd() * 5; h.list.push([Math.round((h.x + Math.cos(a) * r) * 10) / 10, Math.round((h.z + Math.sin(a) * r) * 10) / 10, 0]); } this.hapFlat(h.x, h.z, 8, 3); }
    if (h.on === 1 && t > F + 4 && this.alive.some(p => hyp(p.x - h.x, p.z - h.z) < 60)) { h.on = 2; this.hapFoes(3 + Math.min(6, h.lvl) + this.people.length, h.x, h.z, 24); }
    if (h.on === 2 && h.list.every(q => q[2]) && !this.hapLeft()) this.hapEnd(1);
  },
  // Supplies from an old satellite. Opening them makes noise.
  hap_capsula(h, t, dt) {
    if (!h.on && t > M.HAPS.capsula.fall) { h.on = 1; this.hapFlat(h.x, h.z, 5, 2); this.say('impact', h.x, this.isle.h(h.x, h.z), h.z, 1); } if (!h.hack) return; const near = this.alive.some(p => hyp(p.x - h.x, p.z - h.z) < 14); h.off = near ? 0 : (h.off || 0) + dt; if (h.off > 6) { h.hack = 0; h.off = 0; this.say('hapno'); return; }
    if (this.every('capsula', 5.5) && this.S.played - h.hack < (h.first ? 10 : 20)) { const a = this.rnd() * 6.283; this.hapFoes((h.first ? 1 : 2) + Math.floor(h.lvl / 2) + this.people.length, h.x + Math.cos(a) * 24, h.z + Math.sin(a) * 24, 3, [h.x, h.z]); } if (this.S.played - h.hack > M.HAPS.capsula.hack) { this.say('open', 'hap'); this.say('capsopen', h.x, h.z); this.hapGive(h, 1.7, 40, 0.4); for (const p of this.alive) { this.give(p, { bala: 60, venda: 3, [h.lvl > 3 ? 'granada' : 'cartucho']: 12 }); if (h.first && !p.arms.some(a => a.id === 'pistola')) { this.arm(p, 'pistola', 1); this.say('found', p.uid, 'pistola'); } } this.hapEnd(1); }
  },
  // The hive moves its eggs. It walks from one side to the other and does not wait.
  hap_caravana(h, t) {
    const [x, z] = M.hapPos(h, this.S.played); if (!h.on && this.alive.some(p => hyp(p.x - x, p.z - z) < 85)) { h.on = 1; this.hapFoes(5 + h.lvl + this.people.length * 2, x, z, 4); } if (h.on !== 1) return; const l = this.mobs.filter(m => m.camp === 'hap'); l.forEach((m, i) => { const a = i * 2.4; m.home = [x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4]; }); if (!l.length) { h.on = 2; h.stop = Math.round(this.S.played * 10) / 10; h.end = Math.max(h.end, this.S.played + 60); h.x = Math.round(x * 10) / 10; h.z = Math.round(z * 10) / 10; this.say('hapok', 'caravana'); }
  },
  // The oldest thing on the planet goes for a walk. It means no harm, but it does not look where it steps.
  hap_titan(h) {
    const m = this.beasts.find(b => b.path); if (!m) { this.hapEnd(1); return; } const c = Math.ceil((m.hp / m.mhp) * 8); while (m.cut > c) { m.cut--; const a = this.rnd() * 6.283, at = { x: m.x + Math.cos(a) * 4, z: m.z + Math.sin(a) * 4, y: m.y }; for (const [k, n] of Object.entries(this.hapPrize(h, 0.34 * Math.max(1, this.people.length * 0.7)))) this.drop(at, k, n); this.say('chunk', at.x, at.y + 5, at.z); }
    if (this.every('titan', 1.25)) { this.say('stomp', m.x, m.y, m.z); this.hapFlat(m.x, m.z, 3.6, 2); for (const p of this.alive) { const d = hyp(p.x - m.x, p.z - m.z); if (d < m.r + 1.2 && p.y < m.y + 2) this.wound(p, m.dmg, m); } }
  },
  // Dry lightning. What it hits turns to glass.
  hap_iones(h, t) {
    if (t < 6 || !this.every('iones', Math.max(0.5, 1.5 / Math.max(1, this.alive.length)))) return; const l = this.alive.filter(p => hyp(p.x, p.z) > this.R + 4), p = l[Math.floor(this.rnd() * l.length)]; if (!p) return; const a = this.rnd() * 6.283, r = this.rnd() < 0.3 ? 0 : 4 + this.rnd() * 15, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (this.isle.h(x, z) < 0.6 || hyp(x, z) < this.R + 3) return; this.zone({ kind: 'rayo', x, z, r: 2.8, t: 1.15, dmg: 16 + 9 * M.dmgMul(this.S.n + 1), all: 1 }); if (r && this.rnd() < 0.75 && h.list.filter(q => !q[2]).length < 14) this.pend.push({ t: 1.2, f: () => { if (this.S.hap === h) h.list.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, 0]); } });
  },
  // Night for a minute. Those of the night do not know it is a lie.
  hap_eclipse(h, t) { h.k0 = h.k0 ?? (this.S.st.kills || 0); if (t < 7 || h.end - this.S.played < 6 || !this.every('eclipse', 4.5)) return; for (const p of this.alive) if (this.hapLeft() < 5 + this.S.n * 0.4 + this.people.length * 3) { const a = this.rnd() * 6.283, r = 26 + this.rnd() * 8, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (this.isle.h(x, z) > 0.4 && hyp(x, z) > this.R) this.hapFoes(2, x, z, 1.5, [p.x, p.z]); } },
  hap_flores() { },
  // What the hand can do: pick a piece, call the capsule, open the cargo.
  hapUse(p, c) {
    const S = this.S, h = S.hap, no = t => this.say('no', p.uid, t); if (!h) return; if (c.i !== undefined && c.i !== null) { const q = h.list[c.i | 0]; if (!q || q[2] || hyp(q[0] - p.x, q[1] - p.z) > 4) return; q[2] = 1; const left = h.list.filter(o => !o[2]).length; this.say('pick', h.k, q[0], q[1]); if (h.k === 'flores') { this.give(p, { baya: 2, ambar: 1 + Math.floor(h.lvl / 3), fibra: 3 }, 1); p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.08); if (!left) { for (const o of this.alive) this.give(o, { elixir: 2, ambar: 8 + h.lvl * 4 + S.n }, 1); this.hapEnd(1); } } else { this.give(p, this.hapPrize(h, h.k === 'iones' ? 0.18 : 0.36), 1); } return; }
    if (hyp(h.x - p.x, h.z - p.z) > 7) return; if (h.k === 'capsula' && h.on && !h.hack) { h.hack = Math.round(S.played * 10) / 10; h.off = 0; h.end = Math.max(h.end, S.played + M.HAPS.capsula.hack + 15); this.cd.delete('capsula'); this.say('hack'); } else if (h.k === 'caravana') { if (h.on !== 2) return no('Primero, los que la guardan.'); this.say('capsopen', h.x, h.z); this.hapGive(h, 1.5, 45, 0.3); this.hapEnd(1); }
  },

  // ---- What is always there ----
  tower(p, o) { const S = this.S; if (S.tow.includes(o.id)) return; if (!this.pay(p, M.TOWER.cost, 1)) return; S.tow.push(o.id); S.seen = S.seen || {}; for (const q of this.isle.pois) if (hyp(q.x - o.x, q.z - o.z) < M.TOWER.r) S.seen[q.kind + q.id] = 1; add(S.st, 'towers', 1); this.xp(70 + 6 * S.n); this.say('tower', o.id, p.uid); },
  // From one repeater to another, or home. Not by night, nor with something biting.
  go(p, id) { const S = this.S, no = t => this.say('no', p.uid, t), from = hyp(p.x, p.z) < this.R || this.isle.pois.some(o => o.kind === 'torre' && S.tow.includes(o.id) && hyp(o.x - p.x, o.z - p.z) < 9); if (!from) return no('Se viaja desde la base o junto a un repetidor encendido.'); if (S.phase !== 'day') return no('De noche la señal hace falta aquí.'); if (this.mobs.some(m => hyp(m.x - p.x, m.z - p.z) < 14)) return no('Con criaturas encima no se puede viajar.'); if (id === 'faro') { p.x = 5.5; p.z = 9; } else { const o = this.isle.pois.find(q => q.kind === 'torre' && q.id === id && S.tow.includes(id)); if (!o) return; p.x = o.x + Math.sin(o.a) * 3; p.z = o.z + Math.cos(o.a) * 3; } p.y = this.base.ground(p.x, p.z, 60); p.warp = (p.warp || 0) + 1; this.say('went', p.uid, p.x, p.y, p.z); },
  bless(p, o) { const S = this.S, s = M.SHRINES[o.id]; if (p.bless === S.day) return this.say('no', p.uid, 'Un obelisco al día. Mañana, otro.'); p.bless = S.day; p.buffs[s.buff[0]] = [s.buff[1], S.played + s.buff[2]]; this.sum(); if (s.heal) p.hp = p.mhp; this.xp(15 + 3 * S.n, p); this.say('bless', p.uid, o.id); },
  readLog(p, o) { const S = this.S, id = M.logOf(o.id, S.isle); if (S.logs.includes(id)) return; S.logs.push(id); this.give(p, { ambar: 12 + S.n * 2, engranaje: 2 }, 1); this.xp(40, p); this.say('log', id, p.uid); if (S.logs.length === M.LOGS.length / 2 || S.logs.length === M.LOGS.length) { add(S.store, 'perla', 3); if (!S.offer) this.offerRelic(); } },
};
const S_n = s => Math.min(40, s.S.n);
