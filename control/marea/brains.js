// ÚLTIMA SEÑAL: what goes on in the head of everything that moves. The hive goes round one, waits for its turn, steps out of one's sights and keeps its
// distance when it shoots; animals stalk, charge, leap and throw; and the wood listens: whoever makes noise gets company. It runs where the world runs.
import * as M from '../marea-model.js';
import { FARO_R, mid } from './base.js';

const { clamp, BUILDS, MOBS, BEASTS, WEAPONS, NODES } = M, hyp = Math.hypot, TAU = Math.PI * 2, MAX = 64, NONE = {};
export const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
export const bear = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
// How far one gives oneself away, whether what one holds shoots, and how far from the middle of one's sight something is.
export const loud = p => (p.act & 32 ? 1.8 : p.act & 4 ? 1.35 : p.act & 1 ? 0.9 : 0.6);
export const armed = p => { const a = p.arms[p.w], k = a && WEAPONS[a.id]?.kind; return !!k && k !== 'melee'; };
export const eyed = (p, m) => Math.abs(wrap(Math.atan2(p.x - m.x, p.z - m.z) - p.yaw));

// wind: warning before the blow, in seconds. lunge: how much the blow carries it. sprint: [times its speed, how long, how long between]. zig: weaves.
// dodge: how often it steps out of one's sights. keep: [too near, near enough] of those that shoot. lead: how much they shoot ahead. sweep: hits all in front.
export const WAYS = Object.freeze({ __proto__: null,
  cangrejo: { wind: 0.30, lunge: 7, sprint: [2, 0.9, 1.7], zig: 3.2 }, ahogado: { wind: 0.44, lunge: 8, sprint: [2.6, 1.8, 3.4], cry: 1 }, anguila: { wind: 0.30, lunge: 6, sprint: [1.35, 1.4, 2.2], zig: 2.4, dodge: 0.5 }, escupidor: { wind: 0.42, keep: [6, 11], lead: 0.35 },
  arponero: { wind: 0.5, keep: [9, 17], lead: 0.65 }, erizo: { sprint: [1.8, 2.4, 1.6], zig: 2 }, bruto: { wind: 0.64, lunge: 9, sprint: [3.1, 1.5, 4.6], sweep: 1, cry: 1 }, caracol: { wind: 0.52, lunge: 4 }, sirena: { wind: 0.4, keep: [10, 15], lead: 0.4 },
  sombra: { wind: 0.32, lunge: 7, sprint: [1.7, 1.6, 2.4], zig: 1.6, dodge: 0.6, behind: 1 }, tejedora: { wind: 0.46, lunge: 5 }, caballero: { wind: 0.52, lunge: 8, sprint: [2.4, 1.3, 3.4], cry: 1 }, ladron: { zig: 3, dodge: 0.4 }, bacalao: { wind: 0.36, lunge: 8 }, coloso: { wind: 0.9, lunge: 5, sweep: 1, cry: 1 }, heraldo: { wind: 0.46, keep: [9, 15], lead: 0.5 },
});

// ---------------- What they all do ----------------
// Only so many strike the same person at once; the rest go round, waiting. More as the nights go by.
const seats = n => 2 + (n > 5 ? 1 : 0) + (n > 12 ? 1 : 0) + (n > 22 ? 1 : 0);
function seat(s, p, secs) { const me = s.own(p), l = me.seats || (me.seats = []); for (let i = l.length - 1; i >= 0; i--) if (l[i] <= s.time) l.splice(i, 1); if (l.length >= seats(s.S.n)) return false; l.push(s.time + secs); return true; }
export const tell = (s, m, w) => { m.act = w / 0.57; s.say('atk', m.id, Math.round(w * 100) / 100); };
export const after = (s, t, f) => s.pend.push({ t, f });
// Whether what it had begun still goes on. quit: it has given up the fight, and with it whatever it was about to do.
export const can = m => !m.dead && !m.quit && !(m.stun > 0);
// Where somebody will be in t seconds if they keep on as they go.
export const ahead = (s, p, t) => { const o = s.own(p); return [p.x + (o.vx || 0) * t, p.z + (o.vz || 0) * t]; };
// Whoever is in front and near enough gets it: stepping aside is enough to be missed.
function reap(s, m, r, k, all) { let n = 0; for (const q of all) { if (q.dead) continue; const e = hyp(q.x - m.x, q.z - m.z); if (e < r && Math.abs(m.y - q.y) < 3 && (e < m.r + 0.7 || Math.abs(wrap(bear(m, q) - m.a)) < 1.15)) { s.wound(q, m.dmg * k, m); if (m.el === 'vampiro') m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.08); n++; } } return n; }
export function blow(s, m, foe, w, reach, { lunge = 5, sweep = 0, k = 1, cd = 1 } = {}) { m.cd = Math.max(cd, w + 0.4) * (0.9 + s.rnd() * 0.25); tell(s, m, w); after(s, w, () => { if (!can(m)) return; const L = lunge * (m.cold > 0 ? 0.4 : 1); m.kx += Math.sin(m.a) * L; m.kz += Math.cos(m.a) * L; reap(s, m, reach + 0.9, k, sweep ? s.alive : [foe]); }); }
// It gathers itself, jumps to where one is going to be, and bites where it lands.
export function pounce(s, m, p, w, reach, k = 1, T = 0.36) {
  tell(s, m, w + T); after(s, w, () => { if (!can(m)) return; const [x, z] = ahead(s, p, 0.16), e = hyp(x - m.x, z - m.z) || 1, v = Math.min(14, Math.max(0, e - m.r * 0.5 - 0.35) / T); m.air = T; m.vx = ((x - m.x) / e) * v; m.vz = ((z - m.z) / e) * v; m.vy = 7 * T + 1.2; m.a = Math.atan2(x - m.x, z - m.z); s.say('leap', m.id); }); after(s, w + T, () => { if (can(m)) reap(s, m, reach, k, [p]); });
}
export const flying = (m, dt) => { if (!(m.air > 0)) return false; m.air -= dt; m.x += m.vx * dt; m.z += m.vz * dt; return true; };
// Trunks and rocks are in the way of whoever goes on foot. The big ones, running, bring the trees down.
export function trunks(s, m, fell) {
  const r = Math.min(0.8, m.r * 0.6); for (const n of s.isle.near(m.x, m.z, 2.2)) { if (!n.r || s.S.gone[n.i]) continue; const dx = m.x - n.x, dz = m.z - n.z, k = n.r * 0.8 + r, e = dx * dx + dz * dz; if (e >= k * k || Math.abs(m.y - n.y) > 3.5) continue;
    if (fell && NODES[n.t].how === 'hacha') { s.S.gone[n.i] = s.S.day + NODES[n.t].days; s.say('node', n.i, 1, m.x, m.z); continue; } const d = Math.sqrt(e) || 0.01, side = m.id & 1 ? 1 : -1; m.x += (dx / d) * (k - d) - (dz / d) * 0.03 * side; m.z += (dz / d) * (k - d) + (dx / d) * 0.03 * side; return n; } return null;
}
// Whether a trunk stands between two points.
export const hidden = (s, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, e = hyp(dx, dz) || 1, n = Math.ceil(e / 1.6); for (let i = 1; i < n; i++) { const x = a.x + (dx * i) / n, z = a.z + (dz * i) / n; for (const q of s.isle.near(x, z, 0.6)) if (q.r && !s.S.gone[q.i] && hyp(q.x - x, q.z - z) < q.r * 0.7 && q.s) return true; } return false; };

// ---------------- The hive ----------------
function think(s, m, d, W, inland, fly) {
  m.think = s.time + 0.35 + s.rnd() * 0.2; const was = m.tp; let p = null;
  if (m.hunt) { p = s.S.ps[m.hunt]; if (!p || p.dead || !s.on.has(m.hunt)) p = s.close(m, 80); }
  else if (m.nest) {
    p = s.close(m, m.mad ? 44 : 26); if (p && !m.mad && hyp(p.x - m.x, p.z - m.z) > (d.at === 'player' ? 19 : 13) * loud(p)) p = null; if (p && hyp(p.x - m.home[0], p.z - m.home[1]) > 58) { p = null; m.mad = m.told = 0; }
    if ((p || m.mad) && !m.told) { m.told = m.mad = 1; s.say('spot', m.id); for (const o of s.mobs) if (o.nest && !o.mad && o.camp === m.camp) { o.mad = 1; o.think = s.time + 0.3 + s.rnd() * 0.6; } }
    m.calm = p || m.mad ? 0 : 1; if (m.calm && !(m.idle > s.time)) { m.idle = s.time + 3 + s.rnd() * 7; const a = s.rnd() * TAU, r = s.rnd() * 8; m.spot = [m.home[0] + Math.cos(a) * r, m.home[1] + Math.sin(a) * r]; }
  } else p = s.close(m, d.at === 'player' ? 30 : d.shot ? d.shot : m.mad ? 14 : 9);
  if (p && !fly && Math.abs(p.y - m.y) > 2.6 && !d.shot && !d.leap && !m.hunt && !m.nest) p = null;
  m.to = m.calm ? m.spot : m.home && !p && hyp(m.x - m.home[0], m.z - m.home[1]) > 2 ? m.home : null; m.tp = p ? p.uid : null; m.tq = null; if (p && was !== m.tp) m.sprT = s.time + s.rnd() * 1.4;
  if (!p || d.at === 'turret' || d.at === 'wall') {
    const r = d.shot || (d.at === 'turret' ? 24 : 5); let b = null, bd = r; if (inland < 80 && !m.camp && (d.at === 'turret' || d.at === 'wall')) for (const q of s.base.around(m.x, m.z, Math.min(r, 24))) { const B = BUILDS[q.t]; if (B.flat || (d.at === 'turret' ? B.cat !== 'torre' && B.cat !== 'energia' : B.snap !== 'wall' && B.snap !== 'free' && B.snap !== 'pillar')) continue; const [x, , z] = mid(q), e = hyp(x - m.x, z - m.z); if (e < bd) { bd = e; b = q; } }
    if (b) { m.tq = b.id; if (d.at === 'turret') m.tp = null; }
  }
  // Whoever finds the way taken opens out, to the side where there are fewer; and some prefer one's back.
  m.wide = 0; if (!m.tp || d.shot || fly) return; const a = bear(p, m), near = hyp(m.x - p.x, m.z - p.z); let l = 0, r = 0; for (const o of s.mobs) if (o !== m && o.tp === m.tp) { const q = wrap(bear(p, o) - a); if (Math.abs(q) < 0.75 && (hyp(o.x - p.x, o.z - p.z) < near || o.id < m.id)) q > 0 ? l++ : r++; }
  if (l + r) { m.side = l > r ? -1 : l < r ? 1 : m.side || (m.id & 1 ? 1 : -1); m.wide = Math.min(1.1, (l + r) * 0.45); } else if (W.behind) { const q = wrap(p.yaw - a); m.side = q > 0 ? 1 : -1; m.wide = Math.min(1.2, Math.abs(q) * 0.7); }
}
function fire(s, m, d, W, T, foe, fly) {
  const w = fly ? 0.3 : W.wind || 0.42; m.cd = d.cd * (0.85 + s.rnd() * 0.3); tell(s, m, w); after(s, w, () => {
    if (!can(m)) return; let [x, y, z] = T; const sp = d.spit === 'arpon' ? 26 : 14; if (foe) { if (foe.dead) return; [x, z] = ahead(s, foe, (hyp(foe.x - m.x, foe.z - m.z) / sp) * (W.lead || 0)); y = foe.y; }
    if (d.lob) s.zoneShot(m, [x, y, z], d.spit); else if (fly) s.shoot({ k: d.spit, x: m.x, y: m.y - 0.3, z: m.z, vx: (x - m.x) / 0.9, vz: (z - m.z) / 0.9, vy: (y + 0.8 - m.y) / 0.9, g: 0, dmg: m.dmg }); else s.lob(d.spit, m, x, y + 1, z, sp, { dmg: m.dmg, g: d.spit === 'arpon' ? 3 : 7 });
  });
}
// Under the leaves, waiting for somebody to come near enough.
function lurk(s, m, dt) {
  m.under = 1; m.go = 0; m.y = s.isle.h(m.x, m.z) - m.h * 0.8; m.lurk -= dt; const p = s.close(m, 5.4); if (!p && !m.mad) { if (m.lurk <= 0) { s.mobs.splice(s.mobs.indexOf(m), 1); s.say('away', m.id); } return; }
  for (const o of s.mobs) if (o.lurk > 0 && (o === m || o.band === m.band)) { o.lurk = 0; o.under = 0; o.mad = 1; o.vy = 5.4; o.cd = 0.25 + s.rnd() * 0.5; o.y = s.isle.h(o.x, o.z) - 0.2; if (p) { o.hunt = p.uid; o.a = bear(o, p); } s.say('erupt', o.id, o.x, o.y, o.z); }
}
export function mob(s, m, dt) {
  if (m.boss) return s.bossMob(m, dt); if (s.effects(m, dt)) return; const d = m.d, W = WAYS[m.t] || NONE, fly = d.go === 'fly', inland = hyp(m.x, m.z); m.cd -= dt; s.drift(m, dt); if (m.lurk > 0) return lurk(s, m, dt); if (m.rush > 0) m.rush -= dt; if (!(m.think > s.time)) think(s, m, d, W, inland, fly);
  const p = m.tp ? s.S.ps[m.tp] : null, foe = p && !p.dead ? p : null, q = m.tq ? s.base.ids.get(m.tq) : null, T = foe ? [p.x, p.y, p.z, 0.4] : q ? [...mid(q), M.isShell(q.t) ? 0.3 : BUILDS[q.t].r] : null, dT = T ? hyp(T[0] - m.x, T[2] - m.z) || 0.01 : 1e9, reach = m.r + d.reach + (T ? T[3] : 0), faro = inland < FARO_R + m.r + d.reach && !m.camp, busy = m.act > 0, side = m.side || (m.id & 1 ? 1 : -1);
  if (m.act > 0) m.act -= dt; const ux = T ? (T[0] - m.x) / dT : 0, uz = T ? (T[2] - m.z) / dT : 0; let v = m.v * (m.cold > 0 ? 0.5 : 1) * (m.slowT > 0 ? m.slowK : 1) * (m.rush > 0 ? 1.3 : 1), gx = 0, gz = 0, stop = 0, face = null;
  if (d.heal && s.every('sing' + m.id, 2.5)) { let any = 0; for (const o of s.mobs) if (o !== m && !o.boss && o.hp < o.mhp && hyp(o.x - m.x, o.z - m.z) < d.heal[1]) { o.hp = Math.min(o.mhp, o.hp + o.mhp * d.heal[0] * 2); any = 1; } if (any) s.say('sing', m.id); }
  if (d.aura && s.every('aura' + m.id, 1)) for (const o of s.mobs) if (hyp(o.x - m.x, o.z - m.z) < 12) o.rush = 1.5;
  if (d.brood && !m.calm && s.mobs.length < MAX && inland < 85 && s.every('brood' + m.id, d.brood[2])) { for (let i = 0; i < d.brood[1]; i++) { const o = s.spawn(d.brood[0], m.x + s.rnd() - 0.5, m.z + s.rnd() - 0.5, { camp: m.camp, home: m.home, n: m.camp ? 6 : 0 }); o.cheap = 1; o.hunt = m.hunt; } s.say('birth', m.id); }
  // Those that shoot: they stop to aim, back off from whoever comes too near and never stay on the same spot.
  if (d.shot && T && dT < d.shot && Math.abs(m.y) < 60) {
    face = Math.atan2(ux, uz); stop = dT < d.shot * 0.85 ? 1 : 0; if (m.cd <= 0 && !busy) { if (foe && !fly && !d.lob && inland > 30 && hidden(s, m, foe)) m.cd = 0.3; else fire(s, m, d, W, T, foe, fly); }
    if (foe && W.keep && !busy) { if (dT < W.keep[0]) { gx = -ux; gz = -uz; stop = 0; v *= 1.3; } else if (dT < W.keep[1]) { if (!(m.sideT > s.time)) { m.side = s.rnd() < 0.5 ? -1 : 1; m.sideT = s.time + 1.4 + s.rnd() * 1.8; } gx = -uz * m.side; gz = ux * m.side; stop = 0; v *= 0.8; } else stop = 0; }
  }
  if (fly) {
    const gd = Math.max(0, s.isle.h(m.x, m.z)), want = gd + (d.dive && T && m.act2 > 0 ? 1 : d.alt * (inland < 25 ? 0.7 : 1)); if (T && !d.shot && d.dive) { if (dT < 12 && m.cd <= 0 && !(m.act2 > 0)) m.act2 = 1.6; if (m.act2 > 0) { m.act2 -= dt; v *= 1.5; } } m.y += clamp((T && !d.shot && !d.dive ? T[1] + 1.4 : want) - m.y, -7 * dt, 4 * dt);
    if (T) { gx = ux; gz = uz; } else if (m.to) { gx = m.to[0] - m.x; gz = m.to[1] - m.z; if (m.calm) v *= 0.5; } else { gx = -m.x; gz = -m.z; } if (d.dive && !(m.act2 > 0) && T && dT < 9) [gx, gz] = [-gz * side, gx * side];
  } else if (gx || gz) face = Math.atan2(ux, uz);
  else if (foe) {
    if (inland > 97 || !s.base.list.length || dT < 5 || s.open(m, T)) {
      gx = ux; gz = uz; if (m.ring > s.time && !m.stuck) { const k = clamp((dT - reach - 1.7) / 1.4, -1, 1); gx = -uz * side + ux * k; gz = ux * side + uz * k; v *= 0.62; face = Math.atan2(ux, uz); }
      else if (!d.shot) { const near = clamp((dT - reach - 0.4) / 5, 0, 1), k = near * ((m.wide || 0) * side + (W.zig ? Math.sin(s.time * W.zig + m.id * 2.1) * 0.7 : 0)); gx -= uz * k; gz += ux * k; if (W.sprint && !busy) { if (m.spr > 0) { m.spr -= dt; v *= W.sprint[0]; } else if (dT > 3.2 && dT < 19 && s.time > (m.sprT || 0)) { m.spr = W.sprint[1]; m.sprT = s.time + W.sprint[1] + W.sprint[2] * (0.7 + s.rnd() * 0.6); if (W.cry) s.say('cry', m.id); } } }
    } else [gx, gz] = s.base.dir(m.x, m.z); if (m.hunt && dT > 17) v = Math.max(v, 5.8);
  } else if (m.to) { gx = m.to[0] - m.x; gz = m.to[1] - m.z; if (m.calm) { v *= 0.42; if (hyp(gx, gz) < 0.8) stop = 1; } } else if (m.camp) stop = 1; else if (T) { gx = ux; gz = uz; } else if (inland > 97) { gx = -m.x; gz = -m.z; } else [gx, gz] = s.base.dir(m.x, m.z);
  const g = hyp(gx, gz) || 1; gx /= g; gz /= g; if (T && !d.shot && dT < reach && !(m.ring > s.time) && Math.abs(m.y - T[1]) < (fly ? 3 : 2.6)) stop = 1; if (busy && !fly) stop = 1;
  // It swells before it bursts: there is time to get away, or to finish it far from the wall.
  if (d.boom && ((T && dT < reach) || faro || m.fuse > 0)) { if (!(m.fuse > 0)) { m.fuse = 0.55; m.act = 0; tell(s, m, 0.55); s.say('fuse', m.id); } else if ((m.fuse -= dt) <= 0) { s.die(m, { self: 1 }); return; } v *= 0.4; }
  // Out of the sights, with a hop.
  if (W.dodge && foe && dT > 4 && dT < 26 && !busy && !(m.evT > s.time)) { m.evT = s.time + 0.35; if (armed(p) && eyed(p, m) < 0.1 && s.rnd() < W.dodge) { m.evT = s.time + 1.5 + s.rnd(); const k = s.rnd() < 0.5 ? -1 : 1; m.air = 0.3; m.vx = -uz * k * 9; m.vz = ux * k * 9; m.vy = 2.4; s.say('hop', m.id); } }
  if (flying(m, dt)) m.go = 0; else if (!stop || (fly && d.dive)) {
    m.x += gx * v * dt; m.z += gz * v * dt; m.go = v; s.turn(m, face ?? Math.atan2(gx, gz), dt); const hit = fly ? (inland < FARO_R + m.r && m.y < 24 ? 'faro' : null) : inland < 80 ? s.base.push(m, m.r * 0.85, m.y, m.h, 0) : null; if (hit === 'faro' && fly) { const e = hyp(m.x, m.z) || 1; m.x = (m.x / e) * (FARO_R + m.r); m.z = (m.z / e) * (FARO_R + m.r); }
    m.stuck = hit && hit !== 'faro' && !(foe && dT < reach) ? hit.id : null; if (hit && s.has('ancla')) { m.slowT = 1; m.slowK = 0.75; } if (!fly && !m.under && inland > 24) trunks(s, m, m.r > 1.4 || (m.spr > 0 && m.r >= 0.9));
  } else { m.go = 0; if (T) s.turn(m, Math.atan2(ux, uz), dt, busy ? 2.4 : 7); }
  if (d.leap && foe && dT < d.leap && dT > 2.2 && m.cd <= 0 && !busy && !(m.air > 0) && !m.stuck && seat(s, p, 1)) { m.cd = d.cd + 0.9; m.leapT = 0.7; m.ring = s.time + 1.7; pounce(s, m, p, 0.3, m.r + d.reach + 0.6, 1.1); } if (m.leapT > 0) m.leapT -= dt;
  if (!fly) { const gy = s.base.ground(m.x, m.z, m.y, 0.8), dig = d.go === 'burrow' && !(m.leapT > 0) && dT > 3.2 && inland > FARO_R + 6 && !m.stuck ? -m.h * 0.75 : 0; m.under = dig < 0 ? 1 : 0; if (m.vy || m.y > gy + 0.1) { m.vy -= 14 * dt; m.y += m.vy * dt; if (m.y <= gy) { m.y = gy; m.vy = 0; } } else m.y += clamp(Math.max(gy, -1.3) + dig - m.y, -5 * dt, 9 * dt); }
  if (m.cd <= 0 && !busy && !(m.fuse > 0) && !(m.air > 0)) {
    const stuck = m.stuck && s.base.ids.get(m.stuck);
    if (foe && dT < reach && !d.shot && Math.abs(m.y - p.y) < 3) { const w = W.wind || 0.34; if (seat(s, p, w + 0.35)) { blow(s, m, p, w, reach, { ...W, cd: d.cd }); if (W.zig) m.ring = s.time + w + 0.7; } else { m.ring = s.time + 0.5 + s.rnd() * 0.6; m.cd = 0.25; } }
    else if (faro && (!fly || !T)) s.swing(m, () => s.hitFaro(m.dmg)); else if (q && !d.shot && dT < reach + 0.4) s.swing(m, () => { s.crack(q, m.dmg * (d.wall || 1), m); if (d.jam) { q.jam = s.time + d.jam; s.say('jam', q.id, d.jam); } }); else if (stuck) s.swing(m, () => s.crack(stuck, m.dmg * (d.wall || 1), m));
  }
  s.crowdOut(m); if (!fly && inland < 66) s.traps(m, dt);
}

// ---------------- The animals ----------------
// How near one may come before it minds, for those that would rather be left alone.
const TOUCHY = { __proto__: null, jabali: 8 };
const go = (o, x, z, v) => { o.gx = x; o.gz = z; o.v = v; };
const herd = (s, m) => (m.band ? s.beasts.filter(b => b.band === m.band) : [m]);
const state = (s, m, st, secs) => { m.st = st; m.stT = s.time + secs; };
// Head down and straight ahead: it cannot turn. If there is a tree in the way, so much the worse for it.
function charge(s, m, p, c, o, { warn = 1.4, paw = 0.85, v = 11, k = 1.4, rest = 0.9 }) {
  const { dT, ux, uz } = c; switch (m.st) {
    case 'warn': o.face = Math.atan2(ux, uz); if (m.hurt_ || dT < 4 || s.time > m.stT) { state(s, m, 'paw', paw); tell(s, m, paw); } break;
    case 'paw': o.face = Math.atan2(ux, uz); o.k = 4; if (s.time > m.stT) { const [x, z] = ahead(s, p, Math.min(0.5, dT / 30)), e = hyp(x - m.x, z - m.z) || 1; m.cx = (x - m.x) / e; m.cz = (z - m.z) / e; m.struck = 0; state(s, m, 'charge', Math.min(2.1, (dT + 7) / v)); s.say('cry', m.id); } break;
    case 'charge': go(o, m.cx, m.cz, v); o.run = 1; if (!m.struck && dT < m.r + 0.95 && Math.abs(p.y - m.y) < 2) { m.struck = 1; s.wound(p, m.dmg * k, m); m.stT = Math.min(m.stT, s.time + 0.25); } if (m.bump && m.bump.r > 0.25) { s.say('thud', m.x, m.y, m.z); if (NODES[m.bump.t].how === 'hacha' && m.r > 0.7) { s.S.gone[m.bump.i] = s.S.day + NODES[m.bump.t].days; s.say('node', m.bump.i, 1, m.x, m.z); } m.stun = 2.8; m.weak = s.time + 2.8; s.say('weak', m.id, p.uid); state(s, m, 'rest', 0.4); } else if (s.time > m.stT) state(s, m, 'rest', rest); break;
    case 'rest': go(o, m.cx || ux, m.cz || uz, s.time < m.stT - rest * 0.6 ? v * 0.35 : 0); if (s.time > m.stT) { if (dT > 26 && !m.mad) { m.st = null; m.tp = null; } else { state(s, m, 'paw', paw); tell(s, m, paw); } } break;
    default: state(s, m, 'warn', warn); s.say('spot', m.id);
  }
}
const LIFE = { __proto__: null,
  // The pack goes round, out of reach, and comes when one is not looking or has one's hands full. One bites and gets away; another comes.
  lobo(s, m, p, c, o) {
    const { dT, ux, uz } = c, eye = eyed(p, m), all = herd(s, m), side = m.side || (m.side = m.id & 1 ? 1 : -1); if (!m.brave && m.hp < m.mhp * 0.35) { if (s.rnd() < 0.55) { state(s, m, 'flee', 7); s.say('yelp', m.id); } m.brave = 1; }
    switch (m.st) {
      case 'rush': { const k = Math.sin(s.time * 5 + m.id) * 0.35; go(o, ux - uz * k, uz + ux * k, m.v * 1.3); if (dT < 4.6 && Math.abs(p.y - m.y) < 2.4) { state(s, m, 'bite', 0.75); pounce(s, m, p, 0.32, m.r + 1.7); } else if (s.time > m.stT) state(s, m, 'stalk', 1.5); break; }
      case 'bite': o.face = m.a; if (s.time > m.stT) state(s, m, 'back', 1.1 + s.rnd() * 1.1); break;
      case 'back': go(o, -ux - uz * side * 0.7, -uz + ux * side * 0.7, m.v * 1.15); if (s.time > m.stT || dT > 14) state(s, m, 'stalk', 0.7 + s.rnd() * 1.8); break;
      case 'flee': go(o, -ux - uz * side * 0.3, -uz + ux * side * 0.3, m.v * 1.25); if (s.time > m.stT) { if (dT > 34) m.gone = 1; else state(s, m, 'stalk', 3); } break;
      default: { if (m.st !== 'stalk') { state(s, m, 'stalk', 2 + s.rnd() * 2.5); if (all[0] === m) s.say('howl', m.x, m.y, m.z); } const R = 12.5 + (m.id % 3) * 1.7 - (eye > 1.3 ? 4 : 0), k = clamp((dT - R) / 3, -1, 1); go(o, -uz * side + ux * k * 1.2, ux * side + uz * k * 1.2, m.v * (dT > R + 7 ? 1 : eye < 0.5 && dT < 16 ? 0.8 : 0.5)); if (dT < 19) o.face = null;
        if (s.time > m.stT) { const near = all.filter(b => b.st === 'rush' || b.st === 'bite').length < Math.max(1, Math.ceil(all.length / 2)); if (near && s.rnd() < (eye > 1.3 ? 0.85 : s.time - (s.own(p).noisy ?? -9) < 2 ? 0.6 : 0.35)) { state(s, m, 'rush', 4); s.say('cry', m.id); } else { m.stT = s.time + 0.8 + s.rnd() * 0.9; if (s.rnd() < 0.3) m.side = -side; } } }
    }
  },
  jabali(s, m, p, c, o) { charge(s, m, p, c, o, {}); },
  oso(s, m, p, c, o) { if (c.dT < m.r + 2.5 && m.st !== 'charge' && m.cd <= 0) { blow(s, m, p, 0.62, m.r + 2.4, { lunge: 6, sweep: 1, k: 1.1, cd: 1.7 }); return; } charge(s, m, p, c, o, { warn: 1, paw: 0.95, v: 9.6, k: 1.25, rest: 0.8 }); },
  // It lands on one: the shadow on the ground says where.
  sapo(s, m, p, c, o) {
    const { dT, ux, uz } = c; o.face = Math.atan2(ux, uz); if (m.cd <= 0) { if (dT < m.r + 1.8) return blow(s, m, p, 0.42, m.r + 1.7, { lunge: 5, cd: 1.5 }); if (dT < 12.5) { m.cd = 2.5 + s.rnd() * 0.6; const w = 0.5, T = 0.8, [x, z] = ahead(s, p, 0.55); tell(s, m, w + T); s.zone({ kind: 'golpe', x, z, r: 2.6, t: w + T, dmg: m.dmg * 1.2 }); after(s, w, () => { if (!can(m)) return; m.air = T; m.vx = (x - m.x) / T; m.vz = (z - m.z) / T; m.vy = 7 * T; s.say('leap', m.id); }); return; } } if (dT > m.r + 1.4) go(o, ux, uz, m.v * 0.7);
  },
  // Round one's head, and down with the sting.
  avispon(s, m, p, c, o) {
    const { dT, ux, uz } = c, side = m.id & 1 ? 1 : -1; if (m.st === 'dive') { o.alt = p.y + 1.15 - s.isle.h(m.x, m.z); go(o, ux, uz, m.v * 2); o.run = 1; if (!m.struck && dT < 1.2 && Math.abs(m.y - p.y - 1) < 1.5) { m.struck = 1; s.wound(p, m.dmg, m); state(s, m, 'up', 0.8); } else if (s.time > m.stT) state(s, m, 'up', 0.6); return; }
    const R = 6 + (m.id % 3), k = clamp((dT - R) / 2.5, -1, 1); o.alt = 2.4 + Math.sin(s.time * 1.7 + m.id) * 0.7; go(o, -uz * side + ux * k, ux * side + uz * k, m.v); o.face = Math.atan2(ux, uz); if (m.cd <= 0 && dT < 11 && !(m.st === 'up' && s.time < m.stT)) { m.cd = 2.2 + s.rnd() * 1.6; m.struck = 0; tell(s, m, 0.45); state(s, m, 'aim', 0.4); } else if (m.st === 'aim') { o.v = 0; if (s.time > m.stT) state(s, m, 'dive', 1.1); }
  },
  golem(s, m, p, c, o) {
    const { dT, ux, uz } = c; o.face = Math.atan2(ux, uz); if (m.cd <= 0) { if (dT < m.r + 2.4) { m.cd = 2.6; tell(s, m, 0.8); s.zone({ kind: 'golpe', x: m.x + ux * 1.7, z: m.z + uz * 1.7, r: 3, t: 0.8, dmg: m.dmg * 1.2 }); return; } if (dT > 6 && dT < 24 && !hidden(s, m, p)) { m.cd = 3 + s.rnd() * 1.2; tell(s, m, 0.75); after(s, 0.75, () => { if (!can(m) || p.dead) return; const [x, z] = ahead(s, p, (hyp(p.x - m.x, p.z - m.z) / 17) * 0.6); s.lob('roca', m, x, p.y + 0.6, z, 17, { dmg: m.dmg * 0.9, g: 9, blast: 2.5 }); }); return; } } if (dT > m.r + 1.7) go(o, ux, uz, m.v);
  },
  salamandra(s, m, p, c, o) {
    const { dT, ux, uz } = c, k = Math.sin(s.time * 3.4 + m.id) * 0.9; if (m.cd <= 0) { if (dT < m.r + 1.7) return blow(s, m, p, 0.34, m.r + 1.6, { lunge: 8, cd: 1.1 }); if (dT > 5 && dT < 14 && s.rnd() < 0.7 && !hidden(s, m, p)) { m.cd = 2.2 + s.rnd(); o.face = Math.atan2(ux, uz); tell(s, m, 0.5); after(s, 0.5, () => { if (!can(m) || p.dead) return; const [x, z] = ahead(s, p, (dT / 15) * 0.5); s.lob('ascua', m, x, p.y + 0.4, z, 15, { dmg: m.dmg * 0.8, g: 8, blast: 1.8 }); }); return; } m.cd = 0.4; } if (dT > m.r + 1.2) go(o, ux - uz * k * clamp(dT / 8, 0, 1), uz + ux * k * clamp(dT / 8, 0, 1), m.v * (dT < 9 ? 1.35 : 1));
  },
  centinela(s, m, p, c, o) {
    const { dT, ux, uz } = c, side = Math.sin(s.time * 0.5 + m.id) > 0 ? 1 : -1; o.face = Math.atan2(ux, uz); if (m.cd <= 0) { if (dT < 5.5) { m.cd = 3.4; tell(s, m, 0.85); after(s, 0.85, () => { if (can(m)) s.zone({ kind: 'anillo', x: m.x, z: m.z, r: 11, t: 11 / 12, v: 12, dmg: m.dmg * 0.8 }); }); return; } if (dT < 19 && !hidden(s, m, p)) { m.cd = 2.7 + s.rnd() * 0.8; tell(s, m, 0.6); for (let i = 0; i < 3; i++) after(s, 0.6 + i * 0.17, () => { if (!can(m) || p.dead) return; const [x, z] = ahead(s, p, (hyp(p.x - m.x, p.z - m.z) / 20) * 0.7); s.lob('nota', m, x, p.y + 1, z, 20, { dmg: m.dmg * 0.5, g: 0 }); }); return; } } if (dT > 13) go(o, ux, uz, m.v); else go(o, -uz * side - ux * (dT < 7 ? 0.8 : 0), ux * side - uz * (dT < 7 ? 0.8 : 0), m.v * 0.6);
  },
};
function brawl(s, m, p, c, o) { const { dT, ux, uz } = c, r = m.r + 1.3; if (dT < r) { o.face = Math.atan2(ux, uz); if (m.cd <= 0) blow(s, m, p, 0.34, r, { cd: m.d.cd || 1.2 }); } else go(o, ux, uz, m.v); }
// Nobody about: it eats, walks a little, looks around. A wolf looks for its dinner.
function graze(s, m, dt, o) {
  m.st = null; if (m.t === 'lobo') { let q = m.prey && s.beasts.find(b => b.id === m.prey); if (!q && s.time > (m.full || 0) && s.every('prey' + m.id, 2)) { q = s.beasts.find(b => b.d.shy && hyp(b.x - m.x, b.z - m.z) < 26); m.prey = q?.id; } if (q) { const dx = q.x - m.x, dz = q.z - m.z, e = hyp(dx, dz) || 1; q.scare = [m.x, m.z, s.time + 1]; if (e < m.r + 0.9) { s.say('die', q.id, q.t, q.x, q.y, q.z, 0); s.beasts.splice(s.beasts.indexOf(q), 1); q.dead = 1; m.prey = 0; m.full = s.time + 60; m.wx = m.x; m.wz = m.z; m.wt = s.time + 9; tell(s, m, 0.3); } else go(o, dx, dz, m.v * 1.2); return; } }
  if (s.time > m.wt) { m.wt = s.time + 4 + s.rnd() * 8; const a = s.rnd() * TAU, r = 4 + s.rnd() * 9; m.wx = m.x + Math.cos(a) * r; m.wz = m.z + Math.sin(a) * r; const k = hyp(m.wx, m.wz); if (k < s.R + 5) { m.wx *= (s.R + 9) / (k || 1); m.wz *= (s.R + 9) / (k || 1); } } const dx = m.wx - m.x, dz = m.wz - m.z; if (hyp(dx, dz) > 1) go(o, dx, dz, m.v * 0.28);
}
export function beast(s, m, dt) {
  if (m.path) { const h = s.S.hap; m.stun = 0; if (s.effects(m, dt) || !h) return; const [x, z] = M.hapPos(h, s.S.played), dx = x - m.x, dz = z - m.z, g = hyp(dx, dz); m.go = m.d.v * (m.cold > 0 ? 0.6 : 1); if (g > 0.05) { const k = Math.min(g, m.go * 1.4 * dt); m.x += (dx / g) * k; m.z += (dz / g) * k; s.turn(m, Math.atan2(h.x2 - m.x, h.z2 - m.z), dt, 0.5); } m.y += (Math.max(0, s.isle.h(m.x, m.z)) - m.y) * Math.min(1, dt * 2); return; }
  if (s.effects(m, dt)) return; const d = m.d; s.drift(m, dt); m.cd -= dt; if (m.act > 0) m.act -= dt;
  if (!(m.think > s.time)) {
    m.think = s.time + 0.3 + s.rnd() * 0.2; const r = d.shy || (m.mad ? 48 : d.mad || TOUCHY[m.t] || 0); let p = r ? s.close(m, r * 1.8) : null; if (p && !m.mad && hyp(p.x - m.x, p.z - m.z) > r * loud(p) * (d.shy ? 1.1 : m.st ? 1.9 : 1)) p = null;
    // The light of the beacon keeps them off, and whoever is inside is left in peace.
    if (p && !d.shy && s.near(p) && !m.brood) { p = null; m.mad = 0; } if (!p) m.mad = 0; m.tp = p ? p.uid : null;
  }
  const p = m.tp ? s.S.ps[m.tp] : null, foe = p && !p.dead ? p : null, o = { gx: 0, gz: 0, v: 0, face: null, k: 6, alt: d.fly || 0, run: 0 }; m.hurt_ = m.mad && m.hp < m.mhp;
  if (m.scare && m.scare[2] > s.time) { go(o, m.x - m.scare[0], m.z - m.scare[1], m.v); o.run = 1; }
  else if (!foe) graze(s, m, dt, o); else { const dx = foe.x - m.x, dz = foe.z - m.z, dT = hyp(dx, dz) || 0.01, c = { dT, ux: dx / dT, uz: dz / dT }; if (d.shy) { const k = Math.sin(s.time * 2.6 + m.id * 3) * 0.55; go(o, -c.ux - c.uz * k, -c.uz + c.ux * k, m.v); o.run = 1; } else if (!m.brood && m.st !== 'charge' && !(m.air > 0) && hyp(m.x, m.z) < s.R + 1) go(o, m.x, m.z, m.v); else (m.brood ? brawl : LIFE[m.t] || brawl)(s, m, foe, c, o); }
  if (m.gone) { const i = s.beasts.indexOf(m); if (i >= 0) s.beasts.splice(i, 1); s.say('away', m.id); return; }
  const v = o.v * (m.cold > 0 ? 0.5 : 1) * (m.slowT > 0 ? m.slowK : 1) * (m.act > 0 && !o.run ? 0 : 1), g = hyp(o.gx, o.gz); m.bump = null;
  if (flying(m, dt)) m.go = 0; else if (v > 0 && g > 0) { const nx = m.x + (o.gx / g) * v * dt, nz = m.z + (o.gz / g) * v * dt; if (s.isle.h(nx, nz) > 0.3 && !s.isle.lava(nx, nz)) { m.x = nx; m.z = nz; m.go = v; } else { m.wt = 0; m.go = 0; m.side = -(m.side || 1); if (m.st === 'charge') m.stT = 0; } s.turn(m, o.face ?? Math.atan2(o.gx, o.gz), dt, o.k); } else { m.go = 0; if (o.face !== null) s.turn(m, o.face, dt, o.k); }
  if (!d.fly && !(m.air > 0)) m.bump = trunks(s, m, 0); if (hyp(m.x, m.z) < 66) s.base.push(m, m.r, m.y, m.h, 0); const gy = s.base.ground(m.x, m.z, m.y, 1); if (d.fly) m.y += clamp(gy + o.alt - m.y, -8 * dt, 5 * dt); else if (m.vy || m.y > gy + 0.25) { m.vy = (m.vy || 0) - 14 * dt; m.y += m.vy * dt; if (m.y <= gy) { m.y = gy; m.vy = 0; } } else m.y += (gy - m.y) * Math.min(1, dt * 10); if (!foe && !m.prey) m.act = Math.min(m.act, 0.5);
}

// ---------------- The wood listens ----------------
// Chopping, breaking stone and shooting are heard. Half way something howls; when it is full, a party comes, from where one is not looking.
export function noise(s, p, n) {
  const S = s.S, me = s.own(p); if (S.phase !== 'day' || p.dead || !(n > 0)) return; me.noisy = s.time; me.noise = Math.min(100, (me.noise || 0) + n * (s.near(p) ? 0.25 : 1) * (me.deaf > s.time ? 0.3 : 1)); if (me.noise >= 55 && !me.heard) { me.heard = 1; s.say('hear', p.uid); }
  if (me.noise >= 100) { if ((S.day > 1 || S.t > 110) && hunt(s, p)) { me.noise = 0; me.heard = 0; me.deaf = s.time + 85; } else me.noise = 88; } level(p, me);
}
const level = (p, me) => { const q = Math.round((me.noise || 0) / 5) * 5; if ((p.noise || 0) !== q) p.noise = q; };
export function hush(s, p) { const me = s.own(p); if (!me.noise) return; if (s.S.phase !== 'day') me.noise = 0; else if (s.time - me.noisy > 2.5) me.noise = Math.max(0, me.noise - 2.4); if (me.noise < 30) me.heard = 0; level(p, me); }
const POOL = (s, max, f) => { const n = s.S.n + 1; return Object.entries(MOBS).filter(([k, m]) => m.from <= n && m.cost <= max && m.go !== 'fly' && !m.boom && !m.lob && !m.jam && f(m, k)); };
export function hunt(s, p) {
  const S = s.S, r = s.rnd, band = s.id++; let at = null; if (S.nem?.on) return 0; for (let i = 0; i < 16 && !at; i++) { const a = p.yaw + (r() - 0.5) * 4.6, d = 38 + r() * 14, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (s.isle.h(x, z) > 0.6 && !s.isle.lava(x, z) && hyp(x, z) > s.R + 6) at = [x, z]; } if (!at || s.mobs.length > MAX - 6) return 0;
  let left = (2.4 + S.day * 1.3 + hyp(p.x, p.z) / 110) * s.diff.n, n = 0; while (left > 0.9 && n < 8) { const l = POOL(s, left + 0.4, () => true); if (!l.length) break; const [t, d] = l[Math.floor(r() ** 0.8 * l.length)], m = s.spawn(t, at[0] + (r() - 0.5) * 6, at[1] + (r() - 0.5) * 6, { n: S.n + 1, camp: 'hunt' }); m.hunt = p.uid; m.band = band; m.mad = 1; left -= d.cost; n++; }
  if (n) { s.hunts.set(band, { left: n, uid: p.uid, n }); s.say('hunt', p.uid, n, Math.round(at[0]), Math.round(at[1])); } return n;
}
// The last of a party: it was worth it.
export function hunted(s, m) { const h = m.band && s.hunts.get(m.band); if (!h || --h.left > 0) return; s.hunts.delete(m.band); const S = s.S, p = S.ps[h.uid]; S.st.hunts = (S.st.hunts || 0) + 1; const k = Math.round((5 + S.day * 1.5 + h.n * 2) * s.diff.amber); S.store.ambar = (S.store.ambar || 0) + k; s.xp(14 + 5 * h.n + 3 * S.n); if (p) s.say('hunted', p.uid, k); }

// ---------------- Who is about ----------------
export function wild(s) {
  const S = s.S, r = s.rnd, ppl = s.alive, far = (o, d) => !ppl.some(p => hyp(p.x - o.x, p.z - o.z) < d); for (const o of s.isle.pois) if (!S.seen[o.kind + o.id] && !far(o, 62)) S.seen[o.kind + o.id] = 1; for (const b of [...s.beasts]) if (!b.path && far(b, 95)) { s.beasts.splice(s.beasts.indexOf(b), 1); s.say('away', b.id); }
  const calm = S.day === 1 && S.t < 75 && S.phase === 'day', fierce = s.beasts.filter(b => b.d.dmg && !b.path).length;
  if (ppl.length && s.beasts.length < 10 + ppl.length * 4) {
    const p = ppl[Math.floor(r() * ppl.length)], a = r() * TAU, d = 36 + r() * 34, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, h = s.isle.h(x, z); if (h > 0.9 && hyp(x, z) > s.R + 8 && !s.isle.lava(x, z) && far({ x, z }, 30)) {
      const bio = s.isle.biome(x, z, h), l = Object.entries(BEASTS).filter(([, b]) => b.in.includes(bio)), meek = l.filter(([, b]) => !b.dmg), bad = calm || fierce > 3 + ppl.length + S.day / 4 ? [] : l.filter(([, b]) => b.dmg), pool = bad.length && (!meek.length || r() < clamp(0.34 + S.day * 0.025 + hyp(x, z) / 900 + (S.phase === 'night' ? 0.2 : 0), 0, 0.72)) ? bad : meek;
      if (pool.length) { const [t] = pool[Math.floor(r() * pool.length)], n = t === 'lobo' ? 1 + (S.day > 1 ? 1 : 0) + (S.day > 3 ? 1 : 0) + (S.day > 9 ? 1 : 0) + (ppl.length > 1 ? 1 : 0) : t === 'avispon' ? 2 + (S.day > 5 ? 1 : 0) : t === 'ciervo' ? 1 + Math.floor(r() * 3) : t === 'conejo' ? 1 + Math.floor(r() * 2) : 1, band = n > 1 ? s.id++ : 0; for (let i = 0; i < n; i++) born(s, t, x + (i % 2) * 2.4, z + (i >> 1) * 2.4, { band }); }
    }
  }
  if (S.phase === 'day' && !calm) for (const p of ppl) snare(s, p);
  s.campOk = s.campOk || new Set(); for (const o of s.isle.pois) if (o.kind === 'camp' && !S.opened[o.id] && !s.campOk.has(o.id) && !far(o, 60)) {
    s.campOk.add(o.id); const n = Math.max(1, o.lvl * 3 - 2 + (S.isle - 1) * 20), pool = Object.entries(MOBS).filter(([k, m]) => m.from <= n + 1 && m.cost < 9 && k !== 'erizo' && m.go === 'walk'); for (let i = 0; i < 4 + o.lvl; i++) { const [t] = pool[Math.floor(r() * pool.length)], a = r() * TAU, x = o.x + Math.cos(a) * 5, z = o.z + Math.sin(a) * 5, m = s.spawn(t, x, z, { n, camp: o.id, home: [x, z], el: i === 0 && o.lvl > 1 ? Object.keys(M.ELITES)[Math.floor(r() * 5)] : null }); m.nest = m.calm = 1; }
  }
  for (const m of [...s.mobs]) if (m.camp && m.camp !== 'hap' && !m.nem && far(m, 105)) { s.mobs.splice(s.mobs.indexOf(m), 1); s.say('away', m.id); s.campOk.delete(m.camp); if (m.band) s.hunts.delete(m.band); }
}
export function born(s, t, x, z, o = {}) { const S = s.S, b = BEASTS[t], isle = 1 + (S.isle - 1) * 0.6, k = M.hpMul(S.n + 1) ** 0.7 * isle, f = M.dmgMul(S.n + 1) ** 0.8 * isle, m = { id: s.id++, t, d: b, x, z, y: s.isle.h(x, z) + (b.fly || 0), a: s.rnd() * TAU, hp: b.hp * k * (o.k || 1), mhp: b.hp * k * (o.k || 1), dmg: (b.dmg || 0) * f * s.diff.dmg, v: b.v, r: b.r, h: b.h, cd: 1, kx: 0, kz: 0, vy: 0, act: 0, wx: x, wz: z, wt: 0, band: o.band || 0, mad: o.mad || 0, brood: o.brood || 0 }; s.beasts.push(m); return m; }
// Something under the leaves, right where one is going. Whoever looks at the ground sees it breathe.
export function snare(s, p, sure) {
  const S = s.S, me = s.own(p), r = s.rnd; if (!sure && (S.nem?.on || hyp(p.x, p.z) < s.R + 24 || me.trap > s.time || !(p.act & 1) || p.act & 32 || r() > 0.03 + Math.min(0.04, S.day * 0.004))) return 0; const v = hyp(me.vx || 0, me.vz || 0), a = (v > 1 ? Math.atan2(me.vx, me.vz) : p.yaw + Math.PI) + (r() - 0.5) * 0.7, d = 13 + r() * 5, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, h = s.isle.h(x, z); if (h < 0.7 || s.isle.lava(x, z) || s.isle.slope(x, z) > 0.8 || s.isle.pois.some(o => hyp(o.x - x, o.z - z) < 14)) return 0;
  const l = POOL(s, S.day < 3 ? 1 : S.day < 8 ? 3 : 9, (m, k) => m.at === 'player' || k === 'cangrejo'), [t, b] = l[Math.floor(r() * l.length)], n = clamp(Math.round((2.2 + S.day * 0.5) / b.cost), 1, b.cost > 1 ? 3 : 4), band = s.id++; me.trap = s.time + 80; for (let i = 0; i < n; i++) { const q = s.spawn(t, x + (r() - 0.5) * 4, z + (r() - 0.5) * 4, { n: S.n + 1, camp: 'hunt' }); q.lurk = 50; q.band = band; q.under = 1; } return n;
}
