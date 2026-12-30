// MUELLE 9: what the eye does with the light: soft edges, the glow round what shines, and the last touch of colour. Without it (low quality) the scene goes straight to the screen.
import * as T from '../vendor/three.module.min.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 v;\n${fs}`, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
export class Lens {
  constructor(r, samples = 4) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.quad); const o = { type: T.HalfFloatType, depthBuffer: false };
    this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples }); this.mips = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, o));
    this.down = mat('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.9, 2.2, l); } return c; } void main(){ vec3 c = g(vec2(0.)) * 4.; c += g(vec2(-1.,-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.,1.)); gl_FragColor = vec4(c / 8., 1.); }', { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = mat('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) c += texture2D(t, v + vec2(i, j) * px).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * .82, 1.); }', { t: { value: null }, px: { value: new T.Vector2() } }); this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    this.last = mat(`uniform sampler2D t, b; uniform float time, glow, flash; uniform vec3 tint;
vec3 aces(vec3 x){ mat3 a = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), c = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(c * x, 0., 1.); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec3 c = texture2D(t, v).rgb + texture2D(b, v).rgb * glow; c *= 1.3 + flash * .5; vec2 q = v - .5; c *= 1. - .3 * smoothstep(.3, 1., dot(q, q) * 2.); c = aces(c * tint); c = pow(c, vec3(1. / 2.2)); c += (h(v * 911. + time) - .5) * .018; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, b: { value: null }, time: { value: 0 }, glow: { value: 0.34 }, flash: { value: 0 }, tint: { value: new T.Color(1, 1, 1) } });
  }
  size(w, h) { this.main.setSize(w, h); for (const m of this.mips) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); m.setSize(w, h); } }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  draw(scene, cam, time, flash = 0) {
    const r = this.r, keep = r.autoClear; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let from = this.main; for (let i = 0; i < this.mips.length; i++) { this.down.uniforms.t.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, this.mips[i]); from = this.mips[i]; }
    r.autoClear = false; for (let i = this.mips.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.mips[i].texture; this.up.uniforms.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.pass(this.up, this.mips[i - 1]); } r.autoClear = keep;
    const u = this.last.uniforms; u.t.value = this.main.texture; u.b.value = this.mips[0].texture; u.time.value = time % 7; u.flash.value = flash; this.pass(this.last, null);
  }
  dispose() { this.main.dispose(); this.mips.forEach(m => m.dispose()); for (const m of [this.down, this.up, this.last]) m.dispose(); this.quad.geometry.dispose(); }
}
