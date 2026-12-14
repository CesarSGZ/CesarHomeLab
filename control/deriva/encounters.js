// DERIVA: the great encounters (M.ENCOUNTERS): seven waves between milestones that are played like no other. Their bodies are in foes.js.
//   EncounterRun  a SetPieceRun with its own ending and no race against the reactor (that is what makes a milestone a wall).
//   KIT[id]       what only that one does: at (where it comes in), enter, tick (every frame, it also moves it: def.driven), hit (what its
//                 protection does to a blow), opened (its shield gone), down (cleaning).
// Everything is announced on the floor first and lives in g.hz, so it pauses and is cleared with the wave. Nothing here touches the save.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { STAGE, grapple } from './stage.js';
import { ATTACKS, SetPieceRun, area, boom, coreCap, densest, wideTiles } from './setpieces.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], v3 = (x, y, z) => new THREE.Vector3(x, y, z), P2 = Math.PI * 2;
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const DISC = new THREE.CircleGeometry(1, 48), RING = new THREE.RingGeometry(0.94, 1, 72), COL = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), ICO = new THREE.IcosahedronGeometry(1, 0);
const alive = g => g.phase === 'wave', turrets = g => g.structures.filter(s => !s.dead && s.type !== 'wall'), hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), floorAt = (g, x, z) => g.floor.has(M.tileKey(Math.round(x), Math.round(z)));
const flat = (g, geo, mat, x, z, s, y = 0.13) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(s); g.scene.add(m); return m; };
// Moves something towards a point; returns how far it still is.
const glide = (e, x, z, speed, dt) => { const dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz); if (d > 0.02) { const s = Math.min(d, speed * dt); e.pos.x += dx / d * s; e.pos.z += dz / d * s; e.dir.set(dx / d, 0, dz / d); } return d; };
const face = (e, p) => { const dx = p.x - e.pos.x, dz = p.z - e.pos.z, l = Math.hypot(dx, dz) || 1; e.dir.set(dx / l, 0, dz / l); };
const every = (o, key, dt, secs, first = secs) => { o[key] = (o[key] ?? first) - dt; if (o[key] > 0) return false; o[key] = secs; return true; };
// The middle of each wide zone, on a tile you can stand on.
const centres = g => [...new Set(wideTiles(g).map(t => t.area))].map(z => { const l = wideTiles(g).filter(t => t.area === z), cx = l.reduce((t, q) => t + q.x, 0) / l.length, cz = l.reduce((t, q) => t + q.z, 0) / l.length; const t = l.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0]; return { x: t.x, z: t.z, zone: z }; });
const busiest = (g, not = null) => { const n = z => turrets(g).filter(s => g.zoneOf(s.x, s.z) === z).length, l = centres(g).filter(c => c.zone !== not); return l.sort((a, b) => n(b.zone) * rnd(0.7, 1.3) - n(a.zone) * rnd(0.7, 1.3))[0] || { x: 0, z: 6, zone: 'core' }; };
// A thing to shoot at that belongs to the boss: its life is a share of the boss's.
function piece(run, type, x, z, share, more = {}) {
  const g = run.g, e = g.spawn({ type, sp: true }, v3(x, 0, z)); e.state = 'inside'; e.boss = run.boss; e.hp = e.maxHp = Math.max(1, run.life * share); e.dmg = run.boss.dmg; e.rise = 0; Object.assign(e, more); (run.pieces ||= []).push(e); return e;
}
const troop = (run, x, z, n, spread2 = 1.4) => { const g = run.g, w = run.n, types = ['brute', 'shredder', 'spitter', 'brood', 'colossling'].filter(t => M.ENEMIES[t]?.from <= w); for (let i = 0; i < n && g.enemies.length < M.MAX_ALIVE; i++) { const a = i / n * P2, X = x + Math.cos(a) * spread2, Z = z + Math.sin(a) * spread2, ok = floorAt(g, X, Z), m = g.spawn({ type: pick(types), sp: true, hk: 0.8 }, v3(ok ? X : x, 0, ok ? Z : z)); m.state = 'inside'; m.popT = 0.35; } };
const shell = (run, x, z, r, delay, mult, color, size = 1.4) => { const g = run.g, e = run.boss; g.hz.circle(x, z, r, delay, () => {}, color); g.after(Math.max(0.05, delay - 0.4), () => { if (!alive(g) || run.done) return; const m = new THREE.Mesh(ICO, V.mat(color, color)); m.scale.setScalar(0.4); g.hz.fall(x, z, 0.4, m, () => { if (alive(g) && !run.done) boom(g, x, z, r, e.dmg * mult, e.type, color, size); }, color); }); };
const told = (run, id, title, sub, kind = 'bad') => { const k = `t_${id}`; if (run[k]) return false; run[k] = true; run.g.banner(title, sub, kind); return true; };

const KIT = {
  // ---------------- The train: three laps and the reactor ----------------
  tren: {
    at(run) { run.path = track(run.g); return run.path.pts[0]; },
    enter(run, e) {
      const g = run.g, P = run.path, cars = [0, 1, 2, 3]; run.d = 0; run.lap = 1; run.hold = 1.2; run.speed = clamp(P.len / 24, 4.5, 9); run.hit = new Map(); run.cars = cars.map(kind => piece(run, 'sp_wagon', P.pts[0].x, P.pts[0].z, kind === 0 ? 0.2 : 0.13, { kind, vis: 0, under: true }));
      // The rails: light laid over the whole route, so you see where it will pass.
      const n = P.pts.length, im = new THREE.InstancedMesh(V.BOX, addM(0x55e0ff, 0.5), n * 3), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = v3(0, 1, 0); P.pts.forEach((p, i) => { const o = P.pts[(i + 1) % n], a = Math.atan2(o.x - p.x, o.z - p.z), L = Math.hypot(o.x - p.x, o.z - p.z); q.setFromAxisAngle(up, a); const cx = (p.x + o.x) / 2, cz = (p.z + o.z) / 2; for (const s of [-1, 1]) im.setMatrixAt(i * 3 + (s > 0 ? 1 : 0), m4.compose(v3(cx + Math.cos(a) * 0.6 * s, 0.1, cz - Math.sin(a) * 0.6 * s), q, v3(0.09, 0.03, L + 0.05))); im.setMatrixAt(i * 3 + 2, m4.compose(v3(cx, 0.08, cz), q, v3(1.5, 0.02, 0.14))); }); im.frustumCulled = false; g.scene.add(im);
      g.hz.custom(h => { im.material.opacity = (0.3 + Math.sin(h.t * 4) * 0.1) * Math.min(1, h.t) * (run.crash ? 0.2 : 1); if (run.done || !alive(g)) h.done = true; }, [im], () => im.material.dispose()); g.sound.alarm(); run.note = 'VUELTA 1 DE 3';
    },
    tick(run, e, dt) {
      const g = run.g, P = run.path; if (run.crash) { crash(run, e, dt); return; }
      if (run.hold > 0) run.hold -= dt; else run.d += run.speed * (1 + run.phase * 0.12) * dt;
      const lap = 1 + Math.floor(run.d / P.len); if (lap > run.lap) { run.lap = lap; run.hit.clear(); if (lap > 3) { run.crash = { t: 0, x: e.pos.x, z: e.pos.z }; run.lap = 3; g.cinematic({ eyebrow: 'FIN DEL TRAYECTO', title: '¡VA A ESTRELLARSE!', sub: 'Se sale de la vía y va recto al reactor.', kind: 'boss', secs: 2, slow: 0.4 }); g.sound.alarm(); return; } run.note = `VUELTA ${lap} DE 3`; g.banner(lap === 3 ? 'ÚLTIMA VUELTA' : `VUELTA ${lap} DE 3`, lap === 3 ? 'Al acabar esta se estrella contra el reactor.' : 'Sigue descargando en cada parada.', 'bad'); g.sound.alarm(); }
      const put = (o, d) => { const a = P.at(d), b = P.at(d + 0.6); o.pos.set(a.x, 0, a.z); o.dir.set(b.x - a.x, 0, b.z - a.z).normalize(); }; put(e, run.d);
      run.cars.forEach((c, i) => { if (!g.enemies.includes(c)) return; const d = run.d - 3.5 - i * 2.9; if (d < 0) return; if (c.under) { c.under = false; c.vis = 1; c.mesh.visible = true; } put(c, d); });
      // It runs over what is on the line: walls go, the rest is knocked about, once a lap each.
      const over = (p, k) => { for (const s of g.structures) { if (s.dead || run.hit.get(s) === run.lap || Math.hypot(s.x - p.x, s.z - p.z) > 1.15) continue; run.hit.set(s, run.lap); if (s.type === 'wall') g.killStructure(s); else g.damageStructure(s, s.maxHp * 0.16 * k, true); g.debris(s.x, 0.6, s.z, 0x55e0ff, 4, 4); } for (const r of [...g.robots]) if (!(r.hitBy > 0) && Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 1.2) { r.hitBy = 1; r.stunT = 1; g.damageRobot(r, r.maxHp * 0.22, true); } if (!g.player.dead && !(run.youT > 0) && Math.hypot(g.player.pos.x - p.x, g.player.pos.z - p.z) < 1.1) { run.youT = 1.2; g.hurtPlayer(g.playerMax() * 0.35); g.addShake(0.6); } };
      run.youT = (run.youT || 0) - dt; for (const r of g.robots) if (r.hitBy > 0) r.hitBy -= dt; if (run.hold <= 0) { over(e.pos, 1); for (const c of run.cars) if (g.enemies.includes(c) && !c.under) over(c.pos, 0.4); if (Math.random() < dt * 40) g.burst(e.pos.x + rnd(-0.7, 0.7), 0.15, e.pos.z + rnd(-0.7, 0.7), 0x9ff0ff, 2, 2.5); g.addShake(0.04); }
      // The stops: the doors open and each car does its thing.
      const si = P.stops.findIndex((s, i) => run.d >= s.d + (run.lap - 1) * P.len && run.stopped !== `${run.lap}.${i}` && run.d < s.d + (run.lap - 1) * P.len + 2); if (si < 0) return; run.stopped = `${run.lap}.${si}`; run.hold = 2.6; e.castT = 1.6; g.ping(e.pos.x, e.pos.z, 'Parada', '#55e0ff'); g.sound.build(); W.shockwave(g, e.pos.x, e.pos.z, { color: 0x55e0ff, radius: 4, secs: 0.6, tilt: false });
      for (const c of run.cars) { if (!g.enemies.includes(c) || c.under) continue; const { x, z } = c.pos; if (c.kind === 1) { troop(run, x, z, 4 + run.lap * 2); g.floatText('DESCARGA', x, 2.6, z, 'count'); } if (c.kind === 2) { const l = turrets(g).filter(s => hyp(s, c.pos) < 13).sort(() => Math.random() - 0.5).slice(0, 4 + run.lap * 2); if (l[0]) c.aim = Math.atan2(l[0].x - x, l[0].z - z); l.forEach((s, i) => shell(run, s.x, s.z, 1.7, 1 + i * 0.2, 1.8, 0xff8a3a)); } if (c.kind === 3) { const t = densest(g, { x, z }, 4, 9); g.ping(t.x, t.z, 'Carga', '#ffa020'); shell(run, t.x, t.z, 3.2, 3.4, 4.5, 0xffa020, 2.8); } }
    },
    hit(run, e, dmg) { const s = run.cars?.[0]; if (s && run.g.enemies.includes(s)) { if (Math.random() < 0.04) run.g.floatText('VAGÓN ESCUDO', e.pos.x, 3, e.pos.z, 'count'); return dmg * 0.33; } return dmg; },
  },

  // ---------------- The huntress: a duel with you ----------------
  cazadora: {
    enter(run, e) { run.mode = 'stalk'; run.t0 = 3; run.ang = Math.random() * P2; e.vis = 1; },
    tick(run, e, dt) {
      const g = run.g, p = g.player, prey = !p.dead ? p : g.robots.slice().sort((a, b) => b.maxHp - a.maxHp)[0]; if (!prey) { glide(e, 0, 3, 3, dt); return; } run.t0 -= dt;
      if (run.mode === 'stalk') {
        // Gone, but not quite: red footprints that circle you, closer and closer.
        e.vis = Math.max(0.05, e.vis - dt * 2.5); e.under = e.vis < 0.4; e.inv = 0.15; run.note = 'INVISIBLE: MIRA LAS HUELLAS'; run.ang += dt * (0.75 + run.phase * 0.2); const r = 5 + Math.max(0, run.t0) * 0.7, x = prey.pos.x + Math.sin(run.ang) * r, z = prey.pos.z + Math.cos(run.ang) * r; glide(e, x, z, 8, dt);
        if (every(run, 'stepT', dt, 0.24) && floorAt(g, e.pos.x, e.pos.z)) { const s = run.side = -(run.side || 1), m = flat(g, DISC, addM(0xff3a6a, 0.9), e.pos.x + e.dir.z * 0.18 * s, e.pos.z - e.dir.x * 0.18 * s, 1, 0.07); m.scale.set(0.11, 0.2, 1); m.rotation.z = Math.atan2(e.dir.x, e.dir.z); g.hz.custom(h => { m.material.opacity = 0.9 * (1 - h.t / 1.8); if (h.t > 1.8) h.done = true; }, [m], () => m.material.dispose()); }
        if (run.t0 <= 0) { run.mode = 'aim'; run.left = 1 + run.phase; lunge(run, e, prey); }
      } else if (run.mode === 'stab') {
        // She missed: the spear is in the floor and she cannot pull it out.
        e.stab = true; e.vis = 1; e.under = false; run.note = '¡CLAVADA! DISPARADLE'; e.vuln = 0.2; if (Math.random() < dt * 14) g.burst(e.pos.x, 0.5, e.pos.z, 0xffd0dc, 2, 2); if (run.t0 <= 0) { e.stab = false; W.shockwave(g, e.pos.x, e.pos.z, { color: 0xff3a6a, radius: 4, secs: 0.5 }); run.mode = 'stalk'; run.t0 = 4.2 - run.phase * 0.7; }
      }
    },
    hit(run, e, dmg) { return run.mode === 'stab' ? dmg * 1.35 : dmg; },
  },

  // ---------------- The twins: both or neither ----------------
  gemelas: {
    enter(run, e) {
      const g = run.g, o = g.spawn({ type: 'twinmoon', sp: true }, v3(e.pos.x + 3, 0, e.pos.z)); o.state = 'inside'; o.hp = o.maxHp = run.life; o.dmg = e.dmg; o.sp = run; o.spBoss = true; o.inv = o.intro = 3.2; o.vis = 1; if (!g.save.seen.includes('twinmoon')) g.save.seen.push('twinmoon'); run.pair = [e, o]; run.c = { x: e.pos.x, z: e.pos.z }; run.ang = 0;
      const th = new THREE.Mesh(V.BOX, addM(0xffffff, 0.7)), gl = new THREE.Mesh(V.BOX, addM(0xffb0e0, 0.35)); g.scene.add(th, gl); g.hz.custom(h => { const [a, b] = run.pair, on = g.enemies.includes(a) && g.enemies.includes(b) && !(a.down > 0) && !(b.down > 0); th.visible = gl.visible = on; if (on) { const L = Math.max(0.1, hyp(a.pos, b.pos)); for (const [m, w] of [[th, 0.07], [gl, 0.3 + Math.sin(h.t * 11) * 0.06]]) { m.position.set((a.pos.x + b.pos.x) / 2, 1.1, (a.pos.z + b.pos.z) / 2); m.rotation.y = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z); m.scale.set(w, w, L); } } if (run.done || !alive(g)) h.done = true; }, [th, gl], () => { th.material.dispose(); gl.material.dispose(); });
    },
    tick(run, e, dt) {
      const g = run.g, [a, b] = run.pair, per = run.life / run.minSecs; if (!run.goal || every(run, 'goalT', dt, 15)) run.goal = busiest(g, run.goal?.zone);
      for (const o of run.pair) { if (o.intro > 0 && o !== run.boss) o.intro -= dt; if (o !== run.boss) { if (o.inv > 0) o.inv -= dt; if (o.castT > 0) o.castT -= dt; o.room = Math.min(per * 2, (o.room ?? per) + per * dt); } }
      const dx = run.goal.x - run.c.x, dz = run.goal.z - run.c.z, d = Math.hypot(dx, dz); if (d > 0.3) { run.c.x += dx / d * 1.7 * dt; run.c.z += dz / d * 1.7 * dt; } run.ang += dt * (0.45 + run.phase * 0.14); const r = 4.6 + Math.sin(run.ang * 0.7) * 1.4;
      run.pair.forEach((o, i) => { if (!g.enemies.includes(o)) return; if (o.down > 0) { o.down -= dt; o.inv = 0.3; const q = Math.ceil(o.down); if (q !== o.cnt) { o.cnt = q; g.floatText(`${q}`, o.pos.x, 2.2, o.pos.z, 'count'); } const s = run.pair[1 - i]; if (Math.random() < dt * 8) g.lightning([v3(s.pos.x, 1.5, s.pos.z), v3(o.pos.x, 0.7, o.pos.z)], i ? 0xffc050 : 0x9fdcff); if (o.down <= 0) { o.hp = o.maxHp * (0.4 + 0.06 * (run.back = (run.back || 0) + 1)); o.hp = Math.min(o.hp, o.maxHp * 0.7); o.inv = 1; W.shockwave(g, o.pos.x, o.pos.z, { color: i ? 0x9fdcff : 0xffc050, radius: 6, secs: 0.8 }); g.banner('LA HA LEVANTADO', 'Tienen que caer las dos en menos de diez segundos.', 'bad'); g.sound.boss(); } return; } const A = run.ang + i * Math.PI; glide(o, run.c.x + Math.sin(A) * r, run.c.z + Math.cos(A) * r, 4.5, dt); });
      if (run.boss.down > 0) { const o = run.pair.find(x => x !== run.boss); if (g.enemies.includes(o) && !(o.down > 0)) run.boss = o; }
      const pct = o => (g.enemies.includes(o) ? o.down > 0 ? `CAÍDA ${Math.ceil(o.down)}` : `${Math.round(o.hp / o.maxHp * 100)} %` : '—'); run.note = `FUEGO ${pct(a)} · HIELO ${pct(b)}`; if (a.down > 0 || b.down > 0) return;
      if (every(run, 'cutT', dt, 0.35)) { const L = hyp(a.pos, b.pos), ux = (b.pos.x - a.pos.x) / L, uz = (b.pos.z - a.pos.z) / L, on = q => { const x = q.x - a.pos.x, z = q.z - a.pos.z, f = x * ux + z * uz; return f > 0.4 && f < L - 0.4 && Math.abs(x * uz - z * ux) < 0.65; }; for (const s of g.structures) if (!s.dead && on(s)) { g.damageStructure(s, s.maxHp * 0.045, true); g.burst(s.x, 1, s.z, 0xffffff, 3, 2); } for (const q of [...g.robots]) if (on(q.pos)) g.damageRobot(q, q.maxHp * 0.06, true); if (!g.player.dead && on(g.player.pos)) g.hurtPlayer(g.playerMax() * 0.1); }
      if (every(run, 'iceT', dt, 6.5 - run.phase, 4)) { b.castT = 1.6; turrets(g).filter(s => hyp(s, b.pos) < 10).sort(() => Math.random() - 0.5).slice(0, 3 + run.phase * 2).forEach((s, i) => g.hz.circle(s.x, s.z, 1.3, 1.1 + i * 0.12, () => { if (!alive(g) || run.done) return; for (const q of g.structures) if (!q.dead && Math.hypot(q.x - s.x, q.z - s.z) < 1.3) q.off = Math.max(q.off || 0, 5); g.debris(s.x, 0.8, s.z, 0xbfeaff, 12, 4); g.ringFx(s.x, 0.2, s.z, 0x9fdcff, 1.5, 0.4); }, 0x6ac0ff)); }
      if (every(run, 'fireT', dt, 5.5 - run.phase * 0.8, 5)) { a.castT = 1.6; const n = 3 + run.phase, t = densest(g, a.pos, 4, 12); for (let i = 0; i < n; i++) { const q = i / n * P2 + run.ang; shell(run, t.x + Math.sin(q) * 2.4 * (i % 2 + 0.4), t.z + Math.cos(q) * 2.4 * (i % 2 + 0.4), 1.6, 1.2 + i * 0.2, 2, 0xff8a20, 1.6); } }
    },
    hit(run, e, dmg) {
      const g = run.g, o = run.pair?.find(x => x !== e); if (!o || dmg * (1 - Math.min(0.8, e.armor)) < e.hp) return dmg;
      if (!g.enemies.includes(o) || o.down > 0) { if (g.enemies.includes(o)) { o.spBoss = false; o.hp = 0; g.killEnemy(o, 'self'); } run.boss = e; return dmg; } // the other one is down: both go out for good
      e.down = 10; e.cnt = 0; e.hp = 1; e.inv = 0.5; W.impact(g); W.shockwave(g, e.pos.x, e.pos.z, { color: e.type === 'twinsun' ? 0xffc050 : 0x9fdcff, radius: 7, secs: 0.9 }); g.cinematic({ title: e.type === 'twinsun' ? 'SE APAGA EL FUEGO' : 'SE ROMPE EL HIELO', sub: 'Diez segundos para tumbar a su hermana, o la levantará.', kind: 'win', secs: 1.8 }); return 0;
    },
  },

  // ---------------- The puppeteer: your robots dance ----------------
  titiritera: {
    tick(run, e, dt) {
      const g = run.g; if (!run.goal || every(run, 'goalT', dt, 13)) run.goal = busiest(g, run.goal?.zone); glide(e, run.goal.x + Math.sin(run.t * 0.5) * 2.5, run.goal.z + Math.cos(run.t * 0.37) * 2, 1.5, dt); run.knots = (run.knots || []).filter(k => g.enemies.includes(k)); e.pulling = run.knots.length > 0; run.note = run.knots.length ? `${run.knots.length} ROBOT${run.knots.length > 1 ? 'S' : ''} EN SUS HILOS` : '';
      for (const k of run.knots) { const r = k.puppet; if (!g.robots.includes(r)) { g.killEnemy(k, 'self'); continue; } r.converted = 0.4; k.pos.set(r.pos.x, 0, r.pos.z); }
      if (every(run, 'stringT', dt, 15 - run.phase * 2, 2.5)) {
        const l = g.robots.filter(r => r.type !== 'mechanic' && r.type !== 'aegis' && !(r.converted > 0)).sort((a, b) => b.maxHp * (b.lvl || 1) - a.maxHp * (a.lvl || 1)).slice(0, 3 + run.phase * 2); e.castT = 1.6; g.sound.alarm();
        if (!l.length) ATTACKS.hack(run.ctx()); else { told(run, 'strings', '¡HILOS!', 'Tus robots ya no son tuyos. Rompe los nudos morados que flotan sobre ellos: cada uno que cortes le duele a ella.'); for (const r of l) g.hz.circle(r.pos.x, r.pos.z, 0.9, 1, () => { if (!alive(g) || run.done || !g.robots.includes(r)) return; const k = piece(run, 'sp_knot', r.pos.x, r.pos.z, 0.028, { puppet: r }); run.knots.push(k); g.lightning([v3(e.pos.x, 4, e.pos.z), v3(r.pos.x, 1.5, r.pos.z)], 0xd06aff); g.burst(r.pos.x, 1.6, r.pos.z, 0xd06aff, 14, 3); g.ping(r.pos.x, r.pos.z, 'Nudo', '#d06aff'); }, 0xd06aff); }
      }
      if (every(run, 'cutT', dt, 7 - run.phase, 8)) { const t = densest(g, e.pos, 4, 12), a0 = Math.random() * Math.PI, n = 2 + run.phase; told(run, 'cut', 'HILO CORTANTE', 'Tensa hilos por el suelo. Sal de las líneas antes de que se cierren.'); for (let i = 0; i < n; i++) { const a = a0 + i * Math.PI / n, L = 13, x = t.x - Math.sin(a) * L / 2, z = t.z - Math.cos(a) * L / 2; g.hz.line(x, z, a, L, 0.7, 1.4 + i * 0.15, () => { if (!alive(g) || run.done) return; g.lightning([v3(x, 0.7, z), v3(x + Math.sin(a) * L, 0.7, z + Math.cos(a) * L)], 0xffffff); for (let d = 0.6; d < L; d += 1) area(g, x + Math.sin(a) * d, z + Math.cos(a) * d, 0.6, e.dmg * 1.6, e.type); g.addShake(0.3); }, 0xd06aff); } }
    },
    freed(run, k) { const g = run.g, e = run.boss; if (!e || !g.enemies.includes(e)) return; k.puppet.converted = 0; k.puppet.stunT = 0; g.floatText('¡LIBRE!', k.pos.x, 2.4, k.pos.z, 'shard'); g.burst(k.pos.x, 2, k.pos.z, 0xffb0ff, 20, 4); e.hp = Math.max(1, e.hp - e.maxHp * 0.025); e.castT = 0; g.lightning([v3(k.pos.x, 2, k.pos.z), v3(e.pos.x, 3.4, e.pos.z)], 0xffffff); },
  },

  // ---------------- The clockmaker ----------------
  relojero: {
    enter(run, e) { run.hist = []; run.hand = Math.random() * P2; run.home = { x: e.pos.x, z: e.pos.z }; clockFace(run, e); },
    tick(run, e, dt) {
      const g = run.g; if (!e.rewinding && every(run, 'moveT', dt, 34, 34)) { const c = busiest(g, g.zoneOf(run.home.x, run.home.z)); g.explosionFx(e.pos.x, e.pos.z, 2, 0xe8c060, 1); e.pos.set(c.x, 0, c.z); run.home = { x: c.x, z: c.z }; run.faceT = 0; g.explosionFx(c.x, c.z, 2, 0xe8c060, 1); g.ping(c.x, c.z, 'El Relojero', '#e8c060'); } if (!g.player.dead) face(e, g.player.pos);
      // The long hand: what it touches stops.
      run.faceT = (run.faceT ?? 0) + dt; const R = run.R, back = e.rewinding ? -3 : 1, w = (0.42 + run.phase * 0.12) * back, a0 = run.hand; run.hand += w * dt; if (run.faceT > 1.2) { const touched = q => { const d = Math.hypot(q.x - e.pos.x, q.z - e.pos.z); if (d > R || d < 1.4) return false; const a = Math.atan2(q.x - e.pos.x, q.z - e.pos.z), diff = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); return Math.abs(diff) < Math.abs(w) * dt + 0.35 / d; };
        for (const s of turrets(g)) if (touched(s) && !((s.off || 0) > 1)) { s.off = 4; g.burst(s.x, 1.2, s.z, 0xfff0c0, 8, 1); g.floatText('⏸', s.x, 1.6, s.z, 'count'); } for (const r of g.robots) if (touched(r.pos) && !(r.stunT > 0)) { r.stunT = 3; g.burst(r.pos.x, 1.2, r.pos.z, 0xfff0c0, 8, 1); } if (!g.player.dead && touched(g.player.pos) && !(g.player.webbed > 0.5)) { g.player.webbed = 2.5; g.hurtPlayer(g.playerMax() * 0.12); g.vignette('232,192,96', 0.7); } }
      // Rewinding: his life goes back to what it was nine seconds ago unless you break it.
      if (every(run, 'histT', dt, 0.5, 0)) { run.hist.push(e.hp); if (run.hist.length > 18) run.hist.shift(); } if (e.rewinding) { run.note = 'REBOBINANDO: ¡HAZLE DAÑO!'; e.rw += dt; if (run.hp0 - e.hp > e.maxHp * 0.03) { e.rewinding = false; e.vuln = 5; e.holdT = 0; run.note = 'MECANISMO ROTO'; g.cinematic({ title: 'SE LE HA PARADO EL RELOJ', sub: 'Cinco segundos recibiendo un 50 % más de daño.', kind: 'win', secs: 1.6 }); g.debris(e.pos.x, 2, e.pos.z, 0xe8c060, 30, 6); g.sound.build(); } else if (e.rw > 4.5) { e.rewinding = false; run.note = ''; run.rewinds = (run.rewinds || 0) + 1; const to = Math.min(e.hp + e.maxHp * 0.1, Math.max(e.hp, run.hist[0] || e.hp)); const got = to - e.hp; e.hp = to; W.impact(g, '#fff0c0'); W.shockwave(g, e.pos.x, e.pos.z, { color: 0xe8c060, radius: 12, secs: 1 }); g.sky?.(); g.banner('HA VUELTO ATRÁS', `Recupera un ${Math.max(1, Math.round(got / e.maxHp * 100))} % de vida. La próxima vez, córtalo.`, 'bad'); } } else if (run.phase === 0 && e.vuln <= 0) run.note = '';
      if (!e.rewinding && (run.rewinds || 0) < 6 && every(run, 'rwT', dt, 21 - run.phase * 2, 14)) { e.rewinding = true; e.rw = 0; run.hp0 = e.hp; e.castT = 1.6; g.sound.alarm(); g.banner('REBOBINA', 'Quítale un 3 % de vida antes de que acabe o recuperará lo que le has hecho.', 'bad'); W.sunburst(g, e.pos.x, e.pos.z, { color: 0xe8c060, size: 10 }); }
    },
  },

  // ---------------- The warship ----------------
  acorazado: {
    at(run) { run.berth = berth(run.g); return { x: run.berth.x, z: run.berth.z }; },
    enter(run, e) { dock(run, e); },
    tick(run, e, dt) {
      const g = run.g, B = run.berth; run.guns = run.guns.filter(c => g.enemies.includes(c));
      if (run.leaving) { run.leaving += dt; e.gone = smooth(run.leaving / 2.4); e.inv = 0.3; e.under = true; if (run.leaving > 2.6) { run.berth = berth(g, B.zone); run.leaving = 0; e.under = false; e.pos.set(run.berth.x, 0, run.berth.z); run.arriveT = 2.4; dock(run, e); g.after(1.9, () => grapple(run)); g.banner('CAMBIA DE COSTADO', `Se pega a ${g.zoneName(run.berth.zone)}. Otra vez los cañones primero.`, 'bad'); g.ping(run.berth.x, run.berth.z + 2, 'El Acorazado', '#ff6a3a'); } return; }
      if (run.arriveT > 0) { run.arriveT -= dt; e.gone = smooth(run.arriveT / 2.4); e.inv = 0.2; }
      if (e.burning) { run.note = `ARDIENDO ${Math.ceil(run.burnT)} S: AL NÚCLEO`; e.vuln = 0.2; if (Math.random() < dt * 12) g.explosionFx(B.x + rnd(-7, 7), B.z + rnd(-1, 1), 0.9, 0xff8a3a, 2 + Math.random() * 2); if ((run.burnT -= dt) <= 0) { e.burning = false; run.leaving = 0.01; run.note = 'CAMBIANDO DE ZONA'; g.sound.alarm(); } return; }
      run.note = `${run.guns.length} CAÑÓN${run.guns.length > 1 ? 'ES' : ''} EN PIE`.replace('CAÑÓNES', 'CAÑONES');
      for (const c of run.guns) { if (c.shot > 0) c.shot = Math.max(0, c.shot - dt * 3); if ((c.cool2 = (c.cool2 ?? 1.5 + Math.random() * 2) - dt) > 0) continue; c.cool2 = 3.4 - run.phase * 0.5 + Math.random(); const pool = [...turrets(g), ...(g.player.dead ? [] : [g.player.pos, g.player.pos]), ...g.robots.map(r => r.pos)].filter(q => hyp(q, c.pos) < 15), t = pick(pool); if (!t) continue; c.aim = Math.atan2(t.x - c.pos.x, t.z - c.pos.z); c.shot = 1; g.explosionFx(c.pos.x, c.pos.z + 0.6, 0.8, 0xffa060, 1.6); shell(run, t.x, t.z, 1.9, 1.25, 2.4, 0xff6a3a, 1.8); }
      if (every(run, 'landT', dt, 13 - run.phase * 2, 5)) { const x = B.x + rnd(-5, 5), z = B.z0 + 2, at = floorAt(g, x, z) ? { x, z } : { x: B.x, z: B.z0 + 2 }; const m = V.dropship?.(); if (m) { m.scale.setScalar(0.7); g.hz.circle(at.x, at.z, 1.4, 1.2, () => { if (alive(g) && !run.done) { troop(run, at.x, at.z, 4 + run.phase * 2); g.explosionFx(at.x, at.z, 1.4, 0xff8a3a, 0.5); } }, 0xff6a3a); } }
    },
    opened(run) { const g = run.g, e = run.boss; e.shielded = false; e.burning = true; run.burnT = 17; W.impact(g, '#ffb080'); g.addShake(1.4); g.sound.boom(); for (let i = 0; i < 9; i++) g.after(i * 0.12, () => alive(g) && g.explosionFx(run.berth.x - 8 + i * 2, run.berth.z, 1.8, i % 2 ? 0xff6a2a : 0xffd060, 2.5)); g.cinematic({ title: 'EL CASCO SE ABRE', sub: 'Se le ve el núcleo. Diecisiete segundos antes de que se aparte.', kind: 'win', secs: 2, slow: 0.4, focus: { x: run.berth.x, z: run.berth.z + 3 } }); },
  },

  // ---------------- Your reflection ----------------
  reflejo: {
    enter(run, e) { run.cast = 3; run.seq = 0; e.baseScale = 1.7; run.k = id => 1 + 0.07 * M.gearLevel(run.g.save, id); },
    tick(run, e, dt) {
      const g = run.g, p = g.player, tgt = !p.dead ? p.pos : g.robots[0]?.pos || { x: 0, z: 0 }; run.strafe = (run.strafe ?? 1); if (every(run, 'turnT', dt, 2.4)) run.strafe = -run.strafe; const d = hyp(e.pos, tgt), a = Math.atan2(e.pos.x - tgt.x, e.pos.z - tgt.z) + run.strafe * 0.5, R = 6.2, x = tgt.x + Math.sin(a) * R, z = tgt.z + Math.cos(a) * R, spd = e.roll3 > 0 ? 15 : 3.4; e.roll3 = (e.roll3 || 0) - dt; const ox = e.pos.x, oz = e.pos.z; glide(e, x, z, spd, dt); if (!floorAt(g, e.pos.x, e.pos.z) || M.isCoreTile(Math.round(e.pos.x), Math.round(e.pos.z))) { e.pos.x = ox; e.pos.z = oz; run.strafe = -run.strafe; if (d > 9) glide(e, 0, Math.sign(oz || 1) * 4, spd, dt); } if (e.roll3 <= 0) face(e, tgt); else if (Math.random() < 0.8) g.burst(e.pos.x, 0.7, e.pos.z, 0x9fe0ff, 2, 1);
      // The rifle never rests; it dodges like you do.
      e.firing = 0; if (!p.dead && d < 11 && !(e.domeT > 0)) { e.firing = 1; if (every(run, 'shotT', dt, 0.17)) { const q = Math.atan2(tgt.x - e.pos.x, tgt.z - e.pos.z) + rnd(-0.09, 0.09); g.shoot(v3(e.pos.x, 1, e.pos.z), v3(Math.sin(q), 0, Math.cos(q)).multiplyScalar(17), g.playerMax() * 0.035, 'enemy', 0x9fe0ff, 0.8); } } if (every(run, 'rollT', dt, 4.2 - run.phase * 0.6)) { e.roll3 = 0.28; run.strafe = -run.strafe; }
      for (const m of (run.copies = (run.copies || []).filter(c => g.enemies.includes(c)))) { const t = turrets(g).filter(s => hyp(s, m.pos) < 9).sort((q, w) => hyp(q, m.pos) - hyp(w, m.pos))[0]; if (!t) continue; const q = Math.atan2(t.x - m.pos.x, t.z - m.pos.z); if (m.head) m.head.rotation.y = q; if ((m.cd = (m.cd || 1) - dt) <= 0) { m.cd = 0.9; g.damageStructure(t, t.maxHp * 0.05, true); g.lightning([v3(m.pos.x, 0.9, m.pos.z), v3(t.x, 0.8, t.z)], 0xbfeaff); } }
      run.note = run.copies.length ? `${run.copies.length} TORRETAS DE CRISTAL` : ''; if ((run.cast -= dt) > 0 || e.domeT > 0) return; run.cast = 4.6 - run.phase * 0.7; e.castT = 1.2; const id = ['grenade', 'copies', 'orbital', 'grenade', 'barrier', 'voidbomb'][run.seq++ % 6], k = run.k(id);
      if (id === 'grenade') { g.floatText('GRANADA', e.pos.x, 3, e.pos.z, 'count'); for (let i = 0; i < 5; i++) { const q = i / 5 * P2; shell(run, tgt.x + Math.sin(q) * (i ? 1.8 : 0), tgt.z + Math.cos(q) * (i ? 1.8 : 0), 1.5 + 0.06 * M.gearLevel(g.save, id), 1.1 + i * 0.09, 2 * k, 0x8fd06a, 1.5); } }
      if (id === 'orbital') { const t = densest(g, tgt, 4, 14), r = 3.4; g.floatText('ORBITAL', e.pos.x, 3, e.pos.z, 'count'); told(run, 'orb', 'TU PROPIO ORBITAL', 'Ahora ya sabes lo que se siente.'); g.hz.circle(t.x, t.z, r, 2, () => { if (!alive(g) || run.done) return; const c = new THREE.Mesh(COL, addM(0xff6a6a, 0.6)), w = new THREE.Mesh(COL, addM(0xffffff, 0.9)); for (const [m, s] of [[c, r], [w, r * 0.45]]) { m.scale.set(s, 30, s); m.position.set(t.x, 15, t.z); g.scene.add(m); } g.hz.custom(h => { const q = 1 - h.t / 0.9; c.scale.x = c.scale.z = r * q + 0.01; w.scale.x = w.scale.z = r * 0.45 * q + 0.01; if (h.t > 0.9) h.done = true; }, [c, w], () => { c.material.dispose(); w.material.dispose(); }); W.impact(g, '#ffb0b0'); boom(g, t.x, t.z, r, e.dmg * 4.5 * k, e.type, 0xff6a6a, 3); g.addShake(1.1); }, 0xff6a6a); }
      if (id === 'barrier') { g.floatText('ESCUDO', e.pos.x, 3, e.pos.z, 'count'); ATTACKS.shield(run.ctx()); e.domeT = 5 + 0.2 * M.gearLevel(g.save, id); }
      if (id === 'voidbomb') { g.floatText('BOMBA DE VACÍO', e.pos.x, 3, e.pos.z, 'count'); ATTACKS.pull(run.ctx()); }
      if (id === 'copies' && run.copies.length < 4) { const by = {}; for (const s of turrets(g)) if (M.MASTER.types.includes(s.type)) by[s.type] = (by[s.type] || 0) + (s.wdmg || s.lvl); const type = Object.entries(by).sort((q, w) => w[1] - q[1])[0]?.[0] || 'pulse'; told(run, 'copy', 'TAMBIÉN CONSTRUYE', `Copia tu ${M.STRUCTURES[type].name.toLowerCase()}. Rómpelas o irán acabando con las de verdad.`); const l = wideTiles(g).filter(t => hyp(t, e.pos) < 7 && hyp(t, e.pos) > 1.5 && g.walkable(t.x, t.z)).sort(() => Math.random() - 0.5).slice(0, 2 + (run.phase > 0 ? 1 : 0)); for (const t of l) { const m = piece(run, 'sp_mirror', t.x, t.z, 0.035), b = V.structure(type, 10), gl = new THREE.MeshPhongMaterial({ color: 0x8fd8ff, emissive: 0x1a4a78, specular: 0xffffff, shininess: 120, transparent: true, opacity: 0.75, flatShading: true }); b.traverse(o => { if (o.isMesh) { o.material = gl; o.userData.keep = true; } }); b.scale.setScalar(1.1); m.mesh.add(b); m.head = b.userData.parts.head; run.copies.push(m); g.explosionFx(t.x, t.z, 1, 0x9fe0ff, 0.6); g.ping(t.x, t.z, 'Copia', '#9fd8ff'); } }
    },
  },
};

// ---------------- Their machinery ----------------
// The route of the train: the shortest way over the floor from zone to zone, all round, never through the reactor.
function track(g) {
  let stops = centres(g); if (stops.length < 3) { const l = wideTiles(g).sort(() => Math.random() - 0.5); while (stops.length < 3 && l.length) { const t = l.pop(); if (stops.every(s => hyp(s, t) > 5)) stops.push({ x: t.x, z: t.z, zone: t.area }); } } stops.sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z));
  const key = M.tileKey, ok = (x, z) => g.floor.has(key(x, z)) && g.coreDistance({ x, z }) > 1.1 && !g.eaten?.has(key(x, z)), leg = (a, b) => { const from = new Map([[key(a.x, a.z), null]]), q = [[a.x, a.z]], goal = key(b.x, b.z); for (let i = 0; i < q.length; i++) { const [x, z] = q[i]; if (key(x, z) === goal) break; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = key(x + dx, z + dz); if (from.has(k) || !ok(x + dx, z + dz) || (dx && dz && (!ok(x + dx, z) || !ok(x, z + dz)))) continue; from.set(k, [x, z]); q.push([x + dx, z + dz]); } } const out = []; let c = [b.x, b.z]; if (!from.has(goal)) return [a, b]; while (c) { out.push({ x: c[0], z: c[1] }); c = from.get(key(c[0], c[1])); } return out.reverse(); };
  const pts = [], at = []; stops.forEach((s, i) => { at.push(pts.length); const l = leg(s, stops[(i + 1) % stops.length]); pts.push(...l.slice(0, -1)); }); const n = pts.length, soft = pts.map((_, i) => { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const q = pts[(i + k + n) % n]; x += q.x / 5; z += q.z / 5; } return { x, z }; });
  const cum = [0]; for (let i = 0; i < n; i++) cum.push(cum[i] + Math.max(0.01, hyp(soft[i], soft[(i + 1) % n]))); const len = cum[n];
  return { pts: soft, len, stops: at.map((i, k) => ({ d: Math.max(0.5, cum[i]), zone: stops[k].zone })), at(d) { d = ((d % len) + len) % len; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; } const a = soft[lo], b = soft[(lo + 1) % n], k = (d - cum[lo]) / (cum[lo + 1] - cum[lo]); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; } };
}
// Third lap done: off the rails, straight at the reactor; it bounces back, and starts again, faster.
function crash(run, e, dt) {
  const g = run.g, c = run.crash; c.t += dt; if (c.t < 1.6) { if (!c.line) { c.line = true; const a = Math.atan2(-c.x, -c.z); g.hz.line(c.x, c.z, a, Math.hypot(c.x, c.z), 2.6, 1.6, () => {}, 0xff3a3a); } e.dir.set(-c.x, 0, -c.z).normalize(); g.addShake(0.2); return; }
  if (!c.hit) { const k = smooth((c.t - 1.6) / 0.9) * 0.94; e.pos.set(c.x * (1 - k), 0, c.z * (1 - k)); if (Math.random() < 0.7) g.explosionFx(e.pos.x, e.pos.z, 0.8, 0x55e0ff, 0.4); area(g, e.pos.x, e.pos.z, 1.4, 0.01, e.type); if (c.t > 2.5) { c.hit = true; W.impact(g); W.shockwave(g, 0, 0, { color: 0x55e0ff, radius: 12, secs: 1.1, push: 2 }); g.explosionFx(0, 0, 4.5, 0x9ff0ff, 1); g.addShake(1.8); g.punch(0.4); g.sound.boom(); run.hurtHeart(0.34, 0.2); g.banner('HA CHOCADO CONTRA EL REACTOR', 'Vuelve a la vía. Cada choque es más fuerte.', 'bad'); } return; }
  if (c.t > 4.2) { run.crash = null; run.d = 0; run.lap = 1; run.stopped = null; run.hit.clear(); run.speed *= 1.1; run.hold = 0.8; run.note = 'VUELTA 1 DE 3'; } else { const k = smooth((c.t - 2.5) / 1.7), a = run.path.at(0); e.pos.set(a.x * k, 0, a.z * k); }
}
// One leap of the huntress: a line on the floor, and she is at the other end. More lines in her later phases; only one is hers.
function lunge(run, e, prey) {
  const g = run.g, x = e.pos.x, z = e.pos.z, a = Math.atan2(prey.pos.x - x, prey.pos.z - z), L = Math.hypot(prey.pos.x - x, prey.pos.z - z) + 3, secs = 1.05 - run.phase * 0.12; e.vis = 1; e.under = false; e.inv = secs + 0.6; e.dir.set(Math.sin(a), 0, Math.cos(a)); e.castT = 1.6; run.note = '¡ESQUIVA!'; g.sound.alarm();
  for (let i = 1; i <= run.phase; i++) for (const s of [-1, 1]) if (i === 1 || s > 0) { const b = a + s * 0.42 * i; g.hz.line(x, z, b, L, 0.6, secs, () => {}, 0x7a2a4a); }
  g.hz.line(x, z, a, L, 1.3, secs, () => {
    if (!alive(g) || run.done || !g.enemies.includes(e)) return; e.dash = true; let d = 0, got = false; const seen = new Set();
    g.hz.custom((h, dt) => {
      const step = 34 * dt; d += step; const X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; e.pos.set(X, 0, Z); g.burst(X, 0.9, Z, 0xff3a6a, 3, 2);
      if (!got && !g.player.dead && Math.hypot(g.player.pos.x - X, g.player.pos.z - Z) < 1.1 && !(g.player.dashT > 0)) { got = true; g.hurtPlayer(g.playerMax() * 0.55); g.addShake(0.9); W.impact(g, '#ff9ab0'); g.slowmo(0.35, 0.5); }
      for (const s of g.structures) if (!s.dead && !seen.has(s) && Math.hypot(s.x - X, s.z - Z) < 1) { seen.add(s); g.damageStructure(s, s.maxHp * 0.3, true); } for (const r of [...g.robots]) if (!seen.has(r) && Math.hypot(r.pos.x - X, r.pos.z - Z) < 1) { seen.add(r); g.damageRobot(r, r.maxHp * 0.35, true); if (r === prey) got = true; }
      if (d < L) return; h.done = true; e.dash = false; if (!floorAt(g, e.pos.x, e.pos.z)) e.pos.set(prey.pos.x, 0, prey.pos.z);
      if (got) { run.mode = 'stalk'; run.t0 = 3.4; g.floatText('TE HA COGIDO', e.pos.x, 2.6, e.pos.z, 'count'); } else if (--run.left > 0) g.after(0.25, () => { if (alive(g) && !run.done && g.enemies.includes(e)) lunge(run, e, g.player.dead ? prey : g.player); }); else { run.mode = 'stab'; run.t0 = 5; e.inv = 0; W.cracks(g, e.pos.x, e.pos.z, { color: 0xff3a6a, n: 6, len: 4, secs: 5 }); g.addShake(0.7); g.sound.boom(); if (!run.t_stab) told(run, 'stab', '¡SE HA CLAVADO!', 'Cinco segundos sin poder moverse. Todo contra ella.', 'good'); }
    });
  }, 0xff3a6a);
}
// The clock on the floor: twelve marks, a short hand and the long one that stops what it touches.
function clockFace(run, e) {
  const g = run.g, R = run.R = 8.5, grp = new THREE.Group(), mats = [addM(0xe8c060, 0.75), addM(0xfff0c0, 0.16), addM(0xfff6dc, 0.95)], at = (geo, m, sx, sz, r, a, y = 0.15) => { const o = new THREE.Mesh(geo, m); o.rotation.set(-Math.PI / 2, 0, 0); const q = new THREE.Group(); q.rotation.y = a; o.position.set(0, y, r); o.scale.set(sx, sz, 1); q.add(o); grp.add(q); return q; }, PL = new THREE.PlaneGeometry(1, 1);
  at(RING, mats[0], R, R, 0, 0); at(RING, mats[0], R * 0.72, R * 0.72, 0, 0); at(DISC, mats[1], R, R, 0, 0, 0.12); for (let i = 0; i < 60; i++) at(PL, mats[0], i % 5 ? 0.05 : 0.22, i % 5 ? 0.35 : 1.1, R * (i % 5 ? 0.95 : 0.89), i / 60 * P2); const long = at(PL, mats[2], 0.3, R * 0.96, R * 0.5, 0, 0.2), short = at(PL, mats[0], 0.45, R * 0.55, R * 0.3, 0, 0.19); g.scene.add(grp);
  const trail = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 24, 1, Math.PI / 2, 0.5), addM(0xfff0c0, 0.35)); trail.rotation.x = -Math.PI / 2; const tw = new THREE.Group(); tw.add(trail); trail.position.y = 0.17; trail.scale.setScalar(R * 0.97); grp.add(tw);
  g.hz.custom(h => { grp.position.set(e.pos.x, 0, e.pos.z); grp.scale.setScalar(Math.max(0.01, smooth((run.faceT ?? 0) / 1.2))); long.rotation.y = run.hand; short.rotation.y = run.hand / 12; tw.rotation.y = run.hand + Math.PI + (e.rewinding ? 0 : -0.5); const q = e.rewinding ? 0.6 + Math.sin(h.t * 16) * 0.4 : 1; mats[0].opacity = 0.75 * q; mats[2].color.setHex(e.rewinding ? 0x9fe0ff : 0xfff6dc); if (run.done || !alive(g)) h.done = true; }, [grp], () => { mats.forEach(m => m.dispose()); trail.material.dispose(); });
}
// Where the warship comes alongside: the north edge of a wide zone, its guns on the last row of floor.
function berth(g, not = null) { const c = busiest(g, not), a = M.AREAS[c.zone]; return a ? { zone: c.zone, x: (a.x0 + a.x1) / 2, z: a.z0 - 2, z0: a.z0, x0: a.x0, x1: a.x1 } : { zone: 'core', x: 0, z: -6, z0: -4, x0: -4, x1: 4 }; }
function dock(run, e) {
  const g = run.g, B = run.berth, n = 4, w = Math.min(13, B.x1 - B.x0 - 1); e.bx = B.x; e.bz = B.z0 - 4; e.burning = false; e.shielded = true; run.guns = Array.from({ length: n }, (_, i) => { let x = Math.round(B.x - w / 2 + w * (i + 0.5) / n), z = B.z0; for (let k = 0; k < 4 && !floorAt(g, x, z); k++) z++; return piece(run, 'sp_cannon', x, z, 0.06); }); e.pylons = run.guns; run.danger = null;
}

// ---------------- The run ----------------
export class EncounterRun extends SetPieceRun {
  constructor(g, sp) {
    super(g, sp); this.kit = KIT[sp.id]; this.minSecs = 42;
    g.after(4.6, () => { if (!alive(g) || this.boss || this.done) return; this.entryAt = this.kit.at?.(this) || (c => ({ x: c.x, z: c.z }))(busiest(g)); STAGE[sp.id]?.omen?.(this, this.entryAt); if (sp.id !== 'cazadora') g.ping(this.entryAt.x, this.entryAt.z, sp.name, `#${this.color.toString(16).padStart(6, '0')}`); });
  }
  get label() { return 'GRAN ENCUENTRO'; }
  enter() {
    const at = this.entryAt || (this.entryAt = this.kit.at?.(this) || null); super.enter(at); const e = this.boss; if (!e) return; e.baseScale = this.sp.scale; this.pieces = []; this.kit.enter?.(this, e); STAGE[this.sp.id]?.arrive?.(this, e, { x: e.pos.x, z: e.pos.z });
  }
  update(dt) {
    super.update(dt); const g = this.g, e = this.boss; if (!e || this.done || !alive(g) || !g.enemies.includes(e) || e.intro > 0) return;
    // Pieces and bodies are dealt with here: the engine leaves both alone (static, driven).
    this.kit.tick(this, e, dt);
  }
  adjustHit(e, dmg, source) { let d = super.adjustHit(e, dmg, source); if (d > 0 && this.kit.hit) d = this.kit.hit(this, e, d); return d; }
  pylonsDown() { if (this.kit.opened) this.kit.opened(this); else super.pylonsDown(); }
  // One of its pieces was destroyed (engine, killEnemy).
  pieceDown(e) { if (this.done) return; if (e.puppet) this.kit.freed?.(this, e); else { const g = this.g; W.shockwave(g, e.pos.x, e.pos.z, { color: this.color, radius: 3.5, secs: 0.5 }); g.explosionFx(e.pos.x, e.pos.z, 1.8, this.color, 0.8); if (e.type === 'sp_wagon') { g.floatText(['ESCUDO ROTO', 'JAULA ABIERTA', 'SIN CAÑONES', 'SIN CARGA'][e.kind] || '', e.pos.x, 2.6, e.pos.z, 'shard'); g.debris(e.pos.x, 1, e.pos.z, 0x4a6a86, 24, 7); } } }
  bossDown(e) { for (const o of this.pieces || []) if (o.puppet) o.puppet.converted = 0; for (const o of this.pair || []) if (o !== e && this.g.enemies.includes(o)) { o.spBoss = false; o.hp = 0; this.g.killEnemy(o, 'self'); } super.bossDown(e); }
}
// Things that are there to be shot at: nothing to do but stop flashing (their run moves them).
export { coreCap };
