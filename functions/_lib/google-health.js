// The link with Google Health: permission (OAuth 2 with PKCE), the reading and nothing else. Only read access is asked for.
// The client id and secret are Cloudflare secrets; his permission is one encrypted row that never leaves the server.
import { addDays } from '../../control/health-model.js';
import { FOOD_SCOPE, SCOPES, TYPES, pointsOf, pulseRequest, readDays, readHours, readMoves, readPulse, requestFor } from '../../control/google-health.js';
import { decryptSecret, encryptSecret } from './crypto-store.js';
import { sha256 } from './auth.js';
import { madridToday } from './rivalry.js';
import { readDoc, writeOps } from './training-health-store.js';

export const DATASET = 'cesar-google-health', CALLBACK = '/api/google-health';
const API = 'https://health.googleapis.com/v4/', TOKEN = 'https://oauth2.googleapis.com/token', REVOKE = 'https://oauth2.googleapis.com/revoke', CONSENT = 'https://accounts.google.com/o/oauth2/v2/auth';
const FIRST_DAYS = 90, OVERLAP = 3, EVERY = 10 * 60e3, STATE_LIFE = 10 * 60e3, MAX_PAGES = 12, TIMEOUT = 12e3;

const config = env => (env.GOOGLE_HEALTH_CLIENT_ID && env.GOOGLE_HEALTH_CLIENT_SECRET ? { id: String(env.GOOGLE_HEALTH_CLIENT_ID).trim(), secret: String(env.GOOGLE_HEALTH_CLIENT_SECRET).trim() } : null);
const url64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => url64(crypto.getRandomValues(new Uint8Array(32)));

async function readLink(env) { const row = await env.CONTROL_DB.prepare('SELECT payload FROM personal_datasets WHERE name = ?').bind(DATASET).first(); return row ? JSON.parse(row.payload) : {}; }
async function saveLink(env, link) {
  const now = new Date().toISOString();
  await env.CONTROL_DB.prepare('INSERT INTO personal_datasets(name,payload,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').bind(DATASET, JSON.stringify(link), now).run();
}
// What the page may know: never a key, a permission or a state.
export async function linkInfo(env, origin) {
  const link = await readLink(env);
  return { ready: Boolean(config(env)), connected: Boolean(link.token), since: link.connected || null, synced: link.synced || null, past: pastInfo(link), error: link.error || null, missing: link.token ? SCOPES.filter(s => !link.scopes.includes(s)).map(s => s.split('.').at(-2)) : [], food: Boolean(link.scopes?.includes(FOOD_SCOPE)), callback: origin + CALLBACK };
}

// ---------- Permission ----------
export async function startLink(env, origin, { food = false } = {}) {
  const c = config(env); if (!c) throw new Error('google_not_ready');
  const state = random(), verifier = random(), challenge = url64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  await saveLink(env, { ...(await readLink(env)), pending: { state: await sha256(state), verifier: await encryptSecret(verifier, c.secret), until: Date.now() + STATE_LIFE } });
  // offline + consent: without both, Google may not give a permission that lasts.
  return `${CONSENT}?${new URLSearchParams({ client_id: c.id, redirect_uri: origin + CALLBACK, response_type: 'code', scope: [...SCOPES, ...(food ? [FOOD_SCOPE] : [])].join(' '), access_type: 'offline', prompt: 'consent', state, code_challenge: challenge, code_challenge_method: 'S256' })}`;
}
async function askToken(fields) {
  const r = await fetch(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields), signal: AbortSignal.timeout(TIMEOUT) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error === 'invalid_grant' ? 'google_expired' : data.error === 'invalid_client' ? 'google_client' : 'google_unavailable');
  return data;
}
// Google sends him back here without his session (its cookie is strict), so the one-time state made by his own session is the proof.
export async function finishLink(env, origin, { state, code, error }) {
  const c = config(env), link = await readLink(env), p = link.pending;
  if (!c || !p || !state || p.until < Date.now() || (await sha256(state)) !== p.state) throw new Error('google_state');
  delete link.pending; await saveLink(env, link);
  if (error || !code) throw new Error('google_denied');
  const verifier = await decryptSecret(p.verifier.cipher, p.verifier.iv, c.secret);
  const t = await askToken({ client_id: c.id, client_secret: c.secret, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: origin + CALLBACK });
  const scopes = String(t.scope || '').split(' ').filter(s => SCOPES.includes(s) || s === FOOD_SCOPE);
  if (!t.refresh_token || !scopes.length) throw new Error('google_denied');
  await saveLink(env, { token: await encryptSecret(t.refresh_token, c.secret), scopes, connected: new Date().toISOString(), done: {} });
}
async function accessToken(env, link) {
  const c = config(env); if (!c) throw new Error('google_not_ready');
  let refresh; try { refresh = await decryptSecret(link.token.cipher, link.token.iv, c.secret); } catch { throw new Error('google_expired'); }
  return (await askToken({ client_id: c.id, client_secret: c.secret, refresh_token: refresh, grant_type: 'refresh_token' })).access_token;
}
export async function endLink(env) {
  const link = await readLink(env), c = config(env);
  if (link.token && c) try { await fetch(REVOKE, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: await decryptSecret(link.token.cipher, link.token.iv, c.secret) }), signal: AbortSignal.timeout(TIMEOUT) }); } catch { /* the row goes away in any case */ }
  await env.CONTROL_DB.prepare('DELETE FROM personal_datasets WHERE name = ?').bind(DATASET).run();
}

// ---------- Reading ----------
async function ask(token, { path, body }) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(TIMEOUT) });
    if (r.ok) return r.json();
    if ([429, 503, 504].includes(r.status) && attempt < 2) { await new Promise(done => setTimeout(done, 400 * 2 ** attempt + Math.random() * 300)); continue; }
    throw Object.assign(new Error('google_unavailable'), { status: r.status });
  }
}
// What one type says, put with the rest: days, hours or workouts.
function gather(into, type, points, from, to) {
  const got = type.out === 'hours' ? readHours(points, from, to) : type.out === 'moves' ? readMoves(points) : readDays(type, points);
  if (type.out) Object.assign(into[type.out], got); else for (const [day, values] of Object.entries(got)) Object.assign(into.days[day] ||= {}, values);
  return Object.keys(got).length;
}
async function readType(token, type, from, today, count = () => {}) {
  const points = [];
  for (let a = from; a <= today; a = addDays(a, type.span || 400)) {
    const last = addDays(a, (type.span || 400) - 1), b = last < today ? last : today; let page = '';
    for (let i = 0; i < MAX_PAGES; i++) { count(); const answer = await ask(token, requestFor(type, a, b, addDays, page)); points.push(...pointsOf(answer)); page = answer.nextPageToken || ''; if (!page) break; }
  }
  return points;
}
// A workout is asked for again until the band has sent all of it to Google.
const cleanWorkouts = (list, now) => (Array.isArray(list) ? list : []).slice(0, 6).filter(w => /^\d{4}-\d{2}-\d{2}$/.test(String(w?.day)) && Number.isFinite(w.from) && Number.isFinite(w.to) && w.to > w.from && w.to - w.from <= 5 * 36e5 && w.from > now - 60 * 864e5 && w.from < now)
  .map(w => ({ day: w.day, from: Math.floor(w.from / 15e3) * 15e3, to: Math.min(Math.ceil(w.to / 15e3) * 15e3, now) }));
export async function syncLink(env, { force = false, workouts = [] } = {}) {
  const link = await readLink(env), now = Date.now(), today = madridToday();
  if (!link.token || (link.tried && now - Date.parse(link.tried) < (force ? 5e3 : EVERY))) return null;
  link.tried = new Date(now).toISOString(); await saveLink(env, link);
  const close = async (error, extra = {}) => { const latest = await readLink(env); if (latest.connected === link.connected) await saveLink(env, { ...latest, ...extra, error }); };
  let token;
  try { token = await accessToken(env, link); } catch (error) { await close(/^google_/.test(error.message) ? error.message : 'google_unavailable'); return null; }
  const allowed = TYPES.filter(t => link.scopes.some(s => s.endsWith(`.${t.scope}.readonly`))), done = { ...link.done }, got = { days: {}, hours: {}, moves: {} }, kinds = [], pulse = {}, failed = [];
  const store = (await readDoc(env)).doc, wanted = allowed.some(t => t.scope === 'health_metrics_and_measurements') ? cleanWorkouts(workouts, now) : [];
  const jobs = [...allowed.map(type => async () => {
    try {
      const first = addDays(today, 1 - (type.first || FIRST_DAYS)), last = done[type.id] ? addDays(done[type.id], -OVERLAP) : first, from = last < first ? first : last;
      if (gather(got, type, await readType(token, type, from, today), from, today)) kinds.push(type.id);
      done[type.id] = today;
    } catch (error) { failed.push([type.id, error.status]); }
  }), ...wanted.map(w => async () => {
    try { const old = store.pulse?.[w.day], got = readPulse(pointsOf(await ask(token, pulseRequest(w.from, w.to))), w.from, w.to); if (got && (!old || JSON.stringify(old) !== JSON.stringify(got))) pulse[w.day] = got; } catch (error) { failed.push(['heart-rate', error.status]); }
  })];
  // Four at a time: quick, and far from Google's limits.
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
  let doc = null;
  if ([...Object.values(got), pulse].some(o => Object.keys(o).length)) doc = await writeOps(env, [{ op: 'google', ...got, pulse, kinds, today, now: new Date(now).toISOString() }]);
  const lost = failed.length >= allowed.length + wanted.length || failed.filter(f => f[0] !== 'heart-rate').length === allowed.length;
  // 403 on everything usually means the API is still off in his Google project.
  await close(lost ? (failed.every(f => f[1] === 403) ? 'google_forbidden' : 'google_unavailable') : null, { done, ...(lost ? {} : { synced: new Date(now).toISOString() }) });
  return doc;
}

// ---------- Everything before that, once ----------
// Google sets no limit on how far back to read, so it goes backwards a stretch at a time, in as many calls from the page as it
// takes: each one stays far from Cloudflare's limit of requests. Steps go first and say where his story begins.
// PAST goes up when a type is added or fixed: only what has not reached its beginning is asked for again.
const FLOOR = '2014-10-01', BUDGET = 30, PAST = 2;
const stretch = t => (t.how === 'reconcile' ? (t.pageSize === 25 ? 60 : 360) : t.span);
const reached = (past, type, today) => past.at[type.id] || addDays(today, 1);
const floorOf = (past, type) => (type.how === 'reconcile' || type.id === 'steps' ? FLOOR : type.out === 'hours' ? past.pulse : past.base) || FLOOR;
const allowedBy = link => TYPES.filter(t => link.scopes.some(s => s.endsWith(`.${t.scope}.readonly`)));
function pastInfo(link) {
  if (!link.token) return null;
  const past = link.past; if (!past) return { done: false, share: 0 }; if (past.done && past.v === PAST) return { done: true, base: past.base };
  const l = allowedBy(link), days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
  return { done: false, share: Math.round(l.reduce((t, x) => t + (past.bad[x.id] >= 4 ? 1 : Math.min(1, days(reached(past, x, past.today), past.today) / Math.max(1, days(floorOf(past, x), past.today)))), 0) / l.length * 1e4) / 1e4 };
}
export async function pastLink(env) {
  const link = await readLink(env); if (!link.token || (link.past?.done && link.past.v === PAST)) return null;
  const today = link.past?.today || madridToday(), past = { at: {}, bad: {}, ...link.past, today }, types = allowedBy(link); if (past.v !== PAST) Object.assign(past, { v: PAST, bad: {}, done: false });
  const token = await accessToken(env, link);
  const got = { days: {}, hours: {}, moves: {} }; let spent = 0, doc = (await readDoc(env)).doc;
  const over = t => reached(past, t, today) <= floorOf(past, t) || past.bad[t.id] >= 4;
  const steps = types.find(t => t.id === 'steps' && !over(t)), day = types.find(t => t.id === 'heart-rate-day' && !over(t));
  const queue = steps ? [steps] : types.filter(t => !over(t) && !(t.out === 'hours' && day));
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length && spent < BUDGET) {
      const type = queue.shift(), to = addDays(reached(past, type, today), -1), least = floorOf(past, type), start = addDays(to, 1 - stretch(type)), from = start < least ? least : start;
      try { gather(got, type, await readType(token, type, from, to, () => { spent++; }), from, to); past.at[type.id] = from; past.bad[type.id] = 0; if (!over(type)) queue.push(type); }
      // A type his band or his permission does not have is left; a stumble is tried again in the next call, and if Google asks to slow down nothing is counted against it.
      catch (error) { if (error.status === 429) { queue.length = 0; return; } past.bad[type.id] = [400, 403, 404].includes(error.status) ? 9 : (past.bad[type.id] || 0) + 1; }
    }
  }));
  try { if (Object.values(got).some(o => Object.keys(o).length)) doc = await writeOps(env, [{ op: 'google', ...got, kinds: [], today: madridToday(), now: new Date().toISOString() }]); }
  catch (error) { if (error.message !== 'too_large') throw error; past.done = past.full = true; }
  const began = f => Object.keys(doc.days).filter(d => f.some(k => doc.days[d][k] > 0)).sort()[0] || addDays(today, -FIRST_DAYS);
  if (!types.some(t => t.id === 'steps' && !over(t))) past.base ||= began(['steps', 'weight', 'sleep']);
  if (past.base && !types.some(t => t.id === 'heart-rate-day' && !over(t))) past.pulse ||= began(['hravg']);
  if (past.base && types.every(over)) past.done = true;
  const latest = await readLink(env); if (latest.connected === link.connected) await saveLink(env, { ...latest, past });
  return doc;
}
