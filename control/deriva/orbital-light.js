// GUERRA ORBITAL: the last step of every frame. The scene is drawn with real light (values over 1), what shines spills over (bloom), and then it is brought
// down to what a screen can show, with a touch of contrast and a darker edge. Quality: 0 low, 1 medium, 2 high.
import * as THREE from '../vendor/three.module.min.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
export class Light {
  constructor(r, q) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.sc.add(this.quad);
    this.down = pass('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float cut; vec3 s(vec2 o){ return min(texture2D(t, u + o * px).rgb, vec3(24.0)); } void main(){ vec3 c = s(vec2(0.0)) * 0.25 + (s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.125 + (s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, -2.0)) + s(vec2(0.0, 2.0))) * 0.0625; if (cut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut * 2.4, l); } gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.up = pass('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, u).rgb * 4.0; c += (texture2D(t, u + vec2(px.x, 0.0)).rgb + texture2D(t, u - vec2(px.x, 0.0)).rgb + texture2D(t, u + vec2(0.0, px.y)).rgb + texture2D(t, u - vec2(0.0, px.y)).rgb) * 2.0; c += texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 16.0 * k, 1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }); this.up.blending = THREE.CustomBlending; this.up.blendSrc = this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.end = pass('varying vec2 u; uniform sampler2D t, b; uniform float k, flash; vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); } void main(){ vec3 c = texture2D(t, u).rgb + texture2D(b, u).rgb * k; vec2 v = u - 0.5; c *= 1.0 - dot(v, v) * 0.62; c += vec3(1.0, 0.86, 0.66) * flash; c = aces(c * 0.86); float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.12); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, b: { value: null }, k: { value: 0.5 }, flash: { value: 0 } }); this.flash = 0; this.quality(q);
  }
  quality(q) { this.q = q; this.free(); if (this.w) this.size(this.w, this.h); }
  free() { this.main?.dispose(); this.main = null; for (const m of this.mips || []) m.dispose(); this.mips = []; }
  size(w, h) { this.w = w; this.h = h; this.free(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.main = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.q > 1 ? 4 : this.q ? 2 : 0 }); let a = w, b = h; for (let i = 0; i < (this.q ? 6 : 4); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); } }
  go(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r, M = this.mips; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); const calls = { calls: r.info.render.calls, tri: r.info.render.triangles }, auto = r.autoClear; r.autoClear = false; let from = this.main;
    M.forEach((m, i) => { this.down.uniforms.t.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.cut.value = i ? 0 : 1; this.go(this.down, m); from = m; });
    for (let i = M.length - 1; i > 0; i--) { this.up.uniforms.t.value = M[i].texture; this.up.uniforms.px.value.set(1 / M[i].width, 1 / M[i].height); this.up.uniforms.k.value = 0.85; this.go(this.up, M[i - 1]); }
    this.end.uniforms.t.value = this.main.texture; this.end.uniforms.b.value = M[0].texture; this.end.uniforms.k.value = 0.2; this.end.uniforms.flash.value = this.flash; this.go(this.end, null); r.autoClear = auto; this.info = calls;
  }
  dispose() { this.free(); this.quad.geometry.dispose(); this.down.dispose(); this.up.dispose(); this.end.dispose(); }
}
