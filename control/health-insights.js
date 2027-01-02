// What the owner's days say when they are looked at together: every metric with its history, what is changing and what goes
// with what. Pure logic, no personal numbers. A link between two metrics is never called a cause.
import { addDays, daysBetween, mean, median } from './health-model.js';

// `sum`: it grows during the day, so today is not finished. `good`: the direction that is usually better, 0 if it depends.
// `min`: the smallest change worth telling.
export const METRICS = {
  steps: { name: 'Pasos', group: 'move', unit: '', sum: true, good: 1, min: 500 },
  dist: { name: 'Distancia', group: 'move', unit: 'km', digits: 1, sum: true, good: 1, min: 0.4 },
  floors: { name: 'Pisos subidos', group: 'move', unit: '', sum: true, good: 1, min: 2 },
  azm: { name: 'Minutos en zona activa', group: 'move', unit: 'min', sum: true, good: 1, min: 5 },
  mod: { name: 'Actividad moderada', group: 'move', unit: 'min', sum: true, good: 1, min: 5 },
  vig: { name: 'Actividad intensa', group: 'move', unit: 'min', sum: true, good: 1, min: 5 },
  sed: { name: 'Tiempo sentado', group: 'move', kind: 'time', sum: true, good: -1, min: 20 },
  active: { name: 'Calorías activas', group: 'move', unit: 'kcal', sum: true, good: 1, min: 50 },
  total: { name: 'Calorías gastadas', group: 'move', unit: 'kcal', sum: true, good: 0, min: 60 },
  sleep: { name: 'Sueño', group: 'sleep', kind: 'time', good: 1, min: 12 },
  deep: { name: 'Sueño profundo', group: 'sleep', kind: 'time', good: 1, min: 6 },
  rem: { name: 'Sueño REM', group: 'sleep', kind: 'time', good: 1, min: 6 },
  awake: { name: 'Despierto de noche', group: 'sleep', kind: 'time', good: -1, min: 5 },
  bed: { name: 'Hora de dormirte', group: 'sleep', kind: 'clock', good: 0, min: 15 },
  wake: { name: 'Hora de despertarte', group: 'sleep', kind: 'clock', good: 0, min: 15 },
  nap: { name: 'Siestas', group: 'sleep', kind: 'time', good: 0, min: 10 },
  hrv: { name: 'Variabilidad del pulso (HRV)', short: 'HRV', group: 'heart', unit: 'ms', good: 1, min: 3 },
  hrvdeep: { name: 'HRV en sueño profundo', group: 'heart', unit: 'ms', good: 1, min: 3 },
  rhr: { name: 'Pulso en reposo', group: 'heart', unit: 'ppm', good: -1, min: 1 },
  hravg: { name: 'Pulso medio del día', group: 'heart', unit: 'ppm', good: 0, min: 2 },
  hrmin: { name: 'Pulso más bajo', group: 'heart', unit: 'ppm', good: 0, min: 2 },
  hrmax: { name: 'Pulso más alto', group: 'heart', unit: 'ppm', good: 0, min: 5 },
  vo2: { name: 'Forma física (VO₂ máx)', short: 'VO₂ máx', group: 'heart', unit: '', digits: 1, good: 1, min: 0.5 },
  weight: { name: 'Peso', group: 'body', unit: 'kg', digits: 1, good: 0, min: 0.4 },
  fat: { name: 'Grasa corporal', group: 'body', unit: '%', digits: 1, good: 0, min: 0.5 },
  resp: { name: 'Respiración dormido', group: 'body', unit: 'rpm', digits: 1, good: 0, min: 0.4 },
  spo2: { name: 'Oxígeno en sangre', group: 'body', unit: '%', digits: 1, good: 1, min: 0.5 },
  spo2min: { name: 'Oxígeno más bajo', group: 'body', unit: '%', digits: 1, good: 1, min: 1 },
  temp: { name: 'Temperatura al dormir', group: 'body', unit: '°C', digits: 1, signed: true, good: 0, min: 0.2 },
  kcal: { name: 'Calorías comidas', group: 'food', unit: 'kcal', sum: true, good: 0, min: 100 },
  prot: { name: 'Proteína', group: 'food', unit: 'g', sum: true, good: 1, min: 8 },
  carb: { name: 'Hidratos', group: 'food', unit: 'g', sum: true, good: 0, min: 15 },
  lip: { name: 'Grasa comida', group: 'food', unit: 'g', sum: true, good: 0, min: 6 },
  water: { name: 'Agua', group: 'food', unit: 'ml', sum: true, good: 1, min: 200 },
  gymkg: { name: 'Kilos movidos', group: 'gym', unit: 'kg', sum: true, sparse: true, good: 1, min: 300 },
  gymsets: { name: 'Series', group: 'gym', unit: '', sum: true, sparse: true, good: 1, min: 1.5 }
};
export const GROUPS = { move: 'Movimiento', sleep: 'Sueño', heart: 'Corazón', body: 'Cuerpo', food: 'Comida', gym: 'Gimnasio' };

// The document's days with the gym and the scale added: one record per day with everything.
export function joinDays(doc, { gym = {}, weights = [] } = {}) {
  const days = {};
  for (const [d, v] of Object.entries(doc.days || {})) days[d] = { ...v };
  // The scale writes the time next to the date.
  for (const w of weights) { const d = String(w?.date).slice(0, 10); if (/^\d{4}-\d\d-\d\d$/.test(d) && +w.weight > 0) (days[d] ||= {}).weight ??= +w.weight; }
  for (const [d, g] of Object.entries(gym)) Object.assign(days[d] ||= {}, { gymkg: g.kg, gymsets: g.sets });
  // A day with nothing is a day without the phone or the band, not a day without moving.
  for (const v of Object.values(days)) for (const f of ['steps', 'dist', 'active', 'total', 'sed', 'kcal', 'prot', 'carb', 'lip', 'water', 'gymkg']) if (v[f] === 0) delete v[f];
  return days;
}
export const pointsFor = (days, f, from = '', to = '9999') => Object.keys(days).filter(d => d >= from && d <= to && days[d][f] !== undefined).sort().map(d => ({ day: d, v: days[d][f] }));
// The last day that is whole for this metric.
export const wholeDay = (f, today) => (METRICS[f].sum ? addDays(today, -1) : today);

// What is normal for him: the middle of the four weeks before, and how much it usually moves.
export function usual(days, f, before) {
  const l = pointsFor(days, f, addDays(before, -28), addDays(before, -1)).map(p => p.v);
  if (l.length < 5) return { v: null, spread: null, n: l.length };
  const v = median(l); return { v, spread: Math.max(1.48 * median(l.map(x => Math.abs(x - v))), METRICS[f].min / 2), n: l.length };
}

// ---------- History ----------
const monday = d => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
// `until` and `by` let him look at any stretch, by days, weeks or months.
export function history(days, f, range, today, { until = null, by: wanted = null } = {}) {
  const whole = wholeDay(f, today), end = until && until < whole ? until : whole, first = pointsFor(days, f)[0]?.day, from = range ? addDays(end, 1 - range) : first || end, l = pointsFor(days, f, from, end), long = daysBetween(from, end) + 1;
  const fits = { day: long <= 200, week: long >= 21 && long <= 800, month: long >= 80 }, can = ['day', 'week', 'month'].filter(b => fits[b]), by = can.includes(wanted) ? wanted : long <= 45 ? 'day' : long <= 240 ? 'week' : 'month', key = d => (by === 'day' ? d : by === 'week' ? monday(d) : `${d.slice(0, 7)}-01`), next = d => (by === 'day' ? addDays(d, 1) : by === 'week' ? addDays(d, 7) : `${addDays(d, 32).slice(0, 7)}-01`);
  const box = new Map(); for (const p of l) (box.get(key(p.day)) || box.set(key(p.day), []).get(key(p.day))).push(p.v);
  const list = []; if (l.length) for (let d = key(from); d <= end; d = next(d)) list.push({ day: d, v: box.has(d) ? mean(box.get(d)) : null, n: box.get(d)?.length || 0 });
  const before = range ? pointsFor(days, f, addDays(from, -range), addDays(from, -1)).map(p => p.v) : [], v = l.map(p => p.v), top = v.length ? l.reduce((a, p) => (p.v > a.v ? p : a)) : null, low = v.length ? l.reduce((a, p) => (p.v < a.v ? p : a)) : null;
  return { by, can, list, from, end, n: l.length, avg: mean(v), prev: before.length >= Math.min(10, range / 3) ? mean(before) : null, top, low };
}
export function weekdays(days, f, today, back = 182) {
  const box = Array.from({ length: 7 }, () => []);
  for (const p of pointsFor(days, f, addDays(today, -back), wholeDay(f, today))) box[(new Date(`${p.day}T12:00:00Z`).getUTCDay() + 6) % 7].push(p.v);
  return box.every(b => b.length >= 4) ? box.map(b => median(b)) : null;
}

// ---------- What is changing ----------
// Chance of a gap this big if nothing had changed: shuffles, always with the same seed.
export function chance(a, b, runs = 800) {
  const all = [...a, ...b], real = Math.abs(mean(a) - mean(b)), sum = all.reduce((t, v) => t + v, 0); let seed = 20261228, hits = 0;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < runs; k++) {
    let s = 0; for (let i = 0; i < a.length; i++) { const j = i + Math.floor(random() * (all.length - i)); [all[i], all[j]] = [all[j], all[i]]; s += all[i]; }
    if (Math.abs(s / a.length - (sum - s) / b.length) >= real - 1e-12) hits++;
  }
  return (hits + 1) / (runs + 1);
}
// Days with a pulse are days with something on the wrist; on the rest the phone counted, and only while he carried it.
export const worn = (days, l) => l.filter(d => days[d]?.hravg !== undefined || days[d]?.rhr !== undefined).length / (l.length || 1);
export function trends(days, today) {
  const out = [];
  for (const [f, m] of Object.entries(METRICS)) {
    const end = wholeDay(f, today), need = m.sparse || f === 'weight' ? 5 : 12, cut = (a, b) => { const l = pointsFor(days, f, addDays(end, a), addDays(end, b)); return Object.assign(l.map(p => p.v), { worn: worn(days, l.map(p => p.day)) }); }, now = cut(-27, 0), then = cut(-55, -28), year = cut(-392, -365);
    if (now.length < need) continue;
    const add = (kind, old) => { const a = mean(now), b = mean(old), diff = a - b; // Another device counts differently: that is not a change in him.
      if (m.group === 'move' && Math.abs(now.worn - old.worn) > 0.25) return;
      // Google has changed how it reckons the calories burnt: from one year to another they are not the same thing.
      if (f === 'total' && kind === 'year') return; if (old.length < need || Math.abs(diff) < m.min) return; const p = chance(now, old); if (p > 0.03) return; out.push({ f, kind, now: a, then: b, diff, tone: Math.sign(diff) * m.good, size: Math.abs(diff) / m.min, p }); };
    add('month', then); add('year', year);
  }
  return out.sort((a, b) => b.size - a.size);
}
// Last night far from what is normal for him. It says so and nothing else: it is not a diagnosis.
export function alerts(days, today) {
  const out = [];
  for (const f of ['rhr', 'hrv', 'resp', 'temp', 'spo2', 'sleep']) {
    const v = days[today]?.[f], u = usual(days, f, today); if (v === undefined || u.v === null || u.n < 10) continue;
    const z = (v - u.v) / u.spread; if (Math.abs(z) < 2.5 || Math.abs(v - u.v) < METRICS[f].min) continue;
    out.push({ f, v, usual: u.v, diff: v - u.v, bad: METRICS[f].good ? Math.sign(v - u.v) !== METRICS[f].good : true });
  }
  return out;
}
export function records(days, today) {
  const out = [];
  for (const f of ['steps', 'dist', 'azm', 'active', 'deep', 'hrv', 'vo2', 'gymkg']) {
    const l = pointsFor(days, f, '', wholeDay(f, today)); if (l.length < 60) continue;
    const top = l.reduce((a, p) => (p.v > a.v ? p : a)); if (daysBetween(top.day, today) <= 7) out.push({ f, ...top, since: l[0].day });
  }
  return out;
}

// ---------- What goes with what ----------
// [what comes first, what comes after, days between]. Sleep and pulse of the night belong to the day he wakes up.
export const LINKS = [
  ['steps', 'sleep', 1], ['azm', 'sleep', 1], ['gym', 'sleep', 1], ['bed', 'sleep', 0], ['kcal', 'sleep', 1], ['carb', 'sleep', 1],
  ['steps', 'deep', 1], ['gym', 'deep', 1], ['bed', 'deep', 0], ['bed', 'rem', 0],
  ['sleep', 'hrv', 0], ['bed', 'hrv', 0], ['gym', 'hrv', 1], ['azm', 'hrv', 1], ['kcal', 'hrv', 1], ['steps', 'hrv', 1],
  ['sleep', 'rhr', 0], ['bed', 'rhr', 0], ['gym', 'rhr', 1], ['steps', 'rhr', 1], ['kcal', 'rhr', 1],
  ['sleep', 'steps', 0], ['hrv', 'steps', 0], ['gym', 'steps', 0], ['gym', 'steps', 1], ['sleep', 'kcal', 0], ['steps', 'kcal', 0], ['gym', 'kcal', 0]
];
export const SIDE = 14;
// The rest of the pairs, to find what nobody thought of. Never two of the same family: more steps are more distance, and that says nothing.
const CAUSES = { move: ['steps', 'azm', 'vig', 'sed'], food: ['kcal', 'prot', 'carb', 'lip', 'water'], gym: ['gym'], sleep: ['sleep', 'deep', 'rem', 'bed', 'wake', 'nap'], heart: ['hrv', 'rhr'] }, EFFECTS = { sleep: ['sleep', 'deep', 'rem', 'awake'], heart: ['hrv', 'rhr'], body: ['weight', 'resp', 'temp'], move: ['steps', 'azm'], food: ['kcal', 'prot'] };
export const EXTRA = Object.entries(CAUSES).flatMap(([a, xs]) => Object.entries(EFFECTS).filter(([b]) => b !== a).flatMap(([b, ys]) => xs.flatMap(x => ys.map(y => [x, y, ['sleep', 'heart'].includes(a) || (a === 'gym' && b === 'food') || (a === 'move' && b === 'food') ? 0 : 1])))).filter(p => !LINKS.some(l => l.join() === p.join()));
export function links(days, today, back = 365, list = LINKS) {
  const from = addDays(today, -back), first = Object.keys(days).filter(d => days[d].gymsets > 0 && d >= from).sort()[0], cache = {};
  // Against his own two weeks around: a whole good season does not pass for the effect of one day.
  const flat = f => cache[f] ||= (() => { const l = pointsFor(days, f, from, wholeDay(f, today)), out = new Map(); l.forEach((p, i) => { const near = []; for (let k = i - 1; k >= 0 && daysBetween(l[k].day, p.day) <= 14; k--) near.push(l[k].v); for (let k = i + 1; k < l.length && daysBetween(p.day, l[k].day) <= 14; k++) near.push(l[k].v); if (near.length >= 6) out.set(p.day, { v: p.v, r: p.v - median(near) }); }); return out; })();
  const out = list.map(([x, y, lag]) => {
    const after = flat(y), gym = x === 'gym', cause = gym ? null : flat(x), raw = [];
    for (const [d, a] of after) { const before = addDays(d, -lag), c = gym ? (first && before >= first ? { r: days[before]?.gymsets > 0 ? 1 : -1 } : null) : cause.get(before); if (c) raw.push({ day: d, x: c.r, y: a.r }); }
    // Saturdays are Saturdays: each day is measured against the others of its weekday, or a weekday habit would pass for an effect.
    const week = Array.from({ length: 7 }, () => []); for (const p of raw) week[new Date(`${p.day}T12:00:00Z`).getUTCDay()].push(p);
    const pairs = week.flatMap(l => {
      if (gym) { const yes = l.filter(p => p.x > 0).map(p => p.y), no = l.filter(p => p.x < 0).map(p => p.y); if (Math.min(yes.length, no.length) < 3) return []; const mid = (median(yes) + median(no)) / 2; return l.map(p => ({ ...p, y: p.y - mid })); }
      if (l.length < 4) return []; const mx = median(l.map(p => p.x)), my = median(l.map(p => p.y)); return l.map(p => ({ ...p, x: p.x - mx, y: p.y - my })).filter(p => p.x !== 0);
    });
    const high = pairs.filter(p => p.x > 0).map(p => p.y), low = pairs.filter(p => p.x < 0).map(p => p.y), base = { x, y, lag, n: pairs.length, least: Math.min(high.length, low.length) };
    if (base.least < SIDE) return { ...base, level: 'faltan' };
    const quick = chance(high, low, 250); return { ...base, phone: gym && METRICS[y].group === 'move' && worn(days, pairs.map(p => p.day)) < 0.75, high: high.length, low: low.length, diff: mean(high) - mean(low), p: quick > 0.12 ? quick : chance(high, low, list.length > 40 ? 3000 : 1200) };
  });
  // Looking at many pairs finds something by luck: the bar rises with the number of pairs (Benjamini-Hochberg).
  const tested = out.filter(l => l.p !== undefined).sort((a, b) => a.p - b.p); let q = 1;
  for (let i = tested.length - 1; i >= 0; i--) { const t = tested[i], big = Math.abs(t.diff) >= METRICS[t.y].min; q = Math.min(q, t.p * tested.length / (i + 1)); t.level = q <= 0.1 && big ? 'claro' : t.p <= 0.05 && big ? 'apunta' : 'nada'; }
  return out;
}
export function toCsv(days) {
  const fields = Object.keys(METRICS).filter(f => Object.values(days).some(d => d[f] !== undefined));
  return [['fecha', ...fields].join(';'), ...Object.keys(days).sort().map(d => [d, ...fields.map(f => (days[d][f] === undefined ? '' : String(days[d][f]).replace('.', ',')))].join(';'))].join('\r\n');
}
