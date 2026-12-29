// ANIQUILACIÓN PLANETARIA: the cloud of a nuclear blast, as a real volume. A ray goes through it for each point of the screen: a ball of fire that swells and lifts, turns
// over itself into a mushroom, sucks the ground up by its stem and leaves a skirt of dust running outwards. Soot outside, fire in the cracks, light from the sun.
// Everything is measured in radii of the blast. Only for the eyes.
import * as THREE from '../vendor/three.module.min.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, UP = V3(0, 1, 0);
// Cauliflower: balls packed side by side in three sizes (red) and a softer cloud (green). It repeats without a seam. Made once, a little under a tenth of a second.
let billows = null;
export function billow() {
  if (billows) return billows; const N = 48, d = new Uint8Array(N * N * N * 2), cells = [4, 8].map(n => { const p = new Float32Array(n * n * n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); return [n, p]; }), sum = new Float32Array(N * N * N), L = 6, lat = new Float32Array(L * L * L).map(() => Math.random());
  cells.forEach(([n, p], q) => { const k = [0.62, 0.38][q]; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * n, Y = y / N * n, Z = z / N * n, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z); let b = 9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) { const o = (((l + e + n) % n) * n + (j + c + n) % n) * n + (i + a + n) % n, u = i + a + p[o * 3] - X, v = j + c + p[o * 3 + 1] - Y, w = l + e + p[o * 3 + 2] - Z, r = u * u + v * v + w * w; if (r < b) b = r; } sum[(z * N + y) * N + x] += k * Math.max(0, 1 - b * 1.15); } });
  const s = t => t * t * (3 - 2 * t); for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * L, Y = y / N * L, Z = z / N * L, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z), u = s(X - i), v = s(Y - j), w = s(Z - l), g = (a, b, c) => lat[(((l + c) % L) * L + (j + b) % L) * L + (i + a) % L], m = (a, b, t) => a + (b - a) * t, o = (z * N + y) * N + x; d[o * 2] = clamp(sum[o], 0, 1) * 255; d[o * 2 + 1] = m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w) * 255; }
  const t = billows = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const FS = `precision highp sampler3D; varying vec3 vL; uniform sampler3D bl; uniform vec3 eye, sun, dust; uniform vec4 cap, stem, skirt, heat; uniform float P, roll, climb, fade, steps, day; uniform mat4 toClip; uniform vec3 seed;
  float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  // Distance to the bare shapes: the head (a ring with its middle filled, a ball at first), the stem and the skirt. w: which one is nearest.
  float shape(vec3 p, out float w){
    float rho = length(p.xz), y = p.y - cap.y; vec2 q = vec2(rho - cap.x, y); float a = length(q * vec2(1.0, 1.1)) - cap.z, b = length(vec2(rho * 0.86, (y - cap.z * 0.22) * 1.28)) - cap.w, d = smin(a, b, 0.14); w = 0.0;
    if (stem.x > 0.004) { float e = clamp(p.y / max(cap.y, 0.05), 0.0, 1.0), l = 1.0 - e; float r = stem.x * (0.62 + 1.5 * l * l * l * l * l + 0.75 * e * e * e * e), s = max(rho - r, p.y - cap.y); if (s < d) w = 1.0; d = smin(d, s, 0.1); }
    if (skirt.w > 0.01) { float g = length(p + vec3(0.0, P, 0.0)) - P, s = length(vec2((rho - skirt.x) * 0.62, max(0.0, g - 0.02) * 1.5)) - skirt.y; if (s < d) { d = s; w = 2.0; } } return d;
  }
  // The same with its billows. n: how far out of its ball each point is (0 in the cracks, 1 on top).
  float cloud(vec3 p, out float w, out float n, out float bare){
    bare = shape(p, w); n = 0.5; if (bare > 0.24) return bare - 0.12; float rho = max(length(p.xz), 1e-3); vec3 s; float big = 1.0;
    if (w < 0.5) { vec2 q = vec2(rho - cap.x, p.y - cap.y); float c = cos(roll), k = sin(roll); q = vec2(c * q.x - k * q.y, k * q.x + c * q.y); float o = 0.8 + rho * 0.35; s = vec3(p.x / rho * (o + q.x), q.y, p.z / rho * (o + q.x)) * 1.05; }
    else if (w < 1.5) { float t = p.y * 1.7 + climb; s = vec3(p.x * cos(t) - p.z * sin(t), p.y * 0.55 - climb, p.x * sin(t) + p.z * cos(t)) * vec3(1.9, 1.5, 1.9); big = 0.6; }
    else { s = (p - vec3(p.x, 0.0, p.z) / rho * skirt.x * 0.55) * 1.6; big = 0.62; }
    vec2 a = texture(bl, s + seed).rg, b = texture(bl, s * 2.3 - seed.zxy).rg; n = clamp((a.r * 0.68 + b.r * 0.4 - 0.32) * 1.9, 0.0, 1.0); return bare - (n - 0.45) * 0.4 * big * clamp(cap.w * 2.4, 0.35, 1.0) - (a.g - 0.5) * 0.12 + fade * (0.05 + 0.34 * (1.0 - n));
  }
  vec3 fire(float t){ return t < 0.34 ? mix(vec3(0.0), vec3(1.5, 0.16, 0.012), t / 0.34) : t < 0.7 ? mix(vec3(1.5, 0.16, 0.012), vec3(5.0, 1.55, 0.26), (t - 0.34) / 0.36) : mix(vec3(5.0, 1.55, 0.26), vec3(13.0, 9.2, 5.2), min(1.0, (t - 0.7) / 0.45)); }
  void main(){
    vec3 rd = normalize(vL - eye), inv = 1.0 / rd; float wide = max(skirt.w > 0.01 ? skirt.x + skirt.y * 1.7 + 0.5 : 0.0, cap.x + cap.z + 0.34), tall = cap.y + max(cap.z, cap.w) + 0.36; vec3 lo = (vec3(-wide, -1.6, -wide) - eye) * inv, hi = (vec3(wide, tall, wide) - eye) * inv, mn = min(lo, hi), mx = max(lo, hi); float t0 = max(0.0, max(mn.x, max(mn.y, mn.z))), t1 = min(mx.x, min(mx.y, mx.z)); if (t1 <= t0) discard;
    vec3 c = eye + vec3(0.0, P, 0.0); float bq = dot(c, rd), cq = dot(c, c) - P * P, h = bq * bq - cq; if (h > 0.0) { float g = -bq - sqrt(h); if (g > 0.0) t1 = min(t1, g); } if (t1 <= t0) discard;
    float least = min(wide * 2.0 + tall, t1 - t0) * 0.95 / steps, ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), t = t0 + least * ign, T = 1.0, first = -1.0, was = t, thin = min(least * 0.55, 0.06), go = thin; bool out1 = true; vec3 col = vec3(0.0), core = vec3(0.0, cap.y, 0.0);
    for (int i = 0; i < 96; i++) {
      if (t > t1 || T < 0.02 || float(i) > steps * 1.7) break; vec3 p = eye + rd * t; float w, n, bare, d = cloud(p, w, n, bare); if (d > 0.012) { was = t; out1 = true; t += max(least * 0.5, d * 0.75); continue; }
      if (out1) { out1 = false; float a0 = was, b0 = t; for (int j = 0; j < 3; j++) { float m = (a0 + b0) * 0.5; if (cloud(eye + rd * m, w, n, bare) > 0.012) a0 = m; else b0 = m; } t = b0 + thin * ign; p = eye + rd * t; d = cloud(p, w, n, bare); }
      float dens = smoothstep(0.012, -0.07, d) * (w > 1.5 ? skirt.w * 13.0 : 26.0) * (1.0 - fade * 0.75), a = 1.0 - exp(-dens * (go = w > 1.5 ? thin * 2.4 : thin)); if (first < 0.0 && a > 0.05) first = t;
      float w2, n2, b2, lit = w > 1.5 ? smoothstep(0.1, 0.8, n) : T < 0.25 ? 0.4 : smoothstep(-0.15, 0.04, cloud(p + sun * 0.13, w2, n2, b2)), up = clamp(0.5 + (p.y - cap.y) * 0.9, 0.0, 1.0); vec3 alb = w < 0.5 ? mix(vec3(0.05, 0.043, 0.04), dust, 0.25 + 0.25 * n) : w < 1.5 ? mix(vec3(0.06, 0.047, 0.038), dust, 0.5) : dust * 0.95;
      float hot = w < 0.5 ? heat.x * (1.42 - 1.55 * n) + heat.x * heat.x * smoothstep(0.02, -0.3, bare) * 0.6 - 0.2 * up * (1.0 - heat.x) + max(0.0, heat.x - 0.95) * 2.6 : w < 1.5 ? heat.y * (1.2 - 1.45 * n) * (0.45 + 0.75 * clamp(p.y / max(cap.y, 0.1), 0.0, 1.0)) : heat.z * (0.95 - 1.5 * n); vec3 dl = core - p; float glow = heat.w / (0.35 + dot(dl, dl) * 2.6);
      vec3 s = alb * (vec3(2.3, 2.05, 1.75) * lit * day * (0.12 + 0.88 * n) + vec3(0.36, 0.42, 0.56) * (0.12 + 0.88 * n) * (0.55 + 0.45 * up)) + alb * vec3(6.0, 1.75, 0.35) * glow * (1.15 - 0.75 * n) + fire(clamp(hot, 0.0, 1.2)); col += s * a * T; T *= 1.0 - a; t += go;
    }
    float al = 1.0 - T; if (al < 0.012) discard; if (first < 0.0) first = t0; vec4 q = toClip * vec4(eye + rd * first, 1.0); gl_FragDepth = clamp(q.z / q.w * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(40.0)), clamp(al, 0.0, 1.0));
  }`;
const box = new THREE.BoxGeometry(2, 1, 2);
export class Boom {
  // r: the radius of the blast. R: the one of the world. q: quality, -1 to 2. last: how long it is seen.
  constructor(p, r, R, dust, q, last) {
    this.t = 0; this.r = r; this.last = last; this.roll = 0; this.climb = 0; const dc = new THREE.Color(dust).lerp(new THREE.Color(0x4a413a), 0.62), lum = dc.r * 0.3 + dc.g * 0.6 + dc.b * 0.1; if (lum > 0.085) dc.multiplyScalar(0.085 / lum); this.m = new THREE.Matrix4(); this.mesh = new THREE.Mesh(box, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { bl: { value: billow() }, eye: { value: V3() }, sun: { value: V3() }, dust: { value: dc }, cap: { value: new THREE.Vector4() }, stem: { value: new THREE.Vector4() }, skirt: { value: new THREE.Vector4() }, heat: { value: new THREE.Vector4() }, P: { value: R / r }, roll: { value: 0 }, climb: { value: 0 }, fade: { value: 0 }, steps: { value: [16, 24, 34, 46][q + 1] || 38 }, day: { value: 1 }, toClip: { value: this.m }, seed: { value: V3(Math.random(), Math.random(), Math.random()) }, size: { value: V3(1, 1, 1) } },
      vertexShader: 'varying vec3 vL; uniform vec3 size; void main(){ vL = position * size + vec3(0.0, size.y * 0.5 - 1.6, 0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(vL, 1.0); }', fragmentShader: FS })); const g = this.g = new THREE.Group(); g.position.copy(p); g.quaternion.setFromUnitVectors(UP, p.clone().normalize()); g.scale.setScalar(r); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; g.add(this.mesh);
  }
  // cam: the camera, already where it will draw from. sun: the way to the star.
  tick(dt, cam, sun, up, real = 0) {
    const t = this.t += dt, U = this.mesh.material.uniforms; if (real > 0.034 && U.steps.value > 14) U.steps.value *= 0.96; const e = Math.exp, pop = 1 - e(-t * 5.5), rise = 1 - e(-Math.max(0, t - 0.55) * 0.3), turn = soft(0.4, 4.2, t), grow = 1 - e(-t * 0.13); this.roll += dt * (0.35 + 1.5 * e(-t * 0.28)); this.climb += dt * (0.12 + 0.55 * e(-t * 0.22));
    const H = 0.2 + 1.3 * rise, A = 0.44 * turn + 0.2 * grow, B = (0.52 * pop * (1 - 0.42 * turn)) + 0.13 * grow, C = 0.6 * pop * (1 - 0.2 * turn) + 0.14 * grow, hot = e(-Math.max(0, t - 0.35) * 0.23); U.cap.value.set(A, H, B, C); U.stem.value.set(0.27 * soft(0.5, 2.6, t) * (1 - 0.25 * soft(10, 20, t)), 0, 0, 0); U.skirt.value.set(0.35 + 0.95 * (1 - e(-t * 0.95)), 0.08 + 0.08 * (1 - e(-t * 0.6)), 0, soft(0.1, 0.5, t) * (1 - soft(4, 11, t)));
    U.heat.value.set(1.25 * hot, 1.05 * e(-Math.max(0, t - 0.8) * 0.3), 0.95 * e(-t * 0.75), 0.75 * hot * hot); U.roll.value = this.roll; U.climb.value = this.climb; U.fade.value = soft(this.last * 0.58, this.last, t); const w = Math.max(U.skirt.value.x + U.skirt.value.y * 1.7 + 0.5, A + B + 0.34), h = H + Math.max(B, C) + 0.36 + 1.6; U.size.value.set(w, h, w);
    this.g.updateMatrixWorld(true); cam.updateMatrixWorld(); const iv = this.g.matrixWorld.clone().invert(); U.eye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(iv); const n = this.g.quaternion.clone().invert(); U.sun.value.copy(sun).applyQuaternion(n).normalize(); U.day.value = soft(-0.25, 0.25, sun.dot(up)) * 0.9 + 0.1; this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(this.g.matrixWorld);
    this.H = H * this.r; this.W = (A + B) * this.r; this.glow = hot; return t < this.last;
  }
  drop() { this.g.removeFromParent(); this.mesh.material.dispose(); }
}
