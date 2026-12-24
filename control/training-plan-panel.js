// The Plan tab: how the week is spread, what is missing, a model plan, and the exercise finder by muscle.
// training.js owns the state and the Sheet; this file draws and hands it the finished plan.
import * as P from './training-plan.js';
import { coverage, WEEK_SETS } from './training-insights.js';
import { MUSCLES } from './training-model.js';

export function createPlanner(ctx) {
  const { S, F, E, N, N0, today, shortDate } = ctx, V = { view: 'plan', edit: null, model: null, days: null, minutes: 75, find: null, busy: false, status: '', more: false };
  const short = n => n.split(' · ')[0], rest = n => n.split(' · ').slice(1).join(' · '), plural = (n, a, b) => `${N0(n)} ${n === 1 ? a : b}`, one = v => N(Math.round(v * 10) / 10);
  const nameOf = id => MUSCLES.find(m => m.id === id)?.name || '';
  const items = () => V.edit || ctx.items(), clone = l => l.map(x => ({ ...x }));
  const score = l => P.planScore(l, S.filas, today());

  function paintScore() {
    const l = items(), s = score(l), real = P.reality(S.filas, today()), days = P.planDays(l), sets = l.reduce((t, x) => t + x.series, 0);
    if (!s) return '';
    const word = s.total >= 85 ? 'Plan redondo' : s.total >= 70 ? 'Buen plan, con huecos' : s.total >= 50 ? 'Le falta reparto' : 'Se queda corto', bar = (label, v, text) => `<li><span>${label}</span><div><i style="width:${Math.round(v * 100)}%"></i></div><small>${text}</small></li>`;
    return `<section class="tp-panel pl-score">${ctx.ring(s.total / 100, `<b>${s.total}</b><small>de 100</small>`, `Tu plan: ${s.total} de 100`)}<div><h3>${word}</h3><p class="tp-line"><span>${s.ok} de ${s.of} músculos llegan a ${WEEK_SETS} series por semana.</span></p>
      <ul class="pl-bars">${bar('Volumen', s.volume, 'series por músculo')}${bar('Frecuencia', s.spread, 'dos días por músculo')}${bar('Realista', s.fits, 'lo que te da tiempo')}</ul></div>
      <div class="pl-facts"><p><small>El plan pide</small><b>${days.length}</b> días <b>${N0(sets / days.length)}</b> series al día</p><p><small>Lo que haces</small><b>${real.perWeek ? one(real.perWeek) : '—'}</b> días <b>${real.sets ? N0(real.sets) : '—'}</b> series al día</p></div></section>`;
  }
  function paintAdvice() {
    const l = P.advise(items(), S.filas, S.alternativas, today()), shown = V.more ? l : l.slice(0, 4);
    if (!l.length) return '<section class="tp-panel"><h3>Qué cambiar</h3><p class="tp-line"><span>Nada: cada músculo tiene sus series y sus dos días. A ejecutarlo.</span></p></section>';
    const icon = { anadir: '+', series: '+', frecuencia: '2×', mucho: '−', largo: '!', ritmo: '!' };
    return `<section class="tp-panel"><h3>Qué cambiar</h3><ul class="pl-advice">${shown.map(a => `<li><i aria-hidden="true">${icon[a.kind]}</i><div><p>${E(a.text)}</p>${a.add ? `<button type="button" class="tl-chip go" data-pl="advise-add" data-dia="${a.add.dia}" data-name="${E(a.add.ejercicio)}" data-group="${E(a.add.musculo)}" data-n="${a.add.series}">Día ${a.add.dia}: ${E(short(a.add.ejercicio))}, ${a.add.series} series</button><button type="button" class="tl-link" data-pl="find" data-to="${a.add.dia}" data-id="${a.id}">Elegir otro</button>` : a.set ? `<button type="button" class="tl-chip go" data-pl="advise-sets" data-dia="${a.set.dia}" data-name="${E(a.set.ejercicio)}" data-n="${a.set.series}">Pasar a ${a.set.series} series</button>` : a.kind === 'largo' ? '<button type="button" class="tl-chip" data-pl="to-model">Ver un plan más corto</button>' : ''}</div></li>`).join('')}</ul>
      ${l.length > 4 ? `<button type="button" class="tl-link" data-pl="more">${V.more ? 'Ver menos' : `Ver los ${l.length}`}</button>` : ''}${V.status ? `<p class="tp-line" role="status"><b>${E(V.status)}</b></p>` : ''}
      <p class="tp-small">Referencia: unas ${WEEK_SETS} series por músculo a la semana. Las que solo ayudan cuentan la mitad. Más series ayudan cada vez menos.</p></section>`;
  }
  function paintMap() {
    const cover = V.view === 'plan' ? P.planCoverage(items()) : coverage(S.filas, today(), +V.view), title = V.view === 'plan' ? 'Lo que toca cada músculo' : 'Lo que has hecho', m = cover.find(x => x.id === ctx.selected());
    const line = m ? `<b>${E(m.name)}: ${one(m.sets)} series${V.view === '7' ? '' : ' por semana'}</b><span>${m.direct ? `${one(m.direct)} directas` : 'Ninguna directa'}${m.helped ? ` y ${one(m.helped)} ayudando` : ''}. <button type="button" class="tl-link" data-pl="find" data-to="hoy" data-id="${m.id}">Buscar ejercicios</button></span>` : '<span>Toca un músculo para ver sus series y buscar ejercicios.</span>';
    return `<section class="tp-panel"><div class="tp-title"><h3>${title}</h3><div class="tp-seg" role="group" aria-label="Qué mirar">${[['plan', 'Plan'], ['7', '7 días'], ['28', '4 semanas']].map(([id, l]) => `<button type="button" data-pl="view" data-n="${id}" aria-pressed="${V.view === id}">${l}</button>`).join('')}</div></div>
      <div class="tp-body">${ctx.figure('front', cover)}${ctx.figure('back', cover)}</div><div class="tp-scale" aria-hidden="true"><span>0</span>${[0, 1, 2, 3, 4].map(i => `<i class="h${i}"></i>`).join('')}<span>10 o más series</span></div><p class="tp-line">${line}</p></section>`;
  }
  // Muscles down, days across: where each one gets its sets.
  function paintGrid() {
    const l = items(), days = P.planDays(l), cover = P.planCoverage(l).filter(m => m.core), heat = n => (n <= 0 ? 0 : n < 3 ? 1 : n < 5 ? 2 : n < 8 ? 3 : 4);
    return `<section class="tp-panel"><h3>Tu semana, por músculo</h3><table class="pl-grid"><thead><tr><th><span class="pl-hide">Músculo</span></th>${days.map(d => `<th>D${d.dia}</th>`).join('')}<th>Total</th></tr></thead><tbody>${cover.map(m => `<tr class="${m.status}"><th>${E(m.name)}</th>${days.map(d => { const n = m.days[d.dia] || 0; return `<td><i class="h${heat(n)}">${n ? one(n) : ''}</i></td>`; }).join('')}<td><div class="pl-total"><span><i style="width:${Math.min(100, m.sets / 20 * 100)}%"></i></span><b>${one(m.sets)}</b></div></td></tr>`).join('')}</tbody></table><p class="tp-small">Series por semana si haces el plan entero. La marca de la barra son 10.</p></section>`;
  }
  function paintDays() {
    const l = items(), days = P.planDays(l), on = Boolean(V.edit), real = P.reality(S.filas, today());
    return `<section class="tp-panel" id="pl-days"><div class="tp-title"><h3>Tus días</h3>${on ? '' : '<button type="button" class="tl-chip" data-pl="edit">Editar</button>'}</div>
      ${days.map(d => `<article class="pl-day"><h4>Día ${d.dia}<span>${E(d.nombre || '')}</span><small>${d.sets} series, unos ${N0(d.sets * real.pace)} min</small></h4><ul>${d.items.sort((a, b) => a.orden - b.orden).map(x => { const at = `data-dia="${d.dia}" data-name="${E(x.ejercicio)}"`; return `<li><span><b>${E(short(x.ejercicio))}</b>${rest(x.ejercicio) ? `<small>${E(rest(x.ejercicio))}</small>` : ''}</span>${on ? `<div class="tp-step"><button type="button" data-pl="less" ${at} aria-label="Una serie menos de ${E(short(x.ejercicio))}">−</button><b>${x.series}</b><button type="button" data-pl="plus" ${at} aria-label="Una serie más de ${E(short(x.ejercicio))}">+</button></div><div class="pl-moves"><button type="button" class="tl-link" data-pl="up" ${at}>Subir</button>${days.length > 1 ? `<button type="button" class="tl-link" data-pl="day" ${at}>Al Día ${days[(days.findIndex(y => y.dia === d.dia) + 1) % days.length].dia}</button>` : ''}<button type="button" class="tl-link hot" data-pl="drop" ${at}>Quitar</button></div>` : `<em>${x.series} × ${x.reps}</em>`}</li>`; }).join('')}</ul>${on ? `<button type="button" class="tl-secondary" data-pl="find" data-to="${d.dia}">Añadir al Día ${d.dia}</button>` : ''}</article>`).join('')}
      ${on ? `<div class="pl-save"><button type="button" class="tl-primary" data-pl="save" ${V.busy ? 'disabled' : ''}>${V.busy ? 'Guardando…' : 'Guardar plan'}</button><button type="button" class="tl-link center" data-pl="cancel">Descartar cambios</button></div>` : ''}
      ${!on && S.previousPlan?.length ? '<button type="button" class="tl-link" data-pl="back">Volver al plan anterior</button>' : ''}</section>`;
  }
  const modelNow = () => { const key = `${V.days}|${V.minutes}|${S.filas.length}|${S.rutina.length}`; if (V.model?.key !== key) V.model = { key, items: P.modelPlan(ctx.items(), S.filas, S.alternativas, today(), { days: V.days, minutes: V.minutes }) }; return V.model.items; };
  function paintModel() {
    const mine = ctx.items(); V.days ||= Math.max(2, Math.min(5, P.planDays(mine).length));
    const l = modelNow(), a = score(mine), b = score(l), pick = (key, list, unit) => `<div class="tp-seg wide" role="group" aria-label="${unit}">${list.map(n => `<button type="button" data-pl="${key}" data-n="${n}" aria-pressed="${V[key === 'mdays' ? 'days' : 'minutes'] === n}">${n}${key === 'mdays' ? ' días' : ' min'}</button>`).join('')}</div>`;
    return `<section class="tp-panel" id="pl-model"><h3>Plan modelo</h3><p class="tp-line"><span>Hecho con tus ejercicios y a tu ritmo. Úsalo entero o copia ideas.</span></p>${pick('mdays', [2, 3, 4, 5], 'Días por semana')}${pick('mmin', [45, 60, 75, 90], 'Minutos por entreno')}
      ${b ? `<div class="pl-versus"><p><small>Tu plan</small><b>${a?.total ?? '—'}</b></p><i aria-hidden="true"></i><p class="${b.total > (a?.total || 0) ? 'win' : ''}"><small>Modelo</small><b>${b.total}</b></p></div>${b.total <= (a?.total || 0) ? '<p class="tp-line"><span>Con ese tiempo, el tuyo ya está igual o mejor.</span></p>' : ''}` : ''}
      ${P.planDays(l).map(d => `<details class="pl-mday"><summary><b>Día ${d.dia}: ${E(d.nombre)}</b><small>${d.sets} series</small></summary><ul>${d.items.map(x => `<li><span>${E(short(x.ejercicio))}<small>${E(rest(x.ejercicio))}</small></span><b>${x.series} × ${x.reps}</b></li>`).join('')}</ul></details>`).join('')}
      <button type="button" class="tl-secondary" data-pl="use-model">Usarlo y retocarlo</button><p class="tp-small">No se guarda nada hasta que pulses «Guardar plan», y siempre puedes volver al anterior.</p></section>`;
  }
  const paint = () => (V.edit ? `<p class="pl-editing" role="status">Estás editando el plan. La nota se recalcula con cada cambio.</p>` : '') + `<div class="tp-grid"><div>${paintScore()}${V.edit ? '' : paintAdvice()}${V.edit ? paintDays() : paintMap()}</div><div>${paintGrid()}${V.edit ? '' : `${paintDays()}${paintModel()}`}</div></div>`;

  // ---------- Finder: by muscle, name or zone ----------
  function openFind(to, muscle = null) { V.find = { to: String(to), muscle, text: '' }; drawFind(); }
  function drawFind() {
    const f = V.find, cover = P.planCoverage(ctx.items()), week = new Map(coverage(S.filas, today(), 7).map(m => [m.id, m])), where = f.to === 'hoy' ? 'a hoy' : f.to === 'swap' ? '' : `al Día ${f.to}`;
    ctx.showLayer(`<div class="tl-card plain pl-find" role="dialog" aria-label="Buscar ejercicio"><h3>${f.to === 'swap' ? 'Cambiar por' : `Añadir ${where}`}</h3>
      <input class="tl-text" id="pl-q" type="search" placeholder="Pecho, remo, polea…" value="${E(f.text)}" autocomplete="off" aria-label="Buscar por músculo o nombre">
      <div class="pl-muscles" role="group" aria-label="Músculo"><button type="button" data-pl="muscle" data-id="" aria-pressed="${!f.muscle}">Todos</button>${cover.filter(m => m.core || m.id === f.muscle).sort((a, b) => a.sets - b.sets).map(m => `<button type="button" data-pl="muscle" data-id="${m.id}" aria-pressed="${f.muscle === m.id}" class="${m.status}">${E(m.name)}<small>${one(week.get(m.id)?.sets || 0)} hechas, ${one(m.sets)} en plan</small></button>`).join('')}</div>
      <div id="pl-results" aria-live="polite">${results()}</div>
      <button type="button" class="tl-secondary" data-act="new-hand">Crear uno que no está</button><button type="button" class="tl-link center" data-act="close">Cancelar</button></div>`);
    document.querySelector('.pl-muscles [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function results() {
    const f = V.find, have = new Set(f.to === 'hoy' || f.to === 'swap' ? ctx.todayNames() : items().filter(x => x.dia === +f.to).map(x => x.ejercicio)), l = P.findExercises(S.filas, S.alternativas, today(), { muscle: f.muscle, text: f.text }).filter(x => !have.has(x.name)), n = f.all ? 80 : 12, short_ = new Map(P.planCoverage(ctx.items()).map(m => [m.id, m.sets < WEEK_SETS]));
    if (!l.length) return '<p class="tl-note">No encuentro ninguno. Prueba con el músculo o créalo abajo.</p>';
    return `<ul class="pl-results">${l.slice(0, n).map(x => `<li><button type="button" data-pl="take" data-name="${E(x.name)}" data-group="${E(x.musculo || P.COLUMN[x.group])}"><b>${E(short(x.name))}</b>${rest(x.name) ? `<span>${E(rest(x.name))}</span>` : ''}<small>${x.last ? `${x.last.reps && x.last.kg ? `${x.last.reps} × ${N(x.last.kg)} kg, ` : ''}${shortDate(x.last.fecha)}` : 'Nuevo para ti'}</small><em>${[x.group, ...x.helps].map((id, i) => `<i class="${short_.get(id) ? 'need' : ''}">${i ? '' : '●'} ${E(nameOf(id).toLowerCase())}</i>`).join('')}</em></button></li>`).join('')}</ul>${l.length > n ? `<button type="button" class="tl-link center" data-pl="find-all">Ver ${l.length - n} más</button>` : ''}`;
  }
  const find = (dia, name) => V.edit.find(x => x.dia === +dia && x.ejercicio === name);
  const add = (l, dia, name, group, series = 4) => { const day = l.filter(x => x.dia === +dia); return l.concat({ dia: +dia, nombre: day[0]?.nombre || '', orden: Math.max(0, ...day.map(x => x.orden)) + 1, ejercicio: name, musculo: group, series, reps: 8, referencia: '', salto: 2.5 }); };
  async function save(l, options, message) {
    if (V.busy) return; V.busy = true; V.status = ''; ctx.paint();
    try { await ctx.savePlan(P.tidy(l.filter(x => x.ejercicio)), options); V.edit = null; V.status = message; }
    catch { V.status = 'No se ha podido guardar: hace falta conexión. Tu plan sigue como estaba.'; }
    V.busy = false; ctx.paint();
  }
  async function click(b) {
    const d = b.dataset, x = V.edit && d.name ? find(d.dia, d.name) : null, redraw = () => ctx.paint();
    if (!['advise-add', 'advise-sets', 'save', 'back'].includes(d.pl)) V.status = '';
    switch (d.pl) {
      case 'view': V.view = d.n; return redraw();
      case 'more': V.more = !V.more; return redraw();
      case 'to-model': return document.getElementById('pl-model')?.scrollIntoView({ block: 'start' });
      case 'mdays': V.days = +d.n; return redraw();
      case 'mmin': V.minutes = +d.n; return redraw();
      case 'use-model': V.edit = clone(modelNow()); redraw(); return document.getElementById('training-app').scrollIntoView({ block: 'start' });
      case 'edit': V.edit = clone(ctx.items()); return redraw();
      case 'cancel': V.edit = null; return redraw();
      case 'less': x.series = Math.max(1, x.series - 1); return redraw();
      case 'plus': x.series = Math.min(10, x.series + 1); return redraw();
      case 'drop': V.edit = V.edit.filter(y => y !== x); return redraw();
      case 'up': { const l = V.edit.filter(y => y.dia === x.dia).sort((a, c) => a.orden - c.orden), i = l.indexOf(x); if (i) { l.splice(i, 1); l.splice(i - 1, 0, x); } l.forEach((y, k) => { y.orden = k + 1; }); return redraw(); }
      case 'day': { const days = P.planDays(V.edit), to = days[(days.findIndex(y => y.dia === x.dia) + 1) % days.length]; if (to.items.some(y => y.ejercicio === x.ejercicio)) return undefined; x.dia = to.dia; x.nombre = to.nombre; x.orden = 99; V.edit = P.tidy(V.edit); return redraw(); }
      case 'save': return save(V.edit, {}, 'Plan guardado en tu Sheet.');
      case 'back': return save(S.previousPlan, { back: true }, 'Has vuelto al plan anterior.');
      // One tap changes only that row: his swaps stay as they were.
      case 'advise-add': return save(add(S.rutina, d.dia, d.name, d.group, +d.n), { keep: true }, `${short(d.name)} añadido al Día ${d.dia}.`);
      case 'advise-sets': return save(S.rutina.map(r => (r.dia === +d.dia && (r.ejercicio === d.name || S.swaps[`${r.dia}|${r.ejercicio}`] === d.name) ? { ...r, series: +d.n } : r)), { keep: true }, `${short(d.name)}: ${d.n} series.`);
      case 'find': return openFind(d.to, d.id || null);
      case 'muscle': V.find.muscle = d.id || null; V.find.text = document.getElementById('pl-q')?.value || ''; return drawFind();
      case 'find-all': V.find.all = true; document.getElementById('pl-results').innerHTML = results(); return undefined;
      case 'take': {
        const to = V.find.to; ctx.know(d.name, d.group);
        if (to === 'swap') return ctx.swap(d.name);
        ctx.closeLayer();
        if (to === 'hoy') return ctx.addToday(d.name, d.group);
        if (V.edit) { V.edit = add(V.edit, to, d.name, d.group); return redraw(); }
        return save(add(S.rutina, to, d.name, d.group), { keep: true }, `${short(d.name)} añadido al Día ${to}.`);
      }
      default: return undefined;
    }
  }
  const type = node => { V.find.text = node.value; V.find.all = false; document.getElementById('pl-results').innerHTML = results(); };
  return { paint, click, openFind, type, editing: () => Boolean(V.edit), rest: day => P.restOf(day, S.filas, today()), days: () => P.planDays(ctx.items()) };
}
