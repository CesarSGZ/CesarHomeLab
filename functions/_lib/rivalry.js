// The friendly rivalry between César's and María's training apps. Each side only ever sees this summary:
// how many days the other trained, whether they trained today, the marks they beat and the km they walked.
// Weights are not comparable between two people, so a record is always "you against your own past", and the weekly
// duel is each one's tonnage against their own pace of the four weeks before. Days trained are not compared: the two
// routines have a different number of days.

export const CESAR_COLUMNS = { FECHA: 0, EJ: 2, MUSC: 3, REPS: 5, KG: 6, NOTA: 8, ORIGEN: 9 };
export const MARIA_COLUMNS = { FECHA: 0, EJ: 2, MUSC: 3, REPS: 5, KG: 6, NOTA: 7, ORIGEN: 8 };
export const WALK = /^caminadora$/i, NOT_A_SET = /^nota$/i;
// Sets logged as warm-up never count. The same rule as isWarmup() in control/training-model.js.
export const isWarmup = (row, c) => /^calentamiento\b/i.test(String(row[c.NOTA] ?? ''));
const BODYWEIGHT = /dominad|fondos|pull[- ]?ups?\b|chin[- ]?ups?\b|\bdips?\b/i;

// One side at a time (one leg, one arm, one dumbbell): the weight is logged per side and moved twice. The same rule as
// sidesOf() in control/training-model.js and ladosDe() in Marialópoda.
const PER_SIDE = /unilateral|individual|una pierna|un brazo|mancuerna|dumbbell|b[uú]lgara|step ?up|patada|femoral de pie|elevaciones laterales|zancada|^remo medio · tg\b/i, NOT_PER_SIDE = /peso muerto con mancuerna|dumbbell extension(?!.*unilateral)|goma/i;
export const sidesOf = name => (PER_SIDE.test(String(name)) && !NOT_PER_SIDE.test(String(name)) ? 2 : 1);
export const madridToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(now);
export const shift = (iso, days) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
export const monday = iso => shift(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
export const number = value => (value === '' || value === null || value === undefined || !Number.isFinite(+value) ? null : +value);
// Epley up to 15 reps; beyond that a set says nothing about strength.
const e1rm = (kg, reps) => (kg > 0 && reps >= 1 && reps <= 15 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : 0);

// Marialópoda lets her rename exercises without rewriting her rows: the names travel in a note row, 'rutina-YYYY-MM-DD',
// as { nombres: { old: new }, raiz: { new: the name the rules know } }. Here every set goes back to the known name, so records
// and both-sides tonnage survive a rename, and `label` gives the name she sees.
const ROUTINE_ROW = /^rutina-\d{4}-\d{2}-\d{2}$/;
export function mariaNames(rows) {
  let names = null, newest = '';
  for (const r of rows) {
    const id = String(r[9] ?? '');
    if (!ROUTINE_ROW.test(id) || id < newest) continue;
    try { const p = JSON.parse(r[7]); if (Array.isArray(p?.dias)) { names = p; newest = id; } } catch { /* an unreadable version: keep the previous one */ }
  }
  const renamed = new Map(Object.entries(names?.nombres || {})), root = new Map(Object.entries(names?.raiz || {}));
  if (!renamed.size && !root.size) return { rows, label: name => name };
  const shown = new Map([...root].map(([now, known]) => [known, now]));
  const known = name => { const now = renamed.get(name) || name; return root.get(now) || now; };
  return { rows: rows.map(r => (known(r[2]) === r[2] ? r : r.map((v, i) => (i === 2 ? known(v) : v)))), label: name => shown.get(name) || name };
}
export function summarizeMaria(allRows, today) {
  const { rows, label } = mariaNames(allRows), s = summarize(rows, MARIA_COLUMNS, today);
  const top = s.tonnage.top && { ...s.tonnage.top, ejercicio: label(s.tonnage.top.ejercicio) };
  return { ...s, records: s.records.map(r => ({ ...r, ejercicio: label(r.ejercicio) })), tonnage: { ...s.tonnage, top } };
}

export function walkKm(row, c) {
  const m = /^([\d.,]+) km\/h/.exec(String(row[c.NOTA] || ''));
  const speed = m ? parseFloat(m[1].replace(',', '.')) : 0, minutes = number(row[c.REPS]) || 0;
  return speed * minutes / 60;
}

export function summarize(rows, c, today) {
  const week = monday(today), lastWeek = shift(week, -7), recordsFrom = shift(today, -13);
  const lifts = rows.filter(r => !WALK.test(r[c.EJ]) && !NOT_A_SET.test(r[c.EJ]) && !isWarmup(r, c) && /^\d{4}-\d{2}-\d{2}$/.test(String(r[c.FECHA])) && r[c.FECHA] <= today);
  const walks = rows.filter(r => WALK.test(r[c.EJ]) && r[c.FECHA] <= today);
  const days = from => new Set(lifts.filter(r => r[c.FECHA] >= from).map(r => r[c.FECHA]));
  const thisWeek = days(week), sinceLast = days(lastWeek);
  // Weeks in a row with at least one training day, counting back from this week (or the last, if this one is still empty).
  const allDays = new Set(lifts.map(r => r[c.FECHA]));
  const weekHas = start => [...Array(7).keys()].some(i => allDays.has(shift(start, i)));
  let streak = 0, cursor = weekHas(week) ? week : lastWeek;
  while (streak < 200 && weekHas(cursor)) { streak++; cursor = shift(cursor, -7); }
  // Records: the best set of an exercise in the last two weeks beats everything before it. App rows only on the new side,
  // so an imported typo cannot invent a record.
  const byExercise = new Map();
  for (const r of lifts) {
    // With bodyweight lifts the kilos are only the extra load: a few kilos more would look like a huge jump.
    if (BODYWEIGHT.test(r[c.EJ])) continue;
    const value = e1rm(number(r[c.KG]), number(r[c.REPS]));
    if (!value) continue;
    const e = byExercise.get(r[c.EJ]) || { before: 0, best: null };
    if (r[c.FECHA] < recordsFrom) e.before = Math.max(e.before, value);
    else if (r[c.ORIGEN] === 'app' && (!e.best || value > e.best.value)) e.best = { value, kg: number(r[c.KG]), reps: number(r[c.REPS]), fecha: r[c.FECHA] };
    byExercise.set(r[c.EJ], e);
  }
  const records = [...byExercise.entries()].filter(([, e]) => e.best && e.before && e.best.value > e.before * 1.001)
    .map(([ejercicio, e]) => ({ ejercicio, kg: e.best.kg, reps: e.best.reps, fecha: e.best.fecha, mejora: Math.round((e.best.value / e.before - 1) * 1000) / 10 }))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.mejora - a.mejora)).slice(0, 6);
  const km = from => Math.round(walks.filter(r => r[c.FECHA] >= from).reduce((t, r) => t + walkKm(r, c), 0) * 10) / 10;
  // Tonnage: kg × reps of every set, in kg.
  const tonByDay = new Map();
  const top = new Map();
  for (const r of lifts) {
    const kg = number(r[c.KG]) || 0, reps = number(r[c.REPS]) || 0;
    if (kg <= 0 || reps <= 0) continue;
    const moved = kg * reps * sidesOf(r[c.EJ]);
    tonByDay.set(r[c.FECHA], (tonByDay.get(r[c.FECHA]) || 0) + moved);
    if (r[c.FECHA] >= week) top.set(r[c.EJ], (top.get(r[c.EJ]) || 0) + moved);
  }
  const ton = (from, to = today) => Math.round([...tonByDay].reduce((t, [d, v]) => (d >= from && d <= to ? t + v : t), 0));
  const weekday = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${week}T12:00:00Z`)) / 864e5);
  // The same days of the four weeks before, so a Tuesday is never compared with a whole week.
  const pace = (start, days) => Math.round([1, 2, 3, 4].reduce((t, i) => t + ton(shift(start, -7 * i), shift(start, -7 * i + days)), 0) / 4);
  const best = [...tonByDay].filter(([d]) => d >= week).sort((a, b) => b[1] - a[1])[0];
  const topExercise = [...top].sort((a, b) => b[1] - a[1])[0];
  const sessionsMonth = [...tonByDay.keys()].filter(d => d >= shift(today, -29)).length;
  // Logged in full (every set, every session) only since the first row typed in the app: older imports may be just the
  // days a target changed. The pace needs four full weeks before it; comparisons over longer windows start here.
  const since = lifts.filter(r => r[c.ORIGEN] === 'app').reduce((a, r) => (!a || r[c.FECHA] < a ? r[c.FECHA] : a), null);
  const fullBefore = start => Boolean(since) && monday(since) <= shift(start, -28);
  const daily = {};
  for (const [d, v] of tonByDay) if (d >= shift(today, -364)) daily[d] = Math.round(v);
  const tonnage = {
    week: ton(week), pace: fullBefore(week) ? pace(week, weekday) : null, lastWeek: ton(lastWeek, shift(week, -1)), lastPace: fullBefore(lastWeek) ? pace(lastWeek, 6) : null, since, daily,
    month: ton(shift(today, -29)), year: ton(shift(today, -364)), perSession: sessionsMonth ? Math.round(ton(shift(today, -29)) / sessionsMonth) : 0,
    best: best ? { fecha: best[0], kg: Math.round(best[1]) } : null, top: topExercise ? { ejercicio: topExercise[0], kg: Math.round(topExercise[1]) } : null
  };
  const last = lifts.reduce((a, r) => (r[c.FECHA] > a ? r[c.FECHA] : a), '');
  return {
    today, trainedToday: allDays.has(today), walkedToday: walks.some(r => r[c.FECHA] === today), lastDay: last || null,
    week: thisWeek.size, lastWeek: [...sinceLast].filter(d => d < week).length, streak,
    year: days(shift(today, -364)).size, records, walkWeek: km(week), walkMonth: km(shift(today, -29)), tonnage
  };
}
