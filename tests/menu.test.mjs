import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('on a phone the menu opens above its dark backdrop', () => {
  const css = f => readFileSync(new URL('../control/' + f, import.meta.url), 'utf8');
  const backdrop = +css('refinement.css').match(/\.nav-backdrop\{[^}]*z-index:(\d+)/)[1];
  const menus = [...css('mission.css').matchAll(/\.sidebar\{[^}]*z-index:(\d+)/g)].map(m => +m[1]);
  assert.ok(menus.length && menus.every(z => z > backdrop), `${menus} > ${backdrop}`);
});
