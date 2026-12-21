// DERIVA: gifted Vítreos (César, 21-12-2026: «sube un poco la dificultad añadiendo a cada oleada más criaturas con habilidades»). A few ordinary
// creatures of every wave from M.GIFT_FROM carry one gift each (M.GIFTS): they come on top of the wave, with a coloured ring and a crystal over
// their heads, and what they do is always announced (a mark on the floor, a shout) so it can be answered.
//   act(g, e, dt)   every frame while it is inside        die(g, e)   when it falls
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hex = c => `#${c.toString(16).padStart(6, '0')}`;
const ok = (g, e) => g.phase === 'wave' && e.hp > 0 && g.enemies.includes(e), inside = o => o.state === 'inside' && o.hp > 0;
const things = (g, at, r) => [...g.structures.filter(s => !s.dead && s.type !== 'wall' && hyp(s, at) < r).map(s => ({ x: s.x, z: s.z, s })), ...g.robots.filter(q => hyp(q.pos, at) < r).map(q => ({ x: q.pos.x, z: q.pos.z, q })), ...(!g.player.dead && hyp(g.player.pos, at) < r ? [{ x: g.player.pos.x, z: g.player.pos.z }] : [])];
const pick = l => l[Math.floor(Math.random() * l.length)];
const EVERY = { artillera: 7, curandera: 5, saltadora: 7, cargada: 6.5, garfio: 8, tambor: 8, escarcha: 6 };
// A frame-by-frame effect that ends when `fn` returns false.
const run = (g, fn, objs = []) => g.hz.custom((h, dt) => { if (fn(h, dt) === false) h.done = true; }, objs);
// Shares of the life of whatever is caught (walls take double), never a fixed number: it bites the same at wave 20 and at 2000.
const bite = (g, on, share, you, from = null) => {
  for (const s of g.structures) if (!s.dead && on(s)) g.damageStructure(s, s.maxHp * share * (s.type === 'wall' ? 2 : 1), true);
  for (const r of [...g.robots]) if (on(r.pos)) g.damageRobot(r, r.maxHp * share, true);
  for (const a of [...g.allies]) if (on(a.pos)) g.damageAlly(a, a.maxHp * share);
  for (const m of g.machines) if (!m.dead && on(m)) g.damageMachine(m, m.maxHp * share * 0.4);
  if (!g.player.dead && on(g.player.pos)) g.hurtPlayer(g.playerMax() * you, from);
};
const boom = (g, x, z, r, share, you, color) => { g.explosionFx(x, z, r * 0.8, color, 0.5); g.ringFx(x, 0.2, z, color, r, 0.4); g.addShake(0.25); bite(g, p => hyp(p, { x, z }) < r, share, you, { pos: { x, z } }); };

const DO = {
  artillera(g, e, c) {
    const t = pick(things(g, e.pos, 11)); if (!t) return false; g.shout(e, '¡FUEGO!', hex(c)); g.burst(e.pos.x, 1.2, e.pos.z, c, 12, 3);
    const m = new THREE.Mesh(V.BOX, V.mat(c, c)); m.scale.setScalar(0.32); const x0 = e.pos.x, z0 = e.pos.z;
    run(g, h => { const k = Math.min(1, h.t / 1.5); m.position.set(x0 + (t.x - x0) * k, 0.8 + Math.sin(k * Math.PI) * 6, z0 + (t.z - z0) * k); m.rotation.x = h.t * 9; return k < 1; }, [m]);
    g.hz.circle(t.x, t.z, 1.9, 1.5, () => { if (g.phase === 'wave') boom(g, t.x, t.z, 1.9, 0.18, 0.13, c); }, c);
  },
  curandera(g, e, c) {
    const l = g.enemies.filter(o => o !== e && inside(o) && !o.def.static && o.hp < o.maxHp * 0.9 && (o.healedN || 0) < 2 && hyp(o.pos, e.pos) < 6).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 5); if (!l.length) return false;
    g.shout(e, 'Cura a los suyos', hex(c)); for (const o of l) { o.healedN = (o.healedN || 0) + 1; o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o.def.boss ? 0.01 : 0.15)); g.lightning([v3(e.pos.x, 0.9, e.pos.z), v3(o.pos.x, 0.7, o.pos.z)], c); g.burst(o.pos.x, 0.8, o.pos.z, c, 4, 1.4); }
  },
  saltadora(g, e, c) {
    const d = Math.hypot(e.pos.x, e.pos.z); if (d < 6) return false; const L = Math.min(6.5, d - 3), x = e.pos.x * (1 - L / d), z = e.pos.z * (1 - L / d); if (!g.walkable(Math.round(x), Math.round(z))) return false;
    g.shout(e, '¡SALTA!', hex(c)); const a = e.pos.clone(); e.holdT = Math.max(e.holdT || 0, 1.1);
    g.hz.circle(x, z, 1.8, 1, () => { if (!ok(g, e)) return; e.pos.set(x, 0, z); e.jumpY = 0; boom(g, x, z, 1.8, 0.12, 0.12, c); for (const r of g.robots) if (hyp(r.pos, { x, z }) < 2) r.stunT = Math.max(r.stunT || 0, 1); }, c);
    run(g, h => { if (!ok(g, e)) return false; const k = Math.min(1, h.t); e.pos.set(a.x + (x - a.x) * k, 0, a.z + (z - a.z) * k); e.jumpY = Math.sin(k * Math.PI) * 2.6; return k < 1; });
  },
  cargada(g, e, c) {
    const t = pick(things(g, e.pos, 9)); if (!t) return false; const a = Math.atan2(t.x - e.pos.x, t.z - e.pos.z), { x, z } = e.pos, L = 10; g.shout(e, 'Carga el rayo', hex(c)); e.holdT = Math.max(e.holdT || 0, 1.2);
    g.hz.line(x, z, a, L, 1.1, 1.15, () => {
      if (!ok(g, e)) return; const end = v3(x + Math.sin(a) * L, 0.7, z + Math.cos(a) * L); for (let i = 0; i < 3; i++) g.lightning([v3(x, 0.9, z), end], i ? 0xffffff : c); g.addShake(0.2);
      bite(g, p => { const f = (p.x - x) * Math.sin(a) + (p.z - z) * Math.cos(a); return f > 0 && f < L && Math.abs((p.x - x) * Math.cos(a) - (p.z - z) * Math.sin(a)) < 0.9; }, 0.14, 0.16, e);
    }, c);
  },
  garfio(g, e, c) {
    const r = g.robots.filter(q => hyp(q.pos, e.pos) < 8 && hyp(q.pos, e.pos) > 2 && !(q.stunT > 0)).sort((a, b) => hyp(a.pos, e.pos) - hyp(b.pos, e.pos))[0], you = !r && !g.player.dead && hyp(g.player.pos, e.pos) < 7 && hyp(g.player.pos, e.pos) > 2 ? g.player : null, t = r || you; if (!t) return false;
    g.shout(e, '¡VEN AQUÍ!', hex(c)); g.lightning([v3(e.pos.x, 0.9, e.pos.z), v3(t.pos.x, 0.7, t.pos.z)], c); if (r) r.stunT = 1.3; 
    run(g, (h, dt) => { if (!ok(g, e) || h.t > 0.6 || (you && g.player.dead)) return false; const d = hyp(t.pos, e.pos) || 1, s = Math.min(d - 1.2, 11 * dt); if (s > 0) { const x = t.pos.x + (e.pos.x - t.pos.x) / d * s, z = t.pos.z + (e.pos.z - t.pos.z) / d * s; if (g.walkable(Math.round(x), Math.round(z))) { t.pos.x = x; t.pos.z = z; } } return true; });
  },
  tambor(g, e, c) {
    const l = g.enemies.filter(o => o !== e && inside(o) && !o.def.boss && !o.def.static && hyp(o.pos, e.pos) < 6 && !(o.drumT > 0)); if (l.length < 2) return false; g.shout(e, '¡BUM, BUM!', hex(c)); g.ringFx(e.pos.x, 0.2, e.pos.z, c, 6, 0.6); g.ringFx(e.pos.x, 0.4, e.pos.z, c, 4, 0.8);
    for (const o of l) { o.drumT = 4; o.speedK *= 1.35; o.dmg *= 1.3; g.burst(o.pos.x, 0.8, o.pos.z, c, 3, 1.5); } g.after(4, () => { for (const o of l) { o.drumT = 0; o.speedK /= 1.35; o.dmg /= 1.3; } });
  },
  escarcha(g, e, c) {
    const s = pick(g.structures.filter(q => !q.dead && q.type !== 'wall' && !(q.off > 0) && hyp(q, e.pos) < 7)); if (!s) return false; g.shout(e, 'Congela una torreta', hex(c)); g.lightning([v3(e.pos.x, 0.9, e.pos.z), v3(s.x, 0.9, s.z)], c); s.off = Math.max(s.off || 0, 3.5); g.burst(s.x, 1, s.z, c, 14, 2); g.ringFx(s.x, 0.3, s.z, c, 1.2, 0.6);
  },
};
export function act(g, e, dt) {
  const f = DO[e.gift]; if (!f || e.holdT > 0 || e.inv > 0) return;
  if ((e.giftT = (e.giftT ?? 1.5 + e.seed * 4) - dt) > 0) return; e.giftT = f(g, e, M.GIFTS[e.gift].color) === false ? 0.8 : EVERY[e.gift] * (0.85 + Math.random() * 0.3);
}
export function die(g, e) {
  const c = M.GIFTS[e.gift]?.color; if (g.phase !== 'wave') return;
  if (e.gift === 'rencorosa') { const { x, z } = e.pos; g.floatText('¡APÁRTATE!', x, 1.4, z, 'count'); g.hz.circle(x, z, 2.4, 1.3, () => { if (g.phase === 'wave') boom(g, x, z, 2.4, 0.2, 0.2, c); }, c); }
  if (e.gift === 'doble' && !e.twinned) for (const s of [-1, 1]) { const t = g.spawn({ type: e.type, hk: e.hk * 0.35, extra: true }, null); if (!t) continue; t.pos.set(e.pos.x + s * 0.7, 0, e.pos.z); if (!g.walkable(Math.round(t.pos.x), Math.round(t.pos.z))) t.pos.copy(e.pos); t.state = 'inside'; t.twinned = true; g.burst(t.pos.x, 0.8, t.pos.z, c, 8, 2); }
}
export function dress(e) { const c = M.GIFTS[e.gift]?.color || 0xffffff; V.eliteAura(e.mesh, (e.def.radius || 0.4) + 0.22, c); V.bossCrown(e.mesh, c, (e.def.radius || 0.4) * 1.1); }
