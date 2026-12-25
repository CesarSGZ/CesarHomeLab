// Where Google sends the owner back after he accepts (or not). It answers with a small page instead of a redirect: his session
// cookie is strict, and only a step that starts on this site carries it.
import { finishLink } from '../_lib/google-health.js';

const TEXT = {
  ok: ['Google Health conectado', 'Ya puedes volver a Training. Los primeros datos tardan unos segundos.'],
  google_denied: ['No se ha conectado', 'No has dado el permiso o ha faltado alguna casilla. Puedes volver a intentarlo.'],
  google_state: ['Este enlace ha caducado', 'Vuelve a Training y pulsa otra vez «Conectar Google Health».'],
  google_client: ['Google no reconoce las claves', 'Revisa en Cloudflare el ID y el secreto del cliente.'],
  google_unavailable: ['Google no ha respondido', 'Vuelve a Training y prueba otra vez en un momento.']
};
function page(key) {
  const [title, text] = TEXT[key] || TEXT.google_unavailable, to = `/control/?salud=${key === 'ok' ? 'ok' : 'no'}#training`;
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${key === 'ok' ? `<meta http-equiv="refresh" content="1;url=${to}">` : ''}<title>${title}</title><link rel="stylesheet" href="/control/mission-tokens.css"><style>body{margin:0;min-height:100vh;display:grid;place-content:center;padding:24px;background:var(--mc-bg,#0b1720);color:var(--mc-ink,#edf2f4);font:16px/1.5 system-ui,sans-serif;text-align:center}h1{margin:0 0 8px;font-size:26px}p{margin:0 0 22px}a{display:inline-block;padding:14px 22px;border-radius:14px;background:var(--mc-blue,#7fb4d6);color:var(--mc-bg,#0b1720);font-weight:700;text-decoration:none}</style></head><body><main><h1>${title}</h1><p>${text}</p><a href="${to}">Volver a Training</a></main></body></html>`,
    { status: key === 'ok' ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" } });
}
export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET' } });
  const url = new URL(request.url), q = k => (url.searchParams.get(k) || '').slice(0, 2000);
  try { await finishLink(env, url.origin, { state: q('state'), code: q('code'), error: q('error') }); return page('ok'); }
  catch (error) { return page(String(error?.message || '')); }
}
