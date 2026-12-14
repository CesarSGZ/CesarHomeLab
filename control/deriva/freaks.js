// DERIVA: the creatures with a trick of their own (bodies in foes.js, numbers in ../deriva-encounters.js), the golden one, and what you get to
// answer them between waves 450 and 800: the time stop, the Exotitán, the masterpieces and the reactor's last beat.
//   act(g, e, dt)      what a freak does this frame: undefined = walk as any other, null = stay, { x, z } = go there.
//   hit / hurt / down  what its trick does to a blow, what it leaves when hit, what happens when it dies.
// All of it lives in the wave: cleanup(g) puts back whatever was in somebody's claws. The save never hears about any of this.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), P2 = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const RING = new THREE.RingGeometry(0.9, 1, 56), TORUS = new THREE.TorusGeometry(1, 0.06, 6, 40), OCTA = new THREE.OctahedronGeometry(1, 0), COL = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), ICO = new THREE.IcosahedronGeometry(1, 0), TAPER = new THREE.CylinderGeometry(0.62, 1, 1, 8).translate(0, 0.5, 0), CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const alive = g => g.phase === 'wave', inside = e => e.state !== 'approach' && e.hp > 0, floorAt = (g, x, z) => g.floor.has(M.tileKey(Math.round(x), Math.round(z)));
const walkTo = (g, e, p) => (g.clearLine(e.pos, p) ? p : g.chaseStep(e, p) || p);
const once = (g, id, text) => { const k = g._told ||= new Set(); if (k.has(id)) return; k.add(id); g.whisper(`VERA: ${text}`); };

// ---------------- Six tricks ----------------
const putBack = (g, s) => { s.carried = null; s.sinkY = 0; s.mesh.position.set(s.x, 0, s.z); s.mesh.rotation.y = 0; s.off = 0; };
const ACT = {
  // Mudanzas: walks to a turret, pulls it up by the roots, and goes home with it on its back.
  thief(g, e, dt) {
    if (e.loot) {
      const s = e.loot; if (s.dead || !g.structures.includes(s)) { e.loot = null; e.speedK /= 0.85; return undefined; }
      s.off = Math.max(s.off || 0, 0.6); s.sinkY = 1.15 + Math.abs(Math.sin(g.time * 13)) * 0.07; s.mesh.position.x = e.pos.x; s.mesh.position.z = e.pos.z; s.mesh.rotation.y = e.mesh.rotation.y;
      const en = e.entry, out = en ? { x: en.x - en.nx, z: en.z - en.nz } : { x: 0, z: 12 }; if (hyp(e.pos, out) > 0.7) return walkTo(g, e, out);
      putBack(g, s); g.killStructure(s); g.banner('SE LA HA LLEVADO', `${M.STRUCTURES[s.type].name} de nivel ${s.lvl}: queda rota donde estaba. Se puede reparar.`, 'bad'); g.killEnemy(e, 'self'); return null;
    }
    if (e.grab) { const s = e.grab; if (s.dead || s.carried || hyp(e.pos, s) > 2.6) { e.grab = null; e.pulling = false; return undefined; } e.pulling = true; e.dir.set(s.x - e.pos.x, 0, s.z - e.pos.z).normalize(); s.sinkY = Math.sin(g.time * 50) * 0.05 + (1.6 - e.pullT) * 0.12; if (Math.random() < dt * 16) g.debris(s.x, 0.1, s.z, 0x5a6474, 2, 3); if ((e.pullT -= dt) > 0) return null; e.pulling = false; e.grab = null; e.loot = s; s.carried = e; e.speedK *= 0.85; g.shout(e, '¡Se la lleva!', '#ffa040'); g.ping(e.pos.x, e.pos.z, 'Te roban una torreta', '#ffa040'); g.sound.alarm(); g.ringFx(s.x, 0.15, s.z, 0xffa040, 1.6, 0.5); once(g, 'thief', 'Ese bicho se está llevando una torreta puesta. Si lo matáis antes de que salga, la suelta.'); return null; }
    if ((e.seek = (e.seek || 0) - dt) <= 0 || e.want?.dead || e.want?.carried) { e.seek = 1; e.want = g.structures.filter(s => !s.dead && !s.carried && s.type !== 'wall' && !(s.build > 0)).sort((a, b) => hyp(a, e.pos) - hyp(b, e.pos))[0] || null; }
    const s = e.want; if (!s || g.structures.filter(x => x.carried).length >= 3) return undefined; if (hyp(e.pos, s) < 1.5 + (e.scale - 1) * 0.6) { e.grab = s; e.pullT = 1.6; return null; } return walkTo(g, e, s);
  },
  // Campanero: a toll every six seconds; what it reaches cannot die for a moment.
  bell(g, e, dt) {
    if (e.ringT > 0) e.ringT -= dt * 0.6; if ((e.tollT = (e.tollT ?? 2 + e.seed * 3) - dt) > 0) return undefined; e.tollT = 6; e.ringT = 1; const R = 5.5, { x, z } = e.pos; g.shout(e, '¡TALÁN!', '#ffe08a'); g.sound.bell?.(180, 0.16); for (const [k, r] of [[0, R], [0.15, R * 0.75], [0.3, R * 0.5]]) g.after(k, () => alive(g) && g.ringFx(x, 0.3, z, 0xffe08a, r, 0.6)); W.shockwave(g, x, z, { color: 0xffe08a, radius: R, secs: 0.6, tilt: false, height: 1.2 });
    const l = g.enemies.filter(o => o !== e && !o.def.boss && !o.def.static && inside(o) && hyp(o.pos, e.pos) < R); for (const o of l) { o.inv = 1.5; o.sung = 4; g.burst(o.pos.x, 0.9, o.pos.z, 0xffe08a, 3, 1.2); } g.after(1.5, () => { for (const o of l) if (o.inv > 0) o.inv = 0; }); return undefined;
  },
  // Gólem: looks for your wrecks first, and wears them.
  golem(g, e, dt) {
    if ((e.seek = (e.seek ?? 0.5) - dt) <= 0) { e.seek = 0.6; e.want = (e.grown || 0) >= 8 ? null : g.structures.filter(s => s.dead && !s.worn && s.type !== 'wall' && hyp(s, e.pos) < 14).sort((a, b) => hyp(a, e.pos) - hyp(b, e.pos))[0] || null; } const s = e.want; if (!s || !s.dead || s.worn) return undefined;
    if (hyp(e.pos, s) > 1.4) return walkTo(g, e, s); s.worn = e; s.mesh.visible = false; (e.parts ||= []).push(s); e.grown = (e.grown || 0) + 1; e.want = null; e.maxHp *= 1.16; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.16); e.dmg *= 1.1; e.baseScale = (e.baseScale || 1) * 1.06; e.scale *= 1.06; g.shout(e, `Se pone tu ${M.STRUCTURES[s.type].name.toLowerCase()}`, '#ff9a4a'); g.lightning([v3(s.x, 0.4, s.z), v3(e.pos.x, 1.4, e.pos.z)], 0xff9a4a); g.debris(s.x, 0.5, s.z, 0x8796a8, 10, 4); g.sound.build(); once(g, 'golem', 'Se está haciendo un cuerpo con nuestras torretas rotas. Cuantas más ruinas, más grande.'); return null;
  },
  // Bola de demolición: rolls, bounces three times, ends on its back.
  comet(g, e, dt) {
    if (e.dizzy > 0) { e.dizzy -= dt; return null; }
    if (e.roll2 > 0) {
      const sp = 12.5, nx = e.pos.x + e.vx * sp * dt, nz = e.pos.z + e.vz * sp * dt, ok = (x, z) => floorAt(g, x, z) && !M.isCoreTile(Math.round(x), Math.round(z)) && !g.decor.has(M.tileKey(Math.round(x), Math.round(z))), bounce = () => { e.bounces++; e.hitSet = new Set(); g.addShake(0.3); g.ringFx(e.pos.x, 0.3, e.pos.z, 0xff7a2a, 2, 0.35); g.debris(e.pos.x, 0.5, e.pos.z, 0xff7a2a, 8, 5); g.sound.blip?.(120, 0.2, 0.12, 'square', 0.4); };
      const fx = ok(nx, e.pos.z), fz = ok(e.pos.x, nz); if (!fx) e.vx *= -1; if (!fz) e.vz *= -1; if (!fx || !fz) bounce(); else if (!ok(nx, nz)) { e.vx *= -1; e.vz *= -1; bounce(); } else { e.pos.x = nx; e.pos.z = nz; } e.dir.set(e.vx, 0, e.vz); e.roll2 -= dt; if (Math.random() < dt * 40) g.burst(e.pos.x, 0.3, e.pos.z, 0xffa040, 2, 2);
      for (const s of g.structures) { if (s.dead || e.hitSet.has(s) || hyp(s, e.pos) > 1) continue; e.hitSet.add(s); if (s.type === 'wall') { g.damageStructure(s, s.maxHp * 0.7, true); e.vx *= -1; e.vz *= -1; bounce(); break; } g.damageStructure(s, Math.max(e.dmg * 2, s.maxHp * 0.12), true); g.debris(s.x, 0.7, s.z, 0x8796a8, 6, 5); }
      for (const r of [...g.robots]) if (!e.hitSet.has(r) && hyp(r.pos, e.pos) < 1) { e.hitSet.add(r); r.stunT = Math.max(r.stunT || 0, 1.2); g.damageRobot(r, r.maxHp * 0.15, true); } if (!g.player.dead && !e.hitSet.has(g.player) && hyp(g.player.pos, e.pos) < 1) { e.hitSet.add(g.player); g.hurtPlayer(g.playerMax() * 0.3); }
      if (e.bounces >= 3 || e.roll2 <= 0) { e.roll2 = 0; e.dizzy = 4.5; e.rollT = 7; g.shout(e, '¡Mareado! Daño ×3', '#ffe066'); g.floatText('PANZA ARRIBA', e.pos.x, 2.2, e.pos.z, 'shard'); } return null;
    }
    if (e.aimT > 0) { e.aimT -= dt; if (e.aimT <= 0) { e.roll2 = 3.2; e.bounces = 0; e.hitSet = new Set(); } return null; }
    if ((e.rollT = (e.rollT ?? 2 + e.seed * 3) - dt) > 0) return undefined; const t = pick(g.structures.filter(s => !s.dead && hyp(s, e.pos) < 11 && hyp(s, e.pos) > 2.5 && g.clearLine(e.pos, s))) || (g.player.dead ? null : g.player.pos); if (!t) { e.rollT = 1; return undefined; } const a = Math.atan2(t.x - e.pos.x, t.z - e.pos.z); e.vx = Math.sin(a); e.vz = Math.cos(a); e.dir.set(e.vx, 0, e.vz); e.aimT = 0.9; g.hz.line(e.pos.x, e.pos.z, a, 9, 1.5, 0.9, () => {}, 0xff7a2a); g.shout(e, 'Rueda', '#ff7a2a'); return null;
  },
  // Faro negro: a slow beam; what it lights stops firing.
  lighthouse(g, e, dt) {
    e.beamA = ((e.beamA ?? e.seed * P2) + dt * 0.6) % P2; if ((e.lightT = (e.lightT || 0) - dt) > 0) return undefined; e.lightT = 0.15; let n = 0; for (const s of g.structures) { if (s.dead || s.type === 'wall') continue; const d = hyp(s, e.pos); if (d > 9) continue; const q = Math.atan2(s.x - e.pos.x, s.z - e.pos.z) - e.beamA; if (Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > 0.2 + 0.4 / Math.max(1, d)) continue; n++; if (!(s.off > 0.4)) g.burst(s.x, 1.1, s.z, 0x9a4aff, 4, 1); s.off = Math.max(s.off || 0, 1.6); } if (n) g.shout(e, 'Apaga con la luz', '#b07aff'); return undefined;
  },
  // Matrioska: each quarter of its life is a doll.
  doll(g, e) {
    const k = Math.min(3, Math.floor((1 - e.hp / e.maxHp) * 4)); if (k <= (e.layer || 0)) return undefined; e.layer = k; e.armor = Math.max(0, e.armor - 0.13); e.speedK *= 1.34; e.inv = 0.5; g.after(0.5, () => { if (e.inv > 0) e.inv = 0; }); g.debris(e.pos.x, 0.9, e.pos.z, [0x2a2f6a, 0x7a1f3a, 0x1f6a4a][k - 1], 22, 6); g.explosionFx(e.pos.x, e.pos.z, 1.5, [0x6a7aff, 0xff5a8a, 0x6dffb0][k - 1], 0.7); g.shout(e, ['Otra dentro', 'Y otra', '¡La última corre!'][k - 1], '#ff8ab0'); g.sound.build(); if (k === 3) { e.def = { ...e.def, corerunner: true }; e.target = null; } return undefined;
  },
  // El Dorado: runs from place to place until its time is up.
  gold(g, e, dt) {
    e.goldT = (e.goldT ?? M.GOLD_SECS) - dt; if (e.goldT <= 0) { W.sunburst(g, e.pos.x, e.pos.z, { color: 0xffd84a, size: 8 }); g.banner('SE HA IDO', 'El Dorado se larga con el resto. Volverá.', ''); g.killEnemy(e, 'self'); return null; } const s = Math.ceil(e.goldT); if (s <= 5 && s !== e.cnt) { e.cnt = s; g.floatText(`${s}`, e.pos.x, 2, e.pos.z, 'count'); }
    if (Math.random() < dt * 14) g.burst(e.pos.x, 0.8, e.pos.z, 0xffd84a, 1, 1.2); if (!e.run2 || hyp(e.pos, e.run2) < 1 || (e.runT = (e.runT || 0) - dt) <= 0) { e.runT = 5; const l = [...g.floor.values()].filter(t => M.AREAS[t.area]?.wide && hyp(t, e.pos) > 8); e.run2 = pick(l) || { x: 0, z: 6 }; } return walkTo(g, e, e.run2);
  },
};
export const act = (g, e, dt) => { const f = ACT[e.def.freak]; return f ? f(g, e, dt) : undefined; };
export const hitK = e => (e.dizzy > 0 ? 3 : e.roll2 > 0 ? 0.35 : 1);
// The golden one pays as it is hurt: up to half a wave on the way, and a whole one if it falls.
export function hurt(g, e, dealt) { const inc = e.goldInc ||= M.waveIncome(g.save.wave + 1, g.save), add = Math.round(Math.min(dealt, Math.max(0, e.hp)) / e.maxHp * inc * 0.5); if (!add) return; g.save.scrap += add; e.paid = (e.paid || 0) + add; if ((e.coinT = (e.coinT || 0) + 1) % 6 === 0) { g.floatText(`+${g.fmt(e.paid)}`, e.pos.x, 1.6, e.pos.z, 'scrap'); g.debris(e.pos.x, 0.8, e.pos.z, 0xffd84a, 3, 4); } }
export function down(g, e, source) {
  if (e.loot && !e.loot.dead) { const s = e.loot; e.loot = null; putBack(g, s); g.explosionFx(s.x, s.z, 1.2, 0x55f0ff, 0.5); g.ringFx(s.x, 0.2, s.z, 0x55f0ff, 1.8, 0.5); g.floatText('¡RECUPERADA!', s.x, 1.8, s.z, 'shard'); g.unlock?.('mudanzas'); }
  if (e.grab) e.grab.sinkY = 0;
  if (e.parts?.length) { for (const s of e.parts) { s.worn = null; if (s.dead && g.structures.includes(s)) { s.mesh.visible = true; if (source !== 'self' && alive(g)) { g.fix({ kind: 'structure', ref: s }); s.hp = s.maxHp * 0.5; } } } e.parts = null; if (source !== 'self') g.floatText('SUELTA TUS PIEZAS', e.pos.x, 2.4, e.pos.z, 'shard'); }
  if (e.type === 'goldling' && source !== 'self') { const inc = e.goldInc || M.waveIncome(g.save.wave + 1, g.save); g.save.scrap += Math.round(inc); W.impact(g, '#ffe89a'); W.sunburst(g, e.pos.x, e.pos.z, { color: 0xffd84a, size: 18, secs: 2 }); g.slowmo(0.3, 1.2); g.debris(e.pos.x, 1, e.pos.z, 0xffd84a, 70, 10); for (let i = 0; i < 6; i++) g.after(i * 0.12, () => g.ringFx(e.pos.x, 0.2, e.pos.z, i % 2 ? 0xffffff : 0xffd84a, 2 + i * 1.3, 0.6)); g.cinematic({ eyebrow: 'EL DORADO', title: '¡ORO!', sub: `+${g.fmt(Math.round(inc + (e.paid || 0)))} de chatarra`, kind: 'win hito', secs: 2.6 }); g.unlock?.('dorado'); g.sound.stinger?.('victory'); }
}
// Whatever was in somebody's claws goes back to its tile (end of the wave, retry, leaving).
export function cleanup(g) { for (const s of g.structures || []) { if (s.carried) putBack(g, s); if (s.worn) { s.worn = null; if (s.mesh) s.mesh.visible = true; } } g._told = null; endMecha(g, true); g.stopT = 0; g.el?.stage?.classList?.remove('is-stopped'); g.stage?.classList.remove('is-stopped'); g.sound.hush?.(1); }

export function golden(g) {
  if (!alive(g)) return; const t = pick([...g.floor.values()].filter(q => M.AREAS[q.area]?.wide)); if (!t) return; W.sunburst(g, t.x, t.z, { color: 0xffd84a, size: 14 }); const e = g.spawn({ type: 'goldling', sp: true }, v3(t.x, 0, t.z)); e.state = 'inside'; e.hp = e.maxHp = Math.max(1, (g.waveLife || 1) * 0.012); e.scale = e.baseScale = 1.5; e.mesh.scale.setScalar(1.5); g.ping(t.x, t.z, '¡Es de oro!', '#ffd84a'); g.banner('¡EL DORADO!', `Corre y suelta chatarra a cada golpe. Tienes ${M.GOLD_SECS} segundos.`, 'good'); g.sound.stinger?.('hito'); g.after(0.4, () => alive(g) && g.autoFocus(t.x, t.z, 1.6));
}

// ---------------- Time stop ----------------
export function timestop(g) {
  const T = M.ABILITIES.timestop.time, p = g.player.pos; g.stopT = g.stopMax = T; W.impact(g, '#d8f4ff'); W.shockwave(g, p.x, p.z, { color: 0xd8f4ff, radius: 26, secs: 0.8, tilt: false, height: 3 }); g.stage.classList.add('is-stopped'); g.sound.hush?.(0.25); g.cinematic({ title: 'TIEMPO MUERTO', sub: '', kind: 'win', secs: 0.9 });
  // A clock face round you counts it down.
  const o = new THREE.Group(), face = new THREE.Mesh(RING, addM(0xd8f4ff, 0.8)), hand = new THREE.Mesh(V.BOX, addM(0xffffff, 0.95)), ticks = []; face.rotation.x = -Math.PI / 2; face.scale.setScalar(2.6); o.add(face); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(V.BOX, addM(0xd8f4ff, 0.9)); const a = i / 12 * P2; m.position.set(Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2); m.rotation.y = a; m.scale.set(0.08, 0.02, 0.4); o.add(m); ticks.push(m); } o.add(hand); g.scene.add(o);
  g.hz.custom(h => { const k = h.t / T, a = -k * P2; o.position.set(g.player.pos.x, 0.12, g.player.pos.z); hand.rotation.y = a; hand.position.set(Math.sin(a) * 1.1, 0.02, Math.cos(a) * 1.1); hand.scale.set(0.07, 0.02, 2.2); ticks.forEach((m, i) => { m.visible = i / 12 > k; }); if (h.t >= T || !alive(g)) h.done = true; }, [o], () => { g.stopT = 0; g.stage.classList.remove('is-stopped'); g.sound.hush?.(1); if (alive(g)) W.shockwave(g, g.player.pos.x, g.player.pos.z, { color: 0xffffff, radius: 12, secs: 0.5, tilt: false }); });
}
// Bosses only stay stopped for the first half.
export const stopped = (g, e) => g.stopT > 0 && (!(e.def.boss || e.spBoss) || g.stopT > g.stopMax / 2);

// ---------------- The Exotitán ----------------
function titan() {
  const g = new THREE.Group(), p = {}, A = 0x2e4a72, A2 = 0x5a7fae, D = 0x161e2c, T = 0xf2c14e, G = 0x55f0ff, b = p.b = V.pivot(g, 0, 2.2, 0), lit = m => { m.userData.noFlash = true; return m; }; p.legs = []; p.arms = [];
  for (const s of [-1, 1]) { const L = V.pivot(b, s * 0.55, -0.2, 0); V.shape(L, ICO, 0.34, 0, 0, 0, D); V.box(L, 0.46, 1.0, 0.5, 0, -0.5, 0.05, A); lit(V.box(L, 0.1, 0.6, 0.04, 0, -0.5, 0.32, T, 0x6a4a08)); const K = V.pivot(L, 0, -1.0, 0); V.shape(K, ICO, 0.27, 0, 0, 0, T); V.box(K, 0.54, 0.95, 0.58, 0, -0.5, 0, A2); V.box(K, 0.7, 0.26, 1.05, 0, -0.96, 0.12, D); p.legs.push(L); }
  V.box(b, 1.1, 0.4, 0.8, 0, -0.05, 0, D); const C = p.torso = V.pivot(b, 0, 0.2, 0); V.box(C, 1.75, 1.15, 1.15, 0, 0.6, 0, A); V.box(C, 1.45, 0.3, 1.25, 0, 1.2, 0, A2); V.box(C, 1.2, 0.5, 0.2, 0, 0.35, 0.6, A2); for (const s of [-1, 1]) V.box(C, 0.14, 1.05, 1.2, s * 0.72, 0.6, 0.02, T, 0x3a2804);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), new THREE.MeshPhongMaterial({ color: 0x9ff0ff, emissive: 0x1a6a88, specular: 0xffffff, shininess: 120, transparent: true, opacity: 0.6 })); glass.position.set(0, 0.95, 0.5); glass.userData.noFlash = true; C.add(glass); lit(V.box(C, 0.3, 0.12, 0.06, 0, 1.0, 0.78, 0xffffff, G)); lit(V.shape(C, OCTA, [0.2, 0.28, 0.1], 0, 0.36, 0.72, 0xffffff, G));
  for (const s of [-1, 1]) { V.box(C, 0.85, 0.6, 0.95, s * 1.15, 1.15, 0, A2); for (let i = 0; i < 4; i++) lit(V.shape(C, CYL, [0.11, 0.1, 0.11], s * 1.15 + (i % 2 - 0.5) * 0.36, 1.05 + Math.floor(i / 2) * 0.26, 0.49, 0xff9a5a, 0xff4a10)).rotation.x = Math.PI / 2; const M2 = V.pivot(C, s * 1.2, 0.85, 0); V.shape(M2, ICO, 0.3, 0, -0.1, 0, D); V.shape(M2, TAPER, [0.24, 0.8, 0.24], 0, -0.95, 0, A); const F = V.pivot(M2, 0, -0.95, 0); F.rotation.x = -1.1; if (s > 0) { V.box(F, 0.5, 0.6, 0.55, 0, -0.3, 0, A2); for (let i = 0; i < 5; i++) { const a = i / 5 * P2; V.shape(F, CYL, [0.075, 1.3, 0.075], Math.cos(a) * 0.15, -1.1, Math.sin(a) * 0.15, D); } p.gun = F; p.mouth = lit(V.shape(F, OCTA, [0.25, 0.4, 0.25], 0, -1.85, 0, 0xffffff, G)); } else { V.box(F, 0.6, 0.6, 0.6, 0, -0.35, 0, A2); for (let i = 0; i < 3; i++) V.box(F, 0.16, 0.5, 0.2, (i - 1) * 0.2, -0.85, 0.12, D); } p.arms.push(M2); }
  for (const s of [-1, 1]) { V.shape(C, CYL, [0.24, 0.9, 0.24], s * 0.45, 0.75, -0.75, D); lit(V.shape(C, CYL, [0.2, 0.1, 0.2], s * 0.45, 0.27, -0.75, 0xffffff, G)); const f = V.box(C, 0.08, 1.2, 0.5, s * 0.62, 1.55, -0.8, T, 0x3a2804); f.rotation.set(0.5, 0, -s * 0.3); } p.ring = new THREE.Mesh(RING, addM(G, 0.6)); p.ring.rotation.x = -Math.PI / 2; p.ring.position.y = 0.06; g.add(p.ring); g.userData.parts = p; return g;
}
const strike = (g, x, z, r, share, boss) => { for (const e of [...g.enemies]) if (inside(e) && !e.def.spRole && Math.hypot(e.pos.x - x, e.pos.z - z) < r + (e.def.radius || 0) * 0.5) g.hitEnemy(e, g.pw.dmgOf(e, share, boss), 'player'); else if (e.def.spRole && inside(e) && Math.hypot(e.pos.x - x, e.pos.z - z) < r) g.hitEnemy(e, e.maxHp * share * 0.5, 'player'); g.mono?.blast(x, z, r, 10); };
export function mecha(g) {
  if (g.mech) return false; const p = g.player, T = M.ABILITIES.mecha.time, m = titan(), at = { x: p.pos.x, z: p.pos.z }; m.scale.setScalar(1.15); g.hz.circle(at.x, at.z, 4.5, 1.1, () => {}, 0x55f0ff); g.sound.alarm(); g.letterbox(1.6); g.mech = { t: T + 1.1, m, on: false, cool: 0, step: 0 }; const o = new THREE.Group(); o.add(m);
  g.after(0.5, () => { if (!g.mech || !alive(g)) return; const X = p.pos.x, Z = p.pos.z; m.position.set(X, 26, Z); g.scene.add(m); g.hz.custom(h => { const k = Math.min(1, h.t / 0.6); m.position.y = 26 * (1 - k * k); g.burst(X, m.position.y + 1, Z, 0x9ff6ff, 3, 2); if (k < 1) return; h.done = true; if (!g.mech) return; g.mech.on = true; p.mesh.visible = false; W.impact(g, '#bff4ff'); W.shockwave(g, X, Z, { color: 0x55f0ff, radius: 9, secs: 0.9, push: 3, stun: 1.2 }); W.cracks(g, X, Z, { color: 0x55f0ff, n: 9, len: 6, secs: 5 }); strike(g, X, Z, 5, 0.5, 0.004); g.addShake(1.5); g.punch(0.35); g.sound.boom(); g.cinematic({ eyebrow: 'EXOTITÁN', title: 'ENLACE COMPLETO', sub: 'Dieciséis segundos. Písalos.', kind: 'win', secs: 1.4 }); }); });
}
export function updateMecha(g, dt) {
  const k = g.mech; if (!k?.on) return; const p = g.player, m = k.m, q = m.userData.parts; k.t -= dt; p.mesh.visible = false; p.hurt = 0; p.dead = 0; m.position.set(p.pos.x, 0, p.pos.z); m.rotation.y = p.yaw; k.walk = (k.walk || 0) + (p.moving ? dt * 7 : 0); q.legs.forEach((l, i) => { l.rotation.x = p.moving ? Math.sin(k.walk + i * Math.PI) * 0.65 : l.rotation.x * 0.8; }); q.b.position.y = 2.2 + Math.abs(Math.sin(k.walk)) * 0.12; q.ring.scale.setScalar(1.6 + Math.sin(g.time * 6) * 0.08); if (q.gun) q.gun.rotation.y = p.firing ? g.time * 20 : 0; q.mouth.visible = p.firing && Math.sin(g.time * 70) > 0;
  const st = Math.floor(k.walk / Math.PI); if (st !== k.step) { k.step = st; g.addShake(0.22); g.ringFx(p.pos.x, 0.12, p.pos.z, 0x55f0ff, 2.4, 0.35); g.debris(p.pos.x, 0.1, p.pos.z, 0x5a6474, 5, 3); strike(g, p.pos.x, p.pos.z, 2.2, 0.14, 0.0012); }
  if ((k.cool -= dt) <= 0) { const l = g.enemies.filter(e => inside(e) && e.vis > 0.5 && !(e.inv > 0) && hyp(e.pos, p.pos) < 11).sort((a, b) => b.hp - a.hp).slice(0, 4); if (l.length) { k.cool = 0.55; l.forEach((e, i) => { const s = i % 2 ? 1 : -1, a = v3(p.pos.x + Math.cos(p.yaw) * s * 1.3, 3.6, p.pos.z - Math.sin(p.yaw) * s * 1.3), r = new THREE.Mesh(CYL, new THREE.MeshBasicMaterial({ color: 0xffc080 })); r.scale.set(0.08, 0.4, 0.08); g.scene.add(r); g.hz.custom(h => { const w = Math.min(1, h.t / 0.38), x = a.x + (e.pos.x - a.x) * w, z = a.z + (e.pos.z - a.z) * w; r.position.set(x, 3.6 * (1 - w) + Math.sin(w * Math.PI) * 1.6 + 0.4, z); g.burst(x, r.position.y, z, 0xffa050, 1, 0.5); if (w >= 1) { h.done = true; if (alive(g)) { g.explosionFx(x, z, 1.2, 0xffa050, 0.5); strike(g, x, z, 1.5, 0.17, 0.0013); } } }, [r], () => r.material.dispose()); }); } }
  if (k.t <= 0 || !alive(g)) endMecha(g, !alive(g));
}
export function endMecha(g, quiet = false) { const k = g.mech; if (!k) return; g.mech = null; g.scene.remove(k.m); const p = g.player; if (p?.mesh) p.mesh.visible = !p.dead; if (quiet) return; p.hp = Math.max(p.hp, g.playerMax() * 0.6); W.impact(g, '#bff4ff'); W.shockwave(g, p.pos.x, p.pos.z, { color: 0xffb060, radius: 10, secs: 0.9, push: 3, stun: 1 }); g.explosionFx(p.pos.x, p.pos.z, 4, 0xffa040, 1); g.debris(p.pos.x, 2, p.pos.z, 0x5a7fae, 40, 9); g.addShake(1.3); g.sound.boom(); strike(g, p.pos.x, p.pos.z, 6, 0.5, 0.004); }

// ---------------- Masterpieces ----------------
export function starFx(g, s, t) { // a gold crown that turns over it and a thread of light you see from anywhere
  let o = s.starObj; if (!s.star || s.dead || s.carried) { if (o) { g.scene.remove(o); s.starObj = null; } return; } if (!o || o.parent !== g.scene) { o = s.starObj = new THREE.Group(); const r = new THREE.Mesh(TORUS, new THREE.MeshBasicMaterial({ color: 0xffe08a })), c = new THREE.Mesh(COL, addM(0xffd84a, 0.16)), f = new THREE.Mesh(RING, addM(0xffd84a, 0.75)); r.scale.setScalar(0.42); r.rotation.x = Math.PI / 2; r.position.y = 1.75; c.scale.set(0.16, 9, 0.16); c.position.y = 4.5; f.rotation.x = -Math.PI / 2; f.scale.setScalar(0.72); f.position.y = 0.09; o.add(r, c, f); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(OCTA, new THREE.MeshBasicMaterial({ color: 0xffffff })), a = i / 5 * P2; m.scale.set(0.06, 0.19, 0.06); m.position.set(Math.sin(a) * 0.42, 1.86, Math.cos(a) * 0.42); o.add(m); } g.scene.add(o); } o.position.set(s.x, Math.sin(t * 2) * 0.05, s.z); o.rotation.y = t * 0.9;
}
// ---------------- The reactor's last beat ----------------
export function lastBeat(g) {
  const n = g.save.wave + 1; if (!g.save.research?.latido || g.mission || !alive(g) || g.beatWave === n || g.coreHp > g.coreMax * 0.3) return; g.beatWave = n; g.coreHp = Math.max(g.coreHp, g.coreMax * 0.02) + g.coreMax * 0.15; W.implode(g, 0, 0, { color: 0x3ff0d0, secs: 0.5, radius: 9 }); g.slowmo(0.25, 1);
  g.after(0.45, () => { if (!alive(g)) return; W.impact(g, '#c0fff0'); W.shockwave(g, 0, 0, { color: 0x3ff0d0, radius: 16, secs: 1.2, push: 6, stun: 2.5, height: 4 }); W.sunburst(g, 0, 0, { color: 0x3ff0d0, size: 26, secs: 1.6 }); g.sound.boom(); g.addShake(1.6); strike(g, 0, 0, 9, 0.5, 0.004); g.cinematic({ title: 'ÚLTIMO LATIDO', sub: 'El reactor se defiende solo. No lo volverá a hacer en esta oleada.', kind: 'win', secs: 2 }); });
}
