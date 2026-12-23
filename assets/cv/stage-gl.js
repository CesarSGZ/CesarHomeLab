// A small WebGL2 renderer for the live career: one soft-shadowed key light, light from the
// sky panoramas, ambient occlusion, glass, bloom, and the same film look as the video.
// Light values arrive already multiplied by the exposure, so scenes can be blended.
import { VERT, COMMON, SURFACE, GGX } from './shading.js';
import { M4 } from './math.js';

const HEAD = '#version 300 es\n';
// Solid parts are drawn in one pass and glass or fading parts in another: each pass drops the rest.
const PART_VERT = HEAD + VERT.replace('void main() {', 'uniform float uGlass;\nvoid main() {').replace(/}\s*$/, '  if ((vX.z < -.004 || vMat == 8) != (uGlass > .5)) gl_Position = vec4(2., 2., 2., 1.);\n}');
const SCREEN_VERT = HEAD + 'out vec2 vP; void main(){ vP = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; gl_Position = vec4(vP, 0., 1.); }';

const HOLES = 'if (vMat == 15) { float hh = vSize.x; if (hh > .045) { float p = clamp(hh * 2.5, .16, .8), cx = (floor(vUv.x / p) + .5) * p, r = min(hh * .6, p * .36); if (vUv.x > p * .6 && length(vec2(vUv.x - cx, vUv.y)) < r) discard; } }';
const DEPTH_FRAG = HEAD + `precision highp float; precision highp int; in vec2 vUv; flat in vec2 vSize; flat in int vMat; void main() { ${HOLES} }`;

const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSH[9], uFloorC; uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform float uShadowR, uShadowOn; uniform sampler2D uAO; uniform vec2 uPx;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 irradiance(vec3 n) {
  return max(vec3(0.), uSH[0] + uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x + uSH[4] * (n.x * n.y) + uSH[5] * (n.y * n.z) + uSH[6] * (3. * n.y * n.y - 1.) + uSH[7] * (n.x * n.z) + uSH[8] * (n.x * n.x - n.z * n.z));
}
float shadow(vec3 p, vec3 n, float soft) {
  if (uShadowOn < .5) return 1.;
  p += n * uShadowR * .0022 * (1.6 - max(0., dot(n, uSunDir))); vec3 c = (uShadowM * vec4(p, 1.)).xyz * .5 + .5;
  if (any(greaterThan(abs(c - .5), vec3(.499)))) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.2831853, s = 0.; vec2 t = soft / vec2(textureSize(uShadow, 0));
  for (int i = 0; i < SHADOW_TAPS; i++) { float r = sqrt((float(i) + .5) / float(SHADOW_TAPS)), b = a + float(i) * 2.3999632; s += texture(uShadow, vec3(c.xy + vec2(cos(b), sin(b)) * r * t, c.z - .0004)); }
  return s / float(SHADOW_TAPS);
}`;

const SOLID_FRAG = HEAD + '#define DECALS\n' + COMMON + SURFACE + GGX + LIGHT + /* glsl */`
layout(location = 0) out vec4 o;
uniform sampler2D uEnvA, uEnvB; uniform float uSky, uStudio, uGlass, uEmit, uSpec; uniform vec3 uKey[4], uKeyC[4]; uniform int uKeys; uniform vec2 uYaw;
vec2 polar(vec3 d, float yaw) { return vec2((atan(d.z, d.x) - yaw) / 6.2831853, asin(clamp(d.y, -1., 1.)) / PI + .5); }
// The panoramas store light in stops: 16 of them, from 2^-10 to 2^6.
vec3 pano(vec3 d, float l) { vec3 c = vec3(0.); if (uSky < 1.) c += exp2(textureLod(uEnvA, polar(d, uYaw.x), l).rgb * 16. - 10.) * (1. - uSky); if (uSky > 0.) c += exp2(textureLod(uEnvB, polar(d, uYaw.y), l).rgb * 16. - 10.) * uSky; return c; }
vec3 softboxes(vec3 d, float w) {
  vec3 c = mix(vec3(.55, .57, .60), vec3(.95, .97, 1.), smoothstep(-.1, 1., d.y));
  if (d.y > .1) { vec2 p = d.xz / d.y; c += vec3(3.2, 3.1, 3.) * smoothstep(.1 + w * 2., -w * 2., max(abs(p.x) - 1.2, abs(abs(p.y + .2) - .9) - .42)) * smoothstep(.1, .25, d.y); }
  c += vec3(4., 3.7, 3.3) * smoothstep(.12 + w, -w, abs(d.y - .25) - .16) * smoothstep(.2 + w, -w, abs(atan(d.x, -d.z) + 1.9) - .45);
  c = mix(c, mix(c, uFloorC * 1.5, .55), smoothstep(.35, 0., d.y)); return mix(c, uFloorC * 1.35, smoothstep(0. + w * .3, -.12 - w * .3, d.y)) * uSpec;
}
vec3 mirror(vec3 r, float rough) { vec3 c = vec3(0.); if (uStudio < 1.) c += pano(r, log2(1. + 90. * rough * rough)) * (1. - uStudio); if (uStudio > 0.) c += softboxes(r, rough * .55) * uStudio; return c; }
void main() {
  vec3 V = normalize(uEye - vW), N = normalize(vN), G = cross(dFdx(vW), dFdy(vW)); if (dot(G, V) < 0.) G = -G; if (dot(N, G) < 0.) N = -N;
  float fade = max(0., -vX.z), nv = max(0., dot(N, V));
  if (vMat == 8) { float F = .04 + .96 * pow(1. - nv, 5.), k = 1. - fade * .85; vec3 H = normalize(V + uSunDir); o = vec4((mirror(reflect(-V, N), .08) * F + uSunCol * shadow(vW, N, 2.) * pow(max(0., dot(N, H)), 1800.) * 12.) * k, clamp(F + .10, 0., 1.) * k); return; }
  Surf s = surface(N, V); N = s.n; nv = max(1e-3, dot(N, V));
  float ao = uGlass > .5 ? 1. : texture(uAO, gl_FragCoord.xy * uPx).r;
  vec3 f0 = mix(vec3(.045), s.c, s.m), c = s.em * uEmit;
  c += brdf(s, N, V, uSunDir, .02) * uSunCol * shadow(vW, N, 2.4) * s.cav;
  c += s.c * (1. - s.m) * irradiance(N) * s.cav * ao;
  vec4 q = s.r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); vec2 ab = vec2(-1.04, 1.04) * (min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y) + q.zw;
  c += mirror(reflect(-V, N), s.r) * (f0 * ab.x + ab.y) * s.cav * clamp(pow(nv + ao, 1.6) - 1. + ao, 0., 1.);
  for (int i = 0; i < uKeys; i++) { vec3 l = uKey[i] - vW; c += brdf(s, N, V, normalize(l), .08) * uKeyC[i] * mix(.35, 1., ao) / (dot(l, l) + .02); }
  float a = uGlass > .5 ? mix(1., .03 + .55 * pow(1. - nv, 2.2), fade) : 1.;
  o = vec4(min(max(c, 0.), vec3(60.)) * a, a);
}`;

// The studio floor. A new colour arrives as a disc of paint that grows under the aircraft.
const FLOOR_VERT = HEAD + 'uniform mat4 uView, uProj; uniform float uFloorY; out vec3 vW; void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vW = vec3(p.x * 150., uFloorY, p.y * 150.); gl_Position = uProj * uView * vec4(vW, 1.); }';
const FLOOD = 'float flood(float h) { float a = clamp((uStudio * 2.7 - h - 1.) / .7, 0., 1.); return a * a * (3. - 2. * a); }';
const FLOOR_FRAG = HEAD + COMMON + LIGHT + /* glsl */`
in vec3 vW; out vec4 o; uniform vec3 uEye, uF0, uF1, uB0, uB1; uniform vec3 uDisc; uniform float uStudio;
${FLOOD}
void main() {
  float r = length(vW.xz - uDisc.xy), w = fwidth(r) + .01, k = 1. - smoothstep(uDisc.z - w, uDisc.z + w, r), a = flood(normalize(vW - uEye).y);
  vec3 c = mix(uF0, uF1, k) * (uSunCol * shadow(vW, vec3(0., 1., 0.), 3.2) * max(0., uSunDir.y) / PI + irradiance(vec3(0., 1., 0.)) * texture(uAO, gl_FragCoord.xy * uPx).r);
  c = mix(c, mix(uB0, uB1, k), smoothstep(34., 120., length(vW.xz))); o = vec4(c * a, a);
}`;
const FLOOR_DEPTH = HEAD + 'precision highp float; void main(){}';

const AO_FRAG = HEAD + /* glsl */`
precision highp float; in vec2 vP; out vec4 o; uniform highp sampler2D uDepth; uniform vec4 uProjK; uniform vec2 uShift, uNF; uniform float uRadius;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 pos(vec2 u) { float d = textureLod(uDepth, u, 0.).r * 2. - 1., z = 2. * uNF.x * uNF.y / (uNF.y + uNF.x - d * (uNF.y - uNF.x)); return vec3((u * 2. - 1. - uShift) * uProjK.xy * z, -z); }
void main() {
  vec2 u = vP * .5 + .5, t = 1. / vec2(textureSize(uDepth, 0)); vec3 p = pos(u); if (-p.z > uNF.y * .98) { o = vec4(1.); return; }
  vec3 l = p - pos(u - vec2(t.x, 0.)), r = pos(u + vec2(t.x, 0.)) - p, b = p - pos(u - vec2(0., t.y)), a = pos(u + vec2(0., t.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(a.z) ? b : a)); float R = uRadius / uProjK.y / -p.z * .5, s = 0., f = ign(gl_FragCoord.xy) * 6.2831853;
  for (int i = 0; i < AO_TAPS; i++) { float k = (float(i) + .5) / float(AO_TAPS), g = f + float(i) * 2.3999632; vec3 v = pos(u + vec2(cos(g) * uProjK.z, sin(g)) * R * k) - p; float d2 = dot(v, v); s += max(0., dot(v, n) - .004 * -p.z * .12) * max(0., 1. - d2 / (uRadius * uRadius)) / (d2 + .0006) ; }
  o = vec4(clamp(1. - s * uRadius * 1.55 / float(AO_TAPS), 0., 1.));
}`;
const BLUR_FRAG = HEAD + 'precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uT; void main(){ vec2 u = vP * .5 + .5, t = 1. / vec2(textureSize(uT, 0)); float s = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += textureLod(uT, u + (vec2(x, y) - 1.5) * t, 0.).r; o = vec4(s / 16.); }';
const DOWN_FRAG = HEAD + 'precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uT; uniform float uFirst; void main(){ vec2 u = vP * .5 + .5, t = 1. / vec2(textureSize(uT, 0)); vec3 s = vec3(0.); float w = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 c = min(textureLod(uT, u + vec2(x, y) * t * 1.6, 0.).rgb, vec3(40.)); float k = (uFirst > .5 ? 1. / (1. + max(c.r, max(c.g, c.b))) : 1.) * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); s += c * k; w += k; } o = vec4(s / w, 1.); }';
const UP_FRAG = HEAD + 'precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uT, uB; void main(){ vec2 u = vP * .5 + .5, t = 1.2 / vec2(textureSize(uT, 0)); vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += textureLod(uT, u + vec2(x, y) * t, 0.).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); o = vec4(textureLod(uB, u, 0.).rgb + s / 16., 1.); }';

const LOOK_FRAG = HEAD + COMMON + /* glsl */`
in vec2 vP; out vec4 o;
uniform sampler2D uScene, uBloom, uSkyA, uSkyB; uniform float uSky, uStudio, uBloomK, uVig, uGrain, uSat, uCon, uAspect, uFrame, uBackK; uniform vec3 uGain, uLift, uCamR, uCamU, uCamD, uB0, uB1, uSunD, uSunGlow; uniform vec2 uShift, uTan, uYaw; uniform vec4 uFlow;
${FLOOD}
// Khronos PBR Neutral keeps studio colours true; AgX gives the sky scenes their film response.
vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)), k = x < .08 ? x - 6.25 * x * x : .04; c -= k; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.)); }
vec3 curve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232; }
vec3 grade(vec3 c, float con, float sat) { c = pow(max(c, 0.), vec3(con)); float l = dot(c, vec3(.2126, .7152, .0722)); return l + sat * (c - l); }
vec3 film(vec3 v) {
  const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  const mat3 w = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
  v = curve((clamp(log2(m * max(v, 1e-10)), -12.47393, 4.026069) + 12.47393) / 16.499999); v = grade(v, uCon, uSat); return w * (v * uGain + uLift * (1. - v));
}
vec3 at(sampler2D t, vec3 d, float yaw) { vec2 u = vec2((atan(d.z, d.x) - yaw) / 6.2831853, asin(clamp(d.y, -1., 1.)) / PI + .5); vec2 s = vec2(textureSize(t, 0)); return textureLod(t, u, max(0., log2(uTan.y * 2. / 3.14159265 * s.y / uFlow.w))).rgb; }
// Clouds below slide aft. Two copies of the panorama, half a cycle apart, take turns.
vec3 sky(sampler2D t, vec3 d, float yaw) {
  vec3 p = d * (uFlow.y / max(-d.y, .012)); if (d.y > -.002) return at(t, d, yaw);
  float a = fract(uFlow.x), b = fract(uFlow.x + .5); return mix(at(t, normalize(p - vec3(0., 0., (a - .5) * uFlow.z)), yaw), at(t, normalize(p - vec3(0., 0., (b - .5) * uFlow.z)), yaw), abs(a * 2. - 1.));
}
void main() {
  vec2 u = vP * .5 + .5; vec4 s = textureLod(uScene, u, 0.); vec3 c = mix(s.rgb, textureLod(uBloom, u, 0.).rgb / 5., uBloomK), d = normalize(uCamR * (vP.x - uShift.x) * uTan.x + uCamU * (vP.y - uShift.y) * uTan.y - uCamD), bg = vec3(0.);
  float r = length(vP * vec2(uAspect, 1.) / 2.04), v = mix(1., 1. / pow(1. + r * r * .55, 2.), uVig), a = flood(d.y); c *= v;
  if (a < 1. && s.a < .999) { if (uSky < 1.) bg += sky(uSkyA, d, uYaw.x) * (1. - uSky); if (uSky > 0.) bg += sky(uSkyB, d, uYaw.y) * uSky; bg *= mix(1., v, .7); }
  // The sun: a small disc and a wide glow that also veils what stands in front of it.
  float cs = max(0., dot(d, uSunD)); vec3 halo = uSunGlow * (.55 * pow(cs, 900.) + .34 * pow(cs, 90.) + .20 * pow(cs, 12.)); bg = 1. - (1. - bg) * (1. - min(halo + uSunGlow * smoothstep(.999945, .999965, cs) * step(-.004, d.y), vec3(1.)));
  // The studio wall joins the light of the scene before the tone curve, so it meets the floor without a line.
  float k = max(uStudio, a * (1. - s.a)); bg *= 1. - a;
  vec3 t = vec3(0.); if (k < 1.) t += film(c) * (1. - k); if (k > 0.) t += grade(pow(max(neutral(c + mix(uB0, uB1, uBackK) * v * a * (1. - s.a)), 0.), vec3(1. / 2.2)), 1.04, 1.06) * k;
  t = 1. - (1. - bg * (1. - s.a)) * (1. - clamp(t, 0., 1.)) * (1. - halo * s.a * .45);
  float g = h12(gl_FragCoord.xy + fract(uFrame * .7193) * 911.) + h12(gl_FragCoord.xy * 1.31 + fract(uFrame * .3171) * 613.) - 1.;
  o = vec4(clamp(t + g * uGrain, 0., 1.), 1.);
}`;

export function createRenderer(canvas, { lite = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  gl.getExtension('OES_texture_float_linear');
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), SH = lite ? 1024 : 2048;

  function program(vs, fs, defs = {}) {
    const p = gl.createProgram(), D = Object.entries(defs).map(([k, v]) => `#define ${k} ${v}\n`).join('');
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src.replace(HEAD, HEAD + D)); gl.compileShader(s); gl.attachShader(p, s); }
    ['position', 'normal', 'uv', 'aSize', 'aSA', 'aMat', 'aPart'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return { p };
  }
  // Compile everything first and only then ask for results, so the browser can work in parallel.
  const taps = { SHADOW_TAPS: lite ? 5 : 9, AO_TAPS: lite ? 7 : 12 }, light = s => (lite ? s.replace('i < 4', 'i < 2').replace('return a; }', 'return a * 1.25; }') : s);
  const P = {
    solid: program(PART_VERT, light(SOLID_FRAG), taps), depth: program(PART_VERT, DEPTH_FRAG), floor: program(FLOOR_VERT, FLOOR_FRAG, taps), floorDepth: program(FLOOR_VERT, FLOOR_DEPTH),
    ao: program(SCREEN_VERT, AO_FRAG, taps), blur: program(SCREEN_VERT, BLUR_FRAG), down: program(SCREEN_VERT, DOWN_FRAG), up: program(SCREEN_VERT, UP_FRAG), look: program(SCREEN_VERT, LOOK_FRAG)
  };
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const compiled = async () => {
    if (parallel) while (Object.values(P).some(q => !gl.getProgramParameter(q.p, parallel.COMPLETION_STATUS_KHR))) { await new Promise(r => setTimeout(r, 16)); if (gl.isContextLost()) throw new Error('context lost'); }
    for (const [k, q] of Object.entries(P)) {
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(`${k}: ${gl.getProgramInfoLog(q.p)} ${gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join(' ')}`);
      q.u = {}; let unit = 0; for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i), name = a.name.replace('[0]', ''), sampler = a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW; q.u[name] = { at: gl.getUniformLocation(q.p, a.name), type: a.type, unit: sampler ? unit++ : -1 }; }
    }
  };

  let now = null;
  const use = (q, ...sets) => { now = q; gl.useProgram(q.p); for (const [k, u] of Object.entries(q.u)) for (const s of sets) if (s[k] !== undefined) put(u, s[k]); };
  function put(u, v) {
    if (u.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.at, u.unit); return; }
    switch (u.type) {
      case gl.FLOAT: gl.uniform1f(u.at, v); break; case gl.INT: gl.uniform1i(u.at, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break; default: gl.uniformMatrix4fv(u.at, false, v);
    }
  }
  const tex = (w, h, inner, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1, compare = false } = {}) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, inner, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return t;
  };
  const fbo = (color, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); return f; };
  const shadowT = tex(SH, SH, gl.DEPTH_COMPONENT24, { compare: true }), shadowF = fbo(null, shadowT), white = tex(1, 1, gl.R8, { filter: gl.NEAREST });
  gl.bindTexture(gl.TEXTURE_2D, white); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  const none = gl.createVertexArray(); let S = null, frame = 0;

  // Every buffer that depends on the size of the picture.
  function resize(w, h) {
    if (S && S.w === w && S.h === h) return;
    if (S) { S.tex.forEach(t => gl.deleteTexture(t)); S.fbo.forEach(f => gl.deleteFramebuffer(f)); S.rb.forEach(r => gl.deleteRenderbuffer(r)); }
    canvas.width = w; canvas.height = h; const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1);
    S = { w, h, a, b, tex: [], fbo: [], rb: [] }; const T = (...x) => { const t = tex(...x); S.tex.push(t); return t; }, F = (...x) => { const f = fbo(...x); S.fbo.push(f); return f; };
    const rb = fmt => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); S.rb.push(r); return r; };
    S.ms = gl.createFramebuffer(); S.fbo.push(S.ms); const c = rb(gl.RGBA16F), d = rb(gl.DEPTH_COMPONENT24); gl.bindFramebuffer(gl.FRAMEBUFFER, S.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no multisampled float target');
    S.scene = T(w, h, gl.RGBA16F); S.sceneF = F(S.scene); S.depth = T(a, b, gl.DEPTH_COMPONENT24, { filter: gl.NEAREST }); S.depthF = F(null, S.depth); S.ao0 = T(a, b, gl.R8); S.ao0F = F(S.ao0); S.ao = T(a, b, gl.R8); S.aoF = F(S.ao);
    S.bloom = []; for (let i = 0, x = a, y = b; i < 5; i++, x = Math.max(2, x >> 1), y = Math.max(2, y >> 1)) { const t = T(x, y, gl.RGBA16F), v = T(x, y, gl.RGBA16F); S.bloom.push({ x, y, t, v, tF: F(t), vF: F(v) }); }
  }

  // Geometry of one model, plus the texture that moves its parts.
  function model(m) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const attr = (i, a, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
    attr(0, m.position, 3); attr(1, m.normal, 3); attr(2, m.uv, 2); attr(3, m.size, 2); attr(4, m.sa, 2); attr(5, m.mat, 1); attr(6, m.part, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const W = 256, H = Math.ceil(m.parts.length / W); return { vao, count: m.index.length, data: new Float32Array(W * 3 * H * 4), W: W * 3, H, tex: tex(W * 3, H, gl.RGBA32F, { filter: gl.NEAREST }), dirty: true };
  }
  function picture(bitmap) {
    const w = bitmap.width, h = bitmap.height, t = tex(w, h, gl.RGBA8, { wrap: gl.REPEAT, levels: Math.floor(Math.log2(Math.max(w, h))) + 1 });
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); gl.generateMipmap(gl.TEXTURE_2D); return t;
  }

  const target = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
  const screen = (q, f, w, h, set) => { target(f, w, h); use(q, set); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const parts = (q, F, glass) => { for (const a of F.actors) { if (glass && !a.glass) continue; use(q, a.u, { ...F.u, uParts: a.gpu.tex, modelMatrix: a.matrix, uGlass: glass ? 1 : 0 }); gl.bindVertexArray(a.gpu.vao); gl.drawElements(gl.TRIANGLES, a.gpu.count, gl.UNSIGNED_INT, 0); } };

  // F: one frame described by the choreography (see stage-show.js).
  function render(F) {
    const u = F.u; frame++;
    for (const a of F.actors) if (a.gpu.dirty) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.gpu.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, a.gpu.W, a.gpu.H, gl.RGBA, gl.FLOAT, a.gpu.data); a.gpu.dirty = false; }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    if (u.uShadowOn > .5) {
      const view = F.sunView, proj = M4.ortho(u.uShadowR * 1.02, 0, u.uShadowR * 4); u.uShadowM = M4.mul(proj, view);
      target(shadowF, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); const cam = { uView: u.uView, uProj: u.uProj }; u.uView = view; u.uProj = proj; parts(P.depth, F, false); Object.assign(u, cam); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    target(S.depthF, S.a, S.b); gl.clear(gl.DEPTH_BUFFER_BIT); parts(P.depth, F, false); if (u.uStudio > 0) { use(P.floorDepth, u); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.DEPTH_TEST);
    screen(P.ao, S.ao0F, S.a, S.b, { ...u, uDepth: S.depth, uProjK: [u.uTan[0], u.uTan[1], S.b / S.a, 0], uRadius: F.aoRadius }); screen(P.blur, S.aoF, S.a, S.b, { uT: S.ao0 });

    Object.assign(u, { uShadow: shadowT, uAO: S.ao, uPx: [1 / S.w, 1 / S.h] });
    target(S.ms, S.w, S.h); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); parts(P.solid, F, false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (u.uStudio > 0) { use(P.floor, u); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthMask(false); parts(P.solid, F, true); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.sceneF); gl.blitFramebuffer(0, 0, S.w, S.h, 0, 0, S.w, S.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);

    let src = S.scene; S.bloom.forEach((b, i) => { screen(P.down, b.tF, b.x, b.y, { uT: src, uFirst: i ? 0 : 1 }); src = b.t; });
    for (let i = S.bloom.length - 2; i >= 0; i--) { const b = S.bloom[i]; screen(P.up, b.vF, b.x, b.y, { uT: src, uB: b.t }); src = b.v; }
    screen(P.look, null, S.w, S.h, { ...u, uScene: S.scene, uBloom: src, uFrame: frame % 64, uAspect: S.w / S.h, uFlow: [...F.flow, S.h] });
  }
  return { gl, compiled, resize, model, picture, render, white, get size() { return S; }, dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
