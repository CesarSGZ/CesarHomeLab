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
const total = (id, key, scope, read, span = 90) => ({ id, scope, how: 'dailyRollUp', span, ...(span < 90 ? { first: 28 } : {}), rows: p => (p[key] ? [[dateOf(p.civilStartTime?.date), read(p[key])]] : []) });
const sample = (id, key, field, read) => ({ id, scope: 'health_metrics_and_measurements', how: 'reconcile', filter: (a, b) => `${id.replaceAll('-', '_')}.sample_time.civil_time >= "${a}" AND ${id.replaceAll('-', '_')}.sample_time.civil_time < "${b}"`, field,
  rows: p => { const v = p[key], t = v?.sampleTime; return v ? [[dateOf(t?.civilTime?.date) || localDate(t?.physicalTime, t?.utcOffset), { [field]: read(v) }]] : []; } });
const HEALTH = 'health_metrics_and_measurements', MOVE = 'activity_and_fitness';
const added = (...l) => (l.every(v => number(v) === null) ? null : l.reduce((t, v) => t + (number(v) || 0), 0));
export const TYPES = [
  { id: 'sleep', scope: 'sleep', how: 'reconcile', pageSize: 25, filter: (a, b) => `sleep.interval.civil_end_time >= "${a}" AND sleep.interval.civil_end_time < "${b}"`, rows: p => { const n = readNight(p.sleep); return n ? [[n.day, n]] : []; } },
  daily('daily-heart-rate-variability', 'dailyHeartRateVariability', HEALTH, v => ({ hrv: number(v.averageHeartRateVariabilityMilliseconds), hrvdeep: number(v.deepSleepRootMeanSquareOfSuccessiveDifferencesMilliseconds) })),
  daily('daily-resting-heart-rate', 'dailyRestingHeartRate', HEALTH, v => ({ rhr: number(v.beatsPerMinute) })),
  daily('daily-respiratory-rate', 'dailyRespiratoryRate', HEALTH, v => ({ resp: number(v.breathsPerMinute) })),
  daily('daily-oxygen-saturation', 'dailyOxygenSaturation', HEALTH, v => ({ spo2: number(v.averagePercentage), spo2min: number(v.lowerBoundPercentage) })),
  daily('daily-sleep-temperature-derivations', 'dailySleepTemperatureDerivations', HEALTH, v => { const a = number(v.nightlyTemperatureCelsius), b = number(v.baselineTemperatureCelsius); return { temp: a !== null && b !== null ? a - b : null }; }),
  total('steps', 'steps', MOVE, v => ({ steps: number(v.countSum) })),
  total('active-energy-burned', 'activeEnergyBurned', MOVE, v => ({ active: number(v.kcalSum) })),
  total('total-calories', 'totalCalories', MOVE, v => ({ total: number(v.kcalSum) }), 14),
  total('nutrition-log', 'nutritionLog', 'nutrition', v => { const g = n => number(v.nutrients?.find(x => x.nutrient === n)?.quantity?.gramsSum); return { kcal: number(v.energy?.kcalSum) || null, prot: g('PROTEIN'), carb: number(v.totalCarbohydrate?.gramsSum) ?? g('CARBOHYDRATES'), lip: number(v.totalFat?.gramsSum) }; }),
  sample('weight', 'weight', 'weight', v => number(v.weightGrams) / 1000 || null),
  sample('body-fat', 'bodyFat', 'fat', v => number(v.percentage)),
  daily('daily-vo2-max', 'dailyVo2Max', MOVE, v => ({ vo2: number(v.vo2Max) })),
  total('distance', 'distance', MOVE, v => ({ dist: number(v.millimetersSum) === null ? null : v.millimetersSum / 1e6 })),
  total('floors', 'floors', MOVE, v => ({ floors: number(v.countSum) })),
  total('active-zone-minutes', 'activeZoneMinutes', MOVE, v => ({ azm: added(v.sumInFatBurnHeartZone, v.sumInCardioHeartZone, v.sumInPeakHeartZone) })),
  total('active-minutes', 'activeMinutes', MOVE, v => { const of = k => number(v.activeMinutesRollupByActivityLevel?.find(x => x.activityLevel === k)?.activeMinutesSum); return { mod: of('MODERATE'), vig: of('VIGOROUS') }; }, 14),
  total('sedentary-period', 'sedentaryPeriod', MOVE, v => ({ sed: number(parseFloat(v.durationSum)) === null ? null : parseFloat(v.durationSum) / 60 })),
  total('hydration-log', 'hydrationLog', 'nutrition', v => ({ water: number(v.amountConsumed?.millilitersSum) || null })),
  // The pulse has two readings: the day's lowest, mean and highest, and the mean of each hour.
  { ...total('heart-rate-day', 'heartRate', HEALTH, v => ({ hrmin: number(v.beatsPerMinuteMin), hravg: number(v.beatsPerMinuteAvg), hrmax: number(v.beatsPerMinuteMax) }), 14), api: 'heart-rate' },
  { id: 'heart-rate-hours', api: 'heart-rate', scope: HEALTH, how: 'rollUp', span: 13, first: 13, out: 'hours' },
  { id: 'exercise', scope: MOVE, how: 'reconcile', pageSize: 25, out: 'moves', filter: (a, b) => `exercise.interval.civil_start_time >= "${a}" AND exercise.interval.civil_start_time < "${b}"` }
];
// One call, for the days from «from» up to and including «to» (both dates).
export function requestFor(type, from, to, addDays, pageToken = '') {
  const end = addDays(to, 1), base = `users/me/dataTypes/${type.api || type.id}/dataPoints:${type.how}`;
  // Two hours early: his midnight comes before the one in UTC. What falls on other days is dropped when reading. Google refuses more than 14 days, those hours included.
  if (type.how === 'rollUp') return { path: base, body: { range: { startTime: `${addDays(from, -1)}T22:00:00Z`, endTime: new Date(Math.min(Date.now(), Date.parse(`${end}T00:00:00Z`))).toISOString() }, windowSize: '3600s', ...(pageToken ? { pageToken } : {}) } };
  if (type.how === 'dailyRollUp') return { path: base, body: { range: { start: civil(from), end: civil(end) }, windowSizeDays: 1, ...(pageToken ? { pageToken } : {}) } };
  const q = new URLSearchParams({ filter: type.filter(from, end), pageSize: String(type.pageSize || 1000), ...(pageToken ? { pageToken } : {}) });
  return { path: `${base}?${q}` };
}
export const pointsOf = answer => answer?.dataPoints || answer?.rollupDataPoints || [];

// ---------- Reading the answers ----------
function readNight(s) {
  const day = dateOf(s?.interval?.civilEndTime?.date) || localDate(s?.interval?.endTime, s?.interval?.endUtcOffset);
  if (!day) return null;
  const sum = { AWAKE: 0, LIGHT: 0, DEEP: 0, REM: 0, ASLEEP: 0, RESTLESS: 0 }, listed = s.summary?.stagesSummary;
  if (listed?.length) for (const x of listed) { if (x.type in sum) sum[x.type] += number(x.minutes) || 0; }
  else for (const x of s.stages || []) if (x.type in sum && minutes(x) > 0) sum[x.type] += minutes(x);
  const asleep = number(s.summary?.minutesAsleep) || sum.LIGHT + sum.DEEP + sum.REM + sum.ASLEEP;
  if (!asleep) return null;
  if (s.metadata?.nap) return { day, nap: asleep };
  const clock = (time, offset) => { const t = Date.parse(time), v = Math.round((t + (parseFloat(offset ?? s.interval.endUtcOffset) || 0) * 1000 - Date.parse(`${day}T00:00:00Z`)) / 6e4); return Number.isFinite(v) ? v : null; };
  const bed = clock(s.interval.startTime, s.interval.startUtcOffset), wake = clock(s.interval.endTime);
  const staged = sum.DEEP + sum.REM > 0;
  return { day, sleep: asleep, ...(bed === null || wake === null ? {} : { bed, wake }), ...(staged ? { deep: sum.DEEP, rem: sum.REM, awake: number(s.summary?.minutesAwake) ?? sum.AWAKE } : {}) };
}
// Every point of one type → { day: { field: value } }. A night in two pieces adds up; several weigh-ins leave their median.
export function readDays(type, points) {
  const out = {}, many = {};
  for (const p of points) for (const [day, values] of type.rows(p)) {
    if (!day) continue;
    const d = out[day] ||= {};
    for (const [f, v] of Object.entries(values)) {
      if (f === 'day' || v === null || !Number.isFinite(v)) continue;
      if (f === 'bed') d[f] = Math.min(d[f] ?? v, v); else if (f === 'wake') d[f] = Math.max(d[f] ?? v, v);
      else if (type.id === 'sleep') d[f] = (d[f] || 0) + v;
      else if (type.field) { (many[day] ||= []).push(v); d[f] = median(many[day]); }
      else d[f] = v;
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, d]) => Object.keys(d).length));
}

// Mean pulse of each hour → { day: 24 values or null }, only for the days asked for.
const HOUR = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
export function readHours(points, from, to) {
  const out = {};
  for (const p of points) {
    const v = number(p.heartRate?.beatsPerMinuteAvg), t = Date.parse(p.startTime); if (v === null || !Number.isFinite(t)) continue;
    const [day, h] = HOUR.format(t).split(' '); if (day >= from && day <= to) (out[day] ||= Array(24).fill(null))[+h] = Math.round(v);
  }
  return out;
}
// Workouts and walks the band noticed by itself, or that another app wrote in Google Health.
export function readMoves(points) {
  const out = {};
  for (const { exercise: e } of points) {
    if (!e?.interval) continue;
    const i = e.interval, off = (parseFloat(i.startUtcOffset) || 0) * 1000, t = Date.parse(i.startTime) + off; if (!Number.isFinite(t)) continue;
    const day = new Date(t).toISOString().slice(0, 10), m = e.metricsSummary || {}, long = parseFloat(e.activeDuration) / 60 || minutes(i);
    (out[day] ||= []).push({ kind: e.exerciseType || '', name: e.displayName || '', at: Math.round((t - Date.parse(`${day}T00:00:00Z`)) / 6e4), min: long, kcal: number(m.caloriesKcal), hr: number(m.averageHeartRateBeatsPerMinute), km: number(m.distanceMillimeters) === null ? null : m.distanceMillimeters / 1e6, azm: number(m.activeZoneMinutes) });
  }
  for (const l of Object.values(out)) l.sort((a, b) => a.at - b.at);
  return out;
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
