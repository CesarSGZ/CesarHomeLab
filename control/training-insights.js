// What the training rows say about him: coverage by muscle, how each lift is going and what to do next, when he performs
// best, and which old records look wrong. Pure logic; a pattern is only called one with enough sessions on both sides.
import { F, num, e1rm, isWalk, muscleOf, MUSCLES, sessionMeasures, setRoles, sessionDurations, splitName, nameParts, clean } from './training-model.js';
import { addDays, daysBetween, mean, median, readiness } from './health-model.js';
import { loadsOf } from './training-coach.js';

// ---------- Muscles worked: directly, and as helpers (half a set each) ----------
const HELPERS = [
  [/^(bench press|chest press|dumbbell chest|fondos|flexiones)/i, ['triceps', 'deltAnt']], [/press cerrado/i, ['pecho']], [/^prensa/i, ['gluteo']], [/^hiperext/i, ['gluteo', 'femoral']], [/^(zancadas)/i, ['gluteo']], [/^overhead press/i, ['triceps', 'deltLat']], [/^(dominadas|lat pulldown)/i, ['biceps', 'espalda']],
  [/face pull/i, ['espalda']], [/^remo|row/i, ['biceps', 'dorsal', 'deltPost']], [/^(sentadilla|hacka|belt squat)/i, ['gluteo']], [/romanian/i, ['gluteo', 'cadena']], [/^deadlift/i, ['gluteo', 'femoral', 'espalda']], [/hip thrust/i, ['femoral']]
];
export const helpersOf = name => HELPERS.find(([re]) => re.test(nameParts(name).base))?.[1] || [];
// Ten hard sets a week per muscle: the usual reference for growing; more helps less and less.
export const WEEK_SETS = 10;
export const CORE = ['pecho', 'deltAnt', 'deltLat', 'deltPost', 'dorsal', 'espalda', 'biceps', 'triceps', 'cuadriceps', 'femoral', 'gluteo', 'gemelo', 'abdomen'];
const hard = rows => rows.filter(r => r[F.ORIGEN] === 'app' && !isWalk(r) && !(num(r[F.RPE]) !== null && num(r[F.RPE]) < 6));
export function coverage(rows, today, days = 7) {
  const from = addDays(today, 1 - days), out = new Map(MUSCLES.map(m => [m.id, { id: m.id, name: m.name, direct: 0, helped: 0, last: null, core: CORE.includes(m.id) }])), groups = new Map();
  for (const r of hard(rows)) {
    if (r[F.FECHA] > today) continue;
    const id = muscleOf(r[F.EJ], r[F.MUSC]);
    if (id && (!out.get(id).last || r[F.FECHA] > out.get(id).last)) out.get(id).last = r[F.FECHA];
    if (r[F.FECHA] >= from) { const k = `${r[F.FECHA]}|${r[F.EJ]}`; groups.set(k, [...(groups.get(k) || []), r]); }
  }
  for (const series of groups.values()) {
    const work = setRoles(series.sort((a, b) => a[F.SERIE] - b[F.SERIE])).filter(x => x !== 'warmup').length, id = muscleOf(series[0][F.EJ], series[0][F.MUSC]);
    if (id) out.get(id).direct += work;
    for (const h of helpersOf(series[0][F.EJ])) if (h !== id) out.get(h).helped += work;
  }
  const weeks = days / 7;
  return [...out.values()].map(m => ({ ...m, sets: Math.round((m.direct + m.helped / 2) / weeks * 10) / 10, days: m.last ? daysBetween(m.last, today) : null }));
}
// The lift you already know that covers most of what is missing: four sets of it against each muscle's gap.
export function fillers(rows, today, count = 3) {
  const gaps = new Map(coverage(rows, today).filter(m => m.core && m.sets < WEEK_SETS).map(m => [m.id, WEEK_SETS - m.sets])), out = [];
  const known = new Map();
  for (const r of hard(rows)) if (r[F.FECHA] >= addDays(today, -75) && r[F.FECHA] <= today) { const k = known.get(r[F.EJ]) || { name: r[F.EJ], musculo: r[F.MUSC], dates: new Set() }; k.dates.add(r[F.FECHA]); known.set(r[F.EJ], k); }
  const gyms = new Map(); // The gym he uses now goes first.
  for (const k of known.values()) for (const d of k.dates) { const g = splitName(k.name).gym; if (g && d >= addDays(today, -30)) gyms.set(g, (gyms.get(g) || 0) + 1); }
  const gym = [...gyms].sort((a, b) => b[1] - a[1])[0]?.[0];
  while (out.length < count) {
    const best = [...known.values()].filter(k => !out.some(o => o.name === k.name)).map(k => {
      const id = muscleOf(k.name, k.musculo), covers = [[id, 4], ...helpersOf(k.name).filter(h => h !== id).map(h => [h, 2])].filter(([m]) => gaps.get(m) > 0);
      const g = splitName(k.name).gym;
      return { ...k, covers, gain: covers.reduce((t, [m, n]) => t + Math.min(n, gaps.get(m)), 0) * (g && gym && g !== gym ? 0.8 : 1) + Math.min(6, k.dates.size) * 0.05 };
    }).filter(k => k.covers.length).sort((a, b) => b.gain - a.gain)[0];
    if (!best || best.gain < 1.5) break;
    for (const [m, n] of best.covers) gaps.set(m, Math.max(0, gaps.get(m) - n));
    out.push({ name: best.name, musculo: best.musculo, times: best.dates.size, covers: best.covers.map(([m, n]) => ({ id: m, name: MUSCLES.find(x => x.id === m).name, sets: n })) });
  }
  return out;
}

// ---------- One lift: how it goes, what to expect and what to try ----------
const STEP = 2.5;
export function liftReport(rows, name, today, { step: given = STEP, reps: planned = 8, included = false, excused = new Set() } = {}) {
  const { step, snap } = loadsOf(rows, name, given);
  const all = sessionMeasures(rows, name).filter(s => s.rm > 0 && s.fecha <= today), past = included ? all : all.filter(s => s.fecha < today);
  if (!past.length) return null;
  const last = past.at(-1), away = daysBetween(last.fecha, today), recent = past.filter(s => s.fecha >= addDays(today, -200)), best = Math.max(...past.map(s => s.rm));
  // How far the previous session was from the next one, on this lift: the honest margin of any forecast.
  const errors = past.slice(1).map((s, i) => Math.abs(s.rm / past[i].rm - 1)), margin = errors.length >= 4 ? Math.max(0.025, median(errors.slice(-12))) : null;
  // A day in a hurry or in pain counts if it went well, and never against him.
  const top = recent.length ? Math.max(...recent.map(s => s.rm)) : 0, fair = recent.filter(s => s.rm >= top * 0.99 || !excused.has(s.fecha)), topAt = fair.findIndex(s => s.rm >= top * 0.99), since = fair.length ? fair.length - 1 - topAt : 0;
  const a = fair.slice(-2).map(s => s.rm), b = fair.slice(-5, -2).map(s => s.rm);
  const state = away > 45 ? 'parado' : recent.length < 3 ? 'nuevo' : b.length >= 2 && median(a) < median(b) * 0.95 ? 'baja' : since >= 3 ? 'estancado' : recent.at(-1).rm > recent[0].rm * 1.015 ? 'sube' : 'estable';
  // Better sessions so far: did the load go up, or the reps?
  let byKg = 0, byReps = 0;
  past.slice(1).forEach((s, i) => { if (s.rm > past[i].rm * 1.005) { if (s.medio > past[i].medio * 1.005) byKg++; else byReps++; } });
  const work = last.series.filter((r, i) => last.roles[i] === 'work' && num(r[F.KG])), topKg = Math.max(...work.map(r => num(r[F.KG]))), atTop = work.filter(r => num(r[F.KG]) === topKg);
  const reps = Math.round(median(atTop.map(r => num(r[F.REPS]) || planned))), rpes = work.map(r => num(r[F.RPE])).filter(Boolean), hardest = rpes.length ? Math.max(...rpes) : null;
  const heavyStep = step / topKg > 0.06, roof = Math.max(12, planned + 2);
  let next;
  if (state === 'parado') next = { kind: 'vuelta', kg: snap(topKg * 0.9), reps, why: `Llevas ${away} días sin hacerlo: empieza un 10 % más suave.` };
  else if (state === 'estancado' && (hardest === null || hardest >= 9.5)) next = { kind: 'descarga', kg: snap(topKg * 0.9), reps: reps + 3, why: `${since} sesiones sin superar tu marca y al límite: baja un 10 %, haz más repes y vuelve a subir.` };
  else if (hardest !== null && hardest <= 8 && !(heavyStep && reps < roof)) next = { kind: 'kilos', kg: topKg + step, reps, why: `La última fue @${String(hardest).replace('.', ',')}: hay margen para más peso.` };
  else if (hardest !== null && hardest >= 9.5) next = { kind: 'repite', kg: topKg, reps, why: 'La última fue al límite: repite y que cueste menos.' };
  else if (reps >= roof) next = { kind: 'kilos', kg: topKg + step, reps: Math.max(planned, reps - 3), why: `Ya haces ${reps} repes: toca subir peso y bajar repes.` };
  else next = { kind: 'repes', kg: topKg, reps: reps + 1, why: heavyStep ? 'El siguiente salto de peso es grande: primero una repe más.' : hardest ? `La última fue @${String(hardest).replace('.', ',')}: mismo peso, una repe más.` : 'Mismo peso, una repe más.' };
  // The next round mark, and when, only if the last half year really goes up.
  let goal = null;
  if (recent.length >= 5 && daysBetween(recent[0].fecha, last.fecha) >= 28 && ['sube', 'estable'].includes(state)) {
    const slopes = [];
    for (let i = 0; i < recent.length; i++) for (let j = i + 1; j < recent.length; j++) slopes.push((recent[j].rm - recent[i].rm) / daysBetween(recent[i].fecha, recent[j].fecha));
    const slope = median(slopes), round = best >= 60 ? 10 : 5, target = Math.ceil((best + 0.5) / round) * round, wait = slope > 0 ? (target - last.rm) / slope : Infinity;
    if (wait > 0 && wait <= 240) goal = { target, date: addDays(today, Math.round(wait)), month: slope * 30 };
  }
  return { name, points: past.map(s => ({ fecha: s.fecha, value: s.rm })), n: past.length, recent: recent.length, last: { fecha: last.fecha, kg: topKg, reps, rpe: hardest, rm: last.rm }, away, best, margin, since, state, byKg, byReps, next, goal, sets: recent.reduce((t, s) => t + s.work, 0), change: recent.length >= 3 ? recent.at(-1).rm / recent[0].rm - 1 : null };
}
// Everything trained lately, the most used first.
export function liftBoard(rows, today, targets = {}, excused = new Set()) {
  const names = [...new Set(rows.filter(r => r[F.ORIGEN] === 'app' && !isWalk(r) && r[F.FECHA] >= addDays(today, -75)).map(r => r[F.EJ]))];
  return names.map(n => { const r = liftReport(rows, n, today, { ...targets[n], included: true, excused }); return r && { ...r, group: muscleOf(n), covers: 1 + helpersOf(n).length }; }).filter(Boolean).sort((a, b) => b.recent - a.recent || (a.last.fecha < b.last.fecha ? 1 : -1));
}
// What to change to when a lift is stuck: another one of the same muscle that is going up.
export const swapFor = (board, stuck) => board.filter(b => b.name !== stuck.name && b.group === stuck.group && b.state === 'sube').sort((a, b) => b.change - a.change)[0] || null;

// ---------- Today's session, from the last ones of the same day ----------
export function sessionForecast(rows, dia, plannedSets, today) {
  const l = sessionDurations(rows).filter(s => s.fecha < today).slice(-12);
  if (l.length < 3 || !plannedSets) return null;
  const pace = median(l.map(s => s.minutes / s.sets)), same = l.filter(s => String(s.dia) === String(dia));
  return { minutes: Math.round(pace * plannedSets), pace, n: l.length, same: same.length };
}

// ---------- When he performs best ----------
const startHour = id => { if (!/^a[0-9a-z]{6,}$/.test(String(id))) return null; const d = new Date(parseInt(String(id).slice(1, -5), 36)); return Number.isNaN(+d) ? null : d.getHours() + d.getMinutes() / 60; };
// One line per workout: strength against his own last three times on the same lifts, sets, minutes per set, and what came before it.
// Warm-ups count as a yes or no from the first one he ever logged: before that, nobody knows whether he did them.
export function workouts(rows, doc, today, warmups = [], pauses = new Map()) {
  const warmed = new Set(warmups.map(r => r[F.FECHA])), firstWarm = [...warmed].sort()[0] ?? null;
  const app = rows.filter(r => r[F.ORIGEN] === 'app' && !isWalk(r) && r[F.FECHA] <= today), dates = [...new Set(app.map(r => r[F.FECHA]))].sort(), lasted = new Map(sessionDurations(rows).map(s => [s.fecha, s]));
  const measures = new Map([...new Set(app.map(r => r[F.EJ]))].map(n => [n, sessionMeasures(rows, n).filter(s => s.rm)])), walks = new Set(rows.filter(isWalk).map(r => r[F.FECHA]));
  const day = (d, f) => doc?.days?.[d]?.[f] ?? null;
  return dates.map((fecha, i) => {
    const mine = app.filter(r => r[F.FECHA] === fecha).sort((a, b) => (String(a[F.ID]) < String(b[F.ID]) ? -1 : 1)), names = [...new Set(mine.map(r => r[F.EJ]))], lifts = [];
    names.forEach((n, order) => {
      const l = measures.get(n), at = l.findIndex(s => s.fecha === fecha), before = l.slice(Math.max(0, at - 3), at).filter(s => s.fecha >= addDays(fecha, -90));
      if (at > 0 && before.length) lifts.push({ name: n, order, ratio: Math.max(-0.15, Math.min(0.15, l[at].rm / median(before.map(s => s.rm)) - 1)) });
    });
    const t = lasted.get(fecha), yesterday = addDays(fecha, -1), hours = mine.map(r => startHour(r[F.ID])).filter(h => h !== null);
    return { fecha, lifts, force: lifts.length >= 2 ? mean(lifts.map(l => l.ratio)) * 100 : null, sets: mine.length, pace: t && t.sets >= 6 ? t.minutes / t.sets : null,
      sleep: day(fecha, 'sleep'), hrv: day(fecha, 'hrv'), rhr: day(fecha, 'rhr'), energy: doc?.days ? readiness(doc, fecha)?.score ?? null : null, steps: day(yesterday, 'steps'), kcal: day(yesterday, 'kcal'), prot: day(yesterday, 'prot'),
      rest: i ? Math.min(14, daysBetween(dates[i - 1], fecha)) : null, hour: hours.length ? Math.min(...hours) : null, walk: walks.has(fecha) ? 1 : 0, pause: pauses.get(fecha) ?? null, warm: firstWarm && fecha >= firstWarm ? (warmed.has(fecha) ? 1 : 0) : null };
  });
}
export const OUTCOMES = { force: { unit: '%', min: 1, good: 1 }, sets: { unit: 'series', min: 1.5, good: 1 }, pace: { unit: 'min por serie', min: 0.3, good: -1 } };
export const FACTORS = { sleep: { health: true }, energy: { health: true }, hrv: { health: true }, rhr: { health: true }, kcal: { health: true }, prot: { health: true }, steps: { health: true }, rest: {}, hour: {}, walk: { cut: 1 }, warm: { cut: 1 }, pause: { skip: 'pace' } };
export const SIDE = 6;
// Chance of a gap this big if the factor did nothing: shuffles the sessions, always with the same seed.
function shuffled(a, b, runs = 1500) {
  const all = [...a, ...b], real = Math.abs(mean(a) - mean(b)); let seed = 20261224, hits = 0;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < runs; k++) {
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    if (Math.abs(mean(all.slice(0, a.length)) - mean(all.slice(a.length))) >= real - 1e-12) hits++;
  }
  return (hits + 1) / (runs + 1);
}
export function patterns(list) {
  const out = [];
  for (const [factor, f] of Object.entries(FACTORS)) for (const outcome of Object.keys(OUTCOMES)) {
    if (f.skip === outcome) continue;
    const l = list.filter(s => s[factor] !== null && s[outcome] !== null), cut = f.cut ?? median(l.map(s => s[factor]));
    let high = l.filter(s => s[factor] >= cut), low = l.filter(s => s[factor] < cut);
    // Many equal values (one day of rest): the cut goes just above them.
    if (f.cut === undefined && low.length < l.length / 3) { high = l.filter(s => s[factor] > cut); low = l.filter(s => s[factor] <= cut); }
    const base = { factor, outcome, n: l.length, high: high.length, low: low.length, health: Boolean(f.health) };
    if (Math.min(high.length, low.length) < SIDE) { out.push({ ...base, level: 'faltan' }); continue; }
    const a = high.map(s => s[outcome]), b = low.map(s => s[outcome]);
    out.push({ ...base, cut: (Math.min(...high.map(s => s[factor])) + Math.max(...low.map(s => s[factor]))) / 2, a: mean(a), b: mean(b), diff: mean(a) - mean(b), p: shuffled(a, b), dots: l.map(s => ({ x: s[factor], y: s[outcome], fecha: s.fecha })) });
  }
  // Looking at many pairs finds something by luck: the bar rises with the number of pairs (Benjamini-Hochberg).
  const tested = out.filter(x => x.p !== undefined).sort((x, y) => x.p - y.p); let q = 1;
  for (let i = tested.length - 1; i >= 0; i--) { q = Math.min(q, tested[i].p * tested.length / (i + 1)); const x = tested[i], big = Math.abs(x.diff) >= OUTCOMES[x.outcome].min; x.q = q; x.level = q <= 0.1 && big ? 'claro' : x.p <= 0.1 && big ? 'apunta' : 'nada'; }
  return out;
}

// ---------- Records that look wrong ----------
export const findingKey = f => `${f.kind}|${f.name}|${f.fecha || f.to || ''}`;
const pairIn = text => [...String(text || '').matchAll(/(\d{1,2}) ?x ?(\d+(?:[.,]\d+)?)/gi)].map(m => ({ reps: +m[1], kg: +m[2].replace(',', '.') }));
export function audit(rows, today, reviewed = []) {
  const out = [], names = [...new Set(rows.filter(r => !isWalk(r)).map(r => r[F.EJ]))].filter(Boolean), done = new Set(reviewed);
  for (const name of names) {
    if (muscleOf(name) === 'gemelo') continue; // Calves change a lot with the machine and the range: a big jump there means nothing.
    const l = sessionMeasures(rows, name).filter(s => s.rm && s.fecha >= '2022');
    l.forEach((s, i) => {
      const near = [...l.slice(Math.max(0, i - 4), i), ...l.slice(i + 1, i + 5)].map(x => x.rm);
      if (near.length < 4) return;
      const usual = median(near), ratio = s.rm / usual;
      if (ratio < 1.4 && ratio > 0.62) return;
      if (s.series.some(r => /^corregido|· corregido/i.test(String(r[F.NOTA] || '')))) return; // Already looked at.
      const series = s.series, note = series.find(r => r[F.NOTA])?.[F.NOTA] || '', now = { reps: num(series[0][F.REPS]), kg: num(series[0][F.KG]) };
      // His own note often has the right figure in brackets; or the same set is under the sister machine that day.
      const alt = pairIn(note).find(p => (p.kg !== now.kg || p.reps !== now.reps) && Math.abs((e1rm(p.kg, p.reps, '') || 0) / usual - 1) < 0.25);
      const base = nameParts(name).base, twin = rows.find(r => r[F.FECHA] === s.fecha && r[F.EJ] !== name && nameParts(r[F.EJ]).base === base && num(r[F.KG]) === now.kg && num(r[F.REPS]) === now.reps)?.[F.EJ] || null;
      out.push({ kind: 'raro', name, fecha: s.fecha, ratio, usual, now, note, ids: series.map(r => r[F.ID]), fix: alt || null, twin, seconds: /\d ?(s|seg|segundos|")\b/i.test(note) });
    });
  }
  for (const r of rows) if (!isWalk(r) && num(r[F.REPS]) > 30 && num(r[F.KG]) !== null && num(r[F.KG]) <= 2 && num(r[F.KG]) > 0 && !out.some(f => f.kind === 'cambiado' && f.name === r[F.EJ] && f.fecha === r[F.FECHA])) {
    const series = rows.filter(x => x[F.EJ] === r[F.EJ] && x[F.FECHA] === r[F.FECHA]);
    out.push({ kind: 'cambiado', name: r[F.EJ], fecha: r[F.FECHA], now: { reps: num(r[F.REPS]), kg: num(r[F.KG]) }, note: r[F.NOTA] || '', ids: series.map(x => x[F.ID]), fix: null });
  }
  // The same machine under two names: one without the gym, or the gym written in two ways.
  const words = g => new Set(clean(g).toLowerCase().split(' ')), inside = (a, b) => a.size < b.size && [...a].every(w => b.has(w)), parts = names.map(n => ({ n, ...splitName(n) })), gyms = [...new Set(parts.map(p => p.gym).filter(Boolean))];
  for (const p of parts) for (const q of parts) if (p !== q && !p.gym && q.gym && p.machine && p.base === q.base && p.machine === q.machine && p.variant === q.variant) out.push({ kind: 'nombre', name: p.n, to: q.n, rows: rows.filter(r => r[F.EJ] === p.n).length });
  for (const a of gyms) for (const b of gyms) if (inside(words(a), words(b))) { const l = parts.filter(p => p.gym === a).map(p => p.n); out.push({ kind: 'gimnasio', name: a, to: b, names: l, rows: rows.filter(r => l.includes(r[F.EJ])).length }); }
  return out.filter(f => !done.has(findingKey(f))).sort((a, b) => ((b.fecha || '9') > (a.fecha || '9') ? 1 : -1));
}
// Patterns and forecasts leave out what looks wrong until he says it is right.
export function trusted(rows, findings) {
  const out = new Set(findings.filter(f => f.ids).flatMap(f => f.ids));
  return out.size ? rows.filter(r => !out.has(r[F.ID])) : rows;
}

// ---------- The year, a square per day ----------
export function calendar(rows, today, weeks = 26) {
  const monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7)), from = addDays(monday, -7 * (weeks - 1)), sets = new Map();
  for (const r of rows) if (!isWalk(r) && r[F.FECHA] >= from && r[F.FECHA] <= today) sets.set(r[F.FECHA], (sets.get(r[F.FECHA]) || 0) + 1);
  return { from, days: Array.from({ length: weeks * 7 }, (_, i) => { const d = addDays(from, i); return { fecha: d, sets: sets.get(d) || 0, future: d > today }; }), total: sets.size };
}
