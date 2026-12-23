// ÚLTIMA SEÑAL: El Rastreador. One enemy that remembers: it follows whoever goes far from the light, runs away when it is badly hurt, leaves a trail of blood
// to where it licks its wounds, and if nobody finishes it there it comes back some days later, stronger. Each one killed for good leaves room for a worse one.
import * as M from '../marea-model.js';
import { after, ahead, armed, bear, blow, born, can, eyed, flying, hidden, loud, pounce, tell, trunks } from './brains.js';

const { clamp } = M, hyp = Math.hypot, TAU = Math.PI * 2, r1 = v => Math.round(v * 10) / 10;
export const NEM = Object.freeze({ day: 4, flee: 0.38, heal: 0.64, den: 75, far: 64 });
export const fresh = () => ({ l: 1, day: NEM.day, on: 0, trail: [], den: null, won: 0 });
// An older save, or one that was left in the middle: nobody is after anybody when it opens.
export const mend = N => { const n = (v, d) => (Number.isFinite(v) ? v : d), o = N && typeof N === 'object' ? N : {}; return { l: Math.round(clamp(n(o.l, 1), 1, 99)), day: Math.round(n(o.day, NEM.day)), on: 0, trail: [], den: null, won: Math.round(clamp(n(o.won, 0), 0, 1e6)) }; };
const state = (m, s, st, secs) => { m.st = st; m.stT = s.time + secs; };
const good = (s, x, z) => s.isle.h(x, z) > 0.8 && !s.isle.lava(x, z) && s.isle.slope(x, z) < 0.95 && hyp(x, z) < 400;
const lit = (s, o) => hyp(o.x, o.z) < s.R + 5;

// ---------------- When it comes ----------------
// By day, with time ahead, when there is nothing else going on and somebody has been far from the light for a while.
export function step(s, dt) {
  const S = s.S, N = S.nem, m = s.mobs.find(q => q.nem); if (m) return; if (N.on) { N.on = 0; N.trail = []; N.den = null; }
  if (S.phase !== 'day' || S.day < N.day || S.hap || S.t < 50 || s.dayLen() - S.t < 130 || s.mobs.some(q => q.boss) || s.hunts.size) return;
  for (const p of s.alive) { const me = s.own(p); me.away = hyp(p.x, p.z) > Math.max(NEM.far, s.R + 18) && !(p.act & 32) ? (me.away || 0) + dt : 0; if (me.away > 12) { me.away = 0; if (come(s, p)) return; } }
}
export function come(s, p, near = 0) {
  const S = s.S, N = S.nem; let at = null; for (let i = 0; i < 40 && !at; i++) { const a = p.yaw + (s.rnd() - 0.5) * (1.4 + i * 0.1), d = near || 40 + s.rnd() * 12, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (good(s, x, z) && hyp(x, z) > s.R + 10) at = [x, z]; } if (!at) return null;
  const m = s.spawn('rastreador', at[0], at[1], { n: S.n + 1, camp: 'nem' }), k = Math.min(9, N.l - 1); m.nem = 1; m.mad = 1; m.hunt = p.uid; { const c = M.crowd(Math.max(1, s.people.length)); m.hp = m.mhp *= (1 + 0.26 * k) * (c.boss / c.hp); } m.dmg *= 1 + 0.08 * k; m.v *= 1 + Math.min(0.18, 0.03 * k); m.side = s.rnd() < 0.5 ? -1 : 1; m.a = bear(m, p); state(m, s, 'stalk', 13 + s.rnd() * 6); m.sinceT = s.time; N.on = 1; N.trail = []; N.den = null; s.say('nem', 'near', p.uid, N.l, m.id, r1(m.x), r1(m.z)); return m;
}
// It goes without being beaten: into the wood, and nobody sees it any more. grown: it has had time to heal.
export function leave(s, m, why, grown) { const S = s.S, N = S.nem, i = s.mobs.indexOf(m); if (i >= 0) s.mobs.splice(i, 1); s.say('away', m.id); N.on = 0; N.trail = []; N.den = null; if (grown) N.l++; N.day = S.day + (grown ? 2 : 1) + (s.rnd() < 0.4 ? 1 : 0); s.say('nem', why, m.hunt, N.l); }
// Killed for good. There is always another one, and it has learnt.
export function down(s, m, p) {
  const S = s.S, N = S.nem, k = N.l; N.on = 0; N.trail = []; N.den = null; N.won++; S.st.nem = (S.st.nem || 0) + 1; S.st.nemL = Math.max(S.st.nemL || 0, k); N.l = Math.max(k - 1, N.won) + 1; N.day = S.day + 4 + (s.rnd() < 0.5 ? 1 : 0);
  const amb = Math.round((36 + 9 * S.n + 14 * k) * s.diff.amber); S.store.ambar = (S.store.ambar || 0) + amb; S.store.perla = (S.store.perla || 0) + 1 + (k > 2 ? 1 : 0); s.xp(110 + 45 * k + 16 * S.n); if (!S.offer) s.offerRelic(); s.say('nem', 'dead', p?.uid || m.hunt, k, amb);
}

// ---------------- What it does ----------------
const den = (s, m, p) => { let b = null; for (let i = 0; i < 80; i++) { const a = bear(p, m) + (s.rnd() - 0.5) * (1 + i * 0.05), d = 62 + s.rnd() * 34, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (!good(s, x, z) || hyp(x, z) < s.R + 40) continue; let bad = 0; for (let q = 0.1; q < 1; q += 0.08) if (s.isle.h(m.x + (x - m.x) * q, m.z + (z - m.z) * q) < 0.2 || s.isle.lava(m.x + (x - m.x) * q, m.z + (z - m.z) * q)) bad++; for (const n of s.isle.near(x, z, 6)) if (n.s && !s.S.gone[n.i]) bad -= 0.12; if (!b || bad < b.bad) b = { x, z, bad }; if (i > 24 && b.bad < -0.4) break; } return b || { x: m.x - (p.x - m.x), z: m.z - (p.z - m.z) }; };
const drip = (s, m) => { const T = s.S.nem.trail, l = T[T.length - 1]; if (!l || hyp(l[0] - m.x, l[1] - m.z) > 2.6) { if (T.length < 60) T.push([r1(m.x), r1(m.z)]); } };
function flee(s, m, p) { const N = s.S.nem, d = den(s, m, p); m.fled = 1; m.quit = 1; m.act = 0; N.on = 2; N.den = [r1(d.x), r1(d.z)]; N.trail = [[r1(m.x), r1(m.z)]]; state(m, s, 'flee', 26); s.say('nem', 'flee', p.uid, N.l, m.id); }
// Straight on, and round whatever is in the way.
function walk(s, m, x, z, v, dt, face = null) {
  const g = hyp(x, z) || 1; let gx = x / g, gz = z / g; if (m.turnT > s.time) { const c = Math.cos(m.turnA), q = Math.sin(m.turnA); [gx, gz] = [gx * c + gz * q, gz * c - gx * q]; }
  v *= (m.cold > 0 ? 0.55 : 1) * (m.slowT > 0 ? m.slowK : 1); const nx = m.x + gx * v * dt, nz = m.z + gz * v * dt; if (s.isle.h(nx, nz) > 0.1 && !s.isle.lava(nx, nz)) { m.x = nx; m.z = nz; m.go = v; } else { m.go = 0; m.side = -m.side; m.turnT = s.time + 1.3; m.turnA = (s.rnd() < 0.5 ? -1 : 1) * (1.2 + s.rnd() * 0.8); }
  s.turn(m, face ?? Math.atan2(gx, gz), dt, 7);
}
export function mob(s, m, dt) {
  if (s.effects(m, dt)) return; const S = s.S, N = S.nem; m.cd -= dt; s.drift(m, dt); if (m.act > 0) m.act -= dt; m.go = 0; m.low = 0;
  let p = S.ps[m.hunt]; if (!p || p.dead || !s.on.has(m.hunt) || (m.last && m.last !== m.hunt && s.time > (m.swap || 0))) { const q = S.ps[m.last], b = q && !q.dead && s.on.has(q.uid) && hyp(q.x - m.x, q.z - m.z) < 40 ? q : s.close(m, 90); m.swap = s.time + 7; if (b) { p = b; m.hunt = b.uid; } else if (!p || p.dead || !s.on.has(m.hunt)) p = null; }
  if (S.phase !== 'day') return leave(s, m, m.fled ? 'healed' : 'dusk', m.fled); if (!p) return leave(s, m, m.fled ? 'lost' : 'fed', m.fled);
  const dx = p.x - m.x, dz = p.z - m.z, dT = hyp(dx, dz) || 0.01, ux = dx / dT, uz = dz / dT, eye = eyed(p, m), busy = m.act > 0, face = Math.atan2(ux, uz), k = N.l, fury = m.fury ? 1.15 : 1, reach = m.r + 1.5, side = m.side;
  if (!m.fled && m.hp < m.mhp * NEM.flee && !(m.air > 0)) flee(s, m, p); if (dT > 150 && m.st !== 'flee' && m.st !== 'den') return leave(s, m, 'lost', 0);
  if (!flying(m, dt)) switch (m.st) {
    // Out of sight, going round. If one looks straight at it, it hides; if one is busy, or turns one's back, it comes.
    case 'stalk': {
      m.low = 1; if (s.every('twig', 3.1)) s.say('nem', 'twig', p.uid, k, m.id, r1(m.x), r1(m.z)); const R = Math.max(15, 27 - (s.time - m.sinceT) * 0.55), q = clamp((dT - R) / 4, -1, 1), seen = eye < 0.22 && dT < 42 && !hidden(s, m, p); m.seen = seen ? (m.seen || 0) + dt : Math.max(0, (m.seen || 0) - dt * 0.5);
      if (seen && m.seen > 0.55 && s.time > (m.hopT || 0)) { m.hopT = s.time + 2.6; m.side = -side; m.rushT = s.time + 1.2; m.shy = (m.shy || 0) + 1; s.say('nem', 'seen', p.uid, k, m.id); } const run = m.rushT > s.time;
      walk(s, m, -uz * m.side * (run ? 1.6 : 1) + ux * q, ux * m.side * (run ? 1.6 : 1) + uz * q, m.v * (run ? 1.35 : dT > R + 9 ? 1.15 : 0.62), dt); if (run) m.low = 0;
      if (lit(s, p)) { m.wait = (m.wait || 0) + dt; if (m.wait > 14) return leave(s, m, 'light', 0); } else if (m.hp < m.mhp || m.shy > 2 || (s.time > m.stT && (eye > 1.1 || p.act & 16 || s.time > m.stT + 5))) { m.wait = 0; s.say('nem', 'fight', p.uid, k, m.id); state(m, s, 'rush', 5); } break;
    }
    // It comes weaving, and jumps from far away to where one is going to be.
    case 'rush': { const w = Math.sin(s.time * 4.4 + m.id) * 0.38 * clamp((dT - 6) / 8, 0, 1); walk(s, m, ux - uz * w, uz + ux * w, m.v * 1.62 * fury, dt); if (dT < 8.6 && Math.abs(p.y - m.y) < 2.6 && m.cd <= 0) { m.combo = 0; leap(s, m, p, reach, fury); } else if (s.time > m.stT || lit(s, m)) state(m, s, 'prowl', 1.6); break; }
    case 'air': s.turn(m, face, dt, 5); if (s.time > m.stT) state(m, s, 'prowl', 1); break;
    // On the ground after the jump: for a moment it is open, and then the claws, once or more.
    case 'land': { s.turn(m, face, dt, 3); if (s.time < m.stT) break; const n = 1 + (k > 1 ? 1 : 0) + (m.fury ? 1 : 0); if (m.combo < n && dT < reach + 1.6 && Math.abs(p.y - m.y) < 2.4) { m.combo++; const w = m.combo > 1 ? 0.36 : 0.48; blow(s, m, p, w, reach + 0.3, { lunge: 7, k: 0.8, cd: 0.6 }); state(m, s, 'land', w + 0.32); } else state(m, s, 'back', 1 + s.rnd() * 0.7); break; }
    case 'back': walk(s, m, -ux - uz * side * 0.8, -uz + ux * side * 0.8, m.v * 1.25, dt); if (s.time > m.stT || dT > 15) state(m, s, 'prowl', (m.fury ? 0.6 : 1) + s.rnd() * 1.1); break;
    // Round one, looking, choosing how.
    case 'prowl': {
      const R = 10.5, q = clamp((dT - R) / 3, -1, 1); if (!busy) walk(s, m, -uz * side + ux * q * 1.2, ux * side + uz * q * 1.2, m.v * (dT > R + 8 ? 1.3 : 0.72), dt, dT < 22 ? face : null); else s.turn(m, face, dt, 6); m.low = 0.5; if (s.time < m.stT || busy) break; if (lit(s, p)) { m.wait = (m.wait || 0) + 1; if (m.wait > 8) return leave(s, m, 'light', 0); state(m, s, 'prowl', 1.8); break; } m.wait = 0;
      if (k > 2 && !m.called && m.hp < m.mhp * 0.72) { m.called = 1; tell(s, m, 1.1); s.say('howl', m.x, m.y, m.z); for (let i = 0; i < Math.min(4, k - 1); i++) { const a = s.rnd() * TAU, x = p.x + Math.cos(a) * 26, z = p.z + Math.sin(a) * 26; if (good(s, x, z)) born(s, 'lobo', x, z, { band: 900000 + m.id, mad: 1 }); } s.say('nem', 'pack', p.uid, k, m.id); state(m, s, 'prowl', 1.6); }
      else if (k > 1 && dT > 6 && dT < 24 && s.time > (m.quillT || 0) && !hidden(s, m, p) && s.rnd() < 0.5) quill(s, m, p, k); else { if (s.rnd() < 0.4) m.side = -side; state(m, s, 'rush', 4); s.say('cry', m.id); } break;
    }
    // Away with what is left, bleeding all along. Whoever follows finds it.
    case 'flee': { const [x, z] = N.den, e = hyp(x - m.x, z - m.z); drip(s, m); walk(s, m, x - m.x, z - m.z, 9.6, dt); if (e < 2.4 || s.time > m.stT) { N.den = [r1(m.x), r1(m.z)]; drip(s, m); N.trail.push([...N.den]); N.on = 3; m.healT = s.time; state(m, s, 'den', NEM.den); s.say('nem', 'den', p.uid, k, m.id); } break; }
    case 'den': {
      m.low = 2; m.hp = Math.min(m.mhp * NEM.heal, m.hp + m.mhp * 0.006 * dt); const q = s.close(m, 46), hurt = m.hp < (m.was || 0) - 1; m.was = m.hp; if (q && s.time > m.stT - 20) m.stT = Math.min(m.stT + dt, m.healT + NEM.den * 1.8);
      if (hurt || (q && hyp(q.x - m.x, q.z - m.z) < 12.5 * Math.min(1.3, loud(q) + 0.3))) { m.hunt = (q || p).uid; m.fury = 1; m.quit = 0; m.cd = 0.3; m.combo = 0; N.on = 4; tell(s, m, 1); s.say('nem', 'wake', m.hunt, k, m.id); state(m, s, 'prowl', 1.15); } else if (s.time > m.stT) return leave(s, m, 'healed', 1); break;
    }
    default: state(m, s, 'prowl', 1);
  } else m.go = 0;
  if (!(m.air > 0) && hyp(m.x, m.z) > 24) { const b = trunks(s, m, 0); if (b && m.st === 'flee') { m.turnT = s.time + 0.4; m.turnA = m.id & 1 ? 0.9 : -0.9; } } if (hyp(m.x, m.z) < 66) s.base.push(m, m.r, m.y, m.h, 0);
  const gy = s.base.ground(m.x, m.z, m.y, 1); if (m.vy || m.y > gy + 0.25) { m.vy = (m.vy || 0) - 14 * dt; m.y += m.vy * dt; if (m.y <= gy) { m.y = gy; m.vy = 0; } } else m.y += (gy - m.y) * Math.min(1, dt * 11); s.crowdOut(m);
  // Out of the sights: a step to one side, not always, and never twice in a row.
  if ((m.st === 'prowl' || m.st === 'rush') && !busy && !(m.air > 0) && dT > 5 && dT < 26 && s.time > (m.evT || 0)) { m.evT = s.time + 0.4; if (armed(p) && eye < 0.09 && s.rnd() < 0.34 + 0.04 * Math.min(6, k)) { const q = s.rnd() < 0.5 ? -1 : 1; m.evT = s.time + 1.9 + s.rnd(); m.air = 0.3; m.vx = -uz * q * 10; m.vz = ux * q * 10; m.vy = 2.4; s.say('hop', m.id); } }
}
// It gathers itself with a roar, and flies: stepping aside at the right moment leaves it on the ground with its belly to the air.
function leap(s, m, p, reach, fury) {
  const w = m.fury ? 0.42 : 0.55, T = 0.46; m.cd = 1.1; s.say('nem', 'leap', p.uid, 0, m.id); pounce(s, m, p, w, reach + 0.5, 1.2 * fury, T); state(m, s, 'air', w + T + 0.3); after(s, w + T + 0.02, () => { if (!can(m)) return; if (hyp(p.x - m.x, p.z - m.z) > reach + 1.2) { m.stun = Math.max(m.stun || 0, 0.9); m.weak = s.time + 1.4; } state(m, s, 'land', 0.4); });
}
// The mane stands up, and what is in it flies in a fan. Between two there is room for one.
function quill(s, m, p, k) { const w = 0.75, n = Math.min(9, 3 + k); m.quillT = s.time + 7; tell(s, m, w); s.say('nem', 'quill', p.uid, k, m.id); state(m, s, 'prowl', w + 0.9); after(s, w, () => { if (!can(m) || p.dead) return; const d = hyp(p.x - m.x, p.z - m.z) || 1, [ax, az] = ahead(s, p, (d / 24) * 0.5), a0 = Math.atan2(ax - m.x, az - m.z); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.13; s.lob('arpon', m, m.x + Math.sin(a) * d, p.y + 1, m.z + Math.cos(a) * d, 24, { dmg: m.dmg * 0.42, g: 3 }); } }); }
