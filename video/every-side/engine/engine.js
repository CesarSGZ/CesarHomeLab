import * as THREE from 'three';
import * as G from './glsl.js';
import { VERT } from '/assets/cv/shading.js';

THREE.ColorManagement.enabled = false;
const { sin, cos, PI, max, min, abs, exp, sqrt, floor } = Math;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = floor(i / b); } return r; };

// Sun colour after crossing the atmosphere, same model as the shader.
export function sunTransmittance(alt, el, haze = 1) {
  const RG = 6360e3, RT = 6460e3, p = [0, RG + alt], d = [cos(el), sin(el)];
  const hit = r => { const b = p[1] * d[1], c = p[1] * p[1] - r * r, D = b * b - c; if (D < 0) return -1; const s = sqrt(D); return -b - s > 0 ? -b - s : (-b + s > 0 ? -b + s : -1); };
  if (hit(RG) > 0) return [0, 0, 0];
  const t = hit(RT), od = [0, 0, 0], N = 64;
  for (let i = 0; i < N; i++) {
    const x = (i + .5) / N, tt = t * x * x, h = Math.hypot(d[0] * tt, p[1] + d[1] * tt) - RG, dt = t * 2 * x / N;
    const R = exp(-h / 8e3), M = exp(-h / 1.2e3) * haze * 8.396e-6, O = max(0, 1 - abs(h - 25e3) / 15e3);
    [5.802e-6, 13.558e-6, 33.1e-6].forEach((b, k) => { od[k] += (b * R + M + [.65e-6, 1.881e-6, .085e-6][k] * O) * dt; });
  }
  return od.map(v => exp(-v));
}

export const Q = {
  axis: (x, y, z, a) => { const s = sin(a / 2); return [x * s, y * s, z * s, cos(a / 2)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  rot: (q, v) => { const [x, y, z, w] = q, c = [y * v[2] - z * v[1] + w * v[0], z * v[0] - x * v[2] + w * v[1], x * v[1] - y * v[0] + w * v[2]]; return [v[0] + 2 * (y * c[2] - z * c[1]), v[1] + 2 * (z * c[0] - x * c[2]), v[2] + 2 * (x * c[1] - y * c[0])]; },
  slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = abs(d); let u = 1 - t, v = t; if (d < .9995) { const o = Math.acos(d), n = sin(o); u = sin(u * o) / n; v = sin(v * o) / n; } const r = [0, 1, 2, 3].map(i => a[i] * u + b[i] * v * s), l = Math.hypot(...r); return r.map(x => x / l); },
  basis: (x, y, z) => { const m = new THREE.Matrix4().makeBasis(V3(...x), V3(...y), V3(...z)), q = new THREE.Quaternion().setFromRotationMatrix(m); return [q.x, q.y, q.z, q.w]; }
};

export class Actor {
  constructor(E, model, o = {}) {
    this.E = E; this.model = model; this.parts = model.parts; this.spin = [0, 0]; this.sweep = 0; this.fn = null;
    const n = this.parts.length, W = 256, H = Math.ceil(n / W);
    this.data = new Float32Array(W * 3 * H * 4); this.W = W;
    this.tex = new THREE.DataTexture(this.data, W * 3, H, THREE.RGBAFormat, THREE.FloatType);
    const g = this.geo = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s));
    A('position', model.position, 3); A('normal', model.normal, 3); A('uv', model.uv, 2); A('aSize', model.size, 2); A('aSA', model.sa, 2); A('aMat', model.mat, 1); A('aPart', model.part, 1);
    if (model.pos2) { A('aPos2', model.pos2, 3); A('aNor2', model.nor2, 3); }
    g.setIndex(new THREE.BufferAttribute(model.index, 1));
    this.u = {
      ...E.shared, uParts: { value: this.tex }, uPaint: { value: V3(...(o.paint || [.42, .44, .46])) }, uPaintTop: { value: V3(...(o.paintTop || [.1, .105, .11])) }, uTopLine: { value: 0 }, uPaintRough: { value: o.rough ?? .36 },
      uPrimer: { value: V3(...(o.primer || [.40, .50, .10])) }, uIce: { value: 0 }, uPulse: { value: new THREE.Vector4(-99, 5, .5, 0) }, uPulseCol: { value: V3(3.2, .75, .06) }, uFlame: { value: 0 }, uScreens: { value: 0 }, uDecal: { value: o.decal || 0 }, uDetail: { value: o.detail ?? 1 },
      uClipZ: { value: 0 }, uClipOn: { value: 0 }
    };
    const defs = model.pos2 ? { MORPH: '' } : {};
    const mk = (fs, x) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: fs, uniforms: this.u, side: THREE.DoubleSide, defines: defs, ...x });
    this.color = mk(G.SOLID_FRAG); this.depth = mk(G.DEPTH_FRAG, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 2 });
    this.mesh = new THREE.Mesh(g, this.color); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = true;
    this.visible = true; this.S = { q: [0, 0, 0, 1], p: [0, 0, 0], s: 1, glow: 0, tint: 0, fade: 0, ice: 0, morph: 0 };
    this.pose();
  }
  pose(fn = this.fn) {
    const d = this.data, S = this.S;
    for (let i = 0; i < this.parts.length; i++) {
      const P = this.parts[i], h = P.home; let q = [0, 0, 0, 1], p = [h[0], h[1], h[2]];
      if (P.spin) { const o = P.spin.o; q = Q.axis(0, 0, 1, this.spin[P.spin.g]); const r = Q.rot(q, [p[0] - o[0], p[1] - o[1], p[2] - o[2]]); p = [o[0] + r[0], o[1] + r[1], o[2] + r[2]]; }
      if (P.swing && this.sweep) { const o = P.swing.o, w = Q.axis(0, 1, 0, -P.swing.m * this.sweep), r = Q.rot(w, [p[0] - o[0], p[1] - o[1], p[2] - o[2]]); p = [o[0] + r[0], o[1] + r[1], o[2] + r[2]]; q = Q.mul(w, q); }
      S.q = q; S.p = p; S.s = 1; S.glow = 0; S.tint = 0; S.fade = 0; S.ice = 0; S.morph = 0;
      if (fn) fn(P, S, i);
      const k = i * 12;
      d[k] = S.q[0]; d[k + 1] = S.q[1]; d[k + 2] = S.q[2]; d[k + 3] = S.q[3]; d[k + 4] = S.p[0]; d[k + 5] = S.p[1]; d[k + 6] = S.p[2]; d[k + 7] = S.s; d[k + 8] = S.glow; d[k + 9] = S.tint; d[k + 10] = S.ice > 0 ? S.ice : -S.fade; d[k + 11] = S.morph;
    }
    this.tex.needsUpdate = true;
  }
}

export class Engine {
  constructor(w, h, canvas) {
    this.w = w; this.h = h;
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    R.setPixelRatio(1); R.setSize(w, h, false); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping;
    const gl = this.gl = R.getContext(); ['EXT_color_buffer_float', 'EXT_float_blend', 'OES_texture_float_linear'].forEach(e => gl.getExtension(e));
    const HF = THREE.HalfFloatType, F = THREE.FloatType, L = THREE.LinearFilter;
    const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(a, b, { type: HF, format: THREE.RGBAFormat, minFilter: L, magFilter: L, depthBuffer: false, wrapS: THREE.RepeatWrapping, ...o });
    this.rt = { col: rt(w, h, { type: F, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }), acc: rt(w, h, { type: F }), fin: rt(w, h, { type: F, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), ms: rt(32, 32, { type: F, wrapS: THREE.ClampToEdgeWrapping }), sky: rt(768, 512), skyS: rt(32, 16, { type: F }), env: rt(1024, 512, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }) };
    this.bloom = []; let a = w, b = h; for (let i = 0; i < 7; i++) { a = max(2, a >> 1); b = max(2, b >> 1); this.bloom.push([rt(a, b, { wrapS: THREE.ClampToEdgeWrapping }), rt(a, b, { wrapS: THREE.ClampToEdgeWrapping })]); }
    const sh = s => { const t = rt(s, s, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType }); t.depthTexture = new THREE.DepthTexture(s, s, F); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = L; return t; };
    this.sh = { S: sh(4096), A: sh(2048), B: sh(2048) };
    for (const s of Object.values(this.sh)) { R.setRenderTarget(s); R.clear(true, true, false); }
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.tri.frustumCulled = false;
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.tri); this.fsCam = new THREE.Camera();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.actors = [];
    const M4 = () => ({ value: new THREE.Matrix4() }), v3 = (...a) => ({ value: V3(...a) }), f = v => ({ value: v });
    this.sky = { uSky: f(this.rt.sky.texture), uSunDir: v3(0, .3, -1), uSunCol: v3(1, 1, 1), uSunDisc: v3(1, 1, 1), uSunE: f(20), uStars: f(0), uTint: v3(1, 1, 1) };
    this.shared = { ...this.sky, uView: M4(), uProj: M4(), uEye: v3(), uTime: f(0), uSeed: f(0), uSunVis: f(1), uEnv: f(this.rt.env.texture), uShS: f(this.sh.S.depthTexture), uShA: f(this.sh.A.depthTexture), uShB: f(this.sh.B.depthTexture), uMS_: M4(), uMA: M4(), uMB: M4(), uDirA: v3(), uDirB: v3(), uShBias: f(.01), uShTex: f(1), uAmbK: f(1), uSpecK: f(1), uKey: f([0, 1, 2, 3].map(() => V3())), uKeyC: f([0, 1, 2, 3].map(() => V3())), uKeys: f(0), uMaxL: f(90) };
    this.cl = {
      ...this.sky, uN1: f(null), uN2: f(null), uFlow: v3(), uCloud: f(new THREE.Vector4(0, 700, 0, 0)), uAmp: f(new THREE.Vector4(420, 150, 48, 15)), uSigma: f(.05), uMacro: f(260), uSoft: f(16), uWake: f(new THREE.Vector4()), uWakeP: f(new THREE.Vector4()), uBoreA: f(new THREE.Vector4()), uBoreB: f(new THREE.Vector4()), uPlume: f(new THREE.Vector4()), uTrail: f(Array.from({ length: 8 }, () => new THREE.Vector4())), uTrailP: f(Array.from({ length: 8 }, () => new THREE.Vector4())), uTrails: f(0), uBump: f([new THREE.Vector4(), new THREE.Vector4()]),
      uScene: f(this.rt.col.texture), uInvVP: M4(), uEye: this.shared.uEye, uSeed: this.shared.uSeed, uSteps: f(150), uAmbT: f(new THREE.Vector4()), uAmbB: f(new THREE.Vector4()), uEnvMode: f(0), uFog: f(1 / 26000), uClouds: f(1), uSunVis: f(1), uBack: v3(.8, .8, .8), uStudio: f(0), uFloor: f(new THREE.Vector4(60, 160, 0, 0)), uFar: f(60000), uGod: f(0), uShS: this.shared.uShS, uMS_: this.shared.uMS_, uShade: v3(1, 1, 1), uFlA: f([0, 1, 2, 3].map(() => new THREE.Vector4())), uFlB: f([0, 1, 2, 3].map(() => new THREE.Vector4())), uFlC: f([0, 1, 2, 3].map(() => V3(1, .4, .1))), uFlN: f(0), uSeaOn: f(0), uSeaY: f(-2500), uTimeC: this.shared.uTime
    };
    const mk = (fs, u, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.FS_VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.m = {
      noise: mk(G.NOISE, { uZ: f(0), uKind: f(0) }), ms: mk(G.MSCAT, { uHaze: f(1) }), sky: mk(G.SKYVIEW, { uHaze: f(1), uMS: f(this.rt.ms.texture), uSunDir: v3(0, .3, -1), uAlt: f(2500) }),
      comp: mk(G.COMPOSE, this.cl), compAdd: mk(G.COMPOSE, this.cl, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true }),
      down: mk(G.DOWN, { uT: f(null), uFirst: f(0) }), up: mk(G.UP, { uT: f(null), uB: f(null), uR: f(1.2), uW: f(.8) }),
      fin: mk(G.FINAL, { uAcc: f(this.rt.acc.texture), uBloom: f(null), uInvN: f(1), uExp: f(1), uBloomK: f(.05), uVig: f(.5), uGrain: f(.016), uFrame: f(0), uSat: f(1.08), uCon: f(1.08), uFadeC: v3(), uFadeK: f(0), uLift: v3(0, 0, 0), uGain: v3(1, 1, 1), uRes: f(new THREE.Vector2(w, h)), uStreak: f(new THREE.Vector4()), uNeutral: f(0) })
    };
    this.noise(); this.p = this.defaults(); this.lastSky = '';
    this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.cam = new THREE.PerspectiveCamera(35, w / h, .05, 90000);
  }
  defaults() {
    return {
      sunAz: 0, sunEl: 6, sunE: 20, alt: 2500, haze: 1, stars: 0, tint: [1, 1, 1], sunVis: 1, clouds: 1, base: 0, thick: 700, bias: 0, amp: [420, 150, 48, 15], sigma: .05, soft: 16, macro: 260, flow: [0, 0, 0], wake: null, bore: null, trails: [], bump: [], flames: [], sea: null, near: .05, floorC: [.74, .75, .75], steps: 150, fog: 1 / 26000, far: 60000,
      exp: .1, bloom: .06, vig: .5, grain: .016, sat: 1.08, con: 1.08, fade: 0, fadeC: [0, 0, 0], lift: [0, 0, 0], gain: [1, 1, 1], amb: 1, spec: 1, studio: 0, floor: [60, 160, 0, 0], back: [.8, .8, .8], keys: [], focus: 40, aperture: 0, shC: [0, 0, 0], shR: 12, envAt: [0, 0, 0], sunSize: .012, sunColor: null, cast: 1, shade: [1, 1, 1], maxL: 90, moon: null
    };
  }
  pass(m, t) { this.tri.material = m; this.R.setRenderTarget(t); this.R.render(this.fsScene, this.fsCam); }
  noise() {
    for (const [k, s, kind] of [['uN1', 160, 0], ['uN2', 96, 1]]) {
      const t = new THREE.WebGL3DRenderTarget(s, s, s, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; this.m.noise.uniforms.uKind.value = kind;
      for (let i = 0; i < s; i++) { this.m.noise.uniforms.uZ.value = (i + .5) / s; this.tri.material = this.m.noise; this.R.setRenderTarget(t, i); this.R.render(this.fsScene, this.fsCam); }
      this.cl[k].value = t.texture;
    }
  }
  add(a) { this.actors.push(a); this.scene.add(a.mesh); return a; }
  setSky() {
    const p = this.p, az = p.sunAz * PI / 180, el = p.sunEl * PI / 180, d = this.sky.uSunDir.value.copy(this.m.sky.uniforms.uSunDir.value.set(sin(az) * cos(el), sin(el), -cos(az) * cos(el)));
    const key = [p.sunAz, p.sunEl, p.alt, p.haze].map(v => v.toFixed(3)).join();
    this.sky.uSunE.value = p.sunE; this.sky.uStars.value = p.stars; this.sky.uTint.value.set(...p.tint);
    const T = p.sunColor || sunTransmittance(p.alt, el, p.haze); this.sky.uSunCol.value.set(T[0] * p.sunE * p.tint[0], T[1] * p.sunE * p.tint[1], T[2] * p.sunE * p.tint[2]); this.sky.uSunDisc.value.copy(this.sky.uSunCol.value).multiplyScalar(900);
    // At night the moon takes over as the light of clouds and aircraft; the sky keeps its twilight.
    if (p.moon) { const a = p.moon.az * PI / 180, e = p.moon.el * PI / 180; d.set(sin(a) * cos(e), sin(e), -cos(a) * cos(e)); this.sky.uSunCol.value.set(...p.moon.c); this.sky.uSunDisc.value.set(...p.moon.c).multiplyScalar(p.moon.disc ?? 40); }
    if (key !== this.lastSky) {
      this.lastSky = key; this.m.sky.uniforms.uHaze.value = this.m.ms.uniforms.uHaze.value = p.haze; this.m.sky.uniforms.uAlt.value = p.alt;
      if (!this.msDone || this.msHaze !== p.haze) { this.pass(this.m.ms, this.rt.ms); this.msDone = true; this.msHaze = p.haze; }
      this.pass(this.m.sky, this.rt.sky); this.pass(this.m.sky, this.rt.skyS);
      const buf = new Float32Array(32 * 16 * 4); this.R.readRenderTargetPixels(this.rt.skyS, 0, 0, 32, 16, buf); const up = [0, 0, 0]; let w = 0;
      for (let j = 8; j < 16; j++) { const l = (j + .5) / 16 * 2 - 1, e = l * l * PI / 2, k = cos(e) * l; for (let i = 0; i < 32; i++) { for (let c = 0; c < 3; c++) up[c] += buf[(j * 32 + i) * 4 + c] * k; w += k; } }
      this.amb = up.map(v => v / w);
    }
    const a = this.amb, s = this.sky.uSunCol.value, sy = max(.06, d.y), E = p.sunE;
    this.cl.uAmbT.value.set(a[0] * E * p.tint[0], a[1] * E * p.tint[1], a[2] * E * p.tint[2], 0);
    this.cl.uAmbB.value.set(...[s.x, s.y, s.z].map((v, i) => (v * sy * .75 / PI + a[i] * E * p.tint[i] * .75) * .8), 0);
  }
  ortho(dir, C, R, uM, target) {
    const c = this.sunCam, k = R * 1.02; c.left = c.bottom = -k; c.right = c.top = k; c.near = 0; c.far = R * 4; c.position.set(C[0], C[1], C[2]).addScaledVector(dir, R * 2); c.up.set(0, abs(dir.y) > .95 ? 0 : 1, abs(dir.y) > .95 ? 1 : 0); c.lookAt(C[0], C[1], C[2]); c.updateMatrixWorld(); c.updateProjectionMatrix();
    uM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.shared.uView.value.copy(c.matrixWorldInverse); this.shared.uProj.value.copy(c.projectionMatrix);
    this.draw('depth', target, true);
  }
  draw(kind, target, clear) {
    for (const a of this.actors) { a.mesh.visible = a.visible && (kind === 'color' || a.cast !== false); a.mesh.material = a[kind]; }
    this.R.setRenderTarget(target); if (clear) { this.R.setClearColor(0, 1); this.R.clear(true, true, false); }
    this.R.render(this.scene, this.fsCam);
  }
  studioEnv() {
    if (!this.m.studio) this.m.studio = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.FS_VERT, depthTest: false, depthWrite: false, uniforms: { uB: { value: V3() } }, fragmentShader: `precision highp float; in vec2 vP; out vec4 o; uniform vec3 uB; void main(){ vec2 u=vP*.5+.5; float az=u.x*6.2831853, el=(u.y-.5)*3.14159265; vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)); float t=smoothstep(-.1,1.,d.y); vec3 c=mix(vec3(.55,.57,.60),vec3(.95,.97,1.),t); vec3 a=abs(d); if(d.y>.15){ vec2 p=d.xz/d.y; float b=smoothstep(.1,0.,max(abs(p.x)-1.2,abs(abs(p.y+.2)-.9)-.42)); c+=vec3(3.2,3.1,3.)*b; } float s=smoothstep(.12,0.,abs(d.y-.25)-.16)*smoothstep(.2,0.,abs(atan(d.x,-d.z)+1.9)-.45); c+=vec3(4.,3.7,3.3)*s; c=mix(c,mix(c,uB*1.5,.55),smoothstep(.35,0.,d.y)); if(d.y<0.) c=mix(c,uB*1.35,smoothstep(0.,-.12,d.y)); o=vec4(c,1.); }` });
    this.m.studio.uniforms.uB.value.set(...this.p.floorC); this.pass(this.m.studio, this.rt.env);
  }
  // Render the picture at time t into the float target.
  frame(update, t, { N = 24, fps = 30, shutter = .5, index = 0 } = {}) {
    const E = this, p = E.p = E.defaults(), C = E.cl, S = E.shared, cam = E.cam;
    E.T = t; // centre of the frame: scenes choose their shot with it, so a cut never falls inside one exposure
    update(t, E); const S0 = { ...p };
    E.setSky();
    const setClouds = q => {
      C.uCloud.value.set(q.base, q.thick, q.bias, 0); C.uAmp.value.set(...q.amp); C.uSigma.value = q.sigma; C.uSoft.value = q.soft; C.uMacro.value = q.macro; C.uFlow.value.set(...q.flow); C.uSteps.value = q.steps; C.uFog.value = q.fog; C.uFar.value = q.far; C.uClouds.value = q.clouds; C.uSunVis.value = 1; C.uGod.value = q.cast && !q.studio && E.actors.some(a => a.visible) ? 1 : 0; C.uShade.value.set(...q.shade); S.uMaxL.value = q.maxL; C.uStudio.value = q.studio; C.uSeaOn.value = q.sea === null ? 0 : 1; C.uSeaY.value = q.sea ?? 0; C.uFloor.value.set(...q.floor); C.uBack.value.set(...q.back);
      if (q.wake) { C.uWake.value.set(q.wake.g, q.wake.b, q.wake.sink, q.wake.fall ?? .002); C.uWakeP.value.set(q.wake.x, q.wake.y, q.wake.z, q.wake.rc); } else C.uWake.value.set(0, 0, 0, 0);
      const o = q.bore; if (o) { C.uBoreA.value.set(...o.a, o.w); C.uBoreB.value.set(...o.b, 0); C.uPlume.value.set(...(o.plume || [0, 0, 0, 0])); } else C.uBoreA.value.set(0, 0, 0, 0);
      [0, 1].forEach(i => C.uBump.value[i].set(...(q.bump[i] || [0, 0, 1, 0])));
      C.uFlN.value = min(4, q.flames.length); q.flames.slice(0, 4).forEach((l, i) => { C.uFlA.value[i].set(...l.p, l.r); C.uFlB.value[i].set(...l.d, l.len); C.uFlC.value[i].set(...l.c); });
      C.uTrails.value = min(8, q.trails.length); q.trails.slice(0, 8).forEach((r, i) => { C.uTrail.value[i].set(r.x, r.y, r.z, r.r); C.uTrailP.value[i].set(r.len, r.grow ?? .12, r.d ?? 1, 0); });
    };
    setClouds(p);
    if (p.studio) E.studioEnv(); else { const eye = S.uEye.value.clone(); S.uEye.value.set(...p.envAt); C.uEnvMode.value = 1; C.uSteps.value = 70; S.uSeed.value = 0; E.pass(E.m.comp, E.rt.env); C.uEnvMode.value = 0; C.uSteps.value = p.steps; S.uEye.value.copy(eye); }
    E.R.setRenderTarget(E.rt.acc); E.R.setClearColor(0, 0); E.R.clear(true, false, false);
    const VP = new THREE.Matrix4(), P = new THREE.Matrix4(), W = new THREE.Matrix4(), off = V3(), right = V3(), up = V3();
    for (let k = 0; k < N; k++) {
      const tk = t + shutter / fps * ((k + .5) / N - .5); E.p = E.defaults(); update(tk, E); const q = E.p;
      for (const a of E.actors) if (a.visible) { a.pose(); a.mesh.updateMatrixWorld(true); }
      S.uSeed.value = k + (index % 7) * .137; S.uTime.value = tk; S.uSunVis.value = q.sunVis; S.uAmbK.value = q.amb; S.uSpecK.value = q.spec; S.uShBias.value = q.shR / 900;
      S.uKeys.value = min(4, q.keys.length); q.keys.slice(0, 4).forEach((l, i) => { S.uKey.value[i].set(...l.p); S.uKeyC.value[i].set(...l.c); });
      const solids = E.actors.some(a => a.visible);
      if (solids) {
        const sd = E.sky.uSunDir.value.clone(), r1 = sqrt(halton(k + 1, 2)) * q.sunSize, r2 = halton(k + 1, 3) * 2 * PI, sx = V3().crossVectors(V3(0, 1, 0), sd).normalize(), sy = V3().crossVectors(sd, sx); const jd = sd.clone().addScaledVector(sx, r1 * cos(r2)).addScaledVector(sy, r1 * sin(r2)).normalize();
        E.ortho(jd, q.shC, q.shR, S.uMS_, E.sh.S);
        const fib = i => { const y = 1 - 2 * (i + .5) / (2 * N), r = sqrt(1 - y * y), a = i * 2.39996323; return V3(cos(a) * r, y, sin(a) * r); }, perm = i => (i * 7 + 3) % (2 * N);
        const n2 = 2 * N % 7 === 0 ? i => i : perm; S.uDirA.value.copy(fib(n2(2 * k))); S.uDirB.value.copy(fib(n2(2 * k + 1)));
        E.ortho(S.uDirA.value, q.shC, q.shR, S.uMA, E.sh.A); E.ortho(S.uDirB.value, q.shC, q.shR, S.uMB, E.sh.B);
      }
      cam.near = q.near; cam.updateMatrixWorld(); cam.updateProjectionMatrix(); W.copy(cam.matrixWorld); P.copy(cam.projectionMatrix);
      const lr = sqrt(halton(k + 1, 5)) * q.aperture, la = halton(k + 1, 7) * 2 * PI, dx = lr * cos(la), dy = lr * sin(la), jx = (halton(k + 1, 2) - .5) * 1.1, jy = (halton(k + 1, 3) - .5) * 1.1;
      right.setFromMatrixColumn(W, 0); up.setFromMatrixColumn(W, 1); const pos = V3().setFromMatrixPosition(W).addScaledVector(right, dx).addScaledVector(up, dy); W.setPosition(pos);
      P.elements[8] += -P.elements[0] * dx / q.focus + jx * 2 / E.w; P.elements[9] += -P.elements[5] * dy / q.focus + jy * 2 / E.h;
      S.uEye.value.copy(pos); S.uView.value.copy(W).invert(); S.uProj.value.copy(P); VP.multiplyMatrices(P, S.uView.value); C.uInvVP.value.copy(VP).invert(); setClouds(q);
      E.R.setRenderTarget(E.rt.col); E.gl.clearBufferfv(E.gl.COLOR, 0, [0, 0, 0, 6e4]); E.R.clear(false, true, false);
      if (solids) E.draw('color', E.rt.col, false);
      E.pass(E.m.compAdd, E.rt.acc);
    }
    E.p = S0; E.post(S0, N, index);
  }
  post(p, N, index) {
    const m = this.m, b = this.bloom; let src = this.rt.acc.texture; m.down.uniforms.uFirst.value = 1 / N;
    for (let i = 0; i < b.length; i++) { m.down.uniforms.uT.value = src; this.pass(m.down, b[i][0]); src = b[i][0].texture; m.down.uniforms.uFirst.value = 0; }
    let up = b[b.length - 1][0].texture;
    for (let i = b.length - 2; i >= 0; i--) { m.up.uniforms.uT.value = up; m.up.uniforms.uB.value = b[i][0].texture; m.up.uniforms.uW.value = 1; this.pass(m.up, b[i][1]); up = b[i][1].texture; }
    const u = m.fin.uniforms; u.uBloom.value = up; u.uInvN.value = 1 / N; u.uExp.value = p.exp; u.uBloomK.value = p.bloom; u.uVig.value = p.vig; u.uNeutral.value = p.neutral ? 1 : 0; u.uGrain.value = p.grain; u.uFrame.value = index; u.uSat.value = p.sat; u.uCon.value = p.con; u.uFadeK.value = p.fade; u.uFadeC.value.set(...p.fadeC); u.uLift.value.set(...p.lift); u.uGain.value.set(...p.gain);
    m.down.uniforms.uT.value = null; this.pass(m.fin, this.rt.fin);
  }
  show() { if (!this.m.copy) this.m.copy = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.FS_VERT, fragmentShader: 'precision highp float; uniform sampler2D uT; out vec4 o; void main(){ o=vec4(texelFetch(uT,ivec2(gl_FragCoord.xy),0).rgb,1.); }', uniforms: { uT: { value: this.rt.fin.texture } }, depthTest: false }); this.pass(this.m.copy, null); }
  read() { const b = this.buf ||= new Float32Array(this.w * this.h * 4); this.R.readRenderTargetPixels(this.rt.fin, 0, 0, this.w, this.h, b); return b; }
}
