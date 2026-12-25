// What to try today on each lift: several kinds of session, ranked by what the evidence says, what has worked for him,
// what he did last time and how earlier proposals ended. Also the messages and medals. Pure logic.
import { F, num, e1rm, isWalk, sessionMeasures, defaultMeasure, movedKg } from './training-model.js';
import { addDays, daysBetween, median } from './health-model.js';

// ---------- Loads that exist on this machine ----------
// Stacks go 72, 79, 86, 93…: the step comes from the loads he has used, anchored on one of them.
export function loadsOf(rows, name, fallback = 2.5) {
  const used = [...new Set(rows.filter(r => r[F.EJ] === name && num(r[F.KG]) > 0).map(r => num(r[F.KG])))].sort((a, b) => a - b).slice(-12);
  const gaps = used.slice(1).map((v, i) => Math.round((v - used[i]) * 100) / 100), small = gaps.length >= 2 ? Math.min(...gaps) : 0;
  const step = small >= 1 && gaps.every(g => Math.abs(g / small - Math.round(g / small)) < 0.05) ? small : fallback, anchor = used.at(-1) || 0;
  const snap = (kg, how = Math.round) => Math.max(step, Math.round((anchor + how((kg - anchor) / step - (how === Math.floor ? -1e-6 : 0)) * step) * 100) / 100);
  return { step, used, snap };
}

// ---------- Kinds of session ----------
// «base» is the starting weight of each idea; his own results move it. Sources: heavier loads favour strength and varying them helps a
// little in trained lifters (Moesgaard 2022, small effect); muscle grows alike in a wide range of reps near failure (Schoenfeld 2017);
// more weekly sets help, less and less (Pelland, preprint); drop sets match normal sets in less time but tire more (Sødal 2023).
export const MODES = {
  sube: { name: 'Paso adelante', base: 0.6, basis: 'Subir poco a poco, según el esfuerzo de la última vez.' },
  fuerza: { name: 'Fuerza', base: 0.5, reps: 5, rpe: 8.5, compound: true, basis: 'Las cargas altas son las que más suben el 1RM.' },
  volumen: { name: 'Volumen', base: 0.5, reps: 10, rpe: 8.5, basis: 'Cerca del fallo, 10 repes hacen crecer tanto como ir pesado.' },
  bombeo: { name: 'Repes altas', base: 0.35, reps: 14, rpe: 9, isolation: true, basis: 'Menos kilos y más repes: crece parecido y carga menos las articulaciones.' },
  cima: { name: 'Pesada y descarga', base: 0.45, compound: true, basis: 'Una serie pesada para la fuerza y las demás más ligeras para sumar.' },
  drop: { name: 'Dropset final', base: 0.3, isolation: true, basis: 'Rinde parecido a las series normales en menos tiempo, pero cansa más.' },
  pausa: { name: 'Con parada', base: 0.25, compound: true, basis: 'Dos segundos abajo, sin rebote. Es práctica de gimnasio más que ciencia.' },
  extra: { name: 'Una serie más', base: 0.3, basis: 'Más series por semana suelen dar más músculo, cada vez con menos ventaja.' },
  suave: { name: 'Descarga', base: 0, basis: 'Un día más ligero para llegar fresco al siguiente.' }
};
const PAUSE = /^(bench press|overhead press|sentadilla|chest press|dumbbell chest)/i;
// What a past session was, from what is written: loads, reps and drops.
export function modeOf(session) {
  const work = session.series.filter((r, i) => session.roles[i] === 'work'), kgs = work.map(r => num(r[F.KG])).filter(Boolean), reps = work.map(r => num(r[F.REPS])).filter(Boolean);
  if (!kgs.length || !reps.length) return null;
  if (session.drops) return 'drop';
  if (kgs.length >= 3 && kgs[0] >= median(kgs.slice(1)) * 1.06) return 'cima';
  const m = median(reps);
  return m <= 5.5 ? 'fuerza' : m >= 12.5 ? 'bombeo' : m >= 8.5 ? 'volumen' : 'sube';
}
// After each kind of session, how the next one went against his normal then. Few cases weigh little (n / (n + 8)).
export function learn(rows, today) {
  const by = new Map(), add = (k, v) => by.set(k, [...(by.get(k) || []), v]), all = [];
  for (const name of new Set(rows.filter(r => r[F.ORIGEN] === 'app' && !isWalk(r)).map(r => r[F.EJ]))) {
    const l = sessionMeasures(rows, name).filter(s => s.rm > 0 && s.fecha < today);
    l.forEach((s, i) => {
      const next = l[i + 1], mode = modeOf(s);
      if (!next || !mode || i < 2 || daysBetween(s.fecha, next.fecha) > 28) return;
      const v = Math.max(-10, Math.min(10, (next.rm / median(l.slice(Math.max(0, i - 2), i + 1).map(x => x.rm)) - 1) * 100));
      add(mode, v); all.push(v);
    });
  }
  const usual = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0, out = {};
  for (const [k, l] of by) { const m = l.reduce((a, b) => a + b, 0) / l.length; out[k] = { n: l.length, mean: m, effect: (m - usual) * l.length / (l.length + 8) }; }
  return out;
}
// How the proposals he accepted ended: every set, part of it, or not done.
export function outcomes(rows, tries, today) {
  return (tries || []).map(t => {
    const done = rows.filter(r => r[F.FECHA] === t.fecha && r[F.EJ] === t.name && num(r[F.REPS]) && num(r[F.KG]) !== null);
    if (!done.length) return { ...t, result: t.fecha < today ? 'no' : 'abierta', share: 0 };
    const sets = t.sets.map(s => done.some(r => num(r[F.KG]) >= s.kg * 0.99 && num(r[F.REPS]) >= s.reps)), aim = Math.max(...t.sets.map(s => e1rm(s.kg, s.reps, 8.5) || 0)), best = Math.max(0, ...done.map(r => e1rm(r[F.KG], r[F.REPS], r[F.RPE]) || 0));
    const share = Math.min(1, done.length / t.sets.length) * (sets.filter(Boolean).length / sets.length);
    return { ...t, result: t.fecha === today && done.length < t.sets.length ? 'abierta' : share >= 0.74 ? 'hecha' : 'corta', share, gap: aim && best ? best / aim - 1 : null };
  });
}
export function scoreboard(ends) {
  const out = {};
  for (const e of ends) if (['hecha', 'corta'].includes(e.result)) { const m = out[e.mode] ||= { n: 0, ok: 0 }; m.n++; if (e.result === 'hecha') m.ok++; }
  return out;
}
const jitter = text => { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };

// The ideas for one lift, best first. «used» are the kinds already proposed today on other lifts, so a workout mixes them.
export function propose(rows, r, report, today, { learned = {}, ends = [], used = [], weekSets = null, low = false, fresh = false } = {}) {
  if (!report) return [];
  const past = sessionMeasures(rows, r.ejercicio).filter(s => s.rm > 0 && s.fecha < today), recent = past.slice(-3).reverse().map(modeOf), n = Math.max(2, r.series || 4);
  const { step, snap } = loadsOf(rows, r.ejercicio, r.salto || 2.5), isolation = defaultMeasure(r.ejercicio) === 'volumen', board = scoreboard(ends);
  // Proposals on this lift that fell short or were too easy correct the next ones a little.
  const gaps = ends.filter(e => e.name === r.ejercicio && e.gap !== null && e.gap !== undefined && ['hecha', 'corta'].includes(e.result)).slice(-3).map(e => e.gap), adjust = gaps.length ? Math.max(-0.05, Math.min(0.03, median(gaps) / 2)) : 0;
  const rm = report.last.rm * (1 + adjust) * (report.away >= 90 ? 0.9 : report.state === 'parado' ? 0.94 : 1), at = (reps, rpe) => snap(rm / (e1rm(1, reps, rpe) || 1 + reps / 30), Math.floor), same = (kg, reps, sets = n) => Array.from({ length: sets }, () => ({ kg, reps }));
  const top = report.last.kg, next = report.next, away = report.state === 'parado', tired = ['estancado', 'baja'].includes(report.state) || low, out = [];
  const put = (mode, sets, why) => out.push({ mode, name: MODES[mode].name, sets, why, basis: MODES[mode].basis });
  if (away) put('suave', same(snap(top * 0.9, Math.floor), report.last.reps), `Llevas ${report.away} días sin hacerlo: vuelve un 10 % más suave.`);
  else if (tired) put('suave', same(snap(top * 0.9, Math.floor), report.last.reps, Math.max(2, n - 1)), low ? 'Hoy llegas justo: suma sin apretar.' : `${report.since} sesiones sin superar tu marca: baja un 10 %, recupera y vuelve.`);
  if (!away) put('sube', same(next.kind === 'descarga' ? top : next.kg, next.kind === 'descarga' ? report.last.reps : next.reps), next.kind === 'descarga' ? 'Repite lo de la última vez y busca que cueste menos.' : next.why);
  if (!isolation) put('fuerza', same(at(5, 8.5), 5), 'Pesado y con técnica. Deja una o dos repes sin hacer.');
  put('volumen', same(at(10, 8.5), 10), 'Más repes con menos peso. Deja una o dos sin hacer.');
  if (isolation) put('bombeo', same(at(14, 9), 14), 'Ligero y controlado, hasta quedarte a una del fallo.');
  if (!isolation && n >= 3) { const heavy = at(4, 8.5), back = Math.min(heavy - step, snap(heavy * 0.86, Math.floor)); if (back > 0) put('cima', [{ kg: heavy, reps: 4 }, ...same(back, 8, n - 1)], 'La primera, pesada. Luego baja peso y sube repes.'); }
  if (isolation && !away) put('drop', [...same(top, report.last.reps), { kg: Math.min(top - step, snap(top * 0.75)), reps: 10, drop: true }].filter(s => s.kg > 0), 'Lo de siempre y, tras la última, quita un 25 % y sigue sin descansar.');
  if (PAUSE.test(r.ejercicio)) put('pausa', same(snap(top * 0.88, Math.floor), report.last.reps), 'Para dos segundos abajo en cada repe.');
  if (!away && !low && weekSets !== null && weekSets < 10) put('extra', same(top, Math.max(1, report.last.reps - (report.last.rpe >= 9.5 ? 1 : 0)), n + 1), `Este músculo lleva ${String(Math.round(weekSets * 10) / 10).replace('.', ',')} series esta semana: le cabe una más.`);
  for (const o of out) {
    const l = learned[o.mode], b = board[o.mode]; let s = MODES[o.mode].base + jitter(`${r.ejercicio}${today}${o.mode}`) * 0.3;
    if (l) s += Math.max(-0.6, Math.min(0.6, l.effect * 0.35));
    if (b) s += (b.ok / b.n - 0.6) * b.n / (b.n + 5);
    if (!l && !b) s += 0.1; // Something he has not tried is worth finding out.
    if (o.mode === recent[0]) s -= 0.55; if (o.mode === recent[1]) s -= 0.25; if (recent[0] === recent[1] && recent[1] === recent[2] && o.mode === recent[0]) s -= 0.4;
    s -= used.filter(u => u === o.mode).length * (o.mode === 'suave' ? 0.5 : 0.35);
    if (o.mode === 'suave') s += low ? 3 : report.away >= 90 ? 0.8 : away ? 0.45 : report.since >= 4 ? 0.9 : 0.45;
    if (away && ['fuerza', 'cima'].includes(o.mode)) s -= 0.4; // Back after weeks: reps before heavy loads.
    if (fresh && !tired && !away && ['sube', 'fuerza', 'cima'].includes(o.mode)) s += 0.45; // Slept and recovered: a good day for a record.
    if (tired && ['cima', 'fuerza', 'extra', 'drop'].includes(o.mode)) s -= 0.3;
    o.score = s;
    o.proof = l && l.n >= 5 && Math.abs(l.effect) >= 0.25 ? { n: l.n, effect: l.mean } : null;
  }
  // Two ideas that ask for the same thing are one idea.
  const seen = new Set();
  return out.sort((a, b) => b.score - a.score).filter(o => { const k = JSON.stringify(o.sets); return seen.has(k) ? false : seen.add(k); });
}

// ---------- Medals ----------
const weekOf = iso => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
// Weeks in a row with two workouts or more; the current one counts once it gets there and does not break it before.
export function streak(rows, today, need = 2) {
  const weeks = new Map();
  for (const r of rows) if (!isWalk(r) && r[F.ORIGEN] === 'app' && r[F.FECHA] <= today) { const w = weekOf(r[F.FECHA]); weeks.set(w, (weeks.get(w) || new Set()).add(r[F.FECHA])); }
  const ok = w => (weeks.get(w)?.size || 0) >= need; let w = weekOf(today), now = 0, best = 0, run = 0;
  if (!ok(w)) w = addDays(w, -7);
  while (ok(w)) { now++; w = addDays(w, -7); }
  for (let x = [...weeks.keys()].sort()[0]; x && x <= weekOf(today); x = addDays(x, 7)) { run = ok(x) ? run + 1 : 0; best = Math.max(best, run); }
  return { now, best };
}
const LADDERS = {
  toneladas: [100, 250, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000], entrenos: [5, 10, 25, 50, 75, 100, 150, 200, 300], series: [100, 250, 500, 1000, 1500, 2500, 5000],
  racha: [2, 4, 6, 8, 12, 16, 26, 39, 52], banca: [60, 80, 100, 110, 120, 130, 140, 150, 160], militar: [40, 50, 60, 70, 80, 90, 100], muerto: [100, 140, 160, 180, 190, 200, 220, 240]
};
export function medals(rows, today) {
  const lifts = rows.filter(r => !isWalk(r) && r[F.FECHA] <= today), app = lifts.filter(r => r[F.ORIGEN] === 'app'), kg = re => Math.max(0, ...lifts.filter(r => re.test(r[F.EJ]) && num(r[F.REPS])).map(r => num(r[F.KG]) || 0));
  const value = { toneladas: lifts.reduce((t, r) => t + movedKg(r), 0) / 1000, entrenos: new Set(app.map(r => r[F.FECHA])).size, series: app.length, racha: streak(rows, today).best, banca: kg(/^bench press · barra/i), militar: kg(/^overhead press · barra/i), muerto: kg(/^deadlift/i) };
  const text = { toneladas: ['Toneladas movidas', 't'], entrenos: ['Entrenos apuntados aquí', ''], series: ['Series apuntadas aquí', ''], racha: ['Mejor racha', 'semanas'], banca: ['Club de la banca', 'kg'], militar: ['Press militar', 'kg'], muerto: ['Peso muerto', 'kg'] };
  return Object.entries(LADDERS).map(([id, l]) => {
    const v = value[id], got = l.filter(x => v >= x), prev = got.at(-1) || 0, next = l.find(x => v < x) || null;
    return { id, name: text[id][0], unit: text[id][1], value: v, level: got.length, of: l.length, got: prev || null, next, share: next ? Math.max(0, Math.min(1, (v - prev) / (next - prev))) : 1 };
  }).filter(m => m.value > 0);
}

// ---------- Messages ----------
const SAY = {
  manana: ['Gimnasio a estas horas: medio mundo ya va por detrás.', 'Buenos días. La barra lleva despierta desde las seis.', 'Entrenar por la mañana: el resto del día ya es propina.', 'Café, barra y a otra cosa.'],
  tarde: ['La tarde se arregla con hierro.', 'Hora de dejar el ordenador y coger algo más pesado.', 'Vapor a presión. Abre la válvula.', 'Buen momento para darle un disgusto a tu yo del pasado.'],
  noche: ['Último turno. Los discos no duermen.', 'A estas horas solo entrenan los que quieren algo.', 'Corto, limpio y a cenar.', 'La luna también hace press, pero no lo apunta.'],
  lunes: ['Lunes. El banco de press está ocupado, el resto es tuyo.', 'Lunes: se abre la semana y se abren los hombros.', 'Hay lunes malos y hay lunes con dominadas.'],
  viernes: ['Viernes. Cierra la semana antes que la cervecería.', 'Viernes de cobrar en repes.', 'El finde sabe mejor con agujetas.'],
  finde: ['Fin de semana y aquí estás. Eso ya dice bastante.', 'Gimnasio medio vacío: todas las poleas para ti.', 'Sábado o domingo, a la barra le da igual.'],
  vuelta: ['Lo difícil era volver, y ya has vuelto.', 'La memoria muscular existe. Hoy la despiertas.', 'Sin prisa: hoy se cobra la asistencia, no la marca.', 'Lo perdido vuelve más rápido de lo que costó.'],
  cumplida: ['Semana cumplida. Lo de hoy es de regalo.', 'Ya has hecho lo que tocaba. Esto es ambición.', 'Objetivo de la semana en el bolsillo.'],
  falta1: ['Uno más y la semana queda cerrada.', 'Te queda un entreno para el pleno.', 'A un paso de la semana perfecta.'],
  seguido: ['Ayer también viniste. Constancia o vicio, las dos valen.', 'Dos días seguidos: cuida la técnica y come.'],
  hoy: ['Hoy ya has sumado. Remata o a descansar.', 'La parte difícil de hoy ya está hecha.', 'Una serie detrás de otra. No hay más truco.'],
  serie: ['Otra al saco.', 'Limpia. Siguiente.', 'Eso ha sonado a progreso.', 'Tu yo de hace un año pide revancha.', 'Los discos empiezan a respetarte.', 'Bien. Respira y repite.', 'Una menos y un poco más fuerte.', 'Apuntada. Ya no te la quita nadie.', 'La gravedad ha perdido este asalto.', 'Así se escribe un historial.', 'Esa la ha visto todo el gimnasio.', 'Buen ritmo, CesarVapor.'],
  ejercicio: ['Ejercicio liquidado.', 'Tachado. El siguiente ya está nervioso.', 'Uno menos en la lista.', 'Trabajo fino. Cambio de estación.', 'Ese músculo ya tiene tema para mañana.', 'Completo. Sin atajos.'],
  propuesta: ['Reto cumplido. Tomo nota para la próxima.', 'La propuesta ha caído. Subo el listón.', 'Eso era lo que pedía el plan. Hecho.'],
  mitad: ['Mitad del entreno. Cuesta abajo desde aquí.', 'Medio entreno hecho y sigues de pie.'],
  descanso: ['Respira. El músculo se prepara parado.', 'Agua, dos vueltas y otra.', 'Descansar también es parte de la serie.', 'Si puedes contar un chiste, ya puedes seguir.', 'Hombros abajo, mandíbula suelta.', 'Piensa en la siguiente, no en el móvil.']
};
export const say = (key, random = Math.random) => { const l = SAY[key]; return l[Math.floor(random() * l.length)]; };
export function greeting({ hour, weekday, since, week, goal, streakNow, today: done }, random = Math.random) {
  if (done) return say('hoy', random);
  if (since !== null && since >= 7) return say('vuelta', random);
  if (week >= goal) return say('cumplida', random);
  if (week === goal - 1 && week > 0 && random() < 0.6) return say('falta1', random);
  if (streakNow >= 3 && random() < 0.35) return `${streakNow} semanas seguidas sin fallar. Que no se corte hoy.`;
  if (since === 1 && random() < 0.5) return say('seguido', random);
  if (weekday === 1 && random() < 0.6) return say('lunes', random);
  if (weekday === 5 && random() < 0.6) return say('viernes', random);
  if ([0, 6].includes(weekday) && random() < 0.6) return say('finde', random);
  return say(hour < 13 ? 'manana' : hour < 21 ? 'tarde' : 'noche', random);
}
