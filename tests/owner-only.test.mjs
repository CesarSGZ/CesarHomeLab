import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { accessForUser, gameAllowed } from '../functions/_lib/auth.js';
import { onRequest as pdf } from '../functions/control/api/pdf.js';

const owner = { username: 'CesarVapor' }, guest = { username: 'Amigo' };

test('guests reach DERIVA, Aniquilación Planetaria and Muelle 9, and nothing of Última Señal', () => {
  for (const path of ['/control/api/marea/islas', '/control/api/marea/salas', '/control/marea/menu.js', '/control/marea.css', '/control/marea-model.js']) {
    assert.equal(gameAllowed(path, guest), false, path); assert.equal(gameAllowed(path, owner), true, path);
  }
  for (const path of ['/control/', '/control/api/deriva/salas', '/control/deriva/orbital.js', '/control/deriva/orbital-hud.js', '/control/deriva-orbital.js', '/control/deriva.js', '/control/deriva.css', '/control/deriva/engine.js', '/control/deriva-model.js', '/control/deriva/img/modo-marea.webp', '/control/api/deriva/save', '/control/api/deriva/raids', '/control/api/deriva/ranking', '/control/api/deriva/log', '/control/almacen.css', '/control/almacen-model.js', '/control/almacen/juego.js', '/control/api/almacen/partida', '/control/api/almacen/vecinos', '/control/api/almacen/dia']) assert.equal(gameAllowed(path, guest), true, path);
});

test('the PDF tools are the owner\'s, and only a private Tailscale address is accepted', async () => {
  assert.ok(accessForUser(owner).views.includes('pdf') && !accessForUser(guest).views.includes('pdf'));
  const q = new DatabaseSync(':memory:'); q.exec('CREATE TABLE personal_datasets (name TEXT PRIMARY KEY, payload TEXT, updated_at TEXT)');
  const env = { CONTROL_DB: { prepare: sql => ({ bind: (...a) => ({ run: async () => q.prepare(sql).run(...a), first: async () => q.prepare(sql).get(...a) || null }) }) } };
  const call = async (user, url, csrf = 'k') => { const r = await pdf({ env, data: user ? { session: { user, csrfToken: 'k' } } : {}, request: new Request('https://x.test/control/api/pdf', url === undefined ? {} : { method: 'POST', headers: { 'x-csrf-token': csrf }, body: JSON.stringify({ url }) }) }); return [r.status, (await r.json()).url]; };
  assert.equal((await call(null))[0], 401); assert.equal((await call(guest))[0], 403);
  assert.deepEqual(await call(owner), [200, null]);
  for (const bad of ['http://pc.red.ts.net', 'https://example.com', 'https://ts.net.example.com', 'javascript:alert(1)', 'nada', null]) assert.equal((await call(owner, bad))[0], 400, String(bad));
  assert.equal((await call(owner, 'https://pc.red.ts.net', 'otro'))[0], 403);
  assert.deepEqual(await call(owner, 'https://pc.red.ts.net/una/ruta?x=1'), [200, 'https://pc.red.ts.net']);
  assert.deepEqual(await call(owner), [200, 'https://pc.red.ts.net']);
});
