// ServerCesar panel (Servers view): power status, on / reboot / shut down with its progress, live figures, apps and consumption history.
(() => {
  const $ = s => document.getElementById('servercesar').querySelector(s);
  // Estimate for a kWh with taxes on the regulated tariff (PVPC) in December 2026; the owner can type his own.
  const PRICE = 0.30;
  const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR, RECENT = 15 * MIN;
  const APPS = {claude: 'Claude', chatgpt: 'ChatGPT', parsec: 'Parsec', tailscale: 'Tailscale'};
  const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const nf = (v, d = 0) => v == null ? '—' : v.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
  const date = (t, options) => new Date(t).toLocaleString('es-ES', options);
  const fmt = t => t ? date(t, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—';
  const lasting = ms => { const m = Math.max(0, Math.round(ms / MIN)); return m < 60 ? m + ' min' : m < 2880 ? Math.floor(m / 60) + ' h ' + m % 60 + ' min' : Math.floor(m / 1440) + ' días'; };
  const set = (s, text) => { $(s).textContent = text; };
  const feedback = (text = '', kind = '') => { const el = $('#sc-feedback'); el.hidden = !text; el.className = 'sc-feedback ' + kind; el.textContent = text; };
  let csrf = '', timer = 0, fastUntil = 0, started = false, last = null, readings = null, readingsAt = 0, range = 1, marks = [];

  // ---- What is going on ----
  const STEPS = {
    reboot: ['Orden enviada', 'El PC la recoge', 'Windows se reinicia', 'De vuelta'],
    shutdown: ['Orden enviada', 'El PC la recoge', 'Windows se cierra', 'Apagado'],
    wake: ['Orden enviada', 'El enchufe corta 10 s', 'Windows arranca', 'Encendido'],
  };

  // Follows the last order of the past 15 minutes: {type, step, state?, label?, error?}; step 4 = finished.
  function order(d, now) {
    const p = d.lastPower, w = d.lastWake, online = d.power?.state === 'online';
    const up = d.agent?.fresh ? Math.max(d.agent.bootTime || 0, d.agent.resumeTime || 0) : 0;
    if (w && now - w.at < RECENT && w.at > (p?.at || 0)) {
      if (online) return up > w.at ? {type: 'wake', step: 4} : null;
      if (!w.ok) return {error: 'No se pudo enviar la orden de encendido.'};
      const plug = d.lastPowerOn?.at > w.at - MIN ? d.lastPowerOn : null;
      if (plug?.status === 'failed') return {error: plug.result};
      if (now - w.at > 5 * MIN) return {error: 'Se envió la orden de encendido, pero el PC no ha vuelto.'};
      return {type: 'wake', step: plug && plug.status !== 'succeeded' ? 1 : 2, state: 'busy', label: 'Encendiendo'};
    }
    if (!p || p.status === 'expired' || now - p.at > RECENT) return null;
    const off = p.action === 'shutdown', took = p.completedAt || p.claimedAt || p.at;
    if (up > p.at) return off ? null : {type: p.action, step: 4};
    if (off && d.power?.state === 'off') return {type: p.action, step: 4};
    if (p.status === 'failed') return {error: (off ? 'El apagado' : 'El reinicio') + ' falló: ' + (p.result || 'sin detalle')};
    if (p.status === 'queued') return {type: p.action, step: 1, state: 'busy', label: 'Orden en cola'};
    if (off && online && d.agent?.receivedAt > took + MIN) return {error: 'El PC sigue encendido después de la orden de apagado.'};
    if (off && now - took > MIN) return {type: p.action, step: 2, state: 'lost', label: 'Apagado sin confirmar'};
    return {type: p.action, step: 2, state: 'busy', label: off ? 'Apagando' : 'Reiniciando'};
  }

  function view(d, now = Date.now()) {
    const o = order(d, now), a = d.agent, watts = d.plug?.fresh ? d.plug.apower : null, seen = a ? 'Último informe hace ' + lasting(now - a.receivedAt) : 'Aún no ha enviado ningún informe';
    const base = {
      online: {state: 'on', label: 'Encendido', sub: a?.fresh ? 'Desde hace ' + lasting(now - Math.max(a.bootTime || 0, a.resumeTime || 0)) : 'Responde, pero sin informe del PC'},
      off: {state: 'off', label: 'Apagado', sub: d.plug?.output === false ? 'El enchufe tiene la corriente cortada' : 'El enchufe marca ' + nf(watts, 1) + ' W'},
      unconfigured: {state: 'lost', label: 'Sin configurar', sub: 'Completa los detalles técnicos'},
    }[d.power?.state] || (watts > 20 ? {state: 'lost', label: 'Encendido, sin señal', sub: 'Gasta ' + nf(watts) + ' W. ' + seen} : {state: 'lost', label: 'Sin señal', sub: seen});
    return {...base, ...(o?.state && {state: o.state, label: o.label, sub: o.state === 'busy' ? 'Suele tardar un par de minutos' : base.sub}), order: o};
  }

  // ---- Consumption: the plug's Wh counter, one reading per quarter (per hour after two days) ----
  // Each stretch between two readings has exact energy. Longer than 100 min means readings are missing: it counts
  // in the totals, but its average is not drawn and its hours are not counted as on or off.
  function stretches(rows) {
    return rows.slice(1).map(([to, wh], i) => {
      const [from, before] = rows[i], used = wh - before, gap = used < 0 || to - from > 100 * MIN;
      return {from, to, wh: Math.max(0, used), w: gap ? null : used / ((to - from) / HOUR)};
    });
  }
  const midnight = (t, days = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); };
  const kwh = (list, from, to = Infinity) => { const l = list.filter(s => s.from >= from && s.from < to); return l.length ? l.reduce((sum, s) => sum + s.wh, 0) / 1000 : null; };

  function usage(rows, days, now = Date.now()) {
    const all = stretches(rows), today = midnight(now), month = new Date(today).setDate(1);
    const start = days === 30 ? midnight(now, -29) : now - days * DAY, end = days === 30 ? midnight(now, 1) : now;
    const inside = all.filter(s => s.to > start), known = inside.filter(s => s.w != null), hours = l => l.reduce((sum, s) => sum + (s.to - Math.max(s.from, start)) / HOUR, 0);
    let list;
    if (days === 30) list = Array.from({length: 30}, (_, i) => ({from: midnight(now, i - 29), to: midnight(now, i - 28)}))
      .map(d => ({...d, v: kwh(all, d.from, d.to)}));
    else list = (days === 1 ? all : stretches(rows.filter((r, i) => i === rows.length - 1 || Math.round(r[0] / (15 * MIN)) % 4 === 0)))
      .filter(s => s.to > start).map(s => ({from: Math.max(s.from, start), to: s.to, v: s.w}));
    const since = rows[0]?.[0] || null, spent = kwh(all, month), days31 = new Date(month).setMonth(new Date(month).getMonth() + 1) - month, elapsed = now - Math.max(month, since || 0), measured = hours(known);
    return {start, end, marks: list.filter(m => m.v != null), since, measured, on: known.length ? hours(known.filter(s => s.w > 20)) : null,
      today: kwh(all, today), yesterday: kwh(all, midnight(now, -1), now - DAY), month: spent, forecast: spent != null && elapsed > DAY ? spent * days31 / elapsed : null,
      mean: measured ? known.reduce((sum, s) => sum + s.w * (s.to - Math.max(s.from, start)) / HOUR, 0) / measured : null, peak: known.length ? Math.max(...known.map(s => s.w)) : null};
  }

  function drawEnergy() {
    if (!readings) return;
    const u = usage(readings, range), bars = range === 30, unit = bars ? ' kWh' : ' W', own = Number(localStorage.getItem('sc-price')), price = own || PRICE, euros = k => nf(k * price, 2) + ' €';
    const W = $('[data-sc-chart]').clientWidth || 720, H = 220, L = 46, R = 10, T = 12, B = 26;
    const tile = (name, value, note) => { set(`[data-sc-${name}]`, value); set(`[data-sc-${name}-note]`, note); };
    tile('today', u.today == null ? '—' : euros(u.today), u.today == null ? '' : nf(u.today, 2) + ' kWh' + (u.yesterday ? `. Ayer a esta hora, ${nf(u.yesterday, 2)}` : ''));
    tile('month', u.month == null ? '—' : euros(u.month), u.month == null ? '' : nf(u.month, 1) + ' kWh');
    tile('forecast', u.forecast == null ? '—' : '≈ ' + euros(u.forecast), u.forecast == null ? 'Falta un día de datos' : '≈ ' + nf(u.forecast) + ' kWh si sigue igual');
    set('[data-sc-mean-label]', 'Media en ' + (range === 1 ? '24 h' : range + ' días'));
    tile('mean', u.mean == null ? '—' : nf(u.mean) + ' W', u.mean == null ? '' : `Máximo ${nf(u.peak)} W. Encendido ${nf(u.on)} h`);
    const missing = (Math.min(u.end, Date.now()) - Math.max(u.start, u.since || 0)) / HOUR - u.measured;
    set('[data-sc-note]', [u.since ? 'Histórico desde el ' + fmt(u.since) + '.' : 'Aún no hay lecturas: la primera llega en unos 15 minutos.', u.since && missing > 1.7 ? 'En este periodo faltan ' + nf(missing) + ' h sin lecturas.' : '', own ? '' : 'Precio estimado: tarifa regulada con impuestos, sin la potencia contratada.'].filter(Boolean).join(' '));
    marks = u.marks;
    const max = Math.max(bars ? .4 : 40, ...marks.map(m => m.v)), pow = 10 ** Math.floor(Math.log10(max / 3)), step = [1, 2, 5, 10].map(n => n * pow).find(s => max / s <= 4), top = Math.ceil(max / step) * step;
    const x = t => L + (t - u.start) / (u.end - u.start) * (W - L - R), y = v => T + (1 - v / top) * (H - T - B), base = y(0);
    let svg = '';
    for (let v = 0; v <= top + step / 9; v += step) svg += `<path class="grid" d="M${L} ${y(v)}H${W - R}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${nf(v, step < 1 ? 1 : 0)}</text>`;
    const tick = new Date(range === 1 ? u.start : midnight(u.start)); if (range === 1) tick.setHours(Math.ceil((tick.getHours() + 1) / 6) * 6, 0, 0, 0);
    for (; tick.getTime() < u.end; range === 1 ? tick.setHours(tick.getHours() + 6) : tick.setDate(tick.getDate() + (bars ? 7 : 1))) {
      const at = x(tick.getTime()); if (at < L || at > W - (bars ? 48 : 20)) continue;
      svg += `<text x="${at}" y="${H - 6}" text-anchor="${bars ? 'start' : 'middle'}">${date(tick, range === 1 ? {hour: '2-digit', minute: '2-digit'} : bars ? {day: 'numeric', month: 'short'} : {weekday: 'short'})}</text>`;
    }
    if (bars) svg += marks.map(m => `<rect class="bar" x="${x(m.from) + 1}" y="${y(m.v)}" width="${Math.max(1, x(m.to) - x(m.from) - 2)}" height="${base - y(m.v)}" rx="3"/>`).join('');
    else {
      let line = '', area = '', prev = null;
      for (const m of marks) {
        const a = x(m.from), b = x(m.to), h = y(m.v), joined = prev === m.from;
        line += (joined ? `V${h}` : `M${a} ${h}`) + `H${b}`; area += `M${a} ${base}V${h}H${b}V${base}Z`; prev = m.to;
      }
      svg += `<path class="area" d="${area}"/><path class="line" d="${line}"/>`;
    }
    $('[data-sc-chart]').innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${bars ? 'Energía por día en kWh' : 'Potencia media en vatios'}, ${marks.length} valores">${svg}<path class="cursor" d=""/></svg>`;
    const value = m => (bars ? date(m.from, {weekday: 'short', day: 'numeric', month: 'short'}) : fmt(m.from) + '–' + date(m.to, {hour: '2-digit', minute: '2-digit'})) + ' · ' + nf(m.v, bars ? 2 : 0) + unit;
    const idle = (bars ? 'kWh por día' : 'Vatios de media') + '. Toca la gráfica para ver cada valor.';
    set('[data-sc-value]', idle);
    $('[data-sc-chart]').onpointerdown = $('[data-sc-chart]').onpointermove = e => {
      const px = e.clientX - e.currentTarget.getBoundingClientRect().left, t = u.start + (px - L) / (W - L - R) * (u.end - u.start), m = marks.find(k => t >= k.from && t < k.to);
      set('[data-sc-value]', m ? value(m) : 'Sin lecturas en ese momento');
      $('.cursor').setAttribute('d', `M${Math.min(W - R, Math.max(L, px))} ${T}V${base}`);
    };
  }

  // ---- Painting ----
  const gauge = (name, value, max, text) => { const el = $(`[data-gauge=${name}]`); el.style.setProperty('--v', value == null || !max ? 0 : Math.max(1, Math.min(100, value / max * 100))); el.querySelector('b').textContent = text; };

  function appState(name, a) {
    if (!a) return ['unknown', 'Sin datos'];
    if (a.service === 'stopped') return ['down', 'Servicio detenido'];
    if (a.running === false) return ['down', 'Cerrada, abriéndose'];
    if (a.responding === false) return ['warn', 'No responde'];
    if (a.signedIn === false) return ['warn', 'Sesión cerrada'];
    if (a.online === false) return ['warn', 'Sin red'];
    return [a.health, name === 'tailscale' ? 'Conectado' : 'Abierta'];
  }

  function render(d) {
    last = d;
    window.HomeBoard?.set('infrastructure', d);
    const now = Date.now(), v = view(d, now), o = v.order, live = d.power?.state === 'online' && d.agent?.fresh ? d.agent : null, plug = d.plug?.fresh ? d.plug : null;
    $('[data-sc-hero]').dataset.state = v.state;
    set('[data-sc-state]', v.label); set('[data-sc-sub]', v.sub);
    const steps = $('[data-sc-steps]'); steps.hidden = !o?.type;
    if (o?.type) steps.innerHTML = STEPS[o.type].map((s, i) => `<li class="${i < o.step ? 'done' : i === o.step ? 'now' : ''}">${s}</li>`).join('');
    if (o?.state === 'busy') fastUntil = Math.max(fastUntil, now + MIN);
    if (o?.error) feedback(o.error, 'error'); else if (o || now > fastUntil) feedback();

    gauge('plug', plug?.apower, 300, plug ? nf(plug.apower) + ' W' : '—');
    gauge('cpu', live?.cpu, 100, live ? nf(live.cpu) + ' %' : '—');
    gauge('ram', live?.ram, 100, live ? nf(live.ram) + ' %' : '—');
    gauge('disk', live?.diskFreeGb, live?.diskTotalGb, live ? nf(live.diskFreeGb) + ' GB' : '—');
    $('[data-sc-apps]').innerHTML = Object.entries(APPS).map(([k, name]) => { const a = live && d.apps?.[k], [health, text] = appState(k, a); return `<li data-health="${health}"${a?.version ? ` title="Versión ${esc(a.version)}"` : ''}><i></i><strong>${name}</strong><small>${text}</small></li>`; }).join('');

    $('[data-sc-buttons]').hidden = !d.canWake;
    // Owner's choice: a silent agent or a cached "on" never blocks a button; only the short cooldowns do.
    $('#sc-wake').disabled = !d.canWake || d.power?.state === 'unconfigured' || now < (d.cooldownUntil || 0);
    $('#sc-reboot').disabled = !d.canWake || now < (d.powerCooldownUntil || 0);
    $('#sc-shutdown').disabled = $('#sc-reboot').disabled || !d.shutdownEnabled;

    const a = d.agent, r = d.lastResume, causes = {network: 'por red', timer: 'por temporizador', other: 'por otro dispositivo'}, e = readings?.at(-1);
    $('[data-sc-facts]').innerHTML = Object.entries({
      'Arranque de Windows': fmt(a?.bootTime),
      'Último informe': a ? fmt(a.receivedAt) + ' · agente ' + (a.version || '—') : '—',
      'Sesión de Windows': live ? (live.userSession ? 'Iniciada' : 'Sin iniciar') : '—',
      'Última reactivación': r?.at ? fmt(r.at) + ' ' + (causes[r.kind] || '') : '—',
      'Último encendido pedido': d.lastWake ? fmt(d.lastWake.at) : '—',
      'Paquete de encendido': a?.wolPath ? (a.wolPath.ok ? 'Llega' : 'No llega') + ' · ' + fmt(a.wolPath.at) : 'Sin comprobar',
      'Enchufe': plug ? (plug.output === false ? 'Corriente cortada' : 'Dando corriente') + (e?.[2] ? ` · ${nf(e[2])} V · ${nf(e[3])} °C` : '') : 'Sin señal',
    }).map(([k, t]) => `<div><dt>${k}</dt><dd>${esc(t)}</dd></div>`).join('');
    const cfg = $('#sc-config'); $('[data-sc-forms]').hidden = !d.canWake;
    if (d.config && !cfg.dataset.filled) { const f = $('#sc-config-form'); for (const k of ['mac', 'host', 'wolPort']) f[k].value = d.config[k]; f.probePorts.value = d.config.probePorts.join(', '); cfg.dataset.filled = '1'; }
    if (d.shellyCloud && !cfg.dataset.saved) { set('[data-sc-cloud-state]', d.shellyCloud.deviceKnown ? 'Nube de Shelly guardada y lista como plan B.' : 'Nube de Shelly guardada. Falta que el enchufe envíe su ID.'); $('#sc-cloud-form').server.value ||= d.shellyCloud.server; }
  }

  // ---- Talking to the website ----
  const API = '/control/api/servercesar/';
  const get = async path => { const r = await fetch(API + path, {credentials: 'same-origin', headers: {accept: 'application/json'}}); if (!r.ok) throw new Error(r.status); return r.json(); };
  const post = async (path, body) => { const r = await fetch(API + path, {method: 'POST', credentials: 'same-origin', headers: {'content-type': 'application/json', 'x-csrf-token': csrf}, body: JSON.stringify(body)}); return {error: r.ok ? null : 'error ' + r.status, ...await r.json().catch(() => ({}))}; };

  async function refresh() {
    clearTimeout(timer);
    const visible = document.getElementById('infrastructure').classList.contains('active');
    try {
      render(await get('status'));
      if (visible && Date.now() - readingsAt > RECENT) { readingsAt = Date.now(); readings = (await get('status?history')).readings; render(last); drawEnergy(); }
    } catch { feedback('No se pudo consultar el estado ahora mismo.', 'error'); }
    // A hidden tab asks for nothing; coming back to it refreshes. The agent only reports every 120 s.
    if (!document.hidden) timer = setTimeout(refresh, Date.now() < fastUntil ? 10e3 : visible ? MIN : 5 * MIN);
  }

  const ASK = {
    wake: '¿Encender ServerCesar?\n\nSi está apagado, el enchufe le corta la corriente 10 segundos y arranca solo. Si ya está encendido, no la corta.',
    reboot: '¿Reiniciar ServerCesar?\n\nSe cerrará todo lo que esté abierto y volverá solo en unos minutos.',
    shutdown: '¿Apagar ServerCesar por completo?\n\nPara volver a usarlo tendrás que pulsar «Encender».',
  };
  async function send(action) {
    if (!confirm(ASK[action])) return;
    for (const id of ['wake', 'reboot', 'shutdown']) $('#sc-' + id).disabled = true;
    feedback('Enviando la orden…');
    const r = await post(action === 'wake' ? 'wake' : 'power', {action}).catch(() => ({error: 'sin conexión con la web'}));
    if (r.ok) { fastUntil = Date.now() + 4 * MIN; feedback(action === 'wake' ? r.message : 'Orden enviada. El PC la recoge en 2 minutos como mucho.'); }
    else { fastUntil = Date.now() + 15e3; feedback(r.error === 'cooldown' ? 'Acabas de enviar otra orden. Espera un momento.' : 'No se pudo enviar: ' + (r.message || r.error), 'error'); }
    setTimeout(refresh, 1500);
  }

  async function save(event) {
    event.preventDefault();
    const f = event.currentTarget, cloud = f.id === 'sc-cloud-form', out = cloud ? '[data-sc-cloud-state]' : '[data-sc-config-state]';
    const messages = {invalid_mac: 'La MAC no es válida (AA-BB-CC-DD-EE-FF).', invalid_host: 'El host no es válido.', invalid_wol_port: 'El puerto de encendido no es válido.', invalid_probe_ports: 'Los puertos de comprobación no son válidos (máximo 4).', invalid_cloud_server: 'El servidor debe ser como shelly-123-eu.shelly.cloud.', invalid_cloud_key: 'La clave no parece válida. Cópiala entera desde la app.'};
    set(out, 'Guardando…');
    const r = await post(cloud ? 'shelly-cloud' : 'config', Object.fromEntries(new FormData(f))).catch(() => ({error: 'sin conexión con la web'}));
    if (r.ok && cloud) { f.key.value = ''; $('#sc-config').dataset.saved = '1'; }
    set(out, r.ok ? r.check || 'Guardado.' : messages[r.error] || 'No se pudo guardar: ' + r.error);
  }

  window.ServerCesar = {
    view, usage,
    initialise(token, canWake) {
      csrf = token || '';
      if (started || !document.getElementById('servercesar')) return; started = true;
      $('[data-sc-buttons]').hidden = !canWake;
      for (const id of ['wake', 'reboot', 'shutdown']) $('#sc-' + id).addEventListener('click', () => send(id));
      for (const id of ['#sc-config-form', '#sc-cloud-form']) $(id).addEventListener('submit', save);
      $('[data-sc-range]').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; range = Number(b.value); for (const k of e.currentTarget.children) k.setAttribute('aria-pressed', k === b); drawEnergy(); });
      const price = $('#sc-price'); price.value = localStorage.getItem('sc-price') || PRICE.toFixed(2); price.addEventListener('input', () => { localStorage.setItem('sc-price', price.value); drawEnergy(); });
      $('#sc-import').addEventListener('click', async e => {
        const button = e.currentTarget; button.disabled = true; set('[data-sc-cloud-state]', 'Trayendo el consumo de los últimos 32 días. Tarda unos 40 segundos…');
        const r = await post('shelly-cloud', {history: true}).catch(() => ({error: 'sin conexión con la web'}));
        $('#sc-config').dataset.saved = '1'; button.disabled = false; readingsAt = 0;
        set('[data-sc-cloud-state]', r.ok ? `Añadidas ${r.added} horas.` : 'No se pudo traer: ' + r.error); refresh();
      });
      addEventListener('resize', drawEnergy);
      addEventListener('homelab:view', event => { if (event.detail === 'infrastructure') refresh(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
      refresh();
    }
  };
  if (window.ServerCesarPending) window.ServerCesar.initialise(window.ServerCesarPending.csrf, window.ServerCesarPending.canWake);
})();
