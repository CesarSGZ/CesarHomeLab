import { Engine } from './engine/engine.js';
import { build } from './scenes.js';

const q = new URLSearchParams(location.search), W = +(q.get('w') || 960), H = +(q.get('h') || 540);
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const engine = new Engine(W, H, canvas), scenes = build(engine), ready = {};

async function use(name) {
  if (!ready[name]) ready[name] = scenes[name].load ? await scenes[name].load() || true : true;
  for (const a of engine.actors) a.visible = false;
  return scenes[name];
}
// Send one picture to the local renderer as 16-bit RGB, top row first.
async function send(url) {
  const b = engine.read(), o = new Uint16Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    let s = (H - 1 - y) * W * 4, d = y * W * 3;
    for (let x = 0; x < W; x++, s += 4) { o[d++] = b[s] * 65535 + .5; o[d++] = b[s + 1] * 65535 + .5; o[d++] = b[s + 2] * 65535 + .5; }
  }
  const r = await fetch(url, { method: 'POST', body: o.buffer });
  if (!r.ok) throw new Error('frame refused');
}
window.film = {
  list: () => Object.entries(scenes).map(([k, v]) => [k, v.dur]),
  async render({ scene, t, i = 0, N = 16, fps = 30, shutter = .5, url }) {
    const s = await use(scene), t0 = performance.now();
    engine.frame(s.update, t, { N, fps, shutter, index: i });
    engine.show();
    await send(url);
    return performance.now() - t0;
  }
};
document.title = 'ready';
