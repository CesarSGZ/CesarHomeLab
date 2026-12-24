// The routine as a whole: weekly sets and days per muscle, what is missing, where to put it, a model plan and the exercise finder.
import { F, num, isWalk, muscleOf, MUSCLES, nameParts, splitName, sessionDurations } from './training-model.js';
import { addDays, daysBetween, median } from './health-model.js';
import { helpersOf, CORE, WEEK_SETS } from './training-insights.js';

export const MUCH = 20; // Above this, more sets add little for the time they take.
const ENOUGH = 6, nameOf = id => MUSCLES.find(m => m.id === id)?.name || '', round = v => Math.round(v * 10) / 10;
export const COLUMN = { pecho: 'Pecho', deltAnt: 'Hombros', deltLat: 'Hombros', deltPost: 'Hombros', dorsal: 'Espalda', espalda: 'Espalda', biceps: 'Bíceps', triceps: 'Tríceps', cuadriceps: 'Cuádriceps', femoral: 'Isquios', cadena: 'Isquios', gluteo: 'Glúteos', abductores: 'Abductores', gemelo: 'Gemelos', abdomen: 'Abdominales' };

// ---------- Exercises to find by muscle, beyond the ones he has done ----------
const LIST = {
  pecho: ['Bench Press · Barra Olímpica 20kg', 'Bench Press Inclinado 30° · Barra Olímpica 20kg', 'Dumbbell Chest Press Inclinado 30°', 'Dumbbell Chest Press Plano', 'Chest Press · Máquina', 'Pec Deck · Máquina', 'Cruces de Pecho · Polea', 'Fondos en Paralelas', 'Flexiones'],
  deltAnt: ['Overhead Press · Barra Olímpica 20kg', 'Overhead Press Mancuernas 60°', 'Overhead Press · Máquina', 'Aperturas Frontales · Polea'],
  deltLat: ['Lateral Raise Dumbbells', 'Lateral Raise Polea', 'Lateral Raise · Máquina'],
  deltPost: ['Rope Face Pull · Polea', 'Reverse Pec Deck · Máquina', 'Pájaros · Mancuernas'],
  dorsal: ['Dominadas', 'Dominadas Lastradas', 'Lat Pulldown · Polea', 'Lat Pulldown · Polea · Agarre neutro', 'Straight Arm Pulldown · Polea'],
  espalda: ['Barbell Row · Barra Olímpica 20kg', 'Remo Bajo Polea', 'Remo T', 'Remo Pecho Apoyado · Máquina', 'Dumbbell Row · Unilateral', 'Encogimientos · Mancuernas'],
  biceps: ['Bíceps Curl Barra · Barra Olímpica 20kg', 'Bíceps Dumbbells 45°', 'Bíceps Curl Scott · Máquina', 'Bíceps Curl Polea', 'Bíceps Curl Martillo · Mancuernas'],
  triceps: ['Tríceps Polea Cuerda Alta', 'French Press · Banco', 'Tríceps Extensión sobre la Cabeza · Polea', 'Tríceps Press Cerrado · Barra Olímpica 20kg', 'Tríceps Fondos · Máquina'],
  cuadriceps: ['Sentadilla · Barra Olímpica 20kg', 'Prensa de Piernas · Máquina', 'Hacka · Máquina', 'Leg Extension · Máquina', 'Sentadilla Búlgara · Mancuernas', 'Zancadas · Mancuernas', 'Sentadilla Goblet · Mancuerna'],
  femoral: ['Romanian Deadlift · Barra Olímpica 20kg', 'Romanian Deadlift · Mancuernas', 'Leg Curl Tumbado · Máquina', 'Leg Curl Sentado · Máquina', 'Nordic Curl'],
  cadena: ['Deadlift · Barra Olímpica 20kg', 'Deadlift · Barra Hexagonal', 'Hiperextensiones'],
  gluteo: ['Hip Thrust · Barra Olímpica 20kg', 'Hip Thrust · Máquina', 'Patada de Glúteo · Polea'],
  abductores: ['Abductores · Máquina'],
  gemelo: ['Gemelos de Pie · Máquina', 'Gemelos Sentado · Máquina', 'Gemelos Prensa'],
  abdomen: ['Weighted Crunch Abs · Polea', 'Hanging Leg Raise', 'Plancha', 'Rueda Abdominal', 'Wood Chopper · Polea']
};
export const CATALOG = Object.entries(LIST).flatMap(([group, l]) => l.map(name => ({ name, group, musculo: COLUMN[group] })));
const groupIn = (name, column) => CATALOG.find(c => c.name === name)?.group || muscleOf(name, column);

// ---------- What a week of the plan gives each muscle ----------
export const planDays = items => { const m = new Map(); for (const r of items) { if (!m.has(r.dia)) m.set(r.dia, { dia: r.dia, nombre: r.nombre, items: [] }); m.get(r.dia).items.push(r); } return [...m.values()].sort((a, b) => a.dia - b.dia).map(d => ({ ...d, sets: d.items.reduce((t, x) => t + (x.series || 0), 0) })); };
export function planCoverage(items) {
  const out = new Map(MUSCLES.map(m => [m.id, { id: m.id, name: m.name, core: CORE.includes(m.id), direct: 0, helped: 0, days: {} }])), add = (id, dia, n, own) => { const m = out.get(id); if (!m) return; m[own ? 'direct' : 'helped'] += n; m.days[dia] = (m.days[dia] || 0) + (own ? n : n / 2); };
  for (const r of items) { const id = groupIn(r.ejercicio, r.musculo); if (id) add(id, r.dia, r.series, true); for (const h of helpersOf(r.ejercicio)) if (h !== id) add(h, r.dia, r.series, false); }
  return [...out.values()].map(m => { const sets = round(m.direct + m.helped / 2), freq = Object.values(m.days).filter(n => n >= 2).length; return { ...m, sets, freq, status: sets < ENOUGH ? 'falta' : sets < WEEK_SETS ? 'justo' : sets <= MUCH ? 'bien' : 'mucho' }; });
}
// How he really trains: workouts a week, sets he gets through and minutes per set.
export function reality(rows, today) {
  const lasted = sessionDurations(rows).filter(s => s.fecha <= today).slice(-12), from = addDays(today, -27), dates = new Set(rows.filter(r => r[F.ORIGEN] === 'app' && !isWalk(r) && r[F.FECHA] >= from && r[F.FECHA] <= today).map(r => r[F.FECHA])), by = new Map();
  for (const r of rows) if (r[F.ORIGEN] === 'app' && !isWalk(r) && r[F.FECHA] >= addDays(today, -60) && r[F.FECHA] <= today) by.set(r[F.FECHA], (by.get(r[F.FECHA]) || 0) + 1);
  return { perWeek: dates.size / 4, sets: by.size >= 3 ? median([...by.values()]) : null, pace: lasted.length >= 3 ? median(lasted.map(s => s.minutes / s.sets)) : 4 };
}
// The day for an exercise: the muscle fresh, away from its other day, and not the longest one.
export function bestDay(items, ejercicio, musculo, series = 4) {
  const days = planDays(items), id = groupIn(ejercicio, musculo), cover = planCoverage(items).find(m => m.id === id), max = Math.max(...days.map(d => d.sets));
  return days.map(d => {
    const own = cover?.days[d.dia] || 0, others = days.filter(x => x.dia !== d.dia && (cover?.days[x.dia] || 0) >= 3), gap = others.length && days.length > 2 ? Math.min(...others.map(o => { const n = Math.abs(o.dia - d.dia); return Math.min(n, days.length - n); })) : 2;
    return { dia: d.dia, nombre: d.nombre, own, score: -own * 1.5 - (max ? d.sets / max * 4 : 0) + gap - (d.items.some(x => x.ejercicio === ejercicio) ? 50 : 0) - (d.sets + series > 28 ? 3 : 0) };
  }).sort((a, b) => b.score - a.score)[0] || null;
}

// ---------- The exercises he can choose from ----------
const plain = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ZONES = { pierna: ['cuadriceps', 'femoral', 'gluteo', 'gemelo', 'cadena', 'abductores'], piernas: ['cuadriceps', 'femoral', 'gluteo', 'gemelo', 'cadena', 'abductores'], hombro: ['deltAnt', 'deltLat', 'deltPost'], hombros: ['deltAnt', 'deltLat', 'deltPost'], espalda: ['dorsal', 'espalda'], brazo: ['biceps', 'triceps'], brazos: ['biceps', 'triceps'], isquios: ['femoral'], abs: ['abdomen'], abdominales: ['abdomen'], core: ['abdomen'], culo: ['gluteo'] };
export function gymNow(rows, today) {
  const n = new Map();
  for (const k of new Set(rows.filter(r => r[F.FECHA] >= addDays(today, -30) && r[F.FECHA] <= today).map(r => `${r[F.FECHA]}|${r[F.EJ]}`))) { const g = splitName(k.slice(11)).gym; if (g) n.set(g, (n.get(g) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}
export function findExercises(rows, extra, today, { muscle = null, text = '' } = {}) {
  const known = new Map(), gym = gymNow(rows, today);
  for (const r of rows) if (!isWalk(r) && r[F.EJ]) { const k = known.get(r[F.EJ]) || { name: r[F.EJ], musculo: r[F.MUSC], dates: new Set(), last: null }; k.dates.add(r[F.FECHA]); if (!k.last || r[F.FECHA] >= k.last[F.FECHA]) k.last = r; known.set(r[F.EJ], k); }
  for (const a of extra) if (a.ejercicio && !known.has(a.ejercicio)) known.set(a.ejercicio, { name: a.ejercicio, musculo: a.musculo, dates: new Set(), last: null });
  const bases = new Set([...known.values()].filter(k => k.dates.size).map(k => plain(nameParts(k.name).base))), list = [...known.values()].map(k => ({ name: k.name, musculo: k.musculo, group: groupIn(k.name, k.musculo), n: k.dates.size, last: k.last ? { fecha: k.last[F.FECHA], kg: num(k.last[F.KG]), reps: num(k.last[F.REPS]) } : null, known: true }));
  for (const c of CATALOG) if (!known.has(c.name)) list.push({ ...c, n: 0, last: null, known: bases.has(plain(nameParts(c.name).base)), idea: true });
  const words = plain(text).split(/\s+/).filter(Boolean), zone = words.map(w => ZONES[w] || MUSCLES.filter(m => plain(m.name) === w).map(m => m.id)).find(z => z.length) || null;
  return list.filter(x => x.group && (!muscle || x.group === muscle || (muscle === 'todos'))).map(x => {
    const hay = plain(`${x.name} ${nameOf(x.group)} ${x.musculo}`), hit = words.every(w => hay.includes(w)) ? 2 : zone?.includes(x.group) && words.length === 1 ? 1 : words.length ? 0 : 1, g = splitName(x.name).gym, age = x.last ? daysBetween(x.last.fecha, today) : 9999;
    return { ...x, helps: helpersOf(x.name).filter(h => h !== x.group), here: Boolean(gym && g === gym), hit, rank: hit * 100 + (age < 60 ? 30 : age < 200 ? 15 : 0) + (g && gym ? (g === gym ? 20 : -5) : 5) + Math.min(10, x.n) + (x.idea ? (x.known ? -15 : 0) : 0) };
  }).filter(x => x.hit).sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name, 'es'));
}

// ---------- What to change ----------
// The exercise for a muscle that also helps others that are short; known ones and his current gym first.
export function pickFor(id, items, rows, extra, today) {
  const cover = new Map(planCoverage(items).map(m => [m.id, m])), have = new Set(items.map(x => x.ejercicio)), l = findExercises(rows, extra, today, { muscle: id }).filter(x => !have.has(x.name));
  return l.map(x => ({ ...x, value: x.rank + x.helps.filter(h => cover.get(h)?.sets < WEEK_SETS).length * 6 })).sort((a, b) => b.value - a.value)[0] || null;
}
export function advise(items, rows, extra, today) {
  const cover = planCoverage(items).filter(m => m.core), days = planDays(items), real = reality(rows, today), out = [];
  if (!days.length) return out;
  for (const m of cover.filter(x => x.sets < WEEK_SETS).sort((a, b) => a.sets - b.sets)) {
    const have = items.filter(x => groupIn(x.ejercicio, x.musculo) === m.id).sort((a, b) => a.series - b.series)[0], miss = WEEK_SETS - m.sets;
    if (miss <= 2 && have && have.series < 6) { out.push({ kind: 'series', id: m.id, name: m.name, text: `${m.name}: ${m.sets} series por semana. Con ${Math.ceil(miss)} más en ${nameParts(have.ejercicio).base} llega a 10.`, weight: miss, set: { dia: have.dia, ejercicio: have.ejercicio, series: have.series + Math.ceil(miss) } }); continue; }
    const pick = pickFor(m.id, items, rows, extra, today); if (!pick) continue;
    const series = Math.max(3, Math.min(4, Math.ceil(miss))), day = bestDay(items, pick.name, pick.musculo, series);
    out.push({ kind: 'anadir', id: m.id, name: m.name, weight: miss + (m.freq < 2 ? 1 : 0), text: `${m.name}: ${m.sets ? `${m.sets} series y ${m.freq < 2 ? 'un solo día' : `${m.freq} días`}` : 'nada esta semana'}. Te ${m.freq < 2 ? 'falta un segundo día' : 'faltan series'}.`, add: { dia: day.dia, nombre: day.nombre, ejercicio: pick.name, musculo: pick.musculo || COLUMN[m.id], series } });
  }
  for (const m of cover.filter(x => x.sets >= WEEK_SETS && x.freq < 2)) out.push({ kind: 'frecuencia', id: m.id, name: m.name, weight: 1.5, text: `${m.name}: ${m.sets} series, todas el mismo día. Repartidas en dos días salen con más calidad.` });
  for (const m of cover.filter(x => x.sets > MUCH)) out.push({ kind: 'mucho', id: m.id, name: m.name, weight: 2, text: `${m.name}: ${m.sets} series. Por encima de ${MUCH} se gana poco: puedes quitar alguna.` });
  const long = days.filter(d => real.sets && d.sets > real.sets * 1.3).sort((a, b) => b.sets - a.sets)[0];
  if (long) out.push({ kind: 'largo', weight: 30, text: `El Día ${long.dia} pide ${long.sets} series y sueles hacer ${Math.round(real.sets)}. Mejor menos series, o un día más.` });
  if (real.perWeek && real.perWeek < days.length - 0.4) out.push({ kind: 'ritmo', weight: 29, text: `El plan es de ${days.length} días y vienes ${String(round(real.perWeek)).replace('.', ',')} por semana: te llega el ${Math.round(real.perWeek / days.length * 100)} % del volumen.` });
  return out.sort((a, b) => b.weight - a.weight);
}
// 0 to 100: muscles with enough weekly sets, spread over two days, and days he can really finish.
export function planScore(items, rows, today) {
  const real = reality(rows, today), days = planDays(items);
  if (!days.length) return null;
  // A day longer than what he gets through is counted for the part he would really do.
  const part = new Map(days.map(d => [d.dia, real.sets ? Math.min(1, real.sets * 1.2 / d.sets) : 1])), cover = planCoverage(items.map(x => ({ ...x, series: x.series * part.get(x.dia) }))).filter(m => m.core);
  const volume = cover.reduce((t, m) => t + Math.min(1, m.sets / WEEK_SETS) * (m.sets > MUCH ? 0.9 : 1), 0) / cover.length, fits = days.reduce((t, d) => t + part.get(d.dia), 0) / days.length, plan = planCoverage(items).filter(m => m.core), spread = plan.reduce((t, m) => t + Math.min(1, m.freq / 2), 0) / plan.length;
  return { total: Math.round((volume * 0.55 + spread * 0.25 + fits * 0.2) * 100), volume, spread, fits, ok: plan.filter(m => m.sets >= WEEK_SETS).length, of: plan.length };
}

// ---------- A model plan, from his own exercises ----------
const ZONE = { pecho: 'Pecho', deltAnt: 'Hombro', deltLat: 'Hombro', deltPost: 'Hombro', dorsal: 'Espalda', espalda: 'Espalda', biceps: 'Brazos', triceps: 'Brazos', cuadriceps: 'Pierna', femoral: 'Pierna', gluteo: 'Pierna', cadena: 'Pierna', gemelo: 'Pierna', abductores: 'Pierna', abdomen: 'Abdomen' };
export function dayName(items) {
  const n = new Map(); for (const x of items) { const z = ZONE[groupIn(x.ejercicio, x.musculo)]; if (z) n.set(z, (n.get(z) || 0) + x.series); }
  const l = [...n].sort((a, b) => b[1] - a[1]), total = l.reduce((t, x) => t + x[1], 0);
  return !l.length ? 'Entreno' : l.length >= 3 && l[0][1] < total * 0.45 ? 'Cuerpo entero' : l[1] && l[1][1] >= 4 ? `${l[0][0]} y ${l[1][0].toLowerCase()}` : l[0][0];
}
export function modelPlan(rutina, rows, extra, today, { days = 3, minutes = 75 } = {}) {
  const pace = Math.max(2.5, Math.min(6, reality(rows, today).pace)), room = Math.max(9, Math.round(minutes / pace)), pool = [];
  for (const id of CORE) {
    const l = findExercises(rows, extra, today, { muscle: id }), mine = rutina.filter(r => r.ejercicio && groupIn(r.ejercicio, r.musculo) === id).map(r => ({ ...(l.find(x => x.name === r.ejercicio) || { name: r.ejercicio, musculo: r.musculo, group: id, helps: helpersOf(r.ejercicio) }), dia: r.dia, base: r }));
    pool.push(...mine.map(x => ({ ...x, liked: 0.5 })), ...l.filter(x => !mine.some(y => y.name === x.name)).slice(0, 3).map((x, i) => ({ ...x, liked: (x.n ? 0.25 : 0) - i * 0.05 })));
  }
  // Each step adds the block of three sets that helps most, counting what is still short and the second day of a muscle.
  const items = [], total = Array.from({ length: days }, () => 0), sets = new Map(CORE.map(id => [id, 0])), per = new Map(CORE.map(id => [id, Array(days).fill(0)]));
  const gain = (id, d, n) => { if (!sets.has(id)) return 0; const s = sets.get(id), here = per.get(id)[d]; return Math.min(n, Math.max(0, WEEK_SETS - s)) * (1.5 - s / 8) + Math.max(0, Math.min(n, 14 - s)) * 0.12 - (here >= 6 ? 3 : here >= 3 ? 1.6 : 0) + (here < 2 && s > 0 && s < 12 && per.get(id).filter(v => v >= 2).length === 1 ? 0.8 : 0); };
  const place = (x, d, n) => { for (const [id, k] of [[x.group, n], ...x.helps.map(h => [h, n / 2])]) if (sets.has(id)) { sets.set(id, sets.get(id) + k); per.get(id)[d] += k; } total[d] += n; };
  for (let guard = 0; guard < 120; guard++) {
    let best = null;
    for (let d = 0; d < days; d++) if (total[d] + 3 <= room) for (const x of pool) {
      if (items.some(i => i.x.name === x.name)) continue;
      const near = days > 2 ? [d - 1, d + 1].filter(k => k >= 0 && k < days && per.get(x.group)[k] >= 3).length * 0.3 : 0;
      const v = gain(x.group, d, 3) + x.helps.reduce((t, h) => t + gain(h, d, 1.5), 0) + x.liked + (x.dia && (x.dia - 1) % days === d ? 0.6 : 0) - near - total[d] / room * 0.8 - items.filter(i => nameParts(i.x.name).base === nameParts(x.name).base).length * 1.2 - (items.some(i => i.d === d && i.x.group === x.group) ? 1.5 : 0);
      if (!best || v > best.v) best = { v, x, d };
    }
    if (!best || best.v < 0.9) break;
    items.push({ x: best.x, d: best.d, n: 3 }); place(best.x, best.d, 3);
  }
  // The room left goes to a fourth set where it is still short.
  for (let guard = 0; guard < 60; guard++) {
    const c = items.filter(i => i.n < 5 && total[i.d] < room && sets.get(i.x.group) < WEEK_SETS + 2).sort((a, b) => sets.get(a.x.group) - sets.get(b.x.group) || a.n - b.n)[0];
    if (!c) break; c.n++; place(c.x, c.d, 1);
  }
  const big = x => x.helps.length;
  return Array.from({ length: days }, (_, d) => {
    const l = items.filter(i => i.d === d).sort((a, b) => big(b.x) - big(a.x) || b.n - a.n).map((i, k) => ({ dia: d + 1, orden: k + 1, ejercicio: i.x.name, musculo: i.x.musculo || COLUMN[i.x.group], series: i.n, reps: i.x.base?.reps || (big(i.x) ? 8 : 10), referencia: i.x.base?.referencia || '', salto: i.x.base?.salto || 2.5 }));
    const nombre = dayName(l); return l.map(x => ({ ...x, nombre }));
  }).flat();
}
// Same plan, numbered again after moving or deleting things.
export const tidy = items => planDays(items).flatMap(d => d.items.sort((a, b) => a.orden - b.orden).map((x, i) => ({ dia: x.dia, nombre: x.nombre, orden: i + 1, ejercicio: x.ejercicio, musculo: x.musculo || '', series: x.series, reps: x.reps || 8, referencia: x.referencia || '', salto: x.salto || 2.5 })));
// Days since each day's main muscles were trained directly: what is rested and what is not.
export function restOf(day, rows, today) {
  const n = new Map(); for (const x of day.items) { const id = groupIn(x.ejercicio, x.musculo); if (id) n.set(id, (n.get(id) || 0) + x.series); }
  const main = [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]); let last = null;
  for (const r of rows) if (!isWalk(r) && r[F.ORIGEN] === 'app' && r[F.FECHA] < today && (!last || r[F.FECHA] > last) && main.includes(groupIn(r[F.EJ], r[F.MUSC]))) last = r[F.FECHA];
  return { main, days: last ? daysBetween(last, today) : null };
}
