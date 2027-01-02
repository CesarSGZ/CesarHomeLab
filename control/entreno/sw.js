// Training offline: the whole page is kept as one piece, so it opens at once and without signal, and never mixes two versions.
// The build writes a new VERSION, and what each file must be, when any of them changes (scripts/build-pages-dist.mjs); the workouts live in training.js's own queue.
const VERSION = 'dev';
const SUMS = {};
const CACHE = `entreno-${VERSION}`, FONTS = 'entreno-fonts';
const SHELL = [
  '/control/entreno/', '/control/entreno/entreno.js', '/control/entreno/entreno.css',
  '/theme.js', '/theme.css', '/assets/favicon.svg',
  '/control/mission-tokens.css', '/control/control.css', '/control/refinement.css', '/control/training.css', '/control/flight-control.css', '/control/rounded.css', '/control/mission.css',
  '/control/training.js', '/control/training-model.js', '/control/training-coach.js', '/control/training-rest.js', '/control/training-context.js', '/control/training-insights.js', '/control/training-panels.js',
  '/control/training-plan.js', '/control/training-plan-panel.js', '/control/health-model.js', '/control/health-panel.js', '/control/health-insights.js', '/control/health-days.js', '/control/health-coach.js', '/control/health-coach-panel.js'
];
// All or nothing: while a new version spreads, Cloudflare may still send an old file, or the home page in place of a new one. If one is not
// what it should be, the copy it had stays and it tries again the next time it opens. Each file is read whole at once: left half read, they block each other.
const sum = async body => [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
async function keep() {
  const all = await Promise.all(SHELL.map(async path => { const r = await fetch(path, { cache: 'reload', credentials: 'same-origin' }); if (!r.ok || r.redirected) throw new Error(path); const body = await r.arrayBuffer(); if (SUMS[path] && SUMS[path] !== await sum(body)) throw new Error(path); return [path, new Response(body, { headers: r.headers })]; }));
  const cache = await caches.open(CACHE);
  await Promise.all(all.map(([path, r]) => cache.put(path, r)));
}
self.addEventListener('install', e => e.waitUntil(keep().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('entreno-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(FONTS).then(async cache => (await cache.match(e.request)) || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin || !SHELL.includes(url.pathname)) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(hit => hit || fetch(e.request)));
});
