// How long he rests between sets and how much is enough for each lift. The moment of every set is inside its id, so the
// real rest counts, whatever the timer said. Pure logic.
//
// The cost of a short rest fades as it gets longer: loss = b · e^(−rest / FADE). Only b is learnt. It starts from a general
// reference for that kind of lift, moves with his sets of similar lifts, and then with his sets of that very lift. The
// ideal rest is the shortest one that leaves only SPARE % of strength on the table.
import { F, num, e1rm, isWalk, nameParts } from './training-model.js';
import { helpersOf } from './training-insights.js';
import { median, mean } from './health-model.js';

const FADE = 75, SPARE = 0.75, LOW = 60, HIGH = 300;
const KINDS = { fuerte: 240, grande: 180, aislado: 120 };
const loggedAt = id => (/^a[0-9a-z]{6,}$/.test(String(id)) ? parseInt(String(id).slice(1, -5), 36) : null);
const costOf = rest => SPARE * Math.exp(rest / FADE);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ONE_SIDE = /unilateral|individual|una pierna|un brazo/i;
const BIG = /press|remo|row|pulldown|domin|fondos|flexion|sentadilla|squat|hacka|prensa|deadlift|peso muerto|zancada|hip thrust|b[uú]lgara/i, SMALL = /gemel|abs |curl|extens|raise/i;

export function kindOf(name, reps = 8) {
  const base = nameParts(name).base;
  const big = !SMALL.test(`${base} `) && (BIG.test(base) || helpersOf(name).length > 1);
  return big ? (reps <= 5 ? 'fuerte' : 'grande') : 'aislado';
}
// Every rest that can be measured: two sets of the same lift, one right after the other. Sets typed in together at the end
// say nothing about rest, and neither does the gap before such a group. The time under the bar is taken off: 3 s per rep.
export function restSamples(rows) {
  const byDate = new Map(), out = [];
  for (const r of rows) { const t = loggedAt(r[F.ID]); if (t && !isWalk(r)) { if (!byDate.has(r[F.FECHA])) byDate.set(r[F.FECHA], []); byDate.get(r[F.FECHA]).push({ t, r }); } }
  for (const [fecha, l] of byDate) {
    l.sort((a, b) => a.t - b.t);
    const gap = i => (i > 0 && i < l.length ? (l[i].t - l[i - 1].t) / 1000 : Infinity);
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1].r, b = l[i].r, g = gap(i), reps = num(b[F.REPS]) || 0;
      if (a[F.EJ] !== b[F.EJ] || g < 45 || g > 900 || gap(i - 1) < 45 || gap(i + 1) < 45) continue;
      const rest = Math.round(g - Math.min(g * 0.6, reps * 3 * (ONE_SIDE.test(b[F.EJ]) ? 2 : 1)));
      const x = e1rm(a[F.KG], a[F.REPS], a[F.RPE]), y = e1rm(b[F.KG], b[F.REPS], b[F.RPE]), ratio = num(b[F.KG]) / num(a[F.KG]);
      const fair = x && y && Math.abs(ratio - 1) <= 0.15 && !/drop/i.test(`${a[F.NOTA] || ''} ${b[F.NOTA] || ''}`);
      out.push({ fecha, name: b[F.EJ], id: b[F.ID], rest, effort: num(a[F.RPE]), change: fair ? clamp((y / x - 1) * 100, -12, 12) : null });
    }
  }
  return out;
}
// One step of learning: what was believed about b, and a group of sets. Each lift is compared with itself, and a set after
// a harder one is expected to drop more whatever the rest. Rests under 90 s count as 90 and a change as 6 % at most, so one
// odd set cannot move the answer by itself.
function learn(prior, samples, noise) {
  const by = Map.groupBy ? Map.groupBy(samples, s => s.name) : samples.reduce((m, s) => m.set(s.name, [...(m.get(s.name) || []), s]), new Map());
  let xx = 0, xe = 0, ee = 0, xy = 0, ey = 0;
  for (const l of by.values()) {
    if (l.length < 2) continue;
    const X = l.map(s => -Math.exp(-Math.max(s.rest, 90) / FADE)), E = l.map(s => (s.effort ?? 8.5) - 8.5), Y = l.map(s => clamp(s.change, -6, 6)), mx = mean(X), me = mean(E), my = mean(Y);
    l.forEach((s, i) => { const x = X[i] - mx, e = E[i] - me, y = Y[i] - my; xx += x * x; xe += x * e; ee += e * e; xy += x * y; ey += e * y; });
  }
  const v = noise * noise, a = xx / v + 1 / prior.sd ** 2, c = xe / v, d = ee / v + 1, p = xy / v + prior.b / prior.sd ** 2, q = ey / v, det = a * d - c * c;
  return { b: (p * d - c * q) / det, sd: Math.sqrt(d / det) };
}
const idealOf = b => clamp(FADE * Math.log(Math.max(b, 1e-6) / SPARE), LOW, HIGH);
const round = s => Math.round(s / 15) * 15;

// `odd` are days he marked as hurried or distracted: what the rest did to the set is as true as any other day, so they
// teach the same, but they are not how he usually rests.
// The ideal rest of one lift, recalculated from every set he has logged. `sure` goes from 0 (only the reference) to 1.
export function idealRest(samples, name, reps = 8, odd = new Set()) {
  const kind = kindOf(name, reps), start = KINDS[kind], good = samples.filter(s => s.change !== null), b0 = costOf(start), first = { b: b0, sd: b0 * 0.6 };
  const spread = good.length >= 15 ? Math.sqrt(mean(good.map(s => (s.change - mean(good.map(x => x.change))) ** 2))) : 3, noise = clamp(spread, 2, 5);
  const mine = good.filter(s => s.name === name), like = good.filter(s => s.name !== name && (kindOf(s.name) === 'aislado') === (kind === 'aislado'));
  const group = learn(first, like, noise), own = learn({ b: group.b, sd: Math.hypot(group.sd, b0 * 0.25) }, mine, noise);
  const all = samples.filter(s => s.name === name && !odd.has(s.fecha)).slice(-12), seconds = round(idealOf(own.b)), sure = clamp(1 - own.sd / Math.hypot(first.sd, b0 * 0.25), 0, 1);
  return { name, kind, start, seconds, low: Math.min(seconds - 15, round(idealOf(own.b - own.sd))), high: Math.max(seconds + 15, round(idealOf(own.b + own.sd))), n: mine.length, similar: like.length, sure, stage: sure >= 0.5 && mine.length >= 20 ? 'tuyo' : sure >= 0.25 && mine.length + like.length >= 30 ? 'aprendiendo' : 'referencia', usual: all.length ? Math.round(median(all.map(s => s.rest))) : null };
}
// The last weeks as a whole: what he usually rests, how each length went, and the time over the ideal per workout.
export function restReport(rows, reps = {}, odd = new Set()) {
  const all = restSamples(rows), days = [...new Set(all.map(s => s.fecha))].filter(d => !odd.has(d)).sort(), recent = all.filter(s => days.slice(-12).includes(s.fecha));
  if (all.length < 10 || !recent.length) return null;
  const count = new Map(); recent.forEach(s => count.set(s.name, (count.get(s.name) || 0) + 1));
  const lifts = [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([n]) => idealRest(all, n, reps[n] || 8, odd)), ideal = new Map(lifts.map(l => [l.name, l.seconds]));
  const over = days.slice(-12).map(d => recent.filter(s => s.fecha === d && ideal.has(s.name)).reduce((t, s) => t + Math.max(0, s.rest - ideal.get(s.name)), 0) / 60);
  const good = all.filter(s => s.change !== null), bands = [[0, 150], [150, 240], [240, Infinity]].map(([from, to]) => { const l = good.filter(s => s.rest >= from && s.rest < to); return { from, to, n: l.length, change: l.length ? mean(l.map(s => s.change)) : null }; });
  return { n: all.length, usual: Math.round(median(recent.map(s => s.rest))), lifts, bands, spare: Math.round(median(over)) };
}
export const clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
