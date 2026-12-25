// Home: one live tile per section, drawn from what each section has already loaded (no requests of its own).
// A section calls HomeBoard.set(name, data) every time it paints; the tile is a drawing of that data, and the assistant
// on top turns the same data into plain sentences: what needs a look first, the rest in one paragraph.
(() => {
  const E = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const N = (v, d = 0) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' }).format(v);
  const EUR = v => `${N(v)} €`;
  const plural = (n, one, many) => `${N(n)} ${n === 1 ? one : many}`;
  const addDays = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const gap = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  const fmt = (iso, o) => new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...o }).format(new Date(iso + 'T12:00:00Z')).replace('.', '');
  const when = n => (n < 0 ? `hace ${plural(-n, 'día', 'días')}` : n === 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`);
  const big = (value, label, note = '') => `<p class="hb-big"><b>${value}</b><span>${label}</span></p>${note ? `<p class="hb-note">${note}</p>` : ''}`;
  // Columns with an optional dashed line for "the usual"; the last one is now.
  const columns = (rows, usual = 0, alt = '') => {
    const top = Math.max(usual, ...rows.map(r => r.value), 1);
    return `<div class="hb-cols" role="img" aria-label="${E(alt)}">${usual ? `<i class="usual" style="bottom:${(usual / top * 100).toFixed(1)}%"></i>` : ''}${rows.map(r => `<span title="${E(r.title)}" class="${r.now ? 'now' : ''}"><i style="height:${Math.max(r.value ? 3 : 0, r.value / top * 100).toFixed(1)}%"></i></span>`).join('')}</div>
      <div class="hb-axis" aria-hidden="true">${rows.map(r => `<span class="${r.now ? 'now' : ''}">${E(r.label)}</span>`).join('')}</div>`;
  };

  const APPS = { claude: 'Claude', chatgpt: 'ChatGPT', parsec: 'Parsec', tailscale: 'Tailscale' };

  const draw = {
    todo({ doc, model, now, today }) {
      const soon = model.upcoming(doc, today, 300).filter(r => gap(today, r.task.due) >= 0 && gap(today, r.task.due) < 14);
      const routines = model.routinesToday(doc, today), done = routines.filter(r => model.doneOn(r.task, today)).length;
      const days = Array.from({ length: 14 }, (_, i) => { const date = addDays(today, i); return { date, i, n: soon.filter(r => r.task.due === date).length }; });
      const rows = [...now, ...soon.filter(r => !now.some(x => x.task.id === r.task.id))].slice(0, 4);
      return `<div class="hb-split"><div>${big(now.length, now.length === 1 ? 'pendiente para hoy' : 'pendientes para hoy')}
          ${routines.length ? `<p class="hb-pips" title="Rutinas de hoy">${routines.map(r => `<i class="${model.doneOn(r.task, today) ? 'on' : ''}"></i>`).join('')}<span>${done} de ${routines.length} rutinas</span></p>` : ''}</div>
        <ul class="hb-list">${rows.map(r => { const n = r.task.due ? gap(today, r.task.due) : null; return `<li><span>${E(r.task.title)}</span><em class="${n !== null && n < 0 ? 'late' : n === 0 ? 'now' : ''}">${n === null ? 'hoy' : when(n)}</em></li>`; }).join('') || '<li><span>Nada con fecha en dos semanas.</span></li>'}</ul></div>
        <ol class="hb-days" aria-label="Próximos 14 días">${days.map(d => `<li class="${d.i === 0 ? 'now' : ''}${d.n ? ' has' : ''}" title="${E(fmt(d.date, { weekday: 'long', day: 'numeric', month: 'long' }))}: ${plural(d.n, 'plazo', 'plazos')}"><small>${E(fmt(d.date, { weekday: 'narrow' }))}</small><b>${+d.date.slice(8)}</b><span>${'<i></i>'.repeat(Math.min(3, d.n))}</span></li>`).join('')}</ol>`;
    },
    mudanza({ plan, ticks, model, today }) {
      if (!plan) return '<p class="hb-note">Carga el plan para ver la cuenta atrás.</p>';
      const left = plan.start ? gap(today, plan.start) : null, prog = model.progress(plan, ticks), next = model.deadlines(plan, ticks)[0];
      const open = plan.items.filter(i => i.due && i.due >= today && !model.isDone(i, ticks)), last = [plan.start, ...open.map(i => i.due)].filter(Boolean).sort().at(-1) || addDays(today, 30);
      const span = Math.max(1, gap(today, last)), at = d => (gap(today, d) / span * 100).toFixed(1);
      return `${left !== null ? big(Math.max(0, left), left > 0 ? 'días para empezar' : 'ya has empezado') : ''}
        <div class="hb-line-map" role="img" aria-label="${plural(open.length, 'tarea pendiente', 'tareas pendientes')} hasta el ${E(fmt(last, { day: 'numeric', month: 'long' }))}"><i class="rail"></i>${open.map(i => `<i class="dot${i.deadline ? ' key' : ''}" style="left:${at(i.due)}%" title="${E(i.title)}"></i>`).join('')}${left > 0 ? `<i class="flag" style="left:${at(plan.start)}%"></i>` : ''}</div>
        <p class="hb-line"><span>hoy</span><span>${E(fmt(last, { day: 'numeric', month: 'short' }))}</span></p>
        <div class="hb-meter"><i style="width:${prog.total ? prog.done / prog.total * 100 : 0}%"></i></div><p class="hb-line"><span>${prog.done} de ${prog.total} hecho</span>${next ? `<span class="${next.due < today ? 'late' : ''}">Próximo plazo ${when(gap(today, next.due))}</span>` : ''}</p>`;
    },
    finance({ movimientos, model, today }) {
      const month = today.slice(0, 7), series = model.monthlySeries(movimientos, month), usual = model.usualSpend(movimientos, month), now = model.monthTotals(movimientos, month).gastos;
      return big(EUR(now), 'gastados este mes', usual ? `Tu media es ${EUR(usual)}` : '') + columns(series.map(s => ({ value: s.gastos, now: s.month === month, label: model.MONTHS[+s.month.slice(5) - 1][0].toUpperCase(), title: `${model.monthName(s.month)}: ${EUR(s.gastos)}` })), usual, 'Gasto de los últimos 12 meses');
    },
    training({ filas, model, today }) {
      const F = model.F, monday = addDays(today, -((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7));
      const lifts = filas.filter(f => !model.isWalk(f)), trained = new Set(filas.map(f => f[F.FECHA])), week = new Set(lifts.filter(f => f[F.FECHA] >= monday && f[F.FECHA] <= today).map(f => f[F.FECHA])).size;
      const weeks = Array.from({ length: 10 }, (_, i) => { const from = addDays(monday, (i - 9) * 7), to = addDays(from, 6), kg = lifts.reduce((t, f) => (f[F.FECHA] >= from && f[F.FECHA] <= to ? t + model.movedKg(f) : t), 0); return { value: kg, now: i === 9, label: String(+from.slice(8)), title: `Semana del ${fmt(from, { day: 'numeric', month: 'short' })}: ${N(kg / 1000, 1)} t` }; });
      return big(week, week === 1 ? 'entreno esta semana' : 'entrenos esta semana', `${N(weeks[9].value / 1000, 1)} toneladas movidas`)
        + `<p class="hb-week" aria-label="Días entrenados esta semana">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l, i) => { const d = addDays(monday, i); return `<span class="${trained.has(d) ? 'on' : ''}${d === today ? ' now' : ''}">${l}</span>`; }).join('')}</p>`
        + columns(weeks, 0, 'Peso movido en las últimas 10 semanas');
    },
    empleo({ doc, st, model }) {
      const fresh = doc.offers.filter(o => o.status === 'new').length, offers = doc.apps.filter(a => a.phase === 'offer').length, todo = model.toDo(doc).length;
      const steps = [['Enviadas', st.n], ['Con respuesta', doc.apps.filter(model.isReply).length], ['Entrevista', st.interviews], ['Oferta', offers]], top = Math.max(1, st.n);
      return big(fresh, fresh === 1 ? 'oferta nueva' : 'ofertas nuevas', todo ? `${plural(todo, 'candidatura necesita', 'candidaturas necesitan')} algo de ti` : '')
        + `<ol class="hb-funnel">${steps.map(([l, v]) => `<li><span>${l}</span><i><i style="width:${(v / top * 100).toFixed(1)}%"></i></i><b>${N(v)}</b></li>`).join('')}</ol>`;
    },
    infrastructure(d) {
      const on = d.power?.state === 'online', a = d.agent?.fresh ? d.agent : null, watts = d.plug?.fresh ? d.plug.apower : null;
      const bar = (l, v, max, unit) => `<li><span>${l}</span><i><i style="width:${v == null ? 0 : Math.min(100, v / max * 100)}%"></i></i><b>${v == null ? '–' : N(v) + unit}</b></li>`;
      return `<p class="hb-state ${on ? 'on' : ''}"><i></i>${on ? 'Encendido' : d.power?.state === 'off' ? 'Apagado' : d.power?.state === 'unconfigured' ? 'Sin configurar' : 'Sin respuesta'}</p>
        <ol class="hb-funnel">${bar('Procesador', a?.cpu, 100, ' %')}${bar('Memoria', a?.ram, 100, ' %')}${bar('Consumo', watts, 300, ' W')}</ol>
        <p class="hb-apps">${Object.entries(APPS).map(([k, l]) => `<span class="${a ? d.apps?.[k]?.health || '' : ''}"><i></i>${l}</span>`).join('')}</p>`;
    },
    thermal(data) {
      const closed = data.story?.closed; if (closed) return `<p class="hb-line"><span>${E(closed.es)}</span><span>Cerrado el ${fmt(closed.date, { day: 'numeric', month: 'long', year: 'numeric' })}</span></p>`;
      const ab = data.story?.ab_tests, rows = (ab?.rows || []).filter(r => r.status === 'done' && r.cpu_combined_WpC), ref = rows.find(r => r.id === ab.reference) || rows[0], best = rows.at(-1);
      if (!ref || !best) return '<p class="hb-note">Aún no hay medidas.</p>';
      const top = Math.max(...rows.map(r => r.cpu_combined_WpC)), gain = Math.round((best.cpu_combined_WpC / ref.cpu_combined_WpC - 1) * 100), next = data.story.next_steps?.find(s => s.status === 'next');
      return big(`${gain > 0 ? '+' : ''}${gain} %`, 'mejor enfría el procesador', 'Vatios que evacua por cada grado')
        + `<ol class="hb-funnel wide">${rows.map(r => `<li class="${r === best ? 'now' : ''}"><span>${E(r.title_es)}</span><i><i style="width:${(r.cpu_combined_WpC / top * 100).toFixed(1)}%"></i></i><b>${N(r.cpu_combined_WpC, 2)}</b></li>`).join('')}</ol>${next ? `<p class="hb-note">Ahora toca: ${E(next.title?.es)}</p>` : ''}`;
    },
    backtest(d) {
      if (!d?.s?.length) return '<p class="hb-note">Abre el laboratorio una vez y aquí quedará la última curva frente al S&amp;P 500.</p>';
      const all = [...d.s, ...d.b].map(Math.log), lo = Math.min(...all), hi = Math.max(...all), path = a => a.map((v, i) => `${i ? 'L' : 'M'}${(i / (a.length - 1) * 300).toFixed(1)},${(104 - (Math.log(v) - lo) / (hi - lo || 1) * 98).toFixed(1)}`).join('');
      return `<p class="hb-state ${d.level === 'gana' ? 'on' : ''}"><i></i>${E(d.title)}</p><svg class="hb-curve" viewBox="0 0 300 110" preserveAspectRatio="none" role="img" aria-label="${E(d.name)} frente al S&amp;P 500"><path class="b" d="${path(d.b)}"/><path class="s" d="${path(d.s)}"/></svg>
        <p class="hb-key"><span class="s">${E(d.name)}, ×${N(d.s.at(-1), 1)}</span><span class="b">S&amp;P 500, ×${N(d.b.at(-1), 1)}</span></p>`;
    },
    github({ runs, commits }) {
      return `<ul class="hb-runs">${runs.map(r => `<li class="${r.state}"><i></i><span>${E(r.name)}</span></li>`).join('')}</ul>
        <ul class="hb-list plain">${commits.slice(0, 3).map(c => `<li><span>${E(c.message)}</span><em>${E(when(gap(new Date().toISOString().slice(0, 10), c.date.slice(0, 10))))}</em></li>`).join('')}</ul>`;
    },
  };

  // ---- The assistant ----
  // say: what each section has to tell, as [level, sentence, things to do with their link (optional)]. 0 all well, 1 worth a look, 2 late or broken. Nothing to tell: null.
  const say = {
    todo({ doc, model, now, today }) {
      const late = now.filter(r => r.task.due && r.task.due < today), routines = model.routinesToday(doc, today).filter(r => !model.doneOn(r.task, today)).length;
      const extra = routines ? ` Te ${routines === 1 ? 'queda' : 'quedan'} ${plural(routines, 'rutina', 'rutinas')}.` : '';
      if (late.length) return [2, `${late.length === 1 ? 'Se te ha pasado' : `Se te han pasado ${late.length} tareas. La primera:`} «${late[0].task.title}».`];
      if (now.length) return [1, `Hoy ${now.length === 1 ? 'te queda' : `te quedan ${now.length} cosas. Empieza por`} «${now[0].task.title}».${extra}`];
      return [0, `No tienes nada pendiente para hoy.${extra}`];
    },
    mudanza({ plan, ticks, model, today }) {
      if (!plan) return null;
      const next = model.deadlines(plan, ticks)[0], prog = model.progress(plan, ticks), n = next && gap(today, next.due);
      if (next && n < 0) return [2, `El plazo de «${next.title}» venció ${when(n)}.`];
      if (next && n <= 7) return [1, `«${next.title}» vence ${when(n)}.`];
      const near = plan.items.filter(i => i.due && gap(today, i.due) <= 3 && !['wait', 'optional', 'done'].includes(model.stateOf(i, ticks)));
      if (near.length) return [1, `Para estos días: «${near[0].title}»${near.length > 1 ? ` y ${plural(near.length - 1, 'cosa', 'cosas')} más` : ''}.`];
      return [0, `La mudanza va por ${prog.done} de ${prog.total}${next ? ` y el próximo plazo es ${when(n)}` : ''}.`];
    },
    finance({ movimientos, model, today }) {
      const month = today.slice(0, 7), pace = model.pace(movimientos, month, today), spent = model.monthTotals(movimientos, month).gastos, more = pace ? Math.round((pace.ratio - 1) * 100) : 0;
      if (more > 15) return [1, `Llevas ${EUR(spent)} este mes, un ${more} % más que otros meses a estas alturas.`];
      return [0, `Llevas ${EUR(spent)} gastados este mes${pace ? more < -15 ? `, un ${-more} % menos que de costumbre` : ', lo normal' : ''}.`];
    },
    training({ filas, model, today }) {
      const last = filas.map(f => f[model.F.FECHA]).filter(d => d <= today).sort().at(-1);
      if (!last) return null;
      const n = gap(last, today);
      return n >= 4 ? [1, `Llevas ${n} días sin entrenar.`] : [0, n ? `Entrenaste ${n === 1 ? 'ayer' : `hace ${n} días`}.` : 'Hoy ya has entrenado, bien hecho.'];
    },
    empleo({ doc, model }) {
      const fresh = doc.offers.filter(o => o.status === 'new').length, todo = model.toDo(doc);
      if (todo.length) return [1, `${plural(todo.length, 'candidatura necesita', 'candidaturas necesitan')} algo de ti.`, todo.map(({ app, what, url }) => ({ title: `${app.company} · ${app.title}`, what, url }))];
      return [0, `${fresh ? `Hay ${plural(fresh, 'oferta nueva', 'ofertas nuevas')}` : 'No hay ofertas nuevas'} y ninguna candidatura necesita nada de ti.`];
    },
    infrastructure(d) {
      const state = d.power?.state, watts = d.plug?.fresh ? d.plug.apower : null, down = Object.entries(APPS).filter(([k]) => ['down', 'warn'].includes(d.apps?.[k]?.health)).map(([, l]) => l);
      if (state === 'unconfigured') return null;
      if (state === 'off') return [1, 'ServerCesar está apagado.'];
      if (state !== 'online') return [2, 'ServerCesar no responde.'];
      return down.length && d.agent?.fresh ? [1, `ServerCesar está encendido, pero ${down.join(' y ')} no ${down.length === 1 ? 'va' : 'van'} bien.`] : [0, `ServerCesar está encendido${watts == null ? '' : ` y gasta ${N(watts)} vatios`}.`];
    },
    backtest: d => (d?.title ? [0, `Tu última estrategia, ${d.name}: ${d.title}.`] : null),
    github({ runs }) {
      const bad = runs.filter(r => r.state === 'bad').map(r => r.name), busy = runs.some(r => r.state === 'run');
      return bad.length ? [2, `En GitHub ha fallado ${bad.join(', ')}.`] : [0, busy ? 'GitHub está publicando algo ahora mismo.' : 'Los procesos de GitHub van bien.'];
    },
  };
  const LEVEL = ['bien', 'para mirar', 'urgente'], $ = id => document.getElementById(id), ring = $('jv-ring'), voice = window.speechSynthesis;
  const said = {};
  let level = 0, speech = '', wait = 0, settled = false;
  const tiles = () => [...document.querySelectorAll('.hb')].filter(t => !t.hidden).map(t => ({ id: t.querySelector('[data-open]').dataset.open, name: t.querySelector('.hb-open strong').textContent, group: t.dataset.group, icon: t.querySelector('.hb-icon use').getAttribute('href') }));
  const icon = s => `<svg class="mc-i" aria-hidden="true"><use href="${s.icon}"/></svg>`;

  function brief() {
    const all = tiles(), told = all.filter(s => said[s.id]), missing = all.filter(s => say[s.id] && !(s.id in said)), look = told.filter(s => said[s.id][0]).sort((a, b) => said[b.id][0] - said[a.id][0]), calm = told.filter(s => !said[s.id][0]);
    if (missing.length && !settled) return;
    level = look.length ? said[look[0].id][0] : 0;
    const lead = !told.length ? 'Todavía no he podido leer nada.' : !look.length ? 'Todo está en orden. No tienes que hacer nada.' : look.length === 1 ? 'Solo hay una cosa que mirar.' : `Hay ${look.length} cosas que mirar.`;
    const rest = [...calm.map(s => said[s.id][1]), ...(missing.length ? [`No he podido leer ${missing.map(s => s.name).join(', ')}.`] : [])].join(' ');
    $('jv-lead').textContent = lead;
    $('jv-look').innerHTML = look.map(s => `<li data-group="${s.group}"><button type="button" data-go="${s.id}" class="${said[s.id][0] === 2 ? 'late' : ''}">${icon(s)}<span><b>${E(s.name)}</b>${E(said[s.id][1])}</span></button>${said[s.id][2] ? `<ul class="jv-todo">${said[s.id][2].slice(0, 4).map(t => `<li>${t.url ? `<a href="${E(t.url)}" target="_blank" rel="noopener noreferrer">${E(t.title)}</a>` : E(t.title)}<small>${E(t.what)}</small></li>`).join('')}</ul>` : ''}</li>`).join('');
    $('jv-rest').textContent = rest;
    $('jv-core').dataset.level = level; $('jv-count').textContent = look.length || '✓'; $('jv-word').textContent = !look.length ? 'en orden' : look.length === 1 ? 'aviso' : 'avisos';
    ring.innerHTML = all.map((s, i) => { const l = said[s.id]?.[0]; return `<button type="button" data-go="${s.id}" data-group="${s.group}" data-level="${l ?? ''}" style="--a:${(i / all.length * 360).toFixed(1)}deg" title="${E(s.name)}" aria-label="${E(s.name)}${l == null ? '' : ': ' + LEVEL[l]}">${icon(s)}</button>`; }).join('');
    speech = [`${$('hb-hello').textContent} César.`, lead, ...look.map(s => `${s.name}: ${said[s.id][1]}`), rest].join(' ');
    $('jv-say').hidden = !voice;
  }
  const later = () => { clearTimeout(wait); wait = setTimeout(brief, 120); };
  // A section that has not answered by now is named as unread instead of holding the rest back.
  setTimeout(() => { settled = true; brief(); }, 7000);
  document.querySelector('.jv').addEventListener('click', event => { const b = event.target.closest('[data-go]'); if (b) window.showView(b.dataset.go); });
  const quiet = () => { $('jv-say').setAttribute('aria-pressed', 'false'); $('jv-say').querySelector('span').textContent = 'Cuéntamelo'; };
  $('jv-say').addEventListener('click', () => {
    if (voice.speaking) { voice.cancel(); return quiet(); }
    const u = new SpeechSynthesisUtterance(speech); u.lang = 'es-ES'; u.voice = voice.getVoices().find(v => v.lang === 'es-ES') || null; u.onend = u.onerror = quiet;
    voice.speak(u); $('jv-say').setAttribute('aria-pressed', 'true'); $('jv-say').querySelector('span').textContent = 'Parar';
  });

  // The core: a turning globe of points that swells while it speaks. Drawn only while Home is on screen; still with reduced motion.
  (() => {
    const canvas = $('jv-globe'), g = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)'), DOTS = 260, SIZE = 360;
    canvas.width = canvas.height = SIZE;
    const dots = Array.from({ length: DOTS }, (_, i) => { const y = 1 - 2 * (i + .5) / DOTS, a = i * 2.39996; return [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)]; });
    let last = 0, on = false;
    function frame(t) {
      on = !document.hidden && $('overview').classList.contains('active');
      if (!on) return;
      if (t - last > 32) {
        last = t; const turn = still.matches ? .6 : t / 5200, talk = voice?.speaking && !still.matches ? Math.sin(t / 90) * .05 + Math.sin(t / 37) * .03 : 0, R = SIZE * (.37 + talk + (still.matches ? 0 : Math.sin(t / 1500) * .008));
        g.clearRect(0, 0, SIZE, SIZE); g.fillStyle = getComputedStyle(canvas).color;
        for (const [x, y, z] of dots) { const px = x * Math.cos(turn) + z * Math.sin(turn), pz = z * Math.cos(turn) - x * Math.sin(turn), py = y * .94 - pz * .34, near = (pz + 1) / 2; g.globalAlpha = .12 + near * .78; g.beginPath(); g.arc(SIZE / 2 + px * R, SIZE / 2 + py * R, 1.1 + near * 2.3, 0, 7); g.fill(); }
      }
      if (still.matches) { on = false; return; }
      requestAnimationFrame(frame);
    }
    const start = () => { if (!on) { on = true; requestAnimationFrame(frame); } };
    addEventListener('homelab:view', event => { if (event.detail === 'overview') start(); else if (voice?.speaking) { voice.cancel(); quiet(); } });
    document.addEventListener('visibilitychange', start);
    new MutationObserver(start).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    new MutationObserver(start).observe($('jv-core'), { attributeFilter: ['data-level'] });
    start();
  })();

  window.HomeBoard = {
    set(name, data) {
      const box = document.querySelector(`[data-hb="${name}"]`);
      if (!box) return;
      // A tile that cannot be drawn must never stop the section that feeds it.
      try { box.innerHTML = draw[name](data); } catch (error) { console.error('home', name, error); box.innerHTML = '<p class="hb-note">Ábrela para ver el detalle.</p>'; }
      try { said[name] = say[name]?.(data) || null; } catch (error) { console.error('home', name, error); said[name] = null; }
      later();
    },
  };

  const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hour12: false }).format(new Date());
  $('hb-hello').textContent = hour >= 6 && hour < 14 ? 'Buenos días,' : hour >= 14 && hour < 21 ? 'Buenas tardes,' : 'Buenas noches,';
  const date = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  $('hb-date').textContent = date.charAt(0).toUpperCase() + date.slice(1);
  try { window.HomeBoard.set('backtest', JSON.parse(localStorage.getItem('backtest.home') || 'null')); } catch { window.HomeBoard.set('backtest', null); }
})();
