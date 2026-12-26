// The year's recap video for the training app. It is private, so it never lives in a public site: it is kept in D1, in base64
// parts, and only that app gets them, with the same proof as the other private endpoints (the Sheet key in x-pique).
const NAME = 'maria-rewind-2026';
const ORIGINS = /^(https:\/\/cesarsgz\.github\.io|http:\/\/localhost:\d+)$/;
const cors = request => {
  const origin = request.headers.get('origin') || '';
  return ORIGINS.test(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'x-pique', 'access-control-allow-methods': 'GET', 'access-control-max-age': '3600', vary: 'origin' } : {};
};
const reply = (request, data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store', ...cors(request) } });
const sameKey = (a, b) => {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
};
const payload = async (env, name) => (await env.CONTROL_DB.prepare('SELECT payload FROM personal_datasets WHERE name = ?').bind(name).first())?.payload ?? null;

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request) });
  if (request.method !== 'GET') return reply(request, { ok: false, error: 'method_not_allowed' }, 405);
  try {
    const maria = JSON.parse(await payload(env, 'maria-lab') || 'null'), key = request.headers.get('x-pique') || '';
    if (!maria?.sheet?.key || !key || !sameKey(key, maria.sheet.key)) return reply(request, { ok: false, error: 'not_authorised' }, 401);
    const part = new URL(request.url).searchParams.get('parte');
    // Without a part: how many there are and how big the video is.
    if (part === null) {
      const info = JSON.parse(await payload(env, NAME) || 'null');
      return info ? reply(request, { ok: true, ...info }) : reply(request, { ok: false, error: 'not_found' }, 404);
    }
    if (!/^\d{1,3}$/.test(part)) return reply(request, { ok: false, error: 'bad_request' }, 400);
    const text = await payload(env, `${NAME}-${+part}`);
    if (text === null) return reply(request, { ok: false, error: 'not_found' }, 404);
    return new Response(text, { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', ...cors(request) } });
  } catch { return reply(request, { ok: false, error: 'unavailable' }, 503); }
}
