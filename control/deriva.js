// DERIVA loader: the game (Three.js, ~1 MB with the engine) is only downloaded the first time the section opens.
(() => {
  const VERSION = '20270106a';
  let game = null, loading = null, csrf = '', user = null, ready = false;
  const root = () => document.getElementById('deriva-app');
  const failure = async response => {
    let body = {};
    try { body = await response.json(); } catch {}
    if (response.status === 401) location.assign('/control/login');
    return Object.assign(new Error(body.error || 'No se pudo conectar.'), { status: response.status, version: body.version });
  };
  const api = {
    async load() {
      const response = await fetch('/control/api/deriva/save', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw await failure(response);
      return response.json();
    },
    async raids(body) {
      const response = await fetch('/control/api/deriva/raids', body ? { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify(body) } : { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw await failure(response);
      return response.json();
    },
    async base(name) {
      const response = await fetch(`/control/api/deriva/raids?base=${encodeURIComponent(name)}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw await failure(response);
      return (await response.json()).base;
    },
    // The rooms of Guerra Orbital: rooms('?room=…') reads, rooms(null, body) does.
    async rooms(query, body) {
      const response = await fetch(`/control/api/deriva/salas${query || ''}`, body ? { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify(body) } : { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw await failure(response);
      return response.json();
    },
    version: VERSION,
    // The version published right now (this very file, never from the cache): the game offers to update when it is newer.
    async latest() {
      try { const response = await fetch('/control/deriva.js', { credentials: 'same-origin', cache: 'no-store' }); return response.ok ? ((/const VERSION = '([0-9a-z]+)'/.exec(await response.text()) || [])[1] || '') : ''; } catch { return ''; }
    },
    // One small record per wave played, for tuning the game (best effort: a failure never bothers the player).
    async log(record) {
      try { await fetch('/control/api/deriva/log', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify(record) }); } catch {}
    },
    async ranking() {
      const response = await fetch('/control/api/deriva/ranking', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw await failure(response);
      return response.json();
    },
    async store(save, version) {
      const response = await fetch('/control/api/deriva/save', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify({ version, save }),
      });
      if (!response.ok) throw await failure(response);
      return response.json();
    },
  };
  function open() {
    if (!ready) return;
    if (game) { game.setActive(true); return; }
    if (loading) return;
    loading = import(`./deriva/engine.js?v=${VERSION}`)
      .then(module => { game = module.mount(root(), { api, user }); })
      .catch(error => {
        loading = null;
        root().innerHTML = `<p class="eyebrow"><span></span> CLICK NOIZ</p><h2>No se pudo cargar el juego.</h2><p>${String(error.message || error).replace(/[<>&]/g, '')}</p>`;
      });
  }
  window.addEventListener('homelab:view', event => { if (event.detail === 'deriva') open(); else game?.setActive(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game?.setActive(false); else if (document.getElementById('deriva')?.classList.contains('active')) game?.setActive(true); });
  window.DerivaGame = {
    initialise(token, sessionUser) {
      csrf = token; user = sessionUser; ready = true;
      if (document.getElementById('deriva')?.classList.contains('active')) open();
    },
  };
})();
