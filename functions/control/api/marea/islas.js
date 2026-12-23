import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { cleanSave } from '../../../../control/marea-model.js';

// ÚLTIMA SEÑAL: the islands each account keeps (up to SLOTS). Each has a version, so two open pages never write over each other. An island that is
// thrown away is only put aside (a negative slot): nobody loses what they built to a wrong click.
export const SLOTS = 5;
const schemas = new WeakMap();
async function ensureSchema(db) {
  if (!schemas.has(db)) {
    const make = db.prepare('CREATE TABLE IF NOT EXISTS marea_saves (user_id TEXT NOT NULL, slot INTEGER NOT NULL, username TEXT NOT NULL, name TEXT NOT NULL, info TEXT NOT NULL, nights INTEGER NOT NULL DEFAULT 0, god INTEGER NOT NULL DEFAULT 0, state_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, slot))').bind().run();
    schemas.set(db, make); make.catch(() => schemas.delete(db));
  }
  await schemas.get(db);
}
export async function onRequest({ request, env, data }) {
  const session = data.session; if (!session) return json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 });
  if (!userCan(session.user, 'deriva:play')) return json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 });
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  const db = env.CONTROL_DB, me = session.user.id, now = Date.now(); await ensureSchema(db);
  const slotOf = v => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= SLOTS ? n : 0; };
  if (request.method === 'GET') {
    const q = new URL(request.url).searchParams;
    if (q.has('slot')) { const r = await db.prepare('SELECT state_json, version FROM marea_saves WHERE user_id = ? AND slot = ?').bind(me, slotOf(q.get('slot'))).first(); return r ? json({ ok: true, save: JSON.parse(r.state_json), version: r.version }) : json({ ok: false, error: 'Esa base ya no existe.' }, { status: 404 }); }
    const mine = (await db.prepare('SELECT slot, name, info, version, updated_at FROM marea_saves WHERE user_id = ? AND slot > 0 ORDER BY updated_at DESC').bind(me).all()).results || [];
    const top = (await db.prepare('SELECT username, MAX(nights) AS nights FROM marea_saves WHERE god = 0 AND nights > 0 GROUP BY user_id ORDER BY nights DESC, MIN(updated_at) LIMIT 10').bind().all()).results || [];
    // God mode is only offered to the owner's account (the server decides, never the page).
    return json({ ok: true, me, name: session.user.username, slots: SLOTS, islands: mine.map(r => ({ slot: r.slot, name: r.name, version: r.version, at: r.updated_at, ...JSON.parse(r.info) })), top, god: userCan(session.user, 'deriva:god') });
  }
  if (!validCsrf(request, session)) return json({ ok: false, error: 'Sesión de seguridad caducada. Recarga la página.' }, { status: 403 });
  let input; try { input = await readJson(request, 1500 * 1024); } catch { return json({ ok: false, error: 'La base es demasiado grande para guardarla.' }, { status: 413 }); }
  const slot = slotOf(input.slot); if (!slot) return json({ ok: false, error: 'Hueco no válido.' }, { status: 400 });
  if (input.a === 'drop') { await db.prepare('UPDATE marea_saves SET slot = ? WHERE user_id = ? AND slot = ?').bind(-now, me, slot).run(); return json({ ok: true }); }
  if (input.a !== 'keep') return json({ ok: false, error: 'Acción desconocida.' }, { status: 400 });
  const S = cleanSave(input.save); if (!S) return json({ ok: false, error: 'Partida no válida.' }, { status: 400 });
  const row = await db.prepare('SELECT version FROM marea_saves WHERE user_id = ? AND slot = ?').bind(me, slot).first(), version = row?.version || 0; if (input.version !== version) return json({ ok: false, error: 'Esta base se ha guardado desde otro sitio.', version }, { status: 409 });
  const god = S.god ? 1 : 0, info = JSON.stringify({ n: S.n, day: S.day, isle: S.isle, diff: S.diff, faro: S.faro.l, played: Math.round(S.played), people: Object.keys(S.ps).length }), text = JSON.stringify(S);
  if (!row) { try { await db.prepare('INSERT INTO marea_saves (user_id, slot, username, name, info, nights, god, state_json, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)').bind(me, slot, session.user.username, S.name, info, S.n, god, text, now).run(); } catch { return json({ ok: false, error: 'Esta base se ha guardado desde otro sitio.' }, { status: 409 }); } }
  else { const r = await db.prepare('UPDATE marea_saves SET username = ?, name = ?, info = ?, nights = ?, god = ?, state_json = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND slot = ? AND version = ?').bind(session.user.username, S.name, info, S.n, god, text, now, me, slot, version).run(); if (!r.meta.changes) return json({ ok: false, error: 'Esta base se ha guardado desde otro sitio.' }, { status: 409 }); }
  return json({ ok: true, version: version + 1, at: now });
}
