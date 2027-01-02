// What the app cannot know by itself about a workout: he was in a hurry, got distracted, something hurt. One touch at the
// end, or nothing: a workout without marks is a normal one. A marked day is kept whole; it only stops counting where it
// would be unfair. Pure logic.
import { mean, median } from './health-model.js';

export const FLAGS = {
  prisa: { name: 'Con prisa', day: 'Con prisa' },
  movil: { name: 'Me entretuve', day: 'Entretenido' },
  lleno: { name: 'Gimnasio lleno', day: 'Con el gimnasio lleno' },
  dolor: { name: 'Molestias', day: 'Con molestias' },
  flojo: { name: 'Sin fuerzas', day: 'Sin fuerzas' }
};
// Where each mark keeps the day out. «Sin fuerzas» takes it out of nowhere: it is what the patterns look for.
const OUT = { prisa: ['force', 'sets', 'pace', 'rest'], dolor: ['force', 'sets'], movil: ['pace', 'rest'], lleno: ['pace', 'rest'], flojo: [] };
export const cleanFlags = l => Object.keys(FLAGS).filter(f => Array.isArray(l) && l.includes(f));
export const isOut = (sessions, day, what) => (sessions?.[day] || []).some(f => OUT[f]?.includes(what));
export const daysOut = (sessions, what) => new Set(Object.keys(sessions || {}).filter(d => isOut(sessions, d, what)));
// The workouts for the patterns, without what the marks explain.
export const fairWorkouts = (list, sessions) => list.map(w => { const out = {}; for (const k of ['force', 'sets', 'pace']) if (isOut(sessions, w.fecha, k)) out[k] = null; if (isOut(sessions, w.fecha, 'rest')) out.pause = null; return { ...w, ...out }; });
// A proposal left half done in a hurry or in pain says nothing about the proposal.
export const fairEnds = (ends, sessions) => ends.filter(e => !(e.result === 'corta' && isOut(sessions, e.fecha, 'sets')));
// What those days look like next to the normal ones of the same weeks.
export const LEAST = 3;
export function contextReport(list, sessions) {
  const marked = list.filter(w => sessions?.[w.fecha]?.length), first = marked[0]?.fecha, normal = list.filter(w => !sessions?.[w.fecha]?.length && first && w.fecha >= first);
  const of = (l, k) => { const v = l.map(w => w[k]).filter(x => x !== null && x !== undefined); return v.length >= LEAST ? (k === 'force' ? mean(v) : median(v)) : null; };
  return Object.keys(FLAGS).map(flag => {
    const l = marked.filter(w => sessions[w.fecha].includes(flag)), gap = k => { const a = of(l, k), b = of(normal, k); return a === null || b === null ? null : a - b; };
    return { flag, n: l.length, normal: normal.length, force: gap('force'), sets: gap('sets'), pace: gap('pace') };
  }).filter(r => r.n);
}
