// ANIQUILACIÓN PLANETARIA: the nuclear missile, from the silo to the mushroom. The rocket stands in its silo while it is made, climbs on its own fire, crosses the sky
// (or the space between two worlds) and falls; what it leaves is a fireball that rises on a stem, with the shock running over the ground. Only for the eyes: the rules
// decide when it lands and who is hurt. `w` is the game in orbital.js.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';
import { noise } from './orbital-world.js';
import { CRACK } from './orbital-break.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => k * k * (3 - 2 * k), rand = (a, b) => a + Math.random() * (b - a), UP = V3(0, 1, 0), LAST = 20;
const VERT = 'attribute vec4 a, c; varying vec2 u; varying vec4 vC; varying float vA; void main(){ u = position.xy; vC = c; float q = fract(c.w * 7.31) * 6.283, k = cos(q), n = sin(q); vA = q; vec4 p = modelViewMatrix * vec4(a.xyz, 1.0); p.xy += position.xy * a.w; gl_Position = projectionMatrix * p; }';
// One puff: ragged edges, lit as the ball it stands for, and glowing from inside while it is hot.
const FRAG = `varying vec2 u; varying vec4 vC; varying float vA; uniform sampler2D nz; uniform vec3 sun, dust; uniform float roll;
  void main(){ float r2 = dot(u, u); if (r2 > 1.0) discard; float r = sqrt(r2), q = cos(vA), s = sin(vA); vec2 w = vec2(q * u.x - s * u.y, s * u.x + q * u.y) * 0.2 + vC.w * 3.7; vec4 n = texture2D(nz, w + roll * 0.012), m = texture2D(nz, w * 2.3 - roll * 0.02);
    float k = n.r * 0.62 + m.r * 0.38, al = smoothstep(0.1, 0.62, (1.0 - r) * 0.95 + (k - 0.5) * 1.05) * vC.z * smoothstep(1.0, 0.72, r); if (al < 0.01) discard; vec3 N = normalize(vec3(u + (vec2(n.a, m.a) - 0.5) * 0.9, sqrt(max(0.0, 1.0 - r2)) + 0.25)); float day = 0.34 + 0.8 * max(0.0, dot(N, sun));
    vec3 smoke = mix(vec3(0.045, 0.038, 0.035), dust, 0.25 + 0.75 * smoothstep(0.3, 0.75, k)) * day * vC.y; float hot = clamp(vC.x * 1.55 - k * 0.75 - r * 0.25, 0.0, 1.0);
    vec3 fire = mix(vec3(1.1, 0.13, 0.01), vec3(3.4, 1.5, 0.4), smoothstep(0.1, 0.65, hot)); fire = mix(fire, vec3(5.2, 4.2, 2.9), smoothstep(0.62, 1.0, hot)); gl_FragColor = vec4(mix(smoke, fire, smoothstep(0.0, 0.35, hot)) * al, al); }`;

// The mushroom of a blast of radius r on the ground of a world, or of whatever falls from the sky.
// It is made of hundreds of puffs that turn over in the head and climb by the stem, drawn from the farthest to the nearest.
class Mushroom {
  constructor(w, b, p, r, dust, last = LAST) {
    this.last = last; this.b = b; this.r = r; this.t = 0; this.roll = 0; this.up = p.clone().normalize(); this.p = p.clone(); this.g = new THREE.Group(); this.g.position.copy(p); this.g.quaternion.setFromUnitVectors(UP, this.up); this.dust = dust; const rich = w.fx.max > 2000 ? 1 : 0.5, l = this.l = [];
    for (let i = 0; i < 210 * rich; i++) l.push({ k: 0, a: Math.random() * 6.283, f: Math.random() * 6.283, u: Math.sqrt(rand(0.3, 1)), s: rand(0.24, 0.4) / Math.sqrt(rich) }); for (let i = 0; i < 100 * rich; i++) l.push({ k: 1, a: Math.random() * 6.283, y: Math.random(), u: Math.sqrt(rand(0.25, 1)), s: rand(0.8, 1.2) / Math.sqrt(rich) }); for (let i = 0; i < 70 * rich; i++) l.push({ k: 2, a: i / 70 / rich * 6.283 + rand(-0.1, 0.1), u: rand(0.72, 1), s: rand(0.13, 0.22) / Math.sqrt(rich) }); for (const q of l) { q.sd = Math.random(); q.p = V3(); }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = l.length; [this.A, this.C] = ['a', 'c'].map(n => { const q = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { nz: { value: noise() }, roll: { value: 0 }, sun: { value: V3(0, 1, 0) }, dust: { value: new THREE.Color(dust).lerp(new THREE.Color(0xa89c90), 0.6) } }, vertexShader: VERT, fragmentShader: FRAG }));
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); f = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float f; uniform float k; void main(){ float r = 1.0 - clamp(f, 0.0, 1.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.68) * r * r * r * k, 1.0); }' }));
    for (const m of [this.mesh, this.dome]) { m.frustumCulled = false; m.renderOrder = 7; this.g.add(m); } w.fx.group.add(this.g);
  }
  tick(w, dt) {
    const t = this.t += dt, r = this.r, fx = w.fx, up = this.up, rich = fx.max > 2000 ? 1 : 0.45, H = r * (0.12 + 1.2 * (1 - Math.exp(-t * 0.34))), A = r * (0.3 + 0.58 * (1 - Math.exp(-t * 0.5))), heat = Math.exp(-t * 0.3), fade = clamp((this.last - t) / (this.last * 0.35), 0, 1) * clamp(t * 14, 0, 1), U = this.mesh.material.uniforms; this.roll += dt * (0.25 + 1.5 * Math.exp(-t * 0.3)); U.roll.value = this.roll; U.sun.value.copy(w.sunNow || UP).transformDirection(w.cam.matrixWorldInverse);
    const iq = this.g.quaternion.clone().invert(), eye = w.cam.position.clone().sub(w.sky).sub(this.p).applyQuaternion(iq), sun = V3().copy(w.sunNow || UP).applyQuaternion(iq), look = V3(0, 0, -1).applyQuaternion(w.cam.quaternion).applyQuaternion(iq), wide = 1 + 0.35 * clamp((t - 8) / 10, 0, 1);
    for (const q of this.l) {
      const c = Math.cos(q.a), s = Math.sin(q.a); let x, y, z; q.al = fade;
      if (q.k === 0) { const f = q.f - this.roll, m = 0.47 * q.u, d = 0.5 + m * Math.cos(f); x = d * A * wide; y = H + m * Math.sin(f) * A * 0.92; z = q.s * A; q.h = heat * (1.25 - 0.45 * q.u + 0.3 * clamp(-Math.sin(f) - Math.cos(f) * 0.4, 0, 1)); q.l = 0.72 + 0.42 * Math.sin(f); }
      else if (q.k === 1) { const e = (q.y + this.roll * 0.13) % 1, a = 1 - e; x = A * (0.13 + 0.42 * a ** 6 + 0.16 * e ** 5) * q.u; y = H * e * 0.98; z = A * q.s * (0.17 + 0.12 * a ** 3); q.h = heat * (0.75 + 0.4 * e) * (1.3 - 0.5 * q.u); q.l = 0.6 + 0.3 * e; q.al *= clamp(e * 9, 0, 1) * clamp(a * 7, 0, 1) * clamp(t * 1.6 - 0.2, 0, 1); }
      else { const D = r * (0.3 + 0.95 * (1 - Math.exp(-t * 0.8))) * q.u; x = D; y = r * 0.06 + q.s * r * 0.35; z = q.s * r * (0.6 + 0.8 * (1 - Math.exp(-t * 0.5))); q.h = heat * 0.75 * Math.exp(-t * 0.5); q.l = 0.72; q.al *= 0.85 * clamp((11 - t) / 5, 0, 1); y -= (D * D) / (2 * this.p.length()); }
      q.p.set(c * x, y, s * x); q.z = z; q.l *= 0.75 + 0.5 * clamp((c * sun.x + s * sun.z) * 0.6 + sun.y * 0.4, -0.5, 1); q.far = (q.p.x - eye.x) * look.x + (q.p.y - eye.y) * look.y + (q.p.z - eye.z) * look.z;
    }
    this.l.sort((a, b) => b.far - a.far); const Q = this.A.array, C = this.C.array; this.l.forEach((q, i) => { i *= 4; Q[i] = q.p.x; Q[i + 1] = q.p.y; Q[i + 2] = q.p.z; Q[i + 3] = q.z; C[i] = q.h; C[i + 1] = q.l * 1.5; C[i + 2] = q.al; C[i + 3] = q.sd; }); this.A.needsUpdate = this.C.needsUpdate = true;
    const D = r * (0.35 + 1.9 * (1 - Math.exp(-t * 1.5))); this.dome.visible = t < 2.4; this.dome.scale.setScalar(D); this.dome.material.uniforms.k.value = 1.2 * Math.exp(-t * 2); if (heat > 0.05) fx.dot(this.p.clone().addScaledVector(up, H * 0.8), A * 2.6, 0xff7a28, 0.9 * heat * heat);
    // Dust along the foot of the shock.
    const a0 = V3().crossVectors(up, Math.abs(up.y) < 0.9 ? UP : V3(1, 0, 0)).normalize(), a1 = V3().crossVectors(up, a0), R = this.p.length(), foot = (a, d) => { const q = this.p.clone().addScaledVector(a0, Math.cos(a) * d).addScaledVector(a1, Math.sin(a) * d); return q.setLength(R + 0.3); };
    if (t < 2.6) for (let i = 0; i < 90 * dt * 10 * rich * Math.exp(-t * 0.7); i++) { const a = Math.random() * 6.283, d = Math.min(D, r * 1.9), q = foot(a, d * rand(0.9, 1)), o = q.clone().sub(this.p).normalize(); fx.add(q, i % 5 ? this.dust : 0xffa050, rand(1.6, 3), { v: o.multiplyScalar(r * 0.35).addScaledVector(up, r * 0.1), up, drag: 1.1, s0: r * 0.05, s1: r * rand(0.14, 0.24), k: i % 5 ? 0.5 : 1.4, solid: i % 5 ? 0.9 : 0.2, kind: 1 }); }
    return t < this.last;
  }
  drop() { this.g.removeFromParent(); for (const m of [this.mesh, this.dome]) { m.geometry.dispose(); m.material.dispose(); } }
}

export class Nukes {
  constructor(w, orbit) { this.w = w; this.orbit = orbit; this.puffs = new Map(); this.clouds = []; this.follow = null; this.seen = new Map(); this.flung = []; }
  // A world has broken with somebody on it: when the wave gets there it tears them off the ground and throws them, turning and in flames, into the dark.
  fling(k, big, at, d, c, n) { if (this.flung.length > 260) return; const up = at.clone().normalize(), out = up.clone().multiplyScalar(rand(0.7, 1.3)).add(V3().randomDirection().multiplyScalar(0.4)).addScaledVector(n, rand(0.1, 0.5)); this.flung.push({ k, big, p: at.clone(), up, d: d.clone(), c, ax: V3().randomDirection(), w: rand(1.5, 5), v: out.multiplyScalar(rand(5, 13)), t: -Math.acos(clamp(up.dot(n), -1, 1)) / 3 * CRACK - 0.05, b: this.w.view.b, e: 0 }); }
  thrown(put, dt) {
    const w = this.w, fx = w.fx; this.flung = this.flung.filter(q => (q.t += dt) < 7 && q.b === w.view.b && !w.view.sys); for (const q of this.flung) { if (q.t > 0) { if (!q.lit) { q.lit = true; fx.fire(q.p, q.up, 0.9 * q.big, 4); fx.sparks(q.p, q.up, 0xffb060, 5, 5, 0.9); } q.p.addScaledVector(q.v, dt); q.up.applyAxisAngle(q.ax, q.w * dt); q.d.applyAxisAngle(q.ax, q.w * dt); q.e += dt; if (q.e > 0.09) { q.e = 0; fx.add(q.p.clone(), Math.random() < 0.6 ? 0xff7a28 : 0x2a201c, rand(0.7, 1.5), { v: q.v.clone().multiplyScalar(0.3), drag: 0.4, s0: 0.3 * q.big, s1: 0.8 * q.big, k: 0.9, solid: 0.4, kind: 1 }); } } const s = q.big * clamp((7 - q.t) / 2.5, 0, 1); put(q.k, false, q.p, q.up, q.d, s, s, 0, q.c, q.t > 0 ? 0.95 : 0.1, 0, 0); }
  }
  // Where a missile is at k (0 to 1), from the middle of the world in view. On its own world it goes round it; to another, it climbs, crosses and falls straight.
  path(m, k, out = V3()) {
    const w = this.w, S = w.S, Ra = S.bodies[m.from].R, Rb = S.bodies[m.b].R, e = 0.32 * k + 0.68 * k * k;
    if (m.from === m.b) { const n = V3(m.fx, m.fy, m.fz).normalize(), t = V3(m.x, m.y, m.z).normalize(), a = Math.acos(clamp(n.dot(t), -1, 1)), s = soft(e), h = clamp(16 + a * Ra * 0.3, 18, 24 + Ra * 0.55) * Math.min(1, 1.3 * Math.sin(Math.PI * e)); if (a > 1e-3) { const q = Math.sin(a); out.copy(n).multiplyScalar(Math.sin((1 - s) * a) / q).addScaledVector(t, Math.sin(s * a) / q).normalize(); } else out.copy(t); return w.at(m.b, out, Ra + 1.2 + h, out); }
    const A = w.at(m.from, V3(m.fx, m.fy, m.fz), Ra + 1.2), B = w.at(m.b, V3(m.x, m.y, m.z), Rb + 0.4), a = w.place(m.from, V3()), b = w.place(m.b, V3()), n = A.clone().sub(a).normalize(), t = B.clone().sub(b).normalize(), L = A.distanceTo(B), z = 1 - e;
    out.set(0, 0, 0).addScaledVector(A, z * z * z + 3 * z * z * e).addScaledVector(n, 3 * z * z * e * Math.min(L * 0.6, Ra * 1.8 + 26)).addScaledVector(B, e * e * e + 3 * z * e * e).addScaledVector(t, 3 * z * e * e * Math.min(L * 0.6, Rb * 1.8 + 26));
    for (const [c, r] of [[a, Ra + 1], [b, Rb + 0.3]]) { const d = out.distanceTo(c); if (d < r) out.sub(c).multiplyScalar(r / Math.max(0.01, d)).add(c); } return out;
  }
  how(m) { return clamp(1 - (m.t - (this.w.alpha ?? 1) * O.TICK) / m.T, 0, 1); }
  // put: how the game draws a piece (see draw in orbital.js).
  draw(put, colour, dt) {
    this.thrown(put, dt);
    const w = this.w, S = w.S, fx = w.fx, sys = w.view.sys, eye = w.cam.position.clone().sub(w.sky), p = V3(), q = V3(), d = V3(), side = V3(), live = new Set();
    // The one that stands in its silo: whole when it is ready, half drawn while it is made.
    for (const e of S.ents) { if (e.k !== 'silo' || e.b !== w.view.b || e.pg < 1 || e.hp <= 0 || !w.see(e)) continue; const st = w.pose.get(e.i); if (!st?.at) continue; const n = st.at.clone().normalize(), k = e.am > 0 ? 1 : clamp((e.ap || 0) / O.BUILDS.silo.ammo[1], 0, 0.99); if (k < 0.02) continue; put('cohete', false, st.at.clone().addScaledVector(n, 0.42), n, st.d, 1, 1, 0, colour(e), 0.05, 0, 0, 0, k); }
    for (const m of S.trans) {
      if (m.k !== 'nova') continue; const id = m.i ?? m; live.add(id); const k = this.how(m), age = k * m.T; this.path(m, k, p); this.path(m, Math.min(1, k + 0.006), q); d.copy(q).sub(p); if (d.lengthSq() < 1e-9) d.copy(p); d.normalize(); this.seen.set(id, { p: p.clone(), d: d.clone() }); side.set(d.y, d.z, d.x).cross(d).normalize();
      const far = p.distanceTo(eye), s = sys ? Math.max(1.6, far * 0.02) : clamp(far * 0.02, 1.25, 4), tail = p.clone().addScaledVector(d, -0.2 * s), L = (4.5 + Math.random()) * s; put('cohete', false, p, d, side, s, s, 0, O.COLORS[O.sideOf(S, m.s).color], 0.12, 0, 0, 0, 1);
      fx.line(tail.clone().addScaledVector(d, -L), tail, 0.62 * s, 0xff6a1c, 2); fx.line(tail.clone().addScaledVector(d, -L * 0.55), tail, 0.4 * s, 0xffc060, 2.6); fx.line(tail.clone().addScaledVector(d, -L * 0.28), tail, 0.24 * s, 0xffffff, 3.4); fx.dot(tail, 2 * s, 0xffa040, 1.8);
      // The white trail it leaves behind, step by step so that it has no gaps.
      const was = this.puffs.get(id); if (!sys && was) { const n = Math.min(14, Math.ceil(was.distanceTo(tail) / (0.7 * s))); for (let i = 0; i < n; i++) fx.add(was.clone().lerp(tail, (i + Math.random()) / n).addScaledVector(d, -L * 0.6), i % 3 ? 0xd8d4d0 : 0xb0a8a4, rand(2.6, 4.6), { v: V3().randomDirection().multiplyScalar(0.25 * s).addScaledVector(d, -0.5), s0: 0.32 * s, s1: rand(1, 1.6) * s, k: 0.42, solid: 0.75, kind: 1 }); } this.puffs.set(id, tail.clone());
      // It leaves the ground: fire and smoke all round the silo, and everybody feels it.
      if (age < 3.4 && w.view.b === m.from && !sys) { const g = w.at(m.from, V3(m.fx, m.fy, m.fz), S.bodies[m.from].R + Math.max(0, w.worlds[m.from].height(m.fx, m.fy, m.fz)) + 0.3), n = g.clone().normalize(), u = V3(n.y, n.z, n.x).cross(n).normalize(), v = V3().crossVectors(n, u), c = 1 - age / 3.4; for (let i = 0; i < dt * 70 * c; i++) { const a = Math.random() * 6.283, o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); fx.add(g.clone().addScaledVector(o, 0.8), i % 4 ? 0xcac4be : 0xff9a40, rand(1.6, 3), { v: o.multiplyScalar(rand(3, 6.5)).addScaledVector(n, rand(0.2, 1.1)), up: n, drag: 1.3, s0: 0.5, s1: rand(1.4, 2.6), k: i % 4 ? 0.55 : 1.3, solid: 0.8, kind: 1 }); } fx.dot(g, 6 * c, 0xffa850, 1.4 * c); w.shake = Math.max(w.shake, 0.3 * c * clamp(60 / w.view.d, 0.2, 1)); }
      // Falling: the air burns in front of it.
      if (k > 0.86) { const f = (k - 0.86) / 0.14; fx.dot(p.clone().addScaledVector(d, 1.6 * s), 3.2 * f * s, 0xffc890, 2.2 * f); fx.line(p.clone().addScaledVector(d, -13 * f * s), p.clone().addScaledVector(d, 1.8 * s), 1.1 * s, 0xff7a28, 1.5 * f); }
    }
    for (const id of this.puffs.keys()) if (!live.has(id)) { this.puffs.delete(id); this.seen.delete(id); }
  }
  // The blast. p: where, from the middle of the world in view.
  blast(b, p, r, dust, last) {
    const w = this.w, fx = w.fx, up = p.clone().normalize(), rich = fx.max > 2000 ? 1 : 0.45; if (this.clouds.length > 3) this.clouds.shift().drop(); this.clouds.push(new Mushroom(w, b, p, r, dust, last)); w.light.flash = Math.max(w.light.flash, 0.5); w.shake = Math.max(w.shake, 2.4);
    fx.flash(p, r * 3, 0xfff4e0, 0.32, 2.2); fx.flash(p.clone().addScaledVector(up, r * 0.25), r * 1.5, 0xffb060, 1.2, 1); fx.wave(p, r * 1.15, 0xfff0d0, 0.8, 4); fx.wave(p, r * 2, 0xffb070, 1.7, 2.6); fx.wave(p, r * 2.8, 0xffa060, 2.8, 1.2); fx.sparks(p, up, 0xffc070, Math.round(130 * rich), r * 1.4, 2.4); fx.scorch(p.clone().addScaledVector(up, -0.35), r * 1.15);
  }
  tick(dt) {
    const w = this.w; this.clouds = this.clouds.filter(q => { if (q.b === w.view.b && !w.view.sys && (!w.worlds[q.b].dead || q.last < LAST) && q.tick(w, dt)) return true; q.drop(); return false; });
    // From another world, or from the system view, a blast is a light that opens on the ground.
    this.lights = (this.lights || []).filter(q => (q.t += dt) < 3.5); for (const q of this.lights) { const p = w.at(q.b, V3(q.x, q.y, q.z), w.S.bodies[q.b].R + 1), k = q.t / 3.5; w.fx.dot(p, O.NOVA.r * (0.6 + 1.2 * k), 0xffb060, 2.6 * (1 - k)); w.fx.dot(p, O.NOVA.r * 0.6, 0xfff0d0, 3.4 * (1 - k) ** 2); }
  }
  // The camera behind the missile, for whoever asked for it. Returns which way is up, or nothing.
  camera(pos, at, dt) {
    const f = this.follow, w = this.w; if (!f) return null; const m = w.S.trans.find(q => q.k === 'nova' && q.i === f.i); if (!m) { if (f.hit) { this.follow = null; return null; } this.follow = null; return null; }
    const k = this.how(m), p = this.path(m, k), near = clamp((k - 0.75) / 0.25, 0, 1), out = p.clone().sub(w.place(k > 0.5 ? m.b : m.from, V3())).normalize(), aim = this.path(m, 1).sub(p), h = aim.addScaledVector(out, -aim.dot(out)); if (h.lengthSq() < 1e-4) h.set(out.y, out.z, out.x).cross(out); h.normalize(); f.d = f.d ? f.d.lerp(h, 1 - Math.exp(-dt * 2)).normalize() : h.clone(); const side = V3().crossVectors(out, f.d).normalize(); pos.copy(p).addScaledVector(f.d, -15 - 9 * near).addScaledVector(side, 13).addScaledVector(out, 8 + 12 * near).add(w.sky); at.copy(p).addScaledVector(f.d, 4 + 4 * near).addScaledVector(out, -1.5 - 5 * near).add(w.sky);
    // Just before it lands, the camera stays behind and up to see it all.
    if (m.t < 1.4) { this.follow = null; w.look(m.b, { x: m.x, y: m.y, z: m.z }, Math.min(O.NOVA.r * 4.4, 40 + w.S.bodies[m.b].R)); } return out;
  }
  clear() { for (const q of this.clouds) q.drop(); this.clouds = []; this.flung = []; this.puffs.clear(); }
}
