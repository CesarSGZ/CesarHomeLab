import { COMMON, GGX, SURFACE } from '/assets/cv/shading.js';

export const FS_VERT = `in vec3 position; out vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;

// ---------- 3D noise volumes ----------
export const NOISE = /* glsl */`
precision highp float; precision highp int;
in vec2 vP; out vec4 o; uniform float uZ; uniform int uKind;
uvec3 pcg(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 h3(ivec3 p, int per, int s){ p = ((p % per) + per) % per; return vec3(pcg(uvec3(p + s*73))) / 4294967295.; }
float worley(vec3 p, int per, int s){ p *= float(per); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float d = 1e9;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec3 c = ivec3(x,y,z); vec3 r = vec3(c) + h3(i+c, per, s) - f; d = min(d, dot(r,r)); }
  return sqrt(d); }
float perlin(vec3 p, int per, int s){ p *= float(per); ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.); float v[8];
  for(int k=0;k<8;k++){ ivec3 c = ivec3(k&1,(k>>1)&1,(k>>2)&1); vec3 g = h3(i+c, per, s)*2.-1.; v[k] = dot(g, f-vec3(c)); }
  return mix(mix(mix(v[0],v[1],u.x),mix(v[2],v[3],u.x),u.y),mix(mix(v[4],v[5],u.x),mix(v[6],v[7],u.x),u.y),u.z); }
float puff(vec3 p, int per, int s){ float d = worley(p, per, s); return clamp(1. - d*d*1.15, 0., 1.); }
void main(){
  vec3 p = vec3(vP*.5+.5, uZ);
  if (uKind == 0) {
    float pf = 0., a = .5; int per = 4; for (int i=0;i<4;i++){ pf += a*perlin(p, per, i+1); per *= 2; a *= .5; }
    float b1 = puff(p, 4, 11)*.62 + puff(p, 8, 12)*.27 + puff(p, 16, 13)*.11;
    float b2 = puff(p, 8, 21)*.6 + puff(p, 16, 22)*.28 + puff(p, 32, 23)*.12;
    o = vec4(b1, b2, pf*1.1+.5, perlin(p, 3, 31)*1.2+.5);
  } else {
    float b1 = puff(p, 5, 41)*.6 + puff(p, 10, 42)*.28 + puff(p, 20, 43)*.12;
    float b2 = puff(p, 9, 51)*.65 + puff(p, 18, 52)*.35;
    o = vec4(b1, b2, perlin(p, 6, 61)*1.2+.5, perlin(p, 14, 62)*1.2+.5);
  }
}`;

// ---------- atmosphere ----------
export const ATMO = /* glsl */`
const float RG = 6360e3, RT = 6460e3;
const vec3 bR = vec3(5.802, 13.558, 33.1) * 1e-6, bO = vec3(.650, 1.881, .085) * 1e-6;
const float bM = 3.996e-6, aM = 4.4e-6;
uniform float uHaze;
void medium(float h, out vec3 sR, out float sM, out vec3 ext) {
  float dR = exp(-h / 8e3), dM = exp(-h / 1.2e3) * uHaze, dO = max(0., 1. - abs(h - 25e3) / 15e3);
  sR = bR * dR; sM = bM * dM; ext = sR + (bM + aM) * dM + bO * dO;
}
float hitS(vec3 ro, vec3 rd, float r) { float b = dot(ro, rd), c = dot(ro, ro) - r * r, d = b * b - c; if (d < 0.) return -1.; d = sqrt(d); float t0 = -b - d, t1 = -b + d; return t0 > 0. ? t0 : (t1 > 0. ? t1 : -1.); }
vec3 sunT(vec3 p, vec3 sd) {
  float g = hitS(p, sd, RG); if (g > 0.) return vec3(0.);
  float t = hitS(p, sd, RT), dt = t / 24.; vec3 od = vec3(0.); vec3 sR, e; float sM;
  for (int i = 0; i < 24; i++) { float x = (float(i) + .5) / 24.; float tt = t * x * x; medium(length(p + sd * tt) - RG, sR, sM, e); od += e * t * 2. * x / 24.; }
  return exp(-od);
}
`;

export const MSCAT = /* glsl */`
precision highp float; precision highp int; in vec2 vP; out vec4 o; ${ATMO}
void main() {
  vec2 u = vP * .5 + .5; float mu = u.x * 1.3 - .3, h = u.y * u.y * 60e3 + 10.;
  vec3 p = vec3(0., RG + h, 0.), sd = vec3(sqrt(max(0., 1. - mu * mu)), mu, 0.), L2 = vec3(0.), F = vec3(0.);
  const int N = 8;
  for (int i = 0; i < N; i++) for (int j = 0; j < N; j++) {
    float th = 6.2831853 * (float(i) + .5) / float(N), c = 1. - 2. * (float(j) + .5) / float(N), s = sqrt(1. - c * c); vec3 rd = vec3(cos(th) * s, c, sin(th) * s);
    float tg = hitS(p, rd, RG), t = tg > 0. ? tg : hitS(p, rd, RT); vec3 T = vec3(1.); float dt = t / 20.;
    for (int k = 0; k < 20; k++) { vec3 q = p + rd * (float(k) + .5) * dt; vec3 sR, e; float sM; medium(length(q) - RG, sR, sM, e); vec3 sc = sR + sM, st = exp(-e * dt), in_ = (1. - st) / max(e, 1e-12); L2 += T * in_ * sc * sunT(q, sd) / (4. * 3.14159265); F += T * in_ * sc; T *= st; }
    if (tg > 0.) { vec3 q = normalize(p + rd * tg); L2 += T * sunT(q * (RG + 5.), sd) * max(0., dot(q, sd)) * .5 / 3.14159265; }
  }
  L2 /= float(N * N); F /= float(N * N); o = vec4(L2 / (1. - F), 1.);
}`;

export const SKYVIEW = /* glsl */`
precision highp float; precision highp int; in vec2 vP; out vec4 o; ${ATMO}
uniform sampler2D uMS; uniform vec3 uSunDir; uniform float uAlt;
void main() {
  vec2 u = vP * .5 + .5; float az = u.x * 6.2831853, l = u.y * 2. - 1., el = sign(l) * l * l * 1.5707963; vec3 rd = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el));
  vec3 ro = vec3(0., RG + uAlt, 0.); float tg = hitS(ro, rd, RG), t = tg > 0. ? tg : hitS(ro, rd, RT);
  float c = dot(rd, uSunDir), g = .8, pR = 3. / (16. * 3.14159265) * (1. + c * c), pM = 3. / (8. * 3.14159265) * ((1. - g * g) * (1. + c * c)) / ((2. + g * g) * pow(1. + g * g - 2. * g * c, 1.5));
  vec3 L = vec3(0.), T = vec3(1.); const int N = 48; float a = 0.;
  for (int i = 0; i < N; i++) {
    float b = float(i + 1) / float(N); b = b * b * t; float dt = b - a, m = (a + b) * .5; a = b; vec3 q = ro + rd * m; float h = length(q) - RG; vec3 sR, e; float sM; medium(h, sR, sM, e);
    float mu = dot(normalize(q), uSunDir); vec3 ms = texture(uMS, vec2(clamp((mu + .3) / 1.3, 0., 1.), sqrt(clamp((h - 10.) / 60e3, 0., 1.)))).rgb;
    vec3 S = sunT(q, uSunDir) * (sR * pR + sM * pM) + ms * (sR + sM), st = exp(-e * dt); L += T * S * (1. - st) / max(e, 1e-12); T *= st;
  }
  if (tg > 0.) { vec3 q = normalize(ro + rd * tg); L += T * (sunT(q * (RG + 5.), uSunDir) * max(0., dot(q, uSunDir)) * .35 / 3.14159265 + texture(uMS, vec2(clamp((dot(q, uSunDir) + .3) / 1.3, 0., 1.), 0.)).rgb * .35); }
  o = vec4(L, 1.);
}`;

export const SKYFN = /* glsl */`
uniform sampler2D uSky; uniform vec3 uSunDir, uSunCol, uSunDisc; uniform float uSunE, uStars; uniform vec3 uTint;
vec2 skyUV(vec3 d) { float el = asin(clamp(d.y, -1., 1.)); return vec2(atan(d.z, d.x) / 6.2831853 + (d.z < 0. ? 1. : 0.), .5 + .5 * sign(el) * sqrt(abs(el) / 1.5707963)); }
vec3 skyL(vec3 d) { return textureLod(uSky, skyUV(d), 0.).rgb * uSunE * uTint; }
vec3 starL(vec3 d) {
  if (uStars <= 0. || d.y < 0.) return vec3(0.);
  vec3 q = d * 190., i = floor(q); vec3 s = vec3(0.);
  for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, k >> 2); float h = h13(c * 1.7 + 3.); if (h > .972) { vec3 p = normalize(c + vec3(h13(c + 9.), h13(c + 19.), h13(c + 29.))); float m = pow((h - .972) / .028, 5.) * .8 + .03; s += m * mix(vec3(1., .82, .65), vec3(.7, .82, 1.), h13(c + 5.)) * exp(-pow(length(cross(p, d)) * 1700., 2.)); } }
  return s * uStars * smoothstep(0., .12, d.y);
}`;

// ---------- cloud field ----------
export const CLOUD = /* glsl */`
uniform sampler3D uN1, uN2; uniform vec3 uFlow; uniform vec4 uCloud; uniform vec4 uAmp; uniform float uSigma, uMacro, uSoft;
uniform vec4 uWake; uniform vec4 uWakeP; uniform vec4 uTrail[8]; uniform vec4 uTrailP[8]; uniform int uTrails; uniform vec4 uBump[2]; uniform vec4 uBoreA, uBoreB, uPlume;
// uCloud: base height, thickness, bias, coverage. f > 0 is inside the cloud (metres).
vec3 wake(vec3 p) {
  if (uWake.x <= 0.) return p;
  float z = p.z - uWakeP.z; if (z < 0.) return p;
  float g = uWake.x * z / (1. + z * uWake.w), sink = uWakeP.y - uWake.z * z;
  for (int i = 0; i < 2; i++) {
    float sd = i == 0 ? 1. : -1.; vec2 c = vec2(uWakeP.x + sd * uWake.y * (1. + z * .0009), sink), d = p.xy - c; float r2 = dot(d, d), rc = uWakeP.w;
    float a = sd * g / (r2 + rc * rc) * exp(-r2 / (rc * rc * 60.)); float cs = cos(a), sn = sin(a); p.xy = c + vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
  }
  return p;
}
float field(vec3 p, int lod) {
  vec3 q = wake(p) + uFlow;
  float f = uCloud.x - q.y + uCloud.z;
  float m = textureLod(uN1, vec3(q.x / 6200., .37, q.z / 8000.), 0.).b; f += (m - .5) * uMacro;
  for (int i = 0; i < 2; i++) if (uBump[i].w != 0.) { vec2 b = (p.xz - uBump[i].xy) / uBump[i].z; f += uBump[i].w * exp(-dot(b, b)); }
  vec4 a = textureLod(uN1, q / 1600., 0.);
  f += (a.r - .45) * uAmp.x + (a.b - .5) * uAmp.x * .55;
  if (lod > 0 && f > -uAmp.y * 1.3) { vec4 b = textureLod(uN1, q / 400. + .31, 0.); f += (b.g - .42) * uAmp.y; }
  if (lod > 1 && f > -uAmp.z * 1.6) { vec4 c = textureLod(uN2, q / 160. + .17, 0.); f += (c.r - .42) * uAmp.z; }
  if (lod > 2 && f > -uAmp.w * 2. && f < uAmp.w * 9.) { vec4 e = textureLod(uN2, q / 40., 0.); f += (e.g - .4) * uAmp.w; }
  if (lod > 3 && f > -uAmp.w && f < uAmp.w * 4.) { vec4 e = textureLod(uN2, q / 10. + .23, 0.); f += (e.r - .4) * uAmp.w * .32; }
if (uBoreA.w > 0.) {
    vec3 ab = uBoreB.xyz - uBoreA.xyz, ap = p - uBoreA.xyz; float L = length(ab); vec3 ax = ab / L; float s = dot(ap, ax), r = length(ap - ax * clamp(s, 0., L)), w = uBoreA.w;
    if (uPlume.x > 0.) {
      float o = s - uPlume.y, rr = w * (1. + max(o, 0.) * uPlume.z); vec3 k = ap - ax * s; float an = atan(k.y, k.x) + o * .05;
      float n = textureLod(uN2, vec3(k.xy * .012 + vec2(cos(an), sin(an)) * .08, o * .006 - uPlume.w) , 0.).r - .42, n2 = textureLod(uN2, (p + uFlow) / 30., 0.).g - .4;
      float pl = uPlume.x * (1. - max(o, 0.) / (uPlume.x * 3.4)) - abs(r - rr * 1.25) * 1.15 + n * uPlume.x * 1.3 + n2 * 9.; if (o > -30.) f = max(f, pl - max(0., -o) * .2);
    }
    f -= w * 2.4 * exp(-r * r / (w * w * .8)) * smoothstep(L + 2., L - 8., s);
  }
  return f;
}
// Contrails: optical depth where the ray passes closest to each axis (they all run along z).
vec3 mir(vec3 p) { return abs(mod(p, 2.) - 1.); }
float trailTau(vec3 o, vec3 d, float tmax, bool fine, out float tt) {
  float s = 0., dd = dot(d.xy, d.xy) + 1e-5; tt = 1e9;
  for (int i = 0; i < uTrails; i++) {
    vec4 a = uTrail[i], b = uTrailP[i]; vec2 m = o.xy - a.xy; float t = -dot(m, d.xy) / dd; if (t < 0. || t > tmax) continue;
    vec3 p = o + d * t; float z = p.z - a.z; if (z < 0. || z > b.x) continue;
    float r = a.w * (1. + sqrt(z) * b.y), l = length(p.xy - a.xy); if (l > r * 3.) continue;
    float n = fine ? textureLod(uN2, mir((p + uFlow) / 61.), 0.).r + .6 * textureLod(uN2, mir((p + uFlow) / 19.), 0.).g - .70 : 0.; float e = l / (r * (1. + n * 1.5));
    s += b.z * exp(-e * e * 2.) * min(5., 1. / sqrt(dd)) * smoothstep(0., 9., z) * smoothstep(b.x, b.x - 26., z) * a.w / (a.w + (r - a.w) * .35) * (1. + n); tt = min(tt, t);
  }
  return s;
}
float dens(vec3 p, int lod, out float f) { f = field(p, lod); return smoothstep(0., uSoft, f); }
`;

const HG = `float hg(float c, float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }`;

export const COMPOSE = /* glsl */`
${COMMON} ${SKYFN} ${CLOUD} ${HG}
in vec2 vP; out vec4 o;
uniform sampler2D uScene; uniform mat4 uInvVP; uniform vec3 uEye; uniform float uSeed; uniform int uSteps; uniform vec4 uAmbT, uAmbB; uniform int uEnvMode; uniform float uFog; uniform float uTimeC; uniform float uClouds, uSunVis; uniform float uSeaOn, uSeaY; uniform vec3 uBack; uniform float uStudio; uniform vec4 uFloor; uniform float uFar; uniform float uGod; uniform sampler2DShadow uShS; uniform mat4 uMS_; uniform vec3 uShade;
float castS(vec3 p) { vec3 c = (uMS_ * vec4(p, 1.)).xyz * .5 + .5; if (any(greaterThan(abs(c - .5), vec3(.499)))) return 1.; return texture(uShS, c); }
uniform vec4 uFlA[4], uFlB[4]; uniform vec3 uFlC[4]; uniform int uFlN;
// Reheat plumes: glow integrated along the part of the ray that crosses each cone.
vec3 flames(vec3 ro, vec3 rd, float tm, float j) {
  vec3 L = vec3(0.);
  for (int i = 0; i < uFlN; i++) {
    vec3 a = uFlA[i].xyz, d = uFlB[i].xyz; float r = uFlA[i].w, len = uFlB[i].w, R = r * 1.7;
    vec3 o = ro - a, m = rd - d * dot(rd, d), n = o - d * dot(o, d); float A = dot(m, m) + 1e-6, B = dot(m, n), C = dot(n, n) - R * R, D = B * B - A * C; if (D < 0.) continue;
    float q = sqrt(D), t0 = max(0., (-B - q) / A), t1 = min(tm, (-B + q) / A);
    float s0 = dot(o, d), k = dot(rd, d); if (abs(k) > 1e-4) { float ta = -s0 / k, tb = (len - s0) / k; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); } else if (s0 < 0. || s0 > len) continue;
    if (t1 <= t0) continue; float dt = (t1 - t0) / 18.;
    for (int s = 0; s < 18; s++) {
      vec3 p = o + rd * (t0 + (float(s) + j) * dt); float z = dot(p, d), u = z / len, rr = length(p - d * z) / (r * mix(1., .62, sqrt(u)) * (1. + .1 * sin(z * 5. / r * .5)));
      float n2 = textureLod(uN2, vec3(p.xy * .05, z * .02 - uTimeC * 1.9), 0.).r, core = exp(-rr * rr * 5.), sh = exp(-rr * rr * 1.7) * smoothstep(1.75, .9, rr), dia = pow(.5 + .5 * cos(z / r * 2.05 - .5), 4.) * exp(-u * 3.2);
      float f = pow(max(0., 1. - u), 1.7) * (.65 + .7 * n2);
      L += (uFlC[i] * sh * .55 + vec3(1., .62, .34) * core * (.5 + 3.4 * dia) + vec3(.22, .28, 1.) * sh * exp(-u * 7.) * .8) * f * dt / r;
    }
  }
  return L;
}
float lightT(vec3 p, float j) {
  float od = 0., t = 0., dt = uSoft * .55 + 3.;
  for (int i = 0; i < 7; i++) { float s = dt * (.35 + .65 * fract(j + float(i) * .618)); float f; od += dens(p + uSunDir * (t + s), i < 3 ? 2 : 1, f) * dt; t += dt; dt *= 1.85; }
  float tr = 0., tq; if (uTrails > 0) tr = trailTau(p, uSunDir, 1e5, false, tq) * .55;
  return od * uSigma + tr;
}
vec3 sea(vec3 p, vec3 rd, float t, float j) {
  vec2 u = p.xz; float l = max(0., log2(t * .00075));
  vec3 a = textureLod(uN2, vec3(u / 430., .11 + uTimeC * .004), l).xyz - .45, b = textureLod(uN2, vec3(u.yx / 97., .37 + uTimeC * .012), l + 1.).xyz - .45, c = textureLod(uN2, vec3(u / 23., .7 + uTimeC * .03), l + 2.).xyz - .45;
  vec3 n = normalize(vec3(a.x * .16 + b.x * .26 + c.x * .24, 1., a.y * .16 + b.y * .26 + c.y * .24)); vec3 r = reflect(rd, n); r.y = abs(r.y) + .01; r = normalize(r);
  float F = .02 + .98 * pow(1. - max(0., dot(n, -rd)), 5.), s = max(0., dot(r, uSunDir)), sh = uClouds > .5 ? exp(-lightT(p + uSunDir * 20., j)) : 1.;
  vec3 col = skyL(r) * F * (.35 + .65 * sh) + (uAmbT.rgb * 1.2 + uSunCol * max(0., uSunDir.y) * .30 * sh) * vec3(.0045, .026, .046) * (1. + 1.6 * (a.x + b.x));
  col += uSunCol * sh * (pow(s, 900.) * 26. + pow(s, 110.) * 1.4) * F; return col;
}
void main() {
  vec3 rd;
  if (uEnvMode == 1) { vec2 u = vP * .5 + .5; float az = u.x * 6.2831853, el = (u.y - .5) * PI; rd = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); }
  else { vec4 h = uInvVP * vec4(vP, 1., 1.); rd = normalize(h.xyz / h.w - uEye); }
  vec4 sc = uEnvMode == 1 ? vec4(0., 0., 0., 6e4) : texelFetch(uScene, ivec2(gl_FragCoord.xy), 0);
  float tm = sc.a > 5e4 ? 1e9 : sc.a; vec3 L = vec3(0.); float T = 1.;
  if (uStudio > .5) { vec3 bk = uBack * mix(.94, 1.06, smoothstep(-.25, .5, rd.y)); if (tm > 1e8) { o = vec4(bk, 1.); return; } vec3 wp = uEye + rd * tm; o = vec4(mix(sc.rgb, bk, smoothstep(uFloor.x, uFloor.y, length(wp.xz - uFloor.zw))), 1.); return; }
  float cs = dot(rd, uSunDir), acc = 0., accW = 0.;
  vec2 px = gl_FragCoord.xy; float j = fract(h12(px + 17.3) + uSeed * .61803399);
  if (uClouds > .5) {
    float top = uCloud.x + uCloud.z + (uAmp.x * .85 + uAmp.y * .6 + uAmp.z * .6 + uAmp.w + uMacro * .35) - uFlow.y + max(0., uBump[0].w) + max(0., uBump[1].w), bot = uCloud.x - uCloud.y - uFlow.y;
    float t0 = 0., t1 = min(tm, uFar);
    if (uEye.y > top) { if (rd.y >= 0.) t1 = -1.; else t0 = (top - uEye.y) / rd.y; }
    if (rd.y < 0.) t1 = min(t1, (bot - uEye.y) / rd.y); else t1 = min(t1, (top - uEye.y) / max(rd.y, 1e-5));
    float ph[3]; for (int i = 0; i < 3; i++) { float c = pow(.55, float(i)); ph[i] = mix(hg(cs, .82 * c), hg(cs, -.18 * c), .38) ; }
    float t = t0 + j * max(1.2, t0 * .02);
    for (int i = 0; i < uSteps; i++) {
      if (t > t1 || T < .006) break;
      vec3 p = uEye + rd * t; int lod = t < 90. ? 4 : t < 900. ? 3 : t < 6000. ? 2 : 1; float f; float d = dens(p, lod, f);
      float base = max(.7, t * .011);
      if (d <= 0.002) { t += max(base, min(-f * .55, t * .08 + 14.)) ; continue; }
      float dt = min(base * 1.5, max(uSoft * .5, base)), tau = d * uSigma * dt, st = exp(-tau), od = lightT(p, fract(j + float(i) * .37));
      vec3 S = vec3(0.); float a = 1., b = 1.; float cst = uGod > .5 ? castS(p) : 1.;
      for (int k = 0; k < 3; k++) { S += uSunCol * uSunVis * (k == 0 ? cst : .3 + .7 * cst) * b * ph[k] * exp(-od * a); a *= .28; b *= .62; }
      S *= mix(1., 1. - exp(-od * 2. - d * .6), .35 * (1. - max(0., cs)));
      float up = clamp(.5 + f / (uAmp.x * 1.3) * -.9, .12, 1.); S += (mix(uAmbB.rgb * .55, uAmbT.rgb, up) * (.35 + .65 * up)) * .30 * uShade;
      float w = T * (1. - st); L += S * w * 3.6; acc += t * w; accW += w; T *= st; t += dt;
    }
  }
  float hz = 1. - exp(-(accW > 0. ? acc / accW : 0.) * uFog);
  vec3 hd = normalize(vec3(rd.x, max(rd.y, .012) , rd.z)); vec3 haze = skyL(hd);
  L = mix(L, haze * (1. - T), clamp(hz, 0., 1.));
  vec3 bg;
  if (tm > 1e8) {
    vec3 below = mix(haze, uAmbB.rgb * .55, clamp(-rd.y * 2.2, 0., .8));
    bg = rd.y < 0. && uClouds > .5 ? below : skyL(rd);
    bool wet = uSeaOn > .5 && rd.y < -.002; if (wet) { float ts = (uSeaY - uEye.y) / rd.y; bg = mix(sea(uEye + rd * ts, rd, ts, j), haze, 1. - exp(-ts * uFog * 1.4)); }
    bg += starL(rd);
    if (uEnvMode == 0) { float c = clamp(cs, -1., 1.), ang = acos(c); float disc = smoothstep(.0051, .0044, ang); bg += uSunDisc * disc * (.55 + .45 * sqrt(max(0., 1. - pow(ang / .0051, 2.)))); }
  } else { float h2 = 1. - exp(-tm * uFog); bg = mix(sc.rgb, haze, h2); }
  if (uTrails > 0) { float tt, tau = trailTau(uEye, rd, tm, true, tt), al = 1. - exp(-tau); vec3 tc = uSunCol * (.17 + .5 * hg(cs, .55)) + uAmbT.rgb * .55; bg = mix(bg, tc, al); L *= 1. - al; T = mix(T, 1., al); }
  if (uFlN > 0) L += flames(uEye, rd, tm, j) * mix(T, 1., .15);
  vec3 col = L + bg * T; o = vec4(col.r >= 0. && col.g >= 0. && col.b >= 0. ? min(col, vec3(4e4)) : vec3(0.), 1.);
}`;

// ---------- solids ----------
export const SOLID_FRAG = /* glsl */`
#define DECALS
${COMMON} ${SURFACE} ${GGX}
layout(location = 0) out vec4 o;
uniform sampler2D uEnv; uniform vec3 uSunDir, uSunCol; uniform float uSunVis; uniform sampler2DShadow uShS, uShA, uShB; uniform mat4 uMS_, uMA, uMB; uniform vec3 uDirA, uDirB; uniform float uSeed; uniform float uShTex; uniform float uShBias; uniform float uAmbK, uSpecK; uniform vec3 uKey[4]; uniform vec3 uKeyC[4]; uniform int uKeys;
uniform float uClipZ; uniform float uClipOn; uniform float uMaxL;
vec2 envUV(vec3 d) { return vec2(atan(d.z, d.x) / 6.2831853 + (d.z < 0. ? 1. : 0.), asin(clamp(d.y, -1., 1.)) / PI + .5); }
vec3 envL(vec3 d, float lod) { return textureLod(uEnv, envUV(d), lod).rgb; }
float sh(sampler2DShadow m, mat4 M, vec3 p, vec3 n, vec3 l, float r) {
  p += n * uShBias * (1.5 - max(0., dot(n, l))); vec4 q = M * vec4(p, 1.); vec3 c = q.xyz * .5 + .5; if (any(greaterThan(abs(c - .5), vec3(.5)))) return 1.;
  vec2 ts = r / vec2(textureSize(m, 0)); float s = 0.; for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1) * 2. - 1.; s += texture(m, vec3(c.xy + k * ts, c.z - .00015)); } return s * .25;
}
void main() {
  float fade = vX.z < 0. ? -vX.z : 0.;
  vec3 V = normalize(uEye - vW), N = normalize(vN), G = cross(dFdx(vW), dFdy(vW)); if (dot(G, V) < 0.) G = -G; if (dot(N, G) < 0.) N = -N;
  float r0 = fract(h12(gl_FragCoord.xy + 3.7) + uSeed * .61803399);
  if (uClipOn > .5 && vL.x > 1e5) discard;
  if (fade > 0.) { float fr = pow(1. - max(0., dot(N, V)), 2.2); float keep = mix(1., .03 + .55 * fr, fade); if (r0 > keep) discard; }
  float dist = length(uEye - vW);
  vec2 xi = fract(h22(gl_FragCoord.xy) + uSeed * vec2(.75487767, .56984029));
  if (vMat == 8) {
    float F = .04 + .96 * pow(1. - max(0., dot(N, V)), 5.); vec3 R = reflect(-V, N); float p = clamp(F * 1.6 + .1, .05, .95);
    if (r0 > p) discard;
    vec3 g = envL(R, 1.5) * F / p + vec3(.012, .015, .016) * uAmbK; float s = max(0., dot(R, uSunDir)); g += uSunCol * uSunVis * pow(s, 1800.) * 30. * F / p; o = vec4(g, dist); return;
  }
  Surf s = surface(N, V); N = s.n; vec3 c = s.em;
  float a = max(.02, s.r * s.r), nv = max(dot(N, V), 1e-3);
  float shS = sh(uShS, uMS_, vW, N, uSunDir, 1.);
  c += brdf(s, N, V, uSunDir, .012) * uSunCol * uSunVis * shS * s.cav;
  float visA = sh(uShA, uMA, vW, N, uDirA, 1.4), visB = sh(uShB, uMB, vW, N, uDirB, 1.4);
  vec3 f0 = mix(vec3(.045), s.c, s.m), dif = s.c * (1. - s.m);
  c += dif * uAmbK * s.cav * 2. * (envL(uDirA, 4.) * max(0., dot(N, uDirA)) * visA + envL(uDirB, 4.) * max(0., dot(N, uDirB)) * visB);
  float ph = 2. * PI * xi.x, ct = sqrt((1. - xi.y) / (1. + (a * a - 1.) * xi.y)), st = sqrt(1. - ct * ct); vec3 up = abs(N.y) < .99 ? vec3(0, 1, 0) : vec3(1, 0, 0), tx = normalize(cross(up, N)), ty = cross(N, tx);
  vec3 H = normalize(tx * cos(ph) * st + ty * sin(ph) * st + N * ct), R = reflect(-V, H); float nl = dot(N, R);
  if (nl > 0.) {
    float nh = max(1e-3, dot(N, H)), vh = max(1e-3, dot(V, H)); vec3 F = F_Sch(f0, vh); float w = V_Smith(nv, nl, a) * 4. * nl * vh / nh;
    vec3 RR = reflect(-V, N); float ka = max(0., dot(uDirA, RR)), kb = max(0., dot(uDirB, RR)); float occ = 3. * (ka * ka * visA + kb * kb * visB);
    c += envL(R, 1. + s.r * 4.) * F * min(w, 4.) * occ * uSpecK * s.cav;
  }
  for (int i = 0; i < uKeys; i++) { vec3 l = uKey[i] - vW; float d2 = dot(l, l); c += brdf(s, N, V, normalize(l), .08) * uKeyC[i] / (d2 + .02); }
  o = vec4(min(max(c, 0.), vec3(uMaxL)), dist);
}`;

export const DEPTH_FRAG = /* glsl */`
${COMMON}
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vSA; in vec3 vL; flat in vec2 vSize; flat in int vMat; flat in vec4 vX; flat in float vId; uniform float uSeed; uniform float uIce, uTime; layout(location = 0) out vec4 o;
void main() { if (vMat == 8) discard; float fade = vX.z < 0. ? -vX.z : 0.; if (fade > 0. && fract(h12(gl_FragCoord.xy) + uSeed * .618) < fade * .93) discard;
  if (vMat == 15) { float hh = vSize.x; if (hh > .045) { float p = clamp(hh * 2.5, .16, .8), cx = (floor(vUv.x / p) + .5) * p, r = min(hh * .6, p * .36); if (vUv.x > p * .6 && length(vec2(vUv.x - cx, vUv.y)) < r) discard; } }
  o = vec4(1.); }`;

// ---------- post ----------
export const DOWN = `precision highp float; precision highp sampler2D; in vec2 vP; out vec4 o; uniform sampler2D uT; uniform float uFirst; vec3 S(vec2 u){ return min(textureLod(uT,u,0.).rgb * (uFirst > 0. ? uFirst : 1.), vec3(400.)); } float K(vec3 c){ return uFirst > 0. ? 1./(1.+max(c.r,max(c.g,c.b))) : 1.; }
void main(){ vec2 u=vP*.5+.5, t=1./vec2(textureSize(uT,0)); vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 c=S(u+vec2(x,y)*t*1.6); float k=K(c)*(x==0?2.:1.)*(y==0?2.:1.); s+=c*k; w+=k; } o=vec4(s/w,1.); }`;
export const UP = `precision highp float; precision highp sampler2D; in vec2 vP; out vec4 o; uniform sampler2D uT, uB; uniform float uR, uW; void main(){ vec2 u=vP*.5+.5, t=uR/vec2(textureSize(uT,0)); vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=textureLod(uT,u+vec2(x,y)*t,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.); o=vec4(textureLod(uB,u,0.).rgb+s/16.*uW,1.); }`;
export const FINAL = /* glsl */`
${COMMON}
in vec2 vP; out vec4 o; uniform highp sampler2D uAcc, uBloom; uniform float uInvN, uExp, uBloomK, uVig, uGrain, uFrame, uSat, uCon, uFadeK; uniform vec3 uFadeC, uLift, uGain; uniform vec2 uRes; uniform vec4 uStreak; uniform float uNeutral;
// Khronos PBR Neutral: keeps saturated studio colours true.
vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.)); }
vec3 cc(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232; }
vec3 agx(vec3 v) {
  const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  v = m * max(v, 1e-10); v = clamp(log2(v), -12.47393, 4.026069); v = (v + 12.47393) / 16.499999; return cc(v);
}
vec3 agxInv(vec3 v) { const mat3 m = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116); return m * v; }
void main() {
  vec2 u = vP * .5 + .5; vec3 c = min(textureLod(uAcc, u, 0.).rgb * uInvN, vec3(3e4)); vec3 b = textureLod(uBloom, u, 0.).rgb / 7.;
  c = mix(c, b, uBloomK); c *= uExp; float r = length(vP * vec2(uRes.x / uRes.y, 1.) / 2.04); c *= mix(1., 1. / pow(1. + r * r * .55, 2.), uVig);
  bool nt = uNeutral > .5; c = nt ? pow(max(neutral(max(c, 0.)), 0.), vec3(1. / 2.2)) : agx(c); c = pow(max(c, 0.), vec3(uCon)); float l = dot(c, vec3(.2126, .7152, .0722)); c = l + uSat * (c - l); c = c * uGain + uLift * (1. - c); if (!nt) c = agxInv(c);
  c = mix(c, uFadeC, uFadeK);
  float g = h12(gl_FragCoord.xy + fract(uFrame * .7193) * 911.) + h12(gl_FragCoord.xy * 1.31 + fract(uFrame * .3171) * 613.) - 1.; float lm = dot(clamp(c, 0., 1.), vec3(.3333)); c += g * uGrain * (1. - .6 * lm) * mix(1., .35, step(.999, uFadeK));
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
