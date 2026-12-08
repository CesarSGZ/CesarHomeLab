import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { normaliseWaveLog } from '../../../../control/deriva-model.js';

// One row per wave played (won or lost): what happened and what the defence looked like. It is what lets us see where each
// player gets stuck and what they use, to keep the game hard but fair. The table creates itself. Only game numbers are kept.
const schemas = new WeakMap();
export async function ensureLogSchema(db) {
  if (!schemas.has(db)) {
    const pending = db.prepare(`CREATE TABLE IF NOT EXISTS deriva_waves (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, username TEXT NOT NULL, wave INTEGER NOT NULL,
      won INTEGER NOT NULL, created_at INTEGER NOT NULL, record_json TEXT NOT NULL
    )`).bind().run();
    schemas.set(db, pending);
    pending.catch(() => schemas.delete(db));
  }
  await schemas.get(db);
}

export async function onRequest({ request, env, data }) {
  const session = data.session;
  if (!session) return json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 });
  if (!userCan(session.user, 'deriva:play')) return json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 });
  if (request.method !== 'POST') return methodNotAllowed(['POST']);
  if (!validCsrf(request, session)) return json({ ok: false, error: 'Sesión de seguridad caducada. Recarga la página.' }, { status: 403 });
  let input;
  try { input = await readJson(request, 128 * 1024); } catch { return json({ ok: false, error: 'Registro demasiado grande.' }, { status: 413 }); }
  let rec;
  try { rec = normaliseWaveLog(input); } catch (error) { return json({ ok: false, error: error.message }, { status: 400 }); }
  await ensureLogSchema(env.CONTROL_DB);
  const db = env.CONTROL_DB, userId = session.user.id, now = Date.now();
  // A sane rate: at most one row per wave and attempt every 20 s per account (a reloaded page cannot flood it).
  const last = await db.prepare('SELECT created_at, wave FROM deriva_waves WHERE user_id = ? ORDER BY id DESC LIMIT 1').bind(userId).first();
  if (last && last.wave === rec.n && now - last.created_at < 20000) return json({ ok: true, skipped: true });
  await db.prepare('INSERT INTO deriva_waves (user_id, username, wave, won, created_at, record_json) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(userId, session.user.username, rec.n, rec.won ? 1 : 0, now, JSON.stringify(rec)).run();
  return json({ ok: true });
}
