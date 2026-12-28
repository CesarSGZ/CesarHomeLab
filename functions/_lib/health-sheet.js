// A copy of everything about his health in his own Google Sheet, next to the workouts: one row a day, one a workout and the pulse of
// each hour. D1 is what the app reads; the Sheet is his, and nothing is ever deleted from it. Only rows that changed are sent.
import { METRICS, joinDays } from '../../control/health-insights.js';
import { readDoc } from './training-health-store.js';

const STATE = 'cesar-salud-sheet', LAB = 'training-lab', BATCH = 150, WAIT = 60e3;
const read = async (env, name) => { const row = await env.CONTROL_DB.prepare('SELECT payload FROM personal_datasets WHERE name = ?').bind(name).first(); return row ? JSON.parse(row.payload) : null; };
const save = (env, state) => env.CONTROL_DB.prepare('INSERT INTO personal_datasets(name,payload,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').bind(STATE, JSON.stringify(state), new Date().toISOString()).run();
const clock = m => { const t = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
// A cell that starts like a formula would be run by the Sheet.
const text = v => String(v || '').replace(/^[=+@-]+/, '').slice(0, 80), cell = v => (v === undefined || v === null ? '' : v);
const FIELDS = Object.entries(METRICS).filter(([, m]) => m.group !== 'gym');
const HEAD = FIELDS.map(([, m]) => `${m.name}${m.kind === 'time' ? ' (min)' : m.unit ? ` (${m.unit})` : ''}`);
export function sheetTables(doc, weights = []) {
  const days = joinDays(doc, { weights });
  return [
    { hoja: 'Salud', columnas: ['Fecha', ...HEAD], filas: Object.keys(days).sort().map(d => [d, ...FIELDS.map(([f, m]) => (m.kind === 'clock' && days[d][f] !== undefined ? clock(days[d][f]) : cell(days[d][f])))]) },
    { hoja: 'Salud actividades', columnas: ['Inicio', 'Actividad', 'Nombre', 'Minutos', 'Km', 'Kcal', 'Pulso medio', 'Minutos en zona'], filas: Object.keys(doc.moves || {}).sort().flatMap(d => doc.moves[d].map(m => [`${d} ${clock(m.at)}`, text(m.kind), text(m.name), m.min, cell(m.km), cell(m.kcal), cell(m.hr), cell(m.azm)])) },
    { hoja: 'Salud pulso por horas', columnas: ['Fecha', ...Array.from({ length: 24 }, (_, h) => `${h} h`)], filas: Object.keys(doc.hours || {}).sort().map(d => [d, ...doc.hours[d].map(cell)]) }
  ];
}
const sum = row => { let h = 5381; for (const c of JSON.stringify(row)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
export async function sheetInfo(env) { const s = await read(env, STATE); return s ? { saved: s.saved || null, error: s.error || null, days: Object.keys(s.sums?.Salud || {}).length } : null; }
// One stretch; the page calls again while something is left.
export async function saveToSheet(env) {
  const lab = await read(env, LAB); if (!lab?.sheet) return { left: 0 };
  const { doc } = await readDoc(env), state = (await read(env, STATE)) || {};
  // One at a time: two copies at once would wait for each other, and so would the sets he is logging.
  if (state.busy && Date.now() - state.busy < WAIT) return { left: 0 };
  const sums = { ...(state.sums || {}) }; let room = BATCH, left = 0; const send = [];
  for (const t of sheetTables(doc, lab.bodyWeight || [])) {
    const known = sums[t.hoja] || {}, seen = new Set(), rows = t.filas.filter(r => { if (seen.has(r[0])) return false; seen.add(r[0]); return known[r[0]] !== sum(r); }), now = rows.slice(0, room);
    room -= now.length; left += rows.length - now.length; if (now.length) { 
      // An empty cell leaves the Sheet as it was, and null clears it: a weigh-in he deletes goes from both.
      const kg = t.columnas.indexOf('Peso (kg)'); send.push({ ...t, filas: now.map(r => (kg > 0 && known[r[0]] && r[kg] === '' ? r.with(kg, null) : r)) }); sums[t.hoja] = { ...known, ...Object.fromEntries(now.map(r => [r[0], sum(r)])) }; }
  }
  if (!send.length) return { left: 0 };
  await save(env, { ...state, busy: Date.now() }); let error = null;
  try {
    const r = await fetch(lab.sheet.url, { method: 'POST', redirect: 'follow', signal: AbortSignal.timeout(50_000), headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: lab.sheet.key, tablas: send }) }), result = await r.json();
    // The first version of the script answers ok without knowing what a table is.
    if (!result.ok) error = 'sheet_unavailable'; else if (result.tablas === undefined) error = 'sheet_old';
  } catch { error = 'sheet_unavailable'; }
  await save(env, error ? { ...state, error } : { sums, saved: new Date().toISOString(), error: null });
  return { left: error ? 0 : left, error };
}
