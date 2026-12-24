import test from 'node:test'
import assert from 'node:assert/strict'
import { greeting, learn, loadsOf, medals, modeOf, outcomes, propose, scoreboard, streak } from '../control/training-coach.js'
import { advise, bestDay, findExercises, modelPlan, planCoverage, planDays, planScore, tidy } from '../control/training-plan.js'
import { liftReport } from '../control/training-insights.js'
import { sessionMeasures } from '../control/training-model.js'
import { applyOps, emptyDoc } from '../control/health-model.js'
import { planRows } from '../functions/control/api/training/status.js'

// Invented data.
let id = 0
const set = (fecha, ej, musc, serie, reps, kg, rpe = 9, dia = 1) => [fecha, dia, ej, musc, serie, reps, kg, rpe, '', 'app', `t${++id}`]
const day = (fecha, ej, musc, reps, kg, rpe, n = 4) => Array.from({ length: n }, (_, i) => set(fecha, ej, musc, i + 1, reps, kg, rpe))
const BENCH = 'Bench Press · Barra Olímpica 20kg', CURL = 'Bíceps Curl Scott · Máquina X · Gimnasio Uno', T = '2030-03-20'
const history = [...day('2030-03-01', BENCH, 'Pecho', 6, 60, 8), ...day('2030-03-06', BENCH, 'Pecho', 6, 62.5, 8), ...day('2030-03-11', BENCH, 'Pecho', 6, 65, 8), ...day('2030-03-16', BENCH, 'Pecho', 6, 67.5, 8),
  ...day('2030-03-02', CURL, 'Bíceps', 10, 20, 9), ...day('2030-03-09', CURL, 'Bíceps', 10, 22, 9), ...day('2030-03-16', CURL, 'Bíceps', 10, 24, 9)]
const lift = name => ({ ejercicio: name, series: 4, reps: 8, salto: 2.5 })
const ideas = (name, o = {}) => propose(history, lift(name), liftReport(history, name, T, { step: 2.5, reps: 8 }), T, { weekSets: 4, ...o })
const row = (dia, orden, ejercicio, musculo, series = 4) => ({ dia, nombre: `Día ${dia}`, orden, ejercicio, musculo, series, reps: 8, referencia: '', salto: 2.5 })

test('Proposals are of different kinds, with loads that exist, and change with what was already used today', () => {
  const l = ideas(BENCH)
  assert.ok(l.length >= 4)
  assert.equal(new Set(l.map(x => JSON.stringify(x.sets))).size, l.length)
  for (const o of l) for (const s of o.sets) { assert.ok(s.kg > 0 && s.reps > 0); assert.equal(s.kg % 2.5, 0) }
  assert.ok(l.some(o => o.mode === 'fuerza') && !l.some(o => o.mode === 'bombeo'))
  assert.ok(ideas(CURL).some(o => o.mode === 'bombeo') && !ideas(CURL).some(o => o.mode === 'cima'))
  assert.notEqual(ideas(BENCH, { used: [l[0].mode, l[0].mode, l[0].mode] })[0].mode, l[0].mode)
  assert.equal(ideas(BENCH, { low: true })[0].mode, 'suave')
  assert.deepEqual(propose(history, lift('Nada'), null, T), [])
})
test('What he does with a proposal moves the next ones', () => {
  const mode = 'fuerza', sets = [{ kg: 70, reps: 5 }, { kg: 70, reps: 5 }], tries = [{ fecha: '2030-03-10', name: BENCH, mode, sets }, { fecha: '2030-03-12', name: BENCH, mode, sets }, { fecha: '2030-03-13', name: BENCH, mode, sets }]
  const rows = [...day('2030-03-10', BENCH, 'Pecho', 5, 70, 9, 2), ...day('2030-03-12', BENCH, 'Pecho', 3, 70, 10, 2)], ends = outcomes(rows, tries, T)
  assert.deepEqual(ends.map(e => e.result), ['hecha', 'corta', 'no'])
  assert.deepEqual(scoreboard(ends), { fuerza: { n: 2, ok: 1 } })
  const at = e => ideas(BENCH, { ends: e }).find(o => o.mode === mode).score, all = (result, n) => Array.from({ length: n }, () => ({ name: 'Otro', mode, result, gap: 0 }))
  assert.ok(at(all('hecha', 5)) > at([]) && at([]) > at(all('corta', 5)))
  const good = { fuerza: { n: 20, mean: 4, effect: 2 } }, poor = { fuerza: { n: 20, mean: -4, effect: -2 } }, s = l => ideas(BENCH, { learned: l }).find(o => o.mode === mode).score
  assert.ok(s(good) > s(poor))
})
test('Past sessions are read as a kind, and each kind keeps what came after it', () => {
  const m = (reps, kg) => modeOf(sessionMeasures(day('2030-01-01', BENCH, 'Pecho', reps, kg), BENCH)[0])
  assert.deepEqual([m(4, 80), m(7, 70), m(10, 60), m(14, 40)], ['fuerza', 'sube', 'volumen', 'bombeo'])
  assert.ok(learn(history, T).sube.n >= 1)
})
test('The step comes from the loads of the machine', () => {
  const rows = [72, 79, 86, 93].flatMap((kg, i) => day(`2030-02-0${i + 1}`, 'Remo · Máquina', 'Espalda', 8, kg)), { step, snap } = loadsOf(rows, 'Remo · Máquina', 2.5)
  assert.equal(step, 7); assert.equal(snap(82), 79); assert.equal(snap(100), 100)
})
test('Streaks, medals and greetings', () => {
  assert.deepEqual(streak(history, T), { now: 3, best: 3 })
  assert.ok(medals(history, T).every(m => m.share >= 0 && m.share <= 1)); assert.equal(medals(history, T).find(m => m.id === 'banca').got, 60)
  assert.match(greeting({ hour: 10, weekday: 3, since: 2, week: 1, goal: 3, streakNow: 5, today: false }, () => 0.1), /5 semanas/)
})

const PLAN = [row(1, 1, BENCH, 'Pecho'), row(1, 2, CURL, 'Bíceps'), row(2, 1, 'Sentadilla · Barra Olímpica 20kg', 'Cuádriceps')]
test('The plan is measured by muscle, and each gap comes with a concrete fix', () => {
  const chest = planCoverage(PLAN).find(m => m.id === 'pecho'), triceps = planCoverage(PLAN).find(m => m.id === 'triceps')
  assert.equal(chest.sets, 4); assert.equal(chest.freq, 1); assert.equal(triceps.sets, 2)
  const l = advise(PLAN, history, [], T), add = l.find(a => a.id === 'pecho')
  assert.equal(add.add.dia, 2); assert.ok(planCoverage([...PLAN, row(add.add.dia, 2, add.add.ejercicio, add.add.musculo, add.add.series)]).find(m => m.id === 'pecho').freq === 2)
  assert.equal(bestDay(PLAN, BENCH, 'Pecho').dia, 2)
})
test('Exercises are found by muscle, by zone and by name without accents', () => {
  assert.ok(findExercises(history, [], T, { muscle: 'pecho' }).every(x => x.group === 'pecho')); assert.equal(findExercises(history, [], T, { muscle: 'pecho' })[0].name, BENCH)
  assert.deepEqual([...new Set(findExercises(history, [], T, { text: 'brazos' }).map(x => x.group))].sort(), ['biceps', 'triceps'])
  assert.ok(findExercises(history, [], T, { text: 'biceps scott' }).some(x => x.name === CURL)); assert.equal(findExercises(history, [], T, { text: 'zzz' }).length, 0)
})
test('The model plan fits the time, repeats nothing and beats a poor plan', () => {
  for (const days of [2, 3, 4, 5]) {
    const p = modelPlan(PLAN, history, [], T, { days, minutes: 60 }), d = planDays(p)
    assert.equal(d.length, days); assert.ok(d.every(x => x.sets <= 15 && x.nombre), JSON.stringify(d.map(x => [x.sets, x.nombre]))); assert.equal(new Set(p.map(x => x.ejercicio)).size, p.length); assert.ok(planRows(p))
    assert.ok(planScore(p, history, T).total > planScore(PLAN, history, T).total, `${days}`)
  }
  assert.deepEqual(tidy([row(1, 9, 'B', ''), row(1, 3, 'A', '')]).map(x => [x.ejercicio, x.orden]), [['A', 1], ['B', 2]])
})
test('The server only takes a whole, clean routine', () => {
  assert.deepEqual(planRows(PLAN)[0], [1, 'Día 1', 1, BENCH, 'Pecho', 4, 8, '', 2.5])
  for (const bad of [[], null, [{ ...PLAN[0], series: 0 }], [{ ...PLAN[0], dia: 9 }], [{ ...PLAN[0], ejercicio: '=HOLA()' }], [PLAN[0], PLAN[0]], [{ ...PLAN[0], reps: 'x' }]]) assert.equal(planRows(bad), null)
})
test('A proposal he takes is kept once per day and lift, and can be withdrawn', () => {
  const take = sets => ({ op: 'try', try: { fecha: T, name: BENCH, mode: 'fuerza', sets } }), one = applyOps(emptyDoc(), [take([{ kg: 70, reps: 5 }]), take([{ kg: 72.5, reps: 5 }])])
  assert.equal(one.tries.length, 1); assert.equal(one.tries[0].sets[0].kg, 72.5); assert.equal(applyOps(one, [take(undefined)]).tries.length, 0)
  assert.throws(() => applyOps(emptyDoc(), [{ op: 'try', try: { fecha: 'x', name: BENCH } }]), /invalid_try/)
})
