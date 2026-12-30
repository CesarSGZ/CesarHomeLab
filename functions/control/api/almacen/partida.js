import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { cleanSave, rankOf } from '../../../../control/almacen-model.js';

// MUELLE 9: the warehouse of each account. It has a version, so two open pages never write over each other, and nothing here ever deletes one.
const schemas = new WeakMap();
export async function ensureSchema(db) {
  if (!schemas.has(db)) {
    const make = (async () => {
      await db.prepare('CREATE TABLE IF NOT EXISTS almacen_saves (user_id TEXT PRIMARY KEY, username TEXT NOT NULL, rank REAL NOT NULL DEFAULT 0, state_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)').bind().run();
      await db.prepare('CREATE TABLE IF NOT EXISTS almacen_tips (day TEXT NOT NULL, from_id TEXT NOT NULL, to_id TEXT NOT NULL, from_name TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, from_id, to_id))').bind().run();
      await db.prepare('CREATE TABLE IF NOT EXISTS almacen_days (day TEXT NOT NULL, user_id TEXT NOT NULL, username TEXT NOT NULL, score INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 1, moves_json TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (day, user_id))').bind().run();
    })();
    schemas.set(db, make); make.catch(() => schemas.delete(db));
  }
  await schemas.get(db);
}
// Who asks, or the answer that sends them away.
export function gate({ request, data }, methods = ['GET', 'POST']) {
  const session = data.session; if (!session) return { no: json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 }) };
  if (!userCan(session.user, 'deriva:play')) return { no: json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 }) };
  if (!methods.includes(request.method)) return { no: methodNotAllowed(methods) };
  if (request.method === 'POST' && !validCsrf(request, session)) return { no: json({ ok: false, error: 'Sesión de seguridad caducada. Recarga la página.' }, { status: 403 }) };
  return { me: session.user.id, name: session.user.username };
}
export async function onRequest(context) {
  const { no, me, name } = gate(context); if (no) return no; const { request, env } = context, db = env.CONTROL_DB, now = Date.now(); await ensureSchema(db); const row = await db.prepare('SELECT state_json, version, updated_at FROM almacen_saves WHERE user_id = ?').bind(me).first();
  if (request.method === 'GET') { const tips = (await db.prepare('SELECT from_name FROM almacen_tips WHERE to_id = ? AND seen = 0 LIMIT 50').bind(me).all()).results || []; return json({ ok: true, me, name, now, save: row ? JSON.parse(row.state_json) : null, version: row?.version || 0, at: row?.updated_at || 0, tips: tips.map(t => t.from_name) }); }
  let input; try { input = await readJson(request, 400 * 1024); } catch { return json({ ok: false, error: 'La partida es demasiado grande para guardarla.' }, { status: 413 }); }
  const S = cleanSave(input.save); if (!S) return json({ ok: false, error: 'Partida no válida.' }, { status: 400 }); const version = row?.version || 0; if (input.version !== version) return json({ ok: false, error: 'El almacén se ha guardado desde otro sitio.', version }, { status: 409 });
  const text = JSON.stringify(S), rank = rankOf(S), clash = () => json({ ok: false, error: 'El almacén se ha guardado desde otro sitio.' }, { status: 409 });
  if (!row) { try { await db.prepare('INSERT INTO almacen_saves (user_id, username, rank, state_json, version, updated_at) VALUES (?, ?, ?, ?, 1, ?)').bind(me, name, rank, text, now).run(); } catch { return clash(); } }
  else { const r = await db.prepare('UPDATE almacen_saves SET username = ?, rank = ?, state_json = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?').bind(name, rank, text, now, me, version).run(); if (!r.meta.changes) return clash(); }
  if (Number.isInteger(input.tips) && input.tips > 0) await db.prepare('UPDATE almacen_tips SET seen = 1 WHERE to_id = ?').bind(me).run();
  return json({ ok: true, version: version + 1, at: now });
}
