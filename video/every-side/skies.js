// Panoramas for the live career on the page: the same clouds and light as the film, seen all
// around from one point. Runs in the film renderer page (see skies.mjs).
import * as THREE from 'three';
import { Engine } from './engine/engine.js';
import { build } from './scenes.js';

const canvas = document.getElementById('c'); canvas.width = canvas.height = 16;
const E = new Engine(16, 16, canvas), scenes = build(E), { PI, sin, cos, log2, min, max } = Math;
const K = [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274], A = [1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25];
const png = (w, h, fill) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); fill(d.data); g.putImageData(d, 0, 0); return c.toDataURL('image/png').split(',')[1]; };

window.sky = async ({ scene, t, eye = [0, 0, 0], w = 3072, n = 48, steps = 260, look = {} }) => {
  const s = scenes[scene], h = w / 2; if (s.load) await s.load();
  E.frame((x, e) => { s.update(x, e); Object.assign(e.p, look, { fade: 0 }); for (const a of e.actors) a.visible = false; }, t, { N: 1 });
  const p = E.p, C = E.cl, o = { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }, acc = new THREE.WebGLRenderTarget(w, h, o), out = new THREE.WebGLRenderTarget(w, h, o);
  C.uEnvMode.value = 1; C.uSteps.value = steps; C.uGod.value = 0; C.uTrails.value = 0; C.uFlN.value = 0; E.shared.uEye.value.set(...eye);
  E.R.setRenderTarget(acc); E.R.setClearColor(0, 0); E.R.clear(true, false, false);
  for (let k = 0; k < n; k++) { E.shared.uSeed.value = k + .37; E.pass(E.m.compAdd, acc); if (k % 4 === 3) { E.gl.finish(); await new Promise(r => setTimeout(r)); } }
  const hdr = new Float32Array(w * h * 4); E.R.readRenderTargetPixels(acc, 0, 0, w, h, hdr); const g = p.exp / n;
  // What the camera of the film would show, without vignette or grain.
  const u = E.m.fin.uniforms, keep = u.uAcc.value; u.uAcc.value = acc.texture; u.uInvN.value = 1 / n; u.uExp.value = p.exp; u.uBloomK.value = 0; u.uVig.value = 0; u.uGrain.value = 0; u.uFadeK.value = 0; u.uSat.value = p.sat; u.uCon.value = p.con; u.uLift.value.set(...p.lift); u.uGain.value.set(...p.gain); u.uNeutral.value = 0;
  E.pass(E.m.fin, out); u.uAcc.value = keep; const ldr = new Float32Array(w * h * 4); E.R.readRenderTargetPixels(out, 0, 0, w, h, ldr);
  const view = png(w, h, d => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, b = (y * w + x) * 4; for (let c = 0; c < 3; c++) d[b + c] = min(255, max(0, ldr[a + c] * 255 + Math.random())); d[b + 3] = 255; } });
  // Light for reflections: 256 x 128, 16 stops from 2^-10 to 2^6, already exposed.
  const q = w / 256, light = new Float32Array(256 * 128 * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((y / q | 0) * 256 + (x / q | 0)) * 3; for (let c = 0; c < 3; c++) light[b + c] += hdr[a + c] * g / (q * q); }
  const map = png(256, 128, d => { for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const a = ((127 - y) * 256 + x) * 3, b = (y * 256 + x) * 4; for (let c = 0; c < 3; c++) d[b + c] = min(255, max(0, (log2(max(1e-4, light[a + c])) + 10) / 16 * 255 + .5)); d[b + 3] = 255; } });
  // Diffuse light as spherical harmonics around the vertical axis.
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const el = ((y + .5) / 128 - .5) * PI, az = (x + .5) / 256 * 2 * PI, X = cos(az) * cos(el), Y = sin(el), Z = sin(az) * cos(el), wt = cos(el) * PI / 128 * 2 * PI / 256, b = [1, Y, Z, X, X * Y, Y * Z, 3 * Y * Y - 1, X * Z, X * X - Z * Z]; for (let k = 0; k < 9; k++) for (let c = 0; c < 3; c++) sh[k][c] += light[(y * 256 + x) * 3 + c] * b[k] * K[k] * K[k] * A[k] * wt; }
  acc.dispose(); out.dispose(); const r = v => +v.toPrecision(4), S = E.sky.uSunCol.value;
  return { view, map, sh: sh.map(v => v.map(r)), sun: [S.x, S.y, S.z].map(v => r(v * p.exp)), az: p.moon ? p.moon.az : p.sunAz, el: p.moon ? p.moon.el : p.sunEl };
};
document.title = 'ready';
