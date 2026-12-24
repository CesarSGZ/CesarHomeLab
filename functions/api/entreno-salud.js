// The door for the owner's Android phone: a bridge app reads Health Connect and posts it here.
//   POST /api/entreno-salud   Authorization: Bearer entreno_…   (the key made in Training → Cuerpo → Conectar)
// Two bridges are understood (see readWebhook in control/health-model.js). Records may be sent again: they never count twice.
import { agentAuthorised, writeOps } from '../_lib/training-health-store.js';
import { madridToday } from '../_lib/rivalry.js';

const MAX_BODY = 4_000_000;
const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return reply({ ok: false, error: 'method_not_allowed' }, 405);
  try {
    if (!(await agentAuthorised(request, env))) return reply({ ok: false, error: 'not_authorised' }, 401);
    const text = await request.text();
    if (text.length > MAX_BODY) return reply({ ok: false, error: 'request_too_large' }, 413);
    let body;
    try { body = JSON.parse(text); } catch { return reply({ ok: false, error: 'invalid_request' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply({ ok: false, error: 'invalid_request' }, 400);
    const doc = await writeOps(env, [{ op: 'ingest', body, today: madridToday(), now: new Date().toISOString() }]);
    return reply({ ok: true, records: doc.last.records, days: doc.last.days });
  } catch (error) {
    const code = error?.message === 'too_large' ? 'too_large' : error?.message === 'busy' ? 'busy' : 'unavailable';
    return reply({ ok: false, error: code }, 503);
  }
}
