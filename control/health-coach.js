// What his days mean and where they are heading: weight and goal, food he did not write down, heart, sleep, what comes next and
// what he would not notice by himself. Pure logic, no personal numbers. Everything that is an estimate carries its margin.
import { addDays, daysBetween, foodDays, mean, median, weightLine } from './health-model.js';
import { METRICS, chance, pointsFor, usual, wholeDay, worn } from './health-insights.js';

const KCAL_KG = 7700, mad = (l, m = median(l)) => 1.48 * median(l.map(v => Math.abs(v - m))), weekday = d => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7, span = (end, n) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));

// ---------- Weight and goal ----------
export function weightStatus(points, goal, today) {
  const line = weightLine(points, today), recent = points.filter(([d]) => d > addDays(today, -28) && d <= today), last = points.at(-1) || null;
  if (!line) return { kind: 'few', n: recent.length, days: recent.length > 1 ? daysBetween(recent[0][0], recent.at(-1)[0]) : 0, last, target: goal?.weight || null };
  const x = recent.map(([d]) => daysBetween(today, d)), mx = mean(x), sx = Math.sqrt(x.reduce((t, v) => t + (v - mx) ** 2, 0)), rest = recent.map((p, i) => p[1] - line.now - line.week / 7 * x[i]);
  // Water moves whole days together, so the margin is wider than the textbook one.
  const margin = Math.max(0.05, 7 * 1.64 * 1.4 * Math.max(0.25, mad(rest, 0)) / sx), low = line.week - margin, high = line.week + margin;
  const kind = high < 0 && line.week <= -0.1 ? 'down' : low > 0 && line.week >= 0.1 ? 'up' : margin <= 0.35 ? 'flat' : 'unsure', target = goal?.weight || null, left = target === null ? null : target - line.now;
  const out = { kind, now: line.now, week: line.week, low, high, margin, n: line.n, last, target, left, month: { v: line.now + line.week * 4, low: line.now + low * 4, high: line.now + high * 4 } };
  if (left === null) return out;
  if (Math.abs(left) <= 0.4) return { ...out, there: true };
  const toward = Math.sign(left), speed = line.week * toward, fast = (toward > 0 ? high : -low), slow = (toward > 0 ? low : -high), date = v => addDays(today, Math.min(1500, Math.round(Math.abs(left) / v * 7)));
  // The pace that keeps most of the muscle: half a per cent a week going down, a quarter going up.
  const pace = (toward > 0 ? 0.0025 : 0.005) * line.now;
  return { ...out, toward, eta: speed >= 0.05 ? date(speed) : null, soon: fast >= 0.05 ? date(fast) : null, late: slow >= 0.05 ? date(slow) : null, plan: date(pace), pace: pace * toward, extra: Math.round((pace * toward - line.week) * KCAL_KG / 7 / 50) * 50, hurry: speed > (toward > 0 ? 0.005 : 0.01) * line.now };
}
// What he must be eating for the scale to move like this, written down or not: what he burns plus what his body gains or loses.
export function impliedIntake(status, days, formula, today) {
  if (!('week' in status)) return null;
  const l = span(addDays(today, -1), 28).filter(d => days[d]?.total > 0 && days[d]?.hravg !== undefined).map(d => days[d].total), device = l.length >= 14, burn = device ? mean(l) : formula;
  if (!burn) return null;
  const change = status.week * KCAL_KG / 7, wide = burn * 0.1 + status.margin * KCAL_KG / 7 * 0.6, r = v => Math.round(v / 50) * 50;
  return { burn: r(burn), device, eats: r(burn + change), low: r(burn + change - wide), high: r(burn + change + wide), change: r(change) };
}

// ---------- Days without food written down ----------
export const FOOD_NEED = 8;
export function foodGaps(doc, points, today, burn = null) {
  const end = addDays(today, -1), all = span(end, 120), first = all.find(d => doc.days[d]?.kcal > 0); if (!first) return null;
  const range = all.filter(d => d >= first), good = new Set(foodDays(doc, range).filter(d => d.counts).map(d => d.day)), gaps = range.filter(d => !good.has(d)), weight = new Map(points);
  const by = Array.from({ length: 7 }, (_, k) => { const l = range.filter(d => weekday(d) === k); return { n: l.length, share: l.length ? l.filter(d => !good.has(d)).length / l.length : 0 }; });
  // From one morning to the next: the day in between was written down or it was not.
  const jump = l => l.filter(d => weight.has(d) && weight.has(addDays(d, 1))).map(d => weight.get(addDays(d, 1)) - weight.get(d)), yes = jump([...good]), no = jump(gaps);
  const out = { days: range.length, logged: good.size, gaps: gaps.length, worst: by.every(b => b.n >= 3) ? by.map((b, k) => ({ k, share: b.share })).filter(b => b.share >= 0.4 && b.share >= gaps.length / range.length * 1.5).sort((a, b) => b.share - a.share)[0]?.k ?? null : null, yes: yes.length, no: no.length, jump: null, kcal: null };
  if (Math.min(yes.length, no.length) >= FOOD_NEED) { const a = mean(no), b = mean(yes), p = chance(no, yes); out.jump = { gap: a, logged: b, diff: a - b, p, level: p <= 0.05 && Math.abs(a - b) >= 0.15 ? 'claro' : p <= 0.15 && Math.abs(a - b) >= 0.1 ? 'apunta' : 'nada' }; }
  // The sum: what the whole month needed, minus what is written, is what the empty days had.
  const month = span(end, 28).filter(d => d >= first), eaten = foodDays(doc, month).filter(d => d.counts), empty = month.length - eaten.length, line = weightLine(points, today);
  if (burn && line && month.length >= 21 && eaten.length >= 7 && empty >= 5) { const logged = mean(eaten.map(d => d.kcal)), gap = ((burn + line.week * KCAL_KG / 7) * month.length - logged * eaten.length) / empty, wide = burn * 0.1 * month.length / empty; if (gap > 500 && gap < 7000) out.kcal = { gap: Math.round(gap / 50) * 50, logged: Math.round(logged / 50) * 50, wide: Math.round(wide / 50) * 50, sure: Math.abs(gap - logged) > wide }; }
  const fri = foodDays(doc, span(end, 56)).filter(d => d.counts), we = fri.filter(d => weekday(d.day) >= 5).map(d => d.kcal), wk = fri.filter(d => weekday(d.day) < 5).map(d => d.kcal);
  if (we.length >= 5 && wk.length >= 12 && Math.abs(mean(we) - mean(wk)) >= 150 && chance(we, wk) <= 0.05) out.weekend = Math.round((mean(we) - mean(wk)) / 10) * 10;
  return out;
}

// ---------- Strength while the weight moves ----------
// `sets` are [day, exercise, kg, reps]. The best estimated single of each lift, six weeks against the six before.
export function strengthShift(sets, today) {
  const a = {}, b = {}; for (const [day, name, kg, reps] of sets) { const ago = daysBetween(day, today); if (!(kg > 0) || !(reps > 0) || reps > 15 || ago < 0 || ago >= 84) continue; const box = ago < 42 ? a : b; box[name] = Math.max(box[name] || 0, kg * (1 + reps / 30)); }
  const l = Object.keys(a).filter(n => b[n]).map(n => a[n] / b[n] - 1); return l.length >= 4 ? { change: median(l), n: l.length } : null;
}

// ---------- Heart ----------
export function heart(days, moves, today) {
  const out = {}, z = f => { const v = days[today]?.[f], u = usual(days, f, today); return v === undefined || u.v === null || u.n < 10 ? null : { v, usual: u.v, z: (v - u.v) / u.spread }; };
  // One sign alone happens any night; several at once are worth saying.
  const signs = [['rhr', 1], ['hrv', -1], ['resp', 1], ['temp', 1]].map(([f, way]) => ({ f, way, ...z(f) })).filter(s => s.z !== undefined), odd = signs.filter(s => s.z * s.way >= 1.5);
  if (signs.length >= 3) out.strain = { level: odd.length >= 3 ? 'alto' : odd.length === 2 ? 'medio' : 'nada', signs: odd };
  // Seven nights against the two months before: the way the variability is read, because a single night jumps too much.
  const log = (a, b) => pointsFor(days, 'hrv', addDays(today, a), addDays(today, b)).map(p => Math.log(p.v)), week = log(-6, 0), base = log(-66, -7);
  if (week.length >= 4 && base.length >= 21) { const m = mean(base), sd = Math.sqrt(mean(base.map(v => (v - m) ** 2))), d = (mean(week) - m) / (sd || 1); out.hrv = { now: Math.exp(mean(week)), low: Math.exp(m - 0.5 * sd), high: Math.exp(m + 0.5 * sd), level: d < -0.5 ? 'baja' : d > 0.5 ? 'alta' : 'normal' }; }
  // Metres for each heartbeat while walking: the same walk with fewer beats is a fitter heart.
  const walks = Object.entries(moves || {}).flatMap(([d, l]) => l.filter(m => /WALK/.test(m.kind) && m.hr && m.km && m.min >= 10).map(m => ({ ago: daysBetween(d, today), v: m.km * 1000 / (m.hr * m.min) }))), now = walks.filter(w => w.ago < 42).map(w => w.v), then = walks.filter(w => w.ago >= 42 && w.ago < 126).map(w => w.v);
  out.walks = { n: now.length, before: then.length }; if (now.length >= 8 && then.length >= 8) Object.assign(out.walks, { now: mean(now), then: mean(then), change: mean(now) / mean(then) - 1, p: chance(now, then) });
  return out;
}

// ---------- Sleep ----------
export function sleep(days, today) {
  const l = pointsFor(days, 'sleep', addDays(today, -13), today); if (l.length < 5) return { n: l.length };
  const long = pointsFor(days, 'sleep', addDays(today, -89), today).map(p => p.v).sort((a, b) => a - b), need = long.length >= 28 ? Math.max(420, Math.min(510, Math.round(long[Math.floor(long.length * 0.75)] / 5) * 5)) : 480;
  const of = (f, free) => pointsFor(days, f, addDays(today, -41), today).filter(p => free === undefined || (weekday(p.day) >= 5) === free).map(p => p.v), bed = of('bed').slice(-14), up = f => { const v = of('wake', f); return v.length >= 3 ? median(v) : null; }, free = weekday(addDays(today, 1)) >= 5, wake = up(free) ?? (of('wake').length >= 5 ? median(of('wake')) : null), awake = median(of('awake')) ?? 20;
  const avg = mean(l.map(p => p.v)), out = { n: l.length, avg, need, own: long.length >= 28, short: Math.round(need - avg) };
  if (bed.length >= 7) { const m = mean(bed); out.swing = Math.round(Math.sqrt(mean(bed.map(v => (v - m) ** 2)))); }
  if (wake !== null) Object.assign(out, { wake, tonight: Math.round((wake - need - awake) / 5) * 5 });
  const mid = f => { const a = of('bed', f), b = of('wake', f); return Math.min(a.length, b.length) >= 4 ? (median(a) + median(b)) / 2 : null; }, w = mid(false), e = mid(true); if (w !== null && e !== null) out.jetlag = Math.round(e - w);
  return out;
}

// ---------- What comes next ----------
// Tomorrow from his last four weeks and that weekday. Before showing it, it predicts the last months day by day without
// looking ahead: that is the margin it carries, and if the weekday does not help, it is left out.
export function forecast(days, f, today) {
  const end = wholeDay(f, today), all = pointsFor(days, f, addDays(end, -270), end), goal = addDays(end, METRICS[f].sum ? 2 : 1), at = (l, day, week) => {
    const recent = l.filter(p => daysBetween(p.day, day) <= 28).map(p => p.v); if (recent.length < 10) return null; const m = median(recent); if (!week) return m;
    const same = l.filter(p => daysBetween(p.day, day) <= 84), base = median(same.map(p => p.v)), r = same.filter(p => weekday(p.day) === weekday(day)).map(p => p.v - base); return m + (r.length >= 4 ? median(r) * r.length / (r.length + 4) : 0);
  };
  if (all.length < 40) return null;
  const tests = [[], []]; for (let i = 28; i < all.length; i++) { const past = all.slice(Math.max(0, i - 84), i), a = at(past, all[i].day, false), b = at(past, all[i].day, true); if (a === null || b === null) continue; tests[0].push(Math.abs(a - all[i].v)); tests[1].push(Math.abs(b - all[i].v)); }
  if (tests[0].length < 20) return null;
  const week = mean(tests[1]) < mean(tests[0]) * 0.97, v = at(all, goal, week), errors = tests[week ? 1 : 0]; if (v === null) return null;
  return { f, day: goal, v, err: median(errors), tests: errors.length, week };
}

// ---------- What he would not notice ----------
// The week when a level changed for good: the split of the weeks that explains most, against shuffled weeks.
export function turningPoint(days, f, today) {
  const l = pointsFor(days, f, addDays(today, -540), wholeDay(f, today)), box = new Map(); for (const p of l) { const k = addDays(p.day, -weekday(p.day)); (box.get(k) || box.set(k, []).get(k)).push(p); }
  const weeks = [...box].filter(([, x]) => x.length >= 4).map(([day, x]) => ({ day, v: mean(x.map(p => p.v)), worn: worn(days, x.map(p => p.day)) })); if (weeks.length < 16) return null;
  const best = list => { let top = { s: 0 }; const n = list.length, sum = list.reduce((a, b) => a + b, 0); let a = 0; for (let i = 0; i < n; i++) { if (i >= 5 && n - i >= 5) { const s = Math.abs(a / i - (sum - a) / (n - i)) * Math.sqrt(i * (n - i) / n); if (s > top.s) top = { s, i }; } a += list[i]; } return top; };
  const v = weeks.map(w => w.v), top = best(v); if (!top.i) return null;
  let seed = 77, hits = 0; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // Shuffled in blocks of three weeks: neighbouring weeks look alike and that alone is not a turning point.
  for (let k = 0; k < 300; k++) { const blocks = []; for (let i = 0; i < v.length; i += 3) blocks.push(v.slice(i, i + 3)); for (let i = blocks.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; } if (best(blocks.flat()).s >= top.s) hits++; }
  const a = weeks.slice(0, top.i), b = weeks.slice(top.i), before = mean(a.map(w => w.v)), after = mean(b.map(w => w.v));
  if (hits / 300 > 0.03 || Math.abs(after - before) < METRICS[f].min * 2 || (METRICS[f].group === 'move' && Math.abs(mean(a.map(w => w.worn)) - mean(b.map(w => w.worn))) > 0.25)) return null;
  return { f, day: b[0].day, before, after };
}
export function weekHabit(days, f, today) {
  const l = pointsFor(days, f, addDays(today, -182), wholeDay(f, today)); if (l.length < 70) return null;
  // Each day against the four weeks around it, so a level that changed halfway does not blur the week.
  const level = l.map(p => median(l.filter(q => Math.abs(daysBetween(p.day, q.day)) <= 14).map(q => q.v))), flat = Array.from({ length: 7 }, (_, k) => l.flatMap((p, i) => (weekday(p.day) === k ? [p.v - level[i]] : [])));
  const k = flat.map((b, i) => [Math.abs(median(b)), i]).sort((a, b) => b[0] - a[0])[0][1], usual = level.at(-1), gap = median(flat[k]);
  // Seven days looked at: the bar is seven times higher.
  return usual && Math.abs(gap / usual) >= 0.15 && chance(flat[k], flat.flatMap((b, i) => (i === k ? [] : b))) <= 0.05 / 7 ? { f, k, v: usual + gap, usual, share: gap / usual } : null;
}
export function streak(days, f, today) {
  const l = pointsFor(days, f, '', wholeDay(f, today)); if (l.length < 60) return null;
  const step = METRICS[f].min * 2, line = Math.round(median(l.map(p => p.v)) / step) * step; let run = 0, best = { n: 0 }, prev = null;
  for (const p of l) { run = p.v >= line ? (prev && daysBetween(prev, p.day) === 1 ? run + 1 : 1) : 0; if (run > best.n) best = { n: run, end: p.day }; prev = p.day; }
  return best.n >= 5 ? { f, line, best: best.n, end: best.end, now: prev === l.at(-1).day && daysBetween(prev, wholeDay(f, today)) === 0 ? run : 0 } : null;
}
export function lightestSince(points, today) {
  const now = weightLine(points, today)?.now ?? (points.length && daysBetween(points.at(-1)[0], today) <= 14 ? points.at(-1)[1] : null); if (now === null || points.length < 20) return null;
  const old = points.filter(([d]) => daysBetween(d, today) > 28), same = side => old.filter(([, v]) => (side < 0 ? v <= now : v >= now)).at(-1)?.[0] || null, low = same(-1), high = same(1), far = d => (d === null ? Infinity : daysBetween(d, today));
  const way = far(low) >= far(high) ? -1 : 1, day = way < 0 ? low : high; return far(day) >= 120 ? { way, since: day, first: old[0]?.[0] } : null;
}
// In a straight line from the centre of the country, in kilometres, rounded.
const TRIPS = [[500, 'de Madrid a Lisboa'], [1050, 'de Madrid a París'], [1360, 'de Madrid a Roma'], [1870, 'de Madrid a Berlín'], [2370, 'de Madrid a Atenas'], [3440, 'de Madrid a Moscú'], [5770, 'de Madrid a Nueva York'], [10770, 'de Madrid a Tokio']];
export function journey(days) {
  const l = pointsFor(days, 'dist'), km = l.reduce((t, p) => t + p.v, 0), trip = TRIPS.filter(([d]) => d <= km).at(-1), next = TRIPS.find(([d]) => d > km);
  return trip ? { km: Math.round(km), since: l[0].day, trip: trip[1], next: next ? { name: next[1], left: Math.round(next[0] - km) } : null } : null;
}
export function nightWalks(moves) {
  const l = Object.values(moves || {}).flat().filter(m => /WALK/.test(m.kind)); if (l.length < 40) return null;
  const share = l.filter(m => m.at < 300).length / l.length; return share >= 0.12 ? { share, n: l.length } : null;
}

// ---------- The balance, week by week ----------
// How much a kilo of him spends for each step and each set, over his own maintenance. Rough on their own; good to compare his weeks.
const STEP = 0.0006, SET = 0.12;
export function balance(a, days, today) {
  if (!a.maintenance || !a.weight) return null;
  const end = addDays(today, -1), of = (l, f, least) => { const v = l.map(d => days[d]?.[f]).filter(x => x > 0); return v.length >= least ? mean(v) : null; }, sets = l => l.reduce((t, d) => t + (days[d]?.gymsets || 0), 0) / l.length, base = { steps: a.steps28 ?? 6000, sets: sets(span(end, 28)) }, ok = new Set(a.good.map(d => d.day)), all = foodDays({ days, marks: {} }, span(end, 56)).filter(d => d.counts).map(d => d.day);
  const weeks = Array.from({ length: 8 }, (_, k) => {
    const l = span(addDays(end, -7 * k), 7), steps = of(l, 'steps', 4), s = sets(l), fed = l.filter(d => (k < 4 ? ok.has(d) : all.includes(d))), eats = fed.length >= 4 ? mean(fed.map(d => days[d].kcal)) : null, move = steps === null ? 0 : (steps - base.steps) * STEP * a.weight, gym = (s - base.sets) * SET * a.weight, burn = a.maintenance + move + gym;
    return { from: l[0], to: l[6], steps, sets: s * 7, eats, fed: fed.length, burn, gap: eats === null ? null : burn - eats, move, gym, worn: worn(days, l) };
  }), [now, last] = weeks, same = now.steps !== null && last.steps !== null && Math.abs(now.worn - last.worn) <= 0.5;
  const change = { steps: same ? now.move - last.move : 0, gym: now.gym - last.gym, food: now.eats !== null && last.eats !== null ? last.eats - now.eats : null, device: now.steps !== null && last.steps !== null && !same };
  change.total = change.steps + change.gym + (change.food || 0);
  const need = a.goal && a.goal.kind !== 'keep' ? -a.pace * KCAL_KG / 7 : 0, miss = now.gap === null ? null : need - now.gap;
  return { weeks, now, last, change, need, miss, missSteps: miss === null ? null : Math.round(miss / (STEP * a.weight) / 500) * 500, week: now.gap === null ? null : -now.gap * 7 / KCAL_KG };
}
// If he walked this much and ate this much: the body spends less as it shrinks, so the days are counted one by one.
export function simulate(a, { steps, kcal, target }, today) {
  const burn = w => a.maintenance + (steps - (a.steps28 ?? 6000)) * STEP * w - (a.weight - w) * 22; let w = a.weight, day = null, first = null; const line = [w];
  const side = target ? Math.sign(target - w) : 0;
  for (let i = 1; i <= 730; i++) { w += (kcal - burn(w)) / KCAL_KG; line.push(w); if (i === 7) first = w - a.weight; if (side && (target - w) * side <= 0) { day = addDays(today, i); break; } if (w < 40 || w > 250) break; }
  return { week: first ?? (line.at(-1) - a.weight), day, line, gap: burn(a.weight) - kcal };
}
