// Fullscreen in the games: Escape belongs to the game. Whoever asks for the whole screen goes through control/deriva/pantalla.js.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
test('todo juego que pide la pantalla completa se queda con Esc', () => {
  let n = 0; for (const d of ['control/deriva', 'control/marea', 'control/almacen']) for (const f of readdirSync(d).filter(f => f.endsWith('.js') && f !== 'pantalla.js')) {
    const s = readFileSync(`${d}/${f}`, 'utf8'); if (!/requestFullscreen\?*\.?\(/.test(s)) continue; n++;
    assert.match(s, /pantalla\.js'/, f); for (const k of ['FS.keep()', 'FS.drop()', 'FS.tellEscape(', 'FS.onBrowser(']) assert.ok(s.includes(k), `${f}: falta ${k}`);
  } assert.equal(n, 3);
});
test('sin permiso para la tecla no falla nada', async () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); const FS = await import('../control/deriva/pantalla.js');
  try { for (const keyboard of [undefined, null, {}]) { Object.defineProperty(globalThis, 'navigator', { value: { keyboard }, configurable: true }); assert.equal(FS.canKeep(), false); FS.keep(); FS.drop(); } } finally { Object.defineProperty(globalThis, 'navigator', old); }
});
