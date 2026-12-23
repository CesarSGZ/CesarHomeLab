// The live career. The aircraft are built from code in a worker, drawn with WebGL2 and moved by
// the scroll: no video, no 3D files. If anything here fails, the page shows still pictures.
import { createRenderer } from './stage-gl.js';
import { createShow } from './stage-show.js';
import { SKY } from './stage-sky.js';
import { clamp, M4, V } from './math.js';

const NAMES = ['tornado', 'eurodrone', 'ravenstorm', 'tanker', 'hose'], file = f => new URL(f, import.meta.url), dark = () => document.documentElement.dataset.theme !== 'day';

function build() {
  const inPage = async () => { const { make } = await import('./stage-models.js'); return Object.fromEntries(NAMES.map(n => [n, make(n)])); };
  return new Promise((done, fail) => {
    let worker; try { worker = new Worker(file('./stage-models.js'), { type: 'module' }); } catch { inPage().then(done, fail); return; }
    const out = {}; worker.onerror = () => { worker.terminate(); inPage().then(done, fail); };
    worker.onmessage = ({ data }) => { out[data.name] = data; if (NAMES.every(n => out[n])) { worker.terminate(); done(out); } }; worker.postMessage(NAMES);
  });
}
async function picture(name, width) {
  const r = await fetch(file(name)); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY', ...(width ? { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' } : {}) });
}

// at, clock and cam replace scroll, time and camera; only the test page uses them.
export async function mount(box, { roles, still, lost, at, clock, cam }) {
  const canvas = box.querySelector('canvas'), layer = box.querySelector('.stage-labels'), touch = matchMedia('(pointer: coarse)').matches, lite = touch || (navigator.deviceMemory || 8) < 4;
  const R = createRenderer(canvas, { lite }); if (!R) return null;
  const [models, night, gold, nightLight, goldLight] = await Promise.all([build(), picture('sky-night.webp', lite && 2048), picture('sky-gold.webp', lite && 2048), picture('sky-night-light.webp'), picture('sky-gold-light.webp'), R.compiled()]);
  const gpu = Object.fromEntries(NAMES.map(n => [n, R.model(models[n])])), maps = { uSkyA: R.picture(night), uSkyB: R.picture(gold), uEnvA: R.picture(nightLight), uEnvB: R.picture(goldLight) };
  [night, gold, nightLight, goldLight].forEach(b => b.close());

  const cards = roles.map(r => r.querySelector('.role-card')), LEVELS = [2, 1.5, 1.25, 1, .8, .62];
  let show, view, W = 0, H = 0, level = lite ? 2 : 1, U = null, pick = 'tornado', F = null, focus = null, visible = false, raf = 0, then = 0, drawn = 0, busy = 0, slow = 0, count = 0, dead = false;
  const turn = { yaw: 0, pitch: 0, v: 0, on: null }, mouse = { x: 0, y: 0, in: false };

  function layout() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const portrait = w < 1000 && w / h < 1.15 || w < 760;
    if (!show || view.portrait !== portrait) show = createShow({ models, gpu, sky: SKY, portrait, still: still.matches });
    // The picture goes in the free space: right of the cards, under the page menu and over the chapter menu.
    // On a phone the cards take the whole width and pass over the picture, also with the phone on its side.
    const over = portrait || !!cards[0] && cards[0].offsetWidth > w * .6, left = over ? 0 : cards[0] ? cards[0].getBoundingClientRect().right - box.getBoundingClientRect().left + 16 : w * .40, right = w - (portrait ? 0 : Math.max(16, w * .025)), top = portrait ? 90 : 76, low = h - (portrait ? 78 : 84);
    W = w; H = h; view = { portrait, over, aspect: w / h, sx: (left + right) / w - 1, sy: 1 - (top + low) / h, share: [(right - left) / w * (portrait ? .94 : 1), (low - top) / h] };
    const k = Math.min(devicePixelRatio || 1, LEVELS[level]); R.resize(Math.round(w * k), Math.round(h * k)); busy = 1;
  }

  // Each card rests on a finished picture; the change happens between two cards.
  function story() {
    if (at) return at(); let u = 0; const [a, b] = view.over ? [.44, .99] : [.52, .60];
    for (let i = 0; i < cards.length - 1; i++) { const p = cards[i].getBoundingClientRect().bottom, q = cards[i + 1].getBoundingClientRect().top, x = clamp((a * H - p) / Math.max(q - p + (a - b) * H, H * .2)); u += x * x * (3 - 2 * x); }
    return u;
  }

  const tags = new Map();
  function labels(list) {
    const seen = new Set(), o = box.getBoundingClientRect(), over = view.over ? cards.map(c => c.getBoundingClientRect()).filter(r => r.bottom > o.top && r.top < o.bottom) : [];
    for (const l of list) {
      const [x, y, , w] = M4.point(F.vp, l.p); if (w < 0) continue; const X = (x * .5 + .5) * W, Y = (.5 - y * .5) * H; seen.add(l.id); let t = tags.get(l.id);
      if (!t) { const e = document.createElement('span'); if (l.b) { const b = document.createElement('b'); b.textContent = l.b; e.append(b); } if (l.s) e.append(l.s); if (l.chart) e.className = `chart ${l.chart}`; else e.className = l.mid ? 'mid' : ''; layer.append(e); t = { e, w: e.offsetWidth, on: 1 }; tags.set(l.id, t); }
      // The words go to the right of the line unless they would leave the screen.
      const back = l.left ? X > t.w + 8 : X + t.w > W - 8; if (!l.chart && !l.mid) t.e.classList.toggle('back', back);
      // A line goes from the part to its name: h pixels long, or up to the point `end`.
      const h = l.end ? clamp(Y - (.5 - M4.point(F.vp, l.end)[1] * .5) * H, -150, 150) : l.h, low = h < 0;
      // On a phone the cards pass over the picture: words that a card would cut disappear whole.
      const x0 = l.chart === 'left' || back && !l.chart && !l.mid ? X - t.w - 6 : l.chart && l.chart !== 'right' || l.mid ? X - t.w / 2 : X, y0 = l.chart ? Y - 24 : l.mid || low ? Y : Y - h, y1 = l.chart ? Y + 34 : y0 + Math.abs(h || 0) + 22;
      const hid = over.some(r => r.left - o.left < x0 + t.w + 6 && r.right - o.left > x0 && r.top - o.top < y1 && r.bottom - o.top > y0); t.on = still.matches ? +!hid : t.on + (+!hid - t.on) * .3;
      const k = clamp(l.o) * t.on; t.e.style.setProperty('--h', `${Math.max(l.end ? 40 : 0, Math.abs(h)).toFixed(1)}px`); t.e.classList.toggle('low', low); t.e.style.opacity = k.toFixed(3); t.e.style.transform = `translate(${X.toFixed(1)}px, ${(Y + (l.chart === 'under' && l.odd && W * view.share[0] / 12.6 < 74 ? 15 : 0)).toFixed(1)}px)`; t.e.hidden = k < .01;
    }
    for (const [id, t] of tags) if (!seen.has(id)) { t.e.remove(); tags.delete(id); }
  }
  const WORDS = { panel: 'Skin panel', rib: 'Rib', spar: 'Spar', frame: 'Frame', stringer: 'Stringer', blade: 'Propeller blade', antenna: 'Antenna' };
  const nameOf = P => { const n = P.name || WORDS[P.kind] || P.kind; return n[0].toUpperCase() + n.slice(1); };
  function point() {
    if (!mouse.in || turn.on !== null || !F) return null; const { uCamR: r, uCamU: u, uCamD: d, uTan: t, uShift: s } = F.u, x = (mouse.x / W * 2 - 1 - s[0]) * t[0], y = (1 - mouse.y / H * 2 - s[1]) * t[1];
    return show.under(U, { o: F.eye, d: V.norm([r[0] * x + u[0] * y - d[0], r[1] * x + u[1] * y - d[1], r[2] * x + u[2] * y - d[2]]) });
  }

  function tick(now) {
    raf = 0; if (!visible || dead) return; raf = requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - then) / 1000 || .016), goal = story(), before = U; then = now;
    if (U === null || at) U = goal; else if (still.matches) U = Math.round(goal); else U += clamp((goal - U) * (1 - Math.exp(-dt * 7)), -2.6 * dt, 2.6 * dt);
    if (Math.abs(goal - U) < 1e-4) U = goal;
    const change = Math.abs(U - Math.round(U)); if (turn.on === null) { turn.yaw += turn.v * dt; turn.v *= Math.exp(-dt * 3.2); if (change > .12) { const k = Math.exp(-dt * 6); turn.yaw *= k; turn.pitch *= k; turn.v *= k; } }
    const over = point(); if (over && over.i !== focus?.i) focus = { ...over, k: 0 }; if (focus) { focus.k += ((over ? 1 : 0) - focus.k) * (1 - Math.exp(-dt * 12)); if (!over && focus.k < .01) focus = null; }
    // At rest 30 pictures a second are enough; while something changes, all of them.
    const active = U !== before || Math.abs(turn.v) > .5 || turn.on !== null || focus || busy; busy = Math.max(0, busy - dt); if (still.matches && !active && drawn) return; if (!active && now - drawn < 30) return;
    F = show.frame(U, still.matches ? 3.2 : clock ? clock() : now / 1000, drawn ? Math.min(.1, (now - drawn) / 1000) : .016, { ...view, yaw: turn.yaw, pitch: turn.pitch, cam: cam?.(), night: dark() }, pick, focus); if (still.matches) busy = 0;
    Object.assign(F.u, maps); R.render(F); if (!drawn) box.classList.add('on');
    if (focus) { const { P } = focus; F.labels.push({ id: `part-${focus.i}`, b: nameOf(P), s: `${P.size[0].toFixed(2)} × ${P.size[1].toFixed(2)} m`, p: V.add(focus.p, [0, .5, 0]), h: 34, o: focus.k }); } labels(F.labels);
    layer.classList.toggle('dark', U > 3.4 && !dark());
    // Too slow for this computer? Draw fewer pixels.
    if (active && drawn && now - drawn < 200) { if (now - drawn > 23) slow++; if (++count === 24) { if (slow > 14 && level < LEVELS.length - 1) { level++; layout(); } slow = count = 0; } } drawn = now;
  }
  const wake = () => { if (!raf && visible && !dead) { then = performance.now(); drawn = 0; slow = count = 0; raf = requestAnimationFrame(tick); } };

  layout(); new ResizeObserver(() => { layout(); wake(); }).observe(box);
  await new Promise(ready => new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); ready(); }, { rootMargin: '10% 0px' }).observe(box));
  still.addEventListener?.('change', () => { show = null; layout(); wake(); });
  addEventListener('scroll', wake, { passive: true }); addEventListener('csg:theme', () => { busy = .3; wake(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; layer.replaceChildren(); lost?.(); });

  // Drag to turn. On a phone, up and down still scroll the page.
  box.addEventListener('pointerdown', e => { if (e.button) return; turn.on = e.pointerId; turn.x = e.clientX; turn.y = e.clientY; turn.v = 0; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => {
    const b = box.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.in = e.pointerType === 'mouse'; busy = Math.max(busy, .3); if (turn.on !== e.pointerId) return;
    const dx = e.clientX - turn.x, dy = e.clientY - turn.y, floor = U > 2.6; turn.x = e.clientX; turn.y = e.clientY; const k = 200 / Math.max(500, W); turn.yaw -= dx * k; turn.v = turn.v * .6 - dx * k * 60 * .4 * (still.matches ? 0 : 1); if (!touch) turn.pitch = clamp(turn.pitch + dy * k, -46, floor ? 32 : 60); if (floor) turn.yaw = clamp(turn.yaw, -60, 60);
  });
  const release = e => { if (turn.on === e.pointerId) turn.on = null; }; box.addEventListener('pointerup', release); box.addEventListener('pointercancel', release); box.addEventListener('pointerleave', () => { mouse.in = false; });
  return { aircraft(name) { pick = name; busy = 2; wake(); }, get state() { return { U, level, W, H, size: R.size && [R.size.w, R.size.h] }; } };
}
