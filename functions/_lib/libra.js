// His weight lives in Libra. With the token he makes in the app (Settings, Libra Cloud, Libra Cloud API) this reads every weigh-in
// and writes the ones he puts in Training, so both always say the same. The token is kept encrypted and never leaves the server.
// The API is experimental (libra-app.eu/api): if it changes, what is already stored stays.
import { addDays } from '../../control/health-model.js';
import { decryptSecret, encryptSecret } from './crypto-store.js';
import { madridToday } from './rivalry.js';
import { readDoc, writeOps } from './training-health-store.js';

const DATASET = 'cesar-libra', API = 'https://api.libra-app.eu/values/weight', EVERY = 10 * 60e3, WINDOW = 30;
const secret = env => env.TOKEN_ENCRYPTION_SECRET || env.GOOGLE_HEALTH_CLIENT_SECRET || '';
const read = async env => { const row = await env.CONTROL_DB.prepare('SELECT payload FROM personal_datasets WHERE name = ?').bind(DATASET).first(); return row ? JSON.parse(row.payload) : {}; };
const save = (env, link) => env.CONTROL_DB.prepare('INSERT INTO personal_datasets(name,payload,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').bind(DATASET, JSON.stringify(link), new Date().toISOString()).run();
const LOCAL = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

async function ask(token, path = '', method = 'GET', body = null) {
  let r; try { r = await fetch(API + path, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(12e3) }); } catch { throw new Error('libra_unavailable'); }
  if (r.status === 401 || r.status === 403) throw new Error('libra_token');
  if (r.status === 404 && method !== 'PUT') return null;
  if (!r.ok) throw new Error('libra_unavailable');
  return method === 'GET' ? r.json() : null;
}
const open = async (env, link) => { try { return await decryptSecret(link.token.cipher, link.token.iv, secret(env)); } catch { throw new Error('libra_token'); } };
// Libra may hold several weigh-ins of one day: the last one counts, and its date is its name.
export function readEntries(values) {
  const out = {};
  for (const v of values || []) { const t = Date.parse(v?.date), kg = +v?.weight; if (!Number.isFinite(t) || !(kg > 0)) continue; const day = LOCAL.format(t); if (!out[day] || Date.parse(out[day].id) < t) out[day] = { id: new Date(t).toISOString(), kg, ...(v.body_fat > 0 ? { fat: v.body_fat / kg * 100 } : {}) }; }
  return out;
}
export async function libraInfo(env) { const l = await read(env); return { connected: Boolean(l.token), synced: l.synced || null, error: l.error || null, waiting: Object.keys(l.pending || {}).length }; }
export async function libraConnect(env, token) {
  const clean = String(token || '').trim().replace(/^Bearer\s+/i, ''); if (clean.length < 8 || clean.length > 4000 || /\s/.test(clean)) throw new Error('libra_token');
  await ask(clean, '/latest'); // Only a token that answers is kept.
  await save(env, { token: await encryptSecret(clean, secret(env)), pending: (await read(env)).pending || {} });
  return libraSync(env, { force: true });
}
export const libraEnd = env => save(env, {});
export async function libraSync(env, { force = false } = {}) {
  const link = await read(env); if (!link.token) return null; if (!force && link.synced && Date.now() - Date.parse(link.synced) < EVERY) return null;
  const now = new Date().toISOString(), today = madridToday(), from = addDays(today, -WINDOW); let doc = null;
  try {
    const token = await open(env, link); await push(env, link, token);
    // Everything the first time; afterwards what changed, and the last month whole, to notice what he deleted there.
    const get = q => ask(token, `?${new URLSearchParams(q)}`), all = [await get(link.synced ? { from: `${from}T00:00:00.000Z` } : {}), ...(link.synced ? [await get({ modified_since: new Date(Date.parse(link.synced) - 864e5).toISOString() })] : [])];
    const entries = readEntries(all.flatMap(a => a?.values || [])); doc = await writeOps(env, [{ op: 'libra', entries, from: addDays(from, 1), today, now }]);
    await save(env, { ...link, synced: now, error: null });
  } catch (error) { await save(env, { ...link, error: /^libra_/.test(error.message) ? error.message : 'libra_unavailable' }); }
  return doc;
}
// Weigh-ins from Training. One of a day already in Libra is corrected, not repeated. If Libra does not answer, they wait.
async function push(env, link, token) {
  link.pending ||= {}; const doc = (await readDoc(env)).doc;
  for (const [day, kg] of Object.entries(link.pending)) {
    const id = doc.libra?.[day] || (day === madridToday() ? new Date().toISOString() : `${day}T08:00:00.000Z`);
    if (kg === null) { if (doc.libra?.[day]) await ask(token, `/${encodeURIComponent(id)}`, 'DELETE'); } else { await ask(token, `/${encodeURIComponent(id)}`, 'PUT', { weight: kg }); await writeOps(env, [{ op: 'libra', entries: { [day]: { id, kg } }, today: madridToday(), now: new Date().toISOString() }]); }
    delete link.pending[day];
  }
}
export async function libraWrite(env, ops, before) {
  const link = await read(env); if (!link.token) return; link.pending ||= {}; let some = false;
  // The mark that says which entry it was is gone from the document when he deletes the day: it comes from the one before.
  const gone = [];
  for (const o of ops) if (o?.op === 'days') for (const [day, v] of Object.entries(o.days || {})) { if (v?.weight === undefined) continue; if (v.weight === null) { if (before.libra?.[day]) gone.push(before.libra[day]); } else { link.pending[day] = +v.weight; some = true; } }
  if (!some && !gone.length) return;
  try { const token = await open(env, link); for (const id of gone) await ask(token, `/${encodeURIComponent(id)}`, 'DELETE'); await push(env, link, token); link.error = null; } catch (error) { link.error = error.message; }
  await save(env, link);
}
