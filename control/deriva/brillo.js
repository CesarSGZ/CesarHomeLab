// DERIVA: what shines spills over what is round it (bloom). Only with the picture at its best (fluidez.js: every system full and the glow on): it is the
// first thing VERA takes away when the frames do not arrive. The scene is drawn as always, on the screen, and this adds the halo on top: with it off,
// the picture and its cost are exactly the ones of before.
import * as THREE from '../vendor/three.module.min.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fs, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 px; ${fs}`, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...more });
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true };
export class Brillo {
  constructor() {
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.sc.add(this.quad); this.mips = []; this.size = new THREE.Vector2();
    // What is bright and has colour: lamps, crystal, shots. White walls and signs almost nothing, or everything would be fog.
    this.cut = pass('vec3 s(vec2 o){ vec3 c = texture2D(t, u + o * px).rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); return c * c * smoothstep(0.7, 1.0, hi) * mix(0.22, 1.0, smoothstep(0.1, 0.6, hi - lo)); } void main(){ gl_FragColor = vec4((s(vec2(-1.0)) + s(vec2(1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, -1.0))) * 0.25, 1.0); }', {});
    this.down = pass('void main(){ vec3 c = texture2D(t, u).rgb * 0.5; c += (texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb) * 0.125; gl_FragColor = vec4(c, 1.0); }', {});
    this.up = pass('uniform float k; void main(){ vec3 c = texture2D(t, u).rgb * 4.0; c += (texture2D(t, u + vec2(px.x, 0.0)).rgb + texture2D(t, u - vec2(px.x, 0.0)).rgb + texture2D(t, u + vec2(0.0, px.y)).rgb + texture2D(t, u - vec2(0.0, px.y)).rgb) * 2.0; c += texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 16.0 * k, 0.0); }', { k: { value: 1 } }, ADD);
  }
  fit(w, h) {
    this.free(); this.w = w; this.h = h; this.copy = new THREE.FramebufferTexture(w, h); this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter; this.copy.generateMipmaps = false;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; let a = w >> 1, b = h >> 1; for (let i = 0; i < 5 && a > 8 && b > 8; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); a >>= 1; b >>= 1; }
  }
  free() { this.copy?.dispose(); this.copy = null; for (const m of this.mips) m.dispose(); this.mips = []; this.w = 0; }
  go(r, m, tex, w, h, to) { m.uniforms.t.value = tex; m.uniforms.px.value.set(1 / w, 1 / h); this.quad.material = m; r.setRenderTarget(to); r.render(this.sc, this.cam); }
  // k: how strong. Called when the scene is already on the screen.
  draw(r, k = 0.62) {
    r.getDrawingBufferSize(this.size); const { x: w, y: h } = this.size; if (w < 64 || h < 64) return; if (w !== this.w || h !== this.h) this.fit(w, h); const M = this.mips, auto = r.autoClear, sh = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.needsUpdate = false; r.copyFramebufferToTexture(this.copy);
    this.go(r, this.cut, this.copy, w, h, M[0]); for (let i = 1; i < M.length; i++) this.go(r, this.down, M[i - 1].texture, M[i - 1].width, M[i - 1].height, M[i]);
    this.up.uniforms.k.value = 0.8; for (let i = M.length - 1; i > 0; i--) this.go(r, this.up, M[i].texture, M[i].width, M[i].height, M[i - 1]); this.up.uniforms.k.value = k; this.go(r, this.up, M[0].texture, M[0].width, M[0].height, null); r.autoClear = auto; r.shadowMap.needsUpdate = sh;
  }
  dispose() { this.free(); this.quad.geometry.dispose(); this.cut.dispose(); this.down.dispose(); this.up.dispose(); }
}
