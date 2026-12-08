import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { normaliseSave } from '../../../../control/deriva-model.js';

// One saved game per account. The table creates itself, like the doors game, so no migration step is needed to deploy.
const schemas = new WeakMap();
export async function ensureSchema(db) {
  if (!schemas.has(db)) {
    const pending = db.prepare(`CREATE TABLE IF NOT EXISTS deriva_saves (
      user_id TEXT PRIMARY KEY, username TEXT NOT NULL, state_json TEXT NOT NULL,
      wave INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL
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
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  await ensureSchema(env.CONTROL_DB);
  const db = env.CONTROL_DB, userId = session.user.id;
  const row = await db.prepare('SELECT state_json, version, updated_at FROM deriva_saves WHERE user_id = ?').bind(userId).first();

  if (request.method === 'GET') {
    // God mode is only offered to the owner's account (the server decides, never the page).
    return json({ ok: true, save: row ? normaliseSave(JSON.parse(row.state_json)) : null, version: row ? row.version : 0, god: userCan(session.user, 'deriva:god') });
  }
  if (!validCsrf(request, session)) return json({ ok: false, error: 'Sesión de seguridad caducada. Recarga la página.' }, { status: 403 });
  let input;
  // A big station is ~60 bytes per piece: 900 KB holds far more than SAVE_CAPS (64 KB used to cut saves of ~900 pieces).
  try { input = await readJson(request, 900 * 1024); } catch { return json({ ok: false, error: 'Partida demasiado grande.' }, { status: 413 }); }
  const current = row ? row.version : 0;
  if (!Number.isInteger(input.version) || input.version !== current) {
    return json({ ok: false, error: 'La partida ha cambiado en otra pestaña.', version: current }, { status: 409 });
  }
  let save;
  try { save = normaliseSave(input.save); } catch (error) { return json({ ok: false, error: error.message }, { status: 400 }); }
  const now = Date.now();
  save.updatedAt = now;
  const text = JSON.stringify(save);
  if (row) {
    const result = await db.prepare('UPDATE deriva_saves SET state_json = ?, username = ?, wave = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?')
      .bind(text, session.user.username, save.wave, now, userId, current).run();
    if (!result.meta.changes) return json({ ok: false, error: 'La partida ha cambiado en otra pestaña.', version: current }, { status: 409 });
  } else {
    await db.prepare('INSERT INTO deriva_saves (user_id, username, state_json, wave, version, updated_at) VALUES (?, ?, ?, ?, 1, ?)')
      .bind(userId, session.user.username, text, save.wave, now).run();
  }
  // What was kept, so the page can tell if anything did not fit (it never should: whatever is over the caps is paid back).
  const sent = Array.isArray(input.save?.structures) ? input.save.structures.length : 0;
  return json({ ok: true, version: current + 1, updatedAt: now, kept: { structures: save.structures.length, sent } });
}
