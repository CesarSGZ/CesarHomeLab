// Pure logic for the owner's health data: reading what a phone, a watch or a CSV sends, one record per day, and what it
// means for food, weight and training. No personal numbers here: everything arrives from the private API.
export const FIELDS = {
  steps: { min: 0, max: 100000 }, sleep: { min: 30, max: 960 }, deep: { min: 0, max: 600 }, rem: { min: 0, max: 600 }, awake: { min: 0, max: 600 },
  rhr: { min: 25, max: 130 }, hrv: { min: 3, max: 300 }, weight: { min: 35, max: 250 }, fat: { min: 3, max: 70 },
  kcal: { min: 0, max: 12000 }, prot: { min: 0, max: 600 }, carb: { min: 0, max: 1500 }, lip: { min: 0, max: 600 },
  active: { min: 0, max: 8000 }, total: { min: 0, max: 12000 }, energy: { min: 1, max: 5 },
  resp: { min: 5, max: 40 }, spo2: { min: 70, max: 100 }, temp: { min: -6, max: 6 }, // Breaths a minute, oxygen, and skin temperature against his usual.
  nap: { min: 1, max: 600 }, bed: { min: -720, max: 720 }, wake: { min: 0, max: 1200 }, // Minutes from the midnight of the day he wakes up: 23:30 is -30.
  hrvdeep: { min: 3, max: 300 }, spo2min: { min: 50, max: 100 }, hrmin: { min: 25, max: 150 }, hravg: { min: 30, max: 200 }, hrmax: { min: 40, max: 240 }, vo2: { min: 10, max: 90 },
  dist: { min: 0, max: 200 }, floors: { min: 0, max: 1000 }, azm: { min: 0, max: 1440 }, mod: { min: 0, max: 1440 }, vig: { min: 0, max: 1440 }, sed: { min: 0, max: 1440 }, water: { min: 0, max: 15000 }
};
const DAY = /^\d{4}-\d{2}-\d{2}$/, HOME = 'Europe/Berlin'; // Same clock as Madrid.
const finite = v => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
const ok = (f, v) => v !== null && v >= FIELDS[f].min && v <= FIELDS[f].max;
const round = (f, v) => (['weight', 'fat', 'dist'].includes(f) ? Math.round(v * 100) / 100 : ['resp', 'spo2', 'spo2min', 'temp', 'vo2'].includes(f) ? Math.round(v * 10) / 10 : Math.round(v));
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export const mean = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
export const median = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

export const emptyDoc = () => ({ days: {}, raw: {}, profile: {}, goal: null, reviewed: [], marks: {}, tries: [], sources: {}, received: null, pulse: {}, hours: {}, moves: {}, libra: {}, sessions: {} });

// ---------- Health Connect, sent by a bridge app ----------
// The day a moment belongs to: its own offset if it has one; a UTC time is turned into the phone's zone.
export function localDay(time, zone) {
  const t = String(time || '');
  if (!/^\d{4}-\d{2}-\d{2}/.test(t)) return null;
  if (/[+-]\d{2}:?\d{2}(\[.*\])?$/.test(t) || !/T/.test(t)) return t.slice(0, 10);
  const at = new Date(t);
  if (Number.isNaN(+at)) return null;
  const format = z => new Intl.DateTimeFormat('sv-SE', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  try { return format(zone && zone !== 'UTC' && zone !== 'Z' ? zone : HOME); } catch { return format(HOME); }
}
// Two bridge apps, two spellings of the same record types.
const TYPES = {
  steps: 'steps', sleep: 'sleep', resting_heart_rate: 'rhr', heart_rate_variability: 'hrv', weight: 'weight', body_fat: 'fat', nutrition: 'food',
  active_calories: 'active', active_calories_burned: 'active', total_calories: 'total', total_calories_burned: 'total'
};
const STAGE = { 1: 'awake', 2: 'light', 3: 'awake', 4: 'light', 5: 'deep', 6: 'rem', 7: 'awake', AWAKE: 'awake', SLEEPING: 'light', OUT_OF_BED: 'awake', LIGHT: 'light', DEEP: 'deep', REM: 'rem', AWAKE_IN_BED: 'awake' };
const stageOf = s => STAGE[String(s ?? '').toUpperCase().replace(/^.*STAGE_(TYPE_)?/, '')] || null;
const first = (o, ...keys) => { for (const k of keys) { const v = finite(o?.[k]); if (v !== null) return v; } return null; };
const minutes = (a, b) => (Date.parse(b) - Date.parse(a)) / 6e4;

function readRecord(kind, r) {
  if (kind === 'steps') return { v: first(r, 'count', 'steps') };
  if (kind === 'rhr') return { v: first(r, 'bpm', 'avg', 'avg_bpm') };
  if (kind === 'hrv') return { v: first(r, 'rmssd_millis', 'avg') };
  if (kind === 'weight') return { v: first(r, 'kilograms', 'kg') };
  if (kind === 'fat') return { v: first(r, 'percentage', 'percent') };
  if (kind === 'active' || kind === 'total') return { v: first(r, 'calories', 'kilocalories') };
  if (kind === 'food') {
    const f = { kcal: first(r, 'calories', 'kilocalories'), prot: first(r, 'protein_grams', 'protein_g'), carb: first(r, 'carbs_grams', 'carbs_g'), lip: first(r, 'fat_grams', 'fat_g') };
    return Object.values(f).some(v => v !== null) ? { v: 0, f } : { v: null };
  }
  const span = finite(r.duration_seconds) !== null ? r.duration_seconds / 60 : minutes(r.start_time, r.session_end_time || r.end_time), s = { awake: 0, light: 0, deep: 0, rem: 0 };
  for (const x of Array.isArray(r.stages) ? r.stages : []) {
    const k = stageOf(x.stage), m = finite(x.duration_seconds) !== null ? x.duration_seconds / 60 : minutes(x.start_time, x.end_time);
    if (k && m > 0) s[k] += m;
  }
  const asleep = s.light + s.deep + s.rem;
  return { v: asleep || (Number.isFinite(span) ? span - s.awake : null), s: asleep ? s : null };
}
// → [{ kind, key, day, from, v, f?, s? }] plus deletions. Unknown types are ignored on purpose.
export function readWebhook(body) {
  const zone = body?.timezone, records = [], deleted = [];
  for (const [name, kind] of Object.entries(TYPES)) for (const r of Array.isArray(body?.[name]) ? body[name] : []) {
    // A night belongs to the morning it ends; everything else, to the moment it starts.
    const when = kind === 'sleep' ? r.session_end_time || r.end_time || r.start_time : r.start_time || r.time;
    const day = localDay(when, zone), read = readRecord(kind, r);
    if (!day || read.v === null || !Number.isFinite(read.v) || read.v < 0) continue;
    records.push({ kind, key: String(r.metadata?.id || r.id || `${r.start_time || r.time}|${r.end_time || ''}`).slice(0, 80), day, from: String(r.metadata?.data_origin || r.data_origin || '').slice(0, 60), ...read });
  }
  for (const d of Array.isArray(body?.deleted) ? body.deleted : []) if (d?.id) deleted.push(String(d.id).slice(0, 80));
  return { records, deleted };
}

const FOOD = ['kcal', 'prot', 'carb', 'lip'];
// One day from its records. A phone and a watch both count the same steps: per app the records add up, and the app that saw most wins.
export function dayFromRaw(list) {
  const out = {}, by = kind => { const m = new Map(); for (const r of list) if (r.kind === kind) m.set(r.from, [...(m.get(r.from) || []), r]); return [...m.values()]; };
  for (const kind of ['steps', 'active', 'total']) { const sums = by(kind).map(l => l.reduce((t, r) => t + r.v, 0)); if (sums.length) out[kind] = Math.max(...sums); }
  for (const kind of ['rhr', 'hrv', 'weight', 'fat']) { const l = list.filter(r => r.kind === kind); if (l.length) out[kind] = median(l.map(r => r.v)); }
  const nights = by('sleep').map(l => ({ v: l.reduce((t, r) => t + r.v, 0), s: l.filter(r => r.s).reduce((t, r) => ({ deep: t.deep + r.s.deep, rem: t.rem + r.s.rem, awake: t.awake + r.s.awake, n: 1 }), { deep: 0, rem: 0, awake: 0, n: 0 }) })).sort((a, b) => b.v - a.v)[0];
  if (nights) { out.sleep = nights.v; if (nights.s.n) Object.assign(out, { deep: nights.s.deep, rem: nights.s.rem, awake: nights.s.awake }); }
  const food = by('food').map(l => Object.fromEntries(FOOD.map(f => [f, l.some(r => r.f[f] !== null) ? l.reduce((t, r) => t + (r.f[f] || 0), 0) : null]))).sort((a, b) => (b.kcal || 0) - (a.kcal || 0))[0];
  if (food) for (const f of FOOD) if (food[f] !== null) out[f] = food[f];
  return Object.fromEntries(Object.entries(out).filter(([f, v]) => ok(f, v)).map(([f, v]) => [f, round(f, v)]));
}
const ADDS_UP = new Set(['steps', 'active', 'total', 'kcal', 'prot', 'carb', 'lip', 'sleep']);
// The same record can arrive many times and a day comes in pieces, so the pieces are kept for a few days after they arrive.
const KEEP_RAW = 3, MAX_RAW = 1_100_000;
function ingest(doc, op) {
  const { records, deleted } = readWebhook(op.body), today = op.today, touched = new Set(), raw = { ...doc.raw };
  const open = day => { if (!raw[day] || !touched.has(day)) raw[day] = { at: today, base: raw[day]?.base || (raw[day] ? null : doc.days[day] || null), r: { ...(raw[day]?.r || {}) } }; raw[day].at = today; touched.add(day); return raw[day]; };
  for (const { kind, key, day, ...rest } of records) if (day <= addDays(today, 1)) open(day).r[`${kind}:${key}`] = { kind, ...rest };
  if (deleted.length) for (const day of Object.keys(raw)) for (const id of deleted) for (const k of Object.keys(raw[day].r)) if (k.endsWith(`:${id}`)) delete open(day).r[k];
  const days = { ...doc.days };
  for (const day of touched) {
    const now = dayFromRaw(Object.values(raw[day].r)), base = raw[day].base || {}, next = { ...(days[day] || {}), ...now };
    // A day whose pieces were already thrown away: a late piece never makes its total smaller.
    for (const f of ADDS_UP) if (base[f] !== undefined && now[f] !== undefined) next[f] = Math.max(base[f], now[f]);
    days[day] = next;
  }
  for (const day of Object.keys(raw)) if (raw[day].at < addDays(today, -KEEP_RAW)) delete raw[day];
  for (const day of Object.keys(raw).sort()) { if (JSON.stringify(raw).length <= MAX_RAW) break; delete raw[day]; }
  const kinds = [...new Set(records.map(r => r.kind))], sources = { ...doc.sources };
  for (const k of kinds) sources[k] = today;
  return { ...doc, days, raw, sources, received: op.now, last: { at: op.now, records: records.length, days: touched.size, kinds, keys: Object.keys(op.body || {}).slice(0, 30) } };
}

// ---------- Google Health, read by the server ----------
// It gives whole days, already joined from every device, so each figure replaces the one before; what it does not bring stays.
const GOOGLE_KIND = { 'daily-heart-rate-variability': 'hrv', 'daily-resting-heart-rate': 'rhr', 'active-energy-burned': 'active', 'total-calories': 'total', 'nutrition-log': 'food', 'body-fat': 'fat', sleep: 'sleep', steps: 'steps', weight: 'weight',
  'daily-respiratory-rate': 'resp', 'daily-oxygen-saturation': 'spo2', 'daily-sleep-temperature-derivations': 'temp', 'heart-rate-day': 'heart', distance: 'dist', floors: 'floors', 'active-zone-minutes': 'azm', 'daily-vo2-max': 'vo2', 'hydration-log': 'water', exercise: 'moves' };
// The pulse of each hour (24 numbers a day) and the workouts the band noticed: kept for good, like the days.
const cleanHours = l => (Array.isArray(l) && l.length === 24 ? l.map(v => (finite(v) !== null && v >= 25 && v <= 240 ? Math.round(v) : null)) : null);
const cleanMove = m => { const n = (v, top) => (finite(v) !== null && v > 0 && v <= top ? +v : null), out = { kind: String(m?.kind || '').slice(0, 60), name: String(m?.name || '').slice(0, 60), at: Math.round(finite(m?.at) ?? 0), min: Math.round(n(m?.min, 1440) || 0) }; for (const [f, top] of [['kcal', 9000], ['hr', 240], ['km', 400], ['azm', 1440]]) { const v = n(m?.[f], top); if (v) out[f] = f === 'km' ? Math.round(v * 100) / 100 : Math.round(v); } return out.min ? out : null; };
const KEEP_PULSE = 30;
// Libra is where his weight lives: `libra` remembers which entry each day came from. What he deletes there, within the stretch read, goes here too.
function fromLibra(doc, op) {
  const days = { ...doc.days }, libra = { ...(doc.libra || {}) }, entries = op.entries || {};
  if (op.from) for (const day of Object.keys(libra)) if (day >= op.from && !entries[day]) { delete libra[day]; const { weight, ...d } = days[day] || {}; if (Object.keys(d).length) days[day] = d; else delete days[day]; }
  for (const [day, e] of Object.entries(entries)) { if (!DAY.test(day) || day > addDays(op.today, 1) || !ok('weight', finite(e?.kg))) continue; days[day] = { ...(days[day] || {}), weight: round('weight', +e.kg), ...(ok('fat', finite(e.fat)) ? { fat: round('fat', +e.fat) } : {}) }; libra[day] = String(e.id || '').slice(0, 40); }
  return { ...doc, days, libra, sources: { ...doc.sources, ...(Object.keys(entries).length ? { weight: op.today } : {}) }, received: op.now };
}
function fromGoogle(doc, op) {
  const days = { ...doc.days }, sources = { ...doc.sources };
  for (const [day, values] of Object.entries(op.days || {})) {
    if (!DAY.test(day) || day > addDays(op.today, 1)) continue;
    const d = { ...(days[day] || {}) };
    // A night read again may have lost its stages: old ones never stay next to a new total.
    if (ok('sleep', finite(values.sleep))) for (const f of ['deep', 'rem', 'awake', 'bed', 'wake']) delete d[f];
    for (const [f, v] of Object.entries(values)) if (FIELDS[f] && ok(f, finite(v)) && !(f === 'weight' && doc.libra?.[day])) d[f] = round(f, +v);
    if (Object.keys(d).length) days[day] = d;
  }
  for (const k of op.kinds || []) if (GOOGLE_KIND[k]) sources[GOOGLE_KIND[k]] = op.today;
  const pulse = Object.fromEntries(Object.entries({ ...(doc.pulse || {}), ...(op.pulse || {}) }).filter(([d]) => DAY.test(d)).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-KEEP_PULSE));
  const hours = { ...(doc.hours || {}) }, moves = { ...(doc.moves || {}) }, fine = day => DAY.test(day) && day <= addDays(op.today, 1);
  for (const [day, l] of Object.entries(op.hours || {})) { const c = fine(day) && cleanHours(l); if (c && c.some(v => v !== null)) hours[day] = c; }
  for (const [day, l] of Object.entries(op.moves || {})) { const c = fine(day) && Array.isArray(l) ? l.map(cleanMove).filter(Boolean).slice(0, 12) : []; if (c.length) moves[day] = c; }
  return { ...doc, days, sources, pulse, hours, moves, received: op.now };
}

// ---------- Changes the page and the bridge can make ----------
export function cleanProfile(p) {
  const age = finite(p?.age), height = finite(p?.height), meals = finite(p?.meals);
  if ((age !== null && (age < 14 || age > 99)) || (height !== null && (height < 120 || height > 230))) throw new Error('invalid_profile');
  return { age: age === null ? null : Math.round(age), height: height === null ? null : Math.round(height), meals: meals >= 2 && meals <= 6 ? Math.round(meals) : 4 };
}
export const PACE = { bulk: 0.25, keep: 0, cut: -0.5 }; // Per cent of body weight a week.
export function cleanGoal(g) {
  if (!(g?.kind in PACE)) throw new Error('invalid_goal');
  const weight = finite(g.weight);
  return { kind: g.kind, weight: ok('weight', weight) ? Math.round(weight * 10) / 10 : null, since: DAY.test(String(g.since || '')) ? g.since : null };
}
export function applyOps(doc, ops) {
  let next = { ...emptyDoc(), ...doc };
  for (const op of ops) {
    if (op?.op === 'ingest') next = ingest(next, op);
    else if (op?.op === 'google') next = fromGoogle(next, op);
    else if (op?.op === 'libra') next = fromLibra(next, op);
    else if (op?.op === 'days') {
      const days = { ...next.days };
      for (const [day, values] of Object.entries(op.days || {})) {
        if (!DAY.test(day)) throw new Error('invalid_day');
        const clean = { ...(days[day] || {}) };
        for (const [f, v] of Object.entries(values || {})) { if (!FIELDS[f]) continue; if (v === null) { delete clean[f]; if (f === 'weight' && next.libra?.[day]) { const { [day]: gone, ...rest } = next.libra; next = { ...next, libra: rest }; } } else if (ok(f, finite(v))) clean[f] = round(f, +v); }
        if (Object.keys(clean).length) days[day] = clean; else delete days[day];
      }
      next = { ...next, days };
    } else if (op?.op === 'profile') next = { ...next, profile: cleanProfile(op.profile) };
    else if (op?.op === 'goal') next = { ...next, goal: op.goal ? cleanGoal(op.goal) : null };
    else if (op?.op === 'review') next = { ...next, reviewed: [...new Set([...next.reviewed, String(op.key || '').slice(0, 200)])].filter(Boolean).slice(-400) };
    else if (op?.op === 'try') {
      // A proposal he took: one per day and exercise; without sets, it is withdrawn.
      const t = op.try || {}, name = String(t.name || '').slice(0, 120), mode = String(t.mode || '').slice(0, 20);
      if (!DAY.test(String(t.fecha)) || !name) throw new Error('invalid_try');
      const sets = (Array.isArray(t.sets) ? t.sets : []).slice(0, 12).map(s => ({ kg: +s.kg, reps: +s.reps, ...(s.drop ? { drop: true } : {}) })).filter(s => s.kg >= 0 && s.kg < 1000 && s.reps > 0 && s.reps < 100), others = (next.tries || []).filter(x => x.fecha !== t.fecha || x.name !== name);
      next = { ...next, tries: (sets.length ? [...others, { fecha: t.fecha, name, mode, sets }] : others).slice(-400) };
    }
    else if (op?.op === 'session') { if (!DAY.test(String(op.day))) throw new Error('invalid_day'); const sessions = { ...next.sessions }, flags = (Array.isArray(op.flags) ? op.flags : []).filter((f, i, l) => /^[a-z]{2,12}$/.test(f) && l.indexOf(f) === i).slice(0, 8); if (flags.length) sessions[op.day] = flags; else delete sessions[op.day]; next = { ...next, sessions }; }
    else if (op?.op === 'mark') { if (!DAY.test(String(op.day))) throw new Error('invalid_day'); const marks = { ...next.marks }; if (op.out) marks[op.day] = 'out'; else delete marks[op.day]; next = { ...next, marks }; }
    else throw new Error('invalid_op');
  }
  return next;
}
// What the page needs: the raw pieces stay on the server.
export const publicDoc = ({ raw, ...doc }) => doc;

// ---------- CSV: MyFitnessPal's and Libra's own exports ----------
export function splitCsv(line, sep) {
  const out = []; let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (c === sep && !quoted) { out.push(cell.trim()); cell = ''; } else cell += c;
  }
  return [...out, cell.trim()];
}
const csvDay = t => { const s = String(t).trim(); if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10); const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/); return m && +m[2] <= 12 ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const csvNumber = t => { const s = String(t ?? '').replace(/[^\d.,-]/g, ''); return s ? finite(/,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')) : null; };
const COLUMNS = [['kcal', /^(calories|calor[ií]as|energy|energ[ií]a|kalorien)/i], ['prot', /^prote/i], ['carb', /^(carbo|carbs|hidratos|kohlenhydrate)/i], ['lip', /^(fat|grasas?|fett)\b(?!.*(sat|trans|poli|mono))/i], ['fat', /^(body ?fat|grasa corporal)(?!.*trend)/i], ['weight', /^(weight|peso|gewicht)(?!.*(trend|tendencia))/i], ['steps', /^(steps|pasos|schritte)/i]];
export function parseCsv(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const at = lines.findIndex(l => /^#?"?(date|fecha|datum)\b/i.test(l.trim()));
  if (at < 0) throw new Error('csv_header');
  const pounds = lines.slice(0, at + 1).some(l => /#?units?:?\s*lb|\(lbs?\)/i.test(l));
  const head = lines[at].replace(/^#/, ''), sep = [';', '\t', ','].find(s => head.includes(s)) || ',', cols = splitCsv(head, sep);
  const map = cols.map(c => COLUMNS.find(([, re]) => re.test(c))?.[0] || null), days = {}, weights = {};
  if (!map.some(Boolean)) throw new Error('csv_columns');
  for (const line of lines.slice(at + 1)) {
    if (line.startsWith('#')) continue;
    const cells = splitCsv(line, sep), day = csvDay(cells[0]);
    if (!day) continue;
    map.forEach((f, i) => {
      let v = f ? csvNumber(cells[i]) : null;
      if (v === null) return;
      if (f === 'weight') { if (pounds) v *= 0.45359237; if (ok(f, v)) (weights[day] ||= []).push(v); return; }
      // Food comes in one line per meal: the lines of a day add up.
      (days[day] ||= {})[f] = FOOD.includes(f) || f === 'steps' ? (days[day][f] || 0) + v : v;
    });
  }
  for (const [day, l] of Object.entries(weights)) (days[day] ||= {}).weight = mean(l);
  for (const d of Object.values(days)) for (const f of Object.keys(d)) if (!ok(f, d[f]) || (f === 'kcal' && !d[f])) delete d[f]; else d[f] = round(f, d[f]);
  return Object.fromEntries(Object.entries(days).filter(([, d]) => Object.keys(d).length));
}

// ---------- Weight, food and movement ----------
const KCAL_KG = 7700, KCAL_STEP_KG = 0.0006, KCAL_SESSION_KG = 2.5;
const window_ = (end, n) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
export function weights(doc, libra = []) {
  const m = new Map();
  for (const x of libra) if (x?.date) m.set(String(x.date).slice(0, 10), +x.weight || +x.trend);
  for (const [d, v] of Object.entries(doc.days || {})) if (v.weight) m.set(d, v.weight);
  return [...m].filter(([, v]) => v > 0).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
// Theil-Sen: the median slope between every two weigh-ins, so one salty dinner does not bend it.
export function weightLine(points, today) {
  const l = points.filter(([d]) => d > addDays(today, -28) && d <= today);
  if (l.length < 4 || daysBetween(l[0][0], l.at(-1)[0]) < 10) return null;
  const x = l.map(([d]) => daysBetween(today, d)), slopes = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (x[i] !== x[j]) slopes.push((l[j][1] - l[i][1]) / (x[j] - x[i]));
  const slope = median(slopes), now = median(l.map((p, i) => p[1] - slope * x[i]));
  return { now, week: slope * 7, n: l.length };
}
// Days of food that count: marked out, or far below his usual (a dinner never logged), do not.
export function foodDays(doc, days) {
  const some = days.filter(d => doc.days[d]?.kcal > 0), usual = median(some.map(d => doc.days[d].kcal)) || 0;
  return some.map(d => ({ day: d, ...doc.days[d], counts: doc.marks?.[d] !== 'out' && doc.days[d].kcal >= Math.max(900, usual * 0.6) }));
}
const step50 = v => Math.round(v / 50) * 50;
export function analyse(doc, { libra = [], trained = [], today }) {
  const yesterday = addDays(today, -1), last28 = window_(yesterday, 28), points = weights(doc, libra), line = weightLine(points, today);
  const latest = points.at(-1) || null, weight = line?.now ?? latest?.[1] ?? null, weightAge = latest ? daysBetween(latest[0], today) : null;
  const { age, height } = doc.profile || {}, goal = doc.goal || null;
  const steps = l => mean(l.map(d => doc.days[d]?.steps).filter(v => v > 0)), stepsNow = steps(window_(yesterday, 7)), stepsBefore = steps(window_(addDays(yesterday, -7), 28)), steps28 = steps(last28);
  const sessions = trained.filter(d => d >= last28[0] && d <= today).length / 4;
  const food = foodDays(doc, last28), good = food.filter(d => d.counts), eats = good.length >= 7 ? mean(good.map(d => d.kcal)) : null;
  const protein = good.length >= 7 ? mean(good.map(d => d.prot).filter(v => v > 0)) : null;
  const bmr = weight && age && height ? 10 * weight + 6.25 * height - 5 * age + 5 : null;
  // Mifflin-St Jeor for men, plus his steps and sessions, plus 10 % for digestion. Without steps, a quiet day of 6,000.
  const formula = bmr ? (bmr + (steps28 ?? 6000) * KCAL_STEP_KG * weight + sessions * KCAL_SESSION_KG * weight / 7) / 0.9 : null;
  // What he really burns: what he eats minus what the scale says is left over.
  const measured = good.length >= 10 && line ? eats - line.week / 7 * KCAL_KG : null, credible = measured !== null && (!bmr || (measured > bmr && measured < formula * 1.6));
  const share = credible ? Math.min(1, good.length / 21) : 0, maintenance = measured !== null && credible ? (formula ? measured * share + formula * (1 - share) : measured) : formula;
  // This week's walking against the month already inside the estimate.
  const move = maintenance && stepsNow !== null && steps28 !== null ? (stepsNow - steps28) * KCAL_STEP_KG * weight : 0;
  const pace = goal && weight ? PACE[goal.kind] / 100 * weight : 0, target = maintenance ? Math.max(1500, step50(maintenance + move + pace * KCAL_KG / 7)) : null;
  const protTarget = weight ? Math.round((goal?.kind === 'cut' ? 2 : 1.8) * weight / 5) * 5 : null, protMin = weight ? Math.round(1.6 * weight) : null;
  const lipTarget = target ? Math.round(target * 0.28 / 9 / 5) * 5 : null, carbTarget = target ? Math.max(0, Math.round((target - protTarget * 4 - lipTarget * 9) / 4 / 5) * 5) : null;
  const eta = goal?.weight && line && Math.abs(line.week) >= 0.05 && (goal.weight - weight) / line.week > 0 ? addDays(today, Math.round((goal.weight - weight) / line.week * 7)) : null;
  const eaten = doc.days[today] || {};
  return {
    points, line, latest, weight, weightAge, goal, stepsNow, stepsBefore, steps28, sessions, food, good, eats, protein, bmr, formula, measured, maintenance, pace, target, protTarget, protMin, lipTarget, carbTarget, eta, move,
    confidence: share >= 0.8 ? 'alta' : share > 0 ? 'media' : maintenance ? 'baja' : null, eaten, hasFood: food.length > 0, hasToday: eaten.kcal > 0,
    left: target ? { kcal: Math.max(0, target - (eaten.kcal || 0)), prot: Math.max(0, protTarget - (eaten.prot || 0)), carb: Math.max(0, carbTarget - (eaten.carb || 0)), lip: Math.max(0, lipTarget - (eaten.lip || 0)) } : null,
    protDays: good.slice(-7).filter(d => d.prot >= protMin).length
  };
}

// ---------- Last night against his own normal ----------
export function lastNight(doc, today) {
  const d = doc.days[today] || {}, before = f => window_(addDays(today, -1), 30).map(x => doc.days[x]?.[f]).filter(v => v !== undefined);
  const out = {};
  for (const f of ['sleep', 'hrv', 'rhr', 'energy', 'resp', 'spo2', 'temp']) { const l = before(f); out[f] = { now: d[f] ?? null, usual: l.length >= 5 ? median(l) : null, n: l.length }; }
  return out;
}
// 0 to 100, only from what there is; null without a night or how he feels. A guide, not a measurement.
export function readiness(doc, today) {
  const n = lastNight(doc, today), parts = [], clamp = v => Math.max(0, Math.min(100, v));
  if (n.sleep.now) parts.push({ id: 'sleep', w: 4, v: clamp((n.sleep.now - 240) / 240 * 100) });
  if (n.hrv.now && n.hrv.usual) parts.push({ id: 'hrv', w: 2, v: clamp(65 + (n.hrv.now / n.hrv.usual - 1) * 160) });
  if (n.rhr.now && n.rhr.usual) parts.push({ id: 'rhr', w: 2, v: clamp(65 - (n.rhr.now - n.rhr.usual) * 6) });
  if (n.energy.now) parts.push({ id: 'energy', w: 3, v: (n.energy.now - 1) * 25 });
  return parts.length ? { score: Math.round(parts.reduce((t, p) => t + p.v * p.w, 0) / parts.reduce((t, p) => t + p.w, 0)), parts, night: n } : null;
}

// Fresh enough to go for a record: only with a week of his own normal to compare with.
export function isFresh(doc, today) { const r = readiness(doc, today); return Boolean(r && r.score >= 78 && r.parts.some(p => p.id === 'sleep') && r.parts.some(p => p.id === 'hrv') && r.night.hrv.n >= 7); }

// ---------- Pulse during a workout ----------
// `sets` are { t, name } with the moment each one was written down, so the effort is just before it. The wrist is a rough
// guide with weights: sets with little recording are left out.
export function pulseReport(p, sets) {
  const at = t => Math.floor((t - p.from) / 1000 / p.step), good = p.bpm.filter(v => v !== null);
  if (!good.length) return null;
  const cut = (a, b) => p.bpm.slice(Math.max(0, a), Math.max(0, b)).filter(v => v !== null), n = s => Math.round(s / p.step);
  const list = sets.filter(s => s.t >= p.from - 6e4 && s.t <= p.to + 6e4).map((s, i, all) => {
    const i0 = at(s.t), next = all[i + 1] ? at(all[i + 1].t) - n(45) : Infinity, near = cut(i0 - n(75), i0 + n(30));
    if (near.length < 3) return { ...s, peak: null, drop: null };
    const peak = Math.max(...near), top = p.bpm.lastIndexOf(peak, Math.max(0, i0 + n(30) - 1)), after = cut(top + n(60), top + n(60) + 2);
    return { ...s, peak, drop: after.length && top + n(60) < next ? Math.max(0, peak - Math.round(mean(after))) : null };
  });
  const by = new Map(); for (const s of list) if (s.peak) by.set(s.name, [...(by.get(s.name) || []), s.peak]);
  const drops = list.map(s => s.drop).filter(v => v !== null);
  return { sets: list, avg: Math.round(mean(good)), max: Math.max(...good), cover: good.length / p.bpm.length, drop: drops.length >= 4 ? Math.round(median(drops)) : null,
    lifts: [...by].filter(([, l]) => l.length >= 2).map(([name, l]) => ({ name, peak: Math.round(mean(l)), n: l.length })).sort((a, b) => b.peak - a.peak) };
}

// ---------- Simple meals that fit what is left ----------
// Per 100 g as bought or as named: kcal, protein, carbohydrate, fat. Rounded values from common food tables.
const FOODS = {
  pollo: ['pechuga de pollo', 110, 23, 0, 1.5], pavo: ['fiambre de pavo', 105, 21, 1.5, 1.5], ternera: ['ternera picada magra', 150, 21, 0, 7], salmon: ['salmón', 205, 20, 0, 14], atun: ['atún al natural', 110, 25, 0, 1], merluza: ['merluza', 80, 17, 0, 1],
  huevo: ['huevos', 145, 12.5, 0.7, 10], claras: ['claras', 50, 11, 0.7, 0.2], skyr: ['skyr natural', 63, 11, 4, 0.2], quark: ['queso batido 0 % (Magerquark)', 67, 12, 4, 0.2], leche: ['leche semi', 47, 3.4, 4.8, 1.6], whey: ['proteína en polvo', 390, 78, 7, 6], queso: ['queso fresco', 175, 12, 4, 12], mozza: ['mozzarella light', 165, 20, 1.5, 9],
  arroz: ['arroz en seco', 355, 7, 78, 0.8], pasta: ['pasta en seco', 355, 12.5, 71, 1.5], patata: ['patata', 77, 2, 17, 0.1], pan: ['pan integral', 235, 9, 41, 3], avena: ['avena', 370, 13, 59, 7], lentejas: ['lentejas cocidas', 105, 8, 15, 0.6], garbanzos: ['garbanzos cocidos', 130, 7.5, 18, 2.5], tortilla: ['tortilla de trigo', 305, 8, 51, 7], gnocchi: ['ñoquis', 165, 4, 35, 0.6],
  platano: ['plátano', 89, 1.1, 21, 0.3], frutos: ['frutos rojos', 45, 1, 8, 0.4], manzana: ['manzana', 52, 0.3, 12, 0.2], verdura: ['verdura', 30, 2, 4, 0.3], tomate: ['tomate', 18, 0.9, 3, 0.2], aguacate: ['aguacate', 160, 2, 2, 15], nueces: ['nueces', 665, 15, 7, 65], cacahuete: ['crema de cacahuete', 610, 26, 13, 50], aceite: ['aceite de oliva', 885, 0, 0, 100], hummus: ['hummus', 240, 8, 13, 17]
};
const MEALS = [
  ['Pollo con arroz y verdura', 15, { pollo: 200, arroz: 80, verdura: 200, aceite: 10 }], ['Pasta con atún y tomate', 12, { pasta: 90, atun: 120, tomate: 200, aceite: 8 }], ['Salmón con patata al horno', 30, { salmon: 170, patata: 300, verdura: 150 }],
  ['Lentejas con huevo', 10, { lentejas: 300, huevo: 120, verdura: 150, aceite: 5 }], ['Fajitas de pollo', 12, { tortilla: 120, pollo: 180, verdura: 150, aguacate: 50 }], ['Ternera con ñoquis', 15, { ternera: 180, gnocchi: 220, tomate: 150 }], ['Merluza con patata', 20, { merluza: 250, patata: 300, aceite: 12, verdura: 150 }],
  ['Tortilla y pan con tomate', 8, { huevo: 180, claras: 100, pan: 80, tomate: 100 }], ['Bocadillo de pavo y queso', 4, { pan: 120, pavo: 120, queso: 50, tomate: 60 }], ['Ensalada de garbanzos y atún', 6, { garbanzos: 200, atun: 120, tomate: 150, aceite: 8 }], ['Wrap de pavo y hummus', 5, { tortilla: 60, pavo: 120, hummus: 40, verdura: 80 }],
  ['Skyr con avena y frutos rojos', 3, { skyr: 300, avena: 50, frutos: 100 }], ['Magerquark con plátano', 2, { quark: 250, platano: 120, cacahuete: 15 }], ['Batido con avena y plátano', 3, { whey: 30, leche: 300, avena: 50, platano: 120 }], ['Batido de proteína', 1, { whey: 35, leche: 250 }], ['Skyr con nueces', 1, { skyr: 300, nueces: 20 }],
  ['Pollo con verdura salteada', 12, { pollo: 220, verdura: 300, aceite: 8 }], ['Tomate, mozzarella y pavo', 4, { mozza: 125, pavo: 100, tomate: 200, aceite: 5 }], ['Atún con aguacate', 3, { atun: 150, aguacate: 80, tomate: 100 }], ['Fruta y skyr', 1, { skyr: 200, manzana: 180 }]
];
const nutrients = (foods, scale) => Object.entries(foods).reduce((t, [k, g]) => { const f = FOODS[k], q = g * scale / 100; return { kcal: t.kcal + f[1] * q, prot: t.prot + f[2] * q, carb: t.carb + f[3] * q, lip: t.lip + f[4] * q }; }, { kcal: 0, prot: 0, carb: 0, lip: 0 });
// `left` is what remains today and `meals` how many are to come: each idea is one of them, resized to fit.
export function mealIdeas(left, meals = 1, count = 4) {
  const n = Math.max(1, meals), goal = { kcal: left.kcal / n, prot: left.prot / n, carb: left.carb / n, lip: left.lip / n };
  if (goal.kcal < 90) return [];
  return MEALS.map(([name, minutes_, foods]) => {
    const scale = Math.max(0.5, Math.min(1.6, Math.round(goal.kcal / nutrients(foods, 1).kcal * 10) / 10)), got = nutrients(foods, scale);
    const off = Math.abs(got.kcal - goal.kcal) / goal.kcal * 3 + Math.max(0, goal.prot - got.prot) / Math.max(20, goal.prot) * 3 + Math.abs(got.carb - goal.carb) / Math.max(40, goal.carb) + Math.max(0, got.lip - goal.lip) / Math.max(12, goal.lip) * 1.5;
    return { name, minutes: minutes_, off, ...Object.fromEntries(Object.entries(got).map(([k, v]) => [k, Math.round(v)])), foods: Object.entries(foods).map(([k, g]) => ({ name: FOODS[k][0], grams: Math.round(g * scale / 5) * 5 })) };
  }).sort((a, b) => a.off - b.off).slice(0, count);
}
