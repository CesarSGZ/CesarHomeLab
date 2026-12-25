// The packs that go for the reactor (deriva-model.js, addPacks): from 450 on, only in ordinary waves, weighing what the wave already weighed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as M from '../control/deriva-model.js';

const save = n => ({ ...M.newSave(), wave: n - 1, best: n - 1, modules: { taller: 5, lab: 5 } }), wave = n => M.waveSchedule(n, save(n)), worth = l => l.reduce((t, e) => t + (M.ENEMIES[e.type]?.cost || 0) * (e.hk || 1), 0);

test('nothing changes before 450', () => {
  const h = createHash('sha1'); for (let n = 1; n < 450; n++) { const l = wave(n); assert.ok(l.every(e => !e.pack), `${n}`); h.update(JSON.stringify(l)); } assert.equal(h.digest('hex'), '255dbd637b63e676316feae7c5bb2dbaa53e0fcc');
});

test('two packs in every ordinary wave, each through one gate and never of what has not appeared yet', () => {
  let seen = 0, near = 0; for (let n = 450; n <= 1500; n += 7) {
    const l = wave(n), sq = l.filter(e => e.pack); if (M.isBossWave?.(n) || M.encounterFor(n) || l.some(e => M.ENEMIES[e.type].boss) || !l.length) { assert.equal(sq.length, 0, `${n}`); continue; }
    seen++; const kinds = new Set(sq.map(e => e.type)); assert.equal(kinds.size, 2, `${n}`); for (const k of kinds) { const p = sq.filter(e => e.type === k); assert.ok(M.ENEMIES[k].from <= n && M.ENEMIES[k].corerunner); assert.equal(new Set(p.map(e => e.breach)).size, 1); assert.ok(p.length >= 3 && p.length <= 14 && p.every(e => e.hk <= 5)); }
    const share = worth(sq) / worth(l.filter(e => !e.lead && !e.gift)); assert.ok(share > 0.01 && share < 0.3, `${n}: ${share}`); if (share > 0.08) near++;
  } assert.ok(seen > 80 && near > seen * 0.5, `${near} de ${seen}`);
});

test('the shell: a defence worth anything opens it at its own pace, your blows go through by thirds, and they never take the bait', async () => {
  const { station } = await import('./helpers/sin-pantalla.mjs'), { g, M: E } = await station(); g.put({ ...E.newSave(), v: E.SAVE_VERSION, wave: 899, best: 899 }); g.packSecs = E.packSecs(900); g.waveT = 1; g.packAt = -99; g.packTook = 0;
  const born = () => { const e = g.spawn({ type: 'leech', pack: true, hk: 2 }, { x: 5, y: 0, z: 0 }); e.armor = 0; return e; }, a = born(); assert.ok(a.pack); g.hitEnemy(a, a.maxHp * 1e6, 'ally'); assert.ok(Math.abs(a.hp / a.maxHp - (1 - E.PACK.burst)) < 1e-6, 'one enormous blow only takes the burst'); g.hitEnemy(a, a.maxHp * 1e6, 'ally'); assert.ok(a.hp / a.maxHp > 0.89, 'and the next one, nothing');
  const b = born(); let n = 0; while (b.hp > 0 && n < 9) { g.hitEnemy(b, b.maxHp * 1e6, 'grenade'); n++; } assert.equal(n, Math.ceil(1 / E.PACK.blow)); const c = born(); g.hitEnemy(c, c.maxHp * 1e6, 'god'); assert.ok(c.hp <= 0);
  const plain = g.spawn({ type: 'leech', hk: 2 }, { x: 5, y: 0, z: 0 }); assert.ok(!plain.pack); g.hitEnemy(plain, plain.maxHp * 1e6, 'ally'); assert.ok(plain.hp <= 0, 'the others die as always');
});

test('they bite the reactor, but alone they never bring it down', () => {
  let took = 0, blows = 0; while (took < 0.6 && blows < 5000) { took += M.packBite(1500, took); blows++; } assert.ok(blows > 150, `${blows}`); for (const [a, b] of [[450, 1000], [1000, 1500]]) assert.ok(M.packSecs(a) <= M.packSecs(b)); assert.equal(M.packSecs(1500), M.packSecs(9000));
});
