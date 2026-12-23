// Video in parts. Cloudflare Pages always answers with the whole file (HTTP 200), and Safari, so every
// iPhone, only plays video from a server that can send a piece of it (HTTP 206). With pieces, any
// browser can also jump to a later second. Only /assets/*.mp4 comes through here: see _routes.json.
// The size of each video is a header that scripts/build-pages-dist.mjs writes, because a stream does not know it.

export async function onRequestGet(context) {
  const { request, env } = context, range = request.headers.get('range'), asked = /^bytes=(?:(\d+)-(\d*)|-(\d+))$/.exec(range || '');
  const url = new URL(request.url); url.search = '';
  const file = await env.ASSETS.fetch(range ? new Request(url) : request), size = Number(file.headers.get('x-file-size'));
  if (!size || ![200, 304].includes(file.status)) return file;

  const headers = new Headers(file.headers), tag = headers.get('etag'), same = request.headers.get('if-range');
  headers.delete('x-file-size'); headers.set('accept-ranges', 'bytes'); headers.set('cache-control', 'public, max-age=0, must-revalidate');
  if (file.status === 304) return new Response(null, { status: 304, headers });
  if (!asked || (same && same !== tag)) return new Response(file.body.pipeThrough(new FixedLengthStream(size)), { headers });

  const from = asked[3] ? Math.max(0, size - Number(asked[3])) : Number(asked[1]), to = asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1;
  if (from > to) { await file.body.cancel(); headers.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers }); }

  // The edge cache cuts pieces by itself, without spending the time a function is allowed. The tag in the key retires old versions.
  const cache = caches.default, key = `${url}?${encodeURIComponent(tag)}`, whole = body => body.pipeThrough(new FixedLengthStream(size));
  const keep = body => cache.put(key, new Response(whole(body), { headers: { 'content-type': headers.get('content-type'), 'cache-control': 'public, max-age=604800' } }));
  const piece = async () => { const hit = await cache.match(new Request(key, { headers: { range: `bytes=${from}-${to}` } })); return hit?.status === 206 ? hit.body : null; };
  const again = async () => (await env.ASSETS.fetch(new Request(url))).body;

  let body;
  if (from === 0) {
    body = to === size - 1 ? file.body : cut(file.body, from, to);
    context.waitUntil((async () => { const hit = await cache.match(key); if (hit) await hit.body.cancel(); else await keep(await again()); })().catch(() => {}));
  } else {
    body = await piece();
    if (body) await file.body.cancel();
    else body = await keep(file.body).then(piece).catch(() => null) || cut(await again(), from, to);
  }
  headers.set('content-range', `bytes ${from}-${to}/${size}`);
  return new Response(body.pipeThrough(new FixedLengthStream(to - from + 1)), { status: 206, headers });
}

// Bytes from..to of a stream, dropping the rest as it passes.
export function cut(body, from, to) {
  const reader = body.getReader(); let at = 0;
  return new ReadableStream({
    async pull(out) {
      for (;;) {
        const { done, value } = await reader.read(); if (done) { out.close(); return; }
        const a = Math.max(0, from - at), b = Math.min(value.length, to + 1 - at); at += value.length;
        if (b > a) out.enqueue(value.subarray(a, b));
        if (at > to) { out.close(); await reader.cancel(); return; }
        if (b > a) return;
      }
    },
    cancel: reason => reader.cancel(reason),
  });
}
