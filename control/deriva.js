// Click Noiz: the door to the games. Choosing costs nothing: each game (Three.js, ~1 MB with its engine) is only downloaded when it is picked.
(() => {
  const VERSION = '20270130b';
  let game = null, marea = null, almacen = null, at = '', loading = null, csrf = '', user = null, ready = false, all = false;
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
    // The rooms of Aniquilación Planetaria: rooms('?room=…') reads, rooms(null, body) does.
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
  Object.assign(api, {
    // Última Señal: the bases one keeps, and the ones that are open to friends.
    async get(url) { const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' }); if (!response.ok) throw await failure(response); return response.json(); },
    async send(url, text) { const response = await fetch(url, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: text }); if (!response.ok) throw await failure(response); return response.json(); },
    marea() { return api.get('/control/api/marea/islas'); },
    island(slot) { return api.get(`/control/api/marea/islas?slot=${slot}`); },
    keep(text) { return api.send('/control/api/marea/islas', text); },
    isles(query, body) { return body ? api.send('/control/api/marea/salas', JSON.stringify(body)) : api.get(`/control/api/marea/salas${query || ''}`); },
  });

  // ---- The games ----
  const GAMES = [
    { id: 'almacen', name: 'Muelle 9', img: 'modo-almacen', kind: 'Ordenar un almacén en primera persona', text: 'Llega carga revuelta de medio universo. Cógela, colócala con cabeza, compra robots que lo hagan por ti y visita los almacenes de los demás. Sigue ganando mientras no estás.', main: 'Jugar', fresh: true },
    { id: 'marea', name: 'Última Señal', img: 'modo-marea', kind: 'Supervivencia en primera persona', text: 'Tu nave se ha estrellado en un planeta sin nombre. Explora, levanta tu base, llénala de torretas y aguanta cada noche a la colmena. Solo o con amigos.', main: 'Jugar' },
    { id: 'deriva', name: 'DERIVA', img: 'modo-deriva', kind: 'Defensa de la estación, sin final', text: 'Un marine, la estación Lázaro y oleadas de Vítreos cada vez peores, con un jefe cada diez. Torretas, robots y mucho que mejorar.', main: 'Jugar' },
    { id: 'orbital', name: 'Aniquilación Planetaria', img: 'modo-orbital', kind: 'Estrategia entre planetas', text: 'Mandas un bando entero: mineral, fábricas, ejércitos y titanes. Salta a otros mundos y lánzales una luna. Contra bots o con amigos.', main: 'Jugar', more: ['tutor', 'Tutorial'] },
  ];
  const seen = () => { try { return JSON.parse(localStorage.getItem('clicknoiz:visto')) || {}; } catch { return {}; } }, safe = t => String(t ?? '').replace(/[<>&"]/g, '');
  let door = null, rooms = {};
  const box = id => { let e = rooms[id]; if (!e) { e = rooms[id] = document.createElement('div'); e.className = 'cn-room'; root().append(e); } return e; };
  function choose() {
    if (at === 'marea' && marea) { marea.dispose(); marea = null; rooms.marea.remove(); delete rooms.marea; } if (at === 'almacen' && almacen) { almacen.dispose(); almacen = null; rooms.almacen.remove(); delete rooms.almacen; } if (at === 'deriva') game?.setActive(false); at = '';
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); if (!door) { root().innerHTML = ''; rooms = {}; door = document.createElement('div'); door.className = 'cn'; root().append(door); door.addEventListener('click', e => { const b = e.target.closest('[data-game]'); if (b) play(b.dataset.game, b.dataset.how); }); }
    const s = seen(), last = s.last; door.innerHTML = `<header><h1>Click Noiz</h1><p>¿A qué jugamos?</p></header><div class="cn-games">${GAMES.filter(g => all || g.id !== 'marea').map(g => `<article class="cn-game ${g.id}"><button type="button" class="cn-pic" data-game="${g.id}" tabindex="-1" aria-hidden="true"><img src="/control/deriva/img/${g.img}.webp?v=${VERSION}" alt="" width="768" height="432"></button><div><h2>${g.name}</h2><p class="kind">${g.kind}</p><p>${g.text}</p><p class="mark">${s[g.id] ? safe(s[g.id]) : g.fresh && !s[`${g.id}:ya`] ? 'Nuevo' : ''}</p><div class="go"><button type="button" class="cn-play" data-game="${g.id}">${last === g.id ? 'Seguir jugando' : g.main}</button>${g.more ? `<button type="button" class="cn-more" data-game="${g.id}" data-how="${g.more[0]}">${g.more[1]}</button>` : ''}</div></div></article>`).join('')}</div>`; show('');
  }
  function show(id) { door.hidden = id !== ''; for (const k in rooms) rooms[k].hidden = k !== id; }
  const wait = (e, name) => { let c = e.querySelector('.cn-wait'); if (!c) { c = document.createElement('div'); c.className = 'cn-wait'; e.append(c); } c.innerHTML = `<b>${name}</b><i></i><span>Cargando…</span>`; return c; };
  const broken = (id, c, error) => { console.error(error); c.innerHTML = `<b>No se ha podido cargar</b><span>${safe(error.message || error)}</span><button type="button" class="cn-play">Volver a los juegos</button>`; c.querySelector('button').onclick = () => { if (!game || id !== 'deriva') { rooms[id]?.remove(); delete rooms[id]; } choose(); }; };
  const style = href => new Promise(ok => { if (document.querySelector(`link[href="${href}"]`)) { ok(); return; } const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });
  // how: for Aniquilación Planetaria, 'tutor' goes straight to its tutorial.
  function play(which, how) {
    if (loading) return; const s = seen(); s.last = which; s[`${which}:ya`] = 1; try { localStorage.setItem('clicknoiz:visto', JSON.stringify(s)); } catch {}
    const id = which === 'marea' || which === 'almacen' ? which : 'deriva', e = box(id), name = GAMES.find(g => g.id === which).name; at = id; show(id);
    if (id === 'marea') { const c = wait(e, name); loading = style(`/control/marea.css?v=${VERSION}`).then(() => import(`./marea/menu.js?v=${VERSION}`)).then(m => { c.remove(); marea = m.mount(e, { api, user, home: choose }); }).catch(x => broken(id, c, x)).finally(() => { loading = null; }); return; }
    if (id === 'almacen') { const c = wait(e, name); loading = style(`/control/almacen.css?v=${VERSION}`).then(() => import(`./almacen/juego.js?v=${VERSION}`)).then(m => { c.remove(); almacen = m.mount(e, { api, user, home: choose }); }).catch(x => broken(id, c, x)).finally(() => { loading = null; }); return; }
    const start = which === 'orbital' ? (how === 'tutor' ? 'tutor' : 'war') : 'station'; if (game) { game.setActive(true); game.play(start); return; }
    const c = wait(e, name), inside = document.createElement('div'); e.prepend(inside); loading = import(`./deriva/engine.js?v=${VERSION}`).then(m => new Promise(ok => { game = m.mount(inside, { api, user, home: choose, start, ready: ok }); })).then(() => { c.remove(); }).catch(x => { game = null; broken(id, c, x); }).finally(() => { loading = null; });
  }
  const now = () => (at === 'marea' ? marea : at === 'almacen' ? almacen : at === 'deriva' ? game : null);
  function open() { if (!ready) return; if (!door) choose(); else now()?.setActive(true); }
  window.addEventListener('homelab:view', event => { if (event.detail === 'deriva') open(); else now()?.setActive(false); });
  document.addEventListener('visibilitychange', () => { if (at !== 'deriva') return; if (document.hidden) game?.setActive(false); else if (document.getElementById('deriva')?.classList.contains('active')) game?.setActive(true); });
  window.DerivaGame = {
    // everything: only the owner sees every game; guests, all but Última Señal (the server refuses it as well).
    initialise(token, sessionUser, everything = false) {
      csrf = token; user = sessionUser; all = everything; ready = true;
      if (document.getElementById('deriva')?.classList.contains('active')) open();
    },
  };
})();
