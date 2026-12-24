// DERIVA: everything that shines for a moment (shots, bolts, shock waves, sparks, blasts) in a single draw. Each of them used to be an object of its own
// with its own material and shape, made and thrown away many times a second: up to 240 draws in a big fight, and a bolt was a line one dot wide.
// Here every one is a small rectangle in one list that is written again each frame: a ring lying on the floor, a strip that always faces you or a soft ball of light.
import * as THREE from '../vendor/three.module.min.js';

const tones = new Map(), tint = new THREE.Color();
const tone = hex => { let c = tones.get(hex); if (!c) { tint.set(hex); tones.set(hex, c = [tint.r, tint.g, tint.b]); } return c; };
const VERT = `in vec4 at, to, tone; out vec2 q; flat out vec4 T; flat out vec3 K;
  void main() {
    q = position.xy; T = tone; float k = floor(to.w); K = vec3(k, fract(to.w), 0.0); vec3 p; vec3 fwd = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    if (k < 0.5) { p = at.xyz + vec3(q.x, 0.0, -q.y) * at.w; K.z = to.x; }
    else if (k < 3.5) {
      vec3 d = to.xyz - at.xyz, m = mix(at.xyz, to.xyz, q.x * 0.5 + 0.5), eye = isOrthographic ? fwd : cameraPosition - m, s = cross(d, eye); float l = length(s);
      s = l > 1e-5 ? s / l : vec3(0.0, 1.0, 0.0); p = m + s * q.y * at.w + normalize(d + 1e-5) * q.x * at.w * 0.6; K.z = clamp(at.w / max(length(d), 0.01), 0.0, 1.0);
    } else { vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); p = at.xyz + (r * q.x + u * q.y) * at.w; K.z = to.x; }
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
// Ring: a bright edge and a veil inside. Strip (1 bolt, 2 tracer that fades towards its tail, 3 solid): white heart and halo. Ball: halo, with a heart as big as asked.
const FRAG = `in vec2 q; flat in vec4 T; flat in vec3 K; out vec4 o;
  void main() {
    float a, w, solid = K.y; vec3 c = T.rgb;
    if (K.x < 0.5) { float d = length(q); if (d > 1.0) discard; a = smoothstep(1.0 - K.z, 1.0 - K.z * 0.3, d) * (1.0 - smoothstep(0.94, 1.0, d)) + d * d * d * 0.16; w = a * a * 0.35; }
    else if (K.x < 3.5) { float v = abs(q.y), core = 1.0 - smoothstep(0.14, 0.4, v), haze = (1.0 - v) * (1.0 - v) * 0.6; a = max(core, haze); w = core * (K.x < 1.5 ? 0.7 : 0.38); if (K.x > 1.5 && K.x < 2.5) a *= smoothstep(-1.0, 0.7, q.x); a *= 1.0 - smoothstep(0.86, 1.0, abs(q.x)) * 0.8; }
    else { float d = length(q); if (d > 1.0) discard; float h = 1.0 - d, core = K.z > 0.0 ? 1.0 - smoothstep(K.z * 0.7, K.z, d) : 0.0; a = max(h * h * 0.75, core); w = max(core * 0.6, h * h * h * 0.4); }
    o = vec4(mix(c, vec3(1.0), clamp(w, 0.0, 1.0)), 1.0); o = linearToOutputTexel(o); a = clamp(a * T.a, 0.0, 1.0); o = vec4(o.rgb * a, a * solid);
  }`;
export const FX_MAX = 5000;
export class Destellos {
  constructor(max = FX_MAX) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.max = max; this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.to = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.tone = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.lists = [this.at, this.to, this.tone]; for (const [k, x] of [['at', this.at], ['to', this.to], ['tone', this.tone]]) { x.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, x); }
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); this.mat.forceSinglePass = true;
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 5; m.userData.plain = true; m.matrixAutoUpdate = false; this.n = 0;
  }
  begin(scene) { if (this.mesh.parent !== scene) scene.add(this.mesh); this.n = 0; }
  put(x, y, z, w, a, b, c, kind, solid, hex, alpha) {
    if (this.n >= this.max || !(alpha > 0.004)) return; const i = this.n++ * 4, A = this.at.array, B = this.to.array, C = this.tone.array, t = tone(hex);
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = w; B[i] = a; B[i + 1] = b; B[i + 2] = c; B[i + 3] = kind + Math.min(0.99, solid); C[i] = t[0]; C[i + 1] = t[1]; C[i + 2] = t[2]; C[i + 3] = alpha;
  }
  // solid: 0 only adds light, up to 1 it also covers what is behind (so that it reads on a bright floor).
  ring(x, y, z, r, hex, alpha, edge = 0.18, solid = 0.4) { this.put(x, y, z, r, edge, 0, 0, 0, solid, hex, alpha); }
  bolt(ax, ay, az, bx, by, bz, w, hex, alpha, solid = 0.3) { this.put(ax, ay, az, w, bx, by, bz, 1, solid, hex, alpha); }
  trail(ax, ay, az, bx, by, bz, w, hex, alpha, solid = 0.3) { this.put(ax, ay, az, w, bx, by, bz, 2, solid, hex, alpha); }
  bar(ax, ay, az, bx, by, bz, w, hex, alpha, solid = 0.6) { this.put(ax, ay, az, w, bx, by, bz, 3, solid, hex, alpha); }
  ball(x, y, z, r, hex, alpha, heart = 0, solid = 0.2) { this.put(x, y, z, r, heart, 0, 0, 4, solid, hex, alpha); }
  end() { this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n; if (this.n) for (const x of this.lists) { x.clearUpdateRanges(); x.addUpdateRange(0, this.n * 4); x.needsUpdate = true; } }
}
