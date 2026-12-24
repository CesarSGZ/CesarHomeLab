// Everything the station announces has to be drawable: a card that breaks stops the game right after winning a wave (it did on 411: the card of the
// first special encounter had no list of attacks). Here every card of every wave up to 1500 is drawn, new game and old one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { station } from './helpers/sin-pantalla.mjs';

const { g, M } = await station();
const LAST = 1500;

test('the card of every announcement up to wave 1500 is drawn', () => {
  const bad = []; let cards = 0; g.put({ v: M.SAVE_VERSION, wave: 0 });
  for (let n = 1; n <= LAST; n++) {
    g.save.wave = n - 1; g.save.best = n - 1; g.save.known = [];
    for (const c of M.newsFor(g.save)) for (const mini of [false, true]) try {
      const h = g.newsHtml(c, 0, 1, mini); cards++; if (/undefined|\[object|NaN/.test(h)) bad.push(`${n} ${c.id}: ${h.match(/.{0,30}(undefined|\[object|NaN).{0,20}/)[0]}`);
    } catch (e) { bad.push(`${n} ${c.id}: ${e.message}`); }
  }
  assert.ok(cards > 400, `${cards}`); assert.deepEqual([...new Set(bad)].slice(0, 12), []);
});

test('winning the wave before each special encounter leaves the station ready for the next one', () => {
  for (const { n } of M.ENCOUNTERS) {
    g.put({ v: M.SAVE_VERSION, wave: n - 2, best: n - 2 }); g.save.known = M.seedKnown(g.save); g.startWave(); g.waveCleared();
    assert.equal(g.save.wave, n - 1, `oleada ${n - 1}`); assert.notEqual(g.phase, 'wave');
    g.phase = 'build'; g.queueNews(); assert.ok(g.newsQ.some(c => c.id === `enc:${n}`), `se anuncia el encuentro de la ${n}`);
  }
});

test('a card that cannot be drawn is skipped and the rest are shown', () => {
  g.put({ v: M.SAVE_VERSION, wave: 20, best: 20 }); const old = console.error; let said = 0; console.error = () => { said++; };
  try { g.newsQ = [{ id: 'rota', kind: 'research', title: 'x' }, { id: 'buena', kind: 'event', title: 'Bien', text: 'Bien' }]; g.phase = 'build'; g.renderNews(); } finally { console.error = old; }
  assert.equal(said, 1); assert.deepEqual(g.newsQ.map(c => c.id), ['buena']); assert.ok(g.save.known.includes('rota'));
});
