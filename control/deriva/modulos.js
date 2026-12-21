// DERIVA: what the late modules do during a wave (César, 21-12-2026: «los nuevos acoples de módulos a la estación deben ser divertidos
// originales y además venir con mucha energía extra»). Each one docks with its own room, a wide zone with three breaches and a machine:
//   MassDriver  the Cañón de masa (420): every few seconds it turns to the line with most Vítreos in it and fires a slug through the whole
//               station; everything on the line loses a share of its life and is thrown back.
//   Hive        the Colmena de drones (470): at the start of the wave and every half minute it lets out a swarm of drones that hunt for a
//               while (what is at the reactor first) and burn out.
//   Assault     the Muelle de asalto (375, bought): at the start of each wave its shuttle drops a squad of the fleet in its bay. The trips
//               to the bases of your friends are in asalto.js.
// Damage is a share of the life of each creature (like the trophies and the mercenaries), so they are worth the same on any wave.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inside = e => e.hp > 0 && e.state === 'inside' && (e.vis ?? 1) > 0.3 && !(e.inv > 0) && !e.under && !e.leapT;
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

export class LateModules {
  constructor(g) { this.g = g; this.drones = []; this.slugT = 6; this.hiveT = 0; this.fx = []; }
  machine(id) { return this.g.machines.find(m => m.id === id && !m.dead); }
  waveStart() {
    const g = this.g; this.slugT = 6; this.hiveT = 1.5; this.clear();
    const dock = this.machine('asalto'); if (dock && !g.mission) { const n = 2 + Math.min(6, Math.floor(M.moduleLevel(g.save, 'asalto') / 3)); g.after(2.5, () => { if (g.phase === 'wave') { g.marines.drop(n, M.squadK(g.save), false); g.whisper('MUELLE DE ASALTO: la lanzadera deja un pelotón en la bahía.'); } }); }
  }
  clear() { for (const d of this.drones) this.g.scene.remove(d.mesh); this.drones = []; for (const f of this.fx) this.g.scene.remove(f.m); this.fx = []; }
  tick(dt) {
    const g = this.g; if (g.phase !== 'wave' || g.mission) { if (this.drones.length) this.clear(); return; }
    this.fxTick(dt);
    const gun = this.machine('canon'); if (gun && (this.slugT -= dt) <= 0) { const k = M.canonShot(g.save); this.slugT = k.every; this.fire(gun, k); }
    const hive = this.machine('colmena'); if (hive && (this.hiveT -= dt) <= 0) { const k = M.hiveSwarm(g.save); this.hiveT = k.every; this.release(hive, k); }
    this.droneTick(dt);
  }
  // The line through the station with most Vítreos on it (24 directions from the cannon), and the slug down it.
  fire(gun, k) {
    const g = this.g, foes = g.enemies.filter(inside); if (!foes.length) { this.slugT = 1.5; return; }
    let best = null, bn = 0;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a); let n = 0; for (const e of foes) { const rx = e.pos.x - gun.x, rz = e.pos.z - gun.z, along = rx * dx + rz * dz; if (along > 1 && along < k.reach && Math.abs(rx * dz - rz * dx) < k.width + (e.def.radius || 0.4)) n += g.coreSet?.has(e) ? 3 : 1; } if (n > bn) { bn = n; best = { dx, dz, a }; } }
    if (!best) { this.slugT = 1.5; return; }
    const { dx, dz } = best, hit = [];
    for (const e of foes) { const rx = e.pos.x - gun.x, rz = e.pos.z - gun.z, along = rx * dx + rz * dz; if (along > 1 && along < k.reach && Math.abs(rx * dz - rz * dx) < k.width + (e.def.radius || 0.4)) hit.push(e); }
    const m = g.machines.find(x => x.id === 'canon'); if (m?.mesh) { const p = m.mesh.userData.parts; if (p?.turret) p.turret.rotation.y = Math.atan2(dx, dz); }
    g.by = m; for (const e of hit) { const d = g.pw.dmgOf(e, k.share, k.share * 0.05); if (d > 0) g.hitEnemy(e, d, 'turret'); if (e.hp > 0 && !e.def.boss && !e.def.static) { const nx = e.pos.x + dx * 1.2, nz = e.pos.z + dz * 1.2; if (g.walkable(Math.round(nx), Math.round(nz))) { e.pos.x = nx; e.pos.z = nz; } e.slow = Math.max(e.slow || 0, 1.5); } } g.by = null;
    // The slug: a white-hot bar down the whole line, a shock ring at the muzzle and the station shaking.
    const L = k.reach, bar = new THREE.Mesh(V.BOX, addM(0xffd8a0, 0.95)), core = new THREE.Mesh(V.BOX, addM(0xffffff, 1));
    for (const b of [bar, core]) { b.position.set(gun.x + dx * L / 2, 1.1, gun.z + dz * L / 2); b.rotation.y = Math.atan2(dx, dz); g.scene.add(b); }
    bar.scale.set(1.1, 0.6, L); core.scale.set(0.35, 0.25, L); this.fx.push({ m: bar, t: 0, d: 0.5, k: 1.1 }, { m: core, t: 0, d: 0.35, k: 0.35 });
    g.ringFx(gun.x + dx * 2, 1.1, gun.z + dz * 2, 0xffb060, 3.4, 0.5); g.explosionFx(gun.x + dx * 2.5, gun.z + dz * 2.5, 1.6, 0xffb060, 1.1); g.addShake(0.5); g.sound.boom?.(); g.flashLight.position.set(gun.x, 3, gun.z); g.flashLight.color.set(0xffb060); g.flashLight.intensity = 45;
    for (let s = 4; s < L; s += 3) g.burst(gun.x + dx * s, 1.1, gun.z + dz * s, s % 2 ? 0xffd8a0 : 0xffffff, 3, 3);
    if (hit.length >= 8) g.floatText(`CAÑÓN DE MASA · ${hit.length}`, gun.x + dx * 6, 2.4, gun.z + dz * 6, 'count');
  }
  fxTick(dt) { for (const f of this.fx) { f.t += dt; const q = Math.max(0, 1 - f.t / f.d); f.m.material.opacity = q; f.m.scale.x = f.k * (0.4 + 0.6 * q); if (f.t >= f.d) { this.g.scene.remove(f.m); f.done = true; } } this.fx = this.fx.filter(f => !f.done); }
  // The swarm: little drones that leave the hive in a spiral and go hunting.
  release(hive, k) {
    const g = this.g; g.ringFx(hive.x, 2.2, hive.z, 0xb0ff5a, 2.4, 0.6); g.burst(hive.x, 2.4, hive.z, 0xb0ff5a, 20, 3);
    for (let i = 0; i < k.n; i++) {
      const mesh = V.robot('swarm'); mesh.scale.setScalar(0.55); mesh.traverse(o => { if (o.isMesh) o.castShadow = false; }); mesh.userData.cull = 2; g.scene.add(mesh);
      const a = (i / k.n) * Math.PI * 2; this.drones.push({ mesh, pos: v3(hive.x + Math.sin(a) * 0.8, 0, hive.z + Math.cos(a) * 0.8), y: 2.2, life: k.life, cool: Math.random() * 0.5, target: null, think: 0, seed: Math.random(), share: k.share, every: k.fire, spin: a });
    }
    if (k.n) g.whisper(`COLMENA: ${k.n} drones salen a cazar.`);
  }
  droneTick(dt) {
    const g = this.g, foes = g.enemies;
    for (const d of this.drones) {
      d.life -= dt; if (d.life <= 0) { g.burst(d.pos.x, d.y, d.pos.z, 0xb0ff5a, 6, 2); g.scene.remove(d.mesh); d.done = true; continue; }
      if ((d.think -= dt) <= 0 || !d.target || d.target.hp <= 0 || !g.enemies.includes(d.target)) { d.think = 0.4; d.target = null; let bd = 1e9; for (const e of g.coreFoes?.length ? g.coreFoes : foes) { if (!inside(e)) continue; const q = dist(e.pos, d.pos); if (q < bd) { bd = q; d.target = e; } } }
      const e = d.target, t = g.animT + d.seed * 9;
      if (e) { const q = dist(e.pos, d.pos), want = q > 3 ? 1 : 0, sx = (e.pos.x - d.pos.x) / (q || 1), sz = (e.pos.z - d.pos.z) / (q || 1), sp = 9 * dt; if (want) { d.pos.x += sx * Math.min(q - 2.5, sp); d.pos.z += sz * Math.min(q - 2.5, sp); } else { d.pos.x += Math.cos(t * 2) * dt * 2; d.pos.z += Math.sin(t * 2) * dt * 2; }
        d.mesh.rotation.y = Math.atan2(sx, sz);
        if (q < 4.5 && (d.cool -= dt) <= 0) { d.cool = d.every; g.lightning([v3(d.pos.x, d.y, d.pos.z), v3(e.pos.x, 0.6, e.pos.z)], 0xb0ff5a); const dmg = g.pw.dmgOf(e, d.share, d.share * 0.05); if (dmg > 0) g.hitEnemy(e, dmg, 'ally'); }
      } else { d.pos.x += Math.cos(t) * dt * 3; d.pos.z += Math.sin(t) * dt * 3; }
      d.y = 2.2 + Math.sin(t * 3) * 0.25; d.mesh.position.set(d.pos.x, d.y, d.pos.z);
    }
    this.drones = this.drones.filter(d => !d.done);
  }
}
