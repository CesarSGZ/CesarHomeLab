// Training as an app of its own (/control/entreno/): the same Training, alone on the page. Inside the Android app, `window.Android`
// is its bridge: the rest alarm, the version it is and how to install a new one. In a browser everything else works the same.
(() => {
  const phone = window.Android?.version ? window.Android : null, HOUR = 36e5, opened = Date.now();
  const $ = id => document.getElementById(id);

  // ---------- Look ----------
  const dress = () => {
    const night = document.documentElement.dataset.theme !== 'day';
    $('app-theme').textContent = night ? 'Modo claro' : 'Modo oscuro';
    phone?.tema?.(night);
  };
  $('app-theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'day' ? 'night' : 'day';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('csg-colour-mode', next); } catch { /* only until it closes */ }
    dress();
  });
  dress();

  // ---------- The phone's back button: closes what is open, then goes to the first tab, then to Salud; false lets the app go to the background ----------
  window.atras = () => {
    const layer = $('tl-layer');
    if (layer && !layer.hidden) { const b = layer.querySelector('[data-act^="close"], [data-pl="cancel"]'); if (b) b.click(); else layer.click(); return true; }
    const first = document.querySelector('#training-app .tl-tabs button'), front = document.querySelector('#training-app .tl-worlds [data-tab="dia"][aria-pressed="false"]');
    const to = first?.getAttribute('aria-selected') === 'false' ? first : front;
    if (to) { to.click(); return true; }
    return false;
  };

  // ---------- What is new: of the Android app, and of the page it shows ----------
  let news = null, waiting = false, asking = false;
  const tell = (title, text, button, act = update) => {
    const node = $('app-news');
    node.innerHTML = '<div><b></b><span></span></div>';
    node.querySelector('b').textContent = title; node.querySelector('span').textContent = text;
    if (button) { const b = document.createElement('button'); b.type = 'button'; b.textContent = button; b.addEventListener('click', act); node.append(b); }
    node.hidden = false;
  };
  const offer = () => tell('Hay una versión nueva', news.notes, 'Actualizar');
  async function look() {
    try {
      const r = await fetch('/control/entreno/app.json', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok || r.redirected) return;
      const found = await r.json();
      if (phone && found.version > phone.version()) { news = found; if (!waiting) offer(); return; }
      // The page updates itself; this says what has changed, once.
      let seen = null; try { seen = localStorage.getItem('entreno-novedades'); } catch { /* it will say it again */ }
      if (found.web && !fresh && $('app-news').hidden && seen !== found.web.id) tell('Novedades', found.web.notes, 'Vale', () => { try { localStorage.setItem('entreno-novedades', found.web.id); } catch { /* same */ } $('app-news').hidden = true; });
    } catch { /* no signal: next time */ }
  }
  function update() {
    waiting = true; asking = !phone.puedeInstalar();
    if (asking) { tell('Un permiso, solo esta vez', 'Activa «Permitir de esta fuente» y vuelve atrás.', 'Abrir'); return phone.pedirPermiso(); }
    tell('Bajando la versión nueva', 'Cuando acabe, Android te pedirá confirmarla.');
    phone.actualizar();
  }
  window.falloInstalar = cancelled => { waiting = false; tell(cancelled ? 'Actualización cancelada' : 'No se ha podido actualizar', cancelled ? 'Puedes hacerla cuando quieras.' : 'Prueba otra vez con mejor conexión.', 'Actualizar'); };

  // Set when a newer page is ready behind the one he sees.
  let fresh = false;
  const ready = () => { fresh = true; if (!news && !waiting) tell('Hay una versión nueva', 'Se actualiza en un segundo y no pierdes nada.', 'Actualizar', () => location.reload()); };

  // ---------- Start ----------
  let token = '';
  $('app-out').addEventListener('click', async () => {
    if (!confirm('¿Cerrar sesión en este dispositivo?')) return;
    try { await fetch('/control/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': token } }); } catch { return; }
    location.replace('/control/login?app=entreno');
  });
  async function start() {
    try {
      // With one bar of signal the answer may never come: after four seconds it opens with what this phone has.
      const r = await fetch('/control/api/session', { credentials: 'same-origin', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
      if (r.status === 401) return location.replace('/control/login?app=entreno');
      const session = await r.json();
      if (!session.ok || !session.access?.capabilities?.includes('training:read')) return location.replace('/control/');
      token = session.csrfToken;
    } catch { /* offline: training.js asks for the token again before sending anything */ }
    window.TrainingLab.initialise(token);
    look();
  }
  start();

  // ---------- Offline copy, and new versions of the page itself ----------
  if (!('serviceWorker' in navigator)) return;
  const had = Boolean(navigator.serviceWorker.controller);
  let worker = null, left = 0, looked = Date.now();
  navigator.serviceWorker.register('/control/entreno/sw.js', { scope: '/control/entreno/' }).then(r => { worker = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) return;
    // Just opened: change now, before he starts. Later it waits until he has been away for a while, never in the middle of a workout.
    if (Date.now() - opened < 8000 && !document.activeElement?.matches?.('input, textarea, select')) location.reload(); else ready();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { left = Date.now(); return; }
    if (asking && phone.puedeInstalar()) update();
    if (fresh && left && Date.now() - left > HOUR / 2) return location.reload();
    if (Date.now() - looked > HOUR / 6) { looked = Date.now(); worker?.update().catch(() => {}); look(); }
  });
})();
