// The Patrones and Cuerpo tabs of Training, plus what Hoy borrows from them: how he arrives today and what to try next.
// training.js owns the state and the Sheet; this file only draws and keeps the health document.
import * as H from './health-model.js';
import * as I from './training-insights.js';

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
  rest: ['Días de descanso', c => (c < 2 ? 'Descansando 2 días o más' : `Descansando ${Math.ceil(c)} días o más`), c => (c < 2 ? 'Al día siguiente' : `Con menos de ${Math.ceil(c)} días`)], hour: ['Hora del entreno', c => `Desde las ${clockOf(c)}`, c => `Antes de las ${clockOf(c)}`], walk: ['Caminadora ese día', () => 'Con caminadora', () => 'Sin caminadora']
};
const OUTCOME = { force: ['Fuerza', '%', 'Tu e1RM del día frente a tus tres últimas veces en los mismos ejercicios.'], sets: ['Series', 'series', 'Series que apuntas en el entreno.'], pace: ['Ritmo', 'min', 'Minutos por serie, descansos incluidos.'] };
const hours = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`; };
const clockOf = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60) % 60).padStart(2, '0')}`;

export function createPanels(ctx) {
  const { S, F, model, E, N, N0, today, shortDate, read, write } = ctx, P = { days: 7, muscle: null, filter: 'todos', all: false, outcome: 'force', demo: false, meals: null, left: null, range: 365, busy: false };
  let doc = H.applyOps(read('health', null) || {}, []), queue = read('health-queue', []), keyDate = null, secret = '', status = '', memo = {};
  // Drawn at the size they are seen, so their text is never smaller than 12 px.
  const inner = () => { const w = ctx.width(); return Math.floor((matchMedia('(max-width:980px)').matches ? w : (w - 14) / 2) - 38); };
  const plural = (n, a, b) => `${N0(n)} ${n === 1 ? a : b}`, signed = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${N(Math.abs(v))}`, short = name => name.split(' · ')[0], rest = name => name.split(' · ').slice(1).join(' · ');
  const once = (k, make) => (k in memo ? memo[k] : (memo[k] = make()));
  const findings = () => once('audit', () => I.audit(S.filas, today(), doc.reviewed));
  const rows = () => once('rows', () => I.trusted(S.filas, findings()));
  const targets = () => once('targets', () => Object.fromEntries(S.rutina.filter(r => r.ejercicio).map(r => [r.ejercicio, { step: r.salto || 2.5, reps: r.reps || 8 }])));
  const board = () => once('board', () => I.liftBoard(rows(), today(), targets()));
  const health = () => (P.demo ? once('demo', demoDoc) : doc);
  const food = () => once('food', () => H.analyse(health(), { libra: P.demo ? [] : S.bodyWeight, trained: [...new Set(S.filas.filter(f => !model.isWalk(f)).map(f => f[F.FECHA]))], today: today() }));

  // ---------- Network: a change shows at once and is sent when it can ----------
  async function call(method, body) {
    const r = await fetch(API, { method, credentials: 'same-origin', headers: { accept: 'application/json', ...(method === 'POST' ? { 'x-csrf-token': ctx.csrf(), 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = JSON.parse(await r.text());
    if (!data.ok) throw new Error(data.error || 'unavailable');
    return data;
  }
  function take(data) { doc = H.applyOps(H.applyOps(data.health, []), queue); keyDate = data.key; write('health', doc); memo = {}; }
  async function load() { await flush(); take(await call('GET')); }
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
  function bars(list, { unit, line = null, lineText = '', format = N0 }) {
    const w = Math.max(250, Math.min(700, inner())), h = 128, top = Math.max(...list.map(x => x.v || 0), line || 0) * 1.02 || 1, bw = w / list.length, Y = v => h - 20 - v / top * (h - 40);
    return `<svg class="tp-bars" viewBox="0 0 ${w} ${h}" role="img" aria-label="${E(unit)} por día">${line ? `<line x1="0" x2="${w}" y1="${Y(line)}" y2="${Y(line)}"/><text x="${w}" y="11" text-anchor="end">Línea: ${E(lineText)}</text>` : ''}${list.map((x, i) => `${x.v ? `<rect class="${line && x.v >= line ? 'good' : ''}" x="${(i * bw + 2).toFixed(1)}" width="${(bw - 4).toFixed(1)}" y="${Y(x.v).toFixed(1)}" height="${(h - 20 - Y(x.v)).toFixed(1)}" rx="3"><title>${shortDate(x.day)}: ${format(x.v)} ${E(unit)}</title></rect>` : ''}${i % 2 === (list.length - 1) % 2 ? `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${h - 4}" text-anchor="middle">${+x.day.slice(8)}</text>` : ''}`).join('')}</svg>`;
  }

  // ---------- Hoy: how he arrives and what to try ----------
  function checkin() {
    const d = doc.days[today()] || {}, r = H.readiness(doc, today()), done = d.sleep && d.energy;
    if (read('checkin-hidden', '') === today() && !r) return '';
    const sleep = d.sleep || H.lastNight(doc, today()).sleep.usual || 450;
    if (done || (r && !P.asking)) {
      const text = r.score >= 75 ? 'Llegas bien: día para buscar marca.' : r.score >= 45 ? 'Día normal: cumple con lo previsto.' : 'Llegas justo: quédate un punto por debajo de tu RPE.';
      return `<button type="button" class="tp-arrive done" data-p="ask"><b>${r.score}</b><span>${text}<small>${[d.sleep && `${hours(d.sleep)} de sueño`, d.energy && `energía ${d.energy} de 5`, d.hrv && `HRV ${d.hrv} ms`, d.rhr && `pulso ${d.rhr}`].filter(Boolean).join(' · ')}</small></span></button>`;
    }
    return `<section class="tp-arrive"><div class="tp-arrive-row"><span>¿Cuánto has dormido?</span><div class="tp-step"><button type="button" data-p="sleep" data-n="-30" aria-label="Media hora menos">−</button><b>${hours(sleep)}</b><button type="button" data-p="sleep" data-n="30" aria-label="Media hora más">+</button></div></div>
      <div class="tp-arrive-row"><span>¿Con qué energía llegas?</span><div class="tp-energy" role="group" aria-label="Energía, de 1 a 5">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-p="energy" data-n="${n}" aria-pressed="${d.energy === n}">${n}</button>`).join('')}</div></div>
      <button type="button" class="tl-link" data-p="skip-checkin">Hoy no</button></section>`;
  }
  function coach(r) {
    const report = I.liftReport(rows(), r.ejercicio, today(), { step: r.salto || 2.5, reps: r.reps || 8 });
    if (!report) return '';
    const n = report.next, low = H.readiness(doc, today())?.score < 45;
    return `<div class="tp-coach"><div class="tp-coach-top"><button type="button" data-hint-kg="${n.kg}" data-hint-reps="${n.reps}"><small>Prueba hoy</small><b>${n.reps} × ${N(n.kg)} kg</b></button><div>${spark(report.points, { w: 128, h: 44 })}<small>${report.margin ? `Espera ${N0(report.last.rm * (1 - report.margin))} a ${N0(report.last.rm * (1 + report.margin))} kg de e1RM` : 'e1RM, últimas sesiones'}</small></div></div>
      <p>${E(n.why)}${low ? ' Hoy llegas justo: no fuerces.' : ''}</p></div>`;
  }
  function forecast(list) {
    const sets = list.reduce((t, x) => t + x.series, 0), f = I.sessionForecast(S.filas, S.dia, sets, today());
    return f ? `<p class="tp-forecast">${sets} series, unos <b>${N0(f.minutes)} min</b> a tu ritmo.</p>` : '';
  }

  // ---------- Patrones ----------
  const heat = sets => (sets <= 0 ? 0 : sets < 3 ? 1 : sets < 6 ? 2 : sets < I.WEEK_SETS ? 3 : 4);
  function figure(side, cover) {
    const by = new Map(cover.map(m => [m.id, m]));
    return `<svg viewBox="-50 0 100 236" role="group" aria-label="${side === 'front' ? 'De frente' : 'De espaldas'}"><g class="tp-skin"><ellipse cx="0" cy="15" rx="10.5" ry="13.5"/><path d="${HALF}"/><path d="${HALF}" transform="scale(-1 1)"/></g>${Object.entries(RIGHT[side]).map(([id, path]) => { const m = by.get(id); return `<g class="tp-m h${heat(m.sets)}${P.muscle === id ? ' on' : ''}" data-body="${id}"><title>${E(m.name)}: ${N(m.sets)} series</title><path d="${path}"/><path d="${path}" transform="scale(-1 1)"/></g>`; }).join('')}</svg>`;
  }
  function paintBody() {
    const cover = I.coverage(rows(), today(), P.days), core = cover.filter(m => m.core).sort((a, b) => a.sets - b.sets), m = cover.find(x => x.id === P.muscle), fill = I.fillers(rows(), today());
    const line = m ? `<b>${E(m.name)}: ${N(m.sets)} series${P.days > 7 ? ' por semana' : ''}</b><span>${m.direct ? `${m.direct} directas` : 'Ninguna directa'}${m.helped ? ` y ${m.helped} ayudando, que cuentan la mitad` : ''}${m.days === null ? '. Sin registros en la app' : `. Última vez, ${m.days === 0 ? 'hoy' : m.days === 1 ? 'ayer' : `hace ${m.days} días`}`}.</span>`
      : `<b>${core.filter(x => x.sets >= I.WEEK_SETS).length} de ${core.length} músculos en 10 series</b><span>Lo que menos: ${core.slice(0, 3).map(x => E(x.name.toLowerCase())).join(', ')}. Toca un músculo para verlo.</span>`;
    return `<section class="tp-panel"><div class="tp-title"><h3>Tu cuerpo${P.days === 7 ? ', últimos 7 días' : ', media de 4 semanas'}</h3><div class="tp-seg" role="group" aria-label="Periodo">${[[7, '7 días'], [28, '4 semanas']].map(([n, l]) => `<button type="button" data-p="days" data-n="${n}" aria-pressed="${P.days === n}">${l}</button>`).join('')}</div></div>
      <div class="tp-body">${figure('front', cover)}${figure('back', cover)}</div>
      <div class="tp-scale" aria-hidden="true"><span>0</span>${[0, 1, 2, 3, 4].map(i => `<i class="h${i}"></i>`).join('')}<span>10 o más series</span></div><p class="tp-line">${line}</p>
      ${fill.length ? `<h4>Lo que más huecos te tapa</h4><ul class="tp-fill">${fill.map(f => `<li><div><b>${E(short(f.name))}</b><small>${E(rest(f.name)) || 'Peso libre'}</small><p>${f.covers.map(c => `<span>+${c.sets} ${E(c.name.toLowerCase())}</span>`).join('')}</p></div><button type="button" class="tl-chip" data-p="add" data-name="${E(f.name)}" data-group="${E(f.musculo)}">Añadir a hoy</button></li>`).join('')}</ul>
      <p class="tp-small">Con 4 series de cada uno. Si no te da la semana para un músculo, estos ya lo trabajan de paso.</p>` : ''}</section>`;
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
  function paintWhen() {
    const all = once(P.demo ? 'patDemo' : 'pat', () => I.patterns(I.workouts(rows(), health(), today()))).filter(p => p.outcome === P.outcome), order = { claro: 0, apunta: 1, nada: 2 }, tested = all.filter(p => p.level !== 'faltan').sort((a, b) => order[a.level] - order[b.level] || a.p - b.p), waiting = all.filter(p => p.level === 'faltan').sort((a, b) => b.n - a.n), none = tested.filter(p => p.level === 'nada'), need = 2 * I.SIDE;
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
  const demoBar = () => (P.demo ? '<div class="tp-demo" role="status"><b>Datos de ejemplo</b><span>Sueño, pasos y comida inventados, para ver cómo quedará. No se guardan.</span><button type="button" class="tl-chip" data-p="demo">Quitar</button></div>' : '');
  function paintPatterns() { return `${demoBar()}<div class="tp-grid"><div>${paintBody()}${paintWhen()}</div><div>${paintLifts()}${paintHow()}${paintAudit()}</div></div>`; }

  // ---------- Cuerpo ----------
  function paintWeight(a) {
    const from = H.addDays(today(), -P.range), pts = a.points.filter(p => p[0] >= from), all = pts.length >= 2 ? pts : a.points.slice(-40);
    const head = a.weight ? `<div class="tp-big"><b>${N(Math.round(a.weight * 10) / 10)}<small> kg</small></b><span>${a.line ? `${signed(Math.round(a.line.week * 100) / 100)} kg por semana` : `Último peso, ${shortDate(a.latest[0])}`}${a.goal?.weight ? `<br>Objetivo: ${N(a.goal.weight)} kg${a.eta ? `, hacia el ${shortDate(a.eta)}` : ''}` : ''}</span></div>${a.weightAge > 14 ? `<p class="tp-warn">Hace ${N0(a.weightAge)} días que no llega un peso. Apunta el de hoy o trae el CSV de Libra.</p>` : ''}` : '<p class="tp-line"><span>Sin pesos todavía.</span></p>';
    return `<section class="tp-panel"><div class="tp-title"><h3>Peso</h3>${a.points.length ? `<div class="tp-seg" role="group" aria-label="Periodo">${[[90, '3 meses'], [365, '1 año'], [9999, 'Todo']].map(([n, l]) => `<button type="button" data-p="range" data-n="${n}" aria-pressed="${P.range === n}">${l}</button>`).join('')}</div>` : ''}</div>${head}${all.length >= 2 ? weightChart(all, a) : ''}<button type="button" class="tl-secondary" data-p="note">Apuntar a mano</button></section>`;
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
    const p = doc.profile || {}, ready = P.demo || (p.age && p.height && a.weight);
    if (!ready) return `<section class="tp-panel"><h3>Comida</h3><p class="tp-line"><span>Con esto calculo tus calorías y tu proteína.</span></p><div class="tp-form"><label>Edad<input id="tp-age" inputmode="numeric" value="${p.age || ''}" autocomplete="off"></label><label>Altura, cm<input id="tp-height" inputmode="numeric" value="${p.height || ''}" autocomplete="off"></label>${a.weight && a.weightAge <= 60 ? '' : `<label>Peso, kg<input id="tp-weight" inputmode="decimal" value="${a.weight ? N(a.weight) : ''}" autocomplete="off"></label>`}</div>${goalPicker(a)}<button type="button" class="tl-primary" data-p="profile">Calcular</button>${status ? `<p class="tl-error" role="status">${E(status)}</p>` : ''}</section>`;
    const e = a.eaten, bar = (l, now, max, cls) => `<li class="${cls}"><span>${l}</span><div><i style="width:${Math.min(100, now / max * 100)}%"></i></div><b>${N0(now)}<small> de ${N0(max)} g</small></b></li>`;
    const meals = P.meals || (mealsLeft(a)), left = P.left || a.left, ideas = H.mealIdeas(left, meals);
    const why = a.confidence === 'alta' || a.confidence === 'media' ? `Gastas unas ${N0(Math.round(a.maintenance / 10) * 10)} kcal al día, según lo que comes y cómo cambia tu peso.` : `Gastas unas ${N0(Math.round(a.maintenance / 50) * 50)} kcal al día, según fórmula. Con 10 días de comida y tu peso, saldrá de tus datos.`;
    return `<section class="tp-panel"><div class="tp-title"><h3>Comida de hoy</h3><button type="button" class="tl-link" data-p="goal">${a.goal ? GOALS[a.goal.kind] : 'Objetivo'}</button></div>
      <div class="tp-food">${ring((e.kcal || 0) / a.target, `<b>${N0(a.left.kcal)}</b><small>kcal quedan</small>`, `${N0(e.kcal || 0)} de ${N0(a.target)} kcal`)}<ul class="tp-macros">${bar('Proteína', e.prot || 0, a.protTarget, 'prot')}${bar('Hidratos', e.carb || 0, a.carbTarget, 'carb')}${bar('Grasa', e.lip || 0, a.lipTarget, 'lip')}</ul></div>
      <p class="tp-line"><b>Hoy, unas ${N0(a.target)} kcal</b><span>${why}${Math.abs(a.move) >= 60 ? ` Esta semana andas ${a.move > 0 ? 'más' : 'menos'}: ${signed(Math.round(a.move / 10) * 10)} kcal.` : ''}</span></p>
      ${a.protein ? `<p class="tp-line"><b>Proteína: ${N0(a.protein)} g de media</b><span>${a.protein >= a.protMin ? `Suficiente: el mínimo útil para ti ronda ${N0(a.protMin)} g.` : `Corta: te faltan unos ${N0(a.protMin - a.protein)} g al día para llegar al mínimo útil, ${N0(a.protMin)} g.`}</span></p>` : ''}
      <h4>Qué comer ahora</h4><div class="tp-left"><div class="tp-step"><button type="button" data-p="left" data-f="kcal" data-n="-100" aria-label="100 kcal menos">−</button><b>${N0(left.kcal)} kcal</b><button type="button" data-p="left" data-f="kcal" data-n="100" aria-label="100 kcal más">+</button></div><div class="tp-step"><button type="button" data-p="left" data-f="prot" data-n="-10" aria-label="10 g de proteína menos">−</button><b>${N0(left.prot)} g prot.</b><button type="button" data-p="left" data-f="prot" data-n="10" aria-label="10 g de proteína más">+</button></div><div class="tp-step"><button type="button" data-p="meals" data-n="-1" aria-label="Una comida menos">−</button><b>${plural(meals, 'comida', 'comidas')}</b><button type="button" data-p="meals" data-n="1" aria-label="Una comida más">+</button></div></div>
      ${ideas.length ? `<ul class="tp-meals">${ideas.map(m => `<li><details><summary><b>${E(m.name)}</b><small>${m.minutes} min</small><span>${N0(m.kcal)} kcal · ${m.prot} g prot.</span></summary><p>${m.foods.map(f => `${f.grams} g de ${E(f.name)}`).join(', ')}.</p><p class="tp-small">${m.carb} g de hidratos y ${m.lip} g de grasa. Valores aproximados, en crudo salvo que se diga.</p></details></li>`).join('')}</ul>` : '<p class="tp-line"><span>Ya has llegado a tus calorías de hoy.</span></p>'}</section>`;
  }
  const goalPicker = a => `<div class="tp-seg wide" role="group" aria-label="Objetivo">${Object.entries(GOALS).map(([id, l]) => `<button type="button" data-p="goal-kind" data-n="${id}" aria-pressed="${(P.goal || a.goal?.kind || 'keep') === id}">${l}</button>`).join('')}</div>`;
  function paintMove() {
    const h = health(), days = Array.from({ length: 14 }, (_, i) => H.addDays(today(), i - 13)), take_ = f => days.map(d => ({ day: d, v: h.days[d]?.[f] || 0 })), sleep = take_('sleep').map(x => ({ ...x, v: x.v / 60 })), steps = take_('steps'), a = food(), out = [];
    if (sleep.some(x => x.v)) { const l = sleep.filter(x => x.v), avg = H.mean(l.map(x => x.v)); out.push(`<section class="tp-panel"><h3>Sueño</h3><div class="tp-big"><b>${hours(avg * 60)}</b><span>de media en ${plural(l.length, 'noche', 'noches')}</span></div>${bars(sleep, { unit: 'h', line: 7, lineText: '7 h', format: v => N(Math.round(v * 10) / 10) })}</section>`); }
    if (steps.some(x => x.v)) out.push(`<section class="tp-panel"><h3>Pasos</h3><div class="tp-big"><b>${N0(Math.round((a.stepsNow || 0) / 100) * 100)}</b><span>al día esta semana${a.stepsBefore ? `<br>${signed(Math.round((a.stepsNow / a.stepsBefore - 1) * 100))} % frente a las 4 anteriores` : ''}</span></div>${bars(steps, { unit: 'pasos', line: a.steps28, lineText: 'tu media' })}</section>`);
    if (!out.length) out.push(`<section class="tp-panel"><h3>Sueño y pasos</h3><p class="tp-line"><span>Llegarán solos con el móvil o la pulsera. Mientras, apunta el sueño en Hoy antes de entrenar: ya sirve para buscar patrones.</span></p>${P.demo ? '' : '<button type="button" class="tl-secondary" data-p="demo">Ver cómo quedará, con datos de ejemplo</button>'}</section>`);
    return out.join('');
  }
  const KIND = { steps: 'Pasos', sleep: 'Sueño', rhr: 'Pulso en reposo', hrv: 'HRV', weight: 'Peso', fat: 'Grasa corporal', food: 'Comida', active: 'Kcal activas', total: 'Kcal totales' };
  function paintConnect() {
    const got = Object.entries(doc.sources || {}), url = location.origin + DOOR;
    return `<section class="tp-panel" id="tp-connect"><h3>Conectar tu Android</h3>
      <div class="tp-flow" aria-hidden="true"><span>Pulsera, MyFitnessPal, Libra</span><i></i><span>Health Connect</span><i></i><span>Training</span></div>
      ${got.length ? `<ul class="tp-sources">${got.map(([k, d]) => `<li class="${H.daysBetween(d, today()) > 2 ? 'old' : ''}"><b>${KIND[k] || E(k)}</b><small>${d === today() ? 'hoy' : shortDate(d)}</small></li>`).join('')}</ul>` : ''}
      <ol class="tp-steps"><li><b>Junta todo en Health Connect.</b> Viene en Android 14 y posteriores. En los ajustes de la pulsera, de MyFitnessPal y de Libra, activa Health Connect.</li><li><b>Instala HC Webhook</b> desde Google Play. Lee Health Connect y lo manda aquí.</li><li><b>Pega la dirección y tu llave.</b> En la app, la llave va como cabecera (custom header).</li></ol>
      <div class="tp-copy"><small>Dirección</small><code>${E(url)}</code><button type="button" class="tl-chip" data-p="copy" data-text="${E(url)}">Copiar</button></div>
      ${secret ? `<div class="tp-copy"><small>Cabecera</small><code>Authorization</code><button type="button" class="tl-chip" data-p="copy" data-text="Authorization">Copiar</button></div><div class="tp-copy"><small>Valor</small><code>Bearer ${E(secret)}</code><button type="button" class="tl-chip" data-p="copy" data-text="Bearer ${E(secret)}">Copiar</button></div><p class="tp-small">La llave solo se ve ahora. Si la pierdes, crea otra.</p>` : `<button type="button" class="${keyDate ? 'tl-secondary' : 'tl-primary'}" data-p="key">${keyDate ? 'Crear otra llave' : 'Crear mi llave'}</button>${keyDate ? `<p class="tp-small">Llave creada el ${shortDate(keyDate.slice(0, 10))}. Al crear otra, la anterior deja de valer. <button type="button" class="tl-link" data-p="revoke">Quitarla</button></p>` : ''}`}
      ${doc.last ? `<p class="tp-small">Último envío: ${shortDate(doc.last.at.slice(0, 10))}, ${plural(doc.last.records, 'dato', 'datos')} de ${plural(doc.last.days, 'día', 'días')}.</p>` : ''}
      <h4>Sin pulsera, con archivos</h4><p class="tp-line"><span>Trae el CSV que exportan Libra o MyFitnessPal. Si repites un día, se actualiza.</span></p><label class="tp-file">Elegir CSV<input type="file" id="tp-csv" accept=".csv,text/csv,text/plain" multiple></label>${status ? `<p class="tp-line" role="status"><b>${E(status)}</b></p>` : ''}</section>`;
  }
  function paintHealth() { const a = food(); return `${demoBar()}<div class="tp-grid"><div>${paintFood(a)}</div><div>${paintWeight(a)}${paintMove()}</div></div>${paintConnect()}`; }

  // Invented days, only on screen, to see the page full. They follow his workouts so that one pattern shows.
  function demoDoc() {
    const force = new Map(I.workouts(rows(), null, today()).map(w => [w.fecha, w.force])), days = {}; let seed = 7;
    const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 - 0.5; };
    for (let i = 60; i >= 0; i--) { const d = H.addDays(today(), -i), f = force.get(d) ?? 0, sleep = Math.round(430 + f * 9 + rnd() * 70); days[d] = { sleep: Math.max(300, Math.min(560, sleep)), hrv: Math.round(52 + rnd() * 16), rhr: Math.round(58 + rnd() * 6), energy: Math.max(1, Math.min(5, Math.round(3.4 + f / 5 + rnd() * 2))), steps: Math.round(8200 + rnd() * 6500), weight: Math.round((79 + (60 - i) * 0.018 + rnd() * 0.9) * 10) / 10, ...(i ? { kcal: Math.round(2750 + rnd() * 700), prot: Math.round(152 + rnd() * 50), carb: Math.round(310 + rnd() * 90), lip: Math.round(82 + rnd() * 30) } : { kcal: 1480, prot: 92, carb: 170, lip: 41 }) }; }
    return { ...H.emptyDoc(), days, profile: { age: 30, height: 180, meals: 4 }, goal: { kind: 'bulk', weight: 82, since: null } };
  }

  // ---------- Layers and actions ----------
  const number = id => { const v = parseFloat(String(document.getElementById(id)?.value ?? '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
  function layerNote() {
    const d = doc.days[today()] || {}, field = (id, l, v, mode = 'numeric') => `<label>${l}<input id="tp-n-${id}" inputmode="${mode}" value="${v ?? ''}" autocomplete="off"></label>`;
    ctx.showLayer(`<div class="tl-card plain" role="dialog" aria-label="Apuntar hoy"><h3>Apuntar hoy</h3><div class="tp-form">${field('weight', 'Peso, kg', d.weight ? N(d.weight) : '', 'decimal')}${field('sleep', 'Sueño, horas', d.sleep ? N(Math.round(d.sleep / 6) / 10) : '', 'decimal')}${field('steps', 'Pasos', d.steps)}${field('kcal', 'Kcal', d.kcal)}${field('prot', 'Proteína, g', d.prot)}${field('carb', 'Hidratos, g', d.carb)}${field('lip', 'Grasa, g', d.lip)}</div><p class="tl-note">Rellena solo lo que tengas.</p><button type="button" class="tl-primary" data-p="save-note">Guardar</button><button type="button" class="tl-link center" data-act="close">Cancelar</button></div>`);
  }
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
    status = n ? `${plural(n, 'día guardado', 'días guardados')}${bad ? `, y ${plural(bad, 'archivo', 'archivos')} sin leer` : ''}.` : 'No encuentro en ese archivo una columna de fecha con peso, calorías o pasos.';
    ctx.paint(); document.getElementById('tp-connect')?.scrollIntoView({ block: 'nearest' });
  }
  // Returns true when the tap was for this file.
  async function click(b) {
    const d = b.dataset, f = findings()[+d.n], redraw = () => { ctx.paint(); return true; };
    if (d.p !== 'copy' && d.p !== 'same-gym') status = '';
    switch (d.p) {
      case 'ask': P.asking = true; doc.days[today()] && change({ op: 'days', days: { [today()]: { energy: null } } }); return redraw();
      case 'sleep': { const now = doc.days[today()]?.sleep || H.lastNight(doc, today()).sleep.usual || 450; P.asking = true; change({ op: 'days', days: { [today()]: { sleep: Math.max(120, Math.min(840, now + +d.n)) } } }); return redraw(); }
      case 'energy': { const has = doc.days[today()]?.sleep; P.asking = false; change({ op: 'days', days: { [today()]: { energy: +d.n, ...(has ? {} : { sleep: H.lastNight(doc, today()).sleep.usual || 450 }) } } }); return redraw(); }
      case 'skip-checkin': P.asking = false; write('checkin-hidden', today()); return redraw();
      case 'days': P.days = +d.n; return redraw();
      case 'filter': P.filter = d.n; P.all = false; return redraw();
      case 'all': P.all = !P.all; return redraw();
      case 'outcome': P.outcome = d.n; return redraw();
      case 'range': P.range = +d.n; return redraw();
      case 'demo': P.demo = !P.demo; P.left = null; P.meals = null; memo = {}; return redraw();
      case 'add': ctx.addToday(d.name, d.group); return true;
      case 'fine': change({ op: 'review', key: I.findingKey(f) }); return redraw();
      case 'fix': fix(f, f.fix.reps, f.fix.kg); return redraw();
      case 'fix-hand': layerFix(f); return true;
      case 'save-fix': { const reps = number('tp-f-reps'), kg = number('tp-f-kg'); if (reps === null || kg === null || reps < 1 || kg < 0) return true; fix(P.fixing, reps, kg); ctx.closeLayer(); return redraw(); }
      case 'same-name': await join(b, [[f.name, f.to]], f); return true;
      case 'same-gym': await join(b, f.names.map(n => [n, n.split(' · ').map(x => (x === f.name ? f.to : x)).join(' · ')]), f); return true;
      case 'left': { const a = food(), now = P.left || { ...a.left }; now[d.f] = Math.max(0, Math.round((now[d.f] + +d.n) / 10) * 10); if (d.f === 'kcal') { const s = Math.max(0, now.kcal - now.prot * 4); now.carb = Math.round(s * 0.62 / 4); now.lip = Math.round(s * 0.38 / 9); } P.left = now; return redraw(); }
      case 'meals': P.meals = Math.max(1, Math.min(6, (P.meals || mealsLeft(food())) + +d.n)); return redraw();
      case 'note': layerNote(); return true;
      case 'save-note': { const v = {}; for (const k of ['weight', 'sleep', 'steps', 'kcal', 'prot', 'carb', 'lip']) { const x = number(`tp-n-${k}`); if (x !== null) v[k] = k === 'sleep' ? x * 60 : x; } if (Object.keys(v).length) change({ op: 'days', days: { [today()]: v } }); ctx.closeLayer(); return redraw(); }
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
    load, flush, click, checkin, coach, forecast, paintPatterns, paintHealth, reset: () => { memo = {}; },
    body: id => { P.muscle = P.muscle === id ? null : id; ctx.paint(); },
    file: input => readFiles([...input.files]),
    bodyWeight: () => H.weights(doc, S.bodyWeight), pending: () => queue.length, findings,
    calendar: () => I.calendar(S.filas, today(), Math.max(16, Math.min(40, Math.floor((ctx.width() - 30) / 17))))
  };
}
