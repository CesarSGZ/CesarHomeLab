import { userCan } from '../../../_lib/auth.js';
import { json, methodNotAllowed } from '../../../_lib/http.js';
import { normaliseSave } from '../../../../control/deriva-model.js';
import { starsEarned } from '../../../../control/deriva-pasillo.js';
import { ensureSchema } from './save.js';

// Everyone who plays sees how far everyone else got. Only game numbers leave the server, never anything else of the account.
export async function onRequest({ request, env, data }) {
  const session = data.session;
  if (!session) return json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 });
  if (!userCan(session.user, 'deriva:play')) return json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 });
  if (request.method !== 'GET') return methodNotAllowed(['GET']);
  await ensureSchema(env.CONTROL_DB);
  const rows = (await env.CONTROL_DB.prepare('SELECT user_id, username, state_json, updated_at FROM deriva_saves').bind().all()).results || [];
  const players = [];
  for (const row of rows) {
    let s; try { s = normaliseSave(JSON.parse(row.state_json)); } catch { continue; }
    players.push({
      name: row.username, you: row.user_id === session.user.id, wave: s.wave, best: s.best, kills: s.stats.kills, bosses: s.stats.bosses, elites: s.stats.elites,
      missions: s.stats.missions, playMs: s.stats.playMs, runs: s.stats.runs, fails: s.stats.fails, achievements: Object.keys(s.achievements).length,
      // Barricades and portals are not turrets (the ranking used to count every piece: Sepress showed 473 «turrets», 362 of them barricades).
      turrets: s.structures.filter(x => x.type !== 'wall' && x.type !== 'portal').length, walls: s.structures.filter(x => x.type === 'wall').length, robots: s.robots.length, reactor: s.reactor, updatedAt: row.updated_at,
      ...(s.pasillo ? { line: { stars: starsEarned(s.pasillo, s.best), endless: s.pasillo.endless } } : {}),
    });
  }
  players.sort((a, b) => b.best - a.best || b.wave - a.wave || b.kills - a.kills);
  return json({ ok: true, players });
}
