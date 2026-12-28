// The signed-in page reads and changes the owner's health data here, and makes the key for his phone.
import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, methodNotAllowed } from '../../../_lib/http.js';
import { agentKeyInfo, newAgentKey, readDoc, revokeAgentKey, writeOps } from '../../../_lib/training-health-store.js';
import { endLink, linkInfo, pastLink, startLink, syncLink } from '../../../_lib/google-health.js';
import { publicDoc } from '../../../../control/health-model.js';

const MAX_BODY = 1_500_000, MAX_OPS = 50, OPS = new Set(['days', 'profile', 'goal', 'review', 'mark', 'try']);

export async function onRequest({ request, env, data }) {
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  if (!data.session) return json({ ok: false, error: 'not_authenticated' }, { status: 401 });
  if (!userCan(data.session.user, 'training:read')) return json({ ok: false, error: 'not_authorised' }, { status: 403 });
  if (request.method === 'POST' && !validCsrf(request, data.session)) return json({ ok: false, error: 'invalid_csrf' }, { status: 403 });
  try {
    const origin = new URL(request.url).origin;
    const answer = async doc => json({ ok: true, health: publicDoc(doc), key: (await agentKeyInfo(env))?.created || null, google: await linkInfo(env, origin) });
    if (request.method === 'GET') return await answer((await readDoc(env)).doc);
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ ok: false, error: 'request_too_large' }, { status: 413 });
    let body;
    try { body = JSON.parse(text); } catch { return json({ ok: false, error: 'invalid_request' }, { status: 400 }); }
    if (body?.action === 'new-key') return json({ ok: true, secret: await newAgentKey(env) });
    if (body?.action === 'revoke-key') { await revokeAgentKey(env); return json({ ok: true }); }
    if (body?.action === 'google-start') return json({ ok: true, url: await startLink(env, origin, { food: body.food === true }) });
    if (body?.action === 'google-sync') { const doc = await syncLink(env, { force: body.force === true, workouts: body.workouts }); return await answer(doc || (await readDoc(env)).doc); }
    if (body?.action === 'google-past') return await answer((await pastLink(env)) || (await readDoc(env)).doc);
    if (body?.action === 'google-end') { await endLink(env); return await answer((await readDoc(env)).doc); }
    if (!Array.isArray(body?.ops) || !body.ops.length || body.ops.length > MAX_OPS || !body.ops.every(o => OPS.has(o?.op))) return json({ ok: false, error: 'invalid_ops' }, { status: 400 });
    return await answer(await writeOps(env, body.ops));
  } catch (error) {
    const code = String(error?.message || '');
    return /^(invalid_|too_|google_)/.test(code) ? json({ ok: false, error: code }, { status: 400 }) : json({ ok: false, error: 'unavailable' }, { status: 503 });
  }
}
