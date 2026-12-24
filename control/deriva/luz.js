// DERIVA: the light of the station. Every lamp, flare, shot and explosion used to be a real light of three.js, and each of those is worked out for every dot of
// the screen: a dozen of them took a third of the frame on a modest graphics card, so only the six nearest lamps lit anything and a shot lit nothing.
// Here all of them are painted, seen from above, on one small picture (a soft disc each, hundreds in a single draw) and every surface looks up in it how much
// light reaches it and from where: two looks instead of a dozen sums, and there is no limit to how many there are. The walls stop them too: every room
// keeps its own light. The sun, the sky and your torch are still real lights.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';

export const LIGHTS = 1400;
// Shared by every material of the station: the colour, the way it comes from, where the picture lies on the floor (centre, 1 / size) and how much it counts.
const U = { luzC: { value: null }, luzD: { value: null }, luzAt: { value: new THREE.Vector4(0, 0, 0.01, 0.01) }, luzK: { value: 0 } };
export const luzOn = k => { U.luzK.value = k; };

const VERT = `#include <project_vertex>
  { vec4 lw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    lw = instanceMatrix * lw;
  #endif
    lw = modelMatrix * lw; vLuz = vec3((lw.xz - luzAt.xy) * luzAt.zw + 0.5, lw.y); }`;
const FRAG = `#include <lights_fragment_end>
  { vec2 lq = abs(vLuz.xy - 0.5); float le = luzK * (1.0 - smoothstep(0.46, 0.5, max(lq.x, lq.y)));
    if (le > 0.0) {
      vec4 lc = texture2D(luzC, vLuz.xy), ld = texture2D(luzD, vLuz.xy);
      vec3 l = normalize(vec3(ld.x, ld.y - ld.w * min(vLuz.z, 1.3), ld.z) + vec3(0.0, 1e-4, 0.0)), wn = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      reflectedLight.directDiffuse += lc.rgb * (le * clamp(dot(wn, l) * 0.8 + 0.2, 0.0, 1.0) / (0.85 + lc.a * 0.06 + max(0.0, lc.a - 12.0) * 0.08)) * BRDF_Lambert(diffuseColor.rgb);
    } }`;
function hook(s) {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 luzAt; varying vec3 vLuz;').replace('#include <project_vertex>', VERT);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D luzC, luzD; uniform float luzK; varying vec3 vLuz;').replace('#include <lights_fragment_end>', FRAG);
}
const NONE = THREE.Material.prototype.onBeforeCompile, NOKEY = THREE.Material.prototype.customProgramCacheKey;
// This material takes its light from the picture (once; whatever else it changed in its shader stays).
export function lit(m) {
  if (m.luz === m) return; m.luz = m;
  const own = m.onBeforeCompile, key = m.customProgramCacheKey;
  if (own === NONE) m.onBeforeCompile = hook; else m.onBeforeCompile = (s, r) => { own.call(m, s, r); hook(s); };
  m.customProgramCacheKey = key === NOKEY ? () => 'luz' : () => `luz|${key.call(m)}`; m.needsUpdate = true;
}

const tones = new Map(), tint = new THREE.Color();
const tone = hex => { let c = tones.get(hex); if (!c) { tint.set(hex); tones.set(hex, c = [tint.r, tint.g, tint.b]); } return c; };

export class Luz {
  constructor() {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * 4), 4); for (const x of [this.a, this.b]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', this.a); g.setAttribute('tone', this.b);
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, toneMapped: false, defines: { STEPS: 0 },
      uniforms: { luzAt: U.luzAt, open: { value: null }, side: { value: M.SIDE } },
      vertexShader: 'in vec4 at, tone; uniform vec4 luzAt; out vec2 q; flat out vec4 A, T; void main(){ q = position.xz; A = at; T = tone; gl_Position = vec4((at.xz + q * at.w - luzAt.xy) * luzAt.zw * 2.0, 0.0, 1.0); }',
      fragmentShader: `precision highp float; in vec2 q; flat in vec4 A, T; uniform sampler2D open; uniform float side; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oD;
        void main(){
          vec2 d = q * A.w; float l = sqrt(dot(d, d) + A.y * A.y), e = l / A.w; e = clamp(1.0 - e * e * e * e, 0.0, 1.0); float f = e * e / max(pow(l, T.w), 0.01); if (f <= 0.0) discard;
          #if STEPS > 0
          { float far = length(d); if (far > 1.3) { vec2 p = A.xz + d, s = -d / far; float from = 0.95, to = far - 0.6, w = 1.0; for (int i = 0; i < STEPS; i++) { vec2 h = p + s * mix(from, to, (float(i) + 0.5) / float(STEPS)); w = min(w, texture(open, (vec2(h.y, h.x) + 0.5 * side) / side).r); } f *= smoothstep(0.15, 0.6, w); } }
          #endif
          vec3 c = T.rgb * f; float w = max(c.r, max(c.g, c.b)); oC = vec4(c, w); oD = vec4(-d.x, A.y, -d.y, 1.0) * (w / l);
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.Camera(); this.clear = new THREE.Color();
    this.n = 0; this.flashes = []; this.level({ size: 256, shots: true, walls: 0 });
  }
  level(v) { this.v = v; if (this.size !== v.size) { this.size = v.size; this.rt?.dispose(); this.rt = null; } if (this.mat.defines.STEPS !== v.walls) { this.mat.defines.STEPS = v.walls; this.mat.needsUpdate = true; } }
  // The floor, for the walls to stop the light: a dot for every tile.
  walls(floor) {
    if (this.floor === floor && this.floorN === floor.size) return; this.floor = floor; this.floorN = floor.size; const g = M.floorGrid(floor), a = new Uint8Array(M.CELLS); for (let i = 0; i < a.length; i++) a[i] = g[i] ? 255 : 0;
    this.open?.dispose(); const t = this.open = new THREE.DataTexture(a, M.SIDE, M.SIDE, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.mat.uniforms.open.value = t;
  }
  // The piece of floor that is lit this frame: its centre and half its size.
  begin(x, z, hx, hz) {
    const w = Math.round(hx >= hz ? this.size : this.size * hx / hz), h = Math.round(hx >= hz ? this.size * hz / hx : this.size); if (!this.rt || Math.abs(this.w - w) > 8 || Math.abs(this.h - h) > 8) { this.rt?.dispose(); this.w = w; this.h = h; const o = { count: 2, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(w, h, o); U.luzC.value = this.rt.textures[0]; U.luzD.value = this.rt.textures[1]; }
    const sx = 2 * hx / this.w, sz = 2 * hz / this.h; x = Math.round(x / sx) * sx; z = Math.round(z / sz) * sz; U.luzAt.value.set(x, z, 1 / (2 * hx), 1 / (2 * hz)); this.x = x; this.z = z; this.hx = hx; this.hz = hz; this.n = 0;
  }
  // One light. r: how far it reaches; k: how strong; decay: how fast it fades (the same numbers as a light of three.js).
  add(x, y, z, r, hex, k, decay = 1.6) {
    if (this.n >= LIGHTS || !(k > 0.02) || Math.abs(x - this.x) > this.hx + r || Math.abs(z - this.z) > this.hz + r) return; const i = this.n++ * 4, a = this.a.array, b = this.b.array, c = tone(hex);
    a[i] = x; a[i + 1] = Math.max(0.25, y); a[i + 2] = z; a[i + 3] = r; b[i] = c[0] * k; b[i + 1] = c[1] * k; b[i + 2] = c[2] * k; b[i + 3] = decay;
  }
  lamp(l) { if (l.intensity > 0) { const c = l.color, i = this.n; this.add(l.position.x, l.position.y, l.position.z, l.distance, 0xffffff, l.intensity, l.decay); if (this.n > i) { const b = this.b.array, j = i * 4; b[j] *= c.r; b[j + 1] *= c.g; b[j + 2] *= c.b; } } }
  // Something that lights up for a moment: a blast, a bolt, a muzzle.
  flash(x, y, z, r, hex, k, secs = 0.25) { if (!this.v.shots || this.flashes.length > 240) return; this.flashes.push({ x, y, z, r, hex, k, t: secs, max: secs }); }
  tick(dt) { let j = 0; for (const f of this.flashes) if ((f.t -= dt) > 0) this.flashes[j++] = f; this.flashes.length = j; }
  paint(r) {
    for (const f of this.flashes) { const q = f.t / f.max; this.add(f.x, f.y, f.z, f.r, f.hex, f.k * q * q); }
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const x of [this.a, this.b]) { x.clearUpdateRanges(); x.addUpdateRange(0, this.n * 4); x.needsUpdate = true; }
    const old = r.getRenderTarget(), auto = r.autoClear, a = r.getClearAlpha(); r.getClearColor(this.clear); r.setClearColor(0x000000, 0); r.autoClear = true; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(old); r.setClearColor(this.clear, a); r.autoClear = auto;
  }
  dispose() { this.rt?.dispose(); this.open?.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

// Everything that gives light on the Lázaro right now. `glow`: the colour of each kind of Vítreo.
export function stationLights(g, luz, t, glow) {
  const dark = g.dark || 0, v = luz.v, p = g.player, visor = g.helmet?.on;
  luz.lamp(g.coreLight); if (!p.dead) luz.lamp(g.playerLight); luz.lamp(g.flashLight);
  for (const l of g.lamps) if (!l.off) luz.add(l.x, 1.4, l.z, 7.5, 0xfff1c0, 17 * (0.4 + dark * 0.6) * (visor ? 0.45 : 1));
  for (const f of g.flares) luz.add(f.x, 1.1, f.z, (f.r || 7) + 2, 0xff7a3a, 40 * Math.min(1, f.t) * (0.85 + Math.random() * 0.15));
  if (dark > 0.02) g.redSpots.forEach(([x, z], i) => luz.add(x, 2.5, z, 14, 0xff2a2a, dark * (11 + Math.sin(t * 2.6 + i * 2) * 8), 1.4));
  if (!v.shots) return;
  for (const b of g.bullets) if (b.life > 0) luz.add(b.pos.x, b.pos.y, b.pos.z, b.shell ? 3 : 2.1, b.color, b.source === 'player' ? 3.2 : 1.8);
  for (const s of g.structures) if (s.fired > 0 && !s.dead) luz.add(s.x + Math.sin(s.aim) * 0.6, 0.9, s.z + Math.cos(s.aim) * 0.6, 2.6, 0xffe2a8, 3);
  for (const e of g.enemies) { if (e.offscreen || e.vis < 0.5 || e.under) continue; const big = e.def.boss ? 3 : e.elite || e.lead ? 1.7 : e.rad > 0.6 ? 1.2 : 0; if (big) luz.add(e.pos.x, 0.9, e.pos.z, 1.4 + big * 1.5, glow[e.type] || 0x9ff6ff, big * 1.7 * (0.55 + dark * 0.45)); }
  if (p.muzzleT > 0 || p.flashT > 0) luz.add(p.pos.x + Math.sin(p.yaw) * 0.8, 0.9, p.pos.z + Math.cos(p.yaw) * 0.8, 3.4, 0x9ff6ff, 5);
}
