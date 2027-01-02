// The Patrones and Cuerpo tabs of Training, plus what Hoy borrows from them: what to try next.
// training.js owns the state and the Sheet; this file only draws and keeps the health document.
import * as H from './health-model.js';
import * as I from './training-insights.js';
import * as C from './training-coach.js';
import * as R from './training-rest.js';
import * as K from './training-context.js';
import { createCoachPanel } from './health-coach-panel.js';
import { createHealthPanel } from './health-panel.js';

const API = '/control/api/training/health', DOOR = '/api/entreno-salud';
const RIGHT = {
  front: { pecho: 'M1.5 48C8 45 17 46 24 52 27 60 23 69 15 71 8 72 3 70 1.5 67Z', deltAnt: 'M20 44.5C27 45 30 49 30.5 55 29 58 27 59 25.5 57 24.5 52 21 48 17 46Z', deltLat: 'M31 48C35 52 36.5 58 36 66 34 66 32 63 31.5 59 31.6 55 31 51 29.5 47.5Z', biceps: 'M29 64C33 65 36 70 37 78 38 84 37 89 35.5 91 32 89 30 82 29 75Z', abdomen: 'M1 73C6 75 12 74.5 15 73.5 16 84 15 98 12 108 8 114 4 117 1 118Z', cuadriceps: 'M4 128C10 122 18 118 22.5 114 26 126 27 142 25 158 22 166 17 168 13 164 8 152 5 140 4 128Z' },
  back: { espalda: 'M1 38C6 42 12 44 17 46 16 54 13 62 9 70L1 78Z', deltPost: 'M19 45C28 45 34 50 36 62 32 62 26 58 19 52Z', dorsal: 'M20 56C24 60 26.5 66 27 74 27 88 22 98 14 104 10 96 8 86 9.5 75 14 69 18 63 20 56Z', triceps: 'M29 64C34 64 37 70 38 80 38 87 37 91 35.5 92 32 89 29.5 80 29 72Z', cadena: 'M1 82L7.5 78C7 88 9 98 12.5 106 9 110 4 112 1 112Z', gluteo: 'M1 114C8 108 17 107 22.5 112 25.5 120 24 130 17 134 10 136 4 134 1 130Z', femoral: 'M4 138C10 138 19 137 25.5 132 27.5 146 26 160 23.5 170 18 173 12 172 9 168 7 158 5 148 4 138Z', gemelo: 'M9 180C14 176 21 176 24.5 181 26 194 23 206 20 214 16 216 12 214 10.5 208 9 198 8.5 188 9 180Z' }
};
const HALF = 'M0 26L6 28C7 36 10 39 20 42 32 45 36 52 36 62 38 76 40 86 42 100 44 112 46 122 47 130 47 136 42 136 40 131 36 118 33 108 31 96 29 86 28 80 27 74 27 90 24 102 23 112 26 124 28 140 26 158 25 168 24 176 25 186 26 200 22 212 20 226L22 233 9 233C10 220 8 206 8 192 8 180 6 168 5 156L1 126 0 126Z';
const STATE = { sube: ['Subiendo', 'up'], estable: ['Estable', ''], estancado: ['Estancado', 'hot'], baja: ['Bajando', 'hot'], nuevo: ['Conociéndolo', ''], parado: ['Parado', ''] };
const GOALS = { bulk: 'Volumen', keep: 'Mantener', cut: 'Definición' };
const FACTOR = {
  sleep: ['Dormir más', c => `Con más de ${hours(c)} de sueño`, c => `Con menos de ${hours(c)}`], energy: ['Llegar con energía', () => 'Con mucha energía', () => 'Con poca energía'], hrv: ['Variabilidad del pulso', () => 'Con HRV alta', () => 'Con HRV baja'], rhr: ['Pulso en reposo', () => 'Con pulso alto', () => 'Con pulso bajo'],
  kcal: ['Comer más el día antes', c => `Más de ${Math.round(c / 50) * 50} kcal`, () => 'Menos'], prot: ['Proteína del día antes', c => `Más de ${Math.round(c)} g`, () => 'Menos'], steps: ['Pasos del día antes', c => `Más de ${Math.round(c / 500) * 500}`, () => 'Menos'],
  rest: ['Días de descanso', c => (c < 2 ? 'Descansando 2 días o más' : `Descansando ${Math.ceil(c)} días o más`), c => (c < 2 ? 'Al día siguiente' : `Con menos de ${Math.ceil(c)} días`)], hour: ['Hora del entreno', c => `Desde las ${clockOf(c)}`, c => `Antes de las ${clockOf(c)}`], walk: ['Caminadora ese día', () => 'Con caminadora', () => 'Sin caminadora'], warm: ['Calentar antes', () => 'Con series de calentamiento', () => 'Sin series de calentamiento'], pause: ['Descanso entre series', c => `Descansando ${R.clock(c * 60)} o más`, c => `Descansando menos de ${R.clock(c * 60)}`]
};
const OUTCOME = { force: ['Fuerza', '%', 'Tu e1RM del día frente a tus tres últimas veces en los mismos ejercicios.'], sets: ['Series', 'series', 'Series que apuntas en el entreno.'], pace: ['Ritmo', 'min', 'Minutos por serie, descansos incluidos.'] };
const hours = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`; };
const span = m => (Math.round(m) < 60 ? `${Math.round(m)} min` : hours(m));
const clockOf = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60) % 60).padStart(2, '0')}`;

export function createPanels(ctx) {
  const { S, F, model, E, N, N0, today, shortDate, read, write } = ctx, P = { idea: {}, muscle: null, filter: 'todos', all: false, outcome: 'force', demo: false, meals: null, left: null, range: 365, busy: false };
  let doc = H.applyOps(read('health', null) || {}, []), queue = read('health-queue', []), keyDate = null, google = read('google', null), syncing = false, secret = '', status = '', memo = {};
  // Drawn at the size they are seen, so their text is never smaller than 12 px.
  const inner = () => { const w = ctx.width(); return Math.floor((matchMedia('(max-width:980px)').matches ? w : (w - 14) / 2) - 38); };
  const plural = (n, a, b) => `${N0(n)} ${n === 1 ? a : b}`, signed = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${N(Math.abs(v))}`, short = name => name.split(' · ')[0], rest = name => name.split(' · ').slice(1).join(' · ');
  const once = (k, make) => (k in memo ? memo[k] : (memo[k] = make()));
  const findings = () => once('audit', () => I.audit(S.filas, today(), doc.reviewed));
  const rows = () => once('rows', () => I.trusted(S.filas, findings()));
  const targets = () => once('targets', () => Object.fromEntries(S.rutina.filter(r => r.ejercicio).map(r => [r.ejercicio, { step: r.salto || 2.5, reps: r.reps || 8 }])));
  const board = () => once('board', () => I.liftBoard(rows(), today(), targets(), K.daysOut(doc.sessions, 'force')));
  const health = () => doc;
  const food = () => once('food', () => H.analyse(health(), { libra: S.bodyWeight, trained: [...new Set(S.filas.filter(f => !model.isWalk(f)).map(f => f[F.FECHA]))], today: today() }));

  // ---------- Network: a change shows at once and is sent when it can ----------
  async function call(method, body) {
    if (method === 'POST') await ctx.renew?.();
    const r = await fetch(API, { method, credentials: 'same-origin', headers: { accept: 'application/json', ...(method === 'POST' ? { 'x-csrf-token': ctx.csrf(), 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = JSON.parse(await r.text());
    if (!data.ok) throw new Error(data.error || 'unavailable');
    return data;
  }
  function take(data) { doc = H.applyOps(H.applyOps(data.health, []), queue); keyDate = data.key; if (data.sheet !== undefined) sheet = data.sheet; if (data.libra) { libra = data.libra; write('libra', libra); } if (data.google) { google = data.google; write('google', google); } write('health', doc); memo = {}; }
  let libra = read('libra', null);
  async function load() { await flush(); take(await call('GET')); sync(); if (libra?.connected) { try { take(await call('POST', { action: 'libra-sync' })); ctx.calm(); } catch { /* next time */ } } }
  // Google Health is read by the server when he opens Training, at most every ten minutes. A workout is asked for until its pulse is whole.
  const tailed = p => p.bpm.slice(-16, -4).some(v => v !== null);
  const pulseWanted = () => [...new Set(S.filas.filter(f => f[F.ORIGEN] === 'app' && f[F.FECHA] > H.addDays(today(), -15)).map(f => f[F.FECHA]))].sort().reverse().map(day => ({ day, sets: model.sessionTimes(S.filas, day) })).filter(x => x.sets)
    .map(x => ({ day: x.day, from: x.sets[0].t - 5 * 6e4, to: x.sets.at(-1).t + 3 * 6e4 })).filter(w => { const p = doc.pulse?.[w.day]; return !p || (H.daysBetween(w.day, today()) <= 3 && (p.to < w.to - 6e4 || !tailed(p))); }).slice(0, 6);
  async function sync(force = false) {
    if (!google?.connected || syncing) return;
    syncing = true;
    try { take(await call('POST', { action: 'google-sync', force, workouts: pulseWanted() })); } catch { if (force) status = 'No se ha podido actualizar. Prueba otra vez en un momento.'; }
    syncing = false; ctx.calm(); dig();
  }
  // His whole history in Google, once: the page asks for one stretch after another until there is nothing older.
  let digging = false, sheet = null, storing = false;
  // And a copy of it all in his Sheet, once the history is complete: only the rows that changed.
  async function store() {
    if (storing || !google?.connected || !google.past?.done || queue.length) return; storing = true;
    for (let i = 0; i < 40; i++) { try { const r = await call('POST', { action: 'sheet-save' }); sheet = r.sheet; if (r.error || !r.left) break; } catch { break; } }
    storing = false; ctx.calm();
  }
  async function dig() {
    if (digging || !google?.connected || !google.past) return; if (google.past.done) return store();
    digging = true; let stuck = 0;
    for (let i = 0; i < 200 && stuck < 5 && google?.connected && !google.past?.done; i++) {
      const before = google.past?.share; try { take(await call('POST', { action: 'google-past' })); } catch { break; }
      if (i % 4 === 0) ctx.calm();
      // Google allows so many requests a minute: calm between calls, and a longer rest if one brought nothing.
      if (google?.past?.done) break; const still = google?.past?.share === before; stuck = still ? stuck + 1 : 0; await new Promise(r => setTimeout(r, stuck > 1 ? 20000 : 1200));
    }
    digging = false; ctx.calm(); store();
  }
  async function flush() {
    if (P.busy || !queue.length) return;
    P.busy = true; let went = false;
    const sending = queue.slice(0, 40);
    try { const data = await call('POST', { ops: sending }); queue = queue.filter(o => !sending.includes(o)); write('health-queue', queue); take(data); went = true; }
    catch (error) { if (/^(invalid|too)_/.test(error.message)) { queue = queue.filter(o => !sending.includes(o)); write('health-queue', queue); } }
    P.busy = false;
    if (went && queue.length) await flush();
  }
  function change(op) { doc = H.applyOps(doc, [op]); queue.push(op); write('health', doc); write('health-queue', queue); memo = {}; flush(); }

  // ---------- Small drawings ----------
  function spark(points, { w = 132, h = 40 } = {}) {
    const l = points.slice(-12), v = l.map(p => p.value), lo = Math.min(...v), hi = Math.max(...v), X = i => 3 + i / Math.max(1, l.length - 1) * (w - 10), Y = x => h - 6 - (x - lo) / (hi - lo || 1) * (h - 12);
    if (l.length < 2) return '<span class="tp-spark-empty">1 sesión</span>';
    return `<svg class="tp-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="1RM estimado: de ${N0(v[0])} a ${N0(v.at(-1))} kg"><path d="${l.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.value).toFixed(1)}`).join('')}"/><circle cx="${X(l.length - 1)}" cy="${Y(v.at(-1))}" r="3.5"/></svg>`;
  }
  const ring = (share, inside, label, size = 132) => { const r = 52, c = 2 * Math.PI * r; return `<div class="tp-ring" style="width:${size}px" role="img" aria-label="${E(label)}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}"/><circle class="on${share > 1.08 ? ' over' : ''}" cx="60" cy="60" r="${r}" stroke-dasharray="${(Math.min(1, share) * c).toFixed(1)} ${c.toFixed(1)}"/></svg><div>${inside}</div></div>`; };

  // ---------- Hoy: what to try on each lift ----------
  const learned = () => once('learn', () => C.learn(rows(), today())), ends = () => once('ends', () => K.fairEnds(C.outcomes(S.filas, doc.tries, today()), doc.sessions));
  const allWorkouts = () => once('works', () => I.workouts(rows(), health(), today(), S.warmups, pauses()));
  const low = () => H.readiness(doc, today())?.score < 45, fresh = () => once('fresh', () => H.isFresh(doc, today()));
  // One look at the whole workout, so the proposals differ from one lift to the next.
  const ideas = () => once('ideas', () => {
    const week = new Map(I.coverage(rows(), today(), 7).map(m => [m.id, m.sets])), used = [], out = new Map();
    for (const r of ctx.todayList()) {
      const report = I.liftReport(rows(), r.ejercicio, today(), { step: r.salto || 2.5, reps: r.reps || 8, excused: K.daysOut(doc.sessions, 'force') }), l = C.propose(rows(), { ...r, series: r.planned || r.series }, report, today(), { learned: learned(), ends: ends(), used, weekSets: week.get(model.muscleOf(r.ejercicio, r.musculo)) ?? null, low: low(), fresh: fresh() });
      const taken = ctx.challenge(r.ejercicio)?.mode; if (taken || l[0]) used.push(taken || l[0].mode);
      out.set(r.ejercicio, { report, list: l });
    }
    return out;
  });
  const setsLine = sets => { const out = []; for (const s of sets) { const p = out.at(-1); if (p && p.kg === s.kg && p.reps === s.reps && !s.drop) p.n++; else out.push({ ...s, n: 1 }); } return out.map(s => `${s.drop ? 'dropset ' : `${s.n} × `}${s.reps} con ${N(s.kg)} kg`).join(' + '); };
  function coach(r) {
    const { report, list } = ideas().get(r.ejercicio) || {};
    if (!list?.length) return '';
    const i = Math.min(P.idea[r.ejercicio] || 0, list.length - 1), o = list[i], top = Math.max(...o.sets.map(s => s.kg)) || 1, b = C.scoreboard(ends())[o.mode], shown = list.slice(0, 4);
    return `<section class="tp-coach m-${o.mode}"><div class="tp-coach-head"><div><small>Propuesta</small><h4>${E(o.name)}</h4></div><div>${spark(report.points, { w: 110, h: 34 })}</div></div>
      <div class="tp-sets" role="img" aria-label="${E(setsLine(o.sets))}">${o.sets.map(s => `<span class="${s.drop ? 'drop' : ''}" style="--h:${Math.round(34 + s.kg / top * 66)}%"><b>${s.reps}</b><small>${N(s.kg)} kg</small></span>`).join('')}</div>
      <p>${E(o.why)}</p>
      <div class="tp-coach-go"><button type="button" class="tl-primary" data-p="try" data-n="${i}">Hacer esta</button>${shown.length > 1 ? `<div class="tp-ideas" role="group" aria-label="Otras propuestas">${shown.map((x, k) => `<button type="button" data-p="idea" data-n="${k}" aria-pressed="${k === i}">${E(x.name)}</button>`).join('')}</div>` : ''}</div>
      <details><summary>Por qué esta</summary><p>${E(o.basis)}${o.proof ? ` En tus datos: tras ${o.proof.n} sesiones así, la siguiente vez saliste ${o.proof.effect >= 0 ? `un ${N(Math.round(o.proof.effect * 10) / 10)} % mejor` : `un ${N(Math.round(-o.proof.effect * 10) / 10)} % peor`}, de media.` : ''}${b ? ` La has cumplido ${b.ok} de ${b.n} veces.` : ''}</p></details></section>`;
  }
  function challenge(r) {
    const c = ctx.challenge(r.ejercicio);
    return c ? `<div class="tp-reto"><span><small>Reto: ${E(c.name)}</small><b>${E(setsLine(c.sets))}</b></span><button type="button" class="tl-link" data-p="untry">Quitar</button></div>` : '';
  }
  // How he arrives, only from what the band sent: without a night there is nothing here and nothing is asked.
  const against = (n, f, digits = 0) => { const x = n[f]; if (x.usual === null || x.now === null) return ''; const d = Math.round((x.now - x.usual) * 10 ** digits) / 10 ** digits; return d ? `${signed(d)}` : 'igual'; };
  function arrive() {
    if (S.filas.some(f => f[F.FECHA] === today() && f[F.ORIGEN] === 'app' && !model.isWalk(f))) return ''; // It is for deciding the workout: once it starts, it gets out of the way.
    const n = H.lastNight(doc, today()), r = H.readiness(doc, today());
    if (!r || (n.sleep.now === null && n.hrv.now === null && n.rhr.now === null)) return '';
    const title = r.score < 45 ? 'Hoy, con calma' : r.score < 62 ? 'Llegas justo' : fresh() ? 'Hoy vas fresco' : r.score >= 78 ? 'Llegas muy bien' : 'Llegas bien';
    const text = r.score < 45 ? 'Las propuestas de hoy son más suaves.' : fresh() ? 'Buen día para buscar una marca.' : n.hrv.now !== null && n.hrv.usual === null ? `Aprendiendo lo normal en ti: ${plural(Math.max(1, 5 - n.hrv.n), 'noche más', 'noches más')}.` : 'Entrena como tenías previsto.';
    const item = (v, l, d) => (v ? `<li><b>${v}</b>${l}${d ? ` <em>${d}</em>` : ''}</li>` : '');
    return `<section class="tl-now tp-arrive${r.score < 45 ? ' low' : ''}">${ring(r.score / 100, `<b>${r.score}</b><small>de 100</small>`, `Cómo llegas: ${r.score} de 100`, 104)}<div><h3>${title}</h3><p>${text}</p><ul>${item(n.sleep.now ? hours(n.sleep.now) : '', 'dormidas', '')}${item(n.hrv.now ? N0(n.hrv.now) : '', 'HRV', against(n, 'hrv'))}${item(n.rhr.now ? N0(n.rhr.now) : '', 'en reposo', against(n, 'rhr'))}</ul></div></section>`;
  }
  const minutes = list => I.sessionForecast(S.filas, S.dia, list.reduce((t, x) => t + x.series, 0), today())?.minutes || null;

  // ---------- Patrones ----------
  const heat = sets => (sets <= 0 ? 0 : sets < 3 ? 1 : sets < 6 ? 2 : sets < I.WEEK_SETS ? 3 : 4);
  function figure(side, cover) {
    const by = new Map(cover.map(m => [m.id, m]));
    return `<svg viewBox="-50 0 100 236" role="group" aria-label="${side === 'front' ? 'De frente' : 'De espaldas'}"><g class="tp-skin"><ellipse cx="0" cy="15" rx="10.5" ry="13.5"/><path d="${HALF}"/><path d="${HALF}" transform="scale(-1 1)"/></g>${Object.entries(RIGHT[side]).map(([id, path]) => { const m = by.get(id); return `<g class="tp-m h${heat(m.sets)}${P.muscle === id ? ' on' : ''}" data-body="${id}"><title>${E(m.name)}: ${N(m.sets)} series</title><path d="${path}"/><path d="${path}" transform="scale(-1 1)"/></g>`; }).join('')}</svg>`;
  }
  // What each kind of session has given him, and how the proposals he took ended.
  function paintWorks() {
    const l = Object.entries(learned()).filter(([, v]) => v.n >= 3).sort((a, b) => b[1].mean - a[1].mean), e = ends(), done = e.filter(x => x.result === 'hecha').length, less = e.filter(x => x.result === 'corta').length;
    if (!l.length) return '';
    const top = Math.max(...l.map(([, v]) => Math.abs(v.mean)), 1);
    return `<section class="tp-panel"><h3>Qué te funciona</h3><p class="tp-line"><span>Cómo cambia tu e1RM la vez siguiente a cada tipo de sesión, de media. Las propuestas tiran de lo que mejor te va.</span></p>
      <ul class="tp-works">${l.map(([id, v]) => `<li><span>${E(C.MODES[id].name)}<small>${plural(v.n, 'sesión', 'sesiones')}${v.n < 10 ? ', pocas aún' : ''}</small></span><div><i class="${v.mean < 0 ? 'neg' : ''}" style="width:${Math.abs(v.mean) / top * 100}%"></i></div><b>${signed(Math.round(v.mean * 10) / 10)} %</b></li>`).join('')}</ul>
      <p class="tp-small">${done + less ? `Propuestas que has probado: ${done} cumplidas y ${less} a medias.` : 'Cuando pruebes propuestas, aquí verás cuáles cumples.'} Son diferencias pequeñas: orientan, no demuestran.</p></section>`;
  }
  function paintLifts() {
    const all = board(), is = { todos: () => true, suben: b => b.state === 'sube', atascados: b => ['estancado', 'baja'].includes(b.state) }, list = all.filter(is[P.filter]), shown = P.all ? list : list.slice(0, 5);
    if (!all.length) return '';
    return `<section class="tp-panel"><div class="tp-title"><h3>Tus ejercicios</h3><div class="tp-seg" role="group" aria-label="Filtrar">${[['todos', 'Todos'], ['suben', 'Suben'], ['atascados', 'Atascados']].map(([id, l]) => `<button type="button" data-p="filter" data-n="${id}" aria-pressed="${P.filter === id}">${l} ${all.filter(is[id]).length}</button>`).join('')}</div></div>
      <ul class="tp-lifts">${shown.map(b => { const [label, cls] = STATE[b.state], swap = b.state === 'estancado' ? I.swapFor(all, b) : null; return `<li><div class="tp-lift-name"><b>${E(short(b.name))}</b><small>${E(rest(b.name)) || 'Peso libre'}</small><span class="tp-pill ${cls}">${label}${b.change !== null && b.state === 'sube' ? ` ${signed(Math.round(b.change * 100))} %` : ''}</span></div>
        <div class="tp-lift-graph">${spark(b.points)}<small>${N0(b.last.rm)} kg e1RM</small></div>
        <p><strong>${b.next.reps} × ${N(b.next.kg)} kg</strong> ${E(b.next.why)}${b.goal ? ` A este ritmo, ${N0(b.goal.target)} kg de e1RM hacia el ${shortDate(b.goal.date)}.` : ''}${swap ? ` Alternativa que te sube: ${E(swap.name)}.` : ''}</p></li>`; }).join('') || '<li><p>Ninguno ahora mismo.</p></li>'}</ul>
      ${list.length > 5 ? `<button type="button" class="tl-link" data-p="all">${P.all ? 'Ver menos' : `Ver los ${list.length}`}</button>` : ''}<p class="tp-small">Las fechas alargan tu ritmo actual: son una estimación y se frenan con el tiempo.</p></section>`;
  }
  function paintHow() {
    const l = board().filter(b => b.byKg + b.byReps >= 6).sort((a, b) => b.byKg / (b.byKg + b.byReps) - a.byKg / (a.byKg + a.byReps)).slice(0, 7);
    if (l.length < 2) return '';
    return `<section class="tp-panel"><h3>¿Más peso o más repes?</h3><p class="tp-line"><span>Cómo ha llegado cada mejora desde el principio. Donde domina un color, por ahí progresas tú.</span></p><div class="tp-key"><span class="kg">Subiendo peso</span><span class="reps">Subiendo repes</span></div>
      <ul class="tp-how">${l.map(b => { const t = b.byKg + b.byReps, s = b.byKg / t; return `<li><span>${E(short(b.name))}<small>${E(rest(b.name))}</small></span><div role="img" aria-label="${b.byKg} por peso, ${b.byReps} por repes">${b.byKg ? `<i class="kg" style="flex:${b.byKg}">${b.byKg}</i>` : ''}${b.byReps ? `<i class="reps" style="flex:${b.byReps}">${b.byReps}</i>` : ''}</div><b>${s >= 0.65 ? 'Peso' : s <= 0.35 ? 'Repes' : 'Los dos'}</b></li>`; }).join('')}</ul></section>`;
  }
  function strip(p) {
    const w = Math.max(250, Math.min(700, inner())), h = 92, ys = p.dots.map(d => d.y), lo = Math.min(...ys), hi = Math.max(...ys), X = v => 14 + (v - lo) / (hi - lo || 1) * (w - 28), line = (list, y, cls, m) => `${list.map(d => `<circle class="${cls}" cx="${X(d.y).toFixed(1)}" cy="${y}" r="5"><title>${shortDate(d.fecha)}: ${N(Math.round(d.y * 10) / 10)}</title></circle>`).join('')}<line class="${cls}" x1="${X(m)}" x2="${X(m)}" y1="${y - 13}" y2="${y + 13}"/>`;
    const u = OUTCOME[p.outcome][1], f = v => `${p.outcome === 'force' ? signed(Math.round(v * 10) / 10) : N(Math.round(v * 10) / 10)} ${u}`;
    return `<svg class="tp-strip" viewBox="0 0 ${w} ${h}" role="img" aria-label="Cada punto es un entreno">${line(p.dots.filter(d => d.x > p.cut), 20, 'a', p.a)}${line(p.dots.filter(d => d.x <= p.cut), 54, 'b', p.b)}<text x="0" y="${h - 4}">${f(lo)}</text><text x="${w}" y="${h - 4}" text-anchor="end">${f(hi)}</text></svg>`;
  }
  // The usual rest of each workout, in minutes: from four rests measured.
  function pauses() { const by = new Map(); R.restSamples(rows()).forEach(s => by.set(s.fecha, [...(by.get(s.fecha) || []), s.rest])); return new Map([...by].filter(([, l]) => l.length >= 4).map(([d, l]) => [d, H.median(l) / 60])); }
  function paintRests() {
    const r = once('rests', () => R.restReport(rows(), Object.fromEntries(S.rutina.filter(x => x.ejercicio).map(x => [x.ejercicio, x.reps])), K.daysOut(doc.sessions, 'rest')));
    if (!r) return '';
    const TOP = 360, at = s => `${Math.min(100, s / TOP * 100).toFixed(1)}%`, shown = P.rests ? r.lifts : r.lifts.slice(0, 5), stage = l => ({ tuyo: 'con tus datos', aprendiendo: 'aprendiendo de ti', referencia: 'referencia general' })[l.stage];
    const [a, b, c] = r.bands, ready = r.bands.every(x => x.n >= 10);
    return `<section class="tp-panel"><h3>Tus descansos</h3><ul class="tp-trio even"><li><b>${R.clock(r.usual)}</b>sueles hacer</li>${r.spare >= 2 ? `<li><b>${r.spare} min</b>de más por entreno</li>` : ''}<li><b>${N0(r.n)}</b>descansos medidos</li></ul>
      <div class="tp-rest-key"><span class="ideal">Ideal</span><span class="you">Lo que haces</span></div>
      <ul class="tp-rests">${shown.map(l => `<li><span>${E(short(l.name))}<small>${stage(l)}</small></span><div role="img" aria-label="Ideal ${R.clock(l.seconds)}, tú ${R.clock(l.usual)}"><u style="left:${at(l.low)};width:${((l.high - l.low) / TOP * 100).toFixed(1)}%"></u><i style="left:${at(l.seconds)}"></i><em style="left:${at(l.usual)}"></em></div><b>${R.clock(l.seconds)}<small>tú ${R.clock(l.usual)}</small></b></li>`).join('')}</ul>
      ${r.lifts.length > 5 ? `<button type="button" class="tl-link" data-p="rests">${P.rests ? 'Ver menos' : `Ver los ${r.lifts.length}`}</button>` : ''}
      <h4>Fuerza de una serie a la siguiente</h4>${ready ? `<ul class="tp-trio even">${[[a, 'menos de 2:30'], [b, 'de 2:30 a 4:00'], [c, 'más de 4:00']].map(([x, t]) => `<li><b>${signed(Math.round(x.change * 10) / 10)} %</b>${t} (${x.n})</li>`).join('')}</ul>` : '<p class="tp-small">Faltan descansos de varias duraciones para compararlo.</p>'}
      <p class="tp-small">Sale de la hora de cada serie, así que es aproximado. La banda es el margen de duda y se estrecha con tus series. El contador usa el ideal y, si descansas otra cosa, aprende de lo que hiciste.</p></section>`;
  }
  // Hurried, distracted, in pain: those days next to the normal ones.
  function paintContext() {
    const l = once('context', () => K.contextReport(allWorkouts(), doc.sessions)); if (!l.length) return '';
    const say = (v, unit, min) => (v === null || Math.abs(v) < min ? '' : `${signed(Math.round(v * 10) / 10)} ${unit}`);
    return `<section class="tp-panel"><h3>Cuando algo se tuerce</h3><ul class="tp-vitals">${l.map(r => { const parts = [say(r.force, '% de fuerza', .5), say(r.sets, 'series', .5), say(r.pace, 'min por serie', .2)].filter(Boolean); return `<li><span>${K.FLAGS[r.flag].day}<small>${r.n < K.LEAST || r.normal < K.LEAST ? `Con ${K.LEAST} días así, y otros ${K.LEAST} normales, comparo` : parts.join(', ') || 'Igual que un día normal'}</small></span><b>${plural(r.n, 'día', 'días')}</b></li>`; }).join('')}</ul><p class="tp-small">Frente a tus entrenos normales. Los días con prisa o molestias no cuentan en los demás patrones ni como bajón.</p></section>`;
  }
  function paintWhen() {
    const all = once('pat', () => I.patterns(K.fairWorkouts(allWorkouts(), doc.sessions))).filter(p => p.outcome === P.outcome), order = { claro: 0, apunta: 1, nada: 2 }, tested = all.filter(p => p.level !== 'faltan').sort((a, b) => order[a.level] - order[b.level] || a.p - b.p), waiting = all.filter(p => p.level === 'faltan' && (!p.health || connected())).sort((a, b) => b.n - a.n), none = tested.filter(p => p.level === 'nada'), need = 2 * I.SIDE;
    const u = OUTCOME[P.outcome], tag = { claro: ['Patrón claro', 'up'], apunta: ['Apunta a algo', ''] };
    return `<section class="tp-panel"><h3>Cuándo rindes más</h3><div class="tp-seg wide" role="group" aria-label="Qué mirar">${Object.entries(OUTCOME).map(([id, [l]]) => `<button type="button" data-p="outcome" data-n="${id}" aria-pressed="${P.outcome === id}">${l}</button>`).join('')}</div><p class="tp-small">${u[2]}</p>
      ${tested.filter(p => p.level !== 'nada').map(p => { const [name, hi, lo] = FACTOR[p.factor], [label, cls] = tag[p.level]; return `<article class="tp-pattern ${p.level}"><h4>${name}<span class="tp-pill ${cls}">${label}</span></h4><p class="tp-line"><b>${signed(Math.round(p.diff * 10) / 10)} ${u[1]}</b><span>${hi(p.cut)}, de media.</span></p><div class="tp-strip-key"><span class="a">${hi(p.cut)} (${p.high})</span><span class="b">${lo(p.cut)} (${p.low})</span></div>${strip(p)}</article>`; }).join('')}
      ${none.length ? `<h4>Comparado, sin diferencia clara</h4><ul class="tp-none">${none.map(p => `<li><span>${FACTOR[p.factor][0]}<small>${FACTOR[p.factor][1](p.cut)}</small></span><b>${signed(Math.round(p.diff * 10) / 10)} ${u[1]}</b></li>`).join('')}</ul><p class="tp-small">Con ${none[0].n} entrenos, estas diferencias pueden ser casualidad.</p>` : ''}
      ${waiting.length ? `<h4>Esperando datos</h4><ul class="tp-wait">${waiting.map(p => `<li><span>${FACTOR[p.factor][0]}</span><div><i style="width:${Math.min(100, p.n / need * 100)}%"></i></div><b>${p.n >= need ? 'Falta variedad' : `${p.n} de ${need}`}</b></li>`).join('')}</ul><p class="tp-small">Cada barra son entrenos con ese dato. Con ${I.SIDE} a cada lado empieza a comparar.</p>` : ''}</section>`;
  }
  function paintAudit() {
    const l = findings();
    if (!l.length) return '<section class="tp-panel"><h3>Tus datos</h3><p class="tp-line"><span>Nada raro que revisar.</span></p></section>';
    const card = (f, i) => {
      const set = f.now ? `${N(f.now.reps)} × ${N(f.now.kg)} kg` : '';
      const text = f.kind === 'gimnasio' ? `<b>${E(f.name)} y ${E(f.to)}: ¿es el mismo gimnasio?</b><span>${plural(f.names.length, 'ejercicio está', 'ejercicios están')} con el primer nombre (${plural(f.rows, 'registro', 'registros')}).</span>` : f.kind === 'nombre' ? `<b>${E(f.name)}: le falta el gimnasio</b><span>Parece el mismo que ${E(f.to)}. Son ${plural(f.rows, 'registro', 'registros')}.</span>`
        : f.kind === 'cambiado' ? `<b>${E(f.name)}: ${set}</b><span>${shortDate(f.fecha)}. ¿Kilos y repes cambiados de sitio?</span>` : `<b>${E(f.name)}: ${set}</b><span>${shortDate(f.fecha)}. ${f.ratio > 1 ? `${N(Math.round(f.ratio * 10) / 10)} veces` : `Solo el ${N0(f.ratio * 100)} % de`} lo que hacías esos meses.${f.note ? ` Tu nota: «${E(f.note)}».` : ''}${f.seconds ? ' Quizá eran segundos.' : ''}</span>`;
      const act = f.kind === 'gimnasio' ? `<button type="button" class="tl-chip go" data-p="same-gym" data-n="${i}">Sí, juntar</button><button type="button" class="tl-chip" data-p="fine" data-n="${i}">No, son dos</button>` : f.kind === 'nombre' ? `<button type="button" class="tl-chip go" data-p="same-name" data-n="${i}">Juntar</button><button type="button" class="tl-chip" data-p="fine" data-n="${i}">Son distintos</button>`
        : `${f.fix ? `<button type="button" class="tl-chip go" data-p="fix" data-n="${i}">Poner ${N(f.fix.reps)} × ${N(f.fix.kg)} kg</button>` : ''}<button type="button" class="tl-chip" data-p="fix-hand" data-n="${i}">Corregir</button><button type="button" class="tl-chip" data-p="fine" data-n="${i}">Está bien</button>`;
      return `<li><p>${text}</p><div>${act}</div></li>`;
    };
    return `<section class="tp-panel" id="tp-audit"><h3>Revisa ${plural(l.length, 'dato raro', 'datos raros')}</h3><p class="tp-small">Mientras no los revises, los pesos raros no cuentan en los patrones. Al corregir, el valor antiguo queda escrito en la nota de tu Sheet.</p>${status ? `<p class="tl-error" role="status">${E(status)}</p>` : ''}<ul class="tp-audit">${l.map(card).join('')}</ul></section>`;
  }
  function paintPatterns() { return `<div class="tp-grid"><div>${paintLifts()}${paintHow()}</div><div>${paintRests()}${paintWorks()}${paintWhen()}${paintContext()}${paintAudit()}</div></div>`; }

  // ---------- Cuerpo ----------
  function paintWeight(a) {
    const from = H.addDays(today(), -P.range), pts = a.points.filter(p => p[0] >= from), all = pts.length >= 2 ? pts : a.points.slice(-40);
    const head = a.weight ? `<div class="tp-big"><b>${N(Math.round(a.weight * 10) / 10)}<small> kg</small></b><span>${a.line ? `${signed(Math.round(a.line.week * 100) / 100)} kg por semana` : `Último peso, ${shortDate(a.latest[0])}`}${a.goal?.weight ? `<br>Objetivo: ${N(a.goal.weight)} kg${a.eta ? `, hacia el ${shortDate(a.eta)}` : ''}` : ''}</span></div>${a.weightAge > 14 ? `<p class="tp-warn">Hace ${N0(a.weightAge)} días que no llega un peso. Apúntalo aquí o conecta Libra, más abajo.</p>` : ''}` : '<p class="tp-line"><span>Sin pesos todavía.</span></p>';
    return `<section class="tp-panel"><div class="tp-title"><h3>Peso</h3>${a.points.length ? `<div class="tp-seg" role="group" aria-label="Periodo">${[[90, '3 meses'], [365, '1 año'], [9999, 'Todo']].map(([n, l]) => `<button type="button" data-p="range" data-n="${n}" aria-pressed="${P.range === n}">${l}</button>`).join('')}</div>` : ''}</div>${head}${all.length >= 2 ? weightChart(all, a) : ''}</section>`;
  }
  function weightChart(pts, a) {
    const w = Math.max(250, Math.min(700, inner())), h = 190, x0 = Date.parse(pts[0][0]), x1 = Math.max(Date.parse(pts.at(-1)[0]), x0 + 864e5), v = pts.map(p => p[1]).concat(a.goal?.weight || []), lo = Math.floor(Math.min(...v) - 0.5), hi = Math.ceil(Math.max(...v) + 0.5), step = [1, 2, 5, 10].find(s => (hi - lo) / s <= 5) || 20;
    const X = d => 34 + (Date.parse(d) - x0) / (x1 - x0) * (w - 44), Y = k => h - 24 - (k - lo) / (hi - lo) * (h - 36), grid = [];
    for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) grid.push(`<line x1="34" x2="${w - 10}" y1="${Y(k)}" y2="${Y(k)}"/><text x="28" y="${Y(k) + 4}" text-anchor="end">${k}</text>`);
    let t = pts[0][1], prev = pts[0][0]; const trend = pts.map(([d, k]) => { const gap = H.daysBetween(prev, d); t += (1 - 0.9 ** Math.max(1, gap)) * (k - t); prev = d; return [d, t]; });
    return `<svg class="tp-weight" viewBox="0 0 ${w} ${h}" role="img" aria-label="Peso en kilos, del ${shortDate(pts[0][0])} al ${shortDate(pts.at(-1)[0])}">${grid.join('')}${a.goal?.weight ? `<line class="goal" x1="34" x2="${w - 10}" y1="${Y(a.goal.weight)}" y2="${Y(a.goal.weight)}"/>` : ''}${pts.map(([d, k]) => `<circle cx="${X(d).toFixed(1)}" cy="${Y(k).toFixed(1)}" r="2.6"><title>${shortDate(d)}: ${N(k)} kg</title></circle>`).join('')}<path d="${trend.map(([d, k], i) => `${i ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(k).toFixed(1)}`).join('')}"/><text x="34" y="${h - 5}">${shortDate(pts[0][0])}</text><text x="${w - 10}" y="${h - 5}" text-anchor="end">${shortDate(pts.at(-1)[0])}</text></svg>`;
  }
  // With food already logged, the meals still to come go by the clock.
  const mealsLeft = a => { const h = new Date().getHours(); return a.hasToday ? (h < 12 ? 3 : h < 18 ? 2 : 1) : health().profile?.meals || 4; };
  function paintFood(a) {
    const p = doc.profile || {}, ready = (p.age && p.height && a.weight);
    if (!ready) return `<section class="tp-panel"><h3>Comida</h3><p class="tp-line"><span>Con esto calculo tus calorías y tu proteína.</span></p><div class="tp-form"><label>Edad<input id="tp-age" inputmode="numeric" value="${p.age || ''}" autocomplete="off"></label><label>Altura, cm<input id="tp-height" inputmode="numeric" value="${p.height || ''}" autocomplete="off"></label>${a.weight && a.weightAge <= 60 ? '' : `<label>Peso, kg<input id="tp-weight" inputmode="decimal" value="${a.weight ? N(a.weight) : ''}" autocomplete="off"></label>`}</div>${goalPicker(a)}<button type="button" class="tl-primary" data-p="profile">Calcular</button>${status ? `<p class="tl-error" role="status">${E(status)}</p>` : ''}</section>`;
    const e = a.eaten, bar = (l, now, max, cls) => `<li class="${cls}"><span>${l}</span><div><i style="width:${Math.min(100, now / max * 100)}%"></i></div><b>${N0(now)}<small> de ${N0(max)} g</small></b></li>`;
    const meals = P.meals || (mealsLeft(a)), left = P.left || a.left, ideas = H.mealIdeas(left, meals);
    const why = a.confidence === 'alta' || a.confidence === 'media' ? `Gastas unas ${N0(Math.round(a.maintenance / 10) * 10)} kcal al día, según lo que comes y cómo cambia tu peso.` : `Gastas unas ${N0(Math.round(a.maintenance / 50) * 50)} kcal al día, según fórmula. Con 10 días de comida y tu peso, saldrá de tus datos.`;
    return `<section class="tp-panel"><div class="tp-title"><h3>Comida de hoy</h3><button type="button" class="tl-link" data-p="goal">${a.goal ? GOALS[a.goal.kind] : 'Objetivo'}</button></div>
      <div class="tp-food">${ring((e.kcal || 0) / a.target, `<b>${N0(a.left.kcal)}</b><small>kcal quedan</small>`, `${N0(e.kcal || 0)} de ${N0(a.target)} kcal`)}<ul class="tp-macros">${bar('Proteína', e.prot || 0, a.protTarget, 'prot')}${bar('Hidratos', e.carb || 0, a.carbTarget, 'carb')}${bar('Grasa', e.lip || 0, a.lipTarget, 'lip')}</ul></div>
      <p class="tp-line"><b>Hoy, unas ${N0(a.target)} kcal</b><span>${why}${Math.abs(a.move) >= 60 ? ` Esta semana andas ${a.move > 0 ? 'más' : 'menos'} que en el último mes: ${signed(Math.round(a.move / 10) * 10)} kcal.` : ''}</span></p>
      ${a.protein ? `<p class="tp-line"><b>Proteína: ${N0(a.protein)} g de media</b><span>${a.protein >= a.protMin ? `Suficiente: el mínimo útil para ti ronda ${N0(a.protMin)} g.` : `Corta: te faltan unos ${N0(a.protMin - a.protein)} g al día para llegar al mínimo útil, ${N0(a.protMin)} g.`}</span></p>` : ''}
      <h4>Qué comer ahora</h4><div class="tp-left"><div class="tp-step"><button type="button" data-p="left" data-f="kcal" data-n="-100" aria-label="100 kcal menos">−</button><b>${N0(left.kcal)} kcal</b><button type="button" data-p="left" data-f="kcal" data-n="100" aria-label="100 kcal más">+</button></div><div class="tp-step"><button type="button" data-p="left" data-f="prot" data-n="-10" aria-label="10 g de proteína menos">−</button><b>${N0(left.prot)} g prot.</b><button type="button" data-p="left" data-f="prot" data-n="10" aria-label="10 g de proteína más">+</button></div><div class="tp-step"><button type="button" data-p="meals" data-n="-1" aria-label="Una comida menos">−</button><b>${plural(meals, 'comida', 'comidas')}</b><button type="button" data-p="meals" data-n="1" aria-label="Una comida más">+</button></div></div>
      ${ideas.length ? `<ul class="tp-meals">${ideas.map(m => `<li><details><summary><b>${E(m.name)}</b><small>${m.minutes} min</small><span>${N0(m.kcal)} kcal · ${m.prot} g prot.</span></summary><p>${m.foods.map(f => `${f.grams} g de ${E(f.name)}`).join(', ')}.</p><p class="tp-small">${m.carb} g de hidratos y ${m.lip} g de grasa. Valores aproximados, en crudo salvo que se diga.</p></details></li>`).join('')}</ul>` : '<p class="tp-line"><span>Ya has llegado a tus calorías de hoy.</span></p>'}</section>`;
  }
  const goalPicker = a => `<div class="tp-seg wide" role="group" aria-label="Objetivo">${Object.entries(GOALS).map(([id, l]) => `<button type="button" data-p="goal-kind" data-n="${id}" aria-pressed="${(P.goal || a.goal?.kind || 'keep') === id}">${l}</button>`).join('')}</div>`;
  // ---------- The night and the workout, from the band ----------
  function paintNight() {
    const day = [today(), H.addDays(today(), -1)].find(d => ['sleep', 'hrv', 'rhr'].some(f => doc.days[d]?.[f] !== undefined));
    if (!day) return '';
    const n = H.lastNight(doc, day), d = doc.days[day], r = H.readiness(doc, day), out = [];
    if (d.sleep) {
      const light = Math.max(0, d.sleep - (d.deep || 0) - (d.rem || 0)), parts = d.deep !== undefined ? [['deep', 'Profundo', d.deep], ['rem', 'REM', d.rem], ['light', 'Ligero', light], ['awake', 'Despierto', d.awake || 0]].filter(p => p[2] > 0) : [];
      out.push(`<div class="tp-big"><b>${hours(d.sleep)}</b><span>${n.sleep.usual ? `${Math.abs(d.sleep - n.sleep.usual) < 10 ? 'Como sueles dormir' : `${span(Math.abs(d.sleep - n.sleep.usual))} ${d.sleep > n.sleep.usual ? 'más' : 'menos'} de lo normal en ti`}` : 'dormidas'}</span></div>`);
      if (parts.length) out.push(`<div class="tp-stages" aria-hidden="true">${parts.map(([id, , v]) => `<i class="${id}" style="flex:${v}"></i>`).join('')}</div><ul class="tp-stage-key">${parts.map(([id, l, v]) => `<li class="${id}"><span>${l}</span><b>${span(v)}</b></li>`).join('')}</ul>`);
    }
    const row = (f, label, unit, digits = 0, base = '') => { const x = n[f]; if (x.now === null) return ''; const v = f === 'temp' ? signed(x.now) : N(x.now); return `<li><span>${label}<small>${base || (x.usual === null ? `${plural(x.n, 'noche', 'noches')} para comparar, hacen falta 5` : `Lo normal en ti: ${N(Math.round(x.usual * 10 ** digits) / 10 ** digits)}`)}</small></span><b>${v}<small> ${unit}</small></b></li>`; };
    out.push(`<ul class="tp-vitals">${row('hrv', 'Variabilidad del pulso (HRV)', 'ms')}${row('rhr', 'Pulso en reposo', 'ppm')}${row('resp', 'Respiración', 'por min', 1)}${row('spo2', 'Oxígeno', '%', 1)}${row('temp', 'Temperatura de la piel', '°C', 1, 'Frente a tu media de 30 días')}</ul>`);
    return `<section class="tp-panel"><div class="tp-title"><h3>${day === today() ? 'Esta noche' : 'La noche anterior'}</h3>${r ? `<span class="tp-pill ${r.score >= 62 ? 'up' : r.score < 45 ? 'hot' : ''}">Llegas ${r.score} de 100</span>` : ''}</div>${out.join('')}</section>`;
  }
  function paintPulse() {
    const list = Object.keys(doc.pulse || {}).sort().reverse().filter(d => model.sessionTimes(S.filas, d)).slice(0, 5);
    if (!list.length) return '';
    const day = list.includes(P.pulse) ? P.pulse : list[0], p = doc.pulse[day], sets = model.sessionTimes(S.filas, day), r = H.pulseReport(p, sets);
    if (!r) return '';
    const w = Math.max(250, Math.min(700, inner())), h = 176, good = p.bpm.filter(v => v !== null), lo = Math.floor((Math.min(...good) - 4) / 20) * 20, hi = Math.ceil((r.max + 4) / 20) * 20, X = i => 30 + i / Math.max(1, p.bpm.length - 1) * (w - 38), Y = v => h - 22 - (v - lo) / (hi - lo) * (h - 34), at = t => (t - p.from) / 1000 / p.step;
    // Where the band lost the pulse for over a minute, the line breaks instead of inventing it.
    let path = '', last = -99; p.bpm.forEach((v, i) => { if (v === null) return; path += `${i - last > 60 / p.step ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; last = i; });
    const grid = []; for (let k = lo; k <= hi; k += hi - lo > 100 ? 40 : 20) grid.push(`<line x1="30" x2="${w - 8}" y1="${Y(k)}" y2="${Y(k)}"/><text x="24" y="${Y(k) + 4}" text-anchor="end">${k}</text>`);
    const mins = Math.round((p.to - p.from) / 6e4), step = mins > 100 ? 30 : mins > 45 ? 20 : 10, ticks = []; for (let m = 0; m <= mins - step / 3; m += step) ticks.push(`<text x="${X(m * 60 / p.step).toFixed(1)}" y="${h - 4}" text-anchor="${m ? 'middle' : 'start'}">${m ? m : '0 min'}</text>`);
    const top = Math.max(...r.lifts.map(l => l.peak), 1), base = Math.min(...good);
    return `<section class="tp-panel"><h3>Tu pulso entrenando</h3>${list.length > 1 ? `<div class="tp-seg" role="group" aria-label="Entreno">${list.map(d => `<button type="button" data-p="pulse" data-n="${d}" aria-pressed="${d === day}">${d === today() ? 'Hoy' : shortDate(d)}</button>`).join('')}</div>` : ''}
      <ul class="tp-trio"><li><b>${r.avg}</b>de media</li><li><b>${r.max}</b>el más alto</li>${r.drop !== null ? `<li><b>−${r.drop}</b>en un minuto de descanso</li>` : ''}</ul>
      <svg class="tp-pulse" viewBox="0 0 ${w} ${h}" role="img" aria-label="Pulso durante el entreno: media ${r.avg}, máximo ${r.max}">${grid.join('')}<path d="${path.replace(/^L/, 'M')}"/>${r.sets.filter(s => s.peak).map(s => `<circle cx="${X(at(s.t)).toFixed(1)}" cy="${Y(s.peak).toFixed(1)}" r="4"><title>${E(short(s.name))}: ${s.peak}${s.drop !== null ? `, baja ${s.drop} en un minuto` : ''}</title></circle>`).join('')}${ticks.join('')}</svg>
      <p class="tp-small">Cada punto es una serie apuntada.${r.cover < 0.8 ? ' Faltan trozos: la pulsera no leyó bien el pulso o aún no lo ha enviado todo.' : ''}</p>
      ${r.lifts.length > 1 ? `<h4>Lo que más te exige</h4><ul class="tp-works">${r.lifts.slice(0, 6).map(l => `<li><span>${E(short(l.name))}<small>${plural(l.n, 'serie', 'series')}</small></span><div><i style="width:${Math.max(4, (l.peak - base) / (top - base || 1) * 100).toFixed(0)}%"></i></div><b>${l.peak}</b></li>`).join('')}</ul>` : ''}
      <details class="tp-more"><summary>Serie a serie</summary><ul class="tp-vitals">${r.sets.map(s => `<li><span>${E(short(s.name))}<small>${new Date(s.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}${s.drop !== null ? `, baja ${s.drop} en un minuto` : ''}</small></span><b>${s.peak ?? '—'}</b></li>`).join('')}</ul></details><p class="tp-small">En la muñeca, con pesas, el pulso es orientativo.</p></section>`;
  }
  const KIND = { steps: 'Pasos', sleep: 'Sueño', rhr: 'Pulso en reposo', hrv: 'HRV', weight: 'Peso', fat: 'Grasa corporal', food: 'Comida', active: 'Kcal activas', total: 'Kcal totales', resp: 'Respiración', spo2: 'Oxígeno', temp: 'Temperatura', heart: 'Pulso', dist: 'Distancia', floors: 'Pisos', azm: 'Zona activa', vo2: 'VO₂ máx', water: 'Agua', moves: 'Actividades' };
  const GOOGLE_ERROR = { google_expired: 'El permiso de Google ha caducado o lo has retirado. Vuelve a conectar.', google_client: 'Google no reconoce las claves guardadas en Cloudflare. Revísalas.', google_forbidden: 'Google no deja leer los datos. Comprueba que la API de Google Health está activada en tu proyecto.', google_unavailable: 'Google no ha respondido la última vez. Lo intento de nuevo al abrir Training.' };
  const copy = (label, text) => `<div class="tp-copy"><small>${label}</small><code>${E(text)}</code><button type="button" class="tl-chip" data-p="copy" data-text="${E(text)}">Copiar</button></div>`;
  const when = iso => { const d = new Date(iso), day = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); return `${day === today() ? 'hoy' : `el ${shortDate(day)}`} a las ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`; };
  function paintGoogle() {
    const g = google, got = Object.entries(doc.sources || {}), go = l => `<button type="button" class="tl-primary" data-p="google">${l}</button>`, link = (url, l) => `<a href="${url}" target="_blank" rel="noopener">${l}</a>`;
    const flow = '<div class="tp-flow" aria-hidden="true"><span>Tu pulsera</span><i></i><span>Google Health</span><i></i><span>Training</span></div>', note = status ? `<p class="tp-line" role="status"><b>${E(status)}</b></p>` : '';
    if (!g) return '';
    if (g.connected) { const again = ['google_expired', 'google_client'].includes(g.error); return `<section class="tp-panel" id="tp-google"><div class="tp-title"><h3>Google Health</h3><span class="tp-pill ${g.error ? 'hot' : 'up'}">${again ? 'Sin conexión' : g.error ? 'Con problemas' : 'Conectado'}</span></div>
      ${g.error ? `<p class="tp-warn">${GOOGLE_ERROR[g.error] || GOOGLE_ERROR.google_unavailable}</p>` : ''}<p class="tp-line"><span>${syncing ? 'Leyendo tus datos…' : g.synced ? `Última lectura, ${when(g.synced)}.` : 'Aún no se ha leído nada.'}${!got.length && g.synced && !g.error ? ' Google todavía no tiene datos tuyos: abre su app con la pulsera cerca.' : ''}</span></p>
      ${got.length ? `<ul class="tp-sources">${got.map(([k, d]) => `<li class="${H.daysBetween(d, today()) > 2 ? 'old' : ''}"><b>${KIND[k] || E(k)}</b><small>${d === today() ? 'hoy' : shortDate(d)}</small></li>`).join('')}</ul>` : ''}
      ${g.missing.length ? `<p class="tp-warn">Te faltó marcar alguna casilla al dar permiso, así que no llega todo. Conéctalo otra vez y márcalas todas.</p>` : ''}
      <div class="tp-acts">${again || g.missing.length ? go('Conectar otra vez') : `<button type="button" class="tl-secondary" data-p="google-sync"${syncing ? ' disabled' : ''}>Actualizar ahora</button>`}${g.food || again ? '' : '<button type="button" class="tl-secondary" data-p="google" data-food="1">Traer también la comida</button>'}</div>${g.food || again ? '' : '<p class="tp-small">La comida llega si conectas MyFitnessPal dentro de la app Google Health.</p>'}${note}
      <button type="button" class="tl-link" data-p="google-end">Desconectar</button></section>`; }
    if (g.ready) return `<section class="tp-panel" id="tp-google"><h3>Conecta tu pulsera</h3>${flow}<p class="tp-line"><span>Training leerá de Google Health tu sueño, tu pulso, tus pasos y tu peso para decirte cómo llegas y ajustar las propuestas. Solo lee, y lo guarda en tu base privada.</span></p>${go('Conectar Google Health')}<p class="tp-small">Google avisará de que no ha verificado la app: es la tuya. Pulsa «Configuración avanzada», sigue y marca todas las casillas.</p>${note}</section>`;
    return `<section class="tp-panel" id="tp-google"><h3>Conecta tu pulsera</h3>${flow}<details class="tp-more"><summary>Preparar Google, una sola vez</summary><ol class="tp-steps"><li><b>Activa la API.</b> Crea un proyecto en Google Cloud y activa ${link('https://console.cloud.google.com/apis/library/health.googleapis.com', 'Google Health API')}.</li><li><b>Configura el permiso.</b> En ${link('https://console.cloud.google.com/auth/overview', 'Google Auth Platform')}, tipo de usuario «Externo».</li><li><b>Publícala.</b> En ${link('https://console.cloud.google.com/auth/audience', 'Público')}, pulsa «Publicar app». Si se queda en pruebas, el permiso caduca cada 7 días.</li><li><b>Crea el cliente.</b> En ${link('https://console.cloud.google.com/auth/clients', 'Clientes')}, tipo «Aplicación web», con esta dirección de redirección:</li></ol>${copy('Dirección', g.callback)}<ol class="tp-steps from5"><li><b>Guarda las dos claves en Cloudflare.</b> En ${link('https://dash.cloudflare.com/?to=/:account/pages/view/cesar-solla/settings/production', 'los ajustes de cesar-solla')}, como secretos de producción:</li></ol>${copy('ID', 'GOOGLE_HEALTH_CLIENT_ID')}${copy('Secreto', 'GOOGLE_HEALTH_CLIENT_SECRET')}<p class="tp-small">Empiezan a valer con la siguiente publicación de la web. Después, aquí saldrá el botón para conectar.</p></details></section>`;
  }
  function paintConnect() {
    const url = location.origin + DOOR;
    return `<section class="tp-panel" id="tp-connect"><h3>Con Health Connect</h3>
      <div class="tp-flow" aria-hidden="true"><span>Pulsera, MyFitnessPal, Libra</span><i></i><span>Health Connect</span><i></i><span>Training</span></div>
      <ol class="tp-steps"><li><b>Junta todo en Health Connect.</b> Viene en Android 14 y posteriores. En los ajustes de la pulsera, de MyFitnessPal y de Libra, activa Health Connect.</li><li><b>Instala HC Webhook</b> desde Google Play. Lee Health Connect y lo manda aquí.</li><li><b>Pega la dirección y tu llave.</b> En la app, la llave va como cabecera (custom header).</li></ol>
      <div class="tp-copy"><small>Dirección</small><code>${E(url)}</code><button type="button" class="tl-chip" data-p="copy" data-text="${E(url)}">Copiar</button></div>
      ${secret ? `<div class="tp-copy"><small>Cabecera</small><code>Authorization</code><button type="button" class="tl-chip" data-p="copy" data-text="Authorization">Copiar</button></div><div class="tp-copy"><small>Valor</small><code>Bearer ${E(secret)}</code><button type="button" class="tl-chip" data-p="copy" data-text="Bearer ${E(secret)}">Copiar</button></div><p class="tp-small">La llave solo se ve ahora. Si la pierdes, crea otra.</p>` : `<button type="button" class="${keyDate ? 'tl-secondary' : 'tl-primary'}" data-p="key">${keyDate ? 'Crear otra llave' : 'Crear mi llave'}</button>${keyDate ? `<p class="tp-small">Llave creada el ${shortDate(keyDate.slice(0, 10))}. Al crear otra, la anterior deja de valer. <button type="button" class="tl-link" data-p="revoke">Quitarla</button></p>` : ''}`}
      ${doc.last ? `<p class="tp-small">Último envío: ${shortDate(doc.last.at.slice(0, 10))}, ${plural(doc.last.records, 'dato', 'datos')} de ${plural(doc.last.days, 'día', 'días')}.</p>` : ''}
      <h4>Sin pulsera, con archivos</h4><p class="tp-line"><span>Trae el CSV que exportan Libra o MyFitnessPal. Si repites un día, se actualiza.</span></p><label class="tp-file">Elegir CSV<input type="file" id="tp-csv" accept=".csv,text/csv,text/plain" multiple></label>${status ? `<p class="tp-line" role="status"><b>${E(status)}</b></p>` : ''}</section>`;
  }
// Sleep, steps, food and energy come from the phone or the band. Until something arrives, they are neither asked for nor shown.
  const connected = () => Object.values(doc.days).some(d => ['sleep', 'steps', 'kcal', 'hrv', 'rhr'].some(k => d[k] !== undefined));
  // ---------- Libra ----------
  const LIBRA_ERROR = { libra_token: 'Libra no acepta ese código. Genera otro y pégalo entero.', libra_unavailable: 'Libra no ha respondido. Se repite solo al abrir la app.' };
  const paintLibra = () => `<section class="tp-panel"><div class="tp-title"><h3>Libra</h3>${libra?.connected ? `<span class="tp-pill ${libra.error ? 'hot' : 'up'}">${libra.error ? 'Revisar' : 'Conectada'}</span>` : ''}</div>${libra?.connected && libra.error !== 'libra_token' ? `<p class="tp-line"><span>${libra.error ? LIBRA_ERROR[libra.error] || LIBRA_ERROR.libra_unavailable : `Los pesos van y vienen solos. ${libra.synced ? `Última lectura, ${when(libra.synced)}.` : ''}`}${libra.waiting ? ` ${plural(libra.waiting, 'peso espera', 'pesos esperan')} para subir.` : ''}</span></p><div class="tp-acts"><button type="button" class="tl-secondary" data-p="libra-sync">Actualizar ahora</button><button type="button" class="tl-link" data-p="libra-end">Desconectar</button></div>`
    : `<p class="tp-line"><span>Una vez y listo: lo que apuntes en Libra sale aquí, y lo que apuntes aquí se escribe en Libra.</span></p><ol class="hc-steps"><li>Abre Libra y entra en Ajustes, Libra Cloud.</li><li>Arriba a la derecha, abre el menú y elige «Libra Cloud API».</li><li>Genera el código, cópialo y pégalo aquí.</li></ol><div class="tp-form"><label>Código de Libra<input id="tp-libra" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div><button type="button" class="tl-primary" data-p="libra-connect">Conectar Libra</button>`}${libraNote ? `<p class="tl-error" role="status">${E(libraNote)}</p>` : ''}</section>`;
  let libraNote = '';
  // ---------- A weigh-in ----------
  function layerWeigh() {
    const list = food().points, last = list.at(-1)?.[1] || 75;
    ctx.showLayer(`<div class="tl-card plain" role="dialog" aria-label="Apuntar peso"><h3>Tu peso de hoy</h3><div class="hc-weigh"><button type="button" data-p="weigh-step" data-n="-0.1" aria-label="100 gramos menos">−</button><input id="tp-w" inputmode="decimal" value="${N(Math.round((doc.days[today()]?.weight ?? last) * 10) / 10)}" autocomplete="off" aria-label="Peso en kilos"><button type="button" data-p="weigh-step" data-n="0.1" aria-label="100 gramos más">+</button></div><p class="tl-note">${libra?.connected ? 'Se guarda aquí y en Libra.' : 'Se guarda aquí. Si conectas Libra, también allí.'} Mejor en ayunas y siempre a la misma hora.</p><button type="button" class="tl-primary" data-p="weigh-save">Guardar</button>${list.length ? `<h4>Últimos pesos</h4><ul class="tp-vitals">${list.slice(-5).reverse().map(([d, k]) => `<li><span>${d === today() ? 'Hoy' : shortDate(d)}</span><b>${N(k)}<small> kg</small></b>${doc.days[d]?.weight ? `<button type="button" class="tl-link" data-p="weigh-drop" data-n="${d}">Borrar</button>` : ''}</li>`).join('')}</ul>` : ''}<button type="button" class="tl-link center" data-act="close">Cerrar</button></div>`);
  }
  const paintSheet = () => (!google?.connected ? '' : `<section class="tp-panel"><div class="tp-title"><h3>Tu Google Sheet</h3>${sheet?.saved && !sheet.error ? '<span class="tp-pill up">Guardando</span>' : ''}</div><p class="tp-line"><span>${sheet?.error === 'sheet_old' ? 'Falta poner al día el script de tu Sheet para guardar ahí la salud. Mientras, está todo guardado en la app.' : sheet?.error ? 'La última copia no ha llegado. Se repite sola al abrir la app.' : sheet?.saved ? `${N0(sheet.days)} días guardados, con las actividades y el pulso por horas. Última copia, ${when(sheet.saved)}.` : 'La copia empieza en cuanto termine de llegar tu histórico.'}</span></p></section>`);
  function paintHealth() { const a = food(), on = connected(); return `<div class="tp-grid"><div>${side.coach.paintGoal()}${side.coach.paintBalance()}${paintWeight(a)}${side.coach.paintSimulator()}</div><div>${on ? paintFood(a) : ''}${side.coach.paintGaps()}${paintLibra()}${google?.connected ? '' : paintGoogle()}${google?.connected ? paintGoogle() : ''}${paintSheet()}<details class="tp-more"${secret || P.csv ? ' open' : ''}><summary>Otras formas: archivos o Health Connect</summary>${paintConnect()}</details></div></div>`; }

  // ---------- Layers and actions ----------
  const number = id => { const v = parseFloat(String(document.getElementById(id)?.value ?? '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
  function layerGoal() {
    const a = food(), p = doc.profile || {}; P.goal = doc.goal?.kind || 'keep';
    ctx.showLayer(`<div class="tl-card plain" role="dialog" aria-label="Objetivo"><h3>Objetivo</h3>${goalPicker(a)}<div class="tp-form"><label>Peso objetivo, kg<input id="tp-g-weight" inputmode="decimal" value="${doc.goal?.weight ? N(doc.goal.weight) : ''}" autocomplete="off"></label><label>Edad<input id="tp-age" inputmode="numeric" value="${p.age || ''}" autocomplete="off"></label><label>Altura, cm<input id="tp-height" inputmode="numeric" value="${p.height || ''}" autocomplete="off"></label><label>Comidas al día<input id="tp-meals" inputmode="numeric" value="${p.meals || 4}" autocomplete="off"></label></div><p class="tl-note">Volumen: un 0,25 % de tu peso por semana. Definición: un 0,5 %.</p><button type="button" class="tl-primary" data-p="save-goal">Guardar</button><button type="button" class="tl-link center" data-act="close">Cancelar</button></div>`);
  }
  function layerFix(f) {
    P.fixing = f;
    ctx.showLayer(`<div class="tl-card plain" role="dialog" aria-label="Corregir registro"><h3>${E(f.name)}</h3><p class="tl-note">${shortDate(f.fecha)}, ${plural(f.ids.length, 'serie', 'series')}. El cambio va a todas.</p><div class="tp-form"><label>Repes<input id="tp-f-reps" inputmode="numeric" value="${N(f.kind === 'cambiado' ? f.now.kg : f.now.reps)}" autocomplete="off"></label><label>Kilos<input id="tp-f-kg" inputmode="decimal" value="${N(f.kind === 'cambiado' ? f.now.reps : f.now.kg)}" autocomplete="off"></label></div><button type="button" class="tl-primary" data-p="save-fix">Guardar</button><button type="button" class="tl-link center" data-act="close">Cancelar</button></div>`);
  }
  function fix(f, reps, kg) {
    for (const id of f.ids) {
      const r = S.filas.find(x => x[F.ID] === id);
      if (!r) continue;
      // The old value stays in the note, so the correction can always be undone by hand.
      const nota = `${r[F.NOTA] ? `${r[F.NOTA]} · ` : ''}Corregido: antes ${N(model.num(r[F.REPS]) ?? 0)}x${N(model.num(r[F.KG]) ?? 0)}`.slice(0, 480);
      r[F.REPS] = reps; r[F.KG] = kg; r[F.NOTA] = nota;
      ctx.enqueue({ tipo: 'guardar', fila: { id, fecha: r[F.FECHA], dia: r[F.DIA], ejercicio: r[F.EJ], musculo: r[F.MUSC], serie: model.num(r[F.SERIE]) ?? 1, reps, kg, rpe: model.num(r[F.RPE]), nota, origen: r[F.ORIGEN] } });
    }
    change({ op: 'review', key: I.findingKey(f) });
  }
  async function join(button, pairs, f) {
    status = ''; button.disabled = true;
    try { for (const [i, [from, to]] of pairs.entries()) { button.textContent = `Juntando ${i + 1} de ${pairs.length}…`; await ctx.rename(from, to); } }
    catch { status = 'El Sheet no ha respondido y puede quedar algo sin juntar. Vuelve a intentarlo.'; }
    memo = {}; return ctx.paint();
  }
  async function readFiles(files) {
    let days = {}, bad = 0;
    for (const file of files) try { for (const [d, v] of Object.entries(H.parseCsv(await file.text()))) days[d] = { ...days[d], ...v }; } catch { bad++; }
    const list = Object.entries(days), n = list.length;
    for (let i = 0; i < n; i += 1500) change({ op: 'days', days: Object.fromEntries(list.slice(i, i + 1500)) });
    P.csv = true; status = n ? `${plural(n, 'día guardado', 'días guardados')}${bad ? `, y ${plural(bad, 'archivo', 'archivos')} sin leer` : ''}.` : 'No encuentro en ese archivo una columna de fecha con peso, calorías o pasos.';
    ctx.paint(); document.getElementById('tp-connect')?.scrollIntoView({ block: 'nearest' });
  }
  const side = createHealthPanel({ S, F, model, E, N, N0, today, shortDate, ring, inner, once, doc: () => doc, google: () => google, readiness: () => H.readiness(doc, today()), gym: ctx.gym, paint: ctx.paint, food, createCoachPanel, paintNight, paintPulse, paintGoogle });
  // Returns true when the tap was for this file.
  async function click(b, event) {
    if (b.dataset.hp) return side.click(b, event);
    if (b.dataset.hc) return side.coach.click(b);
    const d = b.dataset, f = findings()[+d.n], redraw = () => { ctx.paint(); return true; };
    if (d.p !== 'copy' && d.p !== 'same-gym') status = '';
    switch (d.p) {
      case 'idea': P.idea[S.ejercicio] = +d.n; return redraw();
      case 'try': { const o = ideas().get(S.ejercicio)?.list[+d.n]; if (!o) return true; ctx.accept(S.ejercicio, { mode: o.mode, name: o.name, sets: o.sets }); change({ op: 'try', try: { fecha: today(), name: S.ejercicio, mode: o.mode, sets: o.sets } }); return redraw(); }
      case 'untry': ctx.accept(S.ejercicio, null); change({ op: 'try', try: { fecha: today(), name: S.ejercicio } }); return redraw();
      case 'filter': P.filter = d.n; P.all = false; return redraw();
      case 'all': P.all = !P.all; return redraw();
      case 'outcome': P.outcome = d.n; return redraw();
      case 'rests': P.rests = !P.rests; return redraw();
      case 'range': P.range = +d.n; return redraw();
      case 'pulse': P.pulse = d.n; return redraw();
      case 'google': b.disabled = true; try { location.assign((await call('POST', { action: 'google-start', food: d.food === '1' })).url); } catch { status = 'No se ha podido abrir Google. Prueba otra vez.'; redraw(); } return true;
      case 'google-sync': { const job = sync(true); redraw(); await job; return redraw(); }
      case 'google-end': {
        if (P.leaving !== true) { P.leaving = true; b.textContent = 'Pulsa otra vez para desconectar. Lo ya guardado se queda.'; return true; }
        P.leaving = false; try { take(await call('POST', { action: 'google-end' })); } catch { status = 'No se ha podido desconectar.'; } return redraw();
      }
      case 'add': ctx.addToday(d.name, d.group); return true;
      case 'fine': change({ op: 'review', key: I.findingKey(f) }); return redraw();
      case 'fix': fix(f, f.fix.reps, f.fix.kg); return redraw();
      case 'fix-hand': layerFix(f); return true;
      case 'save-fix': { const reps = number('tp-f-reps'), kg = number('tp-f-kg'); if (reps === null || kg === null || reps < 1 || kg < 0) return true; fix(P.fixing, reps, kg); ctx.closeLayer(); return redraw(); }
      case 'same-name': await join(b, [[f.name, f.to]], f); return true;
      case 'same-gym': await join(b, f.names.map(n => [n, n.split(' · ').map(x => (x === f.name ? f.to : x)).join(' · ')]), f); return true;
      case 'left': { const a = food(), now = P.left || { ...a.left }; now[d.f] = Math.max(0, Math.round((now[d.f] + +d.n) / 10) * 10); if (d.f === 'kcal') { const s = Math.max(0, now.kcal - now.prot * 4); now.carb = Math.round(s * 0.62 / 4); now.lip = Math.round(s * 0.38 / 9); } P.left = now; return redraw(); }
      case 'meals': P.meals = Math.max(1, Math.min(6, (P.meals || mealsLeft(food())) + +d.n)); return redraw();
      case 'weigh': layerWeigh(); return true;
      case 'weigh-step': { const i = document.getElementById('tp-w'), v = number('tp-w'); if (i && v !== null) i.value = N(Math.round((v + +d.n) * 10) / 10); return true; }
      case 'weigh-save': { const v = number('tp-w'); if (v === null || v < 30 || v > 300) { document.getElementById('tp-w')?.focus(); return true; } change({ op: 'days', days: { [today()]: { weight: Math.round(v * 100) / 100 } } }); ctx.closeLayer(); return redraw(); }
      case 'weigh-drop': if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = doc.libra?.[d.n] ? '¿Borrar también en Libra?' : '¿Seguro?'; return true; } change({ op: 'days', days: { [d.n]: { weight: null } } }); ctx.closeLayer(); return redraw();
      case 'libra-connect': { const token = document.getElementById('tp-libra')?.value.trim(); if (!token) { libraNote = 'Pega primero el código.'; return redraw(); } b.disabled = true; b.textContent = 'Leyendo tus pesos'; try { take(await call('POST', { action: 'libra-connect', token })); libraNote = libra?.error ? LIBRA_ERROR[libra.error] || '' : ''; } catch (error) { libraNote = LIBRA_ERROR[error.message] || LIBRA_ERROR.libra_unavailable; } return redraw(); }
      case 'libra-sync': b.disabled = true; try { take(await call('POST', { action: 'libra-sync', force: true })); } catch { libraNote = LIBRA_ERROR.libra_unavailable; } return redraw();
      case 'libra-end': if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez. Los pesos se quedan.'; return true; } try { take(await call('POST', { action: 'libra-end' })); } catch { libraNote = 'No se ha podido desconectar.'; } return redraw();
      case 'goal': layerGoal(); return true;
      case 'goal-kind': P.goal = d.n; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); return true;
      case 'save-goal': case 'profile': {
        const profile = { age: number('tp-age'), height: number('tp-height'), meals: number('tp-meals') || doc.profile?.meals }, kind = P.goal || doc.goal?.kind || 'keep', weight = number('tp-weight');
        if (d.p === 'profile' && (!profile.age || !profile.height || (document.getElementById('tp-weight') && !weight))) { status = 'Faltan datos para calcular.'; return redraw(); }
        try { H.cleanProfile(profile); } catch { status = 'Revisa la edad y la altura.'; ctx.closeLayer(); return redraw(); }
        change({ op: 'profile', profile });
        if (weight) change({ op: 'days', days: { [today()]: { weight } } });
        change({ op: 'goal', goal: { kind, weight: d.p === 'save-goal' ? number('tp-g-weight') : doc.goal?.weight, since: doc.goal?.kind === kind ? doc.goal.since : today() } });
        P.left = null; P.goal = null; ctx.closeLayer(); return redraw();
      }
      case 'key': b.disabled = true; try { secret = (await call('POST', { action: 'new-key' })).secret; keyDate = new Date().toISOString(); } catch { status = 'No se ha podido crear la llave. Prueba otra vez.'; } return redraw();
      case 'revoke': try { await call('POST', { action: 'revoke-key' }); keyDate = null; secret = ''; } catch { status = 'No se ha podido quitar la llave.'; } return redraw();
      case 'copy': try { await navigator.clipboard.writeText(d.text); b.textContent = 'Copiado'; } catch { b.textContent = 'Cópialo a mano'; } return true;
      default: return false;
    }
  }
  return {
    sessionOf: day => K.cleanFlags(doc.sessions?.[day]), setSession: (day, flags) => change({ op: 'session', day, flags: K.cleanFlags(flags) }), FLAGS: K.FLAGS, oddRests: () => K.daysOut(doc.sessions, 'rest'),
    load, flush, click, coach, arrive, sync: () => sync(), challenge, minutes, figure, ring, selected: () => P.muscle, outcome: name => ends().find(x => x.fecha === today() && x.name === name)?.result, paintPatterns, paintHealth, paintDay: side.paintDay, paintMetrics: side.paintMetrics, paintAnalysis: side.paintAnalysis, reset: () => { memo = {}; },
    body: id => { P.muscle = P.muscle === id ? null : id; ctx.paint(); },
    file: input => readFiles([...input.files]),
    bodyWeight: () => H.weights(doc, S.bodyWeight), pending: () => queue.length, findings,
    calendar: () => I.calendar(S.filas, today(), Math.max(16, Math.min(40, Math.floor((ctx.width() - 30) / 17))))
  };
}
