// Training offline: the whole page is kept as one piece, so it opens at once and without signal, and never mixes two versions.
// The build writes a new VERSION when any of these files changes (scripts/build-pages-dist.mjs); the workouts live in training.js's own queue.
const VERSION = 'dev';
const CACHE = `entreno-${VERSION}`, FONTS = 'entreno-fonts';
const SHELL = [
  '/control/entreno/', '/control/entreno/entreno.js', '/control/entreno/entreno.css',
  '/theme.js', '/theme.css', '/assets/favicon.svg',
  '/control/mission-tokens.css', '/control/control.css', '/control/refinement.css', '/control/training.css', '/control/flight-control.css', '/control/rounded.css', '/control/mission.css',
  '/control/training.js', '/control/training-model.js', '/control/training-coach.js', '/control/training-insights.js', '/control/training-panels.js',
  '/control/training-plan.js', '/control/training-plan-panel.js', '/control/health-model.js'
];
// All or nothing, and never the sign-in page in place of a file. Each file is read whole at once: left half read, they block each other.
async function keep() {
  const all = await Promise.all(SHELL.map(async path => { const r = await fetch(path, { cache: 'reload', credentials: 'same-origin' }); if (!r.ok || r.redirected) throw new Error(path); return [path, new Response(await r.blob(), { headers: r.headers })]; }));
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
