// Google Health answers → the owner's health document. Pure logic, no network: shapes from health.googleapis.com, version v4.
// int64 values come as text, and a type he did not allow or never recorded is simply missing.
import { median } from './health-model.js';

const SCOPE = 'https://www.googleapis.com/auth/googlehealth.';
export const SCOPES = ['activity_and_fitness', 'health_metrics_and_measurements', 'sleep'].map(s => `${SCOPE}${s}.readonly`);
// Food is a permission of its own, asked for apart: Google's guides name it but its machine-readable list does not, and one
// unknown scope would make the whole request fail.
export const FOOD_SCOPE = `${SCOPE}nutrition.readonly`;
const pad = n => String(n).padStart(2, '0');
const number = v => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
const dateOf = d => (d?.year && d?.month && d?.day ? `${d.year}-${pad(d.month)}-${pad(d.day)}` : null);
const civil = iso => { const [year, month, day] = iso.split('-').map(Number); return { date: { year, month, day }, time: {} }; };
// A moment and the offset of the place where it was recorded: the calendar day there.
const localDate = (time, offset) => { const t = Date.parse(time), s = parseFloat(offset) || 0; return Number.isFinite(t) ? new Date(t + s * 1000).toISOString().slice(0, 10) : null; };
const minutes = s => (Date.parse(s.endTime) - Date.parse(s.startTime)) / 6e4;

// ---------- What to ask for ----------
const daily = (id, key, scope, read) => ({ id, scope, how: 'reconcile', filter: (a, b) => `${id.replaceAll('-', '_')}.date >= "${a}" AND ${id.replaceAll('-', '_')}.date < "${b}"`, rows: p => { const v = p[key]; return v ? [[dateOf(v.date), read(v)]] : []; } });
const total = (id, key, scope, read, span = 90) => ({ id, scope, how: 'dailyRollUp', span, rows: p => (p[key] ? [[dateOf(p.civilStartTime?.date), read(p[key])]] : []) });
const sample = (id, key, field, read) => ({ id, scope: 'health_metrics_and_measurements', how: 'reconcile', filter: (a, b) => `${id.replaceAll('-', '_')}.sample_time.civil_time >= "${a}" AND ${id.replaceAll('-', '_')}.sample_time.civil_time < "${b}"`, field,
  rows: p => { const v = p[key], t = v?.sampleTime; return v ? [[dateOf(t?.civilTime?.date) || localDate(t?.physicalTime, t?.utcOffset), { [field]: read(v) }]] : []; } });
const HEALTH = 'health_metrics_and_measurements', MOVE = 'activity_and_fitness';
export const TYPES = [
  { id: 'sleep', scope: 'sleep', how: 'reconcile', pageSize: 25, filter: (a, b) => `sleep.interval.civil_end_time >= "${a}" AND sleep.interval.civil_end_time < "${b}"`, rows: p => { const n = readNight(p.sleep); return n ? [[n.day, n]] : []; } },
  daily('daily-heart-rate-variability', 'dailyHeartRateVariability', HEALTH, v => ({ hrv: number(v.averageHeartRateVariabilityMilliseconds) })),
  daily('daily-resting-heart-rate', 'dailyRestingHeartRate', HEALTH, v => ({ rhr: number(v.beatsPerMinute) })),
  daily('daily-respiratory-rate', 'dailyRespiratoryRate', HEALTH, v => ({ resp: number(v.breathsPerMinute) })),
  daily('daily-oxygen-saturation', 'dailyOxygenSaturation', HEALTH, v => ({ spo2: number(v.averagePercentage) })),
  daily('daily-sleep-temperature-derivations', 'dailySleepTemperatureDerivations', HEALTH, v => { const a = number(v.nightlyTemperatureCelsius), b = number(v.baselineTemperatureCelsius); return { temp: a !== null && b !== null ? a - b : null }; }),
  total('steps', 'steps', MOVE, v => ({ steps: number(v.countSum) })),
  total('active-energy-burned', 'activeEnergyBurned', MOVE, v => ({ active: number(v.kcalSum) })),
  total('total-calories', 'totalCalories', MOVE, v => ({ total: number(v.kcalSum) }), 14),
  total('nutrition-log', 'nutritionLog', 'nutrition', v => { const g = n => number(v.nutrients?.find(x => x.nutrient === n)?.quantity?.gramsSum); return { kcal: number(v.energy?.kcalSum) || null, prot: g('PROTEIN'), carb: number(v.totalCarbohydrate?.gramsSum) ?? g('CARBOHYDRATES'), lip: number(v.totalFat?.gramsSum) }; }),
  sample('weight', 'weight', 'weight', v => number(v.weightGrams) / 1000 || null),
  sample('body-fat', 'bodyFat', 'fat', v => number(v.percentage))
];
// One call, for the days from «from» up to and including «to» (both dates).
export function requestFor(type, from, to, addDays, pageToken = '') {
  const end = addDays(to, 1), base = `users/me/dataTypes/${type.id}/dataPoints:${type.how}`;
  if (type.how === 'dailyRollUp') return { path: base, body: { range: { start: civil(from), end: civil(end) }, windowSizeDays: 1, ...(pageToken ? { pageToken } : {}) } };
  const q = new URLSearchParams({ filter: type.filter(from, end), pageSize: String(type.pageSize || 1000), ...(pageToken ? { pageToken } : {}) });
  return { path: `${base}?${q}` };
}
export const pointsOf = answer => answer?.dataPoints || answer?.rollupDataPoints || [];

// ---------- Reading the answers ----------
function readNight(s) {
  const day = dateOf(s?.interval?.civilEndTime?.date) || localDate(s?.interval?.endTime, s?.interval?.endUtcOffset);
  if (!day || s.metadata?.nap) return null;
  const sum = { AWAKE: 0, LIGHT: 0, DEEP: 0, REM: 0, ASLEEP: 0, RESTLESS: 0 }, listed = s.summary?.stagesSummary;
  if (listed?.length) for (const x of listed) { if (x.type in sum) sum[x.type] += number(x.minutes) || 0; }
  else for (const x of s.stages || []) if (x.type in sum && minutes(x) > 0) sum[x.type] += minutes(x);
  const asleep = number(s.summary?.minutesAsleep) || sum.LIGHT + sum.DEEP + sum.REM + sum.ASLEEP;
  if (!asleep) return null;
  const staged = sum.DEEP + sum.REM > 0;
  return { day, sleep: asleep, ...(staged ? { deep: sum.DEEP, rem: sum.REM, awake: number(s.summary?.minutesAwake) ?? sum.AWAKE } : {}) };
}
// Every point of one type → { day: { field: value } }. A night in two pieces adds up; several weigh-ins leave their median.
export function readDays(type, points) {
  const out = {}, many = {};
  for (const p of points) for (const [day, values] of type.rows(p)) {
    if (!day) continue;
    const d = out[day] ||= {};
    for (const [f, v] of Object.entries(values)) {
      if (f === 'day' || v === null || !Number.isFinite(v)) continue;
      if (type.id === 'sleep') d[f] = (d[f] || 0) + v;
      else if (type.field) { (many[day] ||= []).push(v); d[f] = median(many[day]); }
      else d[f] = v;
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, d]) => Object.keys(d).length));
}

// ---------- Pulse during a workout ----------
export const STEP = 15; // Seconds each point stands for.
export const pulseRequest = (from, to) => ({ path: 'users/me/dataTypes/heart-rate/dataPoints:rollUp', body: { range: { startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString() }, windowSize: `${STEP}s`, pageSize: 5000 } });
// → { from, to, step, bpm: [value or null] } or null when the band recorded nothing useful.
export function readPulse(points, from, to) {
  const bpm = Array(Math.ceil((to - from) / 1000 / STEP)).fill(null);
  for (const p of points) { const i = Math.round((Date.parse(p.startTime) - from) / 1000 / STEP), v = number(p.heartRate?.beatsPerMinuteAvg); if (i >= 0 && i < bpm.length && v >= 25 && v <= 240) bpm[i] = Math.round(v); }
  return bpm.filter(v => v !== null).length >= 8 ? { from, to, step: STEP, bpm } : null;
}
