// Safari only plays video from a server that can send a piece of the file. This checks the pieces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequestGet } from '../functions/assets/[[path]].js';

const FILE = Uint8Array.from({ length: 5000 }, (_, i) => (i * 31 + (i >> 8)) % 251), TAG = '"v1"', URL_ = 'https://example.test/assets/brief/film.mp4?v=5';
globalThis.FixedLengthStream = class extends TransformStream { constructor(size) { let n = 0; super({ transform(c, o) { n += c.length; o.enqueue(c); }, flush() { assert.equal(n, size, 'the announced length is the real one'); } }); } };

const stream = () => { let at = 0; return new ReadableStream({ pull(c) { if (at >= FILE.length) return c.close(); c.enqueue(FILE.slice(at, at += 700)); } }); };
const fakeCache = works => { const saved = new Map(), url = r => r.url || r; return { saved,
  async put(key, r) { if (!works) throw new Error('no cache here'); saved.set(url(key), new Uint8Array(await r.arrayBuffer())); },
  async match(r) { const all = saved.get(url(r)); if (!all) return undefined; const m = /bytes=(\d+)-(\d+)/.exec(r.headers?.get('range') || ''); return m ? new Response(all.slice(+m[1], +m[2] + 1), { status: 206 }) : new Response(all); } }; };

async function ask(headers, { cache = fakeCache(true), size = FILE.length } = {}) {
  globalThis.caches = { default: cache }; const later = [];
  const env = { ASSETS: { fetch: async r => { assert.equal(r.headers.get('range') && 'asked the assets for a range', null); return new Response(stream(), { headers: { etag: TAG, 'content-type': 'video/mp4', ...(size && { 'x-file-size': String(size) }) } }); } } };
  const r = await onRequestGet({ request: new Request(URL_, { headers }), env, waitUntil: p => later.push(p) }), body = new Uint8Array(await r.arrayBuffer()); await Promise.all(later);
  assert.equal(r.headers.get('x-file-size'), null); return { status: r.status, range: r.headers.get('content-range'), accept: r.headers.get('accept-ranges'), type: r.headers.get('content-type'), body, cache };
}
const same = (r, from, to) => { assert.equal(r.status, 206); assert.equal(r.range, `bytes ${from}-${to}/${FILE.length}`); assert.deepEqual(r.body, FILE.slice(from, to + 1)); assert.equal(r.type, 'video/mp4'); };

test('without a range the whole file goes out and says that pieces are possible', async () => {
  const r = await ask({}); assert.equal(r.status, 200); assert.equal(r.accept, 'bytes'); assert.deepEqual(r.body, FILE);
});

test('the pieces that browsers ask for are exact, with a cold cache, a warm one and none', async () => {
  for (const cache of [fakeCache(true), fakeCache(false)]) for (let turn = 0; turn < 2; turn++) {
    same(await ask({ range: 'bytes=0-1' }, { cache }), 0, 1);
    same(await ask({ range: 'bytes=0-' }, { cache }), 0, 4999);
    same(await ask({ range: 'bytes=0-4999' }, { cache }), 0, 4999);
    same(await ask({ range: 'bytes=1234-2345' }, { cache }), 1234, 2345);
    same(await ask({ range: 'bytes=4000-' }, { cache }), 4000, 4999);
    same(await ask({ range: 'bytes=4000-99999' }, { cache }), 4000, 4999);
    same(await ask({ range: 'bytes=-300' }, { cache }), 4700, 4999);
  }
  const cache = fakeCache(true); same(await ask({ range: 'bytes=900-' }, { cache }), 900, 4999); assert.equal(cache.saved.size, 1); assert.ok([...cache.saved.keys()][0].includes('v1'), 'a new version of the video gets a new key');
});

test('odd requests get an honest answer', async () => {
  const past = await ask({ range: 'bytes=5000-' }); assert.equal(past.status, 416); assert.equal(past.range, 'bytes */5000');
  for (const range of ['bytes=-', 'bytes=0-1,5-9', 'lines=1-2']) assert.equal((await ask({ range })).status, 200, range);
  assert.equal((await ask({ range: 'bytes=0-1', 'if-range': '"old"' })).status, 200); same(await ask({ range: 'bytes=0-1', 'if-range': TAG }), 0, 1);
  const unknown = await ask({ range: 'bytes=0-1' }, { size: 0 }); assert.equal(unknown.status, 200); assert.deepEqual(unknown.body, FILE);
});

test('only the videos go through the function', () => {
  const { include } = JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url), 'utf8')); assert.ok(include.includes('/assets/*.mp4')); assert.equal(include.filter(r => r.startsWith('/assets')).length, 1);
});
