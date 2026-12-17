// DERIVA · the big moments. A small kit of effects for what should make you go «WOW»: milestone bosses (warning, entrance,
// phases, fury, death), ordinary bosses, irruptions, the breakaway and the hardest station events.
//   impact()      two frames of inverted, high-contrast picture (an «impact frame»); a softer flash if strong flashes are off.
//   shockwave()   a ring on the floor and a dome of light that expand; as the front passes it tilts what you built (visual) and,
//                 if asked, throws back and stuns the Vítreos it reaches (never bosses, never off the floor: only to walkable
//                 tiles, the same rule as El Peregrino's shock).
//   cracks()      glowing cracks that run over the floor (only over floor tiles) and cool down.
//   sunburst()    a burst of light rays that turns and fades.
//   implode()     a cloud of sparks sucked into one point (before a death or an entrance).
//   crystalRain() crystal shards that fall from the sky around a point and shatter.
//   blackout()    the station's power flickers (a dark veil over the picture, nothing in the game changes).
// Everything lives in the wave's hazards (g.hz): it pauses with the game, and everything it adds is removed and put back
// (tilts, veil, canvas filter) when it ends or the wave is cleared. Nothing here touches the save.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const additive = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const RING = new THREE.RingGeometry(0.82, 1, 96), DOME = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), DISC = new THREE.CircleGeometry(1, 48), SHARD = new THREE.OctahedronGeometry(1, 0), BAR = new THREE.BoxGeometry(1, 1, 1);
let RAYS = null;
function raysTex() {
  if (RAYS) return RAYS;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2 + Math.random() * 0.1, w = 0.02 + Math.random() * 0.05, l = 70 + Math.random() * 58; const gr = x.createLinearGradient(128, 128, 128 + Math.cos(a) * l, 128 + Math.sin(a) * l); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a - w) * l, 128 + Math.sin(a - w) * l); x.lineTo(128 + Math.cos(a + w) * l, 128 + Math.sin(a + w) * l); x.closePath(); x.fill(); }
  RAYS = new THREE.CanvasTexture(c); RAYS.colorSpace = THREE.SRGBColorSpace; return RAYS;
}
// Strong flashes can be turned off in the pause menu (deriva:flash = soft).
export const strongFlashes = () => { try { return localStorage.getItem('deriva:flash') !== 'soft'; } catch { return true; } };
const live = g => g.phase === 'wave' || g.phase === 'build';

// ---------- Impact frame ----------
let impactToken = 0; // eslint-disable-line no-unused-vars
export function impact(g, color = '#ffffff') {
  const cv = g.canvas; if (!cv) return;
  if (!strongFlashes()) { g.flashScreen(color, 0.45); return; }
  impactToken++; impactAt = performance.now();
  cv.style.filter = 'invert(1) contrast(1.6) saturate(0)';
  g.flashScreen(color, 0.35);
}
let impactAt = 0;
// Called every frame by the engine: the impact frame is two steps and then always gone (no timers that a hidden tab could hold).
export function tickImpact(g) {
  if (!impactAt) return; const cv = g.canvas, dt = performance.now() - impactAt;
  if (dt > 150 || g.paused) { cv.style.filter = ''; impactAt = 0; } else if (dt > 55) cv.style.filter = 'brightness(2.4) contrast(1.8) saturate(0.3)';
}

// ---------- Shock wave ----------
// The rest pose of everything a wave tilts, shared by all the waves that tilt it at once (two overlapping waves must not take
// each other's mid-swing for the rest pose): the first one stores it, the last one to finish puts it back.
const REST = new WeakMap();
const holdRest = m => { let r = REST.get(m); if (!r) { r = { rx: m.rotation.x, rz: m.rotation.z, n: 0, a: new Map() }; REST.set(m, r); } r.n++; return r; };
const dropRest = (m, key) => { const r = REST.get(m); if (!r) return; r.a.delete(key); if (--r.n <= 0) { m.rotation.x = r.rx; m.rotation.z = r.rz; REST.delete(m); } };
const applyRest = m => { const r = REST.get(m); if (!r) return; let ax = 0, az = 0; for (const [x, z] of r.a.values()) { ax += x; az += z; } m.rotation.x = r.rx + ax; m.rotation.z = r.rz + az; };
export function shockwave(g, x, z, { color = 0xffffff, radius = 8, secs = 0.9, push = 0, stun = 0, tilt = true, height = 2.4 } = {}) {
  const ring = new THREE.Mesh(RING, additive(color, 0.95)), dome = new THREE.Mesh(DOME, additive(color, 0.4)), flash = new THREE.Mesh(DISC, additive(0xffffff, 0.8));
  ring.rotation.x = flash.rotation.x = -Math.PI / 2; ring.position.set(x, 0.12, z); flash.position.set(x, 0.1, z); dome.position.set(x, height / 2, z);
  for (const m of [ring, dome, flash]) { m.renderOrder = 7; g.scene.add(m); }
  const hit = new Set(), tilted = [], key = {};
  g.hz.custom((h, dt) => {
    const k = Math.min(1, h.t / secs), e = 1 - Math.pow(1 - k, 3), R = Math.max(0.1, radius * e);
    ring.scale.setScalar(R); ring.material.opacity = 0.95 * (1 - k);
    dome.scale.set(R, height * (1 - 0.6 * k), R); dome.material.opacity = 0.4 * (1 - k) * (1 - k);
    flash.scale.setScalar(Math.max(0.1, R * 0.6)); flash.material.opacity = 0.5 * Math.max(0, 1 - k * 3);
    // What the front reaches: Vítreos thrown back and stunned (if asked); what you built leans away and swings back.
    if (push || stun) for (const en of g.enemies) {
      if (hit.has(en) || en.def.boss || en.spBoss || en.def.static || en.under || en.float || en.state !== 'inside') continue;
      const d = Math.hypot(en.pos.x - x, en.pos.z - z); if (d > R || d > radius) continue; hit.add(en);
      if (push) { const dx = (en.pos.x - x) / (d || 1), dz = (en.pos.z - z) / (d || 1), want = push * (1 - d / radius * 0.6); for (let s = want; s > 0.2; s -= 0.3) { const nx = en.pos.x + dx * s, nz = en.pos.z + dz * s; if (g.walkable(Math.round(nx), Math.round(nz))) { en.pos.x = nx; en.pos.z = nz; break; } } }
      if (stun) en.holdT = Math.max(en.holdT || 0, stun * (1 - d / radius * 0.5));
    }
    if (tilt) for (const s of g.structures) {
      if (s.dead || !s.mesh || hit.has(s)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d > R || d > radius) continue; hit.add(s);
      holdRest(s.mesh); tilted.push({ m: s.mesh, dx: (s.x - x) / (d || 1), dz: (s.z - z) / (d || 1), t0: h.t, amp: 0.32 * (1 - d / radius) + 0.05 });
    }
    for (const q of tilted) { const tt = h.t - q.t0, a = q.amp * Math.exp(-tt * 3.2) * Math.cos(tt * 14), r = REST.get(q.m); if (r) { r.a.set(key, [q.dz * a, -q.dx * a]); applyRest(q.m); } }
    if (k >= 1 && tilted.every(q => h.t - q.t0 > 1.4)) h.done = true;
  }, [ring, dome, flash], () => { for (const q of tilted) dropRest(q.m, key); });
}

// ---------- Cracks over the floor ----------
export function cracks(g, x, z, { color = 0xff7a2a, n = 7, len = 7, secs = 5 } = {}) {
  const grp = new THREE.Group(), segs = [];
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3), px = x, pz = z;
    for (let j = 0; j < len; j++) {
      a += rnd(-0.6, 0.6); const L = rnd(0.5, 1.1), nx = px + Math.sin(a) * L, nz = pz + Math.cos(a) * L;
      if (!g.floor.has(M.tileKey(Math.round(nx), Math.round(nz)))) break;
      const m = new THREE.Mesh(BAR, additive(color, 0)); m.position.set((px + nx) / 2, 0.035, (pz + nz) / 2); m.rotation.y = a; m.scale.set(0.07 + 0.05 * (1 - j / len), 0.02, L); grp.add(m);
      segs.push({ m, at: j * 0.05 + rnd(0, 0.06) }); px = nx; pz = nz;
    }
  }
  if (!segs.length) return;
  g.scene.add(grp);
  g.hz.custom((h) => {
    for (const s of segs) { const k = (h.t - s.at) / 0.25; s.m.material.opacity = k <= 0 ? 0 : Math.min(1, k) * Math.max(0, 1 - Math.max(0, h.t - 1) / (secs - 1)) * (0.75 + 0.25 * Math.sin(h.t * 9 + s.at * 30)); }
    if (h.t >= secs) h.done = true;
  }, [grp], () => grp.traverse(o => o.material?.dispose?.()));
}

// ---------- Burst of rays ----------
export function sunburst(g, x, z, { color = 0xfff0c0, size = 12, secs = 1.6, y = 2 } = {}) {
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTex(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  rays.position.set(x, y, z); glow.position.set(x, y, z); rays.renderOrder = glow.renderOrder = 9; g.scene.add(rays, glow);
  g.hz.custom((h) => {
    const k = Math.min(1, h.t / secs), e = 1 - Math.pow(1 - k, 2);
    rays.scale.setScalar(size * (0.3 + e)); rays.material.rotation = h.t * 0.6; rays.material.opacity = 0.85 * Math.min(1, h.t * 6) * (1 - k);
    glow.scale.setScalar(size * 0.32 * (0.4 + e * 0.6)); glow.material.rotation = -h.t * 0.9; glow.material.opacity = 0.7 * (1 - k) * (1 - k);
    if (k >= 1) h.done = true;
  }, [rays, glow], () => { rays.material.dispose(); glow.material.dispose(); });
}

// ---------- Sparks sucked in ----------
export function implode(g, x, z, { color = 0xffffff, secs = 1.6, radius = 7, n = 260, y = 1.2 } = {}) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), from = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, u = rnd(-0.3, 1), r = radius * rnd(0.5, 1); from.push([Math.cos(a) * r * Math.sqrt(1 - u * u), u * r * 0.6, Math.sin(a) * r * Math.sqrt(1 - u * u), rnd(0, 0.35)]); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 4, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.position.set(x, y, z); pts.frustumCulled = false; g.scene.add(pts);
  g.hz.custom((h) => {
    for (let i = 0; i < n; i++) { const [fx, fy, fz, d] = from[i], k = Math.max(0, Math.min(1, (h.t - d) / (secs - d))), e = k * k * k, sw = (1 - e) * 2.4 * k; const cs = Math.cos(sw), sn = Math.sin(sw); pos[i * 3] = (fx * cs - fz * sn) * (1 - e); pos[i * 3 + 1] = fy * (1 - e); pos[i * 3 + 2] = (fx * sn + fz * cs) * (1 - e); }
    geo.attributes.position.needsUpdate = true; pts.material.opacity = Math.min(1, h.t * 3);
    if (h.t >= secs) h.done = true;
  }, [pts], () => { geo.dispose(); pts.material.dispose(); });
}

// ---------- Crystal rain ----------
export function crystalRain(g, x, z, { color = 0x9ff6ff, radius = 10, n = 26, secs = 2.4 } = {}) {
  const grp = new THREE.Group(), drops = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
    if (!g.floor.has(M.tileKey(Math.round(tx), Math.round(tz)))) continue;
    const m = new THREE.Mesh(SHARD, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.7, flatShading: true })); const s = rnd(0.12, 0.3); m.scale.set(s, s * 2.6, s);
    m.position.set(tx + 3, 14 + rnd(0, 6), tz - 3); grp.add(m); drops.push({ m, tx, tz, at: rnd(0, secs * 0.7), dur: rnd(0.5, 0.8), y0: m.position.y, x0: m.position.x, z0: m.position.z, done: false });
  }
  if (!drops.length) return;
  g.scene.add(grp);
  g.hz.custom((h) => {
    for (const d of drops) {
      if (d.done) continue; const k = (h.t - d.at) / d.dur; if (k < 0) { d.m.visible = false; continue; } d.m.visible = true;
      if (k >= 1) { d.done = true; d.m.visible = false; g.burst(d.tx, 0.3, d.tz, color, 6, 2.2); g.burst(d.tx, 0.3, d.tz, 0xffffff, 2, 1.5); continue; }
      const e = k * k; d.m.position.set(d.x0 + (d.tx - d.x0) * e, d.y0 * (1 - e) + 0.3, d.z0 + (d.tz - d.z0) * e); d.m.rotation.y += 0.3;
    }
    if (drops.every(d => d.done)) h.done = true;
  }, [grp], () => grp.traverse(o => o.material?.dispose?.()));
}

// ---------- Power flicker ----------
export function blackout(g, { secs = 1.6, depth = 0.6, color = '0,0,0' } = {}) {
  let veil = g.stage.querySelector('.dv-veil'); if (!veil) { veil = document.createElement('div'); veil.className = 'dv-veil'; g.stage.querySelector('.dv-hud')?.before(veil) ?? g.stage.append(veil); }
  veil.style.background = `rgb(${color})`;
  g.hz.custom((h) => {
    const k = h.t / secs, on = Math.random() < 0.35 ? 1 : 0;
    veil.style.opacity = String(Math.max(0, (on ? depth : depth * 0.25) * (1 - k * k)));
    if (h.t >= secs) h.done = true;
  }, [], () => { veil.style.opacity = '0'; });
}

// A ripple through the sky (it reacts too) and a shower of shooting stars when it is a victory.
export function sky(g, win = false) { const f = g.spaceFx; if (!f) return; f.u.uRip.value.set(0, 0, f.t, 1); if (win) f.celebrate(); }

// ---------- The big moments, put together ----------
// A milestone boss is about to come in: the floor cracks and glows where it will appear, sparks are sucked in, power flickers.
export function bossOmen(g, x, z, color) {
  if (!live(g)) return;
  aperture(g,x,z,color,false);
  cracks(g, x, z, { color, n: 9, len: 8, secs: 5 }); implode(g, x, z, { color, secs: 3.4, radius: 8, y: 0.8 }); blackout(g, { secs: 3, depth: 0.45 });
}
export function bossArrive(g, x, z, color) {
  aperture(g,x,z,color,true);
  impact(g); shockwave(g, x, z, { color, radius: 11, secs: 1.1, push: 3, stun: 1.2 }); shockwave(g, x, z, { color: 0xffffff, radius: 6, secs: 0.6, tilt: false });
  sunburst(g, x, z, { color, size: 14, secs: 1.4 }); cracks(g, x, z, { color, n: 10, len: 9, secs: 6 }); sky(g);
}
export function bossPhase(g, x, z, color) {
  impact(g); shockwave(g, x, z, { color, radius: 9, secs: 0.9, push: 2.5, stun: 1 }); cracks(g, x, z, { color, n: 8, len: 7, secs: 4 }); blackout(g, { secs: 1.2, depth: 0.5 }); sky(g);
}
export function bossFury(g, x, z) { shockwave(g, x, z, { color: 0xff2020, radius: 10, secs: 1, push: 2, stun: 0.6 }); blackout(g, { secs: 1.6, depth: 0.5, color: '60,0,0' }); cracks(g, x, z, { color: 0xff2020, n: 8, len: 8, secs: 5 }); }
// The death: everything is sucked in, then it blows up and the blast knocks back every Vítreo near it.
export function bossDeathOmen(g, x, z, color) { implode(g, x, z, { color, secs: 1.7, radius: 9, n: 340 }); blackout(g, { secs: 1.7, depth: 0.35 }); }
export function bossDeath(g, x, z, color, big = true) {
  impact(g);
  shockwave(g, x, z, { color, radius: big ? 16 : 9, secs: big ? 1.4 : 1, push: big ? 5 : 3, stun: big ? 2.5 : 1.4 });
  if (big) { g.after(0.18, () => live(g) && shockwave(g, x, z, { color: 0xffffff, radius: 10, secs: 0.9, tilt: false })); g.after(0.4, () => live(g) && shockwave(g, x, z, { color, radius: 22, secs: 1.8, tilt: false })); }
  sunburst(g, x, z, { color, size: big ? 26 : 14, secs: big ? 2.2 : 1.4 }); cracks(g, x, z, { color, n: big ? 12 : 7, len: big ? 10 : 6, secs: 6 });
  if (big) crystalRain(g, x, z, { color, radius: 12, n: 34, secs: 2.6 });
  sky(g, big);
}

// Three broken rings collapse into the entry point, then rise around the boss.
// One instanced draw, no extra lights or full-screen passes.
function aperture(g,x,z,color,opening) {
  if (g.fxK<0.5 || !live(g)) return;
  const n=48, mesh=new THREE.InstancedMesh(BAR,additive(color),n);
  const matrix=new THREE.Matrix4(), scale=new THREE.Vector3();
  mesh.position.set(x,0,z);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.plain=true;
  mesh.count=0;
  g.scene.add(mesh);
  g.hz.custom(h=>{
    const f=Math.min(1,h.t/(opening?1.65:3.35));
    const k=opening?1-(1-f)**3:(1-f)**2;
    mesh.material.opacity=Math.min(1,f*9,(1-f)*4)*0.82;
    for (let i=0;i<n;i++) {
      const row=i>>4, major=i%4===0;
      const theta=(i%16)*Math.PI/8+(row===1?-1:1)*(f*2.7+row);
      const r=0.55+(2.2+row*0.68)*k;
      const height=opening?0.12+f*(row+1)*1.3:0.14+row*0.25*k;
      matrix.makeRotationY(theta).scale(scale.set(major?r*0.21:r*0.085,major?0.45:0.07,0.09));
      matrix.setPosition(Math.sin(theta)*r,height,Math.cos(theta)*r);
      mesh.setMatrixAt(i,matrix);
    }
    mesh.count=n;
    mesh.instanceMatrix.needsUpdate=true;
    if (f===1) h.done=true;
  },[mesh],()=>{ mesh.dispose(); mesh.material.dispose(); });
}
