// Surface shader shared by the film renderer (FILM) and the page (live).
// Everything is procedural: rivets, primer, looms, labels and lightening holes.

export const VERT = /* glsl */`
precision highp float;
precision highp int;
in vec3 position; in vec3 normal; in vec2 uv; in vec2 aSize; in vec2 aSA; in float aMat; in float aPart;
#ifdef MORPH
in vec3 aPos2; in vec3 aNor2;
#endif
uniform highp sampler2D uParts;
uniform mat4 modelMatrix; uniform mat4 uView; uniform mat4 uProj;
uniform float uIce; uniform float uTime;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec2 vSA; out vec3 vL;
flat out vec2 vSize; flat out int vMat; flat out vec4 vX; flat out float vId;
vec3 qrot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  int id = int(aPart + .5), w = textureSize(uParts, 0).x / 3;
  ivec2 c = ivec2((id % w) * 3, id / w);
  vec4 q = texelFetch(uParts, c, 0), t = texelFetch(uParts, c + ivec2(1, 0), 0), x = texelFetch(uParts, c + ivec2(2, 0), 0);
  vec3 lp = position, ln = normal;
#ifdef MORPH
  lp = mix(position, aPos2, x.w); ln = normalize(mix(normal, aNor2, x.w) + 1e-5);
#endif
  vL = lp;
  vec3 p = qrot(q, lp * t.w) + t.xyz, n = qrot(q, ln);
  vec4 W = modelMatrix * vec4(p, 1.);
  vW = W.xyz; vN = normalize(mat3(modelMatrix) * n);
  vUv = uv; vSA = aSA; vSize = aSize; vMat = int(aMat + .5); vX = x; vId = aPart;
  gl_Position = uProj * uView * W;
}`;

export const COMMON = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2DShadow;
const float PI = 3.14159265359;
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k * vn(p); p = p * 2.03 + 7.1; k *= .5; } return a; }
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
`;

export const SURFACE = /* glsl */`
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vSA; in vec3 vL;
flat in vec2 vSize; flat in int vMat; flat in vec4 vX; flat in float vId;
uniform vec3 uEye; uniform vec3 uPaint; uniform vec3 uPaintTop; uniform float uTopLine;
uniform float uPaintRough; uniform vec3 uPrimer; uniform float uIce; uniform float uTime;
uniform vec4 uPulse; uniform vec3 uPulseCol; uniform float uFlame; uniform float uScreens; uniform float uDecal; uniform float uDetail;
struct Surf { vec3 c; float r; float m; vec3 em; vec3 n; float cav; };

float band(float d, float w) { float a = fwidth(d) + 1e-6; return 1. - smoothstep(w - a, w + a, abs(d)); }

Surf surface(vec3 N, vec3 V) {
  Surf s; s.n = N; s.em = vec3(0); s.m = 0.; s.r = .5; s.c = vec3(.5); s.cav = 1.;
  float rp = h11(vId * 1.37 + 3.1);
  bool panel = vSize.x > 0. && vSize.y > 0.;
  vec2 e = min(vUv, vSize - vUv);
  float ed = panel ? min(e.x, e.y) : 1.;
  float px = max(length(dFdx(vUv)), length(dFdy(vUv)));
  if (vMat == 0 || vMat == 3) {
    vec3 base = vMat == 3 ? uPaintTop : uPaint;
    s.c = base * (1. + (rp - .5) * .07 * uDetail);
    s.r = vMat == 3 ? .42 : uPaintRough;
    s.r += (rp - .5) * .05;
    float g = fbm(vec3(vSA * vec2(1.1, 14.), vId * .13));
    float g2 = fbm(vW * 1.7 + 4.);
    s.c *= 1. - .10 * uDetail * smoothstep(.45, .85, g) - .05 * uDetail * g2;
    s.r += .10 * uDetail * (g - .45);
    if (panel) {
      s.c *= 1. - .22 * uDetail * (1. - smoothstep(0., .02, ed));
      float fade = (1. - smoothstep(.006, .02, px)) * uDetail;
      if (fade > .01 && vMat == 0) {
        vec2 q = vUv; float sp = .052;
        float dx = e.x, dy = e.y;
        bool alongY = dx < dy;
        float across = alongY ? dx : dy, along = alongY ? vUv.y : vUv.x;
        float cell = (fract(along / sp) - .5) * sp;
        vec2 rv = vec2(across - .024, cell);
        float d = length(rv);
        float ring = smoothstep(.0095, .0075, d);
        s.c *= 1. - .25 * fade * (ring - smoothstep(.0072, .005, d));
        s.r = mix(s.r, .3, ring * fade * .5);
      }
    }
  } else if (vMat == 1 || vMat == 15) {
    s.c = uPrimer * (.86 + .28 * rp) * (.9 + .2 * fbm(vW * 6.));
    s.r = .56;
    if (vMat == 15) {
      float hh = vSize.x, x = vUv.x, y = vUv.y;
      if (hh > .045) {
        float p = clamp(hh * 2.5, .16, .8), cx = (floor(x / p) + .5) * p, rad = min(hh * .6, p * .36);
        float d = length(vec2(x - cx, y)) - rad;
        if (x > p * .6 && d < 0.) discard;
        s.c *= 1. - .25 * smoothstep(.018, .004, abs(d - .008));
      }
    }
  } else if (vMat == 2) {
    s.c = vec3(.80, .82, .84); s.m = 1.; s.r = .34 + .1 * fbm(vec3(vUv * vec2(4., 60.), rp * 9.));
  } else if (vMat == 4) {
    s.c = vec3(.022, .024, .027) * (1. + rp); s.r = .42;
    if (panel && vSize.x < 1.) {
      vec2 c = vSize * .5, q = vUv - c;
      float corner = length(abs(q) - (c - .016));
      s.c = mix(s.c, vec3(.45), smoothstep(.006, .004, corner));
      vec2 l = abs(q - vec2(0., c.y * .25)) - vec2(min(c.x * .62, .07), min(c.y * .32, .022));
      float lab = 1. - smoothstep(-.001, .001, max(l.x, l.y));
      float txt = step(.45, h12(floor(vec2(vUv.x * 210., vUv.y * 95.)) + vId)) * step(.35, fract(vUv.y * 95.));
      vec3 lc = rp > .72 ? srgb(vec3(1., .38, .05)) : vec3(.62, .64, .63);
      s.c = mix(s.c, mix(lc, vec3(.03), txt * .8), lab * step(.5, h11(vId * 3.3 + vSA.x)));
      s.c *= .8 + .2 * smoothstep(0., .01, ed);
    }
  } else if (vMat == 5) {
    s.c = srgb(vec3(1., .36, .035)); s.r = .5;
    float br = sin(vUv.x * 520. + vUv.y * 25.) * sin(vUv.x * 520. - vUv.y * 25.);
    s.c *= .88 + .12 * br * (1. - smoothstep(.001, .004, px));
    float tie = smoothstep(.007, .005, abs(fract(vUv.x / .22) - .5) * .22);
    s.c = mix(s.c, vec3(.75), tie * .7);
    float d = uPulse.x - vSA.x;
    float head = exp(-abs(d) * uPulse.y) , tail = d > 0. ? exp(-d * uPulse.z) : 0.;
    float seq = smoothstep(.55, 1., sin((vSA.x - uTime * 9.) * 3.1)) * uPulse.w * step(0., d);
    s.em += uPulseCol * (head * 1.4 + tail * .5 + seq);
  } else if (vMat == 6) { s.c = vec3(.50, .51, .53) * (.85 + .3 * rp); s.m = 1.; s.r = .30 + .12 * vn(vW * 30.); }
  else if (vMat == 7) {
    float t = fbm(vW * 5.); s.c = mix(vec3(.46, .36, .29), vec3(.30, .31, .40), smoothstep(.35, .7, t)); s.m = 1.; s.r = .36 + .15 * t;
  } else if (vMat == 9) {
    s.c = vec3(.01); s.r = .2;
    if (panel) {
      vec2 u = vUv / vSize; vec2 g = u * 2. - 1.;
      float hor = smoothstep(.0, .012, g.y - .12 - .25 * g.x * sin(vId));
      vec3 scr = mix(vec3(.16, .055, .01), vec3(.015, .09, .20), hor);
      scr += vec3(.05, .9, .35) * (band(length(g) - .7, .018) + band(g.x, .012) * step(abs(g.y), .3) + band(fract(g.y * 5.) - .5, .05) * step(abs(g.x), .16));
      s.em = scr * uScreens;
    } else {
      float r = vUv.x; float a = vSA.x;
      s.em = mix(vec3(1., .32, .06), vec3(.45, .55, 1.), .35) * uFlame;
    }
  } else if (vMat == 10) { s.c = vec3(.74, .75, .75); s.r = .45; }
  else if (vMat == 11) {
    s.c = vec3(.018, .019, .021); s.r = .36;
    float tip = smoothstep(.90, .905, vSA.x) * (1. - smoothstep(.965, .97, vSA.x));
    s.c = mix(s.c, srgb(vec3(1., .78, .05)), tip * step(0., vSA.y));
  } else if (vMat == 12) { s.c = vec3(.98, .74, .36); s.m = 1.; s.r = .26; }
  else if (vMat == 13) { s.c = srgb(vec3(.74, .66, .47)) * (.85 + .3 * fbm(vW * 3.)); s.r = .5; s.c *= 1. - .3 * band(fract(vUv.x / .42) - .5, .02); }
  else if (vMat == 14) { s.c = srgb(vec3(1., .36, .035)); s.r = .4; }
  else if (vMat == 16) { s.c = vec3(.012); s.r = .7; s.cav = .35; }
  else if (vMat == 17) { s.c = vec3(.94, .58, .42); s.m = 1.; s.r = .3; }
#ifdef DECALS
  if (uDecal > .5 && uDecal < 1.5 && vMat == 0 && panel) {
    float st = vSA.x, a = fract(vSA.y), side = min(a, 1. - a);
    float hgt = side;
    if (st > 1.4 && st < 58. && vSize.x > 0.) {
      float win = step(6.6, st) * step(st, 45.);
      float cx = (fract(st / .533) - .5) * .533, cy = (side - .222) * 17.7;
      float w = length(max(abs(vec2(cx, cy)) - vec2(.07, .12), 0.)) - .05;
      float k = win * (1. - smoothstep(-.01, .01, w)) * uDetail;
      s.c = mix(s.c, vec3(.012), k); s.r = mix(s.r, .12, k);
      float cy2 = side;
      float cw = smoothstep(1.72, 1.76, st) * (1. - smoothstep(2.95, 3.0, st + (side - .06) * 5.)) * smoothstep(.0, .004, .152 - side);
      float post = min(min(abs(side - .0), abs(side - .052)), min(abs(side - .102), 1.));
      cw *= smoothstep(.003, .005, post);
      s.c = mix(s.c, vec3(.010), cw); s.r = mix(s.r, .08, cw);
    }
  }
  if (uDecal > 1.5 && vMat == 0 && panel) {
    vec2 c = vSize * .5, q = abs(vUv - c);
    if (vSA.x > 1.2 && h11(vId * 7.7) > .86 && vSize.x > .3 && vSize.y > .3 && vSize.x < 2.) {
      vec2 b = c - .07; float hx = max(q.x - b.x, max(q.y - b.y, (q.x - b.x) * .7 + (q.y - b.y) * .7 + .09));
      s.c = mix(s.c, vec3(.62), band(hx, .005) * uDetail);
    }
  }
#endif
  if (uIce > 0. && (vMat == 0 || vMat == 11 || vMat == 3) && vX.z > 0.) {
    float n = fbm(vL * 9. + vId), f = pow(max(0., -N.z), .7) * .95 + .10;
    float k = smoothstep(1. - uIce * vX.z * f * 1.25, 1.06 - uIce * vX.z * f * 1.1, n + .22);
    vec3 b = vec3(fbm(vL * 42.), fbm(vL * 42. + 9.), fbm(vL * 42. + 21.)) - .47;
    s.c = mix(s.c, vec3(.72, .82, .90), k); s.r = mix(s.r, .32, k); s.n = normalize(mix(s.n, normalize(s.n + b * 1.1), k));
  }
  s.em += uPulseCol * vX.x;
  s.c = mix(s.c, srgb(vec3(1., .36, .035)), clamp(vX.y, 0., 1.));
  return s;
}
`;

export const GGX = /* glsl */`
float D_GGX(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
float V_Smith(float nv, float nl, float a) { float a2 = a * a; return .5 / max(1e-4, nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2)); }
vec3 F_Sch(vec3 f0, float vh) { float f = pow(1. - vh, 5.); return f0 + (vec3(1.) - f0) * f; }
vec3 brdf(Surf s, vec3 N, vec3 V, vec3 L, float minA) {
  float nl = max(dot(N, L), 0.), nv = max(dot(N, V), 1e-3);
  if (nl <= 0.) return vec3(0);
  vec3 H = normalize(V + L); float nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.);
  float a = max(minA, s.r * s.r); vec3 f0 = mix(vec3(.045), s.c, s.m), F = F_Sch(f0, vh);
  return (s.c * (1. - s.m) * (1. - F) / PI + D_GGX(nh, a) * V_Smith(nv, nl, a) * F) * nl;
}
`;
