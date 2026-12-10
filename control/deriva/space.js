// DERIVA · the sky behind the station. The Lázaro drifts through sectors as the waves go by (M.SECTORS / sectorFor):
// each one has its own procedural sky (one full-screen shader: gradient, nebulae, dust lanes, three twinkling star layers,
// and per sector a black hole, an eclipsed sun, a galaxy, auroras or an ion storm) and its own 3D props below the station
// (planets with rings and moons, asteroid fields, fleets, wrecks, crystals, comets, shooting stars, distant battles, a
// leviathan that passes by). Everything grows richer with the wave. It reacts to the game (storm and battles light up
// during a wave, the sky reddens with a boss or a dying reactor, a shower of stars when you win) and to you: click the
// empty space for a ripple and shooting stars, an asteroid to shatter it, a ship to make it flash and boost, a planet to
// hear what it is. Between sectors the station jumps: the stars stretch into a warp.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';

const VIEW = new THREE.Vector3(0, 17, 16).normalize(); // towards the camera (it always looks the same way)
const rnd = (a, b) => a + Math.random() * (b - a);
// The camera looks down at 47°: something at depth y only shows where the floor point (x, zs) is if it moves back along the
// view (z = zs + y·16/17). at() places things below the station by where they appear on screen.
const DEPTH_Z = 16 / 17;
const at = (x, y, zs) => new THREE.Vector3(x, y, zs + y * DEPTH_Z);
const hex = h => new THREE.Color(h);
const seeded = seed => { let x = (seed * 9301 + 49297) % 233280 || 1; return () => (x = (x * 9301 + 49297) % 233280) / 233280; };

// How each sector looks. sky: deep, mid, nebula 1, nebula 2 · neb: nebula amount · stars: star density · feat: the big thing in
// the sky (hole, eclipse, galaxy, aurora, storm, star) · props: what floats below the station.
const LOOKS = {
  tantalo: { sky: [0x02030a, 0x0b0a22, 0x3a2a7a, 0x1e5a8a], neb: 0.6, stars: 0.55, props: { planet: { r: 9, c: [0x5a3a8a, 0x2c1a4a, 0xa070d0], ring: 0x8a6ab0, moons: 2, pos: [16, -40, -6], name: 'Tántalo', blurb: 'Gigante gaseoso violeta. La Lázaro lleva años en su órbita.' }, asteroids: 10, sats: 4, shooting: 0.25 } },
  cinturon: { sky: [0x030306, 0x14100c, 0x6a4a2a, 0x2a3a4a], neb: 0.35, stars: 0.6, props: { planet: { r: 5, c: [0x8a6a4a, 0x4a3020, 0xc0a080], moons: 1, pos: [-18, -45, 6], name: 'Ceres-9', blurb: 'Planeta enano rocoso, lleno de minas abandonadas.' }, asteroids: 70, mines: true, comets: 0.06, shooting: 0.2 } },
  carmesi: { sky: [0x080104, 0x24060c, 0xc0302a, 0xff8a3a], neb: 0.85, stars: 0.55, feat: { kind: 'star', color: 0xff5a30, pos: [-11, 5], size: 2.6 }, props: { asteroids: 18, comets: 0.12, shooting: 0.25, glows: 3 } },
  anillo: { sky: [0x01040a, 0x061a2a, 0x2a7ac0, 0x40e0c0], neb: 0.5, stars: 0.7, props: { planet: { r: 11, c: [0x2a6aa0, 0x103050, 0x7adcff], ring: 0x9fd8ff, ringBig: true, moons: 3, pos: [-15, -45, -4], name: 'Anillo de Hespér', blurb: 'Gigante azul con anillos de hielo. La flota usa sus lunas como base.' }, fleet: 6, battle: 0.5, sats: 3, shooting: 0.3 } },
  kepler: { sky: [0x030305, 0x101018, 0x5a4a6a, 0xc06a40], neb: 0.4, stars: 0.65, props: { ruin: true, wrecks: 6, pirates: 4, asteroids: 25, battle: 0.35, shooting: 0.25 } },
  escarcha: { sky: [0x020812, 0x08223a, 0x60d8ff, 0xb0f0ff], neb: 0.8, stars: 0.7, props: { planet: { r: 6, c: [0xc8f0ff, 0x6aa8c8, 0xffffff], moons: 1, pos: [17, -45, 5], name: 'Hielo de Nix', blurb: 'Un mundo helado. El cristal de la Escarcha crece en su superficie.' }, crystals: 40, crystalColor: 0x9ff6ff, comets: 0.12, shooting: 0.3 } },
  tormentas: { sky: [0x030208, 0x10102a, 0x6a50ff, 0x40a0ff], neb: 0.95, stars: 0.45, feat: { kind: 'storm' }, props: { asteroids: 15, glows: 4, shooting: 0.2 } },
  cementerio: { sky: [0x050102, 0x1a0606, 0x8a2020, 0x503030], neb: 0.55, stars: 0.6, props: { planet: { r: 13, c: [0xa03020, 0x401008, 0xff8a50], ring: 0xa05040, moons: 1, pos: [18, -55, -3], name: 'Gigante rojo', blurb: 'Una estrella moribunda. Las naves que vinieron a por su energía siguen aquí.' }, wrecks: 14, leviathan: true, asteroids: 20, shooting: 0.2 } },
  solnegro: { sky: [0x010003, 0x08041a, 0x5a2aa0, 0xff9a40], neb: 0.45, stars: 0.8, feat: { kind: 'eclipse', color: 0xffb060, pos: [10, 4], size: 3.2 }, props: { planet: { r: 4, c: [0x4a3a6a, 0x1a1028, 0x9a80d0], ring: 0x7a60a0, pos: [-16, -40, 7], name: 'Umbra', blurb: 'Lo único que queda iluminado alrededor del Sol Negro.' }, crystals: 15, crystalColor: 0xb080ff, shooting: 0.35 } },
  abismo: { sky: [0x000002, 0x050314, 0x3a40c0, 0xff8040], neb: 0.5, stars: 0.9, feat: { kind: 'hole', color: 0xffa050, pos: [-9, 4], size: 2.4 }, props: { asteroids: 30, orbit: true, shooting: 0.3 } },
  jardin: { sky: [0x010603, 0x041a10, 0x30d080, 0xb0ff60], neb: 0.75, stars: 0.65, props: { crystals: 70, crystalColor: 0x6dffb0, spores: true, glows: 3, shooting: 0.3 } },
  coro: { sky: [0x04020a, 0x1a0a2a, 0xd070ff, 0xff70c0], neb: 0.7, stars: 0.75, feat: { kind: 'aurora' }, props: { spires: 7, crystals: 35, crystalColor: 0xe0a0ff, spores: true, shooting: 0.4 } },
  lluvia: { sky: [0x050308, 0x18102a, 0xffd060, 0x8060ff], neb: 0.6, stars: 1, feat: { kind: 'star', color: 0xffe066, pos: [9, 5], size: 3 }, props: { asteroids: 20, shooting: 3, comets: 0.25, glows: 4 } },
  masalla: { sky: [0x000000, 0x06040e, 0x8060ff, 0xff60a0], neb: 0.55, stars: 1, feat: { kind: 'galaxy', color: 0xffe0b0, pos: [-8, 3], size: 11 }, props: { galaxies: 7, remnants: 2, battle: 0.25, shooting: 0.6 } },
};
// A far, unknown sector: the look of the sector it is based on, with its colours turned by the seed.
function lookFor(sector) {
  const base = LOOKS[sector.id] || LOOKS.tantalo;
  if (!sector.seed) return base;
  const r = seeded(sector.seed), shift = r(), turn = c => { const k = hex(c), h = {}; k.getHSL(h); return k.setHSL((h.h + shift) % 1, h.s, h.l).getHex(); };
  return { ...base, sky: base.sky.map(turn), neb: Math.min(1, base.neb + 0.1), stars: 1, feat: base.feat ? { ...base.feat, color: turn(base.feat.color || 0xffffff) } : r() < 0.5 ? { kind: ['galaxy', 'aurora', 'storm'][Math.floor(r() * 3)], color: turn(0xffe0b0), pos: [-8, 3], size: 10 } : null,
    props: { ...base.props, planet: base.props.planet ? { ...base.props.planet, c: base.props.planet.c.map(turn), ring: base.props.planet.ring && turn(base.props.planet.ring), name: `${base.props.planet.name} ${sector.seed}`, blurb: 'Nadie le ha puesto nombre todavía.' } : null, galaxies: (base.props.galaxies || 0) + 3, shooting: (base.props.shooting || 0.3) + 0.3 } };
}

// ---------- Textures drawn once ----------
const TEX = {};
function canvasTex(key, size, draw) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (TEX[key] = t);
}
const glowTex = () => canvasTex('glow', 128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const streakTex = () => canvasTex('streak', 128, (g, s) => { const r = g.createLinearGradient(0, 0, s, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.85, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, s / 2); g.lineTo(s * 0.92, s / 2 - s * 0.09); g.arc(s * 0.92, s / 2, s * 0.09, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill(); });
const galaxyTex = () => canvasTex('galaxy', 256, (g, s) => {
  const c = s / 2, core = g.createRadialGradient(c, c, 0, c, c, s * 0.18); core.addColorStop(0, 'rgba(255,245,220,1)'); core.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = core; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { const arm = i % 2, t = Math.random() ** 0.7 * 3.2, a = t * 2.1 + arm * Math.PI + rnd(-0.35, 0.35), r = t * s * 0.14 + rnd(-4, 4); const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r * 0.55;
    g.fillStyle = `hsla(${rnd(200, 260) - t * 20},80%,${rnd(65, 95)}%,${(1 - t / 3.4) * 0.5})`; g.fillRect(x, y, rnd(0.8, 2.2), rnd(0.8, 2.2)); }
});
const ringTex = () => canvasTex('remnant', 256, (g, s) => { const c = s / 2; for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, r = s * (0.32 + rnd(-0.06, 0.06) + Math.sin(a * 5) * 0.03); g.fillStyle = `hsla(${rnd(180, 340)},90%,70%,${rnd(0.05, 0.3)})`; g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, rnd(2, 8), 0, 7); g.fill(); } });

// ---------- The sky: one full-screen quad stuck to the camera ----------
const SKY_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const NEB_FS = `precision highp float;
varying vec2 vUv;
uniform float uTime, uMix, uWarp, uNeb, uNebB, uStars, uStarsB, uTintK, uStorm, uFlash, uFeat, uBeat, uPad;
uniform vec3 uA0, uA1, uA2, uA3, uB0, uB1, uB2, uB3, uTint, uFeatColor;
uniform vec2 uOff, uSize, uMouse, uFeatPos;
uniform float uFeatSize, uFeatKind;
uniform vec4 uRip;
uniform sampler2D uNebTex;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 5; i++) { s += a * vn(p); p = r * p * 2.03 + 11.7; a *= 0.5; } return s; }
float fbm3(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 3; i++) { s += a * vn(p); p = r * p * 2.03 + 11.7; a *= 0.5; } return s + 0.12; }

// The expensive part (gradient, nebulae, dust lanes, the storm inside the clouds), drawn at a third of the resolution with a
// margin (uPad) so the distortions of the full pass never read outside it.
void main(){
  vec2 p = (vUv - 0.5) * uSize * (1.0 + 2.0 * uPad);
  vec2 q = p + uOff + uMouse * 2.0;
  vec3 c0 = mix(uB0, uA0, uMix), c1 = mix(uB1, uA1, uMix), c2 = mix(uB2, uA2, uMix), c3 = mix(uB3, uA3, uMix);
  float nebK = mix(uNebB, uNeb, uMix);
  float n0 = fbm3(q * 0.03 + 3.0);
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.85, n0 + (vUv.y - 0.5) * 0.35));
  float n1 = fbm(q * 0.055 + vec2(uTime * 0.012, 0.0));
  float n2 = fbm(q * 0.11 - vec2(0.0, uTime * 0.018) + n1 * 2.2);
  float neb = smoothstep(0.45, 0.95, n2) * nebK;
  col += c2 * neb * 0.42 + c3 * pow(smoothstep(0.5, 1.0, n1), 2.0) * nebK * 0.32;
  col += mix(c2, vec3(1.0), 0.25) * pow(smoothstep(0.64, 0.98, n2), 3.0) * nebK * 0.55 * (0.85 + 0.15 * sin(uTime * 0.6 + n1 * 8.0));
  col *= 1.0 - smoothstep(0.52, 0.82, fbm3(q * 0.17 + 7.0)) * 0.5 * nebK;
  if (uStorm > 0.0) { float cell = vn(floor(q * 0.12) + floor(uTime * 1.7)); float fl = step(0.93, cell) * uStorm * (0.6 + 0.4 * sin(uTime * 40.0)); col += c3 * fl * smoothstep(0.35, 0.9, n2) * 0.9 + vec3(0.35, 0.45, 0.8) * uFlash * smoothstep(0.4, 1.0, n2) * 0.6; }
  gl_FragColor = vec4(col, neb);
}`;
const SKY_FS = `precision highp float;
varying vec2 vUv;
uniform float uTime, uMix, uWarp, uNeb, uNebB, uStars, uStarsB, uTintK, uStorm, uFlash, uFeat, uBeat, uPad;
uniform vec3 uA0, uA1, uA2, uA3, uB0, uB1, uB2, uB3, uTint, uFeatColor;
uniform vec2 uOff, uSize, uMouse, uFeatPos;
uniform float uFeatSize, uFeatKind;
uniform vec4 uRip;
uniform sampler2D uNebTex;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 5; i++) { s += a * vn(p); p = r * p * 2.03 + 11.7; a *= 0.5; } return s; }
float fbm3(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 3; i++) { s += a * vn(p); p = r * p * 2.03 + 11.7; a *= 0.5; } return s + 0.12; }
vec3 starLayer(vec2 q, float scale, float dens, float seed){
  vec2 g = q * scale, id = floor(g), f = fract(g) - 0.5; float h = h1(id + seed);
  if (h > dens) return vec3(0.0);
  vec2 o = vec2(h1(id + seed + 3.1), h1(id + seed + 7.7)) - 0.5;
  float d = length(f - o * 0.7), sz = 0.025 + 0.07 * h1(id + seed + 1.3) * h1(id + 5.0);
  float core = smoothstep(sz, 0.0, d), halo = smoothstep(sz * 4.0, 0.0, d) * 0.25;
  float spike = (smoothstep(0.012, 0.0, abs(f.x - o.x * 0.7)) + smoothstep(0.012, 0.0, abs(f.y - o.y * 0.7))) * smoothstep(0.35, 0.0, d) * step(0.93, h1(id + seed + 2.2)) * 0.6;
  float tw = 0.55 + 0.45 * sin(uTime * (0.7 + h1(id + 9.1) * 3.0) + h * 60.0);
  float t = h1(id + seed + 4.4); vec3 c = t < 0.33 ? vec3(0.7, 0.8, 1.0) : t < 0.66 ? vec3(1.0, 0.95, 0.85) : t < 0.85 ? vec3(1.0, 0.75, 0.55) : vec3(0.65, 0.7, 1.0);
  return c * (core + halo + spike) * tw * (0.5 + h1(id + seed + 6.6));
}
void main(){
  vec2 p = (vUv - 0.5) * uSize;
  vec2 q = p + uOff + uMouse * 2.0;
  // a click: a ring that ripples through the sky
  vec2 rp = p - uRip.xy; float rd = length(rp), rt = uTime - uRip.z;
  float ring = rt > 0.0 ? sin(rd * 1.6 - rt * 10.0) * exp(-rt * 1.2) * exp(-rd * 0.08) * smoothstep(rt * 7.0 + 2.0, rt * 7.0 - 2.0, rd) * uRip.w : 0.0;
  q += normalize(rp + 1e-4) * ring * 0.8;
  // the big thing: positions move with the sky (parallax), not with the screen
  vec2 fp = p + uOff * 0.25 + uMouse * 1.0 - uFeatPos; float fr = length(fp) / max(uFeatSize, 0.01);
  if (uFeatKind > 2.5 && uFeatKind < 3.5) q += -fp / (fr * fr + 0.6) * 0.9 * uFeat; // a black hole bends the light around it
  vec3 c2 = mix(uB2, uA2, uMix), c3 = mix(uB3, uA3, uMix);
  float starK = mix(uStarsB, uStars, uMix);
  vec2 tuv = clamp(0.5 + (q - uOff - uMouse * 2.0) / (uSize * (1.0 + 2.0 * uPad)), 0.0, 1.0);
  vec4 nb = texture2D(uNebTex, tuv); vec3 col = nb.rgb; float neb = nb.a;
  // stars: three layers, the near ones move a little more
  vec3 st = starLayer(q, 1.7, 0.30 * starK + 0.06, 1.0) + starLayer(q + uOff * 0.25, 0.85, 0.2 * starK + 0.04, 17.0) * 1.3 + starLayer(q + uOff * 0.6, 0.42, 0.1 * starK + 0.02, 41.0) * 1.7;
  col += st * (1.0 - neb * 0.4);
  // the feature
  if (uFeatKind > 0.5) {
    vec3 fc = uFeatColor;
    if (uFeatKind < 1.5) { // a star (red dwarf, golden star)
      col += fc * (exp(-fr * 2.2) * 2.4 + exp(-fr * 0.5) * 0.35) * uFeat; col += vec3(1.0) * smoothstep(0.28, 0.0, fr) * uFeat;
      float a = atan(fp.y, fp.x); col += fc * pow(abs(cos(a * 2.0)), 60.0) * exp(-fr * 0.6) * 0.6 * uFeat;
    } else if (uFeatKind < 2.5) { // an eclipse: a black disc with a living corona
      float a = atan(fp.y, fp.x), cor = fbm3(vec2(a * 3.0, uTime * 0.15));
      float edge = smoothstep(1.0, 1.04, fr);
      col = mix(col * 0.15, col, edge);
      col += fc * edge * (exp(-(fr - 1.0) * (3.2 - cor * 1.8)) * 1.6 + exp(-(fr - 1.0) * 0.7) * 0.25) * uFeat;
      col += vec3(1.0, 0.95, 0.9) * smoothstep(0.035, 0.0, abs(fr - 1.02)) * uFeat * (0.8 + 0.2 * sin(uTime * 3.0));
    } else if (uFeatKind < 3.5) { // a black hole with its disc
      float disc = exp(-pow((fp.y / uFeatSize) * 4.0 + (fp.x / uFeatSize) * 0.35, 2.0) * 2.0) * smoothstep(1.0, 1.4, fr) * exp(-(fr - 1.2) * 1.0);
      float swirl = fbm3(vec2(atan(fp.y, fp.x) * 2.0 - uTime * 0.6, fr * 1.5));
      col += fc * disc * (1.2 + swirl * 1.6) * uFeat;
      col += fc * exp(-abs(fr - 1.25) * 6.0) * 0.9 * uFeat; // photon ring
      col *= mix(1.0, smoothstep(0.95, 1.08, fr), uFeat);
    } else if (uFeatKind < 4.5) { // a galaxy seen from above
      vec2 g = fp / uFeatSize; g.y *= 2.2; g = mat2(0.94, -0.34, 0.34, 0.94) * g; float r = length(g), a = atan(g.y, g.x);
      float arms = pow(0.5 + 0.5 * cos(2.0 * a - log(r + 0.05) * 5.0 - uTime * 0.03), 3.0);
      float dust = fbm3(g * 9.0 + 4.0);
      col += fc * (exp(-r * 9.0) * 3.0 + arms * exp(-r * 2.6) * (0.5 + dust)) * uFeat;
      col += vec3(0.6, 0.7, 1.0) * arms * exp(-r * 2.0) * step(0.86, h1(floor(g * 160.0))) * 1.5 * uFeat;
    } else if (uFeatKind < 5.5) { // auroras: curtains that move like they were singing
      float x = q.x * 0.16 + fbm3(vec2(q.x * 0.05, uTime * 0.05)) * 3.0;
      float curtain = pow(0.5 + 0.5 * sin(x * 3.0 + uTime * 0.4), 6.0) * smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
      float rays = 0.6 + 0.4 * vn(vec2(q.x * 1.2, uTime * 0.8));
      col += mix(c2, c3, vUv.y) * curtain * rays * 1.3 * uFeat * (0.8 + 0.4 * uBeat);
    }
  }
  // the station jumps: stars stretch into lines towards the centre
  if (uWarp > 0.0) {
    float a = atan(p.y, p.x), r = length(p) / max(uSize.y, 1.0);
    float lane = h1(vec2(floor(a * 140.0), 3.0)), sp = fract(r * 1.6 - uTime * (2.0 + lane * 3.0) + lane * 9.0);
    float line = step(0.55, lane) * smoothstep(0.0, 0.25, sp) * smoothstep(1.0, 0.6, sp) * smoothstep(0.03, 0.4, r);
    col = mix(col, col * 0.35, uWarp * 0.6) + mix(vec3(0.6, 0.85, 1.0), c2 + 0.3, 0.3) * line * uWarp * 1.6 + vec3(0.7, 0.9, 1.0) * exp(-r * 6.0) * uWarp * uWarp * 1.5;
  }
  col += c2 * max(ring, 0.0) * 0.35;
  col = mix(col, col * 0.55 + uTint * (0.08 + 0.06 * sin(uTime * 2.5)) + uTint * length(col) * 0.25, uTintK);
  col = col / (1.0 + col * 0.35); // soft shoulder: the brightest stays bright, the dark stays dark
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// ---------- Planet: bands, clouds, atmosphere and its terminator ----------
const PLANET_VS = 'varying vec3 vN; varying vec3 vP; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const PLANET_FS = `
varying vec3 vN; varying vec3 vP;
uniform vec3 uC0, uC1, uC2, uLight, uView; uniform float uTime, uR, uSeed, uPulse;
float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 n = normalize(vN), p = vP / uR;
  float w = vn(p * 3.0 + uSeed) * 0.6 + vn(p * 7.0 + uSeed * 2.0) * 0.3;
  float band = 0.5 + 0.5 * sin(p.y * 11.0 + w * 4.0 + uSeed);
  vec3 col = mix(uC1, uC0, band); col = mix(col, uC2, smoothstep(0.62, 0.9, vn(p * 5.0 + vec3(uTime * 0.02, 0.0, 0.0) + 7.0)) * 0.7);
  float storm = smoothstep(0.08, 0.0, length(vec2(p.x - 0.35, p.y + 0.25))) ; col = mix(col, uC2, storm * 0.8);
  float lit = max(dot(n, uLight), 0.0), term = smoothstep(-0.1, 0.25, dot(n, uLight));
  float rim = pow(1.0 - max(dot(n, uView), 0.0), 2.5);
  vec3 c = col * (0.06 + lit * 1.05) + uC2 * rim * (0.25 + term * 0.9) + uC2 * uPulse * 0.4;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const RING_FS = `
varying vec3 vP; uniform vec3 uC; uniform float uIn, uOut, uSeed;
float h(float x){ return fract(sin(x * 91.7 + uSeed) * 43758.5); }
void main(){ float r = (length(vP.xy) - uIn) / (uOut - uIn); float b = h(floor(r * 60.0)) * 0.6 + h(floor(r * 13.0)) * 0.4;
  float a = smoothstep(0.0, 0.06, r) * smoothstep(1.0, 0.9, r) * (0.25 + b * 0.75) * (r > 0.62 && r < 0.66 ? 0.1 : 1.0);
  gl_FragColor = vec4(uC * (0.6 + b * 0.7), a * 0.75);
  #include <colorspace_fragment>
}`;
const RING_VS = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

export class SpaceFx {
  constructor(scene, camera, hooks = {}) {
    this.scene = scene; this.camera = camera; this.hooks = hooks; this.t = 0;
    this.root = new THREE.Group(); this.root.name = 'space'; scene.add(this.root);
    this.layer = new THREE.Group(); this.root.add(this.layer); // the props of the current sector
    this.light = new THREE.Vector3(-0.5, 0.75, 0.35).normalize();
    // The sky quad (child of the camera, behind everything).
    if (!camera.parent) scene.add(camera);
    const u = this.u = {
      uTime: { value: 0 }, uMix: { value: 1 }, uWarp: { value: 0 }, uNeb: { value: 0.5 }, uNebB: { value: 0.5 }, uStars: { value: 0.6 }, uStarsB: { value: 0.6 }, uTintK: { value: 0 }, uStorm: { value: 0 }, uFlash: { value: 0 },
      uFeat: { value: 0 }, uFeatB: { value: 0 }, uBeat: { value: 0 }, uTint: { value: hex(0xff2a2a) }, uFeatColor: { value: hex(0xffffff) }, uFeatPos: { value: new THREE.Vector2() }, uFeatSize: { value: 8 }, uFeatKind: { value: 0 },
      uOff: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(40, 22) }, uMouse: { value: new THREE.Vector2() }, uRip: { value: new THREE.Vector4(0, 0, -99, 0) }, uPad: { value: 0.08 }, uNebTex: { value: null },
      ...Object.fromEntries(['A', 'B'].flatMap(k => [0, 1, 2, 3].map(i => [`u${k}${i}`, { value: new THREE.Color() }]))),
    };
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: u, depthWrite: false }));
    // Drawn after the rest of the opaque scene with the depth test on: where the station covers it, the GPU skips it.
    this.sky.renderOrder = 1000; this.sky.frustumCulled = false; this.sky.position.z = -380; camera.add(this.sky);
    // The nebulae are the expensive part: drawn every frame at a third of the resolution into a texture the sky reads.
    this.nebRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false }); u.uNebTex.value = this.nebRT.texture;
    this.nebScene = new THREE.Scene(); this.nebCam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 2); this.nebCam.position.z = 1;
    this.nebScene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: NEB_FS, uniforms: u, depthWrite: false, depthTest: false })));
    this.bufSize = new THREE.Vector2();
    // Dust that drifts just under the floor (always there).
    const dg = new THREE.BufferGeometry(), dp = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) dp.set([rnd(-70, 70), rnd(-9, -2), rnd(-70, 70)], i * 3);
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, color: 0x5a6a98, transparent: true, opacity: 0.8 })); this.dust.frustumCulled = false; scene.add(this.dust);
    // Small explosions of its own (shattered rocks, distant battles), drawn as additive points.
    const PN = this.pN = 600, pg = new THREE.BufferGeometry();
    this.pPos = new Float32Array(PN * 3); this.pCol = new Float32Array(PN * 3); this.pVel = new Float32Array(PN * 3); this.pLife = new Float32Array(PN); this.pNext = 0;
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.sparks = new THREE.Points(pg, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparks.frustumCulled = false; this.root.add(this.sparks);
    this.flyers = []; this.movers = []; this.pick = []; this.mood = { wave: false, boss: 0, danger: 0 }; this.warp = null; this.sectorId = null; this.n = 0;
    this.spawnT = { shoot: 2, comet: 8, battle: 3, lev: 40, ship: 4 };
  }
  // ---------- Sectors ----------
  setWave(n, animate = false) {
    const sc = M.sectorFor(n), key = `${sc.id}:${sc.seed || 0}`; this.n = n;
    if (key === this.sectorId) { this.richness(n); return; }
    if (animate && this.sectorId) { this.warp = { t: 0, sector: sc, key, swapped: false }; this.hooks.sound?.('warp'); return; }
    this.applySector(sc, key, true);
  }
  // Within a sector, more of everything as the waves go by.
  richness(n) {
    const sc = M.sectorFor(n), k = Math.min(1, (n - sc.from) / 120), g = Math.min(1, n / 1000);
    this.rich = 0.6 + 0.4 * k + 0.5 * g;
    this.u.uStars.value = Math.min(1.4, (this.look?.stars || 0.6) * (0.85 + 0.35 * k + 0.3 * g));
    if (this.rocks) this.rocks.count = Math.min(this.rocks.instanceMatrix.count, Math.round(this.rocksBase * this.rich));
    if (this.shards) this.shards.count = Math.min(this.shards.instanceMatrix.count, Math.round(this.shardsBase * this.rich));
  }
  applySector(sc, key, instant) {
    const L = this.look = lookFor(sc), u = this.u; this.sector = sc; this.sectorId = key;
    for (let i = 0; i < 4; i++) { u[`uB${i}`].value.copy(instant ? hex(L.sky[i]) : u[`uA${i}`].value); u[`uA${i}`].value.set(L.sky[i]); }
    u.uNebB.value = instant ? L.neb : u.uNeb.value; u.uNeb.value = L.neb; u.uStarsB.value = instant ? L.stars : u.uStars.value; u.uMix.value = instant ? 1 : 0;
    const f = L.feat, KIND = { star: 1, eclipse: 2, hole: 3, galaxy: 4, aurora: 5, storm: 0 };
    u.uFeatKind.value = f ? KIND[f.kind] : 0; u.uFeat.value = instant ? 1 : 0; u.uStorm.value = f?.kind === 'storm' ? 0.35 : 0;
    if (f?.color) u.uFeatColor.value.set(f.color); if (f?.pos) u.uFeatPos.value.set(f.pos[0], f.pos[1]); u.uFeatSize.value = f?.size || 8;
    this.buildProps(L.props || {});
    this.richness(this.n || sc.from);
  }
  clearProps() {
    for (const o of [...this.layer.children]) { this.layer.remove(o); o.traverse(x => { x.geometry?.dispose?.(); if (x.material && !x.material.map) x.material.dispose?.(); }); }
    this.movers = []; this.pick = []; this.rocks = null; this.shards = null; this.planet = null; this.spores = null; this.mineLights = null; this.flyers = this.flyers.filter(f => f.parent === this.root);
  }
  buildProps(P) {
    this.clearProps(); this.props = P;
    if (P.planet) this.addPlanet(P.planet);
    if (P.asteroids) this.addRocks(P.asteroids, P.mines);
    if (P.crystals) this.addCrystals(P.crystals, P.crystalColor);
    if (P.sats) for (let i = 0; i < P.sats; i++) this.addSatellite(i);
    if (P.wrecks) for (let i = 0; i < P.wrecks; i++) this.addWreck(i);
    if (P.ruin) this.addRuin();
    if (P.spires) for (let i = 0; i < P.spires; i++) this.addSpire(i);
    if (P.glows) for (let i = 0; i < P.glows; i++) this.addGlow(i);
    if (P.galaxies) for (let i = 0; i < P.galaxies; i++) this.addGalaxy(i);
    if (P.remnants) for (let i = 0; i < P.remnants; i++) this.addRemnant(i);
    if (P.spores) this.addSpores();
  }
  // ---------- Props ----------
  addPlanet(p) {
    const g = new THREE.Group(); g.position.copy(at(...p.pos)); g.userData = { kind: 'planet', name: p.name, blurb: p.blurb };
    const u = { uC0: { value: hex(p.c[0]) }, uC1: { value: hex(p.c[1]) }, uC2: { value: hex(p.c[2]) }, uLight: { value: this.light }, uView: { value: VIEW }, uTime: { value: 0 }, uR: { value: p.r }, uSeed: { value: rnd(0, 10) }, uPulse: { value: 0 } };
    const body = new THREE.Mesh(new THREE.SphereGeometry(p.r, 64, 40), new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: PLANET_FS, uniforms: u }));
    body.rotation.z = 0.35; g.add(body);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: p.c[2], transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(p.r * 3.1); g.add(halo);
    if (p.ring) {
      const inner = p.r * 1.35, outer = p.r * (p.ringBig ? 2.6 : 1.9);
      const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 160, 1), new THREE.ShaderMaterial({ vertexShader: RING_VS, fragmentShader: RING_FS, uniforms: { uC: { value: hex(p.ring) }, uIn: { value: inner }, uOut: { value: outer }, uSeed: { value: rnd(0, 9) } }, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.set(-1.15, 0.25, 0); g.add(ring);
    }
    const moons = [];
    for (let i = 0; i < (p.moons || 0); i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r * rnd(0.08, 0.16), 2), new THREE.MeshLambertMaterial({ color: hex(p.c[2]).lerp(hex(0x888888), 0.6), flatShading: true }));
      m.userData = { kind: 'moon', name: `Luna de ${p.name}`, blurb: 'Una luna pequeña. Desde aquí parece de juguete.', d: p.r * rnd(1.6, 2.4) + i * p.r * 0.5, s: rnd(0.05, 0.12) * (i % 2 ? -1 : 1), a: rnd(0, 6.3), tilt: rnd(-0.4, 0.4) };
      g.add(m); moons.push(m); this.pick.push(m);
    }
    this.layer.add(g); this.pick.push(body); body.userData = g.userData; this.planet = { g, body, u, moons };
  }
  addRocks(n, mines) {
    const max = Math.round(n * 2.2), geo = new THREE.DodecahedronGeometry(1, 0), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * rnd(0.75, 1.2), pos.getY(i) * rnd(0.7, 1.1), pos.getZ(i) * rnd(0.75, 1.25));
    geo.computeVertexNormals();
    const mesh = this.rocks = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), max); mesh.frustumCulled = false;
    this.rockData = []; this.rocksBase = n; const c = new THREE.Color(), d = new THREE.Object3D();
    for (let i = 0; i < max; i++) {
      const r = { x: rnd(-55, 55), y: rnd(-30, -6), z: rnd(-35, 35), s: rnd(0.12, 0.7) * (Math.random() < 0.06 ? 2.5 : 1), rx: rnd(0, 6), ry: rnd(0, 6), vx: rnd(-0.25, 0.25), vz: rnd(-0.15, 0.15), spin: rnd(-0.5, 0.5), gone: 0 };
      this.rockData.push(r); c.setHSL(rnd(0.05, 0.12), rnd(0.1, 0.3), rnd(0.18, 0.36)); mesh.setColorAt(i, c);
      d.position.copy(at(r.x, r.y, r.z)); d.scale.setScalar(r.s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    }
    mesh.userData = { kind: 'rock' }; this.layer.add(mesh); this.pick.push(mesh);
    if (mines) { // blinking lights of abandoned mines on some rocks
      this.mineLights = [];
      for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: i % 3 ? 0xffb040 : 0x55f0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(0.7); s.userData.rock = i * 3; s.userData.ph = rnd(0, 6); this.layer.add(s); this.mineLights.push(s); }
    } else this.mineLights = null;
  }
  addCrystals(n, color = 0x9ff6ff) {
    const max = Math.round(n * 2), mesh = this.shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45, flatShading: true }), max);
    mesh.frustumCulled = false; this.shardData = []; this.shardsBase = n; const d = new THREE.Object3D();
    for (let i = 0; i < max; i++) { const r = { x: rnd(-55, 55), y: rnd(-30, -6), z: rnd(-35, 35), s: rnd(0.12, 0.6), sy: rnd(1.6, 3.2), ph: rnd(0, 6), spin: rnd(-0.5, 0.5) }; this.shardData.push(r); d.position.copy(at(r.x, r.y, r.z)); d.scale.set(r.s, r.s * r.sy, r.s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); }
    mesh.userData = { kind: 'crystal' }; this.layer.add(mesh); this.pick.push(mesh);
    this.shardGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })); this.shardGlow.scale.setScalar(70); this.shardGlow.position.copy(at(0, -40, 0)); this.layer.add(this.shardGlow);
  }
  hullGroup(len, color, lights) {
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
    const add = (w, h, d, x, y, z, m = mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
    add(len * 0.28, len * 0.16, len, 0, 0, 0); add(len * 0.62, len * 0.05, len * 0.3, 0, 0, -len * 0.18); add(len * 0.14, len * 0.14, len * 0.22, 0, len * 0.1, len * 0.3);
    for (const s of [-1, 1]) add(len * 0.1, len * 0.1, len * 0.18, s * len * 0.12, 0, -len * 0.52, new THREE.MeshBasicMaterial({ color: lights || 0x6ad8ff }));
    return g;
  }
  addShip(kind) { // the fleet (cyan engines) or pirates (red, faster and nervous)
    const pirate = kind === 'pirate', len = pirate ? rnd(0.7, 1.1) : rnd(0.9, 2), g = this.hullGroup(len, pirate ? 0x5a3a3a : 0x8a9ab0, pirate ? 0xff4a3a : 0x6ad8ff);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: pirate ? 0xff6a3a : 0x6ad8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); flame.position.z = -len * 0.62; flame.scale.setScalar(len * 0.9); g.add(flame);
    const side = Math.random() < 0.5 ? -1 : 1, c = this.near();
    g.position.copy(at(c.x - side * 60, rnd(-22, -6), c.z + rnd(-14, 14))); const v = new THREE.Vector3(side * rnd(3, 5) * (pirate ? 1.5 : 1), 0, rnd(-0.6, 0.6)); g.lookAt(g.position.clone().add(v));
    g.userData = { kind: pirate ? 'pirate' : 'ship', v, life: 30, flame, boost: 0, wob: rnd(0, 6) }; this.layer.add(g); this.flyers.push(g); this.pick.push(...g.children.filter(x => x.isMesh)); g.children.forEach(x => { x.userData.owner = g; });
  }
  addSatellite(i) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.35), new THREE.MeshLambertMaterial({ color: 0xb0b8c8, flatShading: true }));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 0.3), new THREE.MeshLambertMaterial({ color: 0x2a4a9a, emissive: 0x0a1a40 })); g.add(body, panel);
    const blink = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff4040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); blink.scale.setScalar(0.45); blink.position.y = 0.2; g.add(blink);
    g.userData = { kind: 'sat', name: 'Satélite viejo', blurb: 'Uno de los satélites de comunicaciones de la Lázaro. Ya no contesta.', a: i * 1.7, d: rnd(12, 26), y: rnd(-14, -6), s: rnd(0.05, 0.11), blink };
    body.userData = g.userData; this.layer.add(g); this.movers.push(g); this.pick.push(body);
  }
  addWreck(i) {
    const len = rnd(1.5, 4.5), g = this.hullGroup(len, 0x3a3a44, 0x301010);
    g.children.forEach((c, k) => { if (k % 2) { c.rotation.set(rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.6, 0.6)); c.position.x += rnd(-1, 1) * len * 0.2; } });
    const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3020, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); light.scale.setScalar(len * 0.25); g.add(light);
    g.position.copy(at(rnd(-50, 50), rnd(-30, -8), rnd(-32, 32))); g.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
    g.userData = { kind: 'wreck', name: 'Casco muerto', blurb: ['Una fragata de la flota. Nadie respondió a su llamada de socorro.', 'Un carguero minero partido por la mitad.', 'Una estación pequeña, vacía. Las luces de emergencia siguen encendidas.'][i % 3], spin: new THREE.Vector3(rnd(-0.08, 0.08), rnd(-0.08, 0.08), rnd(-0.08, 0.08)), light, ph: rnd(0, 6) };
    g.children.forEach(x => { x.userData.owner = g; }); this.layer.add(g); this.movers.push(g); this.pick.push(...g.children.filter(x => x.isMesh));
  }
  addRuin() { // a broken ring station, Kepler's
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: 0x6a7080, flatShading: true });
    for (let k = 0; k < 9; k++) { if (k === 3 || k === 7) continue; const seg = new THREE.Mesh(new THREE.TorusGeometry(9, 0.7, 6, 10, Math.PI * 2 / 9 * 0.85), mat); seg.rotation.z = k * Math.PI * 2 / 9 + rnd(-0.08, 0.08); seg.position.set(rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.6, 0.6)); g.add(seg); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2, 2.4, 8), mat); hub.rotation.x = Math.PI / 2; g.add(hub);
    for (let k = 0; k < 6; k++) { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: k % 2 ? 0xffb040 : 0xff3a30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); const a = rnd(0, 6.3); l.position.set(Math.cos(a) * 9, Math.sin(a) * 9, 0); l.scale.setScalar(1); g.add(l); }
    g.position.copy(at(14, -40, -5)); g.rotation.set(-1.0, 0.3, 0.2); g.userData = { kind: 'ruin', name: 'Estación Kepler', blurb: 'Era como la Lázaro. Los Vítreos llegaron antes aquí.', spin: new THREE.Vector3(0, 0, 0.01) };
    g.children.forEach(x => { x.userData.owner = g; }); this.layer.add(g); this.movers.push(g); this.pick.push(...g.children.filter(x => x.isMesh));
  }
  addSpire(i) {
    const h = rnd(4, 10), col = this.props.crystalColor || 0xe0a0ff, m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.16, h, 5, 1), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, flatShading: true }));
    const a = i / 7 * Math.PI * 2 + rnd(-0.3, 0.3), d = rnd(18, 34); m.position.copy(at(Math.cos(a) * d * 1.4, -25 - rnd(0, 10), Math.sin(a) * d * 0.8)); m.rotation.set(Math.PI + rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3));
    m.userData = { kind: 'spire', name: 'Aguja del Coro', blurb: 'Cristal que canta. Si te acercas, oyes la misma nota que los Vítreos.', ph: rnd(0, 6), base: m.position.y };
    this.layer.add(m); this.movers.push(m); this.pick.push(m);
  }
  addGlow(i) { // a far glowing gas cloud or a nebula knot
    const c = this.look.sky[2 + (i % 2)], s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: rnd(0.15, 0.3), blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.copy(at(rnd(-50, 50), rnd(-50, -35), rnd(-30, 30))); s.scale.setScalar(rnd(14, 30)); s.userData = { kind: 'glow', ph: rnd(0, 6), o: s.material.opacity }; this.layer.add(s); this.movers.push(s);
  }
  addGalaxy(i) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: galaxyTex(), color: hex(0xffffff).offsetHSL(rnd(-0.2, 0.2), 0, 0), transparent: true, opacity: rnd(0.55, 0.9), blending: THREE.AdditiveBlending, depthWrite: false }));
    s.material.rotation = rnd(0, 6.3); s.position.copy(at(rnd(-50, 50), rnd(-55, -40), rnd(-30, 30))); s.scale.setScalar(rnd(3, 9));
    s.userData = { kind: 'galaxy', name: 'Galaxia lejana', blurb: `A ${Math.round(rnd(2, 90))} millones de años luz. Su luz salió antes de que hubiera Vítreos.`, spin: rnd(-0.02, 0.02) };
    this.layer.add(s); this.movers.push(s); this.pick.push(s);
  }
  addRemnant(i) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.copy(at(rnd(-40, 40), rnd(-55, -40), rnd(-25, 25))); s.scale.setScalar(rnd(7, 13));
    s.userData = { kind: 'remnant', name: 'Resto de supernova', blurb: 'Lo que queda de una estrella que reventó. Sigue creciendo.', spin: rnd(-0.01, 0.01), base: s.scale.x };
    this.layer.add(s); this.movers.push(s); this.pick.push(s);
  }
  addSpores() {
    const n = 500, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = at(rnd(-50, 50), rnd(-20, -3), rnd(-32, 32)); p.set([v.x, v.y, v.z], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, color: this.props.crystalColor || 0x9fffb0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; pts.userData = { kind: 'spores' }; this.layer.add(pts); this.spores = pts;
  }
  // Short-lived things: shooting stars, comets, a battle flash, the leviathan.
  shootingStar(from, big = false) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTex(), color: big ? 0xbfe8ff : hex(0xffffff).offsetHSL(rnd(-0.1, 0.1), 0, 0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const c = this.near(), p = from ? from.clone() : at(c.x + rnd(-22, 22), rnd(-20, -6), c.z + rnd(-13, 13));
    const v = new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).normalize().multiplyScalar(big ? rnd(1.5, 3) : rnd(9, 16));
    s.position.copy(p); const len = big ? rnd(3, 5.5) : rnd(1.4, 3); s.scale.set(len, len * 0.22, 1);
    s.material.rotation = Math.atan2(-v.z * 0.73, v.x); // screen angle (the camera tilts the depth axis)
    s.userData = { kind: big ? 'comet' : 'shoot', v, life: big ? rnd(8, 12) : rnd(0.6, 1.1), max: 0 }; s.userData.max = s.userData.life;
    if (big) { const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xe8f8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); head.scale.setScalar(1.3); s.userData.head = head; this.root.add(head); }
    this.root.add(s); this.flyers.push(s);
  }
  burst(p, color, n = 40, speed = 8) {
    const c = hex(color);
    for (let i = 0; i < n; i++) {
      const id = this.pNext = (this.pNext + 1) % this.pN, a = rnd(0, 6.3), u = rnd(-1, 1), s = speed * rnd(0.3, 1);
      this.pPos.set([p.x, p.y, p.z], id * 3); this.pVel.set([Math.cos(a) * Math.sqrt(1 - u * u) * s, u * s, Math.sin(a) * Math.sqrt(1 - u * u) * s], id * 3);
      const k = rnd(0.6, 1.2); this.pCol.set([c.r * k, c.g * k, c.b * k], id * 3); this.pLife[id] = rnd(0.6, 1.6);
    }
  }
  battleFlash() {
    const c = this.near(), p = at(c.x + rnd(-28, 28), rnd(-45, -25), c.z + rnd(-15, 15)), col = Math.random() < 0.5 ? 0xffb060 : 0x6ad8ff;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.copy(p); s.scale.setScalar(0.1); s.userData = { kind: 'flash', life: 0.7, max: 0.7, size: rnd(2, 5) }; this.root.add(s); this.flyers.push(s);
    this.burst(p, col, 18, 2.5);
    if (Math.random() < 0.6) for (let k = 0; k < 3; k++) { const q = p.clone().add(new THREE.Vector3(rnd(-5, 5), rnd(-2, 2), rnd(-5, 5))); setTimeout(() => this.burst(q, 0xffffff, 6, 1.5), k * 120); }
  }
  leviathan() { // something huge and dark passes far below, eyes glowing
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: 0x0a0e18, flatShading: true });
    for (let k = 0; k < 14; k++) { const seg = new THREE.Mesh(new THREE.SphereGeometry(3 - k * 0.15, 10, 8), mat); seg.position.z = -k * 3; seg.scale.set(1.4, 0.7, 1.2); g.add(seg); }
    for (const s of [-1, 1]) { const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x3a8aff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); eye.position.set(s * 1.7, 0.7, 2.4); eye.scale.setScalar(1.8); g.add(eye); }
    const side = Math.random() < 0.5 ? -1 : 1, c = this.near(); g.position.copy(at(c.x - side * 75, -38, c.z + rnd(-8, 8))); const v = new THREE.Vector3(side * 2.2, 0, rnd(-0.2, 0.2)); g.lookAt(g.position.clone().add(v));
    g.userData = { kind: 'leviathan', v, life: 70, name: '???', blurb: 'VERA: «No lo mires. No sé qué es y no quiero que sepa que estamos aquí».' };
    g.children.forEach(x => { x.userData.owner = g; }); this.root.add(g); this.flyers.push(g); this.pick.push(...g.children.filter(x => x.isMesh));
  }
  near() { const c = this.cam || { x: 0, z: 0 }; return { x: c.x * 0.45, z: c.z * 0.45 }; }
  // ---------- Every frame ----------
  update(dt, t, cam, camera, view, mood = this.mood) {
    this.t = t; this.cam = cam; this.mood = mood; const u = this.u;
    u.uTime.value = t; u.uSize.value.set(view.w, view.h); this.sky.scale.set(view.w * 1.02, view.h * 1.02, 1);
    u.uOff.value.set(cam.x * 0.35, -cam.z * 0.35);
    const mt = this.mouseT || new THREE.Vector2(); u.uMouse.value.lerp(mt, Math.min(1, dt * 2));
    this.root.position.set(cam.x * 0.55 - u.uMouse.value.x * 0.8, 0, cam.z * 0.55 + u.uMouse.value.y * 0.8);
    this.dust.position.set(cam.x * 0.3 + Math.sin(t * 0.05) * 3, 0, cam.z * 0.3 + (t * 0.15) % 40);
    const R = this.hooks.renderer;
    if (R) { R.getDrawingBufferSize(this.bufSize); const k = (1 + 2 * u.uPad.value) / 3, w = Math.max(16, Math.ceil(this.bufSize.x * k)), h = Math.max(16, Math.ceil(this.bufSize.y * k));
      if (this.nebRT.width !== w || this.nebRT.height !== h) this.nebRT.setSize(w, h);
      const prev = R.getRenderTarget(); R.setRenderTarget(this.nebRT); R.render(this.nebScene, this.nebCam); R.setRenderTarget(prev); }
    // The jump between sectors: stars stretch, the old sky fades, the new one comes in.
    if (this.warp) {
      const w = this.warp; w.t += dt; const k = w.t / 3.2;
      u.uWarp.value = Math.sin(Math.min(1, k) * Math.PI); this.root.position.z += Math.sin(Math.min(1, k) * Math.PI) * 12;
      if (k > 0.45 && !w.swapped) { w.swapped = true; this.applySector(w.sector, w.key, false); this.hooks.arrive?.(w.sector); }
      if (k >= 1) { this.warp = null; u.uWarp.value = 0; }
    }
    if (u.uMix.value < 1) u.uMix.value = Math.min(1, u.uMix.value + dt * 0.8);
    if (u.uFeat.value < 1) u.uFeat.value = Math.min(1, u.uFeat.value + dt * 0.6);
    // Mood: red with a boss or a dying reactor; the storm and the battles wake up during a wave.
    const tint = Math.max(mood.boss ? 0.45 : 0, mood.danger ? 0.6 : 0); u.uTintK.value += (tint - u.uTintK.value) * Math.min(1, dt * 1.5);
    if (this.look?.feat?.kind === 'storm' || this.sector?.id === 'tormentas') u.uStorm.value = mood.wave ? 1 : 0.35;
    u.uFlash.value = Math.max(0, u.uFlash.value - dt * 3); if (u.uStorm.value > 0 && Math.random() < dt * (mood.wave ? 1.2 : 0.25)) { u.uFlash.value = 1; this.hooks.sound?.('thunder'); }
    u.uBeat.value = 0.5 + 0.5 * Math.sin(t * 2.2);
    // Planet, moons and the rest.
    if (this.planet) { const P = this.planet; P.body.rotation.y += dt * 0.02; P.u.uTime.value = t; P.u.uPulse.value = Math.max(0, P.u.uPulse.value - dt);
      for (const m of P.moons) { const d = m.userData; d.a += d.s * dt; m.position.set(Math.cos(d.a) * d.d, Math.sin(d.a) * d.d * d.tilt, Math.sin(d.a) * d.d); m.rotation.y += dt * 0.3; } }
    if (this.rocks) { const d = new THREE.Object3D(), m = this.rocks;
      for (let i = 0; i < m.count; i++) { const r = this.rockData[i];
        r.x += r.vx * dt; r.z += r.vz * dt; r.rx += r.spin * dt; r.ry += r.spin * 0.7 * dt; if (r.x > 60) r.x = -60; if (r.x < -60) r.x = 60; if (r.z > 40) r.z = -40; if (r.z < -40) r.z = 40;
        const s = r.gone > 0 ? (r.gone -= dt, Math.max(0, 1 - r.gone / 12) * r.s) : r.s; d.position.copy(at(r.x, r.y, r.z)); d.rotation.set(r.rx, r.ry, 0); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
      m.instanceMatrix.needsUpdate = true;
      if (this.mineLights) for (const l of this.mineLights) { const r = this.rockData[l.userData.rock]; if (!r) continue; l.position.copy(at(r.x, r.y + r.s, r.z)); l.material.opacity = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2 + l.userData.ph)) ** 6; }
    }
    if (this.shards) { const d = new THREE.Object3D(), m = this.shards;
      for (let i = 0; i < m.count; i++) { const r = this.shardData[i]; d.position.copy(at(r.x, r.y + Math.sin(t * 0.5 + r.ph) * 0.4, r.z)); d.rotation.set(0.2, t * r.spin + r.ph, 0.1); d.scale.set(r.s, r.s * r.sy, r.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
      m.instanceMatrix.needsUpdate = true; m.material.emissiveIntensity = 0.35 + 0.2 * Math.sin(t * 1.3); }
    if (this.spores) this.spores.position.y = Math.sin(t * 0.3) * 0.6;
    for (const o of this.movers) { const d = o.userData;
      if (d.kind === 'sat') { d.a += d.s * dt; o.position.copy(at(Math.cos(d.a) * d.d, d.y, Math.sin(d.a) * d.d * 0.6)); o.rotation.y = -d.a; d.blink.material.opacity = Math.sin(t * 4 + d.a) > 0.8 ? 1 : 0.1; }
      else if (d.spin?.isVector3) { o.rotation.x += d.spin.x * dt; o.rotation.y += d.spin.y * dt; o.rotation.z += d.spin.z * dt; if (d.light) d.light.material.opacity = Math.max(0, Math.sin(t * 1.5 + d.ph)) ** 8; }
      else if (d.kind === 'spire') o.position.y = d.base + Math.sin(t * 0.4 + d.ph) * 0.5;
      else if (d.kind === 'glow') o.material.opacity = d.o * (0.75 + 0.25 * Math.sin(t * 0.5 + d.ph));
      else if (d.kind === 'galaxy') o.material.rotation += d.spin * dt;
      else if (d.kind === 'remnant') { o.material.rotation += d.spin * dt; o.scale.setScalar(d.base * (1 + 0.03 * Math.sin(t * 0.2))); } }
    // Spawns: more during a wave and deeper into the game.
    const P = this.props || {}, rich = this.rich || 1, busy = mood.wave ? 1.8 : 1, S = this.spawnT;
    if (P.shooting && (S.shoot -= dt * P.shooting * rich * busy) <= 0) { S.shoot = rnd(1.5, 4); this.shootingStar(); }
    if (P.comets && (S.comet -= dt * P.comets * rich) <= 0) { S.comet = rnd(1, 2); this.shootingStar(null, true); }
    if (P.battle && (S.battle -= dt * P.battle * rich * (mood.wave ? 3 : 1)) <= 0) { S.battle = rnd(1, 3); this.battleFlash(); }
    if ((P.fleet || P.pirates) && (S.ship -= dt) <= 0) { S.ship = rnd(5, 12) / rich; if (this.flyers.filter(f => f.userData.kind === 'ship' || f.userData.kind === 'pirate').length < (P.fleet || 0) + (P.pirates || 0)) this.addShip(P.pirates && (!P.fleet || Math.random() < 0.5) ? 'pirate' : 'ship'); }
    if (P.leviathan && (S.lev -= dt) <= 0) { S.lev = rnd(70, 120); if (!this.flyers.some(f => f.userData.kind === 'leviathan')) this.leviathan(); }
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i], d = f.userData; d.life -= dt;
      if (d.v) { const boost = d.boost > 0 ? (d.boost -= dt, 4) : 1; f.position.addScaledVector(d.v, dt * boost); if (d.kind === 'pirate') f.position.y += Math.sin(t * 3 + d.wob) * dt * 2; if (d.flame) d.flame.scale.setScalar((boost > 1 ? 2.5 : 1) * (0.8 + Math.random() * 0.25)); }
      if (d.head) { d.head.position.copy(f.position).addScaledVector(d.v, 0.9); }
      if (d.kind === 'shoot' || d.kind === 'comet') f.material.opacity = Math.min(1, d.life / d.max * 2.5, (d.max - d.life) * 6);
      if (d.kind === 'flash') { const k = 1 - d.life / d.max; f.scale.setScalar(d.size * Math.sin(Math.min(1, k * 2.5) * Math.PI * 0.5)); f.material.opacity = 1 - k; }
      if (d.life <= 0 || Math.abs(f.position.x - cam.x * 0.45) > 110) { this.root.remove(f); this.layer.remove(f); if (d.head) this.root.remove(d.head); this.pick = this.pick.filter(x => x.userData.owner !== f); f.traverse(x => { x.geometry?.dispose?.(); if (x.material && x.material.map !== glowTex() && x.material.map !== streakTex()) x.material.dispose?.(); }); this.flyers.splice(i, 1); }
    }
    // Sparks.
    let any = false;
    for (let i = 0; i < this.pN; i++) { if (this.pLife[i] <= 0) continue; any = true; this.pLife[i] -= dt; const k = i * 3;
      if (this.pLife[i] <= 0) { this.pPos[k + 1] = -9999; continue; }
      this.pPos[k] += this.pVel[k] * dt; this.pPos[k + 1] += this.pVel[k + 1] * dt; this.pPos[k + 2] += this.pVel[k + 2] * dt; this.pCol[k] *= 0.985; this.pCol[k + 1] *= 0.985; this.pCol[k + 2] *= 0.985; }
    if (any || this.sparksDirty) { this.sparks.geometry.attributes.position.needsUpdate = true; this.sparks.geometry.attributes.color.needsUpdate = true; this.sparksDirty = any; }
  }
  // ---------- You and the sky ----------
  pointer(ndcX, ndcY) { (this.mouseT ||= new THREE.Vector2()).set(ndcX, ndcY); }
  // A click on empty space. Returns what it touched (for the engine to say something), or 'sky'.
  click(raycaster, ndc, ground) {
    this.root.updateMatrixWorld(true);
    const hit = raycaster.intersectObjects(this.pick, false)[0];
    if (hit) {
      const o = hit.object, own = o.userData.owner, d = own?.userData || o.userData, p = hit.point.clone().sub(this.root.position);
      if (d.kind === 'rock' && hit.instanceId != null) { const r = this.rockData[hit.instanceId]; r.gone = 12; const rp = at(r.x, r.y, r.z); this.burst(rp, 0xc09060, 60, 3); this.burst(rp, 0xffe0a0, 25, 5); this.hooks.sound?.('rock'); return { kind: 'rock' }; }
      if (d.kind === 'crystal' && hit.instanceId != null) { const r = this.shardData[hit.instanceId]; this.burst(at(r.x, r.y, r.z), this.props.crystalColor || 0x9ff6ff, 50, 3); r.ph += 1.5; this.hooks.sound?.('chime'); return { kind: 'crystal' }; }
      if (d.kind === 'ship' || d.kind === 'pirate') { d.boost = 2.5; this.burst(own.position.clone(), d.kind === 'pirate' ? 0xff5a3a : 0x6ad8ff, 30, 2); this.hooks.sound?.('ship'); return { kind: d.kind }; }
      if (d.kind === 'planet' && this.planet) { this.planet.u.uPulse.value = 1.2; }
      this.burst(p, 0xffffff, 20, 2);
      return { kind: d.kind, name: d.name, blurb: d.blurb };
    }
    // Empty sky: a ripple from there and a few shooting stars.
    const S = this.u.uSize.value; this.u.uRip.value.set(ndc.x * S.x / 2, ndc.y * S.y / 2, this.t, 1);
    { const v = new THREE.Vector3(); if (raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 10), v)) { v.sub(this.root.position); for (let k = 0; k < 4; k++) this.shootingStar(v.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 0), rnd(-1, 1)))); this.burst(v, this.look?.sky[2] || 0xffffff, 30, 2); } }
    this.hooks.sound?.('sky');
    return { kind: 'sky' };
  }
  celebrate() { for (let k = 0; k < 14; k++) setTimeout(() => this.shootingStar(), k * 90); this.u.uRip.value.set(0, 0, this.t, 0.6); }
  dispose() { this.clearProps(); this.camera.remove(this.sky); this.scene.remove(this.root, this.dust); }
}
