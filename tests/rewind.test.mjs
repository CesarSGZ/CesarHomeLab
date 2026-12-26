import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequest } from '../functions/api/rewind.js';

const rows = { 'maria-lab': JSON.stringify({ sheet: { key: 'test-key' } }), 'maria-rewind-2026': JSON.stringify({ partes: 2, bytes: 6 }), 'maria-rewind-2026-0': 'QUJD', 'maria-rewind-2026-1': 'REVG' };
const env = { CONTROL_DB: { prepare: () => ({ bind: name => ({ first: async () => (name in rows ? { payload: rows[name] } : null) }) }) } };
const ask = (query = '', headers = { 'x-pique': 'test-key' }, method = 'GET') => onRequest({ env, request: new Request(`https://example.test/api/rewind${query}`, { method, headers: { origin: 'https://cesarsgz.github.io', ...headers } }) });

test('the recap is only for whoever has the key', async () => {
  assert.equal((await ask('', {})).status, 401);
  assert.equal((await ask('?parte=0', { 'x-pique': 'other' })).status, 401);
  assert.equal((await ask('?parte=0&k=test-key', {})).status, 401);
  assert.equal((await ask('', undefined, 'POST')).status, 405);
});
test('it says how many parts there are and gives each one', async () => {
  assert.deepEqual(await (await ask()).json(), { ok: true, partes: 2, bytes: 6 });
  const all = (await Promise.all([0, 1].map(async n => (await ask(`?parte=${n}`)).text()))).map(x => Buffer.from(x, 'base64').toString()).join('');
  assert.equal(all, 'ABCDEF');
  assert.equal((await ask('?parte=2')).status, 404);
  assert.equal((await ask('?parte=../maria-lab')).status, 400);
});
test('nothing is cached and only the app may read it', async () => {
  const r = await ask('?parte=0');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://cesarsgz.github.io');
  assert.equal((await ask('', { origin: 'https://evil.test', 'x-pique': 'test-key' })).headers.get('access-control-allow-origin'), null);
  assert.ok(JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url))).include.includes('/api/rewind'));
});
