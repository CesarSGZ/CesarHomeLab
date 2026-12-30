import { json, readJson } from '../../../_lib/http.js';
import { cleanSave, catCount, dayOf, ROOMS } from '../../../../control/almacen-model.js';
import { ensureSchema, gate } from './partida.js';

// MUELLE 9: the warehouses of the others. One can walk through them (they work on the visitor's own page, nothing is changed) and leave a tip once a day.
export async function onRequest(context) {
  const { no, me, name } = gate(context); if (no) return no; const { request, env } = context, db = env.CONTROL_DB; await ensureSchema(db); const day = dayOf(Date.now());
  if (request.method === 'GET') {
    const id = new URL(request.url).searchParams.get('de');
    if (id) { const r = await db.prepare('SELECT username, state_json, updated_at FROM almacen_saves WHERE user_id = ?').bind(id).first(), S = r && cleanSave(JSON.parse(r.state_json)); if (!S) return json({ ok: false, error: 'Ese almacén ya no está.' }, { status: 404 }); const tip = await db.prepare('SELECT 1 AS t FROM almacen_tips WHERE day = ? AND from_id = ? AND to_id = ?').bind(day, me, id).first(); return json({ ok: true, id, user: r.username, at: r.updated_at, save: S, tipped: Boolean(tip) }); }
    const rows = (await db.prepare('SELECT user_id, username, rank, state_json, updated_at FROM almacen_saves ORDER BY rank DESC LIMIT 100').bind().all()).results || [], mine = new Set(((await db.prepare('SELECT to_id FROM almacen_tips WHERE day = ? AND from_id = ?').bind(day, me).all()).results || []).map(r => r.to_id));
    return json({ ok: true, list: rows.map(r => { const S = cleanSave(JSON.parse(r.state_json)); return S && { id: r.user_id, you: r.user_id === me, user: r.username, name: S.name, stars: S.starsAll, seals: S.sealsAll, all: S.all, rooms: ROOMS.filter(q => S.rooms[q.id]).length, feats: S.feats.length, medals: S.med.length, relics: Object.keys(S.rel).length, cards: catCount(S), at: r.updated_at, tipped: mine.has(r.user_id) }; }).filter(Boolean) });
  }
  let input; try { input = await readJson(request, 2048); } catch { return json({ ok: false, error: 'Petición no válida.' }, { status: 400 }); } const to = String(input.tip || ''); if (!to || to === me) return json({ ok: false, error: 'La propina es para otro almacén.' }, { status: 400 });
  if (!await db.prepare('SELECT 1 AS t FROM almacen_saves WHERE user_id = ?').bind(to).first()) return json({ ok: false, error: 'Ese almacén ya no está.' }, { status: 404 });
  const r = await db.prepare('INSERT OR IGNORE INTO almacen_tips (day, from_id, to_id, from_name) VALUES (?, ?, ?, ?)').bind(day, me, to, name).run(); return r.meta.changes ? json({ ok: true }) : json({ ok: false, error: 'Hoy ya le has dejado propina.' }, { status: 409 });
}
