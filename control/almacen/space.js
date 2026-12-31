// MUELLE 9: what there is outside. The sky, the world below with its air, clouds and rings, its moon, and the paint of everything that flies out there.
// The worlds are drawn beforehand (tools/almacen-assets/planets.py); here they only turn and take the light.
import * as T from '../vendor/three.module.min.js';
import { GU } from './kit.js';
import { world } from './scan.js';
// halo: the colour of the air and how thick; air: 0 none; spin; tilt of the axis; ring; glow: 1 cities at night, 2 lava; rel: how much the relief shows
export const WORLD = [
  { id: '0', halo: '#4f93ff', air: 1, spin: 0.0042, rel: 1, glow: 1, turn: 1.7, name: 'Ribera' }, { id: '1', halo: '#e8bd86', air: 0.55, spin: 0.009, rel: 0, ring: '#e9d3ad', turn: 0.4, name: 'Oro Viejo' }, { id: '2', halo: '#9bd8ff', air: 0.6, spin: 0.0036, rel: 0.8, turn: 0, name: 'Nevera' }, { id: '3', halo: '#ff9d6a', air: 0.42, spin: 0.004, rel: 1, turn: 2, name: 'Óxido' },
  { id: '4', halo: '#a58cff', air: 0.6, spin: 0.009, rel: 0, ring: '#cfc4f5', turn: 0.7, name: 'Violeta' }, { id: '5', halo: '#ff6a2a', air: 0.7, spin: 0.0036, rel: 1, glow: 2, turn: 0, name: 'Fragua' }, { id: '6', halo: '#5fe8c4', air: 0.9, spin: 0.004, rel: 1, glow: 1, turn: 0.5, name: 'Esmeralda' },
];
// Where the light comes from out there, for the world and for the ships.
export const SUN = new T.Vector3(0.66, 0.52, 0.4).normalize();
const C = c => ({ value: new T.Color(c) }), tx = v => ({ value: v || null });
let blank = null; const none = () => blank ||= Object.assign(new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), { needsUpdate: true });
// The rings from the inside out: brightness and how much they cover.
const ringTex = seed => { const n = 1024, d = new Uint8Array(n * 4), h = i => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }, v = (x, f) => { const a = x * f, i = Math.floor(a), t = a - i; return h(i + f) * (1 - t) + h(i + 1 + f) * t; }; for (let i = 0; i < n; i++) { const x = i / n, k = v(x, 9) * 0.45 + v(x, 34) * 0.3 + v(x, 120) * 0.16 + v(x, 400) * 0.09, gap = Math.min(1, Math.abs(x - 0.64) / 0.022) ** 3 * Math.min(1, Math.abs(x - 0.9) / 0.006), a = Math.min(1, x / 0.12) * Math.min(1, (1 - x) / 0.03) * gap * (x < 0.3 ? 0.25 + k * 0.5 : 0.5 + k * 0.6); d.set([120 + k * 160, 0, 0, Math.min(255, a * 255)].map(q => Math.min(255, q)), i * 4); } const t = new T.DataTexture(d, n, 1); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };

const FRAG = `
varying vec3 w; uniform float t, spin, turn, rel, glow, air, ringed, seed; uniform vec3 sun, halo, ringc; uniform sampler2D sky, pc, pn, px, py, pm, mc, mx, my, rt;
#define PI 3.14159265
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 uvOf(vec3 o){ return vec2(atan(o.x, o.z) / (2. * PI) + .5, .5 - asin(clamp(o.y, -1., 1.)) / PI); }
void grads(vec2 u, out vec2 a, out vec2 b){ a = dFdx(u); b = dFdy(u); a.x -= floor(a.x + .5); b.x -= floor(b.x + .5); a = clamp(a, -.02, .02); b = clamp(b, -.02, .02); }
mat3 axis(vec3 n, float a){ vec3 x = normalize(cross(n, vec3(0., 0., 1.))), z = cross(x, n); float c = cos(a), s = sin(a); return transpose(mat3(x * c - z * s, n, x * s + z * c)); }
void main(){
 vec3 d = normalize(w); if (d.z > -.03) { gl_FragColor = vec4(0., 0., 0., 1.); return; } vec2 q = d.xy / -d.z * 12.; float one = max(length(dFdx(q)), length(dFdy(q)));
 // The sky: the great band first, then the near stars, each one as small as a dot can be.
 vec2 sq = mat2(.86, .51, -.51, .86) * q; vec3 band = texture2D(sky, vec2(sq.x * .0135 + .56 + seed * .13, sq.y * -.021 + .53)).rgb, c = band * band * .5 + vec3(.0012, .0016, .003); float many = dot(band, vec3(.4));
 for (int i = 0; i < 4; i++) { float k = 1.1 + float(i) * float(i) * .62; vec2 g = q * k + float(i) * 17.7 + seed, id = floor(g); float r = h(id); if (r > .62 - many * .5) { vec2 p = (fract(g) - .5 - (vec2(h(id + 3.1), h(id + 7.7)) - .5) * .8) / k; float b = pow(h(id + 1.3), 9.) * 5. + .16, s = one * (.62 + .5 * smoothstep(1., 4., b)); float kd = dot(p, p) / (s * s); vec3 tint = mix(vec3(1., .74, .52), vec3(.62, .78, 1.), smoothstep(.15, .85, h(id + 5.9))); c += tint * b * exp(-kd * 1.6) * .75; } }
 // The moon.
 { const float R = .74; vec2 p = q - vec2(-6.3, 2.05); float r = length(p); vec3 N = vec3(p, sqrt(max(0., R * R - r * r))) / R; mat3 M = axis(normalize(vec3(.2, .95, .2)), t * .0016 + seed); vec3 o = M * N; vec2 u = uvOf(o), a, b; grads(u, a, b); float in1 = smoothstep(R + one, R - one, r); if (in1 > 0.) { vec3 E = normalize(vec3(o.z, 0., -o.x)), Y = cross(E, o) * -1.; float e = textureGrad(mx, u, a, b).r * 2. - 1., n = textureGrad(my, u, a, b).r * 2. - 1.; vec3 nn = normalize(o - 1.15 * (e * E + n * Y)); float l = max(0., dot(nn, M * sun)); vec3 al = textureGrad(mc, u, a, b).rgb; c = mix(c, al * (l * 1.5 * smoothstep(-.02, .12, dot(N, sun)) + halo * .012), in1); } }
 // The world.
 const float R = 8.6; vec2 p = q - vec2(3.1, -6.75); float r = length(p), in1 = smoothstep(R + one, R - one, r); vec3 N = vec3(p, sqrt(max(0., R * R - r * r))) / R, rn = normalize(vec3(-.3, .91, .3)); mat3 M = axis(ringed > .5 ? rn : normalize(vec3(-.36, .9, .12)), t * spin + turn); vec3 o = M * N, L = M * sun; vec2 u = uvOf(o), a, b; grads(u, a, b); float mu = dot(N, sun), low = clamp(dot(p / max(r, .001), normalize(sun.xy)), -1., 1.);
 if (in1 > 0.) {
  float cl = max(.12, length(o.xz)); vec3 E = vec3(o.z, 0., -o.x) / cl, Y = cross(o, E); float lat = u.y; vec3 al = textureGrad(pc, u, a, b).rgb, nn = o; float mask = .5; if (rel > 0.) { float e = textureGrad(px, u, a, b).r * 2. - 1., n = textureGrad(py, u, a, b).r * 2. - 1.; mask = textureGrad(pm, u, a, b).r; nn = normalize(o - rel * (.16 + .5 * smoothstep(0., .5, mu)) * (e * E + n * Y)); }
  float day = smoothstep(-.05, .2, mu), l = max(0., dot(nn, L)); vec3 warm = mix(vec3(1., .42, .16), vec3(1., .97, .92), smoothstep(-.02, .34, mu)); vec3 s = al * l * day * warm * 1.55;
  vec2 to = vec2(dot(L, E) / (2. * PI * cl), -dot(L, Y) / PI); float cloud = 0., shade = 0.; if (rel > 0.) { vec2 cu = u + vec2(t * .00012, 0.); cloud = textureGrad(pn, cu, a, b).r; float off = .0055 / max(.3, mu); shade = textureGrad(pn, cu + to * off, a, b).r; float thick = textureGrad(pn, cu + to * .0022, a * 2., b * 2.).r;
   float sea = (1. - smoothstep(.08, .3, mask)) * step(glow, 1.5); vec3 H = normalize(sun + vec3(0., 0., 1.)); float sp = max(0., dot(N, H)); s += warm * sea * day * (pow(sp, 420.) * 1.1 + pow(sp, 60.) * .22) ; s *= 1. - .72 * shade * (1. - cloud); vec3 top = vec3(.96, .97, 1.) * warm * max(0., mu * .92 + .1) * day * 1.35 * (1. - .42 * thick * (1. - cloud * .45)); s = mix(s, top, min(1., cloud * 1.08));
   if (glow > .5 && glow < 1.5) s += vec3(1., .66, .3) * pow(max(0., mask * 2. - 1.), 1.3) * smoothstep(.1, -.12, mu) * (1. - cloud * .8) * 2.6; if (glow > 1.5) { float f = max(0., mask * 2. - 1.); s += (vec3(1., .16, .02) * f + vec3(1., .6, .15) * f * f * f * 1.6) * 2.7 * (1. - cloud * .7) * (.85 + .15 * sin(t * .7 + o.x * 9.)); } }
  if (ringed > .5) { vec3 S = N * R; float k = -dot(rn, S) / dot(rn, sun); if (k > 0.) { float rr = length(S + sun * k) / R; float x = (rr - 1.28) / 1.02; if (x > 0. && x < 1.) s *= 1. - .78 * texture2D(rt, vec2(x, .5)).a; } }
  // The air: thicker the more sideways one looks, blue towards the light and red where the night begins.
  float f = pow(clamp(1. - N.z, 0., 1.), 2.6), sun1 = smoothstep(-.18, .5, mu); s = mix(s, s * (1. - .4 * f), air); s += mix(vec3(1., .36, .12), halo, smoothstep(-.1, .32, mu)) * air * sun1 * (.045 + 1.05 * f); c = mix(c, s, in1);
 }
 { float e = max(0., (r - R) / R), lit = smoothstep(-.42, .6, low); c += (1. - in1) * mix(vec3(1., .4, .16), halo, smoothstep(-.1, .4, low)) * air * lit * (exp(-e * 95.) * 1.15 + exp(-e * 24.) * .16); }
 if (ringed > .5) { vec3 P = vec3(p, -(rn.x * p.x + rn.y * p.y) / rn.z); float rr = length(P) / R, x = (rr - 1.28) / 1.02; if (x > 0. && x < 1. && (P.z > 0. || r > R)) { vec4 k = texture2D(rt, vec2(x, .5)); float ls = dot(P, sun), side = length(P - sun * ls) / R, dark = ls < 0. ? smoothstep(.97, 1.02, side) : 1.; float front = P.z > 0. ? 1. : 1. - in1; c = mix(c, ringc * k.r * (.03 + .95 * dark), k.a * .94 * front); } }
 gl_FragColor = vec4(c, 1.);
 #ifdef PLAIN
 #include <colorspace_fragment>
 #endif
}`;

export const SPACE = {
  // One picture behind everything: it is only worked out where nothing else has been drawn.
  window(set, place) {
    const W = WORLD[place % WORLD.length], P = world.at(W.id) || {}, S = world.at('luna') || {}, K = world.at('cielo') || {}; this.world = W; const m = new T.ShaderMaterial({ depthWrite: false, defines: this.Q.lens ? {} : { PLAIN: 1 }, uniforms: { t: GU.time, spin: { value: W.spin }, turn: { value: W.turn }, rel: { value: P.x ? W.rel : 0 }, glow: { value: W.glow || 0 }, air: { value: W.air }, ringed: { value: W.ring ? 1 : 0 }, seed: { value: (place % 7) * 1.37 }, sun: { value: SUN }, halo: C(W.halo), ringc: C(W.ring || '#fff'), sky: tx(K.c || none()), pc: tx(P.c || none()), pn: tx(P.n || none()), px: tx(P.x || none()), py: tx(P.y || none()), pm: tx(P.m || none()), mc: tx(S.c || none()), mx: tx(S.x || none()), my: tx(S.y || none()), rt: tx(W.ring ? this.rings = ringTex(place % 7) : none()) },
      vertexShader: 'varying vec3 w; void main(){ vec4 a = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); w = (inverse(viewMatrix) * vec4(a.xyz / a.w, 0.)).xyz; gl_Position = vec4(position.xy, .999999, 1.); }', fragmentShader: FRAG }); const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = 5; set.add(q);
  },
};

// ---------------- The paint of what flies out there ----------------
// Its own light (one hard sun, what the world gives back, and the dark), because the lamps of the hall do not reach. The colours of the pieces are those of kit.js.
export function hullMaterial(tone = '#ffffff', halo = '#88aaff', o = {}) {
  return new T.ShaderMaterial({ defines: { ...(o.plain ? { PLAIN: 1 } : {}), ...(o.map ? { MAP: 1 } : {}) }, uniforms: { pan: { value: o.pan ?? 1 }, tone: C(tone), halo: C(halo), sun: { value: SUN }, det: GU.det, on: GU.on, t: GU.time, lamp: { value: 1 }, map: tx(o.map), fade: { value: 1 } },
    vertexShader: `${o.map ? 'varying vec2 uu;' : 'attribute vec3 aPaint; attribute vec4 aMat; varying vec3 pt; varying vec4 mt;'} varying vec3 n, l, e; void main(){ ${o.map ? 'uu = uv;' : 'pt = aPaint; mt = aMat;'} l = position; vec4 p = modelMatrix * vec4(position, 1.); n = mat3(modelMatrix) * normal; e = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform vec3 tone, halo, sun; uniform sampler2D det, map; uniform float on, t, lamp, fade, pan; ${o.map ? 'varying vec2 uu;' : 'varying vec3 pt; varying vec4 mt;'} varying vec3 n, l, e;
float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){ vec3 N = normalize(n), V = normalize(e), G = abs(normalize(cross(dFdx(l), dFdy(l)))); vec2 q = G.y > G.x && G.y > G.z ? l.xz : G.x > G.z ? l.zy : l.xy; vec3 al; float ro = .5, me = .3, gl = 0., own = 0.;
#ifdef MAP
 al = pow(texture2D(map, uu).rgb, vec3(.72)) * 1.7 * tone; me = 0.;
#else
 al = pt * mix(vec3(1.), tone, mt.x); ro = mt.y; me = mt.z; gl = mt.w;
 if (gl < .1 && pan > 0.) { vec2 c = q * vec2(1.9, 3.1) * pan, id = floor(c); c.x = c.x * (.6 + .8 * hh(id.yy)) + hh(id.yy + 3.) * 9.; id = floor(c); vec2 f = fract(c); float px = fwidth(c.x) + fwidth(c.y), seam = smoothstep(.018 + px, .018, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y))) * smoothstep(.6, .1, px); al *= (.9 + .16 * hh(id)) * (1. - .34 * seam); ro += (hh(id + 7.) - .5) * .18; if (on > .5) al *= .72 + .5 * texture2D(det, q * .23).g; }
#endif
 float d = max(0., dot(N, sun)); vec3 H = normalize(sun + V), R = reflect(-V, N); float a = clamp(ro, .08, 1.); a *= a; float nh = max(0., dot(N, H)), k = nh * nh * (a * a - 1.) + 1., s = a * a / (3.14 * k * k) * .25, fr = pow(clamp(1. - dot(N, V), 0., 1.), 4.); vec3 f0 = mix(vec3(.04), al, me), air = halo * (.05 + .3 * smoothstep(.1, 1., -dot(N, normalize(vec3(-.35, .75, .5)))));
 vec3 c = al * (1. - me * .8) * (d * 1.45 * vec3(1., .96, .9) + air + .03 + .3 * max(0., N.z)); c += f0 * min(s, 14.) * d * 2.2; c += (f0 + fr * .35) * (halo * .35 * smoothstep(.05, -.7, R.y) + .05 + 1.4 * pow(max(0., dot(R, sun)), 24.)) * (1. - ro * .7); c += halo * fr * .22; c += al * gl * 2.4 * lamp; gl_FragColor = vec4(c * fade, 1.);
#ifdef PLAIN
 gl_FragColor.rgb = min(gl_FragColor.rgb, 1.);
 #include <colorspace_fragment>
#endif
}` });
}
// The glass of a helmet out there: only its edge and the sun on it.
export const bubble = plain => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { sun: { value: SUN } }, vertexShader: 'varying vec3 n, e; void main(){ vec4 p = modelMatrix * vec4(position, 1.); n = mat3(modelMatrix) * normal; e = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `varying vec3 n, e; uniform vec3 sun; void main(){ vec3 N = normalize(n), V = normalize(e); float f = pow(clamp(1. - abs(dot(N, V)), 0., 1.), 3.), s = pow(max(0., dot(reflect(-V, N), sun)), 90.); gl_FragColor = vec4(vec3(.6, .8, 1.) * f * .8 + s * 2.5 + .02, 1.);${plain ? '\n#include <colorspace_fragment>' : ''} }` });
