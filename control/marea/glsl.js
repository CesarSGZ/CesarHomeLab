// ÚLTIMA SEÑAL: what every shader shares. One set of numbers for the whole world (the hour, the sun, the lamps, the wind) and the pieces of shader that turn
// them into light: noise, air, shadows of the sun in three rings, lamps, and how each surface answers.
import * as THREE from '../vendor/three.module.min.js';

export const PL = 12;
// What the shaders have to know of the quality: how many dots for each shadow, how many lamps.
export const DEF = { SH_N: 5, SH_PX: '0.00048828', PL_N: 9, HI: 1, TRI3: 1 };
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), num = v => ({ value: v });
export const GU = {
  uT: num(0), uFr: num(0), uWind: v4(0.8, 0.6, 1, 0), uEye: v3(),
  uSunD: v3(0, 1, 0), uSunC: v3(3, 3, 3), uTop: v3(0.2, 0.3, 0.8), uLow: v3(0.9, 0.7, 0.7), uGlow: v3(1, 0.7, 0.5), uGnd: v3(0.2, 0.2, 0.2), uNight: num(0), uWet: v4(0, 0, 0, 0),
  // Fog: how thick, how fast it thins with height, from what height, how much the sun lights it.
  uFog: v4(0.004, 0.03, 0, 1), uScan: v4(0, 0, 0, 0),
  uCasM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] }, uCasT: v4(0.01, 0.04, 0.2, 3), uSha: num(null),
  uPL: { value: Array.from({ length: PL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uPC: { value: Array.from({ length: PL }, () => new THREE.Vector3()) }, uPN: num(0),
  uNoi: num(null), uGrd: num(null), uRim: num(0), uDep: num(null), uCol: num(null), uVol: num(null), uVon: num(0), uRes: v4(1, 1, 1, 1), uNF: v4(0.05, 1500, 0, 0),
  // The pictures that the graphics card has painted: what covers things (colour and height; slope, roughness and shade) and what is cut out (leaves).
  uCan: num(null), uBox: v4(0, 0, 1, 0), uMat: num(null), uRel: num(null), uCut: num(null), uCur: num(null),
  // The bones of everything that lives: a row for each creature, three dots for each bone (herd.js).
  uBon: num(null),
};

// ---- Noise ---- by hand where it has to be exact, from a small picture where it only has to look good.
export const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
 float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); } float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
 float fb(vec2 p){ return vn(p) * 0.5 + vn(p * 2.03 + 7.0) * 0.27 + vn(p * 4.1 + 3.0) * 0.15 + vn(p * 8.3) * 0.08; }`;
// Two small pictures that repeat without a seam. The first holds heights: soft clouds, cells, something rough and pure chance. The second, how the rough and the cells slope.
export function noisePics(n = 256) {
  const rnd = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })(), lat = p => { const a = new Float32Array(p * p * 2); for (let i = 0; i < p * p; i++) { const q = rnd() * 6.2832; a[i * 2] = Math.cos(q); a[i * 2 + 1] = Math.sin(q); } return a; };
  const grad = (L, p, x, y) => { const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = i % p, b = (i + 1) % p, c = (j % p) * p, d = ((j + 1) % p) * p, s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10), A = L[(c + a) * 2] * u + L[(c + a) * 2 + 1] * v, B = L[(c + b) * 2] * (u - 1) + L[(c + b) * 2 + 1] * v, C = L[(d + a) * 2] * u + L[(d + a) * 2 + 1] * (v - 1), D = L[(d + b) * 2] * (u - 1) + L[(d + b) * 2 + 1] * (v - 1); return (A + (B - A) * s) * (1 - t) + (C + (D - C) * s) * t; };
  const L = [4, 8, 16, 32, 64, 6, 12, 24, 48, 96].map(p => [p, lat(p)]), pts = [7, 15, 31].map(p => { const a = new Float32Array(p * p * 2); for (let i = 0; i < a.length; i++) a[i] = rnd(); return [p, a]; }), cell = (P, x, y) => { const [p, a] = P, X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y); let d = 9, e = 9; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const k = (((j + b + p) % p) * p + ((i + c + p) % p)) * 2, dx = i + c + a[k] - X, dy = j + b + a[k + 1] - Y, q = dx * dx + dy * dy; if (q < d) { e = d; d = q; } else if (q < e) e = q; } return Math.sqrt(e) - Math.sqrt(d); };
  const H = [0, 1, 2].map(() => new Float32Array(n * n)), o = new Uint8Array(n * n * 4), g = new Uint8Array(n * n * 4), c = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, k = j * n + i; let s = 0, r = 0, a = 0.5; for (let q = 0; q < 5; q++) { s += grad(L[q][1], L[q][0], x, y) * a; r += (1 - Math.abs(grad(L[5 + q][1], L[5 + q][0], x, y)) * 2.2) * a; a *= 0.55; } H[0][k] = 0.5 + s * 0.95; H[1][k] = Math.min(1, cell(pts[0], x, y) * 1.5) * 0.5 + Math.min(1, cell(pts[1], x, y) * 1.5) * 0.32 + Math.min(1, cell(pts[2], x, y) * 1.5) * 0.18; H[2][k] = r * 0.95 - 0.08; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, q = k * 4, l = j * n + ((i + n - 1) % n), r = j * n + ((i + 1) % n), u = ((j + n - 1) % n) * n + i, d = ((j + 1) % n) * n + i, S = n * 0.032; o[q] = c(H[0][k]); o[q + 1] = c(H[1][k]); o[q + 2] = c(H[2][k]); o[q + 3] = rnd() * 255; g[q] = c(0.5 + (H[2][r] - H[2][l]) * S); g[q + 1] = c(0.5 + (H[2][d] - H[2][u]) * S); g[q + 2] = c(0.5 + (H[1][r] - H[1][l]) * S); g[q + 3] = c(0.5 + (H[1][d] - H[1][u]) * S); }
  return [o, g].map(a => { const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
}

export const ready = () => { if (!GU.uNoi.value) [GU.uNoi.value, GU.uGrd.value] = noisePics(256); };

// ---- Air ---- the same function paints the sky, the fog and what the water mirrors, so nothing shows where one ends and the other begins.
export const AIR = `uniform vec3 uEye, uSunD, uSunC, uTop, uLow, uGlow, uGnd; uniform vec4 uFog; uniform float uNight, uT; uniform sampler2D uNoi;
 vec3 air(vec3 v){ float h = max(v.y, 0.0), s = max(dot(v, uSunD), 0.0), z = exp(-h * 3.4); vec3 c = mix(uTop, uLow, z); return mix(c, uGlow, s * s * s * z * 0.7) + uSunC * (pow(s, 9.0) * 0.022 + pow(s, 70.0) * 0.07) * uFog.w; }
 float haze(vec3 P){ vec3 d = P - uEye; float k = uFog.y, a = uFog.x * exp(-max(uEye.y - uFog.z, -20.0) * k), t = d.y * k; return a * length(d) * (abs(t) > 1e-3 ? (1.0 - exp(-t)) / t : 1.0); }
 vec3 mist(vec3 c, vec3 P){ return mix(air(normalize(P - uEye)), c, exp(-haze(P))); }`;

// ---- Light ----
const SHADOW = `
 #ifdef PHOTO
 uniform float uFr; float shade(vec3 P, vec3 n){ return 1.0; }
 #else
 uniform highp sampler2DShadow uSha; uniform mat4 uCasM[3]; uniform vec4 uCasT; uniform float uFr;
 float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
 #ifdef SH_V
 float tapS(int i, vec3 c, float t){ return texture(uSha, vec3((clamp(c.xy, 0.002, 0.998) + vec2(float(i & 1), float(i >> 1))) * 0.5, c.z)); }
 #else
 float tapS(int i, vec3 c, float t){ vec2 o = vec2(float(i & 1), float(i >> 1)); float r = max(1.1, (i == 0 ? 0.034 : i == 1 ? 0.075 : 0.26) / t) * SH_PX, s = 0.0, a = ign(gl_FragCoord.xy + uFr * 5.588) * 6.2832;
  for (int k = 0; k < SH_N; k++) { float q = a + float(k) * 2.39996; vec2 e = vec2(cos(q), sin(q)) * r * sqrt((float(k) + 0.5) / float(SH_N)); s += texture(uSha, vec3((clamp(c.xy + e, 0.002, 0.998) + o) * 0.5, c.z)); } return s / float(SH_N); }
 #endif
 float shade(vec3 P, vec3 n){ float nl = max(dot(n, uSunD), 0.0), b = 0.6 + 2.2 * sqrt(1.0 - nl * nl); for (int i = 0; i < 3; i++) { if (float(i) >= uCasT.w) break; float t = i == 0 ? uCasT.x : i == 1 ? uCasT.y : uCasT.z; vec3 c = (uCasM[i] * vec4(P + n * t * b, 1.0)).xyz; vec2 e = abs(c.xy - 0.5); float m = max(e.x, e.y); if (m < 0.485 && c.z < 1.0) { float s = tapS(i, c, t); if (float(i) + 1.0 >= uCasT.w) s = mix(s, 1.0, smoothstep(0.4, 0.485, m)); return s; } } return 1.0; }
 #endif
 float veil(vec3 P){ float n = texture2D(uNoi, (P.xz + uSunD.xz * 90.0) * 0.0021 + uT * 0.0016).r; return 1.0 - smoothstep(0.5, 0.68, n) * 0.55 * uFog.w; }`;
export const LIGHT = `${AIR}
 #define PI 3.14159265
 #ifndef SH_N
 #define SH_N 5
 #endif
 #ifndef SH_PX
 #define SH_PX 0.00048828
 #endif
 #ifndef PL_N
 #define PL_N ${PL}
 #endif
 #ifndef MATTE
 #define MATTE 0.5
 #endif
 uniform vec4 uPL[${PL}]; uniform vec3 uPC[${PL}]; uniform int uPN; uniform vec4 uWet; ${SHADOW}
 vec3 amb(vec3 n){ float s = max(dot(n, normalize(vec3(uSunD.x, 0.25, uSunD.z))), 0.0); vec3 c = mix(mix(uLow, uTop, 0.45 + 0.4 * n.y), uGlow, s * 0.32); return mix(uGnd, c, smoothstep(-0.75, 0.55, n.y)); }
 vec3 env(vec3 v, float r){ float n = texture2D(uNoi, v.xz * 0.31 + 0.17).r - 0.5, k = 0.03 + r * 0.5; vec3 s = air(normalize(vec3(v.x, max(v.y, 0.02), v.z))) * (1.0 + n * 1.4 * (1.0 - r)); return mix(uGnd * (1.0 + n * 0.8), s, smoothstep(-k, k, v.y + n * 0.24 * (1.0 - r))); }
 uniform vec4 uScan; vec3 scan(vec3 P){ if (uScan.w <= 0.0) return vec3(0.0); float d = length(P.xz - uScan.xy) - uScan.z, k = d < 0.0 ? exp(d * 0.13) * 0.32 + exp(d * 1.5) * 1.7 : exp(-d * 8.0) * 2.0; return vec3(0.1, 0.8, 1.0) * k * uScan.w * (0.7 + 0.3 * sin(P.y * 24.0)); }
 uniform sampler2D uCan; uniform vec4 uBox; float roof(vec3 P){
 #ifdef PHOTO
  return 1.0;
 #else
  vec2 q = texture2D(uCan, (P.xz - uBox.xy) * uBox.z + uBox.w).rg; return 1.0 - 0.46 * q.g * smoothstep(11.0, 2.0, P.y - q.r);
 #endif
 }
 vec4 lit(vec3 P, vec3 al, vec3 n, vec3 gn, vec3 em, float ro, float me, float ao, float tr){
  vec3 V = normalize(uEye - P); float nv = max(dot(n, V), 0.001); ro = clamp(ro, 0.06, 1.0); vec3 f0 = mix(vec3(0.04), al, me), dc = al * (1.0 - me); float a = ro * ro, a2 = a * a, k = a * 0.5; vec3 d = vec3(0.0), s = vec3(0.0);
  // What is rough and is not metal (earth, bark, cloth) does not turn into a mirror when seen against the light: its own bumps hide it.
  float mt = 1.0 - (1.0 - me) * smoothstep(0.42, 0.82, ro); bool leaf = tr > 0.3; float nl = dot(n, uSunD), wl = tr > 0.0 ? (nl + tr * 0.55) / (1.0 + tr * 0.55) : nl;
  if (wl > 0.0 || tr > 0.0) { float sh = shade(P, dot(gn, uSunD) < 0.0 && tr > 0.0 ? -gn : gn) * veil(P); if (leaf) sh *= 0.22 + 0.78 * ao; if (sh > 0.0) { vec3 H = normalize(V + uSunD); float nh = max(dot(n, H), 0.0), lh = max(dot(uSunD, H), 0.0), q = nh * nh * (a2 - 1.0) + 1.0, l0 = max(nl, 0.0); d += uSunC * sh * max(wl, 0.0); s += uSunC * sh * l0 * min(a2 / (q * q) * 0.25 / ((l0 * (1.0 - k) + k) * (nv * (1.0 - k) + k)), 60.0) * (f0 + (1.0 - f0) * pow(1.0 - lh, 5.0) * mt) * mix(MATTE, 1.0, mt) * (leaf ? 0.22 : 1.0); if (tr > 0.0) d += uSunC * sh * tr * (pow(max(dot(-V, uSunD), 0.0), 5.0) * 1.6 + max(-nl, 0.0) * 0.5); } }
  vec3 dl = vec3(0.0); for (int i = 0; i < PL_N; i++) { if (i >= uPN) break; vec3 l = uPL[i].xyz - P; float q = dot(l, l), f = max(0.0, 1.0 - q / (uPL[i].w * uPL[i].w)); if (f <= 0.0) continue; l *= inversesqrt(q); float c = dot(n, l), w = max(0.0, tr > 0.0 ? c * 0.6 + 0.4 : c * 0.85 + 0.15); f = f * f / (q + 0.7); d += uPC[i] * f * w; if (c > 0.0) { vec3 H = normalize(V + l); float nh = max(dot(n, H), 0.0), z = nh * nh * (a2 - 1.0) + 1.0; s += uPC[i] * f * c * min(a2 / (z * z) * 0.25 / ((c * (1.0 - k) + k) * (nv * (1.0 - k) + k)), 30.0) * (f0 + (1.0 - f0) * 0.06); } }
  vec3 R = reflect(-V, n); vec4 c = ro * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float t = min(c.x * c.x, exp2(-9.28 * nv)) * c.x + c.y; vec2 ab = vec2(-1.04, 1.04) * t + c.zw; float rf = roof(P); vec3 A = (amb(n) * mix(vec3(0.95, 1.0, 0.62), vec3(1.0), rf) * mix(1.0, rf, 0.7) + uSunC * vec3(0.050, 0.062, 0.021) * (1.0 - rf) * (0.75 + 0.45 * n.y)) * ao; ao *= rf; vec3 E = env(R, ro) * (f0 * ab.x + ab.y * (0.12 + 0.88 * mt)) * mix(ao * ao, 1.0, nv * 0.3) * smoothstep(-0.6, 0.1, dot(R, gn)) * (leaf ? 0.25 : 1.0);
  vec3 dir = dc * d + s, am = dc * A + E; vec3 o = dir + am + em + scan(P); float L = dot(o, vec3(0.3, 0.59, 0.11)); return vec4(o, clamp(dot(am, vec3(0.3, 0.59, 0.11)) / max(L, 1e-4), 0.0, 1.0)); }`;
// Bumps without tangents: from how the height changes along the thing to how it changes along the screen.
export const BUMP = `vec3 bump(vec3 N, vec3 P, vec3 O, vec3 g){ vec3 px = dFdx(P), py = dFdy(P); float hx = dot(g, dFdx(O)), hy = dot(g, dFdy(O)); vec3 a = cross(py, N), b = cross(N, px); float d = dot(px, a); vec3 q = sign(d) * (hx * a + hy * b); return normalize(abs(d) * N - q + N * 1e-9); }`;
// The same picture seen from three sides, so that it does not stretch on any face; in low and medium, only from the side that faces most.
export const TRI = `
 #ifndef TRI3
 #define TRI3 1
 #endif
 uniform sampler2D uGrd; vec3 sides(vec3 n){ vec3 w = abs(n); w *= w; w *= w; return w / (w.x + w.y + w.z + 1e-6); }
 #if TRI3 == 1
 vec4 tri(vec3 p, vec3 w){ return texture2D(uNoi, p.zy) * w.x + texture2D(uNoi, p.xz) * w.y + texture2D(uNoi, p.xy) * w.z; }
 vec3 slo(vec3 p, vec3 w){ vec2 a = texture2D(uGrd, p.zy).xy - 0.5, b = texture2D(uGrd, p.xz).xy - 0.5, c = texture2D(uGrd, p.xy).xy - 0.5; return vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z; } vec3 pores(vec3 p, vec3 w){ vec2 a = texture2D(uGrd, p.zy).zw - 0.5, b = texture2D(uGrd, p.xz).zw - 0.5, c = texture2D(uGrd, p.xy).zw - 0.5; return vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z; }
 #else
 vec2 face(vec3 p, vec3 w){ return w.y > 0.5 ? p.xz : w.x > w.z ? p.zy : p.xy; } vec3 turnt(vec2 a, vec3 w){ return w.y > 0.5 ? vec3(a.x, 0.0, a.y) : w.x > w.z ? vec3(0.0, a.y, a.x) : vec3(a.x, a.y, 0.0); }
 vec4 tri(vec3 p, vec3 w){ return texture2D(uNoi, face(p, w)); } vec3 slo(vec3 p, vec3 w){ return turnt(texture2D(uGrd, face(p, w)).xy - 0.5, w); } vec3 pores(vec3 p, vec3 w){ return turnt(texture2D(uGrd, face(p, w)).zw - 0.5, w); }
 #endif
`;
// A picture of the stack over a thing, seen from three sides. gA: colour and height; gS: how it slopes; gR: roughness and shade.
export const SKIN = `uniform highp sampler2DArray uMat, uRel; vec4 gA; vec3 gS; vec2 gR;
 #if defined(PHOTO)
 // The studio of the panels has not got the stack of pictures: there everything is made out of noise. 5.4 and 2.6 are what kit.js multiplies by afterwards; cut wood (13) takes all its colour from here.
 void skin(float L, vec3 p, vec3 w){ float v = tri(p * 1.3, w).r * 0.55 + tri(p * 4.1, w).b * 0.45, i = floor(L + 0.5), st = i == 5.0 || i == 7.0 || (i > 8.5 && i < 12.5) || i == 16.0 || i == 23.0 ? 1.0 : 0.0, u = max(st, i > 18.5 && i < 21.5 ? 0.45 : 0.08); vec3 c = i == 13.0 ? vec3(0.17, 0.125, 0.080) * (0.7 + 0.6 * tri(p * vec3(0.5, 9.0, 9.0), w).r) : vec3(mix(0.43, 0.20, st)); gA = vec4(c * mix(1.0, 0.52 + v * 0.98, max(u, 0.3)), 0.4 + v * 0.5); gS = (slo(p * 1.6, w) * 1.1 + slo(p * 5.2, w) * 0.7) * u; gR = vec2(0.40 + v * 0.22, mix(1.0, 0.62 + v * 0.5, u)); }
 #elif TRI3 == 1
 void skin(float L, vec3 p, vec3 w){ vec4 x = vec4(0.5), y = x, z = x, a = vec4(0.0); if (w.x > 0.02) { a += texture(uMat, vec3(p.zy, L)) * w.x; x = texture(uRel, vec3(p.zy, L)); } if (w.y > 0.02) { a += texture(uMat, vec3(p.xz, L)) * w.y; y = texture(uRel, vec3(p.xz, L)); } if (w.z > 0.02) { a += texture(uMat, vec3(p.xy, L)) * w.z; z = texture(uRel, vec3(p.xy, L)); } a /= dot(step(0.02, w) * w, vec3(1.0)); gA = vec4(a.rgb * a.rgb, a.a); gS = (vec3(0.0, x.y - 0.5, x.x - 0.5) * w.x + vec3(y.x - 0.5, 0.0, y.y - 0.5) * w.y + vec3(z.x - 0.5, z.y - 0.5, 0.0) * w.z) * 2.0; gR = x.zw * w.x + y.zw * w.y + z.zw * w.z; }
 #else
 void skin(float L, vec3 p, vec3 w){ vec2 u = w.y > 0.5 ? p.xz : w.x > w.z ? p.zy : p.xy; vec4 a = texture(uMat, vec3(u, L)), x = texture(uRel, vec3(u, L)); gA = vec4(a.rgb * a.rgb, a.a); vec2 s = (x.xy - 0.5) * 2.0; gS = w.y > 0.5 ? vec3(s.x, 0.0, s.y) : w.x > w.z ? vec3(0.0, s.y, s.x) : vec3(s.x, s.y, 0.0); gR = x.zw; }
 #endif
`;
// What is transparent needs to know how far behind it things are.
export const BEHIND = `uniform sampler2D uDep, uCol; uniform vec4 uRes, uNF; float lin(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); } float back(){ return lin(texture2D(uDep, gl_FragCoord.xy * uRes.zw).r); }`;
// The same air as the solid world: up to 150 m the lit one, further away the plain one.
export const THICK = `uniform sampler2D uVol; uniform float uVon; vec3 thick(vec3 c, vec3 P){ vec3 v = P - uEye; float L = length(v), T = exp(-haze(P) * (uVon > 0.5 ? max(0.0, 1.0 - 150.0 / L) : 1.0)); vec4 a = uVon > 0.5 ? textureLod(uVol, gl_FragCoord.xy * uRes.zw, 0.0) : vec4(0.0, 0.0, 0.0, 1.0); return (c * T + air(v / L) * (1.0 - T)) * a.a + a.rgb; }`;
export const pick = (...k) => Object.fromEntries(k.map(n => [n, GU[n]]));
export const U_AIR = () => pick('uEye', 'uSunD', 'uSunC', 'uTop', 'uLow', 'uGlow', 'uGnd', 'uFog', 'uNight', 'uT', 'uNoi'), U_LIT = () => ({ ...U_AIR(), ...pick('uGrd', 'uPL', 'uPC', 'uPN', 'uWet', 'uScan', 'uSha', 'uCasM', 'uCasT', 'uFr', 'uCan', 'uBox') }), U_BACK = () => pick('uDep', 'uCol', 'uRes', 'uNF', 'uVol', 'uVon'), U_SKIN = () => pick('uMat', 'uRel', 'uCut', 'uCur');
