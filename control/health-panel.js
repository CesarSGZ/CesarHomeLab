// The Salud side of the app: his day, every metric with its history, and what they say together. It only draws: the numbers come
// from health-insights.js and the document from training-panels.js.
import * as X from './health-insights.js';
import { addDays, daysBetween } from './health-model.js';

const RANGES = [[30, '1 mes'], [182, '6 meses'], [365, '1 año'], [0, 'Todo']], WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], DAYS = ['los lunes', 'los martes', 'los miércoles', 'los jueves', 'los viernes', 'los sábados', 'los domingos'];
const SPORT = { WALKING: 'Caminata', RUNNING: 'Carrera', TREADMILL_RUNNING: 'Cinta', TREADMILL: 'Cinta', BIKING: 'Bici', OUTDOOR_BIKING: 'Bici', STATIONARY_BIKING: 'Bici estática', SPINNING: 'Spinning', WEIGHTLIFTING: 'Pesas', WEIGHTS: 'Pesas', STRENGTH_TRAINING: 'Fuerza', HIKING: 'Senderismo', SWIMMING: 'Natación', ELLIPTICAL: 'Elíptica', HIIT: 'HIIT', YOGA: 'Yoga', SPORT: 'Deporte', WORKOUT: 'Entreno', ACTIVITY: 'Actividad' };
// How each pair reads: before a high and a low, and the change in what comes after.
const WHEN = { steps: ['andas más', 'andar más'], azm: ['te mueves con más intensidad', 'moverte con más intensidad'], gym: ['entrenas', 'entrenar'], bed: ['te duermes más tarde', 'dormirte más tarde'], kcal: ['comes más', 'comer más'], carb: ['comes más hidratos', 'comer más hidratos'], sleep: ['duermes más', 'dormir más'], hrv: ['despiertas con la HRV alta', 'despertar con la HRV alta'],
  vig: ['haces más ejercicio intenso', 'hacer ejercicio intenso'], sed: ['pasas más rato sentado', 'estar sentado'], prot: ['comes más proteína', 'comer más proteína'], lip: ['comes más grasa', 'comer más grasa'], water: ['bebes más agua', 'beber más agua'], deep: ['tienes más sueño profundo', 'dormir profundo'], rem: ['tienes más sueño REM', 'el sueño REM'], wake: ['te despiertas más tarde', 'despertarte más tarde'], nap: ['la siesta es más larga', 'la siesta'], rhr: ['despiertas con el pulso alto', 'despertar con el pulso alto'] };

export function createHealthPanel(ctx) {
  const { S, F, model, E, N, N0, today, shortDate } = ctx, P = { f: null, range: 182, still: false };
  const doc = () => ctx.doc(), once = ctx.once;
  const plural = (n, a, b) => `${N0(n)} ${n === 1 ? a : b}`;
  const gymDays = () => { const out = {}; for (const r of S.filas) { if (model.isWalk(r)) continue; const d = out[r[F.FECHA]] ||= { kg: 0, sets: 0 }; d.sets++; d.kg += model.movedKg(r) || 0; } for (const d of Object.values(out)) d.kg = Math.round(d.kg); return out; };
  const days = () => once('h-days', () => X.joinDays(doc(), { gym: gymDays(), weights: S.bodyWeight || [] }));
  const have = () => once('h-have', () => { const out = {}; for (const f of Object.keys(X.METRICS)) { const l = X.pointsFor(days(), f); if (l.length) out[f] = { n: l.length, from: l[0].day, last: l.at(-1) }; } return out; });
  // These take a moment: they are worked out again only when the data changes.
  const kept = {}, slow = (k, make) => { const d = doc(), stamp = `${today()}|${d.received}|${S.filas.length}|${S.bodyWeight?.length}|${JSON.stringify([d.goal, d.profile, d.marks, d.days[today()]])}`; if (kept[k]?.stamp !== stamp) kept[k] = { stamp, value: make() }; return kept[k].value; };
  const hm = m => { const t = Math.round(m), h = Math.floor(t / 60); return h ? `${h} h${t % 60 ? ` ${String(t % 60).padStart(2, '0')}` : ''}` : `${t} min`; };
  const clock = m => { const t = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const round = (m, v) => Math.round(v * 10 ** (m.digits || 0)) / 10 ** (m.digits || 0);
  const show = (f, v, unit = true) => { const m = X.METRICS[f]; if (m.kind === 'time') return hm(v); if (m.kind === 'clock') return clock(v); const x = round(m, v); return `${m.signed && x > 0 ? '+' : ''}${N(x)}${unit && m.unit ? ` ${m.unit}` : ''}`; };
  const gap = (f, v) => { const m = X.METRICS[f], a = Math.abs(v); return m.kind ? hm(a) : `${N(round(m, a))}${m.unit ? ` ${m.unit}` : ''}`; };
  const long = d => { const [y, m, a] = d.split('-').map(Number); return `${a} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1]} ${y}`; };
  const month = d => { const [y, m] = d.split('-').map(Number); return `${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1]} ${String(y).slice(2)}`; };
  const wide = () => Math.max(250, Math.min(700, ctx.inner()));

  // ---------- Small drawings ----------
  function spark(f, back = 14) {
    const end = today(), l = X.pointsFor(days(), f, addDays(end, 1 - back), end); if (l.length < 2) return '<span class="hp-nospark"></span>';
    const v = l.map(p => p.v), m = X.METRICS[f], lo = m.sum ? 0 : Math.min(...v), hi = Math.max(...v), W = 100, H = 30, Xp = d => daysBetween(addDays(end, 1 - back), d) / (back - 1) * (W - 6) + 3, Y = x => H - 3 - (x - lo) / (hi - lo || 1) * (H - 7);
    if (m.sum) { const bw = Math.min(6, (W - 6) / back - 1.6); return `<svg class="hp-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${l.map(p => `<rect class="${p.day === end ? 'now' : ''}" x="${(Xp(p.day) - bw / 2).toFixed(1)}" y="${Math.min(H - 2, Y(p.v)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, H - Y(p.v)).toFixed(1)}" rx="1.4"/>`).join('')}</svg>`; }
    return `<svg class="hp-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${l.map((p, i) => `${i ? 'L' : 'M'}${Xp(p.day).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('')}"/><circle cx="${Xp(l.at(-1).day).toFixed(1)}" cy="${Y(l.at(-1).v).toFixed(1)}" r="3"/></svg>`;
  }
  function steps(lo, hi, m) { const base = m.kind === 'time' ? [5, 10, 15, 30, 60, 120, 240] : m.kind === 'clock' ? [15, 30, 60, 120, 180] : [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]; return base.find(s => (hi - lo) / s <= 4) || base.at(-1); }
  const axis = (f, v) => { const m = X.METRICS[f]; return m.kind === 'time' ? (v % 60 || !v ? (v < 60 ? `${v} min` : hm(v).replace(' h ', ':')) : `${v / 60} h`) : m.kind === 'clock' ? clock(v) : v >= 10000 ? `${N(v / 1000)} mil` : N(round({ digits: 1 }, v)); };
  function chart(f, h) {
    const m = X.METRICS[f], l = h.list, w = wide(), H = 210, L = 46, R = 8, T = 12, B = 24, v = l.filter(p => p.v !== null).map(p => p.v), u = h.avg, bars = m.sum;
    let lo = bars ? 0 : Math.min(...v), hi = Math.max(...v); const st = steps(lo, bars ? hi : hi + m.min, m); if (!bars) { lo = Math.floor((lo - m.min / 2) / st) * st; hi = Math.ceil((hi + m.min / 2) / st) * st; } else hi *= 1.04;
    const n = l.length, bw = (w - L - R) / n, Xc = i => L + (i + .5) * bw, Y = x => H - B - (x - lo) / (hi - lo || 1) * (H - T - B), grid = [];
    for (let k = Math.ceil(lo / st) * st; k <= hi + 1e-9; k += st) grid.push(`<line x1="${L}" x2="${w - R}" y1="${Y(k).toFixed(1)}" y2="${Y(k).toFixed(1)}"/><text x="${L - 6}" y="${(Y(k) + 4).toFixed(1)}" text-anchor="end">${axis(f, Math.round(k * 10) / 10)}</text>`);
    const label = p => (h.by === 'month' ? month(p.day) : h.by === 'week' ? `Semana del ${shortDate(p.day)}` : shortDate(p.day)), short = p => (h.by === 'month' ? month(p.day) : shortDate(p.day)), every = Math.max(1, Math.ceil(n / Math.floor((w - L) / 76))), ticks = l.map((p, i) => ((n - 1 - i) % every || i < every / 2 - 1 ? '' : `<text x="${Math.min(w - R - 20, Math.max(L + 18, Xc(i))).toFixed(1)}" y="${H - 5}" text-anchor="middle">${short(p)}</text>`)).join('');
    const tip = p => `<title>${label(p)}: ${show(f, p.v)}${h.by === 'day' ? '' : ' de media'}</title>`;
    let path = '', open = false; if (!bars) l.forEach((p, i) => { if (p.v === null) { open = false; return; } path += `${open ? 'L' : 'M'}${Xc(i).toFixed(1)} ${Y(p.v).toFixed(1)}`; open = true; });
    const body = bars ? l.map((p, i) => (p.v === null ? '' : `<rect class="${p.v >= u ? 'over' : ''}" x="${(L + i * bw + Math.min(2, bw * .15)).toFixed(1)}" y="${Y(p.v).toFixed(1)}" width="${Math.max(1, bw - Math.min(4, bw * .3)).toFixed(1)}" height="${Math.max(1, H - B - Y(p.v)).toFixed(1)}" rx="${Math.min(4, bw / 4).toFixed(1)}">${tip(p)}</rect>`)).join('') : `<path d="${path}"/>${l.map((p, i) => (p.v === null ? '' : `<circle cx="${Xc(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${n > 40 ? 2.4 : 3.6}">${tip(p)}</circle>`)).join('')}`;
    return `<svg class="hp-chart" viewBox="0 0 ${w} ${H}" role="img" aria-label="${E(m.name)}: media ${show(f, u)}">${grid.join('')}${ticks}${body}<line class="mean" x1="${L}" x2="${w - R}" y1="${Y(u).toFixed(1)}" y2="${Y(u).toFixed(1)}"/></svg>`;
  }
  // Half a year (a whole one on a wide screen) of squares: darker, more.
  function squares(f) {
    const end = X.wholeDay(f, today()), w = wide(), weeks = w > 520 ? 52 : 26, mon = addDays(end, -((new Date(`${end}T12:00:00Z`).getUTCDay() + 6) % 7)), start = addDays(mon, -7 * (weeks - 1)), l = X.pointsFor(days(), f, start, end), v = l.map(p => p.v).sort((a, b) => a - b); if (v.length < 21) return '';
    const cut = [.2, .4, .6, .8].map(q => v[Math.floor(q * v.length)]), at = new Map(l.map(p => [p.day, p.v])), c = (w - 16) / weeks, out = [];
    for (let i = 0; i < weeks; i++) for (let k = 0; k < 7; k++) { const d = addDays(start, i * 7 + k); if (d > end) continue; const x = at.get(d); out.push(`<rect class="${x === undefined ? 'no' : `h${cut.filter(q => x >= q).length}`}" x="${(16 + i * c).toFixed(1)}" y="${(k * c).toFixed(1)}" width="${(c - 2).toFixed(1)}" height="${(c - 2).toFixed(1)}" rx="2.5"><title>${long(d)}: ${x === undefined ? 'sin dato' : show(f, x)}</title></rect>`); }
    let seen = ''; const names = Array.from({ length: weeks }, (_, i) => addDays(start, i * 7)).map((d, i) => { const m = d.slice(0, 7); if (m === seen || i > weeks - 3 || (i && +d.slice(8) > 7)) return ''; seen = m; return i ? `<text x="${(16 + i * c).toFixed(1)}" y="${(7 * c + 14).toFixed(1)}">${month(d).slice(0, 3)}</text>` : ''; }).join('');
    return `<h4>Día a día</h4><svg class="hp-squares" viewBox="0 -4 ${w} ${(7 * c + 22).toFixed(0)}" role="img" aria-label="Cada cuadro es un día">${[0, 2, 4, 6].map(k => `<text x="0" y="${(k * c + c / 2 + 4).toFixed(1)}">${WEEK[k]}</text>`).join('')}${out.join('')}${names}</svg><p class="hp-ramp"><span>Menos</span>${[0, 1, 2, 3, 4].map(i => `<i class="h${i}"></i>`).join('')}<span>Más</span></p>`;
  }
  function week(f) {
    const l = X.weekdays(days(), f, today()); if (!l || X.METRICS[f].kind === 'clock' || f === 'temp') return '';
    const m = X.METRICS[f], lo = m.sum ? 0 : Math.min(...l) - m.min, hi = Math.max(...l), top = l.indexOf(hi), low = l.indexOf(Math.min(...l)); if (hi - l[low] < m.min) return '';
    return `<h4>Tu semana tipo</h4><div class="hp-week" role="img" aria-label="Lo normal cada día de la semana">${l.map((v, i) => `<div class="${i === top ? 'top' : ''}"><i style="height:${Math.max(4, (v - lo) / (hi - lo) * 74).toFixed(0)}px"></i><b>${WEEK[i]}</b></div>`).join('')}</div><p class="tp-small">Más ${DAYS[top]}, ${show(f, hi)}. Menos ${DAYS[low]}, ${show(f, l[low])}. Lo normal de los últimos seis meses.</p>`;
  }

  const coach = ctx.createCoachPanel({ ...ctx, days, slow, show, gap, clock, hm, long, month });

  // ---------- Tu día ----------
  const HEAD = ['steps', 'dist', 'azm', 'active', 'total', 'floors', 'sed', 'rhr', 'hrv', 'hravg', 'vo2', 'spo2', 'resp', 'temp', 'nap', 'weight', 'kcal', 'prot', 'water'];
  function rings() {
    const d = days(), t = today(), night = d[t] || {}, ready = ctx.readiness(), st = X.usual(d, 'steps', t), sl = X.usual(d, 'sleep', t), aim = Math.max(3000, Math.round((st.v || 8000) / 500) * 500), linked = ctx.google()?.connected;
    const dial = (cls, share, big, small, name, note) => `<li class="${cls}">${ctx.ring(share, `<b>${big}</b><small>${small}</small>`, `${name}: ${big} ${small}`, 104)}<strong>${name}</strong><span>${note}</span></li>`, wait = (cls, name, note) => dial(`${cls} off`, 0, '·', '', name, note);
    const none = linked ? 'Tras dormir con la pulsera' : 'Sin pulsera conectada';
    return `<section class="hp-rings"><ul>${night.sleep ? dial('sleep', night.sleep / 480, hm(night.sleep).replace(/ h /, 'h').replace(/ h$/, ' h'), 'de 8 h', 'Sueño', sl.v ? `Sueles dormir ${hm(sl.v)}` : 'Aprendiendo lo tuyo') : wait('sleep', 'Sueño', none)}
      ${ready ? dial('ready', ready.score / 100, ready.score, 'de 100', 'Recuperación', ready.score < 45 ? 'Hoy, con calma' : ready.score < 62 ? 'Llegas justo' : ready.score < 78 ? 'Llegas bien' : 'Llegas muy bien') : wait('ready', 'Recuperación', none)}
      ${night.steps === undefined ? wait('move', 'Movimiento', linked ? 'Hoy aún sin pasos' : 'Sin datos todavía') : dial('move', (night.steps || 0) / aim, N0(night.steps || 0), 'pasos', 'Movimiento', st.v ? `Tu día normal: ${N0(Math.round(st.v / 100) * 100)}` : `De ${N0(aim)}`)}</ul></section>`;
  }
  function gym() {
    const g = ctx.gym(); if (!g) return '';
    return `<button type="button" class="hp-gym" data-tab="hoy"><span><small>${g.done ? 'Hoy en el gimnasio' : 'Te toca'}</small><b>${E(g.name)}</b><em>${g.done ? `${plural(g.sets, 'serie hecha', 'series hechas')}` : E(g.text)}</em></span><strong>${g.done ? 'Ver' : 'Entrenar'}</strong></button>`;
  }
  function tiles() {
    const d = days(), t = today(), got = have(), l = HEAD.filter(f => got[f] && (d[t]?.[f] !== undefined || daysBetween(got[f].last.day, t) <= (f === 'weight' || f === 'vo2' ? 14 : 1)));
    if (!l.length) return '';
    return `<section class="tp-panel"><h3>Tus números</h3><div class="hp-tiles">${l.map(f => { const m = X.METRICS[f], v = d[t]?.[f], last = v === undefined ? got[f].last : { day: t, v }, u = X.usual(d, f, last.day), diff = u.v === null ? null : last.v - u.v, far = diff !== null && Math.abs(diff) >= Math.max(m.min, u.spread), fresh = last.day === t;
      const note = diff === null ? (f === 'weight' ? 'Último peso' : 'Aprendiendo lo tuyo') : m.sum && fresh ? `Normal: ${show(f, u.v, false)}` : far ? `${gap(f, diff)} ${diff > 0 ? 'más' : 'menos'} de lo tuyo` : 'Normal en ti';
      return `<button type="button" data-hp="metric" data-n="${f}" class="g-${m.group}"><small>${m.short || m.name}${fresh ? '' : `, ${last.day === addDays(t, -1) ? 'ayer' : shortDate(last.day)}`}</small><b>${show(f, last.v)}</b>${spark(f)}<em class="${far && !(m.sum && fresh) && m.good ? (Math.sign(diff) === m.good ? 'up' : 'down') : ''}">${note}</em></button>`; }).join('')}</div></section>`;
  }
  function pulseDay() {
    const h = doc().hours || {}, day = [today(), addDays(today(), -1)].find(x => h[x]?.filter(v => v !== null).length >= 3); if (!day) return '';
    const l = h[day], good = l.filter(v => v !== null), w = wide(), H = 150, lo = Math.floor((Math.min(...good) - 3) / 10) * 10, hi = Math.ceil((Math.max(...good) + 3) / 10) * 10, x = i => 34 + i / 23 * (w - 44), y = v => H - 24 - (v - lo) / (hi - lo) * (H - 34), st = hi - lo > 60 ? 20 : 10, grid = []; for (let k = lo; k <= hi; k += st) grid.push(`<line x1="34" x2="${w - 8}" y1="${y(k)}" y2="${y(k)}"/><text x="28" y="${y(k) + 4}" text-anchor="end">${k}</text>`);
    let path = '', on = false; l.forEach((v, i) => { if (v === null) { on = false; return; } path += `${on ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; on = true; });
    const d = days()[day] || {};
    return `<section class="tp-panel"><h3>Tu pulso ${day === today() ? 'hoy' : 'ayer'}</h3><svg class="hp-chart heart" viewBox="0 0 ${w} ${H}" role="img" aria-label="Pulso medio de cada hora">${grid.join('')}${[0, 6, 12, 18, 23].map(i => `<text x="${x(i)}" y="${H - 5}" text-anchor="${i === 23 ? 'end' : 'middle'}">${i} h</text>`).join('')}<path d="${path}"/>${l.map((v, i) => (v === null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"><title>${i}:00, ${v} ppm</title></circle>`)).join('')}</svg><p class="tp-small">Media de cada hora, en pulsaciones por minuto.${d.hrmin ? ` Del día: ${d.hrmin} la más baja y ${d.hrmax} la más alta.` : ''}</p></section>`;
  }
  const sport = m => SPORT[m.kind] || (m.name ? m.name : m.kind ? m.kind.charAt(0) + m.kind.slice(1).toLowerCase().replaceAll('_', ' ') : 'Actividad');
  function moves() {
    const l = Object.entries(doc().moves || {}).filter(([d]) => d > addDays(today(), -8)).sort((a, b) => (a[0] < b[0] ? 1 : -1)).flatMap(([d, x]) => x.map(m => ({ d, ...m })).reverse()).slice(0, 6); if (!l.length) return '';
    return `<section class="tp-panel"><h3>Lo que has hecho</h3><ul class="tp-vitals">${l.map(m => `<li><span>${E(sport(m))}<small>${m.d === today() ? 'Hoy' : m.d === addDays(today(), -1) ? 'Ayer' : shortDate(m.d)}, ${clock(m.at)}${[m.km ? `${N(m.km)} km` : '', m.hr ? `${m.hr} ppm de media` : '', m.kcal ? `${N0(m.kcal)} kcal` : ''].filter(Boolean).map(x => `, ${x}`).join('')}</small></span><b>${hm(m.min)}</b></li>`).join('')}</ul></section>`;
  }
  function past() {
    const g = ctx.google(); if (!g?.connected || !g.past || g.past.done || g.error) return '';
    return `<section class="hp-past" role="status"><b>Trayendo tu histórico de Google</b><div><i style="width:${Math.max(3, Math.round((g.past.share || 0) * 100))}%"></i></div><small>Solo pasa una vez. Puedes seguir usando la app.</small></section>`;
  }
  function paintDay() {
    const odd = coach.strain(), news = coach.ofToday(), top = [...(odd ? [odd] : []), ...notes()].filter(n => n.kind !== 'year').filter((n, i, l) => l.findIndex(o => o.f === n.f) === i).slice(0, 3), body = `${ctx.paintNight()}${pulseDay()}${ctx.paintPulse()}`;
    return `${rings()}${past()}${gym()}<div class="tp-grid"><div>${coach.paintWay()}${ctx.google()?.connected ? '' : ctx.paintGoogle()}${top.length ? `<section class="tp-panel"><h3>Lo que veo</h3><ul class="hp-notes">${top.map(card).join('')}</ul><button type="button" class="tl-link" data-tab="analisis">Ver todo el análisis</button></section>` : ''}${news ? `<section class="tp-panel"><h3>¿Lo sabías?</h3><ul class="hp-notes">${card(news)}</ul></section>` : ''}${tiles()}${body ? moves() : ''}</div><div>${body || moves()}</div></div>`;
  }

  // ---------- Métricas ----------
  function detail(f) {
    const m = X.METRICS[f], got = have()[f], h = X.history(days(), f, P.range, today()), diff = h.prev === null || h.avg === null ? null : h.avg - h.prev, far = diff !== null && Math.abs(diff) >= m.min, period = { 30: 'el mes anterior', 182: 'los seis meses anteriores', 365: 'el año anterior' }[P.range];
    const range = `<div class="tp-seg wide" role="group" aria-label="Periodo">${RANGES.map(([n, l]) => `<button type="button" data-hp="range" data-n="${n}" aria-pressed="${P.range === n}">${l}</button>`).join('')}</div>`;
    return `<section class="tp-panel hp-detail g-${m.group}" id="hp-detail">${X.GROUPS[m.group] === m.name ? '' : `<small class="hp-group">${X.GROUPS[m.group]}</small>`}<h3>${m.name}</h3>${range}
      ${h.n < 2 ? '<p class="tp-line"><span>Pocos datos en este periodo todavía.</span></p>' : `<div class="tp-big"><b>${show(f, h.avg)}</b><span>${m.sparse ? 'de media por entreno' : 'de media'}${diff === null ? '' : `<br>${far ? `${gap(f, diff)} ${diff > 0 ? (m.kind === 'clock' ? 'más tarde' : 'más') : m.kind === 'clock' ? 'más pronto' : 'menos'} que ${period}` : `Igual que ${period}`}`}</span></div>${chart(f, h)}
      <ul class="tp-trio"><li><b>${show(f, h.top.v)}</b>${m.kind === 'clock' ? 'lo más tarde' : 'lo más alto'}, ${long(h.top.day)}</li><li><b>${show(f, h.low.v)}</b>${m.kind === 'clock' ? 'lo más pronto' : 'lo más bajo'}, ${long(h.low.day)}</li></ul>${h.by === 'day' ? '' : `<p class="tp-small">Cada ${m.sum ? 'barra' : 'punto'} es la media de ${h.by === 'week' ? 'una semana' : 'un mes'}. La línea de puntos es tu media.</p>`}${week(f)}${squares(f)}`}
      <p class="tp-small">${plural(got.n, 'día guardado', 'días guardados')}, desde el ${long(got.from)}.</p></section>`;
  }
  function paintMetrics() {
    const got = have(), all = Object.keys(X.METRICS), f = got[P.f] ? P.f : got.steps ? 'steps' : Object.keys(got)[0], missing = all.filter(x => !got[x]);
    if (!f) return ctx.google()?.connected ? '<section class="tp-panel"><h3>Aún no hay datos</h3><p class="tp-line"><span>Aparecerán aquí en cuanto Google Health los tenga.</span></p></section>' : ctx.paintGoogle();
    const total = Object.values(got).reduce((t, g) => t + g.n, 0), since = Object.values(got).map(g => g.from).sort()[0], filled = Object.keys(days()).length;
    return `${past()}<div class="tp-grid hp-metrics"><div>${detail(f)}</div><div><section class="tp-panel"><h3>Todo lo guardado</h3><div class="tp-big"><b>${N0(total)}</b><span>datos en ${plural(filled, 'día', 'días')},<br>desde el ${long(since)}</span></div>
      ${Object.entries(X.GROUPS).map(([g, name]) => { const l = all.filter(x => got[x] && X.METRICS[x].group === g); return l.length ? `<h4>${name}</h4><ul class="hp-list g-${g}">${l.map(x => `<li><button type="button" data-hp="metric" data-n="${x}" aria-pressed="${x === f}"><span>${X.METRICS[x].name}<small>${plural(got[x].n, 'día', 'días')}</small></span>${spark(x, 30)}<b>${show(x, got[x].last.v)}</b></button></li>`).join('')}</ul>` : ''; }).join('')}
      ${missing.length ? `<details class="tp-more"><summary>${plural(missing.length, 'métrica', 'métricas')} sin datos todavía</summary><p class="tp-small">${missing.map(x => X.METRICS[x].name).join(', ')}. Saldrán solas en cuanto llegue el primer dato.</p></details>` : ''}
      ${window.Android ? '' : '<div class="tp-acts"><button type="button" class="tl-secondary" data-hp="csv">Descargar todo en CSV</button></div>'}</section></div></div>`;
  }

  // ---------- Análisis ----------
  const trends = () => slow('trends', () => X.trends(days(), today())), links = () => slow('links', () => X.links(days(), today())), extra = () => slow('extra', () => X.links(days(), today(), 365, X.EXTRA));
  function notes() {
    return once('h-notes', () => {
      const out = [], d = days(), name = f => X.METRICS[f].name;
      for (const a of X.alerts(d, today())) out.push({ f: a.f, tone: a.bad ? 'down' : 'up', title: `${name(a.f)}: ${show(a.f, a.v)}`, text: `Esta noche, ${gap(a.f, a.diff)} ${a.diff > 0 ? 'por encima' : 'por debajo'} de lo normal en ti.${a.bad && ['rhr', 'hrv', 'temp', 'resp'].includes(a.f) ? ' Suele pasar con cansancio, alcohol, una cena tardía o si estás incubando algo.' : ''}` });
      for (const r of X.records(d, today())) out.push({ f: r.f, tone: 'up', title: `Récord: ${show(r.f, r.v)}`, text: `${name(r.f)}, ${r.day === addDays(today(), -1) ? 'ayer' : `el ${shortDate(r.day)}`}. Tu máximo desde ${month(r.since)}.` });
      const seen = new Set();
      for (const t of trends()) { const m = X.METRICS[t.f], key = `${{ dist: 'steps', active: 'steps', total: 'steps', mod: 'azm', vig: 'azm', gymsets: 'gymkg', hrvdeep: 'hrv' }[t.f] || t.f}|${t.kind}`; if (seen.has(key)) continue; seen.add(key);
        out.push({ f: t.f, kind: t.kind, tone: t.tone > 0 ? 'up' : t.tone < 0 ? 'down' : '', title: `${name(t.f)}: ${gap(t.f, t.diff)} ${m.kind === 'clock' ? (t.diff > 0 ? 'más tarde' : 'más pronto') : t.diff > 0 ? 'más' : 'menos'}`, text: `${show(t.f, t.now)} de media ${m.sparse ? 'por entreno ' : ''}en las últimas 4 semanas, frente a ${show(t.f, t.then)} ${t.kind === 'year' ? 'hace un año' : 'en las 4 anteriores'}.` }); }
      return out;
    });
  }
  const card = n => `<li class="${n.tone}"><button type="button" data-hp="metric" data-n="${n.f}"><i aria-hidden="true"></i><span><b>${E(n.title)}</b><small>${E(n.text)}</small></span></button></li>`;
  const pair = l => { const m = X.METRICS[l.y], more = m.kind === 'clock' ? (l.diff > 0 ? 'más tarde' : 'más pronto') : l.diff > 0 ? 'más' : 'menos', night = ['sleep', 'deep', 'rem', 'awake', 'hrv', 'rhr', 'resp', 'temp'].includes(l.y); return { title: `Cuando ${WHEN[l.x][0]}`, text: `${m.short || m.name}: ${gap(l.y, l.diff)} ${more}${l.y === 'weight' ? (l.lag ? ' a la mañana siguiente' : ' esa mañana') : night ? ' esa noche' : l.lag === 1 ? ' al día siguiente' : ' ese día'}` }; };
  const pairName = l => { const x = WHEN[l.x][1]; return `${x.charAt(0).toUpperCase()}${x.slice(1)} y ${(X.METRICS[l.y].short || X.METRICS[l.y].name).replace(/^(?!HRV|VO)./, c => c.toLowerCase())}${l.lag && ['steps', 'kcal'].includes(l.y) ? ' del día siguiente' : ''}`; };
  function paintAnalysis() {
    const n = notes(), l = links(), order = { claro: 0, apunta: 1 }, found = [...l.filter(x => x.level in order), ...extra().filter(x => x.level === 'claro').slice(0, 4)].sort((a, b) => order[a.level] - order[b.level] || a.p - b.p), none = l.filter(x => x.level === 'nada'), waiting = l.filter(x => x.level === 'faltan').sort((a, b) => b.least - a.least), pack = (title, list, empty) => (list.length || empty ? `<h4>${title}</h4>${list.length ? `<ul class="hp-notes">${list.slice(0, P.still ? 40 : 6).map(card).join('')}</ul>` : `<p class="tp-small">${empty}</p>`}` : '');
    const now = n.filter(x => !x.kind), monthly = n.filter(x => x.kind === 'month'), yearly = n.filter(x => x.kind === 'year');
    return `<div class="tp-grid"><div>${coach.paintFindings(card)}${coach.paintNext()}<section class="tp-panel"><h3>Qué está cambiando</h3>${pack('Ahora mismo', now)}${pack('En el último mes', monthly, 'Nada se ha movido lo bastante como para contarlo.')}${pack('Frente a hace un año', yearly)}${yearly.length ? '<p class="tp-small">Si entonces medías con otro aparato, parte de la diferencia puede ser esa.</p>' : ''}${!P.still && Math.max(monthly.length, yearly.length) > 6 ? '<button type="button" class="tl-link" data-hp="still">Ver todos los cambios</button>' : ''}</section></div>
      <div>${coach.paintHeart()}${coach.paintSleep()}<section class="tp-panel"><h3>Qué va con qué</h3><p class="tp-small">Cruzo ${N0(X.LINKS.length + X.EXTRA.length)} parejas de métricas, gimnasio incluido, comparando cada día con los de alrededor y con los de su mismo día de la semana.</p>
      ${found.map(x => { const t = pair(x); return `<article class="tp-pattern ${x.level}"><h4>${t.title}<span class="tp-pill ${x.level === 'claro' ? 'up' : ''}">${x.level === 'claro' ? 'Patrón claro' : 'Apunta a algo'}</span></h4><p class="tp-line"><b>${E(t.text)}</b><span>Comparando ${x.high} días contra ${x.low}.${x.phone ? ' Ojo: casi todos los contó el móvil. Si lo dejas en la taquilla, esos pasos faltan.' : ''}</span></p></article>`; }).join('') || `<p class="tp-line"><b>Todavía sin conclusiones</b><span>${none.length ? 'Lo que he podido comparar no muestra diferencias claras.' : 'Hacen falta unas semanas con la pulsera.'}</span></p>`}
      ${found.length ? '<p class="tp-small">Van juntas, pero eso no demuestra que una cause la otra. Sirve para saber qué probar.</p>' : ''}
      ${none.length ? `<details class="tp-more"><summary>Comparado, sin diferencia clara: ${none.length}</summary><ul class="tp-none">${none.map(x => `<li><span>${E(pairName(x))}<small>${x.n} días</small></span><b>${x.diff > 0 ? '+' : '−'}${gap(x.y, x.diff)}</b></li>`).join('')}</ul></details>` : ''}
      ${waiting.length ? `<h4>Esperando datos</h4><ul class="tp-wait">${waiting.slice(0, P.still ? 40 : 6).map(x => `<li><span>${E(pairName(x))}</span><div><i style="width:${Math.min(100, x.least / X.SIDE * 100).toFixed(0)}%"></i></div><b>${x.least} de ${X.SIDE}</b></li>`).join('')}</ul><p class="tp-small">Necesito ${X.SIDE} días de cada tipo para comparar. Son unas 4 o 5 semanas de pulsera. Con el gimnasio, además, tienes que haber entrenado y descansado en el mismo día de la semana alguna vez.</p>` : ''}</section></div></div>`;
  }

  function click(b) {
    const d = b.dataset, redraw = () => { ctx.paint(); return true; };
    if (d.hp === 'range') { P.range = +d.n; return redraw(); }
    if (d.hp === 'still') { P.still = true; return redraw(); }
    if (d.hp === 'metric') { P.f = d.n; S.tab = 'metricas'; redraw(); document.getElementById('training-app')?.scrollIntoView({ block: 'start' }); return true; }
    if (d.hp === 'csv') { const url = URL.createObjectURL(new Blob(['\ufeff' + X.toCsv(days())], { type: 'text/csv' })), a = document.createElement('a'); a.href = url; a.download = `salud-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); return true; }
    return false;
  }
  return { coach, paintDay, paintMetrics, paintAnalysis, click };
}
