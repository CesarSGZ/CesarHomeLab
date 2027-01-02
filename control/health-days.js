// One day, one week or one month looked at closely: what there was, what was out of the ordinary, what may explain it, and
// how a metric goes with his training. Pure logic. Nothing here is called a cause.
import { F, num, isWalk, movedKg, sessionMeasures } from './training-model.js';
import { addDays, daysBetween, mean, median } from './health-model.js';
import { LINKS, METRICS, chance, pointsFor, usual } from './health-insights.js';

// ---------- Training, day by day, the old spreadsheet included ----------
// `force`: his best estimated one-rep max of each lift against his own last three times (90 days at most), in %.
export function trainingDays(rows) {
  const out = {}, lifts = new Map();
  for (const r of rows) {
    if (isWalk(r) || !r[F.EJ] || !num(r[F.REPS])) continue;
    const d = out[r[F.FECHA]] ||= { sets: 0, kg: 0, lifts: [] }; d.sets++; d.kg += movedKg(r) || 0;
    lifts.set(r[F.EJ], true);
  }
  for (const name of lifts.keys()) {
    const l = sessionMeasures(rows, name).filter(s => s.rm);
    l.forEach((s, i) => {
      const before = l.slice(Math.max(0, i - 3), i).filter(b => b.fecha >= addDays(s.fecha, -90)), best = s.series.reduce((a, r) => ((num(r[F.KG]) || 0) > (num(a[F.KG]) || 0) ? r : a));
      out[s.fecha]?.lifts.push({ name, sets: s.series.length, kg: num(best[F.KG]), reps: num(best[F.REPS]), ratio: before.length ? Math.max(-15, Math.min(15, (s.rm / median(before.map(b => b.rm)) - 1) * 100)) : null });
    });
  }
  for (const d of Object.values(out)) { const l = d.lifts.filter(x => x.ratio !== null); d.kg = Math.round(d.kg); d.force = l.length >= 2 ? mean(l.map(x => x.ratio)) : null; }
  return out;
}
// How hard each workout was for him: by sets, against his own eight before it.
export function loadOf(gym, day) {
  const now = gym[day]; if (!now) return null;
  const before = Object.keys(gym).filter(d => d < day && d >= addDays(day, -120)).sort().slice(-8).map(d => gym[d].sets);
  if (before.length < 4) return 'normal';
  const u = median(before); return now.sets >= u * 1.15 ? 'fuerte' : now.sets <= u * 0.7 ? 'suave' : 'normal';
}

// ---------- One metric on one day ----------
export function against(days, f, day) {
  const v = days[day]?.[f]; if (v === undefined) return null;
  const u = usual(days, f, day), diff = u.v === null ? null : v - u.v;
  return { f, v, usual: u.v, diff, far: diff !== null && Math.abs(diff) >= Math.max(METRICS[f].min, u.spread) };
}
// What may have moved it. First what usually goes together in his own data and that day was out of the ordinary, in the
// direction that fits; then what was simply different that day, said as a coincidence.
export function reasons(days, f, day, found = []) {
  const now = against(days, f, day); if (!now?.far) return [];
  const level = new Map(found.filter(l => l.y === f).map(l => [l.x, l])), out = [];
  for (const [x, y, lag] of LINKS) {
    if (y !== f) continue;
    const when = addDays(day, -lag), link = level.get(x), known = link && ['claro', 'apunta'].includes(link.level);
    if (x === 'gym') { const yes = days[when]?.gymsets > 0; if (known && Math.sign(link.diff) * (yes ? 1 : -1) === Math.sign(now.diff)) out.push({ x, lag, yes, known: true, level: link.level }); continue; }
    const c = against(days, x, when); if (!c?.far) continue;
    if (known) { if (Math.sign(link.diff) * Math.sign(c.diff) === Math.sign(now.diff)) out.push({ x, lag, diff: c.diff, known: true, level: link.level }); } else if (!link || link.level === 'faltan') out.push({ x, lag, diff: c.diff, known: false });
  }
  return out.sort((a, b) => b.known - a.known).slice(0, 3);
}

// ---------- A week or a month ----------
export function summary(days, gym, from, to) {
  const f = {}, all = Object.keys(days).filter(d => d >= from && d <= to);
  for (const k of Object.keys(METRICS)) { const l = all.filter(d => days[d][k] !== undefined).map(d => days[d][k]); if (l.length) f[k] = { v: mean(l), n: l.length }; }
  const g = Object.keys(gym).filter(d => d >= from && d <= to), force = g.map(d => gym[d].force).filter(v => v !== null);
  return { metrics: f, workouts: g.length, sets: g.length ? mean(g.map(d => gym[d].sets)) : null, force: force.length >= 2 ? mean(force) : null };
}

// ---------- With the training ----------
// The night, and the pulse he wakes up with, belong to the day he trains; food and steps count from the day before.
export const BEFORE = { sleep: 0, deep: 0, rem: 0, awake: 0, bed: 0, wake: 0, hrv: 0, rhr: 0, steps: 1, kcal: 1, carb: 1, prot: 1, water: 1 };
export const AFTER = ['sleep', 'deep', 'rem', 'awake', 'bed', 'hrv', 'rhr'];
export const HALF = 8;
const grade = (p, big) => (big && p <= 0.02 ? 'claro' : big && p <= 0.08 ? 'apunta' : 'nada');
// Does he lift more after a high value than after a low one?
export function beforeTraining(days, gym, f, today) {
  if (!(f in BEFORE)) return null;
  const dots = Object.keys(gym).filter(d => d <= today && gym[d].force !== null).sort().map(d => ({ day: d, x: days[addDays(d, -BEFORE[f])]?.[f], y: gym[d].force })).filter(p => p.x !== undefined);
  const base = { n: dots.length, need: 2 * HALF, dots }; if (dots.length < 2 * HALF) return { ...base, level: 'faltan' };
  const cut = median(dots.map(p => p.x)); let high = dots.filter(p => p.x >= cut), low = dots.filter(p => p.x < cut);
  if (low.length < HALF) { high = dots.filter(p => p.x > cut); low = dots.filter(p => p.x <= cut); }
  if (Math.min(high.length, low.length) < HALF) return { ...base, level: 'faltan' };
  const a = mean(high.map(p => p.y)), b = mean(low.map(p => p.y)), p = chance(high.map(q => q.y), low.map(q => q.y));
  return { ...base, cut: (Math.min(...high.map(q => q.x)) + Math.max(...low.map(q => q.x))) / 2, high: a, low: b, highs: high.length, lows: low.length, diff: a - b, p, level: grade(p, Math.abs(a - b) >= 1) };
}
// The night after training hard, after training and after resting. Each night against his own two weeks around it.
export function afterTraining(days, gym, f, today) {
  if (!AFTER.includes(f)) return null;
  const first = Object.keys(gym).sort()[0], l = pointsFor(days, f, '', today), box = { descanso: [], entreno: [], fuerte: [] };
  for (const p of l) {
    const eve = addDays(p.day, -1); if (!first || eve < first) continue;
    const near = l.filter(q => q.day !== p.day && Math.abs(daysBetween(q.day, p.day)) <= 14).map(q => q.v); if (near.length < 4) continue;
    const load = loadOf(gym, eve); box[!load ? 'descanso' : load === 'fuerte' ? 'fuerte' : 'entreno'].push(p.v - median(near));
  }
  const on = [...box.entreno, ...box.fuerte], n = on.length + box.descanso.length, least = Math.min(on.length, box.descanso.length);
  if (least < HALF) return { n, least, need: HALF, level: 'faltan' };
  const diff = mean(on) - mean(box.descanso), p = chance(on, box.descanso);
  return { n, diff, p, level: grade(p, Math.abs(diff) >= METRICS[f].min), groups: Object.entries(box).filter(([, v]) => v.length >= 4).map(([id, v]) => ({ id, n: v.length, v: mean(v) })) };
}
