import { userCan, validCsrf } from '../../_lib/auth.js';
import { json, methodNotAllowed, readJson } from '../../_lib/http.js';

// PDF: where the owner's Stirling PDF answers. It is a private Tailscale address, so it lives in D1 and never in the repo.
//   GET → { url }   ·   POST { url } → stores it
export async function onRequest({ request, env, data }) {
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  if (!data.session) return json({ ok: false, error: 'not_authenticated' }, { status: 401 });
  if (!userCan(data.session.user, 'pdf:use')) return json({ ok: false, error: 'not_authorised' }, { status: 403 });
  if (request.method === 'GET') {
    const row = await env.CONTROL_DB.prepare('SELECT payload FROM personal_datasets WHERE name = ?').bind('pdf').first();
    return json({ ok: true, url: row ? JSON.parse(row.payload).url : null });
  }
  if (!validCsrf(request, data.session)) return json({ ok: false, error: 'invalid_csrf' }, { status: 403 });
  let url;
  try { url = new URL((await readJson(request)).url); } catch { url = null; }
  // Only a machine of a Tailscale network: this page is shown inside Mission Control.
  if (url?.protocol !== 'https:' || !url.hostname.endsWith('.ts.net')) return json({ ok: false, error: 'invalid_url' }, { status: 400 });
  await env.CONTROL_DB.prepare('INSERT INTO personal_datasets(name,payload,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at')
    .bind('pdf', JSON.stringify({ url: url.origin }), new Date().toISOString()).run();
  return json({ ok: true, url: url.origin });
}
