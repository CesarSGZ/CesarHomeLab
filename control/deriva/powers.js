// DERIVA: what trophies, seals and pacts do during a wave (what they are is in ../deriva-powers.js; plain multipliers are applied by
// the model). One Powers per game: the engine calls its hooks (hit, kill, struct, lost, saveCore…) and tick(); every power with a
// clock is in CLOCK. Round the reactor turns one crystal per trophy: the one that goes off flares and a thread of light says where.
// Everything temporary lives in g.hz and in the maps cleared by waveStart/waveEnd: nothing here touches the save (except loot).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import { fmt } from './cifras.js';
import * as V from './models.js';
import * as W from './wow.js';
import { moon } from './bosses.js';

const rnd = a => a[Math.floor(Math.random() * a.length)], v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const OCTA = new THREE.OctahedronGeometry(1, 0), CONE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), DISC = new THREE.CircleGeometry(1, 36), BALL = new THREE.SphereGeometry(1, 10, 8);
const add = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
// Whoever is at your doors or inside (most of a wave dies at the hatches: powers that only looked inside did nothing there).
const inside = e => e.state !== 'approach' && e.hp > 0 && !e.under;
const soft = e => !e.def.boss && !e.spBoss && !e.def.static; // what can be held, pushed and executed
export const BOSS_COLOR = Object.fromEntries([...M.SETPIECES, M.SOLO].map(x => [x.id, x.color]));
const hex = c => `#${c.toString(16).padStart(6, '0')}`;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------- Powers with a clock: [seconds, run(p, g, color)] ----------------
// run returns false when there was nothing to do (it tries again a second later).
const CLOCK = {
  'colosorey:puno': [14, (p, g, c) => {
    const s = p.crowd(); if (!s) return false;
    p.thread(s, c); g.hz.circle(s.x, s.z, 3.5, 0.75, () => {}, c);
    g.after(0.3, () => {
      if (!p.live()) return;
      const f = new THREE.Group(); V.box(f, 1.7, 1.5, 1.9, 0, 0, 0, 0xf2c14e, 0x6a4a00);
      for (let i = 0; i < 4; i++) V.box(f, 0.4, 0.7, 2.1, -0.66 + i * 0.44, -0.55, 0.1, 0xffe08a, 0x8a6a10);
      V.box(f, 0.5, 0.7, 0.9, 0.95, -0.2, 0.2, 0xffe08a, 0x8a6a10); V.box(f, 1.2, 2.6, 1.2, 0, 1.9, 0, 0x6a5520); g.scene.add(f);
      g.hz.custom(h => {
        const k = Math.min(1, h.t / 0.45); f.position.set(s.x, 13 * (1 - k * k) + 0.9, s.z);
        if (k >= 1 && !h.hit) { h.hit = true; p.burstAt(s, 3.5, 0.18, 0.004, { hold: 1.4, c, size: 2 }); g.addShake(0.6); g.debris(s.x, 0.3, s.z, 0x4a5566, 20, 6); W.cracks(g, s.x, s.z, { color: c, n: 6, len: 4, secs: 3 }); }
        if (h.t > 0.9) f.scale.setScalar(Math.max(0.01, 1 - (h.t - 0.9) * 4)); if (h.t > 1.15) h.done = true;
      }, [f]);
    });
  }],
  'madre:crias': [12, (p, g, c) => {
    if (!p.foes().length) return false;
    for (let i = 0; i < 10; i++) g.after(i * 0.07, () => { const l = p.foes(); if (!l.length || !p.live()) return; const e = rnd(l), a = i * 0.63; g.shoot(v3(Math.sin(a), 2.4, Math.cos(a)), v3(Math.sin(a) * 6, 5, Math.cos(a) * 6), p.dmgOf(e, 0.4, 0.0015), 'power', c, 3, { homing: e, splash: 1 }); });
    g.burst(0, 2.2, 0, c, 20, 4);
  }],
  'garra:abordaje': [16, (p, g, c) => {
    const e = p.foes().filter(soft).sort((a, b) => b.hp - a.hp)[0]; if (!e) return false;
    p.thread(e.pos, c); e.holdT = 2.6; g.floatText('☠ ABORDADO', e.pos.x, 2.2, e.pos.z, 'count');
    g.hz.circle(e.pos.x, e.pos.z, 4, 2.5, () => { if (!p.live() || !g.enemies.includes(e)) return; const at = { x: e.pos.x, z: e.pos.z }; p.hurt(e, 2, 0); p.burstAt(at, 4, 0.25, 0.003, { c, size: 2.4 }); g.addShake(0.4); }, c);
  }],
  'tirano:garras': [10, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; p.thread(s, c); const o = new THREE.Group();
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 1.6 : 0, m = new THREE.Mesh(CONE, V.mat(0x8a6a30, 0x3a2400)); m.scale.set(0.32, 1.8 + (i % 3) * 0.4, 0.32); m.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); if (i) m.rotation.set(-Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35); o.add(m); }
    o.position.set(s.x, -2.4, s.z); g.scene.add(o);
    g.hz.custom(h => { o.position.y = -2.4 * (1 - Math.min(1, h.t / 0.16)) - 2.4 * Math.min(1, Math.max(0, h.t - 2.3) / 0.4); if (h.t > 2.8) h.done = true; }, [o]);
    p.burstAt(s, 2.8, 0.12, 0.003, { hold: 2.5, c, size: 1 }); g.debris(s.x, 0.2, s.z, 0x6a5a4a, 12, 5);
  }],
  'leviatan:marea': [24, (p, g, c) => {
    if (!p.foes().length) return false;
    W.shockwave(g, 0, 0, { color: c, radius: 18, secs: 1.6, push: 3.5, stun: 0.4, tilt: false, height: 3.4 }); g.after(0.15, () => p.live() && W.shockwave(g, 0, 0, { color: 0x9fe8ff, radius: 18, secs: 1.8, tilt: false, height: 1.6 }));
    for (const e of p.foes()) if (Math.hypot(e.pos.x, e.pos.z) < 18) { e.slow = Math.max(e.slow || 0, 3); if (e.solo) e.chill = Math.min(M.SOLO_CHILL.max, (e.chill || 0) + 14); } g.sound.build();
  }],
  'eclipse:totalidad': [40, (p, g, c) => {
    const l = p.foes(); if (l.length < 3) return false; for (const e of l) if (!e.def.static) e.holdT = Math.max(e.holdT || 0, e.spBoss ? 1.5 : 3);
    W.blackout(g, { secs: 1, depth: 0.5, color: '30,0,60' }); W.shockwave(g, 0, 0, { color: c, radius: 34, secs: 0.8, tilt: false }); g.vignette('154,92,255', 0.8); g.floatText('TOTALIDAD', g.camTarget.x, 3, g.camTarget.z, 'count');
    g.hz.custom(h => { if (Math.random() < 0.6) { const q = p.foes(); if (q.length) { const e = rnd(q); g.burst(e.pos.x, 1, e.pos.z, c, 1, 0.3); } } if (h.t > 3) h.done = true; });
  }],
  'peregrino:paso': [5, (p, g, c) => {
    const me = g.player; if (me.dead || !p.foes().some(e => dist(e.pos, me.pos) < 4.2)) return false;
    g.ringFx(me.pos.x, 0.2, me.pos.z, c, 4.2, 0.45); g.ringFx(me.pos.x, 0.5, me.pos.z, 0xffffff, 3, 0.3); p.burstAt(me.pos, 4.2, 0.1, 0.002, { hold: 1, c, size: 0 });
  }],
  'abismo:pozo': [22, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; p.thread(s, c);
    const d = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: 0x02040a, transparent: true, opacity: 0.85, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.set(s.x, 0.08, s.z); g.scene.add(d);
    g.hz.custom((h, dt) => {
      d.scale.setScalar(Math.max(0.01, 2.2 * Math.min(1, h.t * 3) * Math.min(1, (4.2 - h.t) * 3)));
      for (const e of p.foes()) { const dx = s.x - e.pos.x, dz = s.z - e.pos.z, q = Math.hypot(dx, dz); if (q > 5.5) continue; if (soft(e) && q > 0.4) p.slide(e, (dx / q) * 4.5 * dt, (dz / q) * 4.5 * dt); if (q < 2.6) p.hurt(e, 0.05 * dt, 0.001 * dt); }
      if (Math.random() < dt * 8) g.ringFx(s.x, 0.15, s.z, c, 5 - (h.t % 1) * 4, 0.35); if (h.t > 4.2) h.done = true;
    }, [d]);
  }],
  'plaga:feromonas': [26, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; p.thread(s, c); const l = p.foes().filter(e => soft(e) && dist(e.pos, s) < 4.5); for (const e of l) e.holdT = 6;
    g.hz.custom((h, dt) => { if ((h.k = (h.k || 0) - dt) <= 0) { h.k = 0.5; for (const e of l) if (g.enemies.includes(e)) { p.hurt(e, 0.04, 0); if (Math.random() < 0.3) g.burst(e.pos.x, 1, e.pos.z, c, 2, 2); } g.ringFx(s.x, 0.2, s.z, c, 4.5, 0.5); } if (h.t > 6) h.done = true; });
    g.floatText('SE ATACAN ENTRE ELLOS', s.x, 2.4, s.z, 'count');
  }],
  'coro:canon': [20, (p, g, c) => {
    if (!p.foes().length) return false; p.song = 4; g.sound.build();
    for (let i = 0; i < 4; i++) g.after(i, () => { if (!p.live()) return; g.ringFx(0, 0.4, 0, c, 14, 0.9); for (const s of p.guns().filter((_, q) => q % 3 === i % 3)) g.burst(s.x, 1.2, s.z, c, 2, 1.2); });
  }],
  'heraldo:estrellas': [5, (p, g, c) => {
    const e = p.foes().sort((a, b) => b.hp - a.hp)[0]; if (!e) return false; const x = e.pos.x, z = e.pos.z, m = new THREE.Mesh(OCTA, V.mat(0xfff4c0, 0xffd040)); m.scale.set(0.4, 0.9, 0.4);
    g.hz.fall(x, z, 0.5, m, () => { if (p.live()) p.burstAt({ x, z }, 1.8, 0.25, 0.007, { c, size: 1.6 }); }, 0xffe066);
  }],
  'tormenta:rayo': [4, (p, g, c) => {
    const l = p.foes(); if (!l.length) return false; const list = [rnd(l)];
    while (list.length < 6) { const a = list[list.length - 1]; let n = null, bd = 5; for (const e of l) { if (list.includes(e)) continue; const d = dist(e.pos, a.pos); if (d < bd) { bd = d; n = e; } } if (!n) break; list.push(n); }
    g.lightning([v3(list[0].pos.x + 2, 14, list[0].pos.z - 2), ...list.map(e => v3(e.pos.x, 0.6, e.pos.z))], c); for (const e of list) { g.burst(e.pos.x, 0.7, e.pos.z, c, 4, 2); p.hurt(e, 0.16, 0.003); }
  }],
  'arquitecta:planos': [30, (p, g, c) => { const s = p.wrecks()[0]; if (!s) return false; p.thread(s, c); return p.raise(s, 1, c); }],
  'arquitecta:jaula': [28, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; p.thread(s, c); const o = new THREE.Group();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, m = new THREE.Mesh(OCTA, V.mat(0x9fe8ff, 0x3fa8d0)); m.scale.set(0.28, 1.5, 0.28); m.position.set(Math.sin(a) * 3.1, 0.9, Math.cos(a) * 3.1); m.rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25); o.add(m); }
    o.position.set(s.x, -2, s.z); g.scene.add(o); g.hz.custom(h => { o.position.y = -2 * (1 - Math.min(1, h.t * 4)) - 10 * Math.max(0, h.t - 3.8); if (h.t > 4.1) h.done = true; }, [o]); p.burstAt(s, 3.3, 0.1, 0.002, { hold: 4, c, size: 1 });
  }],
  'ermitano:pinza': [9, (p, g, c) => {
    const e = p.foes().filter(soft).sort((a, b) => b.hp - a.hp)[0]; if (!e) return false; e.holdT = Math.max(e.holdT || 0, 1); const o = new THREE.Group(), j = [-1, 1].map(s => { const q = V.pivot(o, 0, 0, 0), m = new THREE.Mesh(OCTA, V.mat(0xa05a34, 0x3a1808)); m.scale.set(0.3, 1.3, 0.42); m.position.set(s * 0.55, 1.1, 0); q.add(m); q.s = s; return q; }); o.position.set(e.pos.x, -2.4, e.pos.z); g.scene.add(o); g.debris(e.pos.x, 0.2, e.pos.z, 0x6a5a4a, 8, 4);
    g.hz.custom(h => { const k = Math.min(1, h.t / 0.25); o.position.y = -2.4 * (1 - k) - 6 * Math.max(0, h.t - 0.8); for (const q of j) q.rotation.z = q.s * -(h.t < 0.4 ? 0.7 : 0.7 - Math.min(1, (h.t - 0.4) / 0.1) * 0.8); if (h.t > 0.5 && !h.hit) { h.hit = true; if (p.live() && g.enemies.includes(e)) { p.hurt(e, 0.55, 0); g.explosionFx(e.pos.x, e.pos.z, 1.1, c, 0.6); } } if (h.t > 1.15) h.done = true; }, [o]);
  }],
  'ermitano:mudanza': [16, (p, g, c) => { const s = p.guns().filter(s => s.hp < s.maxHp * 0.75).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (!s) return false; s.hp = s.maxHp; const m = new THREE.Mesh(BALL, V.mat(0xa05a34, 0x2a1008)); m.position.set(s.x, 0.4, s.z); g.scene.add(m); g.hz.custom(h => { m.scale.setScalar(Math.max(0.01, Math.sin(Math.min(1, h.t / 0.9) * Math.PI)) * 0.95); if (h.t > 0.9) h.done = true; }, [m]); g.ringFx(s.x, 0.2, s.z, c, 1.6, 0.5); }],
  'gris:nube': [11, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; const N = 40, m = new THREE.InstancedMesh(V.BOX, V.mat(0x8a96a4, 0x2a1008), N), d = new THREE.Object3D(); m.frustumCulled = false; g.scene.add(m); let hit = 0;
    g.hz.custom(h => { const k = Math.min(1, h.t / 0.5), out = Math.max(0, h.t - 1.7) * 2; for (let i = 0; i < N; i++) { const a = i * 2.4 + h.t * (4 + i % 3), r = (0.6 + (i % 7) * 0.32) * (1 + out * 2); d.position.set(s.x * k + Math.sin(a) * r, 0.4 + (i % 5) * 0.35 + (1 - k) * 2, s.z * k + Math.cos(a) * r); d.rotation.set(a, i, 0); d.scale.setScalar(Math.max(0.001, 0.2 * (1 - out))); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; if (h.t > 0.5 + hit * 0.4 && hit < 3) { hit++; if (p.live()) p.burstAt(s, 2.9, 0.05, 0.0012, { c, size: 0 }); } if (h.t > 2.15) h.done = true; }, [m]);
  }],
  'gris:molde': [20, (p, g, c) => { const l = g.structures.filter(s => s.dead && s.type === 'wall' && !g.eaten?.has(M.tileKey(s.x, s.z))).slice(0, 5); if (!l.length) return false; let n = 0; for (const s of l) if (p.raise(s, 0.7, c)) n++; return n > 0; }],
  'tahur:naipe': [13, (p, g, c) => {
    const l = p.foes(), s = p.crowd(); if (!s) return false; const k = Math.floor(Math.random() * 4), m = new THREE.Mesh(V.BOX, V.mat(0xf2ead8, 0x2a2010)); m.scale.set(1.1, 1.6, 0.05); g.scene.add(m); g.hz.custom(h => { m.position.set(g.player.pos.x, 2.6 + h.t * 1.4, g.player.pos.z); m.rotation.y = h.t * 9; m.scale.multiplyScalar(h.t > 0.7 ? 0.86 : 1); if (h.t > 1) h.done = true; }, [m]);
    const NAME = ['RAYO', 'HIELO', 'REPARACIÓN', 'CHATARRA'][k]; g.floatText(NAME, g.player.pos.x, 3.4, g.player.pos.z, 'shard');
    if (k === 0) { g.lightning([v3(s.x + 2, 14, s.z), v3(s.x, 0.4, s.z)], c, 1.6); p.burstAt(s, 3, 0.2, 0.004, { c, size: 1.8 }); } else if (k === 1) for (const e of l) { e.slow = Math.max(e.slow || 0, 4); if (Math.random() < 0.3) g.burst(e.pos.x, 0.6, e.pos.z, 0xaee9ff, 2, 1.5); } else if (k === 2) { for (const q of p.guns()) if (q.hp < q.maxHp) q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.18); g.ringFx(0, 0.3, 0, 0x7dffb0, 12, 0.8); } else { const n = Math.round(M.killLoot(g.save.wave + 1, g.save).scrap * 0.012); g.save.scrap += n; g.floatText(`+${fmt(n)}`, s.x, 2, s.z, 'scrap'); }
  }],
  'cetus:salto': [22, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; g.hz.circle(s.x, s.z, 3.6, 1.1, () => {}, c); const o = new THREE.Group(), K = V.mat(0x0e1b26, 0x0a2a38); [[0.9, 0], [0.75, -1.1], [0.5, -2], [0.3, -2.7]].forEach(([r, z]) => { const m = new THREE.Mesh(BALL, K); m.scale.set(r, r * 0.8, 0.95); m.position.z = z; o.add(m); }); const t = new THREE.Mesh(OCTA, K); t.scale.set(1.1, 0.08, 0.4); t.position.z = -3.4; o.add(t); g.scene.add(o); const a = Math.random() * 6.28;
    g.hz.custom(h => { const k = Math.min(1, h.t / 1.15), f = (k - 1) * 7; o.position.set(s.x + Math.sin(a) * f, Math.sin(k * Math.PI) * 5 - 1.5 * k, s.z + Math.cos(a) * f); o.rotation.set(-1 + k * 2.1, a, 0, 'YXZ'); if (k >= 1 && !h.hit) { h.hit = true; if (p.live()) p.burstAt(s, 3.6, 0.28, 0.006, { hold: 1.2, c, size: 2.2 }); g.debris(s.x, 0.3, s.z, 0x1a3a4a, 16, 7); g.addShake(0.4); } if (h.t > 1.2) { o.position.y = -1.5 - (h.t - 1.2) * 12; if (h.t > 1.7) h.done = true; } }, [o]);
  }],
  'cetus:canto': [17, (p, g, c) => { const l = p.foes(); if (!l.length) return false; for (const e of l) { e.slow = Math.max(e.slow || 0, 4); if (e.solo) e.chill = Math.min(M.SOLO_CHILL.max, (e.chill || 0) + 10); } for (let i = 0; i < 3; i++) g.after(i * 0.25, () => g.ringFx(0, 0.4, 0, c, 16 + i * 5, 1.1)); g.sound.bell?.(110, 0.12); }],
  'recaudador:embargo': [14, (p, g, c) => { const l = p.foes().filter(soft).sort((a, b) => b.hp - a.hp).slice(0, 3); if (!l.length) return false; for (const e of l) { e.holdT = Math.max(e.holdT || 0, 3); p.thread(e.pos, c); g.floatText('EMBARGADO', e.pos.x, 2, e.pos.z, 'count'); g.ringFx(e.pos.x, 0.2, e.pos.z, c, 1.6, 0.5); } }],
  'pendulo:vaiven': [10, (p, g, c) => {
    const l = p.foes().filter(e => !e.def.static); if (!l.length) return false; const s = p.crowd(); let a = 0, best = -1; for (let i = 0; i < 8; i++) { const q = i * Math.PI / 8, n = l.filter(e => Math.abs((e.pos.x - s.x) * Math.cos(q) - (e.pos.z - s.z) * Math.sin(q)) < 1.2).length; if (n > best) { best = n; a = q; } } const o = new THREE.Group(), b = new THREE.Mesh(CONE, V.mat(0x9aa6b4, 0x5a2a08)); b.scale.set(0.12, 2.2, 1.6); b.rotation.x = Math.PI; b.position.y = 2.2; const w = new THREE.Mesh(V.BOX, add(c, 0.4)); w.scale.set(0.06, 12, 0.06); w.position.y = 8; o.add(b, w); o.rotation.y = a; g.scene.add(o); const hit = new Set();
    g.hz.custom(h => { const k = Math.min(1, h.t / 0.8), f = -Math.cos(k * Math.PI) * 11, x = s.x + Math.sin(a) * f, z = s.z + Math.cos(a) * f; o.position.set(x, Math.abs(f) * 0.12, z); if (p.live()) for (const e of l) if (!hit.has(e) && e.hp > 0 && Math.hypot(e.pos.x - x, e.pos.z - z) < 1.5) { hit.add(e); p.hurt(e, 0.24, 0.004); g.burst(e.pos.x, 0.8, e.pos.z, c, 4, 3); } if (k >= 1) h.done = true; }, [o]);
  }],
  'jugador:clic': [6, (p, g, c) => { const e = p.foes().filter(soft).sort((a, b) => Math.hypot(a.pos.x, a.pos.z) - Math.hypot(b.pos.x, b.pos.z))[0]; if (!e) return false; g.lightning([v3(e.pos.x, 9, e.pos.z), v3(e.pos.x, 0.6, e.pos.z)], c); g.floatText('✕', e.pos.x, 1.8, e.pos.z, 'count'); p.hurt(e, 1.05, 0); }],
  'jugador:deshacer': [25, (p, g, c) => { for (let i = p.lostLog.length - 1; i >= 0; i--) { const s = p.lostLog[i].s; if (s.dead && s.type !== 'wall' && p.raise(s, 0.5, c)) { p.thread(s, c); return true; } } return false; }],
  'lazaro:modulo': [26, (p, g, c) => {
    const s = p.crowd(); if (!s) return false; p.thread(s, c); g.hz.circle(s.x, s.z, 3.8, 1, () => {}, c); const m = new THREE.Group(); V.box(m, 2.6, 2.2, 2.6, 0, 1.1, 0, 0x4b5766); V.box(m, 2.75, 0.25, 2.75, 0, 0.2, 0, 0x232a33); V.box(m, 2.75, 0.25, 2.75, 0, 2.1, 0, 0x707d8c); for (let i = 0; i < 4; i++) { const q = V.pivot(m, 0, 0, 0); q.rotation.y = i * Math.PI / 2; V.box(q, 1.2, 0.5, 0.06, 0, 1.3, 1.32, 0xffe0a0, 0xb07a30); } g.scene.add(m);
    g.hz.custom(h => { const k = Math.min(1, h.t / 1), out = Math.max(0, h.t - 2); m.position.set(s.x, 16 * (1 - k * k) - out * 5, s.z); if (k >= 1 && !h.hit) { h.hit = true; if (p.live()) p.burstAt(s, 3.8, 0.35, 0.008, { hold: 1.5, c, size: 2.6 }); W.cracks(g, s.x, s.z, { color: c, n: 7, len: 4, secs: 3 }); g.addShake(0.7); g.sound.boom(); } if (h.t > 2.6) h.done = true; }, [m]);
  }],
  'lazaro:andar': [18, (p, g, c) => { const s = p.wrecks()[0], low = g.coreHp < g.coreMax; if (!s && !low) return false; if (s) { p.thread(s, c); p.raise(s, 0.6, c); } if (low && !g.spRun?.atCore) { g.healCore(g.coreMax * 0.015); g.burst(0, 1.8, 0, c, 10, 2.5); } }],
};
export const POWER_CLOCKS = Object.freeze(Object.fromEntries(Object.entries(CLOCK).map(([id, v]) => [id, v[0]])));

export class Powers {
  constructor(g) { this.g = g; this.ring = null; this.gems = new Map(); this.clocks = {}; this.reset(); this.refresh(); }
  has(id) { return this.on.has(id); }
  live() { return this.g.phase === 'wave' && !this.g.mission; }
  // After loading, choosing a trophy or changing the pact.
  refresh() {
    const g = this.g; this.on = new Set(g.mission ? [] : M.powerList(g.save)); if (this.extra) this.on.add(this.extra); this.pact = g.mission ? null : (g.save.pact && M.PACTS[g.save.pact.id]) || null;
    this.light = (this.on.has('devoraluz:quema') ? 0.25 : 0) + (this.pact?.flag === 'night' ? 0.45 : 0) + M.powAdd(g.save, 'light'); this.bossK = 1 + M.powAdd(g.save, 'boss') + M.TROPHY_EDGE * M.trophyCount(g.save); this.opening = M.powAdd(g.save, 'opening'); this.buildRing();
  }
  reset() { this.burrowed = new Set(); this.raised = new Set(); this.molts = 0; this.eatenK = 0; this.kills = 0; this.marks = {}; this.lostLog = []; this.song = 0; this.beat = false; this.rewound = false; this.late = false; this.crowned = []; this.doubles = new Set(); this.spores = 0; this.jawN = 0; }

  // ---------------- Helpers ----------------
  foes() { return this.g.enemies.filter(e => inside(e) && !(e.inv > 0)); }
  guns() { return this.g.structures.filter(s => !s.dead && s.type !== 'wall'); }
  wrecks() { const g = this.g; return g.structures.filter(s => s.dead && s.type !== 'wall' && !g.eaten?.has(M.tileKey(s.x, s.z))).sort((a, b) => M.invested(b.type, b.lvl) - M.invested(a.type, a.lvl)); }
  // The centre of the thickest group (the big ones count more).
  crowd() {
    const cells = new Map(); let best = null;
    for (const e of this.foes()) { if (e.def.static) continue; const k = `${Math.round(e.pos.x / 3)},${Math.round(e.pos.z / 3)}`, c = cells.get(k) || { n: 0, x: 0, z: 0 }, w = e.lead || e.def.boss ? 6 : 1; c.n += w; c.x += e.pos.x * w; c.z += e.pos.z * w; cells.set(k, c); if (!best || c.n > best.n) best = c; }
    return best && { x: best.x / best.n, z: best.z / best.n, n: best.n };
  }
  // Damage as a share of the creature's life (its armour is taken off later by hitEnemy). Leaders take half of that.
  dmgOf(e, share, boss) { return e.maxHp * (e.spBoss || e.def.boss ? boss : e.def.static ? share * 0.3 : e.lead ? share * 0.5 : share * M.shareK(this.g.save.wave + 1)) / (1 - Math.min(0.8, e.armor || 0)); }
  hurt(e, share, boss) { const d = this.dmgOf(e, share, boss); if (d > 0) this.g.hitEnemy(e, d, 'power'); }
  burstAt(s, r, share, boss, { hold = 0, c = 0xffffff, size = 1.5 } = {}) {
    const g = this.g; if (size) { g.explosionFx(s.x, s.z, size, c, 0.4); g.ringFx(s.x, 0.2, s.z, c, r, 0.45); }
    for (const e of this.foes()) { if (dist(e.pos, s) > r + (e.def.radius || 0.4) * 0.5) continue; if (hold && soft(e)) e.holdT = Math.max(e.holdT || 0, hold); this.hurt(e, share, boss); }
  }
  slide(e, dx, dz) { if (this.g.floor.has(M.tileKey(Math.round(e.pos.x + dx), Math.round(e.pos.z + dz)))) { e.pos.x += dx; e.pos.z += dz; } }
  // A destroyed piece stands up again, free.
  raise(s, frac, c = 0x6dff9c) {
    const g = this.g; if (!s.dead || !g.structures.includes(s) || g.eaten?.has(M.tileKey(s.x, s.z))) return false;
    g.fix({ kind: 'structure', ref: s }); s.build = s.buildMax = 0.4; s.hp = s.maxHp * frac; g.ringFx(s.x, 0.2, s.z, c, 1.6, 0.5); g.burst(s.x, 0.8, s.z, c, 16, 2.5); return true;
  }

  // ---------------- The trophies round the reactor ----------------
  buildRing() {
    const g = this.g; if (this.ring) g.scene.remove(this.ring); this.ring = null; this.gems = new Map(); const ids = [...this.on]; if (!ids.length) return;
    this.ring = new THREE.Group(); g.scene.add(this.ring);
    ids.forEach((id, i) => {
      const c = BOSS_COLOR[id.split(':')[0]] || 0xffffff, o = new THREE.Group(), gem = new THREE.Mesh(OCTA, V.mat(c, c)), core = new THREE.Mesh(OCTA, V.WHITE), halo = new THREE.Mesh(OCTA, add(c, 0.2));
      gem.scale.set(0.17, 0.3, 0.17); core.scale.set(0.07, 0.36, 0.07); halo.scale.set(0.32, 0.5, 0.32); o.add(gem, core, halo); this.ring.add(o); this.gems.set(id, { o, halo, a: i / ids.length * Math.PI * 2, flare: 0, lvl: i % 2 });
    });
    this.ringAt();
  }
  ringAt() {
    const t = this.g.animT || 0;
    for (const m of this.gems.values()) { const a = m.a + t * 0.22, r = 2.5 + m.lvl * 0.45 + m.flare * 0.5; m.o.position.set(Math.cos(a) * r, 2.3 + m.lvl * 0.55 + Math.sin(t * 1.3 + m.a * 3) * 0.14 + m.flare * 0.9, Math.sin(a) * r); m.o.rotation.y = t * 1.2 + m.flare * 12; m.o.scale.setScalar(1 + m.flare * 1.1); m.halo.material.opacity = 0.16 + m.flare * 0.7; }
  }
  flare(id) { const m = this.gems.get(id); if (m) m.flare = 1; (this.lit ||= {})[id] = 1.2; }
  thread(to, c) { const m = this.gems.get(this.casting), p = m?.o.position; if (p) this.g.lightning([p.clone(), v3((p.x + to.x) / 2, 4, (p.z + to.z) / 2), v3(to.x, 0.8, to.z)], c); }
  visuals(dt) {
    for (const m of this.gems.values()) if (m.flare > 0) m.flare = Math.max(0, m.flare - dt * 1.3); this.ringAt();
    for (const id in this.lit || {}) if ((this.lit[id] -= dt) <= 0) delete this.lit[id];
    for (const s of this.crowned) if (s.crown) { s.crown.position.set(s.x, 1.75 + Math.sin(this.g.animT * 2 + s.x) * 0.06, s.z); s.crown.rotation.y = this.g.animT; s.crown.visible = !s.dead && !(s.burrowT > 0); }
  }

  // ---------------- The wave ----------------
  waveStart() {
    const g = this.g; this.waveEnd(); this.reset(); if (g.mission) return;
    // One borrowed power for the wave («Memoria de mil oleadas»).
    if (this.has('eco:memoria')) { this.extra = rnd(M.POWER_IDS.filter(id => !M.hasPower(g.save, id) && !M.powerDef(id).mods)); this.refresh(); const d = M.powerDef(this.extra); g.after(3.5, () => g.toast(`El Eco recuerda: ${d.name}. ${d.text}`)); }
    this.clocks = {}; for (const id of this.on) if (CLOCK[id]) this.clocks[id] = CLOCK[id][0] * (0.35 + Math.random() * 0.4);
    this.total = Math.max(40, g.schedule?.length || 40);
    const best = n => this.guns().filter(s => (M.STRUCTURES[s.type].dmg || 0) > 0).sort((a, b) => (b.prevW || b.dmg || 0) - (a.prevW || a.dmg || 0) || b.lvl - a.lvl).slice(0, n);
    if (this.has('colosorey:corona')) {
      this.crowned = best(5);
      for (const s of this.crowned) { const o = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.sin(a) * 0.26, z = Math.cos(a) * 0.26; V.box(o, 0.1, 0.12, 0.1, x, 0, z, 0xf2c14e, 0xa07810); const t = new THREE.Mesh(CONE, V.mat(0xffe08a, 0xd0a020)); t.scale.set(0.06, 0.22, 0.06); t.position.set(x, 0.05, z); o.add(t); } s.crown = o; g.scene.add(o); }
    }
    if (this.has('primigenio:reflejos')) for (const s of best(4)) { this.doubles.add(s); const c = V.structure(s.type, s.lvl); c.traverse(o => { if (o.isMesh) { o.material = add(0x9a6aff, 0.3); o.castShadow = false; } }); c.position.set(s.x - 0.45, 0.12, s.z - 0.45); s.double = c; g.scene.add(c); }
    if (this.has('garra:tripulacion')) g.after(5, () => this.crew());
    if (this.pact?.flag === 'night') g.eclipse = true;
    if (this.pact?.flag === 'hunt') g.after(13, () => this.champion());
  }
  waveEnd() {
    const g = this.g; if (this.extra) { this.extra = null; this.refresh(); }
    for (const s of g.structures) { for (const k of ['crown', 'double']) if (s[k]) { g.scene.remove(s[k]); s[k] = null; } if (s.burrowT > 0 && s.mesh) s.mesh.position.y = 0; s.burrowT = s.hydraT = s.chargedT = 0; s.prevW = s.wdmg || 0; }
    if (this.moons) { for (const m of this.moons) g.scene.remove(m); this.moons = null; } this.song = 0; this.clocks = {};
  }
  marine() { const g = this.g; return M.squadMarine(g.save, g.save.wave + 1, g.waveLife || 1); }
  crew() {
    const g = this.g; if (!this.live()) return; const h = [...g.hatches.values()].sort((a, b) => (b.warn ? 1 : 0) - (a.warn ? 1 : 0))[0]; if (!h) return;
    const x = h.cx - h.def.nx * 3, z = h.cz - h.def.nz * 3, st = this.marine(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, px = Math.round(x + Math.sin(a) * 1.6), pz = Math.round(z + Math.cos(a) * 1.6); if (g.walkable(px, pz)) g.spawnAlly(px, pz, st); }
    g.explosionFx(x, z, 1.6, 0xff4a4a, 0.5); g.banner('LA TRIPULACIÓN DE GARRA', `Ocho piratas tuyos defienden ${h.def.name}.`, 'ok'); this.flare('garra:tripulacion');
  }
  // The pact «Temporada de caza»: a named champion every wave.
  champion() {
    const g = this.g; if (!this.live() || g.spRun) return; const n = g.save.wave + 1, pool = Object.entries(M.ENEMIES).filter(([, d]) => d.from && d.from <= n && d.weight && !d.boss && !d.static && !d.human && M.leadTag(d)); if (!pool.length) return;
    const [type, def] = rnd(pool), h = rnd(M.waveBreaches(n, g.save)), name = `${rnd(['Cráneo', 'Colmillo', 'Verdugo', 'Cuervo', 'Filo', 'Carnicero', 'Heraldo', 'Tajo'])} ${rnd(['Rojo', 'Eterno', 'sin Ojos', 'de la Deriva', 'Hambriento', 'Roto'])}`, [x, z] = h.tiles[0];
    const e = g.spawn({ type, sp: true, lead: true, hk: Math.max(1, (g.waveLife || 1) * 0.1 / (def.hp * M.hpScale(M.effWave(g.save, n)))) }, v3(x - h.nx, 0, z - h.nz)); e.state = 'inside'; e.champ = name; e.baseScale = (e.baseScale || 1) * 1.25; e.pulseT = 1;
    g.cinematic({ eyebrow: 'TEMPORADA DE CAZA', title: name.toUpperCase(), sub: `${def.name}. ${M.leadTag(def)}. Su cabeza vale media oleada de chatarra.`, kind: 'boss', secs: 2.4, focus: { x: e.pos.x, z: e.pos.z } }); g.ping(e.pos.x, e.pos.z, name, '#ff3a3a'); W.shockwave(g, e.pos.x, e.pos.z, { color: 0xff3a3a, radius: 6, secs: 0.8 });
  }
  tick(dt) {
    const g = this.g; if (!this.live()) return; const quick = this.has('eco:eco') ? 1.43 : 1;
    for (const id in this.clocks) {
      if ((this.clocks[id] -= dt * quick) > 0) continue; this.casting = id; let ok = false;
      try { ok = CLOCK[id][1](this, g, BOSS_COLOR[id.split(':')[0]]) !== false; } catch (err) { console.error(id, err); }
      if (ok) { this.flare(id); this.clocks[id] = CLOCK[id][0]; } else this.clocks[id] = 1;
    }
    if (this.song > 0) this.song -= dt;
    if ((this.lookT = (this.lookT || 0) - dt) <= 0) { this.lookT = 0.25; this.look(0.25); }
    if (this.has('coro:silencio')) for (const e of g.enemies) if (inside(e)) { if (e.low !== undefined && e.hp > e.low) e.hp = e.low; e.low = e.hp; }
    for (const s of g.structures) {
      if (s.burrowT > 0) {
        s.burrowT -= dt; s.off = Math.max(s.off || 0, 0.1); if (!s.dead) s.mesh.position.y = -1.05 * Math.max(0, Math.min(1, (5 - s.burrowT) * 4, s.burrowT * 4));
        if (s.burrowT <= 0) { s.burrowT = 0; s.off = 0; s.mesh.position.y = 0; s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.35); g.debris(s.x, 0.2, s.z, 0x6a5a4a, 8, 4); g.ringFx(s.x, 0.2, s.z, 0xd0a040, 1.4, 0.4); }
      }
      if (s.hydraT > 0) s.hydraT -= dt; if (s.chargedT > 0) s.chargedT -= dt; if (s.double) s.double.visible = !s.dead;
    }
    if (this.has('eclipse:lunas')) this.tickMoons(dt);
  }
  // Slow looks at everything, four times a second.
  look(dt) {
    const g = this.g, heavy = this.has('abismo:peso'), gate = this.has('fauces:umbral'), far = this.has('primigenio:otrolado');
    for (const e of [...g.enemies]) {
      if (this.light > 0) e.litK = g.seenByLight(e.pos.x, e.pos.z) ? 1 + this.light : 1;
      if (heavy && e.def.air && !e.heavy && soft(e)) { e.heavy = true; e.speedK *= 0.65; }
      if (e.state !== 'inside' || !inside(e) || !e.entry || !soft(e)) continue;
      if (gate && !e.gated) { e.gated = true; g.burst(e.pos.x, 0.8, e.pos.z, 0x7a40ff, 4, 2); this.hurt(e, 0.2, 0); }
      if (far && !e.sent && !e.lead && !e.pack && g.coreDistance(e.pos) < 2.2) { e.sent = true; g.burst(e.pos.x, 0.9, e.pos.z, 0x7a40ff, 12, 3); e.pos.set(e.entry.x - e.entry.nx, 0, e.entry.z - e.entry.nz); e.target = null; e.anchor = null; g.burst(e.pos.x, 0.9, e.pos.z, 0x7a40ff, 12, 3); this.flare('primigenio:otrolado'); }
    }
    if (this.has('heraldo:constelacion')) { const l = this.guns(); for (const s of l) { const kinds = new Set(); for (const o of l) if (Math.abs(o.x - s.x) <= 4 && Math.abs(o.z - s.z) <= 4) kinds.add(o.type); s.starK = kinds.size >= 4 ? 1.2 : 1; } }
    if (this.has('devoraluz:cura')) for (const s of g.structures) if (!s.dead && s.hp < s.maxHp && g.lamps.some(l => !l.off && dist(l, s) <= 3)) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.008 * dt);
    if (this.has('plaga:simbionte')) for (const s of this.guns()) if (s.hp < s.maxHp && g.waveT - (s.hurtAt ?? -9) > 4) { s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.012 * dt); if (Math.random() < 0.05) g.burst(s.x, 0.7, s.z, 0xb0ff40, 2, 0.8); }
    if (this.has('tormenta:ojo')) for (const s of g.structures) if (s.off > 0 && !s.hacked && !(s.burrowT > 0)) { s.off = 0; g.burst(s.x, 1, s.z, 0x9fe8ff, 4, 1.5); }
    if (this.has('tormenta:pararrayos')) for (const s of g.structures) { if (s.off > 0.3) s.wasOff = true; else if (s.wasOff) { s.wasOff = false; if (!s.dead) { s.chargedT = 8; g.burst(s.x, 1.1, s.z, 0x9fe8ff, 10, 2.5); } } }
    // «Rebobinar»: the reactor under 35 % for the first time.
    if (this.has('eco:rebobinar') && !this.rewound && g.coreHp > 0 && g.coreHp < g.coreMax * 0.35) {
      this.rewound = true; let n = 0; for (const x of this.lostLog) if (g.waveT - x.t < 25 && this.raise(x.s, 0.6, 0xffffff)) n++; this.flare('eco:rebobinar'); g.slowmo(0.25, 1); W.shockwave(g, 0, 0, { color: 0xffffff, radius: 24, secs: 1 });
      g.cinematic({ title: 'REBOBINAR', sub: n ? `${n} piezas vuelven del pasado.` : 'No había nada que traer de vuelta.', kind: 'win', secs: 1.8 });
    }
    // «Contrarreloj»: from the 90th second they speed up, more and more.
    if (this.pact?.flag === 'clock' && g.waveT > 90) {
      const k = 1 + Math.min(1.5, (g.waveT - 90) * 0.015); if (!this.late) { this.late = true; g.banner('SE ACABÓ EL TIEMPO', 'Los Vítreos se aceleran cada vez más.', 'bad'); g.sound.alarm(); }
      for (const e of g.enemies) if (!e.spBoss) { const b = e.clockK || 1; e.speedK *= k / b; e.dmg *= k / b; e.clockK = k; }
    }
  }
  tickMoons(dt) {
    const g = this.g; if (!this.moons) this.moons = [0, 1, 2].map(() => { const m = moon(); g.scene.add(m); return m; });
    this.moonA = (this.moonA || 0) + dt * 1.15;
    this.moons.forEach((m, i) => {
      const a = this.moonA + i * 2.094, r = 6.6 + Math.sin(this.moonA * 0.5 + i) * 1.4; m.position.set(Math.cos(a) * r, 1.1, Math.sin(a) * r); m.rotation.y += dt * 2;
      for (const e of this.foes()) {
        if (dist(e.pos, m.position) > 1.1 + (e.def.radius || 0.4) || (e.moonAt || 0) > g.waveT) continue; e.moonAt = g.waveT + 0.9; g.burst(e.pos.x, 0.8, e.pos.z, 0xb080ff, 5, 3);
        if (soft(e)) { const d = Math.hypot(e.pos.x, e.pos.z) || 1; this.slide(e, e.pos.x / d, e.pos.z / d); } this.hurt(e, 0.22, 0.003);
      }
    });
  }

  // ---------------- Hooks the engine calls ----------------
  // A turret's numbers this instant.
  struct(s, st) {
    let d = 1, r = 1;
    if (s.crown) d *= 1.6; if (this.eatenK) d *= 1 + this.eatenK; if (s.chargedT > 0) d *= 1.6;
    if (this.has('tirano:hambre')) d *= 1 + Math.min(0.3, (s.wkills || 0) * M.killWeight(this.g.save.wave + 1) / 1500); if (s.starK && this.has('heraldo:constelacion')) d *= s.starK;
    if (this.has('eclipse:solar') && s.hp > s.maxHp * 0.9) r *= 1.18; if (this.song > 0) r *= 1.8; if (s.hydraT > 0) r *= 2; if (this.opening && this.g.phase === 'wave' && this.g.waveT < 20) r *= 1 + this.opening;
    st.dmg *= d; st.rate *= r;
  }
  fired(s) { if (this.has('hidra:cabezas') && Math.random() < 0.15) s.cool = 0.06; }
  robot(r, st, dt) {
    if (!this.has('madre:colmena')) return;
    if ((r.hiveT = (r.hiveT || 0) - dt) <= 0) { r.hiveT = 0.5; let n = 0; for (const o of this.g.robots) if (o !== r && dist(o.pos, r.pos) < 5) n++; r.hiveK = 1 + 0.08 * Math.min(6, n); }
    st.dmg *= r.hiveK || 1;
  }
  // Multiplier on what a creature is about to take.
  hit(e, source, by) {
    if (source === 'power' || source === 'event' || source === 'self' || source === 'god') return 1; let k = 1;
    if (this.light > 0 && e.litK) k *= e.litK; if (this.bossK > 1 && (e.def.boss || e.spBoss)) k *= this.bossK;
    if ((e.slow > 0 || e.chill > 3) && this.has('peregrino:frio')) k *= 1.3; if (e.def.air && this.has('abismo:peso')) k *= 1.5;
    if (source === 'turret' && by?.type) { if (by.double) k *= 2; if (this.has('coro:contrapunto')) { if (e.lastBy && e.lastBy !== by.type) k *= 1.2; e.lastBy = by.type; } }
    return k;
  }
  // Just after the damage is taken off and before the death is checked: executions, overkill, refraction.
  after(e, dealt, source, by) {
    if (source === 'power' || source === 'event' || source === 'self' || source === 'god' || this.chaining) return; const g = this.g;
    if (e.hp > 0 && !e.def.static && this.has('tragamundos:mordisco') && e.hp < e.maxHp * (soft(e) ? 0.1 : 0.02)) { if (Math.random() < 0.35 || !soft(e)) this.jaws(e.pos); e.hp = 0; if (by) { by.kills = (by.kills || 0) + 1; by.wkills = (by.wkills || 0) + 1; } }
    if (e.hp < -e.maxHp * 0.02 && this.has('fauces:apetito')) {
      let n = null, bd = 3; for (const o of g.near(e.pos.x, e.pos.z, [])) { if (o === e || !inside(o)) continue; const d = dist(o.pos, e.pos); if (d < bd) { bd = d; n = o; } }
      if (n) { this.chaining = true; if (Math.random() < 0.15) g.lightning([v3(e.pos.x, 0.8, e.pos.z), v3(n.pos.x, 0.8, n.pos.z)], 0x7a40ff); g.hitEnemy(n, Math.min(-e.hp, n.maxHp), 'power'); this.chaining = false; }
    }
    if (source === 'turret' && by?.type === 'pulse' && this.has('prisma:refraccion')) {
      const l = []; for (const o of g.near(e.pos.x, e.pos.z, [])) if (o !== e && inside(o) && l.length < 2 && dist(o.pos, e.pos) < 2.6) l.push(o);
      this.chaining = true; for (const o of l) { if (Math.random() < 0.12) g.lightning([v3(e.pos.x, 0.6, e.pos.z), v3(o.pos.x, 0.6, o.pos.z)], 0xe8f1ff); g.hitEnemy(o, dealt * 0.35, 'power'); } this.chaining = false;
    }
  }
  jaws(pos) {
    const g = this.g; if (Math.abs(pos.x - g.camTarget.x) > 16 || this.jawN > 5) return; this.jawN++;
    const o = new THREE.Group(), up = new THREE.Group(), dn = new THREE.Group(); for (let i = 0; i < 5; i++) for (const h of [up, dn]) { const a = (i - 2) * 0.5, m = new THREE.Mesh(CONE, V.mat(0xf6ead0, 0x6a3a20)); m.scale.set(0.1, 0.42, 0.1); m.position.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5 - 0.3); if (h === up) m.rotation.x = Math.PI; h.add(m); }
    const x = pos.x, z = pos.z; o.add(up, dn); o.position.set(x, 0.2, z); g.scene.add(o);
    g.hz.custom(h => { const k = Math.min(1, h.t / 0.13); up.position.y = 1.5 - k * 0.75; dn.position.y = -0.2 + k * 0.1; if (k >= 1 && !h.b) { h.b = true; g.burst(x, 0.5, z, 0xff5a2a, 5, 2.5); } if (h.t > 0.32) h.done = true; }, [o], () => { this.jawN--; });
  }
  kill(e, source) {
    const g = this.g; if (!this.live() || source === 'self' || source === 'god') return; this.kills++;
    if (e.champ) { const gain = Math.round(M.waveIncome(g.save.wave + 1, g.save) * 0.5); g.save.scrap += gain; g.floatText(`+${fmt(gain)}`, e.pos.x, 2.4, e.pos.z, 'scrap'); g.cinematic({ title: `${e.champ.toUpperCase()} HA CAÍDO`, sub: 'Media oleada de chatarra por su cabeza.', kind: 'win', secs: 1.8 }); }
    if (source !== 'power' && this.spores < 6 && this.has('plaga:esporas') && Math.random() < 0.1) { this.spores++; const at = { x: e.pos.x, z: e.pos.z }; g.after(0.35, () => { this.spores--; if (!this.live()) return; g.explosionFx(at.x, at.z, 1.1, 0xb0ff40, 0.4); this.burstAt(at, 2.2, 0.3, 0.001, { size: 0 }); }); }
    // Every so much of the wave killed.
    const every = (id, share, fn) => { if (!this.has(id)) return; const m = this.marks[id] || 0; if (this.kills >= (m + 1) * Math.max(6, this.total * share)) { this.marks[id] = m + 1; this.casting = id; if (fn() !== false) this.flare(id); } };
    every('devoraluz:nova', 0.125, () => { const s = this.crowd(); if (!s) return false; this.thread(s, 0xffb060); W.implode(g, s.x, s.z, { color: 0xffd090, secs: 0.6, radius: 4, n: 90 }); g.after(0.6, () => { if (!this.live()) return; W.sunburst(g, s.x, s.z, { color: 0xffc070, size: 12, secs: 0.9 }); this.burstAt(s, 5, 0.35, 0.01, { c: 0xffc070, size: 2.6 }); g.addShake(0.4); }); });
    every('nigromante:levantaos', 0.04, () => {
      // Most fall at the doors, outside the floor: they get up on the inner side of the one they were coming through.
      let x = Math.round(e.pos.x), z = Math.round(e.pos.z); if (!g.walkable(x, z) && e.entry) { x = e.entry.x - e.entry.nx * 2; z = e.entry.z - e.entry.nz * 2; } this.risen = (this.risen || []).filter(a => g.allies.includes(a)); if (this.risen.length >= 10 || !g.walkable(x, z)) return false; const a = g.spawnAlly(x, z, this.marine()); this.risen.push(a); a.mesh.traverse(o => { if (o.isMesh) o.material = V.mat(0x3a8a5a, 0x1a5a34); }); g.burst(x, 0.6, z, 0x6dff9c, 16, 2); });
    every('nigromante:almas', 0.08, () => { const s = this.wrecks()[0]; if (!s) return false; this.thread(s, 0x6dff9c); return this.raise(s, 0.5); });
    every('nigromante:cosecha', 0.05, () => { if (g.coreHp >= g.coreMax) return false; g.healCore(g.coreMax * 0.025); g.burst(0, 1.8, 0, 0x6dff9c, 14, 2.5); g.floatText('+2,5 % reactor', 0, 2.8, 0, 'shard'); });
  }
  // A blow on something of yours (turret, barricade or robot): false = it never happened.
  blow(o, dmg) {
    const g = this.g; if (o.burrowT > 0) return false; if (!this.live()) return true; o.hurtAt = g.waveT; const x = o.x ?? o.pos.x, z = o.z ?? o.pos.z;
    if (o.type !== 'wall' && this.has('primigenio:desfase') && Math.random() < 0.125) { if (Math.random() < 0.3) g.burst(x, 0.8, z, 0x9a6aff, 4, 1.5); return false; }
    if (o.type !== 'wall' && o.x !== undefined && this.has('tahur:farol') && Math.random() < 1 / 9) { if (Math.random() < 0.3) g.floatText('FAROL', x, 1.6, z, 'shard'); return false; }
    if (o.x === undefined || o.type === 'wall') return true; // from here on, turrets only
    if (this.has('prisma:espejo') && (o.thornAt || 0) < g.waveT) { o.thornAt = g.waveT + 0.25; let n = null, bd = 3.5; for (const e of g.near(x, z, [])) { if (!inside(e)) continue; const d = dist(e.pos, o); if (d < bd) { bd = d; n = e; } } if (n) { if (Math.random() < 0.3) g.lightning([v3(x, 0.8, z), v3(n.pos.x, 0.6, n.pos.z)], 0xe8f1ff); this.hurt(n, 0.05, 0.0004); } }
    if (this.has('tirano:madriguera') && !this.burrowed.has(o) && o.hp > 0 && o.hp - dmg < o.maxHp * 0.15) { this.burrowed.add(o); o.burrowT = 5; o.hp = Math.max(o.hp, o.maxHp * 0.1); g.debris(x, 0.2, z, 0x6a5a4a, 8, 3); this.flare('tirano:madriguera'); return false; }
    return true;
  }
  // A piece has just fallen.
  lost(s) {
    const g = this.g; if (!this.live()) return; this.lostLog.push({ s, t: g.waveT }); if (this.lostLog.length > 400) this.lostLog.shift();
    if (s.type === 'wall') { if (this.has('arquitecta:muros') && !this.raised.has(s)) { this.raised.add(s); g.hz.custom(h => { if (h.t > 15) { h.done = true; this.raised.delete(s); if (this.live()) this.raise(s, 0.6, 0x9fe8ff); } }); } return; }
    if (this.has('tragamundos:digestion') && this.eatenK < 0.4) { this.eatenK = Math.min(0.4, this.eatenK + 0.02); this.flare('tragamundos:digestion'); }
    if (this.has('hidra:relevo')) { const l = this.guns().filter(o => o !== s).sort((a, b) => dist(a, s) - dist(b, s)).slice(0, 2); for (const o of l) { o.hp = o.maxHp; o.hydraT = 10; g.burst(o.x, 1, o.z, 0x6dffb0, 12, 2.5); g.ringFx(o.x, 0.2, o.z, 0x6dffb0, 1.6, 0.5); } if (l.length) this.flare('hidra:relevo'); }
    if (this.has('madre:muda') && this.molts < 8 && !this.raised.has(s)) {
      this.molts++; this.raised.add(s); this.flare('madre:muda'); const c = new THREE.Mesh(BALL, V.mat(0xff9ade, 0xa03a80)); c.position.set(s.x, 0.5, s.z); c.scale.setScalar(0.05); g.scene.add(c);
      g.hz.custom(h => { const k = Math.min(1, h.t / 1.2); c.scale.set(0.42 * k, (0.6 + Math.sin(h.t * (3 + h.t)) * 0.04) * k, 0.42 * k); if (!s.dead || h.t > 10) { h.done = true; if (this.live()) this.raise(s, 0.6, 0xff6fd8); } }, [c]);
    }
  }
  // A robot is about to fall: true = it gets up again.
  robotDown(r) {
    const g = this.g; if (!this.live() || !this.has('peregrino:aliento') || this.raised.has(r)) return false;
    this.raised.add(r); r.hp = r.maxHp * 0.5; r.stunT = 1; g.ringFx(r.pos.x, 0.3, r.pos.z, 0xffc860, 2, 0.6); g.burst(r.pos.x, 1, r.pos.z, 0xffc860, 20, 3); this.flare('peregrino:aliento'); return true;
  }
  hatchDown(h) {
    const g = this.g; if (!this.live()) return; const x = h.cx, z = h.cz;
    if (this.has('ariete:derrumbe')) { W.shockwave(g, x, z, { color: 0xff7a2a, radius: 7, secs: 0.7, push: 3, stun: 1.2 }); g.explosionFx(x, z, 3, 0xff7a2a, 0.6); for (const e of [...g.enemies]) if (e.hp > 0 && Math.hypot(e.pos.x - x, e.pos.z - z) < 6.5) this.hurt(e, 0.35, 0.004); this.flare('ariete:derrumbe'); }
    if (this.has('tragamundos:tentaculos')) this.tentacle(x - h.def.nx * 1.4, z - h.def.nz * 1.4);
  }
  tentacle(x, z) {
    const g = this.g, at = { x, z }, segs = [], o = new THREE.Group(); let par = o; this.flare('tragamundos:tentaculos');
    for (let i = 0; i < 7; i++) { const s = V.pivot(par, 0, i ? 0.55 : 0, 0), w = 0.46 - i * 0.05; V.box(s, w, 0.6, w, 0, 0.28, 0, i % 2 ? 0x5a2030 : 0x4a1a28); V.box(s, 0.1, 0.12, w + 0.04, 0, 0.3, 0, 0xff6a2a, 0xb03a00); segs.push(s); par = s; }
    o.position.set(x, 0, z); g.scene.add(o);
    g.hz.custom((q, dt) => {
      o.scale.setScalar(Math.max(0.01, Math.min(1, q.t * 2) * Math.min(1, (25 - q.t) * 2))); q.k = (q.k ?? 1) - dt; const w = q.k < 0.35 ? Math.sin((0.35 - q.k) / 0.35 * Math.PI) : 0;
      segs.forEach((s, i) => { s.rotation.x = Math.sin(q.t * 2 + i * 0.6) * 0.14 + w * 0.28; s.rotation.z = Math.cos(q.t * 1.6 + i * 0.5) * 0.14; });
      let near = null, bd = 3.6; for (const e of this.foes()) { const d = dist(e.pos, at); if (d < bd) { bd = d; near = e; } } if (near) o.rotation.y = Math.atan2(near.pos.x - x, near.pos.z - z);
      if (q.k <= 0) { q.k = 1.4; if (near) { this.burstAt(at, 3.4, 0.16, 0.002, { size: 0 }); g.ringFx(x, 0.15, z, 0xff5a2a, 3.2, 0.3); g.debris(x, 0.2, z, 0x4a5566, 5, 4); } } if (q.t > 25) q.done = true;
    }, [o]);
  }
  // The reactor is about to fall: true = it does not.
  saveCore() {
    const g = this.g; if (!this.has('leviatan:latido') || this.beat) return false; this.beat = true; g.coreHp = g.coreMax * 0.25; this.flare('leviatan:latido'); W.impact(g, '#c0e0ff');
    for (const r of [26, 16, 8]) W.shockwave(g, 0, 0, { color: 0x3a8aff, radius: r, secs: 0.6 + r * 0.04, push: r > 20 ? 6 : 0, stun: r > 20 ? 2.5 : 0 }); for (const e of this.foes()) if (Math.hypot(e.pos.x, e.pos.z) < 14) this.hurt(e, 0.5, 0.01);
    g.slowmo(0.2, 1.4); g.addShake(1.4); g.sound.boom(); g.cinematic({ eyebrow: 'SEGUNDO LATIDO', title: 'EL REACTOR AGUANTA', sub: 'Solo una vez por oleada. La próxima no hay red.', kind: 'win', secs: 2.2 }); return true;
  }
  playerDown() {
    const g = this.g; if (this.pact?.flag !== 'prey' || !this.live()) return; g.hurtCore(g.coreMax * 0.12 * M.coreRampK(M.effWave(g.save, g.save.wave + 1)));
    g.banner('TE HAN CAZADO', 'El pacto se cobra un 12 % del reactor.', 'bad'); W.shockwave(g, 0, 0, { color: 0xff4a6a, radius: 8, secs: 0.8 });
  }
  swallow() { return this.has('fauces:tragabalas') && Math.random() < 1 / 3; }
  // What the HUD strip shows: each power, how full its clock is (0-1; null without one) and whether it has just gone off.
  strip() { return [...this.on].map(id => ({ id, def: M.powerDef(id), color: hex(BOSS_COLOR[id.split(':')[0]] || 0xffffff), k: CLOCK[id] && this.clocks[id] !== undefined ? Math.max(0, Math.min(1, 1 - this.clocks[id] / CLOCK[id][0])) : null, lit: Boolean(this.lit?.[id]), extra: this.extra === id })); }
}
