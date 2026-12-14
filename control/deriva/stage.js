// DERIVA: how each great encounter comes in (encounters.js). Nobody arrives in a column of light: the station is what tells you who it is.
//   STAGE[id] = { omen(run): four seconds before, what starts to happen to the station; arrive(run, e, t): its entrance (3.2 s, e.intro) }.
//   tren        the rails light up tile by tile, a horn in the dark, and it comes THROUGH the hull, leaving the hole.
//   cazadora    your lamps go out one by one towards you, red footprints walk up to your back, and there she is.
//   gemelas     half the station at noon and half at midnight; where they float the floor burns or freezes.
//   titiritera  a theatre curtain, threads from the ceiling to everything you built, and all of it starts to sway.
//   relojero    twelve strokes: gears come up through the floor round the clock and everything you built runs backwards for a moment.
//   acorazado   searchlights, a shadow over the station, and its grapples nailed to your hull.
//   reflejo     the picture itself cracks and someone with your face walks out of it.
// All in g.hz (pauses, cleared with the wave); the DOM layers go away with it too.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, v3 = (x, y, z) => new THREE.Vector3(x, y, z), P2 = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const DISC = new THREE.CircleGeometry(1, 40), CONE = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0), TORUS = new THREE.TorusGeometry(1, 0.14, 5, 20), OCTA = new THREE.OctahedronGeometry(1, 0), PLANE = new THREE.PlaneGeometry(1, 1);
const alive = g => g.phase === 'wave', live = run => !run.done && alive(run.g), flat = (g, geo, mat, x, z, s, y = 0.12) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(s); g.scene.add(m); return m; };
// A layer over the picture until `until()` (or secs): class for the look, colour in --tint.
function layer(g, cls, { css = '255,255,255', html = '', until = null, secs = 4, out = 900 } = {}) {
  const el = document.createElement('div'); el.className = `dv-stagefx ${cls}`; el.style.setProperty('--tint', css); el.innerHTML = html; (g.stage.querySelector('.dv-hud') || g.stage).before?.(el);
  g.hz.custom(h => { if (!alive(g) || (until ? until() : h.t > secs)) h.done = true; }, [], () => { el.classList.add('out'); setTimeout(() => el.remove(), out); }); return el;
}
const sway = (g, amp, secs, freq = 5, list = g.structures.filter(s => !s.dead && s.mesh && !s.carried)) => { const rest = list.map(s => [s, s.mesh.rotation.z]); g.hz.custom(h => { const k = Math.sin(clamp(h.t / secs) * Math.PI) * amp; for (const [s, z] of rest) if (!s.dead) s.mesh.rotation.z = z + Math.sin(h.t * freq + s.x * 0.7 + s.z * 0.4) * k; if (h.t > secs) h.done = true; }, [], () => { for (const [s, z] of rest) s.mesh.rotation.z = z; }); };

export const STAGE = {
  tren: {
    omen(run) {
      const g = run.g, P = run.path, n = P.pts.length, im = new THREE.InstancedMesh(V.BOX, addM(0x9ff0ff, 0.85), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zero = v3(0, 0, 0), up = v3(0, 1, 0); im.frustumCulled = false; g.scene.add(im); g.whisper('VERA: Se están encendiendo raíles en el suelo. Yo no he puesto raíles.');
      g.hz.custom(h => { const k = h.t / 3.4 * n; P.pts.forEach((p, i) => { const o = P.pts[(i + 1) % n], on = i < k, s = on ? v3(1.5 + Math.max(0, 1 - (k - i) / 6) * 1.5, 0.03, 0.16) : zero; q.setFromAxisAngle(up, Math.atan2(o.x - p.x, o.z - p.z)); im.setMatrixAt(i, m4.compose(v3(p.x, 0.1, p.z), q, s)); }); im.instanceMatrix.needsUpdate = true; g.addShake(0.03 + h.t * 0.02); if (h.t > 3.8 || run.boss || !alive(g)) h.done = true; }, [im], () => im.material.dispose());
      for (const t of [1, 2.2]) g.after(t, () => { if (!alive(g)) return; g.sound.blip?.(311, 1.1, 0.14, 'sawtooth', 0.97); g.sound.blip?.(415, 1.1, 0.1, 'sawtooth', 0.97); });
    },
    arrive(run, e) {
      const g = run.g, p = run.path.pts[0], hull = g.hull.filter(h => Number.isFinite(h.nx)).sort((a, b) => hyp(a, p) - hyp(b, p))[0] || { x: p.x, z: p.z - 6, nx: 0, nz: -1 }, from = { x: hull.x + hull.nx * 26, z: hull.z + hull.nz * 26 }; run.hold = 0.4;
      const glow = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5), addM(0xd0fbff, 0.35)); glow.scale.set(4, 3, 26); g.scene.add(glow); let hit = false;
      g.hz.custom(h => { const k = clamp(h.t / 3), q = k * k, x = from.x + (p.x - from.x) * q, z = from.z + (p.z - from.z) * q; e.pos.set(x, 0, z); e.dir.set(p.x - from.x, 0, p.z - from.z).normalize(); glow.position.set(x, 1.2, z); glow.rotation.y = Math.atan2(e.dir.x, e.dir.z); g.addShake(0.15 + q * 0.5);
        if (!hit && (x - hull.x) * hull.nx + (z - hull.z) * hull.nz < 1.5) { hit = true; if ((hull.nx || hull.nz) && !g.holes.has(`${hull.x},${hull.z},${hull.nx},${hull.nz}`)) g.addHole(hull.x, hull.z, hull.nx, hull.nz, true); W.impact(g, '#d0fbff'); W.shockwave(g, hull.x, hull.z, { color: 0x55e0ff, radius: 12, secs: 1 }); for (let i = 0; i < 7; i++) g.after(i * 0.06, () => g.explosionFx(hull.x + rnd(-2, 2), hull.z + rnd(-2, 2), 1.6, i % 2 ? 0x55e0ff : 0xffb060, 1)); g.debris(hull.x, 0.8, hull.z, 0x6d7d91, 50, 11); g.sound.boom(); g.flashScreen('#d0fbff', 0.6); } if (h.t > 3 || !live(run)) h.done = true; }, [glow], () => glow.material.dispose());
    },
  },
  cazadora: {
    omen(run) {
      const g = run.g, p = g.player.pos, l = g.lamps.filter(q => !q.off).sort((a, b) => hyp(b, p) - hyp(a, p)), n = Math.min(26, l.length); g.sound.hush?.(0.25); g.whisper('VERA: ¿Has apagado tú las luces?'); layer(g, 'hunted', { css: '255,40,90', until: () => Boolean(run.boss && !(run.boss.intro > 0)) });
      l.slice(0, n).forEach((q, i) => g.after(0.2 + i / Math.max(1, n) * 3, () => { if (!alive(g)) return; q.off = true; q.pool.visible = false; g.burst(q.x, 0.8, q.z, 0xffd080, 4, 1.5); })); run.dark = l.slice(0, n);
    },
    arrive(run, e, t) {
      const g = run.g, p = g.player.pos, a = g.player.yaw + Math.PI, from = { x: p.x + Math.sin(a) * 12, z: p.z + Math.cos(a) * 12 }, to = { x: p.x + Math.sin(a) * 2.4, z: p.z + Math.cos(a) * 2.4 }, ok = g.floor.has(M.tileKey(Math.round(to.x), Math.round(to.z))); if (!ok) { to.x = t.x; to.z = t.z; } e.vis = 0; let side = 1, last = -1;
      g.hz.custom(h => { const k = clamp(h.t / 2), x = from.x + (to.x - from.x) * k, z = from.z + (to.z - from.z) * k; e.pos.set(x, 0, z); e.dir.set(p.x - x, 0, p.z - z).normalize(); const st = Math.floor(h.t / 0.2); if (st !== last && h.t < 2) { last = st; side = -side; const m = flat(g, DISC, addM(0xff3a6a, 1), x + e.dir.z * 0.18 * side, z - e.dir.x * 0.18 * side, 1, 0.08); m.scale.set(0.12, 0.22, 1); m.rotation.z = Math.atan2(e.dir.x, e.dir.z); g.sound.blip?.(70, 0.08, 0.16, 'sine', 0.6); g.hz.custom(q => { m.material.opacity = 1 - q.t / 4; if (q.t > 4) q.done = true; }, [m], () => m.material.dispose()); } if (h.t > 2 && e.vis < 1) { if (!h.seen) { h.seen = true; g.sound.hush?.(1); g.sound.boss(); W.impact(g, '#ff9ab0'); g.punch(0.4); g.autoFocus?.(x, z, 1.4, true); W.shockwave(g, x, z, { color: 0xff3a6a, radius: 6, secs: 0.6, tilt: false }); } e.vis = 1; } if (h.t > 3 || !live(run)) h.done = true; }, [], () => { g.sound.hush?.(1); for (const q of run.dark || []) { q.off = false; q.pool.visible = true; } });
    },
  },
  gemelas: {
    omen(run) { const g = run.g; layer(g, 'daynight', { until: () => run.done }); g.whisper('VERA: Por babor es de día. Por estribor es de noche. Estamos en el espacio.'); },
    arrive(run, e, t) {
      const g = run.g; for (const [s, c] of [[-1, 0xffb040], [1, 0x7ac8ff]]) { const m = new THREE.Mesh(CONE, addM(c, 0.4)); m.position.set(t.x + s * 4, 20, t.z); m.scale.set(4, 20, 4); g.scene.add(m); g.hz.custom(h => { m.material.opacity = 0.4 * Math.sin(clamp(h.t / 3) * Math.PI); m.rotation.y = h.t * s; if (h.t > 3) h.done = true; }, [m], () => m.material.dispose()); W.sunburst(g, t.x + s * 4, t.z, { color: c, size: 13, secs: 2.2 }); }
      // What they float over burns or freezes, and stays like that for a while.
      g.hz.custom((h, dt) => { if (!live(run)) { h.done = true; return; } if ((h.k = (h.k ?? 3.2) - dt) > 0 || !run.pair) return; h.k = 0.45; run.pair.forEach((o, i) => { if (!g.enemies.includes(o) || !g.floor.has(M.tileKey(Math.round(o.pos.x), Math.round(o.pos.z)))) return; const m = flat(g, DISC, i ? new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.5, depthWrite: false }) : addM(0xff6a1a, 0.55), o.pos.x, o.pos.z, 0.2, 0.07 + Math.random() * 0.02), sh = []; if (i) for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(OCTA, V.mat(0xdff4ff, 0x3a80c0)), a = rnd(0, P2); c.position.set(o.pos.x + Math.sin(a) * 0.8, 0.1, o.pos.z + Math.cos(a) * 0.8); c.scale.set(0.1, 0.01, 0.1); c.rotation.set(rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4)); g.scene.add(c); sh.push(c); } const op = m.material.opacity; g.hz.custom((q, d2) => { const u = Math.min(1, q.t * 3, (7 - q.t) / 1.5); m.scale.setScalar(Math.max(0.01, 1.35 * u)); m.material.opacity = op * u; for (const c of sh) c.scale.y = Math.max(0.01, 0.42 * u); if (!i && Math.random() < d2 * 5) g.burst(o.x0 ?? m.position.x + rnd(-0.8, 0.8), 0.2, m.position.z + rnd(-0.8, 0.8), 0xffa040, 1, 1.8); if (q.t > 7) q.done = true; }, [m, ...sh], () => m.material.dispose()); }); });
    },
  },
  titiritera: {
    omen(run) {
      const g = run.g, l = g.structures.filter(s => !s.dead && s.type !== 'wall').sort(() => Math.random() - 0.5).slice(0, 46), im = new THREE.InstancedMesh(V.BOX, addM(0xd06aff, 0.6), Math.max(1, l.length)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); im.frustumCulled = false; g.scene.add(im); g.whisper('VERA: Señoras y señores… ¿quién ha dicho eso? Yo no he dicho eso.'); sway(g, 0.16, 8, 4, l);
      g.hz.custom(h => { const k = smooth(h.t / 2); l.forEach((s, i) => im.setMatrixAt(i, m4.compose(v3(s.x, 1 + 12 + (1 - k) * 24, s.z), q, v3(0.025, 24, 0.025)))); im.instanceMatrix.needsUpdate = true; im.material.opacity = h.t > 8 ? Math.max(0, 0.6 - (h.t - 8) * 0.6) : 0.35 + Math.sin(h.t * 7) * 0.2; if (h.t > 9 || !alive(g)) h.done = true; }, [im], () => im.material.dispose());
    },
    arrive(run, e, t) {
      const g = run.g, el = layer(g, 'curtain', { html: '<i></i><i></i><b></b>', secs: 3.4, out: 600 }); setTimeout(() => el.classList.add('open'), 900); const sp = new THREE.Mesh(CONE, addM(0xfff0d0, 0.28)); sp.position.set(t.x, 18, t.z); sp.scale.set(4.5, 18, 4.5); const pool = flat(g, DISC, addM(0xfff0d0, 0.35), t.x, t.z, 4.5, 0.1); g.scene.add(sp); g.hz.custom(h => { const k = Math.min(1, Math.max(0, h.t - 1) * 2, 6 - h.t); sp.material.opacity = 0.28 * k; pool.material.opacity = 0.35 * k; sp.position.x = pool.position.x = e.pos.x; sp.position.z = pool.position.z = e.pos.z; if (h.t > 6 || !alive(g)) h.done = true; }, [sp, pool], () => { sp.material.dispose(); pool.material.dispose(); }); for (let i = 0; i < 14; i++) g.after(1.2 + i * 0.1, () => g.burst(t.x + rnd(-4, 4), rnd(2, 5), t.z + rnd(-3, 3), [0xff6fd8, 0xffd060, 0x9fe8ff][i % 3], 4, 2));
    },
  },
  relojero: {
    omen(run) { const g = run.g; g.whisper('VERA: Son las doce. Son las doce. Son las doce.'); for (let i = 0; i < 12; i++) g.after(i * 0.36, () => { if (!alive(g)) return; g.sound.bell?.(196, 0.16); g.addShake(0.12); g.vignette('232,192,96', 0.25 + i * 0.03); const t = run.entryAt || { x: 0, z: 0 }; g.ringFx(t.x, 0.2, t.z, 0xe8c060, 2 + i * 0.7, 0.5); }); },
    arrive(run, e, t) {
      const g = run.g; layer(g, 'rewind', { css: '232,192,96', secs: 2.4 }); // everything built unmakes and makes itself again
      const l = g.structures.filter(s => !s.dead && s.mesh && !s.carried && hyp(s, t) < 16); g.hz.custom(h => { const k = Math.sin(clamp(h.t / 2.4) * Math.PI); for (const s of l) if (!s.dead) { s.sinkY = k * (0.9 + ((s.x * 13 + s.z * 7) % 5 + 5) % 5 * 0.16); s.mesh.rotation.y = -k * 5; } if (h.t > 2.4) h.done = true; }, [], () => { for (const s of l) { s.sinkY = 0; if (s.mesh) s.mesh.rotation.y = 0; } });
      const gears = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * P2 + 0.2, r = 5.5 + (i % 3) * 1.6, o = new THREE.Group(), R = 0.9 + (i % 3) * 0.45, c = i % 2 ? 0xc09040 : 0x8a6228, m = new THREE.Mesh(TORUS, V.mat(c, 0x1a1002)); m.scale.setScalar(R); o.add(m); for (let k = 0; k < 10; k++) { const b = k / 10 * P2; V.box(o, 0.24 * R, 0.3 * R, 0.22, Math.sin(b) * R * 1.15, Math.cos(b) * R * 1.15, 0, c).rotation.z = -b; } V.box(o, 0.12, R * 2, 0.1, 0, 0, 0, c); V.box(o, R * 2, 0.12, 0.1, 0, 0, 0, c); o.userData = { a, r, d: i % 2 ? 1 : -1, R }; g.scene.add(o); return o; });
      g.hz.custom(h => { const up = smooth((h.t - 0.5) / 1.4) * (run.done ? 0 : 1); for (const o of gears) { const { a, r, d, R } = o.userData; o.position.set(e.pos.x + Math.sin(a) * r, -R * 1.4 + up * R * 1.5, e.pos.z + Math.cos(a) * r); o.rotation.set(0, a, 0); o.children[0].parent.rotation.z = h.t * d * (e.rewinding ? -5 : 0.9); } if (run.done || !alive(g)) h.done = true; }, gears); for (let i = 0; i < 9; i++) g.after(0.5 + i * 0.1, () => { const { a, r } = gears[i].userData; g.debris(t.x + Math.sin(a) * r, 0.2, t.z + Math.cos(a) * r, 0x6d7d91, 8, 5); });
    },
  },
  acorazado: {
    omen(run) {
      const g = run.g, B = run.berth, beams = [0, 1, 2].map(i => { const m = new THREE.Mesh(CONE, addM(0xffd0a0, 0.2)); m.scale.set(2.4, 16, 2.4); g.scene.add(m); const p = flat(g, DISC, addM(0xffd0a0, 0.4), 0, 0, 2.4, 0.1); return [m, p, i]; }), sh = flat(g, DISC, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0, 1, 0.11); g.whisper('VERA: Nos están alumbrando. Desde fuera. No es la flota.'); g.sound.alarm();
      g.hz.custom(h => { const k = h.t / 4.6; beams.forEach(([m, p, i]) => { const x = B.x + Math.sin(h.t * 0.9 + i * 2.1) * 11, z = B.z0 + 8 + Math.cos(h.t * 0.7 + i * 1.7) * 7; m.position.set(x, 15, z); p.position.set(x, 0.1, z); const o = Math.sin(clamp(k) * Math.PI); m.material.opacity = 0.2 * o; p.material.opacity = 0.4 * o; }); sh.scale.set(13, 4, 1); sh.position.set(B.x, 0.11, B.z0 + 26 - k * 30); sh.material.opacity = 0.5 * Math.sin(clamp(k) * Math.PI); g.addShake(0.06); if (k >= 1 || !alive(g)) h.done = true; }, [sh, ...beams.flatMap(b => [b[0], b[1]])], () => { for (const [m, p] of beams) { m.material.dispose(); p.material.dispose(); } sh.material.dispose(); });
    },
    arrive(run) { for (let i = 0; i < 4; i++) run.g.after(2.1 + i * 0.16, () => clamp1(run, i)); run.g.after(2.7, () => { const g = run.g; if (!live(run)) return; W.impact(g, '#ffc0a0'); g.addShake(1.6); g.punch(0.35); g.sound.boom(); sway(g, 0.12, 1.6, 12); }); },
  },
  reflejo: {
    omen(run) { const g = run.g; g.whisper('VERA: Tu señal está duplicada. Hay dos como tú a bordo.'); const s = g.player.mesh; for (let i = 0; i < 6; i++) g.after(0.4 + i * 0.6, () => { if (!alive(g) || !s) return; const c = s.clone(); c.traverse(o => { if (o.isMesh) o.material = addM(0x9fe0ff, 0.5); }); c.position.copy(g.player.pos); g.scene.add(c); const a = i * 1.05, dx = Math.sin(a), dz = Math.cos(a); g.hz.custom(h => { c.position.x += dx * 0.05; c.position.z += dz * 0.05; const q = 1 - h.t / 1.4; c.traverse(o => { if (o.isMesh) o.material.opacity = 0.5 * q; }); if (q <= 0) h.done = true; }, [c]); g.sound.blip?.(700 + i * 90, 0.3, 0.05, 'sine', 1.2); }); },
    arrive(run, e, t) {
      const g = run.g, rays = []; for (let i = 0; i < 17; i++) { let x = 500, y = 330, a = i / 17 * P2 + rnd(-0.12, 0.12), d = `M${x} ${y}`; for (let k = 0; k < 6; k++) { a += rnd(-0.28, 0.28); x += Math.cos(a) * rnd(50, 130); y += Math.sin(a) * rnd(40, 100); d += `L${x.toFixed(0)} ${y.toFixed(0)}`; } rays.push(`<path d="${d}"/>`); } for (let r = 1; r < 4; r++) rays.push(`<path d="${Array.from({ length: 15 }, (_, i) => { const a = i / 14 * P2, q = r * 95 * rnd(0.85, 1.15); return `${i ? 'L' : 'M'}${(500 + Math.cos(a) * q * 1.3).toFixed(0)} ${(330 + Math.sin(a) * q * 0.85).toFixed(0)}`; }).join('')}"/>`); layer(g, 'shatter', { html: `<svg viewBox="0 0 1000 660" preserveAspectRatio="xMidYMid slice">${rays.join('')}</svg>`, secs: 2.6, out: 700 }); W.impact(g, '#e0f6ff'); g.sound.boom(); for (let i = 0; i < 6; i++) g.sound.bell?.(1100 + i * 170, 0.03);
      const mir = new THREE.Group(), back = new THREE.Mesh(PLANE, new THREE.MeshPhongMaterial({ color: 0x8fc8e8, emissive: 0x1a4a70, specular: 0xffffff, shininess: 160, transparent: true, opacity: 0.75, side: THREE.DoubleSide })); back.scale.set(3.4, 5, 1); back.position.y = 2.6; mir.add(back); for (const [w, h, x, y] of [[3.8, 0.25, 0, 5.2], [3.8, 0.25, 0, 0.05], [0.25, 5.3, -1.8, 2.6], [0.25, 5.3, 1.8, 2.6]]) V.box(mir, w, h, 0.25, x, y, 0, 0xd8ecf8, 0x2a6a98); mir.position.set(t.x, 0, t.z - 1.2); g.scene.add(mir); g.hz.custom(h => { mir.scale.y = smooth(h.t / 0.7); back.material.opacity = 0.6 + Math.sin(h.t * 14) * 0.15; if (h.t > 2.7) { h.done = true; W.crystalRain?.(g, t.x, t.z, { color: 0xbfeaff }); g.debris(t.x, 2, t.z - 1.2, 0xbfeaff, 60, 9); } }, [mir]);
    },
  },
};
// One grapple of the warship: a cable from the dark, a claw nailed on the edge of the zone, and the hull bent where it bites.
function clamp1(run, i) {
  const g = run.g, B = run.berth; if (!live(run)) return; const x = B.x + (i - 1.5) * Math.min(4.5, (B.x1 - B.x0) / 4.5), z = B.z0, o = new THREE.Group(); V.box(o, 0.16, 0.16, 7, 0, 1.6, -3.6, 0x7a5a5c).rotation.x = 0.28; for (const s of [-1, 1]) { V.box(o, 0.2, 1.1, 0.3, s * 0.35, 0.5, 0.1, 0x9a5a4a).rotation.z = s * 0.5; V.box(o, 0.14, 0.5, 0.2, s * 0.12, 0.12, 0.1, 0xffd0a0, 0x8a3a10).rotation.z = -s * 0.7; } o.position.set(x, 0, z); g.scene.add(o); W.cracks(g, x, z + 0.5, { color: 0xff6a3a, n: 5, len: 4, secs: 8 }); g.explosionFx(x, z, 1.4, 0xff8a3a, 0.6); g.debris(x, 0.5, z, 0x6d7d91, 14, 6); g.addShake(0.7); g.sound.boom(); const b = run.berth;
  g.hz.custom(() => {}, [o]).step = h => { o.rotation.x = Math.sin(h.t * 1.4 + i) * 0.03; if (!live(run) || run.berth !== b || run.leaving) h.done = true; };
}
export const grapple = run => { for (let i = 0; i < 4; i++) run.g.after(0.2 + i * 0.16, () => clamp1(run, i)); };
