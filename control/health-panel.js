// The Salud side of the app: his day, every metric with its history, and what they say together. It only draws: the numbers come
// from health-insights.js and the document from training-panels.js.
import * as X from './health-insights.js';
import * as Y from './health-days.js';
import * as K from './training-context.js';
import { addDays, daysBetween } from './health-model.js';

const RANGES = [[7, '7 días'], [30, '1 mes'], [182, '6 meses'], [365, '1 año'], [0, 'Todo']], WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], DAYS = ['los lunes', 'los martes', 'los miércoles', 'los jueves', 'los viernes', 'los sábados', 'los domingos'];
const BY = { day: 'Días', week: 'Semanas', month: 'Meses' }, WEEKDAY = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SPORT = { WALKING: 'Caminata', RUNNING: 'Carrera', TREADMILL_RUNNING: 'Cinta', TREADMILL: 'Cinta', BIKING: 'Bici', OUTDOOR_BIKING: 'Bici', STATIONARY_BIKING: 'Bici estática', SPINNING: 'Spinning', WEIGHTLIFTING: 'Pesas', WEIGHTS: 'Pesas', STRENGTH_TRAINING: 'Fuerza', HIKING: 'Senderismo', SWIMMING: 'Natación', ELLIPTICAL: 'Elíptica', HIIT: 'HIIT', YOGA: 'Yoga', SPORT: 'Deporte', WORKOUT: 'Entreno', ACTIVITY: 'Actividad' };
// How each pair reads: before a high and a low, and the change in what comes after.
const WHEN = { steps: ['andas más', 'andar más'], azm: ['te mueves con más intensidad', 'moverte con más intensidad'], gym: ['entrenas', 'entrenar'], bed: ['te duermes más tarde', 'dormirte más tarde'], kcal: ['comes más', 'comer más'], carb: ['comes más hidratos', 'comer más hidratos'], sleep: ['duermes más', 'dormir más'], hrv: ['despiertas con la HRV alta', 'despertar con la HRV alta'],
  vig: ['haces más ejercicio intenso', 'hacer ejercicio intenso'], sed: ['pasas más rato sentado', 'estar sentado'], prot: ['comes más proteína', 'comer más proteína'], lip: ['comes más grasa', 'comer más grasa'], water: ['bebes más agua', 'beber más agua'], deep: ['tienes más sueño profundo', 'dormir profundo'], rem: ['tienes más sueño REM', 'el sueño REM'], wake: ['te despiertas más tarde', 'despertarte más tarde'], nap: ['la siesta es más larga', 'la siesta'], rhr: ['despiertas con el pulso alto', 'despertar con el pulso alto'] };

export function createHealthPanel(ctx) {
  const { S, F, model, E, N, N0, today, shortDate } = ctx, P = { f: null, range: 182, still: false, by: null, until: null, zoom: null, pick: null };
  const doc = () => ctx.doc(), once = ctx.once;
  const plural = (n, a, b) => `${N0(n)} ${n === 1 ? a : b}`;
  const gymDays = () => { const out = {}; for (const r of S.filas) { if (model.isWalk(r)) continue; const d = out[r[F.FECHA]] ||= { kg: 0, sets: 0 }; d.sets++; d.kg += model.movedKg(r) || 0; } for (const d of Object.values(out)) d.kg = Math.round(d.kg); return out; };
  const days = () => once('h-days', () => X.joinDays(doc(), { gym: gymDays(), weights: S.bodyWeight || [] }));
  const have = () => once('h-have', () => { const out = {}; for (const f of Object.keys(X.METRICS)) { const l = X.pointsFor(days(), f); if (l.length) out[f] = { n: l.length, from: l[0].day, last: l.at(-1) }; } return out; });
  // These take a moment: they are worked out again only when the data changes.
  const kept = {}, slow = (k, make) => { const d = doc(), stamp = `${today()}|${d.received}|${S.filas.length}|${S.bodyWeight?.length}|${JSON.stringify([d.goal, d.profile, d.marks, d.sessions, d.days[today()]])}`; if (kept[k]?.stamp !== stamp) kept[k] = { stamp, value: make() }; return kept[k].value; };
  const hm = m => { const t = Math.round(m), h = Math.floor(t / 60); return h ? `${h} h${t % 60 ? ` ${String(t % 60).padStart(2, '0')}` : ''}` : `${t} min`; };
  const clock = m => { const t = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const round = (m, v) => Math.round(v * 10 ** (m.digits || 0)) / 10 ** (m.digits || 0);
  const show = (f, v, unit = true) => { const m = X.METRICS[f]; if (m.kind === 'time') return hm(v); if (m.kind === 'clock') return clock(v); const x = round(m, v); return `${m.signed && x > 0 ? '+' : ''}${N(x)}${unit && m.unit ? ` ${m.unit}` : ''}`; };
  const gap = (f, v) => { const m = X.METRICS[f], a = Math.abs(v); return m.kind ? hm(a) : `${N(round(m, a))}${m.unit ? ` ${m.unit}` : ''}`; };
  const long = d => { const [y, m, a] = d.split('-').map(Number); return `${a} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1]} ${y}`; };
  const month = d => { const [y, m] = d.split('-').map(Number); return `${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m - 1]} ${String(y).slice(2)}`; };
  const wide = () => Math.max(250, Math.min(700, ctx.inner()));

  const night = f => ['sleep', 'deep', 'rem', 'awake', 'bed', 'wake', 'nap', 'hrv', 'hrvdeep', 'rhr', 'resp', 'spo2', 'spo2min', 'temp'].includes(f);
  const training = () => slow('training', () => Y.trainingDays(S.filas));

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
    const m = X.METRICS[f], l = h.list, w = wide(), H = 210, L = 46, R = 8, T = 12, B = 24, v = l.filter(p => p.v !== null).map(p => p.v), u = h.avg, staged = f === 'sleep', bars = m.sum || staged;
    let lo = bars ? 0 : Math.min(...v), hi = Math.max(...v); const st = steps(lo, bars ? hi : hi + m.min, m); if (!bars) { lo = Math.floor((lo - m.min / 2) / st) * st; hi = Math.ceil((hi + m.min / 2) / st) * st; } else hi *= 1.04;
    const n = l.length, bw = (w - L - R) / n, Xc = i => L + (i + .5) * bw, Y = x => H - B - (x - lo) / (hi - lo || 1) * (H - T - B), grid = [];
    for (let k = Math.ceil(lo / st) * st; k <= hi + 1e-9; k += st) grid.push(`<line x1="${L}" x2="${w - R}" y1="${Y(k).toFixed(1)}" y2="${Y(k).toFixed(1)}"/><text x="${L - 6}" y="${(Y(k) + 4).toFixed(1)}" text-anchor="end">${axis(f, Math.round(k * 10) / 10)}</text>`);
    const label = p => (h.by === 'month' ? month(p.day) : h.by === 'week' ? `Semana del ${shortDate(p.day)}` : shortDate(p.day)), short = p => (h.by === 'month' ? month(p.day) : shortDate(p.day)), every = Math.max(1, Math.ceil(n / Math.floor((w - L) / 76))), ticks = l.map((p, i) => ((n - 1 - i) % every || i < every / 2 - 1 ? '' : `<text x="${Math.min(w - R - 20, Math.max(L + 18, Xc(i))).toFixed(1)}" y="${H - 5}" text-anchor="middle">${short(p)}</text>`)).join('');
    // Under each day of a night metric, a dot if he trained: the night belongs to the day he wakes up.
    const gymDots = h.by === 'day' && (night(f) || m.group === 'food') ? l.map((p, i) => (training()[p.day] ? `<circle class="gym" cx="${Xc(i).toFixed(1)}" cy="${H - B + 5}" r="${n > 60 ? 1.4 : 2.6}"/>` : '')).join('') : '';
    const at = l.findIndex(p => p.day === P.pick), picked = at < 0 ? '' : `<rect class="pick" x="${(L + at * bw).toFixed(1)}" y="${T - 6}" width="${Math.max(3, bw).toFixed(1)}" height="${H - T - B + 6}" rx="4"/>`;
    const stack = (p, i) => { const s = stagesOf(p, h.by), xs = `x="${(L + i * bw + Math.min(2, bw * .15)).toFixed(1)}" width="${Math.max(1, bw - Math.min(4, bw * .3)).toFixed(1)}"`; let low = 0; return (s ? [['deep', s.deep], ['rem', s.rem], ['light', p.v - s.deep - s.rem]] : [['whole', p.v]]).map(([c, x]) => { const y = Y(low + x), r = `<rect class="${c}" ${xs} y="${y.toFixed(1)}" height="${Math.max(0, Y(low) - y).toFixed(1)}"/>`; low += x; return r; }).join(''); };
    const tip = p => `<title>${label(p)}: ${show(f, p.v)}${h.by === 'day' ? '' : ' de media'}</title>`;
    let path = '', open = false; if (!bars) l.forEach((p, i) => { if (p.v === null) { open = false; return; } path += `${open ? 'L' : 'M'}${Xc(i).toFixed(1)} ${Y(p.v).toFixed(1)}`; open = true; });
    const body = staged ? l.map((p, i) => (p.v === null ? '' : stack(p, i))).join('') : bars ? l.map((p, i) => (p.v === null ? '' : `<rect class="${p.v >= u ? 'over' : ''}" x="${(L + i * bw + Math.min(2, bw * .15)).toFixed(1)}" y="${Y(p.v).toFixed(1)}" width="${Math.max(1, bw - Math.min(4, bw * .3)).toFixed(1)}" height="${Math.max(1, H - B - Y(p.v)).toFixed(1)}" rx="${Math.min(4, bw / 4).toFixed(1)}">${tip(p)}</rect>`)).join('') : `<path d="${path}"/>${l.map((p, i) => (p.v === null ? '' : `<circle cx="${Xc(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${n > 40 ? 2.4 : 3.6}">${tip(p)}</circle>`)).join('')}`;
    return `<div class="hp-touch"><svg class="hp-chart" viewBox="0 0 ${w} ${H}" role="img" aria-label="${E(m.name)}: media ${show(f, u)}">${picked}${grid.join('')}${ticks}${body}${gymDots}<line class="mean" x1="${L}" x2="${w - R}" y1="${Y(u).toFixed(1)}" y2="${Y(u).toFixed(1)}"/></svg><button type="button" data-hp="pick" data-n="${f}" tabindex="-1" aria-label="Elegir en la gráfica"></button></div>${staged || gymDots ? `<p class="hp-legend">${staged ? '<span class="deep">Profundo</span><span class="rem">REM</span><span class="light">Ligero</span>' : ''}${gymDots ? '<span class="gym">Entrenaste</span>' : ''}</p>` : ''}`;
  }
  // The stages of a night, or their mean over a week or a month. Nights without them are left out.
  function stagesOf(p, by) {
    const d = days(), l = (by === 'day' ? [p.day] : spanOf(p.day, by).days).map(x => d[x]).filter(x => x?.sleep !== undefined && x.deep !== undefined && x.rem !== undefined); if (!l.length) return null;
    const share = k => l.reduce((t, x) => t + x[k], 0) / l.reduce((t, x) => t + x.sleep, 0) * p.v; return { deep: share('deep'), rem: share('rem') };
  }
  function spanOf(day, by) {
    const to = by === 'day' ? day : by === 'week' ? addDays(day, 6) : addDays(`${addDays(`${day.slice(0, 7)}-01`, 32).slice(0, 7)}-01`, -1), out = []; for (let x = day; x <= to; x = addDays(x, 1)) out.push(x); return { from: day, to, days: out };
  }
  // From when to when he slept: each bar hangs from the hour he fell asleep to the hour he woke up.
  function hoursChart(h) {
    const d = days(), l = h.list.map(p => { const x = spanOf(p.day, h.by).days.map(k => d[k]).filter(k => k?.bed !== undefined && k.wake !== undefined); return x.length ? { day: p.day, bed: x.reduce((t, k) => t + k.bed, 0) / x.length, wake: x.reduce((t, k) => t + k.wake, 0) / x.length } : { day: p.day }; }), good = l.filter(p => p.bed !== undefined); if (good.length < 2) return '';
    const w = wide(), H = 190, L = 46, R = 8, lo = Math.floor((Math.min(...good.map(p => p.bed)) - 10) / 60) * 60, hi = Math.ceil((Math.max(...good.map(p => p.wake)) + 10) / 60) * 60, bw = (w - L - R) / l.length, Yy = v => 8 + (v - lo) / (hi - lo) * (H - 16), st = hi - lo > 720 ? 180 : 120, grid = [];
    for (let k = Math.ceil(lo / st) * st; k <= hi; k += st) grid.push(`<line x1="${L}" x2="${w - R}" y1="${Yy(k).toFixed(1)}" y2="${Yy(k).toFixed(1)}"/><text x="${L - 6}" y="${(Yy(k) + 4).toFixed(1)}" text-anchor="end">${clock(k)}</text>`);
    return `<h4>De qué hora a qué hora</h4><div class="hp-touch"><svg class="hp-chart g-sleep" viewBox="0 0 ${w} ${H}" role="img" aria-label="Hora de dormirte y de despertarte">${grid.join('')}${l.map((p, i) => (p.bed === undefined ? '' : `<rect class="${p.day === P.pick ? 'over' : ''}" x="${(L + i * bw + Math.min(2, bw * .15)).toFixed(1)}" y="${Yy(p.bed).toFixed(1)}" width="${Math.max(1, bw - Math.min(4, bw * .3)).toFixed(1)}" height="${Math.max(1, Yy(p.wake) - Yy(p.bed)).toFixed(1)}" rx="${Math.min(4, bw / 4).toFixed(1)}"/>`)).join('')}</svg><button type="button" data-hp="pick" data-n="sleep" tabindex="-1" aria-label="Elegir en la gráfica"></button></div>`;
  }
  // Half a year (a whole one on a wide screen) of squares: darker, more.
  function squares(f) {
    const end = X.wholeDay(f, today()), w = wide(), weeks = w > 520 ? 52 : 26, mon = addDays(end, -((new Date(`${end}T12:00:00Z`).getUTCDay() + 6) % 7)), start = addDays(mon, -7 * (weeks - 1)), l = X.pointsFor(days(), f, start, end), v = l.map(p => p.v).sort((a, b) => a - b); if (v.length < 21) return '';
    const cut = [.2, .4, .6, .8].map(q => v[Math.floor(q * v.length)]), at = new Map(l.map(p => [p.day, p.v])), c = (w - 16) / weeks, out = [];
    for (let i = 0; i < weeks; i++) for (let k = 0; k < 7; k++) { const d = addDays(start, i * 7 + k); if (d > end) continue; const x = at.get(d); out.push(`<rect class="${x === undefined ? 'no' : `h${cut.filter(q => x >= q).length}`}" x="${(16 + i * c).toFixed(1)}" y="${(k * c).toFixed(1)}" width="${(c - 2).toFixed(1)}" height="${(c - 2).toFixed(1)}" rx="2.5"><title>${long(d)}: ${x === undefined ? 'sin dato' : show(f, x)}</title></rect>`); }
    let seen = ''; const names = Array.from({ length: weeks }, (_, i) => addDays(start, i * 7)).map((d, i) => { const m = d.slice(0, 7); if (m === seen || i > weeks - 3 || (i && +d.slice(8) > 7)) return ''; seen = m; return i ? `<text x="${(16 + i * c).toFixed(1)}" y="${(7 * c + 14).toFixed(1)}">${month(d).slice(0, 3)}</text>` : ''; }).join('');
    return `<h4>Día a día</h4><div class="hp-touch"><svg class="hp-squares" viewBox="0 -4 ${w} ${(7 * c + 22).toFixed(0)}" role="img" aria-label="Cada cuadro es un día">${[0, 2, 4, 6].map(k => `<text x="0" y="${(k * c + c / 2 + 4).toFixed(1)}">${WEEK[k]}</text>`).join('')}${out.join('')}${names}</svg><button type="button" data-hp="square" data-n="${start}" data-weeks="${weeks}" tabindex="-1" aria-label="Elegir un día"></button></div><p class="hp-ramp"><span>Menos</span>${[0, 1, 2, 3, 4].map(i => `<i class="h${i}"></i>`).join('')}<span>Más</span></p>`;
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

  // ---------- One day, one week or one month, closely ----------
  const dayName = d => `${WEEKDAY[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${long(d)}`;
  const moreOf = (f, diff) => (X.METRICS[f].kind === 'clock' ? (diff > 0 ? 'más tarde' : 'más pronto') : diff > 0 ? 'más' : 'menos');
  const lineOf = (f, a) => `<li><span>${X.METRICS[f].short || X.METRICS[f].name}<small>${a.usual === null ? 'Sin normal todavía' : `Lo tuyo: ${show(f, a.usual)}`}</small></span><b class="${a.far && X.METRICS[f].good ? (Math.sign(a.diff) === X.METRICS[f].good ? 'up' : 'down') : ''}">${show(f, a.v)}</b></li>`;
  const LOAD = { fuerte: 'más series de lo habitual', normal: 'como sueles', suave: 'más corto de lo habitual' };
  function gymOf(d, whole) {
    const g = training()[d]; if (!g) return '';
    const l = [...g.lifts].sort((a, b) => (b.ratio ?? -99) - (a.ratio ?? -99)), force = g.force === null ? '' : Math.abs(g.force) < 1 ? 'Fuerza como sueles' : `${N(Math.abs(Math.round(g.force * 10) / 10))} % ${g.force > 0 ? 'más' : 'menos'} de fuerza que tus últimas veces`;
    return `<h5>Entreno</h5><p class="tp-line"><b class="${g.force >= 1 ? 'up' : g.force <= -1 ? 'down' : ''}">${force || plural(g.sets, 'serie', 'series')}</b><span>${force ? `${plural(g.sets, 'serie', 'series')}, ` : ''}${N0(g.kg)} kg movidos, ${LOAD[Y.loadOf(training(), d)]}.${K.cleanFlags(doc().sessions?.[d]).map(k => ` ${K.FLAGS[k].day}.`).join('')}</span></p>${whole ? `<ul class="tp-vitals">${l.map(x => `<li><span>${E(x.name.split(' · ')[0])}<small>${plural(x.sets, 'serie', 'series')}${x.kg ? `, mejor ${N(x.reps)} × ${N(x.kg)} kg` : ''}</small></span><b class="${x.ratio >= 1 ? 'up' : x.ratio <= -1 ? 'down' : ''}">${x.ratio === null ? '' : Math.abs(x.ratio) < .05 ? 'Igual' : `${x.ratio > 0 ? '+' : '−'}${N(Math.abs(Math.round(x.ratio * 10) / 10))} %`}</b></li>`).join('')}</ul>` : ''}`;
  }
  function nightOf(v) {
    if (v.sleep === undefined) return '';
    const parts = v.deep === undefined ? [] : [['deep', 'Profundo', v.deep], ['rem', 'REM', v.rem || 0], ['light', 'Ligero', Math.max(0, v.sleep - v.deep - (v.rem || 0))], ['awake', 'Despierto', v.awake || 0]].filter(p => p[2] >= 1);
    return `${v.bed === undefined ? '' : `<ul class="tp-trio even"><li><b>${clock(v.bed)}</b>te dormiste</li><li><b>${clock(v.wake)}</b>te despertaste</li><li><b>${hm(v.sleep)}</b>dormido</li></ul>`}${parts.length ? `<div class="tp-stages" aria-hidden="true">${parts.map(([id, , x]) => `<i class="${id}" style="flex:${x}"></i>`).join('')}</div><ul class="tp-stage-key">${parts.map(([id, l, x]) => `<li class="${id}"><span>${l}${id === 'awake' ? '' : `<small>${Math.round(x / v.sleep * 100)} %</small>`}</span><b>${hm(x)}</b></li>`).join('')}</ul>` : ''}`;
  }
  function whyOf(f, day) {
    const a = Y.against(days(), f, day); if (!a || a.diff === null) return '';
    if (!a.far) return '<p class="tp-small">Un valor normal en ti.</p>';
    const after = Y.afterTraining(days(), training(), f, today()), known = ['claro', 'apunta'].includes(after?.level) ? [...links().filter(k => k.y !== f || k.x !== 'gym'), { x: 'gym', y: f, lag: 1, level: after.level, diff: after.diff }] : links(), l = Y.reasons(days(), f, day, known), when = r => (r.lag ? 'el día antes' : night(r.x) ? 'esa noche' : 'ese día');
    const say = r => (r.x === 'gym' ? `${r.yes ? 'Entrenaste' : 'No entrenaste'} ${when(r)}` : `${X.METRICS[r.x].short || X.METRICS[r.x].name}: ${gap(r.x, r.diff)} ${moreOf(r.x, r.diff)} ${when(r)}`);
    return `<h5>Posibles explicaciones</h5>${l.length ? `<ul class="hp-why">${l.map(r => `<li class="${r.known ? 'known' : ''}"><b>${E(say(r))}</b><small>${r.known ? (r.level === 'claro' ? 'En tus datos suelen ir juntos.' : 'En tus datos apunta a ir junto.') : 'Coincidió. Aún no sé si en ti influye.'}</small></li>`).join('')}</ul>` : '<p class="tp-small">Se sale de lo tuyo, pero no veo nada en tus datos que lo explique.</p>'}`;
  }
  const head = (title, small, prev, next) => `<div class="hp-day-head"><button type="button" data-hp="step" data-n="${prev || ''}" ${prev ? '' : 'disabled'} aria-label="Anterior">‹</button><h4>${title}<small>${small}</small></h4><button type="button" data-hp="step" data-n="${next || ''}" ${next ? '' : 'disabled'} aria-label="Siguiente">›</button></div>`;
  function closely(f, h) {
    const l = h.list.filter(p => p.v !== null), i = l.findIndex(p => p.day === P.pick); if (i < 0) return '';
    const p = l[i], m = X.METRICS[f], prev = l[i - 1]?.day, next = l[i + 1]?.day, d = days();
    if (h.by === 'day') {
      const v = d[p.day], a = Y.against(d, f, p.day), note = a.diff === null ? '' : a.far ? `${gap(f, a.diff)} ${moreOf(f, a.diff)} que lo normal en ti` : 'Normal en ti', done = new Set([f, 'gymkg', 'gymsets', ...(m.group === 'sleep' ? ['sleep', 'deep', 'rem', 'awake', 'bed', 'wake'] : [])]);
      const rest = Object.entries(X.GROUPS).map(([g, name]) => { const x = Object.keys(X.METRICS).filter(k => X.METRICS[k].group === g && !done.has(k) && v[k] !== undefined); return x.length ? `<h5>${name}</h5><ul class="tp-vitals">${x.map(k => lineOf(k, Y.against(d, k, p.day))).join('')}</ul>` : ''; }).join('');
      return `<div class="hp-day" id="hp-day">${head(dayName(p.day), `${show(f, p.v)}${note ? `. ${note}` : ''}`, prev, next)}${m.group === 'sleep' ? nightOf(v) : ''}${whyOf(f, p.day)}${gymOf(p.day, m.group === 'gym')}${rest ? `<details class="tp-more"><summary>Todo lo de ese día</summary>${m.group === 'sleep' ? '' : nightOf(v)}${rest}</details>` : ''}</div>`;
    }
    const s = spanOf(p.day, h.by), end = s.to > h.end ? h.end : s.to, x = Y.summary(d, training(), p.day, end), q = prev ? Y.summary(d, training(), prev, spanOf(prev, h.by).to) : null, keys = (m.group === 'sleep' ? ['sleep', 'bed', 'wake', 'deep', 'rem', 'awake', 'hrv', 'rhr'] : [f, ...Object.keys(X.METRICS).filter(k => k !== f && X.METRICS[k].group === m.group)]).filter(k => x.metrics[k]).slice(0, 8), inside = X.pointsFor(d, f, p.day, end), best = inside.reduce((a, b) => (b.v > a.v ? b : a)), worst = inside.reduce((a, b) => (b.v < a.v ? b : a));
    return `<div class="hp-day" id="hp-day">${head(h.by === 'month' ? month(p.day) : `${shortDate(p.day)} a ${shortDate(end)}`, `${show(f, p.v)} de media, con ${plural(p.n, 'día', 'días')}`, prev, next)}
      <ul class="tp-vitals">${keys.map(k => { const was = q?.metrics[k], diff = was ? x.metrics[k].v - was.v : null; return `<li><span>${X.METRICS[k].short || X.METRICS[k].name}<small>${diff === null ? 'Sin comparar' : Math.abs(diff) < X.METRICS[k].min ? `Igual que ${h.by === 'week' ? 'la semana' : 'el mes'} de antes` : `${gap(k, diff)} ${moreOf(k, diff)} que ${h.by === 'week' ? 'la semana' : 'el mes'} de antes`}</small></span><b>${show(k, x.metrics[k].v)}</b></li>`; }).join('')}
      <li><span>Entrenos<small>${x.workouts ? `${N(Math.round(x.sets))} series de media${x.force === null || Math.abs(x.force) < .5 ? '' : `, fuerza ${x.force > 0 ? '+' : '−'}${N(Math.abs(Math.round(x.force * 10) / 10))} %`}` : 'Sin entrenos apuntados'}</small></span><b>${x.workouts}</b></li></ul>
      ${inside.length > 1 ? `<p class="tp-small">${m.kind === 'clock' ? 'Lo más tarde' : 'Lo más alto'}, ${show(f, best.v)} el ${shortDate(best.day)}. ${m.kind === 'clock' ? 'Lo más pronto' : 'Lo más bajo'}, ${show(f, worst.v)} el ${shortDate(worst.day)}.</p><button type="button" class="tl-secondary" data-hp="zoom" data-n="${p.day}" data-to="${end}" data-by="${h.by}">Ver sus días uno a uno</button>` : ''}</div>`;
  }

  // ---------- With his training ----------
  function withTraining(f) {
    const g = training(), even = Object.fromEntries(Object.entries(g).map(([d, v]) => [d, K.isOut(doc().sessions, d, 'force') ? { ...v, force: null } : v])), a = Y.beforeTraining(days(), even, f, today()), b = Y.afterTraining(days(), g, f, today()); if (!a && !b) return '';
    const m = X.METRICS[f], name = (m.short || m.name).replace(/^(?!HRV|VO)./, c => c.toLowerCase()), TAG = { claro: ['Patrón claro', 'up'], apunta: ['Apunta a algo', ''], nada: ['Sin diferencia clara', ''] }, tag = l => `<span class="tp-pill ${TAG[l][1]}">${TAG[l][0]}</span>`, pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${N(Math.abs(Math.round(v * 10) / 10))} %`, wait = (n, need, text) => `<ul class="tp-wait"><li><span>${text}</span><div><i style="width:${Math.min(100, n / need * 100).toFixed(0)}%"></i></div><b>${n >= need ? 'Falta variedad' : `${n} de ${need}`}</b></li></ul>`, out = [];
    if (a) {
      const high = m.kind === 'clock' ? `Después de las ${clock(a.cut)}` : `Con más de ${show(f, a.cut)}`, low = m.kind === 'clock' ? `Antes de las ${clock(a.cut)}` : `Con menos de ${show(f, a.cut)}`;
      out.push(`<h5>Cómo entrenas según ${BEFORE_TEXT(f, name)}${a.level === 'faltan' ? '' : tag(a.level)}</h5>${a.level === 'faltan' ? wait(a.n, a.need, 'Entrenos con ese dato') : `${scatter(f, a)}<ul class="tp-vitals"><li><span>${high}<small>${plural(a.highs, 'entreno', 'entrenos')}</small></span><b>${pc(a.high)}</b></li><li><span>${low}<small>${plural(a.lows, 'entreno', 'entrenos')}</small></span><b>${pc(a.low)}</b></li></ul><p class="tp-small">Fuerza del día frente a tus tres últimas veces en los mismos ejercicios.</p>`}`);
    }
    if (b) out.push(`<h5>La noche después${b.level === 'faltan' ? '' : tag(b.level)}</h5>${b.level === 'faltan' ? wait(b.least, b.need, 'Noches de cada tipo') : `<ul class="tp-vitals">${b.groups.map(x => `<li><span>${{ descanso: 'Sin entrenar', entreno: 'Tras entrenar', fuerte: 'Tras un entreno largo' }[x.id]}<small>${plural(x.n, 'noche', 'noches')}</small></span><b>${Math.abs(x.v) < m.min / 4 ? 'Lo normal' : `${gap(f, x.v)} ${moreOf(f, x.v)}`}</b></li>`).join('')}</ul><p class="tp-small">Frente a tus noches de alrededor.</p>`}`);
    return `<h4>Y con tus entrenos</h4>${out.join('')}${[a, b].some(x => x && x.level !== 'faltan' && x.level !== 'nada') ? '<p class="tp-small">Van juntas, pero eso no demuestra que una cause la otra.</p>' : ''}`;
  }
  const BEFORE_TEXT = (f, name) => (f === 'sleep' ? 'lo que has dormido' : f === 'bed' ? 'la hora a la que te dormiste' : f === 'wake' ? 'la hora a la que te despertaste' : Y.BEFORE[f] ? `${name} del día antes` : name);
  function scatter(f, a) {
    const w = wide(), H = 190, L = 46, R = 10, B = 24, xs = a.dots.map(p => p.x), lo = Math.min(...xs), hi = Math.max(...xs), top = Math.max(4, ...a.dots.map(p => Math.abs(p.y))) * 1.1, Xx = v => L + 6 + (v - lo) / (hi - lo || 1) * (w - L - R - 12), Yy = v => 8 + (top - v) / (2 * top) * (H - B - 12), k = top > 8 ? 10 : 4;
    return `<svg class="hp-chart dots" viewBox="0 0 ${w} ${H}" role="img" aria-label="Cada punto es un entreno">${[-k, 0, k].filter(v => Math.abs(v) <= top).map(v => `<line x1="${L}" x2="${w - R}" y1="${Yy(v).toFixed(1)}" y2="${Yy(v).toFixed(1)}"/><text x="${L - 6}" y="${(Yy(v) + 4).toFixed(1)}" text-anchor="end">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} %</text>`).join('')}<line class="mean" x1="${Xx(a.cut).toFixed(1)}" x2="${Xx(a.cut).toFixed(1)}" y1="6" y2="${H - B}"/>${a.dots.map(p => `<circle cx="${Xx(p.x).toFixed(1)}" cy="${Yy(p.y).toFixed(1)}" r="4"><title>${long(p.day)}</title></circle>`).join('')}<text x="${L}" y="${H - 5}">${axis(f, lo)}</text><text x="${w - R}" y="${H - 5}" text-anchor="end">${axis(f, hi)}</text></svg>`;
  }

  // ---------- Métricas ----------
  // What is on screen: the last N days, an earlier stretch, or the week or month he has opened.
  const viewOf = f => (P.zoom ? X.history(days(), f, daysBetween(P.zoom.from, P.zoom.to) + 1, today(), { until: P.zoom.to, by: 'day' }) : X.history(days(), f, P.range, today(), { until: P.until, by: P.by }));
  function detail(f) {
    const m = X.METRICS[f], got = have()[f], h = viewOf(f), diff = h.prev === null || h.avg === null ? null : h.avg - h.prev, far = diff !== null && Math.abs(diff) >= m.min, period = P.zoom ? (P.zoom.by === 'week' ? 'la semana anterior' : 'el mes anterior') : { 7: 'los 7 días anteriores', 30: 'el mes anterior', 182: 'los seis meses anteriores', 365: 'el año anterior' }[P.range];
    if (!h.list.some(p => p.day === P.pick && p.v !== null)) P.pick = h.list.filter(p => p.v !== null).at(-1)?.day || null;
    const later = h.end < X.wholeDay(f, today()), earlier = got.from < h.from;
    const range = `<div class="tp-seg wide" role="group" aria-label="Periodo">${RANGES.map(([n, l]) => `<button type="button" data-hp="range" data-n="${n}" aria-pressed="${!P.zoom && P.range === n}">${l}</button>`).join('')}</div>
      ${P.zoom ? '<button type="button" class="tl-link" data-hp="unzoom">Volver a la vista de antes</button>' : h.can.length > 1 ? `<div class="hp-by" role="group" aria-label="Agrupar por">${h.can.map(b => `<button type="button" data-hp="by" data-n="${b}" aria-pressed="${h.by === b}">${BY[b]}</button>`).join('')}</div>` : ''}
      ${P.range || P.zoom ? `<div class="hp-nav"><button type="button" data-hp="move" data-n="-1" ${earlier ? '' : 'disabled'} aria-label="Más atrás">‹</button><span>${long(h.from)} a ${long(h.end)}</span><button type="button" data-hp="move" data-n="1" ${later ? '' : 'disabled'} aria-label="Más adelante">›</button></div>` : ''}`;
    return `<section class="tp-panel hp-detail g-${m.group}" id="hp-detail">${X.GROUPS[m.group] === m.name ? '' : `<small class="hp-group">${X.GROUPS[m.group]}</small>`}<h3>${m.name}</h3>${range}
      ${h.n < 2 ? '<p class="tp-line"><span>Pocos datos en este periodo todavía.</span></p>' : `<div class="tp-big"><b>${show(f, h.avg)}</b><span>${m.sparse ? 'de media por entreno' : 'de media'}${diff === null ? '' : `<br>${far ? `${gap(f, diff)} ${diff > 0 ? (m.kind === 'clock' ? 'más tarde' : 'más') : m.kind === 'clock' ? 'más pronto' : 'menos'} que ${period}` : `Igual que ${period}`}`}</span></div>${chart(f, h)}<p class="tp-small">Toca la gráfica para ver ${h.by === 'day' ? 'un día' : h.by === 'week' ? 'una semana' : 'un mes'} por dentro.</p>${closely(f, h)}${['sleep', 'bed', 'wake'].includes(f) ? hoursChart(h) : ''}
      <ul class="tp-trio"><li><b>${show(f, h.top.v)}</b>${m.kind === 'clock' ? 'lo más tarde' : 'lo más alto'}, ${long(h.top.day)}</li><li><b>${show(f, h.low.v)}</b>${m.kind === 'clock' ? 'lo más pronto' : 'lo más bajo'}, ${long(h.low.day)}</li></ul>${h.by === 'day' ? '' : `<p class="tp-small">Cada ${m.sum || f === 'sleep' ? 'barra' : 'punto'} es la media de ${h.by === 'week' ? 'una semana' : 'un mes'}. La línea de puntos es tu media.</p>`}${withTraining(f)}${week(f)}${squares(f)}`}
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

  function click(b, event) {
    const d = b.dataset, redraw = () => { ctx.paint(); return true; };
    const fresh = () => { P.until = null; P.zoom = null; P.pick = null; };
    if (d.hp === 'range') { fresh(); P.range = +d.n; P.by = null; return redraw(); }
    if (d.hp === 'by') { P.by = d.n; P.pick = null; return redraw(); }
    if (d.hp === 'zoom') { P.zoom = { from: d.n, to: d.to, by: d.by, pick: d.n }; P.pick = null; return redraw(); }
    if (d.hp === 'unzoom') { P.pick = P.zoom.pick; P.zoom = null; return redraw(); }
    if (d.hp === 'step') { if (d.n) P.pick = d.n; return redraw(); }
    if (d.hp === 'move') {
      const way = +d.n, last = X.wholeDay(P.f || 'steps', today()); P.pick = null;
      if (P.zoom) { const from = P.zoom.by === 'week' ? addDays(P.zoom.from, 7 * way) : way > 0 ? `${addDays(P.zoom.from, 32).slice(0, 7)}-01` : `${addDays(P.zoom.from, -1).slice(0, 7)}-01`, to = spanOf(from, P.zoom.by).to; P.zoom = { ...P.zoom, from, to: to > last ? last : to }; } else { const to = addDays(P.until || last, P.range * way); P.until = to >= last ? null : to; }
      return redraw();
    }
    // A touch on the drawing: the nearest day, week or month with something in it.
    if (d.hp === 'pick') {
      if (!event?.clientX) return true;
      const r = b.getBoundingClientRect(), w = wide(), l = viewOf(P.f || Object.keys(have())[0]).list, at = ((event.clientX - r.left) / r.width * w - 46) / (w - 54) * l.length - .5;
      const near = l.map((p, i) => ({ p, far: Math.abs(i - at) })).filter(x => x.p.v !== null).sort((x, y) => x.far - y.far)[0]; if (near) P.pick = near.p.day; return redraw();
    }
    if (d.hp === 'square') {
      if (!event?.clientX) return true;
      const r = b.getBoundingClientRect(), w = wide(), weeks = +d.weeks, c = (w - 16) / weeks, s = w / r.width, i = Math.floor(((event.clientX - r.left) * s - 16) / c), k = Math.floor(((event.clientY - r.top) * s - 4) / c), day = addDays(d.n, i * 7 + k); if (i < 0 || i >= weeks || k < 0 || k > 6 || days()[day]?.[P.f] === undefined) return true;
      const from = `${day.slice(0, 7)}-01`, to = spanOf(from, 'month').to, last = X.wholeDay(P.f, today()); P.zoom = { from, to: to > last ? last : to, by: 'month', pick: null }; P.pick = day; redraw(); document.getElementById('hp-day')?.scrollIntoView({ block: 'center' }); return true;
    }
    if (d.hp === 'still') { P.still = true; return redraw(); }
    if (d.hp === 'metric') { if (P.f !== d.n) fresh(); P.f = d.n; S.tab = 'metricas'; redraw(); document.getElementById('training-app')?.scrollIntoView({ block: 'start' }); return true; }
    if (d.hp === 'csv') { const url = URL.createObjectURL(new Blob(['\ufeff' + X.toCsv(days())], { type: 'text/csv' })), a = document.createElement('a'); a.href = url; a.download = `salud-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); return true; }
    return false;
  }
  return { coach, paintDay, paintMetrics, paintAnalysis, click };
}
