// The hands of the first person (control/deriva/manos.js): only looks. The kick always comes back, the postures end by themselves, and nothing of it
// reaches the rifle's damage or rate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { station } from './helpers/sin-pantalla.mjs';

const { g, M } = await station(), { Hands, POSES } = await import('../control/deriva/manos.js'), { ARMS } = await import('../control/deriva/brazos.js'), T = await import('../control/vendor/three.module.min.js');
const h = { g, gun: new T.Group(), yaw: 0, pitch: 0, hot: false };

test('the kick climbs, comes back and never runs away, however fast it shoots and however slow the PC', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20, 0.2]) { const H = new Hands(h); for (let i = 0; i < 400; i++) { H.shot(i % 5 === 0); H.tick(dt, 0, 0); assert.ok(H.up >= -0.05 && H.up <= 0.3 && Math.abs(H.side) <= 0.12); } for (let t = 0; t < 4; t += dt) H.tick(dt, 0, 0); assert.ok(Math.abs(H.up) < 0.01 && Math.abs(H.side) < 0.01, `${dt}`); }
});

test('the hand goes back to the rifle by itself, and shooting cuts the venting short', () => {
  const H = new Hands(h); H.gesture('cast'); for (let i = 0; i < 90; i++) H.tick(1 / 60, 0, 0); assert.equal(H.act, null); for (let i = 0; i < 6; i++) assert.ok(Math.abs(H.pose[i] - POSES.hold[i]) < 0.02); H.gesture('vent'); H.tick(1 / 60, 0, 0); H.shot(false); assert.equal(H.act, null);
  h.yaw = 40; for (let i = 0; i < 3; i++) H.tick(1 / 60, 0, 1); assert.ok(Math.abs(H.lag.x) <= 0.16);
});

test('the baked arm is whole and light', () => { for (const k of ['hand', 'fore']) { const n = Buffer.from(ARMS[k].p, 'base64').length / 6, x = new Uint16Array(new Uint8Array(Buffer.from(ARMS[k].x, 'base64')).buffer); assert.ok(n < 5000 && x.length % 3 === 0); assert.ok(x.every(i => i < n)); } });
