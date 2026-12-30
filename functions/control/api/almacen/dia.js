import { json, readJson } from '../../../_lib/http.js';
import { dayOf, dayPlay, DAY } from '../../../../control/almacen-model.js';
import { ensureSchema, gate } from './partida.js';

// MUELLE 9: the order of the day. The page sends what was done, move by move, and the score is worked out here: nobody can send a number.
export async function onRequest(context) {
  const { no, me, name } = gate(context); if (no) return no; const { request, env } = context, db = env.CONTROL_DB, now = Date.now(); await ensureSchema(db); const day = dayOf(now);
  const table = async d => ((await db.prepare('SELECT user_id, username, score, tries FROM almacen_days WHERE day = ? ORDER BY score DESC, updated_at LIMIT 50').bind(d).all()).results || []).map(r => ({ user: r.username, score: r.score, tries: r.tries, you: r.user_id === me }));
  if (request.method === 'GET') { const mine = await db.prepare('SELECT score, tries FROM almacen_days WHERE day = ? AND user_id = ?').bind(day, me).first(); return json({ ok: true, day, tries: mine?.tries || 0, best: mine?.score || 0, top: await table(day), before: await table(dayOf(now - 864e5)) }); }
  let input; try { input = await readJson(request, 8192); } catch { return json({ ok: false, error: 'Petición no válida.' }, { status: 400 }); } if (input.day !== day) return json({ ok: false, error: 'Ese pedido ya ha cerrado: hay uno nuevo.' }, { status: 409 });
  const res = dayPlay(day, input.moves); if (!res) return json({ ok: false, error: 'Jugada no válida.' }, { status: 400 }); const text = JSON.stringify(input.moves);
  // One sentence for the whole thing: two at the same time can never give a fourth try.
  const r = await db.prepare('INSERT INTO almacen_days (day, user_id, username, score, tries, moves_json, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?) ON CONFLICT (day, user_id) DO UPDATE SET username = excluded.username, tries = tries + 1, updated_at = CASE WHEN excluded.score > score THEN excluded.updated_at ELSE updated_at END, moves_json = CASE WHEN excluded.score > score THEN excluded.moves_json ELSE moves_json END, score = MAX(score, excluded.score) WHERE tries < ?').bind(day, me, name, res.score, text, now, DAY.tries).run();
  if (!r.meta.changes) return json({ ok: false, error: 'Ya has gastado los tres intentos de hoy.' }, { status: 409 }); const mine = await db.prepare('SELECT score, tries FROM almacen_days WHERE day = ? AND user_id = ?').bind(day, me).first(); return json({ ok: true, score: res.score, best: mine.score, tries: mine.tries, top: await table(day) });
}
