// DERIVA: milestone encounters (a set piece every 50 waves, M.SETPIECES) and the attacks every boss can use.
// Everything a boss does is announced on the ground first (a red circle or line that fills up), so you can see it coming:
// get yourself and your robots out, or kill it before it lands. The pieces:
//   Hazards: telegraphs, beams, meteors, tethers, wells and dark patches, updated every frame and cleared with the wave.
//   ATTACKS: what bosses do (slam, quake, charge, beam, meteors, eggs, pylons, hack, blackout, drain, burrow, split, shield,
//            summon:<type>, pull, crystal, storm).
//   SetPieceRun: one milestone: warning, entrance, three phases by life, final fury, a death you remember.
//   bossSkill: the same attacks for every ordinary boss, two of them by what the creature is (half as strong).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';

const ease = t => 1 - Math.pow(1 - t, 3);
const rnd = a => a[Math.floor(Math.random() * a.length)];
const flatMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
const ICOSA = new THREE.IcosahedronGeometry(1, 1), DISC = new THREE.CircleGeometry(1, 40), RING = new THREE.RingGeometry(0.93, 1, 48), PLANE = new THREE.PlaneGeometry(1, 1);

// ---------------- Hazards on the field ----------------
export class Hazards {
  constructor(g) { this.g = g; this.list = []; }
  add(h) { this.list.push(h); return h; }
  // A red circle that fills up in `delay` seconds and then calls hit(). Follows `follow` (an object with pos) if given.
  circle(x, z, r, delay, hit, color = 0xff3030) {
    const g = this.g, fill = new THREE.Mesh(DISC, flatMat(color, 0.32)), edge = new THREE.Mesh(RING, flatMat(color, 0.95));
    for (const m of [fill, edge]) { m.rotation.x = -Math.PI / 2; m.position.set(x, 0.17, z); m.renderOrder = 5; g.scene.add(m); }
    edge.scale.setScalar(r); fill.scale.setScalar(0.01);
    return this.add({ kind: 'circle', t: 0, delay, x, z, r, hit, objs: [fill, edge], step: (h, dt) => {
      const k = Math.min(1, h.t / h.delay); fill.scale.setScalar(Math.max(0.01, r * k)); edge.material.opacity = 0.55 + Math.sin(h.t * 18) * 0.4 * k;
      if (k >= 1) { h.done = true; h.hit?.(h); }
    } });
  }
  // A line from (x,z) in direction a, length L and width w, that fills in `delay` seconds.
  line(x, z, a, L, w, delay, hit, color = 0xff3030) {
    const g = this.g, fill = new THREE.Mesh(PLANE, flatMat(color, 0.3)), edge = new THREE.Mesh(PLANE, flatMat(color, 0.18));
    for (const m of [fill, edge]) { m.rotation.x = -Math.PI / 2; m.rotation.z = -a; g.scene.add(m); }
    const cx = x + Math.sin(a) * L / 2, cz = z + Math.cos(a) * L / 2;
    edge.scale.set(w, L, 1); edge.position.set(cx, 0.16, cz); edge.renderOrder = 5; fill.renderOrder = 6;
    return this.add({ kind: 'line', t: 0, delay, objs: [fill, edge], step: (h) => {
      const k = Math.min(1, h.t / h.delay), l = L * k;
      fill.scale.set(w, Math.max(0.01, l), 1); fill.position.set(x + Math.sin(a) * l / 2, 0.17, z + Math.cos(a) * l / 2);
      edge.material.opacity = 0.18 + Math.sin(h.t * 16) * 0.12;
      if (k >= 1) { h.done = true; hit?.(h); }
    } });
  }
  // Something that falls from the sky onto (x,z) in `secs` (a rock, a meteor, a pod), then calls land().
  fall(x, z, secs, mesh, land, trail = 0xff7a3a) {
    const g = this.g, from = new THREE.Vector3(x + 7, 22, z - 7); mesh.position.copy(from); g.scene.add(mesh);
    return this.add({ kind: 'fall', t: 0, objs: [mesh], step: (h) => {
      const k = Math.min(1, h.t / secs); mesh.position.set(from.x + (x - from.x) * k * k, from.y * (1 - k * k) + 0.3, from.z + (z - from.z) * k * k); mesh.rotation.x += 0.2; mesh.rotation.z += 0.15;
      if (Math.random() < 0.8) g.burst(mesh.position.x, mesh.position.y, mesh.position.z, trail, 1, 0.6);
      if (k >= 1) { h.done = true; land?.(); }
    } });
  }
  // Anything with its own per-frame logic.
  custom(step, objs = [], end = null) { return this.add({ kind: 'custom', t: 0, objs, step, end }); }
  update(dt) {
    for (const h of this.list) { if (h.done) continue; h.t += dt; try { h.step(h, dt); } catch { h.done = true; } }
    if (this.list.some(h => h.done)) {
      for (const h of this.list) if (h.done) { for (const o of h.objs) this.g.scene.remove(o); if (!h.ended) { h.ended = true; try { h.end?.(h); } catch {} } }
      this.list = this.list.filter(h => !h.done);
    }
  }
  clear() { for (const h of this.list) { for (const o of h.objs) this.g.scene.remove(o); if (!h.ended) { h.ended = true; try { h.end?.(h, true); } catch {} } } this.list = []; }
}

// ---------------- Helpers ----------------
const alive = g => g.phase === 'wave';
const turrets = g => g.structures.filter(s => !s.dead && s.type !== 'wall');
// The spot with most of your defence within `r` of it (a few candidates tried).
export function densest(g, near, r = 4, within = 16) {
  const list = turrets(g).filter(s => !near || Math.hypot(s.x - near.x, s.z - near.z) < within);
  let best = null, bc = -1;
  for (const s of list.length > 40 ? list.sort(() => Math.random() - 0.5).slice(0, 40) : list) { const c = list.filter(o => Math.hypot(o.x - s.x, o.z - s.z) < r).length; if (c > bc) { bc = c; best = s; } }
  return best ? { x: best.x, z: best.z } : near ? { x: near.x, z: near.z } : { x: 0, z: 3 };
}
function wideTiles(g, far = null, min = 0) {
  const out = []; for (const t of g.floor.values()) if (M.AREAS[t.area]?.wide && !g.eaten?.has(M.tileKey(t.x, t.z)) && !g.decor.has(M.tileKey(t.x, t.z)) && !g.structAt?.has(M.tileKey(t.x, t.z)) && (!far || Math.hypot(t.x - far.x, t.z - far.z) >= min)) out.push(t);
  return out;
}
// One tile in each of n different wide zones (as far apart as it gets).
function spread(g, n, avoid = null) {
  const byZone = new Map(); for (const t of wideTiles(g, avoid, avoid ? 8 : 0)) { if (!byZone.has(t.area)) byZone.set(t.area, []); byZone.get(t.area).push(t); }
  const zones = [...byZone.keys()].sort(() => Math.random() - 0.5), out = [];
  for (let i = 0; i < n && zones.length; i++) out.push(rnd(byZone.get(zones[i % zones.length])));
  return out;
}
const rock = (color = 0x6a5a4a, s = 0.6) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), V.mat(color, color === 0x6a5a4a ? 0 : color)); return m; };
// Every boss hit goes through here: the reactor never loses more than CORE_CAP of its life to one hit (it is telegraphed, but
// you cannot move the reactor).
const CORE_CAP = 0.08;
export const coreCap = g => g.coreMax * CORE_CAP * M.coreRampK(M.effWave(g.save, g.save.wave + 1)); // hurtCore divides by coreRampK
export const area = (g, x, z, r, dmg, by, playerDmg) => { if (g.coreDistance({ x, z }) < r) { g.coreBlame = by; g.hurtCore(Math.min(dmg, coreCap(g))); } g.areaDamage(x, z, r, dmg, { by, noCore: true, ...(by === 'event' ? { cap: M.EVENT_HIT_CAP } : {}), ...(playerDmg != null ? { playerDmg } : {}) }); };
export const boom = (g, x, z, r, dmg, by, color = 0xff6a3a, size = 1) => { g.explosionFx(x, z, size, color, 0.5); area(g, x, z, r, dmg, by); };

// ---------------- The attacks ----------------
// ctx: { g, e (the boss), k (damage factor), phase (0-2), sp (the set piece run, if any) }. Each returns true if it went off.
export const ATTACKS = {
  slam(c) {
    const { g, e } = c, x = e.pos.x, z = e.pos.z, r = 3.2 + c.phase * 0.4;
    g.hz.circle(x, z, r, 1.3 - c.phase * 0.15, () => { if (!alive(g)) return; boom(g, x, z, r, e.dmg * 4 * c.k, e.type, c.color, 2.2); g.ringFx(x, 0.2, z, 0xffffff, r + 2, 0.5); g.debris(x, 0.4, z, 0x4a5566, 22, 6); g.addShake(0.9); g.sound.boom(); });
    e.pulseT = 1.2; return true;
  },
  quake(c) {
    const { g, e } = c, list = turrets(g).sort(() => Math.random() - 0.5).slice(0, 3 + c.phase * 2); if (!list.length) return false;
    list.forEach((s, i) => { const x = s.x + (Math.random() - 0.5), z = s.z + (Math.random() - 0.5);
      g.hz.circle(x, z, 1.9, 1.7 + i * 0.22, () => {}, 0xff8a3a);
      g.after(1.25 + i * 0.22, () => { if (alive(g)) g.hz.fall(x, z, 0.45, rock(), () => { if (alive(g)) { boom(g, x, z, 1.9, e.dmg * 3 * c.k, e.type, 0xb08a5a, 1.3); g.debris(x, 0.3, z, 0x6a5a4a, 10, 4); } }, 0x8a7a6a); }); });
    g.addShake(0.4); return true;
  },
  charge(c) {
    const { g, e } = c, from = { x: e.pos.x, z: e.pos.z }, to = Math.random() < 0.5 ? { x: 0, z: 0 } : densest(g, from);
    let a = Math.atan2(to.x - from.x, to.z - from.z), L = Math.min(16, Math.max(6, Math.hypot(to.x - from.x, to.z - from.z) + 2));
    e.holdT = 3; // it braces while the line fills, then runs
    g.hz.line(from.x, from.z, a, L, 2.6, 1.3 - c.phase * 0.15, () => {
      if (!alive(g) || !g.enemies.includes(e)) { e.holdT = 0; return; }
      let d = 0; const hit = new Set();
      g.hz.custom((h, dt) => {
        const step = 20 * dt; d += step;
        const nx = from.x + Math.sin(a) * d, nz = from.z + Math.cos(a) * d;
        if (d >= L || !g.floor.has(M.tileKey(Math.round(nx), Math.round(nz))) || M.isCoreTile(Math.round(nx), Math.round(nz))) { h.done = true; e.holdT = 0; boom(g, e.pos.x, e.pos.z, 2.4, e.dmg * 3 * c.k, e.type, c.color, 1.6); if (M.isCoreTile(Math.round(nx), Math.round(nz))) { g.coreBlame = e.type; g.hurtCore(coreCap(g)); g.addShake(1.2); } return; }
        e.pos.x = nx; e.pos.z = nz; e.dir.set(Math.sin(a), 0, Math.cos(a));
        const key = `${Math.round(nx)},${Math.round(nz)}`; if (!hit.has(key)) { hit.add(key); area(g, nx, nz, 1.5, e.dmg * 2.5 * c.k, e.type); }
        if (Math.random() < 0.9) g.debris(nx, 0.3, nz, 0x4a5566, 2, 3);
      });
    });
    g.sound.alarm(); return true;
  },
  beam(c) {
    const { g, e } = c, x = e.pos.x, z = e.pos.z, aim = densest(g, { x, z }), a0 = Math.atan2(aim.x - x, aim.z - z) - 1, sweep = 2.0 + c.phase * 0.4, L = 15, col = c.color || 0xff4a4a;
    g.hz.line(x, z, a0, L, 0.9, 1.1, () => {
      if (!alive(g)) return;
      const beam = new THREE.Mesh(V.BOX, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })), core = new THREE.Mesh(V.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      beam.scale.set(0.55, 0.55, L); core.scale.set(0.2, 0.2, L); g.scene.add(beam, core); let tick = 0;
      g.hz.custom((h, dt) => {
        const k = Math.min(1, h.t / 2.6), a = a0 + sweep * k, ox = e.pos.x, oz = e.pos.z, cx = ox + Math.sin(a) * L / 2, cz = oz + Math.cos(a) * L / 2;
        for (const m of [beam, core]) { m.position.set(cx, 1.1, cz); m.rotation.y = a; }
        beam.material.opacity = 0.6 + Math.random() * 0.35;
        if ((tick -= dt) <= 0) { tick = 0.12; for (let s = 1; s < L; s += 1.2) { const px = ox + Math.sin(a) * s, pz = oz + Math.cos(a) * s; area(g, px, pz, 0.8, e.dmg * 0.5 * c.k, e.type); if (Math.random() < 0.25) g.burst(px, 0.4, pz, col, 2, 2); } }
        g.flashLight.position.set(cx, 1.5, cz); g.flashLight.color.set(col); g.flashLight.intensity = Math.max(g.flashLight.intensity, 14);
        if (k >= 1 || !g.enemies.includes(e)) h.done = true;
      }, [beam, core]);
      g.addShake(0.5);
    }, col);
    e.holdT = 3.8; return true;
  },
  meteors(c) {
    const { g, e } = c, n = 5 + c.phase * 3, pool = [...turrets(g), ...g.robots.map(r => ({ x: r.pos.x, z: r.pos.z }))];
    if (!g.player.dead) pool.push({ x: g.player.pos.x, z: g.player.pos.z }, { x: g.player.pos.x, z: g.player.pos.z });
    if (!pool.length) return false;
    for (let i = 0; i < n; i++) {
      const p = rnd(pool), x = p.x + (Math.random() - 0.5) * 2, z = p.z + (Math.random() - 0.5) * 2, d = 1.9 + i * 0.18;
      g.hz.circle(x, z, 1.7, d, () => {}, 0xff9a3c);
      g.after(d - 0.55, () => { if (alive(g)) g.hz.fall(x, z, 0.55, rock(0xff7a2a, 0.45), () => { if (alive(g)) { boom(g, x, z, 1.7, e.dmg * 2.6 * c.k, e.type, 0xff7a2a, 1.4); g.burst(x, 0.3, z, 0xffd060, 12, 3); } }); });
    }
    g.whisper('VERA: ¡Meteoritos! Sal de los círculos.'); return true;
  },
  eggs(c) {
    const { g, e } = c, have = g.enemies.filter(x => x.type === 'sp_egg').length; if (have >= 8) return false;
    for (const t of spread(g, 3 + c.phase, e.pos)) {
      const egg = g.spawn({ type: 'sp_egg', sp: true }, new THREE.Vector3(t.x, 0, t.z)); egg.state = 'inside'; egg.hatchT = 11 - c.phase * 1.5; egg.boss = e;
      if (c.sp?.bossLife) egg.hp = egg.maxHp = Math.max(egg.maxHp, c.sp.bossLife * 0.025);
      g.burst(t.x, 0.6, t.z, 0xff6fd8, 16, 3); g.ping(t.x, t.z, 'Huevo', '#ff6fd8');
    }
    g.banner('¡HUEVOS!', 'Rómpelos antes de que eclosionen o la estación se llenará de crías.', 'bad'); return true;
  },
  pylons(c) {
    const { g, e } = c; if (e.pylons?.some(p => g.enemies.includes(p))) return false;
    e.pylons = spread(g, 3, e.pos).map(t => { const p = g.spawn({ type: 'sp_pylon', sp: true }, new THREE.Vector3(t.x, 0, t.z)); p.state = 'inside'; p.boss = e; p.rise = 1; if (c.sp?.bossLife) p.hp = p.maxHp = Math.max(p.maxHp, c.sp.bossLife * 0.045); g.ping(t.x, t.z, 'Pilar', '#9fe8ff'); return p; });
    e.shielded = true;
    g.cinematic({ title: 'PILARES DE CRISTAL', sub: `${e.sp?.sp.name || e.def.name} es invulnerable mientras quede uno en pie. Están repartidos por la estación.`, kind: 'boss', secs: 2.6 });
    return true;
  },
  hack(c) {
    const { g, e } = c, list = turrets(g).sort((a, b) => Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - Math.hypot(b.x - e.pos.x, b.z - e.pos.z)).slice(0, 3 + c.phase); if (!list.length) return false;
    list.forEach(s => {
      g.hz.circle(s.x, s.z, 0.9, 1.5, () => {
        if (!alive(g) || s.dead) return; s.off = 10; s.hacked = true; g.lightning([new THREE.Vector3(e.pos.x, 1.5, e.pos.z), new THREE.Vector3(s.x, 1, s.z)], 0xff4a4a);
        const sen = g.spawn({ type: 'sentry', sp: true }, new THREE.Vector3(s.x, 0, s.z)); sen.state = 'inside'; sen.hp = sen.maxHp = Math.max(sen.maxHp, (s.maxHp || 1000) * 0.4); sen.dmg = e.dmg * 0.5 * c.k; sen.life = 10; sen.host = s;
        g.burst(s.x, 1, s.z, 0xff4a4a, 14, 2);
      }, 0xff2a6a);
    });
    g.banner('¡PIRATEO!', 'Te ha robado torretas: ahora disparan contra ti. Destruye el núcleo rojo y vuelven a ser tuyas.', 'bad'); return true;
  },
  blackout(c) {
    const { g } = c, counts = new Map(); for (const s of turrets(g)) { const z = g.zoneOf(s.x, s.z); if (z) counts.set(z, (counts.get(z) || 0) + 1); }
    const zone = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]; if (!zone) return false;
    const tiles = g.zoneTiles(zone), secs = 9 + c.phase * 2;
    g.banner('APAGÓN', `${g.zoneName(zone)} se queda sin energía. Sus torretas no disparan en ${secs} s.`, 'bad'); g.autoFocus(tiles[0]?.x ?? 0, tiles[0]?.z ?? 0, 1.2);
    g.after(1.4, () => {
      if (!alive(g)) return;
      for (const s of turrets(g)) if (g.zoneOf(s.x, s.z) === zone) { s.off = Math.max(s.off || 0, secs); g.burst(s.x, 1, s.z, 0x9fd8ff, 4, 1.5); }
      for (const l of g.lamps) if (g.zoneOf(l.x, l.z) === zone) { l.off = true; l.pool.visible = false; }
      const dark = new THREE.Group(); for (const t of tiles) { const m = new THREE.Mesh(PLANE, flatMat(0x000000, 0.55)); m.rotation.x = -Math.PI / 2; m.position.set(t.x, 0.19, t.z); dark.add(m); }
      g.scene.add(dark); g.sound.boom();
      g.hz.custom((h) => { if (h.t > secs) h.done = true; }, [dark], () => { for (const l of g.lamps) if (g.zoneOf(l.x, l.z) === zone) { l.off = false; l.pool.visible = true; } });
    });
    return true;
  },
  drain(c) {
    const { g, e } = c; if (e.draining) return false;
    e.draining = true; e.drainHit = 0; const need = e.maxHp * 0.05, rate = 0.006 + c.phase * 0.003;
    g.cinematic({ title: 'DRENAJE DEL REACTOR', sub: `Se está bebiendo tu reactor. Hazle daño (un ${Math.round(need / e.maxHp * 100)} % de su vida) para romper el lazo.`, kind: 'boss', secs: 2.2 });
    g.hz.custom((h, dt) => {
      if (!g.enemies.includes(e) || e.drainHit >= need || h.t > 12 || !alive(g)) { h.done = true; return; }
      if (Math.random() < 0.7) g.lightning([new THREE.Vector3(e.pos.x, 1.6, e.pos.z), new THREE.Vector3(0, 1.6, 0)], c.color || 0x6dff9c);
      g.coreBlame = e.type; g.hurtCore(g.coreMax * rate * dt * M.coreRampK(M.effWave(g.save, g.save.wave + 1))); if (Math.random() < dt * 6) g.burst(0, 1.6, 0, 0x3ff0d0, 3, 2);
    }, [], (h) => { e.draining = false; if (g.enemies.includes(e) && e.drainHit >= need) { g.banner('LAZO ROTO', 'Has cortado el drenaje.', 'good'); g.ringFx(e.pos.x, 0.4, e.pos.z, 0x6dff9c, 3, 0.5); } });
    return true;
  },
  burrow(c) {
    const { g, e } = c, from = { x: e.pos.x, z: e.pos.z }, to = densest(g, null); if (e.under) return false;
    e.under = true; e.vis = 0; e.inv = 99; e.holdT = 99; e.mesh.visible = false; g.explosionFx(from.x, from.z, 1.8, 0x6a5a4a, 0.3); g.debris(from.x, 0.3, from.z, 0x6a5a4a, 20, 5);
    const secs = 2.6 - c.phase * 0.3, mark = g.hz.circle(to.x, to.z, 3.4, secs, null, 0xffa040);
    g.hz.custom((h) => {
      const k = Math.min(1, h.t / secs), x = from.x + (to.x - from.x) * k, z = from.z + (to.z - from.z) * k;
      if (Math.random() < 0.8) g.debris(x, 0.1, z, 0x6a5a4a, 2, 2.5); g.addShake(0.15);
      if (k >= 1) h.done = true;
    }, [], () => {
      if (!g.enemies.includes(e)) return;
      e.pos.set(to.x, 0, to.z); e.under = false; e.vis = 1; e.inv = 0.4; e.holdT = 1; e.mesh.visible = true; e.rise = 1;
      if (alive(g)) { boom(g, to.x, to.z, 3.4, e.dmg * 4.5 * c.k, e.type, 0xffa040, 2.6); g.debris(to.x, 0.6, to.z, 0x6a5a4a, 40, 8); g.addShake(1.3); g.sound.boom(); }
    });
    g.whisper('VERA: Se ha metido bajo el suelo… ¡va a salir debajo de tus torretas!'); return true;
  },
  split(c) {
    const { g, e } = c; if (e.decoys?.some(d => g.enemies.includes(d))) return false;
    const spots = spread(g, 2, null).concat([]), all = [e];
    e.decoys = spots.map(t => { const d = g.spawn({ type: e.type, sp: true }, new THREE.Vector3(t.x, 0, t.z)); d.state = 'inside'; d.decoy = e; d.hp = d.maxHp = e.maxHp * 0.06; d.dmg = e.dmg * 0.5; d.mesh.scale.copy(e.mesh.scale); d.baseScale = e.baseScale; V.eliteAura(d.mesh, (e.def.radius || 0.6) * 1.8, c.color || 0xff4a4a); all.push(d); return d; });
    // Swap: the real one ends up somewhere random among the three.
    const pick = rnd(all); if (pick !== e) { const p = e.pos.clone(); e.pos.copy(pick.pos); pick.pos.copy(p); }
    for (const x of all) { g.explosionFx(x.pos.x, x.pos.z, 1.4, c.color || 0xffffff, 0.8); x.rise = 0.6; }
    g.banner('REFLEJOS', 'Hay tres. Solo uno es de verdad. Los falsos revientan al morir.', 'bad'); return true;
  },
  shield(c) {
    const { g, e } = c; if (e.domeT > 0) return false;
    e.domeT = 8 + c.phase * 2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: c.color || 0x9ff6ff, transparent: true, opacity: 0.22, depthWrite: false }));
    g.scene.add(dome);
    g.hz.custom((h, dt) => { e.domeT -= dt; dome.position.set(e.pos.x, 1, e.pos.z); dome.scale.setScalar(3.2 + Math.sin(h.t * 6) * 0.1); dome.material.opacity = 0.18 + Math.sin(h.t * 9) * 0.06; if (e.domeT <= 0 || !g.enemies.includes(e)) { h.done = true; e.domeT = 0; } }, [dome]);
    g.banner('CÚPULA', 'Torretas y robots apenas le hacen nada. Métete dentro y dispárale tú.', 'bad'); return true;
  },
  summon(c, type = 'swarmer') {
    const { g, e } = c, def = M.ENEMIES[type]; if (!def) return false;
    const heavy = def.hp >= 1500 || def.boss, n = heavy ? 2 + c.phase : 6 + c.phase * 3;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = e.pos.x + Math.cos(a) * 2.2, z = e.pos.z + Math.sin(a) * 2.2; const ok = g.floor.has(M.tileKey(Math.round(x), Math.round(z))); const m = g.spawn({ type, sp: true, hk: heavy ? 1 : 0.6 }, new THREE.Vector3(ok ? x : e.pos.x, 0, ok ? z : e.pos.z)); m.state = 'inside'; m.rise = 0.5; }
    g.ringFx(e.pos.x, 0.3, e.pos.z, c.color || 0xff6fd8, 3, 0.6); g.burst(e.pos.x, 1, e.pos.z, c.color || 0xff6fd8, 30, 4); return true;
  },
  pull(c) {
    const { g, e } = c, secs = 4 + c.phase;
    g.banner('POZO DE GRAVEDAD', 'Tira de ti y de tus robots hacia el centro. ¡Aléjate!', 'bad');
    g.hz.custom((h, dt) => {
      if (!g.enemies.includes(e) || !alive(g)) { h.done = true; return; }
      const x = e.pos.x, z = e.pos.z, pullTo = (p, k) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > 0.6 && d < 14) { const nx = p.x + (dx / d) * k * dt, nz = p.z + (dz / d) * k * dt; if (g.walkable(Math.round(nx), Math.round(nz))) { p.x = nx; p.z = nz; } } };
      if (!g.player.dead) pullTo(g.player.pos, 2.6); for (const r of g.robots) pullTo(r.pos, 2.2); for (const a of g.allies) pullTo(a.pos, 2.4);
      if (Math.random() < 0.5) g.ringFx(x, 0.15, z, c.color || 0x7a40ff, 6 - (h.t % 1) * 5, 0.3);
      if (h.t > secs) { h.done = true; boom(g, x, z, 2.8, e.dmg * 3 * c.k, e.type, c.color || 0x7a40ff, 2); }
    });
    return true;
  },
  crystal(c) {
    const { g, e } = c, list = turrets(g).sort(() => Math.random() - 0.5).slice(0, 4 + c.phase); if (!list.length) return false;
    for (const s of list) {
      let x = s.x + 1, z = s.z; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) { if (g.walkable(s.x + dx, s.z + dz) && !g.structAt?.has(M.tileKey(s.x + dx, s.z + dz))) { x = s.x + dx; z = s.z + dz; break; } }
      const cr = g.spawn({ type: 'sp_crystal', sp: true }, new THREE.Vector3(x, 0, z)); cr.state = 'inside'; cr.rise = 1; cr.dmg = e.dmg * 0.45 * c.k; cr.boss = e;
      if (c.sp?.bossLife) cr.hp = cr.maxHp = Math.max(cr.maxHp, c.sp.bossLife * 0.02);
    }
    g.banner('CRISTALES MALIGNOS', 'Brotan junto a tus torretas y las van pudriendo. Rómpelos.', 'bad'); return true;
  },
  // El Peregrino's big step: a wide golden circle round it; when it fills, it stamps and everything inside flies away.
  stride(c) {
    const { g, e } = c, x = e.pos.x, z = e.pos.z, r = 4.6 + c.phase * 0.6, col = c.color || 0xffc860;
    g.hz.circle(x, z, r, 1.25 - c.phase * 0.12, () => {
      if (!alive(g) || !g.enemies.includes(e)) return;
      g.explosionFx(x, z, 3.4, col, 0.3); g.flashScreen('#ffe0a0', 0.35); g.addShake(1.3); g.punch(0.25); g.sound.boom();
      for (let i = 0; i < 4; i++) g.after(i * 0.08, () => g.ringFx(x, 0.2, z, i % 2 ? 0xffffff : col, r * (0.5 + i * 0.25), 0.7));
      g.debris(x, 0.4, z, 0x4a3a2a, 36, 8);
      shock(g, e, x, z, r, 0.35, 3.6, 1.6); for (const s of turrets(g)) if (Math.hypot(s.x - x, s.z - z) < r) g.damageStructure(s, s.maxHp * 0.45, true);
      for (const s of g.structures) if (!s.dead && s.type === 'wall' && Math.hypot(s.x - x, s.z - z) < r) g.killStructure(s);
    }, col);
    e.holdT = 1.3; return true;
  },
  storm(c) {
    const { g, e } = c, n = 6 + c.phase * 3, pool = [...turrets(g), ...g.robots.map(r => ({ x: r.pos.x, z: r.pos.z }))]; if (!g.player.dead) pool.push({ x: g.player.pos.x, z: g.player.pos.z });
    if (!pool.length) return false;
    for (let i = 0; i < n; i++) {
      const p = rnd(pool), x = p.x + (Math.random() - 0.5), z = p.z + (Math.random() - 0.5);
      g.hz.circle(x, z, 1.3, 1.1 + i * 0.12, () => {
        if (!alive(g)) return; g.lightning([new THREE.Vector3(x + (Math.random() - 0.5) * 3, 14, z), new THREE.Vector3(x, 0.2, z)], 0x9fe8ff);
        area(g, x, z, 1.3, e.dmg * 2 * c.k, e.type); for (const s of g.structures) if (!s.dead && Math.hypot(s.x - x, s.z - z) < 1.3) s.off = Math.max(s.off || 0, 3);
        g.burst(x, 0.5, z, 0x9fe8ff, 10, 3); g.flashLight.position.set(x, 2, z); g.flashLight.color.set(0x9fe8ff); g.flashLight.intensity = 30;
      }, 0x9fe8ff);
    }
    return true;
  },
};
const attack = (id, c) => { const [name, arg] = id.split(':'); const f = ATTACKS[name]; return f ? f(c, arg) : false; };

// The static pieces: eggs hatch, crystals rot what is round them, hacked turrets' cores expire.
export function spStatic(g, e, dt) {
  if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false);
  if (e.type === 'sp_egg') {
    e.hatchT -= dt; const k = 1 + Math.max(0, 1 - e.hatchT / 10) * 0.35 + Math.sin(performance.now() / (e.hatchT < 3 ? 60 : 160)) * 0.05; e.mesh.scale.setScalar(k);
    if (e.hatchT < 3 && Math.ceil(e.hatchT) !== e.cnt) { e.cnt = Math.ceil(e.hatchT); g.floatText(`${e.cnt}`, e.pos.x, 1.6, e.pos.z, 'count'); }
    if (e.hatchT <= 0) {
      const n = g.save.wave + 1, type = n >= 550 ? 'parasite' : n >= 300 ? 'swarmer' : 'brood', count = 10 + Math.floor(n / 50);
      for (let i = 0; i < count && g.enemies.length < M.MAX_ALIVE + 60; i++) { const m = g.spawn({ type: M.ENEMIES[type] ? type : 'moth', sp: true, hk: 0.7 }, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.5, 0, (Math.random() - 0.5) * 2.5))); m.state = 'inside'; }
      g.explosionFx(e.pos.x, e.pos.z, 1.6, 0xff6fd8, 0.4); g.burst(e.pos.x, 0.6, e.pos.z, 0xb0ff40, 30, 4); g.toast('Un huevo ha eclosionado.');
      e.hp = 0; g.enemies = g.enemies.filter(x => x !== e); g.scene.remove(e.mesh);
    }
  } else if (e.type === 'sp_crystal') {
    if ((e.t4 = (e.t4 || 0) + dt) >= 1) { e.t4 = 0; area(g, e.pos.x, e.pos.z, 2.4, e.dmg, 'sp_crystal', e.dmg * 0.2); g.ringFx(e.pos.x, 0.2, e.pos.z, 0xb0ff40, 2.4, 0.4); }
  } else if (e.type === 'sp_pylon') {
    if ((e.age = (e.age || 0) + dt) > 45) { g.killEnemy(e, 'self'); return; } // never a boss nobody can hurt for good
    if (e.boss && g.enemies.includes(e.boss) && Math.random() < dt * 8) g.lightning([new THREE.Vector3(e.pos.x, 2.2, e.pos.z), new THREE.Vector3(e.boss.pos.x, 1.6, e.boss.pos.z)], 0x9fe8ff);
  }
}
// The hacked turret's red core lives 10 s; then it shuts down and the turret is yours again.
export function sentryTick(g, e, dt) {
  if (!e.host) return false;
  if ((e.life -= dt) <= 0) { e.hp = 0; g.enemies = g.enemies.filter(x => x !== e); g.scene.remove(e.mesh); }
  if (e.hp <= 0 || !g.enemies.includes(e)) { const s = e.host; s.hacked = false; s.off = 0; e.host = null; g.burst(s.x, 1, s.z, 0x55f0ff, 10, 2); return true; }
  return false;
}

// ---------------- A milestone ----------------
const PHASE_NAMES = ['', 'SEGUNDA FASE', 'FASE FINAL'];
export class SetPieceRun {
  constructor(g, sp) {
    this.g = g; this.sp = sp; this.t = 0; this.boss = null; this.phase = 0; this.cool = 6; this.next = 0; this.done = false; this.fury = false;
    this.n = g.save.wave + 1; this.color = sp.color || 0xff4a4a;
    this.arrive = 9;
    if (sp.solo) return;
    g.after(1.5, () => { if (alive(g)) g.whisper(`VERA: ${sp.intro}`); });
    if (sp.eater) return; // it has its own build-up (grand.js)
    g.after(5, () => { if (alive(g)) { g.vignette('255,40,40', 0.6); g.sound.alarm(); g.banner(`HITO · OLEADA ${this.n}`, 'Algo grande se acerca a la estación.', 'bad'); } });
    // The omen: where it will come in, the floor cracks and glows, sparks are sucked in and the station's power flickers.
    if (!sp.irrupt) g.after(5.4, () => { if (!alive(g) || this.boss || this.done) return; const t = this.entryAt = rnd(wideTiles(g, { x: 0, z: 0 }, 10)) || rnd(wideTiles(g)); if (t) { W.bossOmen(g, t.x, t.z, this.color); SetPieceRun.omen?.(g, this, t); g.ping(t.x, t.z, sp.name, `#${this.color.toString(16).padStart(6, '0')}`); } });
  }
  get bossLife() { return this.life || 0; }
  update(dt) {
    const g = this.g; this.t += dt;
    if (!this.boss && !this.done && this.sp.irrupt && !this.irr && this.t >= this.arrive - 5) this.irr = irrupt(this.g, { title: `HITO · OLEADA ${this.n}`, onOpen: t => { if (!this.boss && !this.done) this.enter(t); } }) || { zone: null };
    if (!this.boss && !this.done && (!this.sp.irrupt || (this.irr && !this.irr.zone)) && this.t >= this.arrive) this.enter();
    // An irruption that never opened (the wave ended first) still lets the boss in by the door.
    if (!this.boss && !this.done && this.sp.irrupt && this.irr?.zone && this.t >= this.arrive + 6) this.enter();
    const e = this.boss; if (!e) return;
    if (!g.enemies.includes(e)) return; if (e.castT > 0) e.castT -= dt;
    // Entrance and phase invulnerability wear off (until December 2026 they never did: milestone bosses stayed untouchable).
    if (e.inv > 0) { e.inv -= dt; if (Math.random() < dt * 10) g.burst(e.pos.x, 1.4, e.pos.z, 0x9ff6ff, 1, 1.2); }
    // Phases by life: each one with a roar, new attacks and a bit more speed.
    const ph = e.hp > e.maxHp * 0.66 ? 0 : e.hp > e.maxHp * 0.33 ? 1 : 2;
    if (ph > this.phase) this.phaseUp(ph);
    if (!this.fury && this.sp.enrage && this.t - this.arrive > this.sp.enrage) this.finalFury();
    if (e.vuln > 0) e.vuln -= dt;
    // While it lives nobody repairs the reactor, and it goes for it: every milestone is a race (El Peregrino keeps his own way).
    { const per = e.maxHp / M.GREAT_SECS * (e.vuln > 0 ? 1.5 : 1); e.room = Math.min(per * 2, (e.room ?? per) + per * dt); }
    if (!this.sp.solo) { if (!(e.intro > 0)) { this.atCore = 1; if (!e.def.eater && !e.drinking && !e.lid && (this.heartT = (this.heartT ?? M.HEART_EVERY) - dt) <= 0) this.strikeHeart(); } }
    // In its fury it pulses red every few seconds (only light: the attacks already come twice as fast).
    if (this.fury && (this.furyT = (this.furyT ?? 4) - dt) <= 0) { this.furyT = 4; W.shockwave(g, e.pos.x, e.pos.z, { color: 0xff2020, radius: 6, secs: 0.7, tilt: false }); }
    if (e.shielded && !(e.pylons || []).some(p => g.enemies.includes(p))) this.pylonsDown();
    if (e.holdT > 0 || e.under || e.intro > 0) { if (e.intro > 0) e.intro -= dt; return; }
    if ((this.cool -= dt) <= 0) {
      const list = this.sp.phases[this.phase] || this.sp.phases[0];
      for (let tries = 0; tries < list.length; tries++) { const id = list[this.next++ % list.length]; if (attack(id, this.ctx())) { this.lastAttack = M.spAttackName(id); e.castT = 1.6; break; } }
      this.cool = (this.fury ? 0.55 : 1) * (5.5 - this.phase * 1.1) + Math.random();
    }
  }
  ctx() { return { g: this.g, e: this.boss, k: (this.fury ? 1.5 : 1) * (1 + 0.15 * (this.sp.tier - 1)), phase: this.phase, sp: this, color: this.color }; }
  // The creature itself: its life is a share of the whole wave's.
  raise(t, secs) {
    const g = this.g, sp = this.sp, e = g.spawn({ type: sp.base, sp: true }, new THREE.Vector3(t.x, 0, t.z)), ne = M.effWave(g.save, this.n); this.boss = e;
    this.life = Math.max(e.maxHp * 0.01, (g.waveLife || M.waveLife(g.schedule || [], ne)) * sp.life);
    e.sp = this; e.spBoss = true; e.state = 'inside'; e.hp = e.maxHp = this.life; e.dmg *= M.bossK(ne) * 1.5; e.vis = 1; e.inv = e.intro = secs; e.rise = 1; e.baseScale = sp.scale; e.mesh.scale.setScalar(sp.scale);
    if (!g.save.seen.includes(sp.base)) g.save.seen.push(sp.base); return e;
  }
  enter(at = null) {
    const g = this.g, sp = this.sp, t = at || (this.entryAt && g.floor.has(M.tileKey(this.entryAt.x, this.entryAt.z)) ? this.entryAt : null) || rnd(wideTiles(g, { x: 0, z: 0 }, 10)) || rnd(wideTiles(g)) || { x: 0, z: -12 };
    const e = this.raise(t, 3.2); V.eliteAura(e.mesh, (e.def.radius || 0.6) * 1.9, this.color); if (!e.mesh.userData.crown) V.bossCrown(e.mesh, this.color, (e.def.radius || 0.6) * 2.4); else e.mesh.userData.crown.children.forEach(c => { c.material = V.mat(this.color, this.color); });
    // Entrance: a column of light, the floor bursting, slow motion and the name card.
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    col.position.set(t.x, 15, t.z); g.scene.add(col);
    g.hz.custom((h) => { const k = h.t / 2.6; col.material.opacity = 0.55 * (1 - k); col.scale.set(1 + k * 1.5, 1, 1 + k * 1.5); if (k >= 1) h.done = true; }, [col]);
    for (let i = 0; i < 6; i++) g.after(0.2 * i, () => { g.ringFx(t.x, 0.2, t.z, i % 2 ? 0xffffff : this.color, 2 + i * 1.4, 0.7); g.debris(t.x, 0.3, t.z, 0x4a5566, 10, 6); });
    g.explosionFx(t.x, t.z, 3, this.color, 0.4); g.flashScreen('#ffffff', 0.5); g.addShake(1.4); g.punch(0.35); g.sound.boss(); g.sound.setTension(1); g.sound.setBoss(true, { wave: this.n, solo: Boolean(sp.solo) });
    g.cinematic({ eyebrow: `HITO · OLEADA ${this.n}`, title: sp.name.toUpperCase(), sub: sp.title, kind: 'boss hito', secs: 3.4, slow: 0.3, focus: { x: t.x, z: t.z } });
    g.note(`Llega ${sp.name}`, 'warn'); W.bossArrive(g, t.x, t.z, this.color);
    // The dark ones put the whole station out: only what you light can be seen.
    if (sp.dark) { g.eclipse = true; g.after(1, () => g.whisper('VERA: Se ha comido la luz de la estación. Solo verás lo que alumbres: focos, bengalas y tu linterna.')); }
  }
  phaseUp(ph) {
    const g = this.g, e = this.boss; this.phase = ph; this.cool = 2.2; this.next = 0;
    e.inv = Math.max(e.inv || 0, 1.6); e.pulseT = 1.4; e.baseScale = (e.baseScale || 1) * (e.def.eater ? 1 : 1.1); e.speedK = (e.speedK || 1) * 1.2;
    const news = (this.sp.phases[ph] || []).map(id => M.spAttackName(id)).filter((v, i, a) => a.indexOf(v) === i).join(' · ');
    g.cinematic({ eyebrow: this.sp.name.toUpperCase(), title: PHASE_NAMES[ph], sub: news, kind: 'boss hito', secs: 2.2, slow: 0.35, focus: { x: e.pos.x, z: e.pos.z } });
    g.explosionFx(e.pos.x, e.pos.z, 2.8, this.color, 1); for (let i = 0; i < 4; i++) g.after(i * 0.15, () => g.ringFx(e.pos.x, 0.3, e.pos.z, this.color, 3 + i * 2.5, 0.6));
    g.flashScreen(`#${this.color.toString(16).padStart(6, '0')}`, 0.35); g.addShake(1.2); g.sound.boss(); W.bossPhase(g, e.pos.x, e.pos.z, this.color);
    // Every phase change also sends a wave of its creatures at you (not El Peregrino: it always comes alone).
    if (!this.sp.solo) ATTACKS.summon(this.ctx(), ph === 2 ? 'brute' : 'swarmer');
    else g.after(1.2, () => this.g.whisper(`PEREGRINO: ${ph === 1 ? '…duele… pero camino…' : '…tan cerca… su luz…'}`));
  }
  finalFury() {
    const g = this.g, e = this.boss; this.fury = true; e.speedK = (e.speedK || 1) * 1.3;
    V.eliteAura(e.mesh, (e.def.radius || 0.6) * 2.4, 0xff2020);
    g.cinematic({ eyebrow: this.sp.name.toUpperCase(), title: 'FURIA FINAL', sub: 'Has tardado demasiado: ahora ataca el doble de rápido.', kind: 'boss hito', secs: 2.2, slow: 0.4, focus: { x: e.pos.x, z: e.pos.z } });
    g.vignette('255,20,20', 0.8); g.addShake(1.2); g.sound.boss(); W.bossFury(g, e.pos.x, e.pos.z);
  }
  pylonsDown() {
    const g = this.g, e = this.boss; e.shielded = false; e.vuln = 5; e.holdT = 3;
    g.cinematic({ title: 'PILARES ROTOS', sub: `${this.sp.name} está aturdido: ¡ahora recibe un 50 % más de daño!`, kind: 'win', secs: 2 });
    g.explosionFx(e.pos.x, e.pos.z, 2, 0x9fe8ff, 1);
  }
  // Damage the boss takes: nothing while protected by pillars, little through the dome (except your rifle), more when stunned.
  // The blow to the reactor every milestone boss has: it charges (a thread of light to the reactor that thickens) and strikes.
  strikeHeart() {
    const g = this.g, e = this.boss, need = e.maxHp * M.HEART_CUT, from = e.hp, secs = M.HEART_CHARGE; this.heartT = M.HEART_EVERY - this.phase * 2; this.charging = true;
    const ray = new THREE.Mesh(V.BOX, new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.35, depthWrite: false })), white = new THREE.Mesh(V.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); g.scene.add(ray, white); e.castT = 1.6; g.sound.alarm();
    if (!this.toldHeart) { this.toldHeart = true; g.banner('¡VA A POR EL REACTOR!', `Está cargando. Quítale un ${M.HEART_CUT * 100} % de vida antes de que dispare y perderá el golpe. Cada uno duele más, y mientras viva el reactor no se repara.`, 'bad'); }
    g.hz.custom(h => {
      const gone = !g.enemies.includes(e) || !alive(g), k = Math.min(1, h.t / secs), x = e.pos.x, z = e.pos.z, L = Math.hypot(x, z) || 1; for (const [m, w] of [[ray, 0.15 + 0.75 * k], [white, 0.04 + 0.2 * k * k]]) { m.position.set(x / 2, 1.5, z / 2); m.rotation.y = Math.atan2(x, z); m.scale.set(w, w, L); } ray.material.opacity = 0.25 + 0.5 * k * Math.abs(Math.sin(h.t * (8 + 14 * k)));
      if (gone) { h.done = true; return; }
      if (from - e.hp >= need) { h.done = true; e.vuln = Math.max(e.vuln || 0, 2); g.explosionFx(x, z, 2, 0x9ff6ff, 1.5); g.ringFx(x, 0.4, z, 0x9ff6ff, 4, 0.6); g.floatText('GOLPE CORTADO', x, 3, z, 'shard'); g.sound.build(); return; }
      if (k >= 1) { h.done = true; W.shockwave(g, 0, 0, { color: this.color, radius: 8, secs: 0.9 }); W.impact(g); g.explosionFx(0, 0, 2.6, this.color, 1.4); g.addShake(1.2); g.sound.boom(); this.hurtHeart(M.HEART_CORE[0], M.HEART_CORE[1]); }
    }, [ray, white], () => { this.charging = false; ray.material.dispose(); white.material.dispose(); });
  }
  // A blow to the reactor as a share of its life, harder each time (bites, feasts, totalities): no squeeze, no cap.
  hurtHeart(base, more) { const g = this.g, n = this.blows = (this.blows || 0) + 1, share = base + more * (n - 1); g.coreBlame = this.boss?.type; g.hurtCore(g.coreMax * share * M.coreRampK(M.effWave(g.save, this.n))); g.floatText(`−${Math.round(share * 100)} % reactor`, 0, 2.8, 0, 'count'); g.ringFx(0, 0.4, 0, this.color, 6, 0.7); g.burst(0, 1.6, 0, this.color, 14, 3); }
  adjustHit(e, dmg, source) {
    if (e.shielded) { if (Math.random() < 0.06) this.g.floatText('INVULNERABLE', e.pos.x, 2.4, e.pos.z, 'count'); return 0; }
    if (e.domeT > 0 && source !== 'player' && source !== 'grenade') dmg *= 0.15;
    if (e.vuln > 0) dmg *= 1.5;
    // What it can still lose now (M.GREAT_SECS); the armour is taken off later, in hitEnemy.
    if (e.room !== undefined && !this.g.godFlag('oneshot')) { const k = 1 - Math.min(0.8, e.armor); dmg = Math.min(dmg, e.room / k); e.room -= dmg * k; }
    if (e.draining) e.drainHit = (e.drainHit || 0) + dmg; if (e.drinking) e.drinkHit = (e.drinkHit || 0) + dmg;
    return dmg;
  }
  // The boss falls: everything it made goes with it, and a death you remember.
  bossDown(e) {
    const g = this.g, x = e.pos.x, z = e.pos.z, sp = this.sp; this.done = true; this.atCore = 0;
    for (const o of [...g.enemies]) if (o.boss === e || o.decoy === e || (o.host && o.def.sentry)) { o.hp = 0; g.killEnemy(o, 'self'); }
    g.hz.clear();
    g.slowmo(0.2, 2.6); g.autoFocus(x, z, 3.4, true); g.letterbox(3.8); g.punch(0.4); W.bossDeathOmen(g, x, z, this.color);
    for (let i = 0; i < 12; i++) g.after(0.1 + i * 0.13, () => g.explosionFx(x + (Math.random() - 0.5) * 4, z + (Math.random() - 0.5) * 4, 1.4 + Math.random() * 1.4, i % 2 ? this.color : 0xffb060, 0.8 + Math.random()));
    g.after(1.8, () => {
      g.explosionFx(x, z, 5, this.color, 1.2); g.flashScreen('#ffffff', 1); g.addShake(1.6); g.sound.boom(); W.bossDeath(g, x, z, this.color, true);
      g.debris(x, 1.2, z, this.color, 60, 10); for (let i = 0; i < 5; i++) g.ringFx(x, 0.2, z, i % 2 ? 0xffffff : this.color, 4 + i * 3, 1);
      const r = M.waveReward(this.n, g.save), shards = Math.round(r.shards * 0.6);
      g.save.shards += shards; g.floatText(`+${shards}`, x, 2, z, 'shard');
      const loot = sp.solo ? 0 : Math.round(M.killLoot(this.n, g.save).scrap * (1 / M.MILESTONE_HORDE - 1)); if (loot) { g.save.scrap += loot; g.after(0.5, () => g.floatText(`+${loot.toLocaleString('es-ES')}`, x, 2.8, z, 'scrap')); }
      g.sound.stinger?.('victory');
      g.cinematic({ eyebrow: `HITO · OLEADA ${this.n} SUPERADO`, title: `${sp.name.toUpperCase()} HA CAÍDO`, sub: `+${shards.toLocaleString('es-ES')} esquirlas del botín`, kind: 'win hito', secs: 3.2 });
      g.unlock?.(`hito_${sp.id}`); g.note(`Derrotas a ${sp.name}`, '');
    });
  }
  clear() { this.done = true; this.boss = null; }
}

// ---------------- The solo boss (M.SOLO): one creature, the whole wave ----------------
// A long build-up (one signature on the sensors, a heartbeat that shakes the station, a hatch that glows gold and bursts), then
// El Peregrino walks in and goes straight for the reactor. Every second it sends out a shock wave that throws back and knocks
// out robots, marines and you, and blows up what is built round it. Only chill slows it (M.soloSpeedK): the boss bar shows
// its speed. At the reactor it beats on it until one of the two falls. It talks (a little).
const SOLO_LINES = {
  enter: '…el corazón… canta… lo oigo desde el vacío…', cold: '…frío… el frío no me detendrá…', core: '…por fin… el corazón…', death: '…tan… cerca…', crawl: '…un paso… otro paso…',
};
// A shock wave: throws back and knocks out robots, marines and you; damage as a share of their life.
function shock(g, e, x, z, r, share, push, stun) {
  const away = (p, k) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; for (let s = k; s > 0.2; s -= 0.4) { const nx = p.x + (dx / d) * s, nz = p.z + (dz / d) * s; if (g.walkable(Math.round(nx), Math.round(nz))) { p.x = nx; p.z = nz; return; } } };
  for (const rb of [...g.robots]) { const d = Math.hypot(rb.pos.x - x, rb.pos.z - z); if (d > r) continue; away(rb.pos, push * (1 - d / r * 0.5)); rb.stunT = Math.max(rb.stunT || 0, stun); g.damageRobot(rb, rb.maxHp * share * 0.5, true); g.burst(rb.pos.x, 1, rb.pos.z, 0xffe6a0, 6, 2.5); }
  for (const a of [...g.allies]) { const d = Math.hypot(a.pos.x - x, a.pos.z - z); if (d > r) continue; away(a.pos, push); g.damageAlly(a, a.maxHp * share); }
  if (!g.player.dead) { const d = Math.hypot(g.player.pos.x - x, g.player.pos.z - z); if (d < r) { away(g.player.pos, push); g.hurtPlayer(g.playerMax() * share * 0.25); g.addShake(0.5); } }
}
export class SoloRun extends SetPieceRun {
  constructor(g, sb) {
    super(g, sb); this.solo = true; this.arrive = 10; this.aura = 1.5; this.said = {}; this.touched = false; this.coreT = 0; this.step = 0;
    const col = `#${this.color.toString(16).padStart(6, '0')}`;
    g.after(0.6, () => { if (!alive(g)) return; g.sound.stinger?.('hito'); g.letterbox(2.4); g.cinematic({ eyebrow: `OLEADA ${this.n}`, title: 'UNA SOLA FIRMA', sub: 'Los sensores marcan una cosa. Solo una.', kind: 'boss hito', secs: 2.6 }); });
    g.after(2.4, () => { if (alive(g)) g.whisper(`VERA: ${sb.intro}`); });
    // The heartbeat: the whole station shakes with it, louder and louder.
    for (let i = 0; i < 5; i++) for (const dt of [0, 0.28]) g.after(3.2 + i * 1.15 + dt, () => { if (!alive(g)) return; const k = (i + 1) / 5; g.addShake(0.12 + 0.35 * k * (dt ? 0.6 : 1)); g.vignette('255,190,80', 0.2 + 0.35 * k); g.sound.boom(); g.flashLight.position.set(0, 2, 0); g.flashLight.color.set(this.color); g.flashLight.intensity = 14 + 30 * k; g.ringFx(0, 0.3, 0, this.color, 3 + 4 * k, 0.6); });
    // The hatch it will come through glows gold and starts to give.
    const hs = M.waveBreaches(this.n, g.save), h = g.hatches.get(hs[0]?.id) || [...g.hatches.values()][0];
    this.door = h;
    if (h) g.after(4.4, () => {
      if (!alive(g)) return; const [tx, tz] = h.def.tiles[0], x = tx - h.def.nx, z = tz - h.def.nz;
      g.banner('VIENE POR AQUÍ', 'La compuerta se pone al rojo. Lo que haya cerca va a saltar por los aires.', 'bad'); g.ping(x, z, 'El Peregrino', col); g.autoFocus(x, z, 2.5, true);
      const glow = new THREE.Mesh(DISC, flatMat(this.color, 0)); glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.2, z); glow.scale.setScalar(3);
      g.hz.custom((hh) => { const k = Math.min(1, hh.t / 5.4); glow.material.opacity = (0.15 + 0.45 * k) * (0.6 + 0.4 * Math.sin(hh.t * (6 + 14 * k))); g.addShake(0.05 + 0.25 * k * k); if (Math.random() < 0.4 + k) g.debris(x + (Math.random() - 0.5) * 2, 0.4, z + (Math.random() - 0.5) * 2, 0xffc860, 1, 2 + 4 * k); if (hh.t > 5.4 || this.boss) hh.done = true; }, [glow]);
    });
  }
  enter() {
    const g = this.g, sp = this.sp, h = this.door;
    let t = null;
    if (h) {
      const [tx, tz] = h.def.tiles[Math.floor(h.def.tiles.length / 2)]; t = { x: tx - h.def.nx * 1.5, z: tz - h.def.nz * 1.5 };
      if (!h.broken) g.damageHatch(h, h.maxHp * 50);
      for (let i = 0; i < 8; i++) g.after(i * 0.06, () => { g.explosionFx(tx + (Math.random() - 0.5) * 3, tz + (Math.random() - 0.5) * 3, 1.6 + Math.random(), i % 2 ? 0xffc860 : 0xff7a2a, 0.6); g.debris(tx, 0.6, tz, 0x6d7d91, 10, 9); });
    }
    if (!t || !g.floor.has(M.tileKey(Math.round(t.x), Math.round(t.z)))) t = rnd(wideTiles(g, { x: 0, z: 0 }, 12)) || { x: 0, z: -12 };
    if (!g.save.seen.includes(sp.base)) g.save.seen.push(sp.base); // its card came in the preparation
    super.enter(t);
    const e = this.boss; if (!e) return;
    // Its life: what the wave it replaces would have been (M.soloLife), never less than a big boss.
    this.life = M.soloLife(this.n, g.save) || e.maxHp; e.hp = e.maxHp = this.life; e.chill = 0; e.solo = true; e.inv = 4; e.intro = 4;
    g.cinematic({ eyebrow: `SOLO ÉL · OLEADA ${this.n}`, title: sp.name.toUpperCase(), sub: sp.title, kind: 'boss hito', secs: 4, slow: 0.25, focus: { x: t.x, z: t.z } });
    g.after(3.6, () => this.say('enter'));
    g.after(6, () => { if (g.enemies.includes(e)) g.whisper('VERA: ¡Frénalo! Enjambres con Escarcha y proyectores crio: cuanto más frío, más lento. Y que tus robots no se le acerquen.'); });
  }
  say(id) { if (this.said[id] || !this.boss) return; this.said[id] = true; this.g.whisper(`PEREGRINO: ${SOLO_LINES[id]}`); }
  update(dt) {
    super.update(dt);
    const g = this.g, e = this.boss; if (this.atCore > 0) this.atCore -= dt; if (!e || !g.enemies.includes(e) || e.intro > 0) return;
    // Chill fades by itself; its speed is what the chill leaves (shown on the boss bar).
    e.chill = (e.chill || 0) * Math.exp(-M.SOLO_CHILL.fade * dt); e.speedNow = M.soloSpeedK(e.chill);
    if (e.speedNow < 0.35) { this.say('cold'); if (Math.random() < dt * 14) g.burst(e.pos.x + (Math.random() - 0.5) * 2, 1 + Math.random() * 2, e.pos.z + (Math.random() - 0.5) * 2, 0xaee9ff, 1, 0.6); }
    if (e.speedNow < 0.15) this.say('crawl');
    // Footsteps: dust and a shake that grows as it gets close to you.
    this.step += dt * 2.2 * e.speedNow * (e.speedK || 1);
    if (this.step >= 1) { this.step = 0; const d = g.player.dead ? 20 : Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z); g.addShake(Math.max(0.05, 0.6 - d * 0.03)); g.ringFx(e.pos.x, 0.15, e.pos.z, 0x8a7a5a, 2.2, 0.5); g.debris(e.pos.x, 0.2, e.pos.z, 0x5a4a3a, 6, 3); }
    if (Math.random() < dt * 10) g.burst(e.pos.x, 2.2 * (e.baseScale || 1), e.pos.z, this.color, 1, 0.8);
    // The aura: a shock wave every 1.5 s (faster in its last phases).
    if ((this.aura -= dt) <= 0 && e.holdT <= 0) {
      this.aura = 1.5 - this.phase * 0.2;
      const x = e.pos.x, z = e.pos.z, r = 3.4 + this.phase * 0.4;
      g.ringFx(x, 0.25, z, this.color, r, 0.45); g.ringFx(x, 0.5, z, 0xffffff, r * 0.7, 0.3);
      shock(g, e, x, z, r, 0.14, 2.2, 0.9);
      let n = 0; for (const s of g.structures) if (!s.dead && Math.hypot(s.x - x, s.z - z) < r) { n++; if (s.type === 'wall') { g.killStructure(s); g.explosionFx(s.x, s.z, 0.9, 0xffb060, 0.4); } else if (!g.damageStructure(s, s.maxHp * 0.18, true) && Math.random() < 0.5) g.explosionFx(s.x, s.z, 0.8, this.color, 0.7); }
      if (n) g.addShake(0.25);
    }
  }
  // At the reactor it beats on it: a golden blow every 1.6 s, ~5 % of the reactor each (about 30 s from full).
  coreHit(e, dt) {
    // While it touches the reactor nothing can repair it: the heart is in its hands.
    const g = this.g; e.attacking = true; this.touched = true; this.say('core'); if (!(this.atCore > 0)) g.banner('¡TIENE EL CORAZÓN!', 'Mientras lo toque, el reactor no se puede reparar. Mátalo ya.', 'bad'); this.atCore = 0.6;
    if ((this.coreT -= dt) > 0) return; this.coreT = 1.6;
    g.lightning([new THREE.Vector3(e.pos.x, 3, e.pos.z), new THREE.Vector3(0, 1.4, 0)], this.color); g.explosionFx(e.pos.x * 0.3, e.pos.z * 0.3, 2, this.color, 1.2);
    g.flashScreen('#ffd27a', 0.3); g.addShake(0.9); g.sound.boom(); g.ringFx(0, 0.4, 0, this.color, 5, 0.6);
    g.coreBlame = e.type; g.hurtCore(coreCap(g) * 0.65);
  }
  bossDown(e) {
    super.bossDown(e); const g = this.g, x = e.pos.x, z = e.pos.z;
    g.whisper(`PEREGRINO: ${SOLO_LINES.death}`);
    // The heart rises out of it as a light and bursts into shards.
    const orb = new THREE.Mesh(ICOSA, new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 1 })); orb.position.set(x, 2, z); orb.scale.setScalar(0.5); g.scene.add(orb);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); beam.position.set(x, 20, z); g.scene.add(beam);
    g.hz.custom((h) => { const k = Math.min(1, h.t / 2.2); orb.position.y = 2 + k * 5; orb.scale.setScalar(0.5 + k * 1.4 + Math.sin(h.t * 20) * 0.1); beam.material.opacity = 0.6 * Math.sin(k * Math.PI); if (k >= 1) { h.done = true; g.explosionFx(x, z, 4, 0xfff0c0, 7); g.debris(x, 7, z, this.color, 50, 9); g.flashScreen('#fff4d0', 0.9); } }, [orb, beam]);
    const loot = M.soloLoot(this.n, g.save); g.save.scrap += loot.scrap; g.save.shards += loot.shards;
    g.after(2.4, () => { g.floatText(`+${Math.round(loot.scrap).toLocaleString('es-ES')}`, x, 2.4, z, 'scrap'); g.toast(`El Peregrino deja ${Math.round(loot.scrap).toLocaleString('es-ES')} de chatarra y ${Math.round(loot.shards).toLocaleString('es-ES')} esquirlas.`); });
    if (!this.touched) g.after(3.4, () => { g.unlock?.('peregrino_lejos'); g.banner('NI UN PASO MÁS', 'No ha llegado a tocar el reactor.', 'good'); });
  }
}

// ---------------- Ordinary bosses ----------------
// Two attacks each, by what the creature is; half as strong as in a milestone, every 8-11 s, the second from its second half.
export function bossKit(def) {
  const out = [];
  if (def.meteorcall) out.push('meteors'); if (def.pull) out.push('pull'); if (def.blackout) out.push('blackout'); if (def.charge) out.push('charge');
  if (def.slam || def.noslow) out.push('slam'); if (def.breaker) out.push('quake'); if (def.volley) out.push('storm'); if (def.spawns || def.summonboss) out.push('summon:swarmer'); if (def.blink) out.push('split');
  if (!out.length) out.push('slam');
  if (out.length < 2) out.push(def.air ? 'storm' : 'quake');
  return [...new Set(out)].slice(0, 3);
}
export function bossSkill(g, e, dt) {
  const n = g.save.wave + 1; if (n < 20 || g.mission) return false; // the first bosses are for learning
  e.kit ||= bossKit(e.def); e.skT = (e.skT ?? 6 + Math.random() * 3) - dt;
  if (e.skT > 0) return false;
  e.skT = 8 + Math.random() * 3;
  const pool = e.enraged ? e.kit : e.kit.slice(0, 1), id = pool[(e.skN = (e.skN || 0) + 1) % pool.length];
  attack(id, { g, e, k: Math.min(0.5, 0.3 + 0.2 * (n - 20) / 80), phase: e.enraged ? 1 : 0, color: 0xff4a4a });
  return false;
}

// ---------------- Irruptions ----------------
// Something smashes through the hull of one zone: five seconds of warning (the zone flashes red, the hull shakes), then a
// chain of explosions sweeps the zone and wrecks everything built in it (wrecks you can repair, like any other), the robots
// there are badly hurt and a breach stays open. Never the reactor's room nor the zone of the air purifier, never a machine.
// Then the creature comes out of the crater: a milestone boss (opts.onOpen) or a big one of the wave (irruptEvent).
export function irruptZone(g) {
  const oxy = g.machines.find(m => m.id === 'oxigeno'), banned = new Set(['core', oxy ? g.zoneOf(oxy.x, oxy.z) : null]);
  const zones = [...new Set([...g.floor.values()].map(t => t.area))].filter(z => z && !banned.has(z) && M.AREAS[z]?.wide && g.hull.some(h => g.zoneOf(h.x - h.nx, h.z - h.nz) === z));
  if (!zones.length) return null;
  const weight = z => 1 + g.structures.filter(s => !s.dead && g.zoneOf(s.x, s.z) === z).length;
  let r = Math.random() * zones.reduce((t, z) => t + weight(z), 0);
  for (const z of zones) { r -= weight(z); if (r <= 0) return z; }
  return zones[0];
}
export function irrupt(g, { zone = irruptZone(g), onOpen = null, title = 'IRRUPCIÓN' } = {}) {
  if (!zone) { onOpen?.(null); return null; }
  const tiles = g.zoneTiles(zone).length ? g.zoneTiles(zone) : [...g.floor.values()].filter(t => t.area === zone);
  const hull = g.hull.filter(h => g.zoneOf(h.x - h.nx, h.z - h.nz) === zone), hit = rnd(hull) || { x: tiles[0].x, z: tiles[0].z, nx: 0, nz: 0 };
  const name = g.zoneName(zone), warn = 5;
  // Warning: the zone flashes red, the hull groans, VERA shouts.
  const glow = new THREE.Group(); for (const t of tiles) { const m = new THREE.Mesh(PLANE, flatMat(0xff2a2a, 0.0)); m.rotation.x = -Math.PI / 2; m.position.set(t.x, 0.18, t.z); glow.add(m); }
  g.scene.add(glow);
  g.whisper(`VERA: ¡Impacto inminente en ${name}! ¡Saca a tus robots de ahí!`); g.sound.alarm(); g.ping(hit.x, hit.z, '¡Impacto!', '#ff3a3a'); g.autoFocus(hit.x, hit.z, 2.5, true);
  g.banner(`${title} EN ${name.toUpperCase()}`, 'Algo va a atravesar el casco. Lo que haya en esa zona va a saltar por los aires.', 'bad');
  g.hz.custom((h) => {
    const k = Math.min(1, h.t / warn); for (const m of glow.children) m.material.opacity = (0.12 + 0.25 * k) * (0.5 + 0.5 * Math.sin(h.t * (8 + 10 * k)));
    g.addShake(0.08 + 0.3 * k * k); if (Math.random() < 0.3 + k) g.debris(hit.x + (Math.random() - 0.5) * 2, 0.4, hit.z + (Math.random() - 0.5) * 2, 0x6d7d91, 1, 2 + 3 * k);
    if (h.t > warn) h.done = true;
  }, [glow], () => {
    if (!alive(g)) { onOpen?.(null); return; }
    // The impact: a wave of explosions from the hull across the zone.
    g.slowmo(0.3, 1.6); g.letterbox(2.6); g.flashScreen('#ffd0a0', 0.85); g.addShake(1.6); g.punch(0.4); g.sound.boom();
    W.impact(g, '#ffd0a0'); W.shockwave(g, hit.x, hit.z, { color: 0xff6a2a, radius: 14, secs: 1.2 }); W.cracks(g, hit.x, hit.z, { color: 0xff6a2a, n: 12, len: 12, secs: 6 }); W.blackout(g, { secs: 1.6, depth: 0.5 }); W.sky(g);
    g.cinematic({ eyebrow: title, title: `${name.toUpperCase()} HA SALTADO POR LOS AIRES`, sub: 'Lo construido ahí está destrozado. Repáralo cuando puedas.', kind: 'boss', secs: 2.6 });
    if (!g.holes.has(`${hit.x},${hit.z},${hit.nx},${hit.nz}`) && hit.nx !== undefined && (hit.nx || hit.nz)) g.addHole(hit.x, hit.z, hit.nx, hit.nz, true);
    const order = tiles.slice().sort((a, b) => Math.hypot(a.x - hit.x, a.z - hit.z) - Math.hypot(b.x - hit.x, b.z - hit.z));
    order.filter((_, i) => i % 3 === 0).forEach((t, i) => g.after(0.03 * i, () => { if (alive(g)) { g.explosionFx(t.x, t.z, 1.4 + Math.random(), i % 2 ? 0xff6a2a : 0xffb060, 0.4); g.debris(t.x, 0.3, t.z, 0x4a5566, 4, 5); } }));
    let wrecked = 0;
    // Under a shield tower things survive the blast, badly hurt (that is what shields are for).
    let saved = 0;
    for (const s of g.structures) if (!s.dead && g.zoneOf(s.x, s.z) === zone && !M.isCoreTile(s.x, s.z)) { if (g.shielded(s.x, s.z) < 1 && s.type !== 'wall') { s.hp = Math.min(s.hp, s.maxHp * 0.2); saved++; } else { g.killStructure(s); wrecked++; } }
    if (saved) g.after(1.2, () => g.toast(`Los escudos han salvado ${saved} pieza${saved > 1 ? 's' : ''} de la irrupción.`));
    for (const r of [...g.robots]) if (g.zoneOf(r.pos.x, r.pos.z) === zone) g.damageRobot(r, r.maxHp * 0.6, true);
    for (const hch of g.hatches.values()) if (!hch.broken && g.zoneOf(hch.cx - hch.def.nx, hch.cz - hch.def.nz) === zone) g.damageHatch(hch, hch.maxHp * 2);
    if (!g.player.dead && g.zoneOf(g.player.pos.x, g.player.pos.z) === zone) g.hurtPlayer(g.playerMax() * 0.35);
    g.note(`Irrupción en ${name}: ${wrecked} piezas destrozadas`, 'bad');
    const c = order[Math.min(order.length - 1, Math.floor(order.length * 0.25))] || hit;
    g.after(0.9, () => { if (!alive(g)) { onOpen?.(null); return; } g.explosionFx(c.x, c.z, 3.5, 0xff4a2a, 0.6); g.ringFx(c.x, 0.2, c.z, 0xffffff, 6, 0.8); g.debris(c.x, 0.5, c.z, 0x3a3f4a, 40, 8); onOpen?.(c); });
  });
  return { zone };
}
// Between milestones: a big creature of the wave breaks in, with an escort.
export function irruptEvent(g, type) {
  irrupt(g, { title: 'IRRUPCIÓN', onOpen: (t) => {
    if (!t || !alive(g)) return;
    const def = M.ENEMIES[type] || M.ENEMIES.brute, e = g.spawn({ type: M.ENEMIES[type] ? type : 'brute', sp: true }, new THREE.Vector3(t.x, 0, t.z));
    const life = (g.waveLife || 0) * 0.08; e.state = 'inside'; e.hp = e.maxHp = Math.max(e.maxHp * 6, life); e.dmg *= 2; e.rise = 1; e.baseScale = 1.8; e.mesh.scale.setScalar(1.8); e.irruptor = true;
    V.eliteAura(e.mesh, (def.radius || 0.5) * 2, 0xff3a2a);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, x = t.x + Math.cos(a) * 1.8, z = t.z + Math.sin(a) * 1.8; if (!g.floor.has(M.tileKey(Math.round(x), Math.round(z)))) continue; const m = g.spawn({ type: 'brute', sp: true, hk: 0.5 }, new THREE.Vector3(x, 0, z)); m.state = 'inside'; m.rise = 0.8; }
    g.cinematic({ eyebrow: 'IRRUPCIÓN', title: def.name.toUpperCase(), sub: 'Sale del cráter con su escolta.', kind: 'boss', secs: 2.2, focus: { x: t.x, z: t.z } });
    g.sound.boss();
  } });
}

// ---------------- Station events (M.STATION_EVENTS) ----------------
// Each one starts with a banner and its own animation, and lasts a while (or until the wave ends). The engine keeps a few
// flags they set (gravK, magnet, solarOff, echoes, corrupt) and clears them with the wave.
const pick = a => a[Math.floor(Math.random() * a.length)];
const evDmg = g => M.dmgScale(M.effWave(g.save, g.save.wave + 1)) * 60;
function rainAt(g, x, z, dmg, color = 0x9ff6ff, r = 1.6, delay = 1.6, onLand = null) {
  g.hz.circle(x, z, r, delay, () => {}, color);
  g.after(Math.max(0.05, delay - 0.5), () => { if (alive(g)) g.hz.fall(x, z, 0.5, rock(color, 0.4), () => { if (!alive(g)) return; boom(g, x, z, r, dmg, 'event', color, 1.2); onLand?.(); }, color); });
}
function busyZone(g, avoidOxygen = true) {
  const oxy = g.machines.find(m => m.id === 'oxigeno'), counts = new Map();
  for (const s of g.structures) if (!s.dead) { const z = g.zoneOf(s.x, s.z); if (z && z !== 'core' && !(avoidOxygen && oxy && z === g.zoneOf(oxy.x, oxy.z))) counts.set(z, (counts.get(z) || 0) + 1); }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0])[Math.floor(Math.random() * Math.min(3, counts.size))] || null;
}
function zoneFloor(g, zone, color, opacity = 0.35) {
  const grp = new THREE.Group(); for (const t of g.zoneTiles(zone)) { const m = new THREE.Mesh(PLANE, flatMat(color, opacity)); m.rotation.x = -Math.PI / 2; m.position.set(t.x, 0.2, t.z); grp.add(m); }
  g.scene.add(grp); return grp;
}
const targetsIn = (g, zone) => ({ s: g.structures.filter(s => !s.dead && g.zoneOf(s.x, s.z) === zone), r: g.robots.filter(r => g.zoneOf(r.pos.x, r.pos.z) === zone), e: g.enemies.filter(e => e.state === 'inside' && g.zoneOf(e.pos.x, e.pos.z) === zone) });
export const EVENT_RUN = {
  cristales(g) { let n = 0; g.hz.custom((h, dt) => { if ((h.k = (h.k || 0) - dt) <= 0) { h.k = 5; n++; const pool = [...turrets(g), ...g.robots.map(r => r.pos)]; for (let i = 0; i < 4 && pool.length; i++) { const p = pick(pool); rainAt(g, p.x + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 2, evDmg(g) * 2, 0x9ff6ff); } } if (h.t > 40 || !alive(g)) h.done = true; }); },
  gravedad(g) { g.gravK = 0.55; g.vignette('120,170,255', 0.5); g.hz.custom((h, dt) => { if (Math.random() < dt * 40) { const p = g.player.pos; g.debris(p.x + (Math.random() - 0.5) * 18, 0.2, p.z + (Math.random() - 0.5) * 12, 0x8796a8, 1, 1.5); } if (h.t > 18 || !alive(g)) h.done = true; }, [], () => { g.gravK = 1; if (alive(g)) g.toast('La gravedad vuelve.'); }); },
  plasma(g) {
    const zone = busyZone(g); if (!zone) return; const floor = zoneFloor(g, zone, 0xff7a2a, 0); g.ping(g.zoneTiles(zone)[0]?.x || 0, g.zoneTiles(zone)[0]?.z || 0, 'Plasma', '#ff7a2a');
    g.whisper(`VERA: ¡Fuga de plasma en ${g.zoneName(zone)}! Saca a tus robots de ahí.`);
    g.hz.custom((h, dt) => {
      const hot = h.t > 3; for (const m of floor.children) m.material.opacity = hot ? 0.35 + Math.sin(h.t * 10) * 0.1 : 0.15 + 0.15 * Math.sin(h.t * 14);
      if (hot && (h.k = (h.k || 0) - dt) <= 0) { h.k = 1; const T = targetsIn(g, zone); for (const s of T.s) g.damageStructure(s, s.maxHp * 0.035, true); for (const r of T.r) g.damageRobot(r, r.maxHp * 0.04, true); for (const e of T.e) g.hitEnemy(e, e.maxHp * 0.03, 'event'); if (!g.player.dead && g.zoneOf(g.player.pos.x, g.player.pos.z) === zone) g.hurtPlayer(g.playerMax() * 0.04); const t = pick(g.zoneTiles(zone)); if (t) g.burst(t.x, 0.3, t.z, 0xff9a3c, 6, 2); }
      if (h.t > 21 || !alive(g)) h.done = true;
    }, [floor]);
  },
  nube(g) {
    const tiles = wideTiles(g); if (!tiles.length) return; const a = pick(tiles), b = tiles.reduce((m, t) => (Math.hypot(t.x - a.x, t.z - a.z) > Math.hypot(m.x - a.x, m.z - a.z) ? t : m), a);
    const cloud = new THREE.Mesh(DISC, flatMat(0x05030a, 0.6)); cloud.rotation.x = -Math.PI / 2; cloud.scale.setScalar(5); g.scene.add(cloud);
    g.hz.custom((h, dt) => { const k = Math.min(1, h.t / 22), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; cloud.position.set(x, 0.25, z); cloud.material.opacity = 0.5 + Math.sin(h.t * 3) * 0.1;
      if (Math.random() < dt * 30) g.burst(x + (Math.random() - 0.5) * 8, 0.8 + Math.random(), z + (Math.random() - 0.5) * 8, 0x2a1a3a, 1, 1);
      if ((h.k = (h.k || 0) - dt) <= 0 && g.enemies.length < M.MAX_ALIVE) { h.k = 1.4; for (let i = 0; i < 3; i++) { const m = g.spawn({ type: 'swarmer', sp: true, hk: 0.5 }, new THREE.Vector3(x + (Math.random() - 0.5) * 3, 0, z + (Math.random() - 0.5) * 3)); if (!g.floor.has(M.tileKey(Math.round(m.pos.x), Math.round(m.pos.z)))) m.pos.set(Math.round(x), 0, Math.round(z)); m.state = 'inside'; } }
      if (k >= 1 || !alive(g)) h.done = true; }, [cloud]);
  },
  sobrecarga(g) {
    const list = turrets(g).sort(() => Math.random() - 0.5).slice(0, 3 + Math.floor(Math.random() * 4));
    for (const s of list) g.hz.circle(s.x, s.z, 1.7, 3, () => { if (!alive(g) || s.dead) return; g.explosionFx(s.x, s.z, 1.6, 0xffe066, 0.8); g.lightning([new THREE.Vector3(s.x, 3, s.z), new THREE.Vector3(s.x, 0.5, s.z)], 0xffe066); g.damageStructure(s, s.maxHp * 0.6, true); for (const o of g.structures) if (o !== s && !o.dead && Math.hypot(o.x - s.x, o.z - s.z) < 1.7) g.damageStructure(o, o.maxHp * 0.2, true); }, 0xffe066);
    for (const s of list) g.burst(s.x, 1, s.z, 0xffe066, 10, 2);
  },
  grietas(g) { for (const t of spread(g, 3, null)) { const n = g.spawn({ type: 'nest', sp: true }, new THREE.Vector3(t.x, 0, t.z)); n.state = 'inside'; n.rise = 1; g.explosionFx(t.x, t.z, 1.8, 0xff6fd8, 0.3); g.ringFx(t.x, 0.2, t.z, 0xff6fd8, 3, 0.7); g.ping(t.x, t.z, 'Grieta', '#ff6fd8'); } },
  acido(g) {
    const zone = busyZone(g); if (!zone) return; const floor = zoneFloor(g, zone, 0xb0ff40, 0);
    g.hz.custom((h, dt) => { const k = Math.min(1, h.t / 3); for (const m of floor.children) m.material.opacity = 0.32 * k + Math.sin(h.t * 4 + m.position.x) * 0.05;
      if (k >= 1 && (h.k = (h.k || 0) - dt) <= 0) { h.k = 1; const T = targetsIn(g, zone); for (const s of T.s) g.damageStructure(s, s.maxHp * 0.015, true); for (const e of T.e) e.slow = Math.max(e.slow, 1.2); const t = pick(g.zoneTiles(zone)); if (t) g.burst(t.x, 0.3, t.z, 0xb0ff40, 4, 1.2); }
      if (h.t > 26 || !alive(g)) h.done = true; }, [floor]);
  },
  solar(g) { g.solarOff = true; g.hz.custom((h, dt) => { if ((h.k = (h.k || 0) - dt) <= 0) { h.k = 3; g.flashScreen('#fff4d0', 0.55); g.addShake(0.3); const pool = turrets(g); for (let i = 0; i < 2 && pool.length; i++) { const s = pick(pool); rainAt(g, s.x, s.z, evDmg(g) * 2.5, 0xffd060, 1.4, 1.2); } } if (h.t > 21 || !alive(g)) h.done = true; }, [], () => { g.solarOff = false; }); },
  reactor(g) { g.hz.custom((h, dt) => { if ((h.k = (h.k ?? 2) - dt) <= 0) { h.k = 4; g.ringFx(0, 0.4, 0, 0x3ff0d0, 6.5, 0.7); W.shockwave(g, 0, 0, { color: 0x3ff0d0, radius: 6.5, secs: 0.7 }); g.flashLight.position.set(0, 2, 0); g.flashLight.color.set(0x3ff0d0); g.flashLight.intensity = 40; g.addShake(0.3); for (const e of [...g.enemies]) if (e.state === 'inside' && Math.hypot(e.pos.x, e.pos.z) < 6.5) g.hitEnemy(e, e.maxHp * 0.08 + evDmg(g), 'event'); for (const s of g.structures) if (!s.dead && Math.hypot(s.x, s.z) < 6.5) g.damageStructure(s, s.maxHp * 0.04, true); } if (h.t > 22 || !alive(g)) h.done = true; }); },
  ecos(g) { g.echoes = true; },
  chatarra(g) { const tiles = wideTiles(g); const reward = Math.round(M.waveReward(g.save.wave + 1, g.save).scrap * 0.03); for (let i = 0; i < 8 && tiles.length; i++) { const t = pick(tiles); g.after(i * 0.6, () => { if (alive(g)) rainAt(g, t.x, t.z, evDmg(g) * 1.5, 0xf2c14e, 1.6, 2, () => { g.save.scrap += reward; g.floatText(`+${reward}`, t.x, 1.4, t.z, 'scrap'); g.burst(t.x, 0.6, t.z, 0xf2c14e, 14, 3); }); }); } },
  magnetico(g) { g.magnet = true; g.vignette('180,120,255', 0.35); g.hz.custom((h) => { if (Math.random() < 0.05) for (const s of turrets(g).slice(0, 6)) g.burst(s.x, 1.2, s.z, 0xb07aff, 1, 1); if (h.t > 22 || !alive(g)) h.done = true; }, [], () => { g.magnet = false; }); },
  hambre(g) { ATTACKS.crystal({ g, e: { dmg: evDmg(g), pos: { x: 0, z: 0 } }, k: 1, phase: 2, color: 0xb0ff40 }); },
  eclipserojo(g) { const prev = g.frenzy; g.frenzy = { x: 0, z: 0, radius: 999, k: 1.3 }; g.vignette('255,20,40', 0.7); g.hz.custom((h) => { if (Math.random() < 0.05) g.vignette('255,20,40', 0.4); if (h.t > 20 || !alive(g)) h.done = true; }, [], () => { if (g.frenzy?.radius === 999) g.frenzy = prev || null; }); },
  pozos(g) { for (const t of spread(g, 3, null)) { const x = t.x, z = t.z; g.hz.custom((h, dt) => { const pullTo = (p, k) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > 0.6 && d < 7) { const nx = p.x + (dx / d) * k * dt, nz = p.z + (dz / d) * k * dt; if (g.walkable(Math.round(nx), Math.round(nz))) { p.x = nx; p.z = nz; } } }; if (!g.player.dead) pullTo(g.player.pos, 2.2); for (const r of g.robots) pullTo(r.pos, 2); for (const e of g.enemies) if (e.state === 'inside' && !e.def.static) pullTo(e.pos, 1.5); if (Math.random() < 0.4) g.ringFx(x, 0.15, z, 0x7a40ff, 5 - (h.t % 1) * 4, 0.3); if (h.t > 14 || !alive(g)) { h.done = true; boom(g, x, z, 2.5, evDmg(g) * 2, 'event', 0x7a40ff, 1.8); } }); } },
  corrupto(g) { const spots = spread(g, 5, null); const discs = spots.map(t => { const m = new THREE.Mesh(DISC, flatMat(0x7a40ff, 0.3)); m.rotation.x = -Math.PI / 2; m.position.set(t.x, 0.2, t.z); m.scale.setScalar(2.5); g.scene.add(m); return m; }); g.corrupt = spots.map(t => ({ x: t.x, z: t.z })); g.hz.custom((h) => { for (const m of discs) m.material.opacity = 0.25 + Math.sin(h.t * 3) * 0.08; if (h.t > 25 || !alive(g)) h.done = true; }, discs, () => { g.corrupt = null; }); },
  orbital(g) { g.hz.custom((h, dt) => { if ((h.k = (h.k ?? 1) - dt) <= 0) { h.k = 8; const c = densest(g, null), a = Math.random() * Math.PI, L = 26, x0 = c.x - Math.sin(a) * L / 2, z0 = c.z - Math.cos(a) * L / 2; g.hz.line(x0, z0, a, L, 1.6, 1.8, () => { if (!alive(g)) return; W.impact(g, '#ffb0b0'); W.blackout(g, { secs: 0.8, depth: 0.4, color: '60,0,0' }); for (let s = 0; s < L; s += 1) { const x = x0 + Math.sin(a) * s, z = z0 + Math.cos(a) * s; g.after(s * 0.02, () => { if (alive(g)) { area(g, x, z, 1, evDmg(g) * 3, 'event'); if (s % 4 === 0) W.cracks(g, x, z, { color: 0xff4a4a, n: 3, len: 3, secs: 3 }); g.burst(x, 0.5, z, 0xff4a4a, 3, 3); g.lightning([new THREE.Vector3(x, 14, z), new THREE.Vector3(x, 0.2, z)], 0xff8a8a); } }); } g.addShake(0.6); g.sound.boom(); }, 0xff2a2a); } if (h.t > 25 || !alive(g)) h.done = true; }); },
  apagon(g) { const was = g.eclipse; g.eclipse = true; for (const l of g.lamps) { l.off = true; l.pool.visible = false; } g.sound.boom(); W.blackout(g, { secs: 2.4, depth: 0.8 }); g.hz.custom((h) => { if (Math.random() < 0.03) for (const l of g.lamps) if (Math.random() < 0.2) { l.pool.visible = !l.pool.visible; } if (h.t > 15 || !alive(g)) h.done = true; }, [], () => { g.eclipse = was; for (const l of g.lamps) { l.off = false; l.pool.visible = true; } }); },
  meteoro(g) { const c = densest(g, null, 5); g.whisper('VERA: ¡Meteoro gigante! ¡Fuera del círculo!'); g.autoFocus(c.x, c.z, 2, true); g.hz.circle(c.x, c.z, 5, 6, () => {}, 0xff5a2a); g.after(5.2, () => { if (!alive(g)) return; const m = rock(0xff6a2a, 1.6); g.hz.fall(c.x, c.z, 0.8, m, () => { if (!alive(g)) return; g.explosionFx(c.x, c.z, 5, 0xff6a2a, 0.6); g.flashScreen('#ffd0a0', 0.8); W.impact(g, '#ffd0a0'); W.shockwave(g, c.x, c.z, { color: 0xff6a2a, radius: 10, secs: 1, push: 3, stun: 1.2 }); W.sunburst(g, c.x, c.z, { color: 0xffb060, size: 16 }); W.cracks(g, c.x, c.z, { color: 0xff6a2a, n: 10, len: 9, secs: 6 }); W.sky(g); g.addShake(1.6); g.sound.boom(); g.debris(c.x, 0.5, c.z, 0x4a3a2a, 50, 9); for (const s of g.structures) if (!s.dead && Math.hypot(s.x - c.x, s.z - c.z) < 5) g.damageStructure(s, s.maxHp * 0.7, true); for (const r of [...g.robots]) if (Math.hypot(r.pos.x - c.x, r.pos.z - c.z) < 5) g.damageRobot(r, r.maxHp * 0.7, true); area(g, c.x, c.z, 5, evDmg(g) * 4, 'event'); }, 0xff6a2a); }); },
  interferencia(g) { g.jamAll = true; g.vignette('176,122,255', 0.4); g.hz.custom((h) => { if (Math.random() < 0.3) { const r = pick(g.robots); if (r) g.burst(r.pos.x, 1, r.pos.z, 0xb07aff, 2, 1.5); } if (h.t > 16 || !alive(g)) h.done = true; }, [], () => { g.jamAll = false; }); },
  cielo(g) { const tiles = wideTiles(g); for (let i = 0; i < 28; i++) g.after(i * 0.25, () => { if (!alive(g) || !tiles.length || g.enemies.length > M.MAX_ALIVE + 60) return; const t = pick(tiles), m = g.spawn({ type: Math.random() < 0.5 ? 'wasp' : 'moth', sp: true, hk: 0.5 }, new THREE.Vector3(t.x, 0, t.z)); m.state = 'inside'; m.popT = 0.35; g.burst(t.x, 2.5, t.z, 0xffd060, 4, 2); }); },
  sangre(g) { g.bloodK = 0.02; g.vignette('180,0,30', 0.5); g.hz.custom((h) => { if (Math.random() < 0.08) { const e = pick(g.enemies); if (e) g.burst(e.pos.x, 1, e.pos.z, 0xff2040, 2, 1); } if (h.t > 20 || !alive(g)) h.done = true; }, [], () => { g.bloodK = 0; }); },
  temblor(g) { g.hz.custom((h, dt) => { if ((h.k = (h.k ?? 1) - dt) <= 0) { h.k = 3; g.addShake(0.9); g.sound.boom(); { const t = rnd(wideTiles(g)); if (t) { W.cracks(g, t.x, t.z, { color: 0xffa040, n: 8, len: 10, secs: 4 }); W.shockwave(g, t.x, t.z, { color: 0xc09060, radius: 12, secs: 1.4, stun: 0.8 }); } } for (const s of turrets(g).sort(() => Math.random() - 0.5).slice(0, 5)) { g.damageStructure(s, s.maxHp * 0.15, true); g.debris(s.x, 0.3, s.z, 0x6a5a4a, 6, 3); } } if (h.t > 20 || !alive(g)) h.done = true; }); },
  avalancha(g) { const hs = M.waveBreaches(g.save.wave + 1, g.save); g.banner('¡AVALANCHA!', 'Todas las brechas a la vez.', 'bad'); W.blackout(g, { secs: 1.4, depth: 0.5, color: '40,0,0' }); for (const h of hs) { const [x, z] = h.tiles[0]; W.shockwave(g, x - h.nx, z - h.nz, { color: 0xff3a3a, radius: 5, secs: 0.8, tilt: false }); } for (let i = 0; i < 30; i++) g.after(i * 0.2, () => { if (!alive(g) || g.enemies.length > M.MAX_ALIVE + 80) return; const h = pick(hs); if (!h) return; const [x, z] = pick(h.tiles); const m = g.spawn({ type: 'swarmer', sp: true, hk: 0.4 }, new THREE.Vector3(x - h.nx, 0, z - h.nz)); m.state = 'inside'; }); },
};
export function runEvent(g, ev) {
  if (!alive(g) || !EVENT_RUN[ev.id]) return;
  g.banner(ev.name.toUpperCase(), ev.text, 'bad'); g.sound.alarm(); g.note(`Suceso: ${ev.name}`, 'warn');
  try { EVENT_RUN[ev.id](g); } catch (err) { console.error(err); }
}
