// DERIVA: waves that break the rules of the game for a minute (M.RULES, M.ruleFor). Each is one object: start, tick(dt), hit(source), killed(e, source), end.
//   concierto  everyone moves on the beat, and shots on the beat hit three times as hard
//   suero      a capsule turns you into a giant that tramples
//   bola       a wrecking ball: shoot it, push it, dash into it; it crushes whoever it meets
//   bucle      every sixteen seconds a ghost of you is left repeating what you did, shots included
//   arcade     the simulation breaks down to eight bits: they drop coins, and the score is paid
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { fmt } from './cifras.js';
import { heavy, nudge } from './piezas.js';

const { max, min, hypot, sin, cos, atan2, PI, floor, abs, exp } = Math, YOU = new Set(['player', 'grenade', 'orbital', 'nova', 'giant', 'ball']);
const DISCO = [0xff3a8a, 0x3ae0ff, 0xffd23a, 0x7aff5a, 0xb06aff];
const glass = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

export const RUN = {
  concierto: g => {
    const root = new THREE.Group(), beams = DISCO.slice(0, 4).map((c, i) => { const m = new THREE.Mesh(new THREE.ConeGeometry(2.3, 11, 20, 1, true), glass(c, 0.1)); m.geometry.translate(0, -5.5, 0); m.position.set(sin(i * 1.571) * 4, 10, cos(i * 1.571) * 4); m.userData.keep = m.userData.noFlash = true; root.add(m); return m; }); g.scene.add(root); let bt = 0, last = -1, bar = 0;
    return {
      tick(dt) {
        const m = g.sound?.music, bpm = m?.bpm || 126; bt += dt * bpm / 60; if (m?.mode === 'fight' && m.i !== last) { last = m.i; if (m.i % 4 === 0) { const want = Math.round(bt); bt += (want - bt) * 0.25; } } const ph = bt % 1, b = floor(bt);
        g.beatSpeed = ph < 0.4 ? 2.05 : 0.3; g.hopY = ph < 0.4 ? sin(ph / 0.4 * PI) * 0.24 : 0; this.hot = ph < 0.24 || ph > 0.88;
        if (b !== bar) { bar = b; const c = DISCO[b % 5]; g.ringFx(0, 0.25, 0, c, 9 + (b % 4) * 3, 0.55); if (b % 4 === 0) { g.shake = max(g.shake || 0, 0.07); g.flashLight.position.set(0, 4, 0); g.flashLight.color.set(c); g.flashLight.intensity = 26; } beams.forEach((q, i) => q.material.color.set(DISCO[(b + i) % 5])); }
        beams.forEach((q, i) => { q.rotation.x = sin(bt * 0.5 + i * 1.7) * 0.55; q.rotation.z = cos(bt * 0.42 + i * 2.1) * 0.55; q.material.opacity = 0.09 + 0.17 * (1 - ph) ** 2; });
      },
      hit(src) { return src === 'player' ? (this.hot ? 3 : 0.75) : this.hot ? 1.7 : 0.9; }, end() { g.beatSpeed = 1; g.hopY = 0; g.scene.remove(root); for (const b of beams) { b.geometry.dispose(); b.material.dispose(); } },
    };
  },
  suero: g => {
    let cap = null, next = 7, left = 3; const drop = () => { const p = g.player.pos, t = g.flowTileNear(p.x, p.z, 3.4) || { x: 0, z: 3 }, m = new THREE.Group(), v = new THREE.Mesh(V.geom('CylinderGeometry', 0.5, 0.5, 1, 10), V.glowMat(0x8aff5a)), a = new THREE.Mesh(V.geom('CylinderGeometry', 0.5, 0.5, 1, 10), V.mat(0x5a6a7c)); v.scale.set(0.42, 0.7, 0.42); v.position.y = 0.75; a.scale.set(0.5, 0.16, 0.5); a.position.y = 0.36; const b = a.clone(); b.position.y = 1.15; m.add(v, a, b); m.position.set(t.x, 0, t.z); g.scene.add(m); cap = { m, x: t.x, z: t.z, t: 0 }; left--; g.ringFx(t.x, 0.2, t.z, 0x8aff5a, 3, 0.8); g.toast('Suero gigante: cógelo.'); };
    const grow = () => { g.scene.remove(cap.m); cap = null; g.gunner?.exit(); g.giant = { t: 20, k: 0, step: 0 }; g.player.hp = g.playerMax(); W.sunburst(g, g.player.pos.x, g.player.pos.z, { color: 0x8aff5a, size: 12 }); g.sound.stinger?.('boss'); g.shake = 0.5; g.unlock('gigante'); };
    return {
      tick(dt) {
        const p = g.player, G = g.giant; if (cap) { cap.t += dt; cap.m.rotation.y = cap.t * 2; cap.m.position.y = sin(cap.t * 3) * 0.08; if (Math.random() < dt * 8) g.burst(cap.x, 1, cap.z, 0x8aff5a, 1, 1.2); if (!p.dead && hypot(p.pos.x - cap.x, p.pos.z - cap.z) < 1.15) grow(); } else if (!G && left > 0 && (next -= dt) <= 0) { drop(); next = 16; }
        if (!G) return; G.t -= dt; G.k += ((G.t > 0.6 ? 1 : 0) - G.k) * min(1, dt * 5); p.mesh.scale.setScalar(1 + 2.7 * G.k); if (p.dead || (G.t <= 0 && G.k < 0.12)) { this.shrink(); return; } if (Math.random() < dt * 12) g.burst(p.pos.x + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 3, p.pos.z + (Math.random() - 0.5) * 2, 0x8aff5a, 1, 1);
        if (p.moving) { const was = floor(G.step); G.step += dt * 2.6; if (floor(G.step) !== was) { g.shake = max(g.shake || 0, 0.18); g.sound.blip?.(62, 0.25, 0.2, 'sine', -0.4); g.ringFx(p.pos.x, 0.12, p.pos.z, 0xc8d4e0, 2.6, 0.4); this.stomp(1); } }
        if ((this.tk = (this.tk || 0) - dt) <= 0) { this.tk = 0.25; this.stomp(0.35); }
      },
      stomp(k) { const p = g.player.pos, d = g.rifleDps() * 0.9 * k; for (const e of [...g.foesIn(p.x, p.z, 2.1)]) { if (e.state !== 'inside' || e.hp <= 0) continue; g.hitEnemy(e, d, 'giant'); if (k === 1 && g.enemies.includes(e) && !heavy(e)) { const x = e.pos.x - p.x, z = e.pos.z - p.z, q = hypot(x, z) || 1; nudge(g, e, x / q * 0.7, z / q * 0.7); e.slow = max(e.slow, 0.8); } } },
      shrink() { g.giant = null; g.player.mesh.scale.setScalar(1); }, end() { if (cap) g.scene.remove(cap.m); cap = null; this.shrink(); },
    };
  },
  bola: g => {
    const R = 0.95, root = new THREE.Group(), body = new THREE.Group(), at = g.flowTileNear(0, 4, 2) || { x: 0, z: 4 }, hits = new Map(); root.add(body); const steel = V.mat(0x7a8798), hot = V.glowMat(0xffc02a), sph = new THREE.Mesh(V.geom('IcosahedronGeometry', 1, 2), steel); sph.scale.setScalar(R); sph.castShadow = true; body.add(sph);
    for (const r of [[0, 0, 0], [PI / 2, 0, 0], [0, PI / 2, 0]]) { const h = new THREE.Mesh(V.geom('TorusGeometry', 0.97, 0.05, 5, 32), hot); h.scale.setScalar(R); h.rotation.set(...r); body.add(h); } for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(V.geom('ConeGeometry', 0.13, 0.26, 5), steel), y = 1 - (i + 0.5) / 7, a = i * 2.4, q = Math.sqrt(1 - y * y); s.position.set(cos(a) * q * R, y * R, sin(a) * q * R); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.position.clone().normalize()); body.add(s); }
    g.scene.add(root); const b = { x: at.x, z: at.z, vx: 0, vz: 0, y: 14, vy: 0 }, axis = new THREE.Vector3();
    const wall = (x, z) => { const X = Math.round(x), Z = Math.round(z), k = M.tileKey(X, Z); if (!g.floor.has(k) || M.isCoreTile(X, Z)) return 1; const s = g.structAt?.get(k); return s && s.type !== 'wall' ? 2 : 0; }, kick = (x, z) => { b.vx += x; b.vz += z; const v = hypot(b.vx, b.vz); if (v > 13) { b.vx *= 13 / v; b.vz *= 13 / v; } };
    return {
      tick(dt) {
        if (b.y > 0) { b.vy -= dt * 26; b.y = max(0, b.y + b.vy * dt); root.position.set(b.x, b.y + R, b.z); if (b.y <= 0) { g.explosionFx(b.x, b.z, 2, 0xffc02a, 0.7); g.debris(b.x, 0.4, b.z, 0x8a96a6, 20, 5); g.shake = 0.6; } return; }
        const p = g.player; if (!p.dead && !g.gunner?.on) { const x = b.x - p.pos.x, z = b.z - p.pos.z, d = hypot(x, z) || 1; if (d < R + 0.42) { if (p.dashT > 0) { if (!(this.kicked > 0)) { kick(x / d * 11, z / d * 11); this.kicked = 0.5; g.shake = max(g.shake || 0, 0.25); g.sound.blip?.(90, 0.3, 0.2, 'square', -0.3); } } else { const v = (b.vx * x + b.vz * z) / d; if (v < 3.4) kick(x / d * (3.4 - v), z / d * (3.4 - v)); } } } this.kicked = max(0, (this.kicked || 0) - dt);
        for (const s of g.bullets) if (s.source === 'player' && s.life > 0 && !s.shell && hypot(s.pos.x - b.x, s.pos.z - b.z) < R + 0.12) { const v = hypot(s.vel.x, s.vel.z) || 1; kick(s.vel.x / v * 0.55, s.vel.z / v * 0.55); s.life = 0; g.burst(s.pos.x, 0.9, s.pos.z, 0xffc02a, 3, 2); }
        const n = max(1, Math.ceil(hypot(b.vx, b.vz) * dt / 0.25)), h = dt / n; for (let i = 0; i < n; i++) for (const ax of ['x', 'z']) { const v = ax === 'x' ? 'vx' : 'vz', o = ax === 'x' ? 'z' : 'x', to = b[ax] + b[v] * h, e = to + Math.sign(b[v]) * R, t = [0, 0.6, -0.6].map(q => (ax === 'x' ? wall(e, b.z + q) : wall(b.x + q, e))), w = max(...t); if (w && abs(b[v]) > 0.01) { if (abs(b[v]) > 2.5) { g.burst(ax === 'x' ? e : b.x, 0.8, ax === 'x' ? b.z : e, 0xffe08a, 8, 3); g.shake = max(g.shake || 0, min(0.2, abs(b[v]) * 0.02)); g.sound.blip?.(w === 2 ? 640 : 110, 0.12, 0.1, w === 2 ? 'square' : 'sine', -0.3); } b[v] *= w === 2 ? -1.04 : -0.84; } else b[ax] = to; }
        const v = hypot(b.vx, b.vz), f = exp(-0.32 * dt); b.vx *= f; b.vz *= f; root.position.set(b.x, R, b.z); if (v > 0.05) { axis.set(b.vz / v, 0, -b.vx / v); body.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, v * dt / R)); }
        if (v > 1) for (const e of [...g.foesIn(b.x, b.z, R + 0.5)]) { if (e.state !== 'inside' || e.hp <= 0 || (hits.get(e) || 0) > g.waveT) continue; hits.set(e, g.waveT + 0.35); g.hitEnemy(e, g.rifleDps() * 0.42 * v, 'ball'); if (g.enemies.includes(e) && !heavy(e)) { nudge(g, e, b.vx / v * 0.8, b.vz / v * 0.8); e.slow = max(e.slow, 0.8); } b.vx *= 0.985; b.vz *= 0.985; } if (hits.size > 400) hits.clear();
      },
      end() { g.scene.remove(root); g.burst(b.x, 1, b.z, 0xffc02a, 30, 4); },
    };
  },
  bucle: g => {
    const P = 16, H = 0.1, rec = [], ghosts = []; let t = 0, cut = 0, acc = 0, shots = 0;
    return {
      tick(dt) {
        const p = g.player; t += dt; acc += dt; if (acc >= H) { acc -= H; const s = p.shots || 0; rec.push({ x: p.pos.x, z: p.pos.z, a: g.gunner?.on ? g.gunner.s.aim : p.yaw, f: !p.dead && (s !== shots || Boolean(g.gunner?.on && g.gunner.down)), d: p.dead > 0 }); shots = s; }
        if (rec.length - cut >= P / H && ghosts.length < 5) { const m = p.mesh.clone(true), c = DISCO[(ghosts.length + 1) % 5], mt = glass(c, 0.42); m.visible = true; m.scale.setScalar(1); m.traverse(o => { if (o.isMesh) { o.material = mt; o.castShadow = false; } }); g.scene.add(m); ghosts.push({ m, mt, l: rec.slice(cut), i: 0, t: 0, c }); cut = rec.length; W.sunburst(g, p.pos.x, p.pos.z, { color: c, size: 7 }); g.sound.blip?.(300, 0.5, 0.1, 'sine', 1); g.toast(ghosts.length === 1 ? 'Eco nº 1: ese eres tú hace 16 segundos. Seguirá repitiéndolo hasta el final.' : `Eco nº ${ghosts.length}: ya sois ${ghosts.length + 1}.`); if (ghosts.length >= 5) g.unlock('bucle5'); }
        const dmg = g.rifleDps() * H * 1.5; for (const q of ghosts) { q.t += dt; while (q.t >= H) { q.t -= H; q.i = (q.i + 1) % q.l.length; const s = q.l[q.i]; q.m.visible = !s.d; if (s.f && (q.i & 1)) g.shoot(new THREE.Vector3(s.x + sin(s.a) * 0.6, 0.66, s.z + cos(s.a) * 0.6), new THREE.Vector3(sin(s.a), 0, cos(s.a)).multiplyScalar(26), dmg * 2, 'player', q.c, 0.45, { ricochet: true, pierceLeft: 1 }); } const a = q.l[q.i], b = q.l[(q.i + 1) % q.l.length], k = q.t / H; if (hypot(a.x - b.x, a.z - b.z) < 2) q.m.position.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k); q.m.rotation.y = a.a; q.mt.opacity = 0.5 + 0.12 * sin(t * 9); }
      },
      end() { for (const q of ghosts) { g.scene.remove(q.m); q.mt.dispose(); } },
    };
  },
  arcade: g => {
    const N = 90, coins = [], mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 8), V.glowMat(0xffd23a), N), o = new THREE.Object3D(); mesh.frustumCulled = false; mesh.userData.keep = true; mesh.count = 0; g.scene.add(mesh); let score = 0, combo = 1, ct = 0, t = 0, sig = ''; g.pixel = 3; g.resize(); g.stage.classList.add('is-arcade'); const m = g.sound?.music, was = m?.songId; m?.use?.('arcade');
    const el = document.createElement('div'); el.className = 'dv-score'; g.stage.appendChild(el); const show = () => { const s = `<b>${String(Math.round(score)).padStart(6, '0')}</b><span>x${combo}</span>`; if (s !== sig) { sig = s; el.innerHTML = s; } }; show();
    return {
      tick(dt) {
        t += dt; if (ct > 0 && (ct -= dt) <= 0) { combo = 1; show(); } const p = g.player.pos; let n = 0;
        for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i], x = p.x - c.x, z = p.z - c.z, d = hypot(x, z); c.t += dt; if (d < 3.6 && !g.player.dead) { const k = min(1, dt * (9 - d * 1.6)); c.x += x * k; c.z += z * k; } if (d < 0.55) { score += 100 * combo; combo = min(9, combo + 1); ct = 2.2; coins.splice(i, 1); g.sound.blip?.(780 + combo * 90, 0.07, 0.09, 'square', 0.4); show(); } else if (c.t > 22) coins.splice(i, 1); }
        for (const c of coins) { o.position.set(c.x, 0.45 + abs(sin(t * 4 + c.x)) * 0.16, c.z); o.rotation.set(PI / 2, 0, t * 5 + c.x); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix); } mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      },
      get score() { return score; },
      killed(e, src) { score += (YOU.has(src) ? 50 : 10) * combo; if (coins.length < N && (e.elite || Math.random() < min(1, 60 / max(40, g.schedule.length)))) coins.push({ x: e.pos.x, z: e.pos.z, t: 0 }); show(); },
      end(won) { g.scene.remove(mesh); mesh.geometry.dispose(); el.remove(); g.pixel = 1; g.resize(); g.stage.classList.remove('is-arcade'); if (was) m.use(was); if (!won) return; const k = min(1.5, score / max(3000, g.schedule.length * 160)), pay = Math.round(M.waveReward(g.save.wave, g.save).shards * k); g.save.shards += pay; const r = g.save.rules ||= {}, top = Math.round(score) > (r.score || 0); if (top) r.score = Math.round(score); g.after(3.4, () => g.toast(`Partida terminada: ${fmt(Math.round(score))} puntos${top ? ', tu récord' : ''}. +${fmt(pay)} esquirlas.`)); },
    };
  },
};

export class Reglas {
  constructor(g) { this.g = g; this.run = null; this.id = null; }
  start(n) {
    this.end(false); const g = this.g, r = g.mission ? null : M.ruleFor(n, g.save); if (!r) return; this.id = r.id; g.after(2.8, () => { if (g.phase !== 'wave' || this.id !== r.id || this.run) return; this.run = RUN[r.id](g); g.cinematic({ eyebrow: 'OLEADA CON REGLA', title: r.name.toUpperCase(), sub: r.todo, kind: 'win', secs: 2.6 }); g.note?.(`Regla: ${r.name}`); });
  }
  tick(dt) { if (this.run && this.g.phase === 'wave') this.run.tick(dt); }
  hit(source) { return this.run?.hit ? this.run.hit(source) : 1; }
  killed(e, source) { this.run?.killed?.(e, source); }
  end(won) { const r = this.run, id = this.id; this.run = this.id = null; if (id && won) { const l = this.g.save.rules ||= {}; l[id] = (l[id] || 0) + 1; } r?.end(won); }
}
