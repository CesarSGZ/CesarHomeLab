import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as M from '../control/deriva-model.js';
import { accessForUser } from '../functions/_lib/auth.js';
import { onRequest } from '../functions/control/api/deriva/save.js';

const fullStation = () => { const s = M.newSave(); s.modules = { taller: 1, lab: 1, refineria: 1 }; return s; };

test('every account can see and play DERIVA', () => {
  for (const username of ['CesarVapor', 'SuperSanti86', 'cualquiera']) {
    const access = accessForUser({ username });
    assert.ok(access.views.includes('deriva'));
    assert.ok(access.capabilities.includes('deriva:play'));
  }
});

test('hatches sit on the hull and every entrance walks to the reactor', () => {
  for (const save of [M.newSave(), fullStation()]) {
    const floor = M.floorTiles(M.builtAreas(save)), field = M.costField(floor, new Map(M.machineTiles(save).map(m => [M.tileKey(m.x, m.z), Infinity])));
    for (const h of M.activeHatches(save)) for (const [x, z] of h.tiles) {
      assert.ok(!floor.has(M.tileKey(x, z)), `${h.id} is on the wall`);
      assert.ok(field.has(M.tileKey(x - h.nx, z - h.nz)), `${h.id} reaches the reactor`);
    }
  }
  assert.deepEqual(M.activeHatches(M.newSave()).map(h => h.id), ['hangar-door', 'hangar-n', 'hangar-s', 'airlock']);
  assert.equal(M.activeHatches(fullStation()).length, M.HATCHES.length);
});

test('waves never end and keep growing', () => {
  const save = fullStation();
  assert.deepEqual(M.waveBreaches(1, M.newSave()).map(h => h.id), ['hangar-door']);
  let last = 0;
  for (const n of [1, 5, 10, 20, 40, 80]) {
    const list = M.waveSchedule(n, save), open = new Set(M.activeHatches(save).map(h => h.id));
    assert.ok(list.length > 0 && list.length <= 262, `wave ${n}`);
    assert.ok(list.every(e => M.ENEMIES[e.type] && (e.breach === null ? M.ENEMIES[e.type].drill : open.has(e.breach))));
    assert.ok(list.every((e, i) => i === 0 || e.t >= list[i - 1].t));
    assert.deepEqual(list.filter(e => M.ENEMIES[e.type].boss).map(e => e.type).sort(), [...M.bossesFor(n)].sort());
    assert.ok(M.hpScale(n) >= last); last = M.hpScale(n);
  }
  assert.ok(M.waveSchedule(30, save).length > M.waveSchedule(10, save).length);
  assert.ok(M.waveSchedule(3, save).every(e => M.ENEMIES[e.type].from <= 3 || M.ENEMIES[e.type].boss));
  assert.equal(M.eliteChance(5), 0); assert.ok(M.eliteChance(20) > 0);
});

test('turrets cost power, upgrades cost more and selling gives back everything that is not broken', () => {
  const save = M.newSave();
  assert.equal(M.powerCap(save), 6);
  save.structures = [{ type: 'pulse', x: -15, z: 0, lvl: 1, hp: 1 }, { type: 'mortar', x: -15, z: 2, lvl: 1, hp: 1 }];
  save.robots = [{ type: 'soldier' }];
  assert.equal(M.powerUsed(save), 1 + 3 + 1);
  assert.ok(M.upgradeCost('pulse', 2) > M.upgradeCost('pulse', 1));
  assert.equal(M.invested('pulse', 3), 60 + M.upgradeCost('pulse', 1) + M.upgradeCost('pulse', 2));
  assert.equal(M.sellValue({ type: 'pulse', lvl: 3, hp: 1 }), M.invested('pulse', 3));
  assert.equal(M.sellValue({ type: 'pulse', lvl: 1, hp: 0.5 }), 30);
  assert.equal(M.repairCost({ type: 'pulse', lvl: 1, hp: 1 }), 0);
  assert.equal(M.maxLevel(save), 3); save.research.ingenieria = 3; assert.equal(M.maxLevel(save), 6);
  save.reactor = 3; assert.equal(M.powerCap(save), 12);
});

test('barricades may close a corridor, but nothing goes on the reactor, machines or entrances', () => {
  const save = M.newSave();
  assert.equal(M.canPlace(save, 0, 0), false);
  assert.equal(M.canPlace(save, -15, 0), true);
  assert.equal(M.canPlace(save, -24, 0), false, 'inside the hangar door');
  save.structures = [{ type: 'wall', x: 10, z: -1 }, { type: 'wall', x: 10, z: 0 }];
  assert.equal(M.canPlace(save, 10, 1), true, 'closing the conduit is allowed; they will have to break through');
  const floor = M.floorTiles(M.builtAreas(save));
  const walled = M.costField(floor, new Map([[M.tileKey(10, -1), 6], [M.tileKey(10, 0), 6], [M.tileKey(10, 1), 6]]));
  assert.ok(walled.has(M.tileKey(20, 0)), 'the far side still has a (costly) path');
  save.modules = { taller: 1 };
  assert.equal(M.canPlace(save, 0, -14), false, 'workshop machine');
});

test('research levels are capped by the lab and modules unlock with the waves', () => {
  assert.equal(M.researchCap('calibre', 0), 0); assert.equal(M.researchCap('calibre', 2), 6); assert.equal(M.researchCap('mortero', 1), 1);
  assert.ok(M.researchCost('calibre', 3) > M.researchCost('calibre', 0));
  const save = M.newSave();
  assert.equal(M.moduleState(save, 'taller'), 'locked');
  save.wave = 2; assert.equal(M.moduleState(save, 'taller'), 'available');
  save.modules.taller = 1; assert.equal(M.moduleState(save, 'taller'), 'built'); assert.equal(M.robotCap(save), 2);
});

test('normaliseSave keeps valid progress, drops anything forged and restarts old story saves', () => {
  const save = M.normaliseSave({
    v: 2, wave: 12, best: 3, scrap: -5, shards: 3.7, reactor: 99, core: 2, modules: { taller: 2, hack: 1 }, machines: { taller: 0.5 }, research: { calibre: 99, god: 1 },
    structures: [{ type: 'pulse', x: -15, z: 0, lvl: 9, hp: 2 }, { type: 'pulse', x: -15, z: 0 }, { type: 'nuke', x: -14, z: 0 }, { type: 'wall', x: 0, z: 0 }, { type: 'wall', x: 50, z: 0 }],
    robots: [{ type: 'soldier', x: 1.234, z: 3, mode: 'guard', hp: 0.5 }, { type: 'tank' }, { type: 'mechanic' }, { type: 'soldier' }, { type: 'soldier' }, { type: 'soldier' }],
    hatches: { 'hangar-door': { lvl: 3, hp: 0.2 }, 'lab-s': { lvl: 2 } }, holes: [[-25, 6, -1, 0], [0, 0, 1, 0], [-25, 0, -1, 0]],
    achievements: { primer: 123, fake: 1 }, stats: { kills: 40, hacks: 3 }, seen: ['moth', 'dragon'],
  });
  assert.equal(save.wave, 12); assert.equal(save.best, 12); assert.equal(save.scrap, 0); assert.equal(save.shards, 3);
  assert.equal(save.reactor, M.REACTOR_MAX); assert.equal(save.core, 1);
  assert.deepEqual(save.modules, { taller: 2 }); assert.deepEqual(save.research, { calibre: 12 });
  assert.deepEqual(save.structures, [{ type: 'pulse', x: -15, z: 0, lvl: 6, hp: 1 }]);
  assert.equal(save.robots.length, M.robotCap(save)); assert.deepEqual(save.robots[0], { type: 'soldier', x: 1.2, z: 3, mode: 'guard', hp: 0.5 });
  assert.deepEqual(save.hatches, { 'hangar-door': { lvl: 3, hp: 0.2 } });
  assert.deepEqual(save.holes, [[-25, 6, -1, 0]], 'only real hull tiles, never a door');
  assert.deepEqual(save.achievements, { primer: 123 }); assert.equal(save.stats.kills, 40); assert.equal(save.stats.hacks, undefined);
  assert.deepEqual(save.seen, ['moth']);
  const old = M.normaliseSave({ v: 1, wave: 7, scrap: 999, achievements: { primer: 5 }, stats: { kills: 300 } });
  assert.deepEqual([old.wave, old.scrap, old.stats.kills, old.achievements.primer], [0, M.START.scrap, 300, 5]);
  assert.throws(() => M.normaliseSave(null));
});

function database() {
  const sqlite = new DatabaseSync(':memory:');
  return {
    sqlite, env: { CONTROL_DB: { prepare(sql) {
      return { bind(...bindings) {
        return {
          async first() { return sqlite.prepare(sql).get(...bindings) || null; },
          async all() { return { results: sqlite.prepare(sql).all(...bindings) }; },
          async run() { const r = sqlite.prepare(sql).run(...bindings); return { meta: { changes: Number(r.changes) } }; },
        };
      } };
    } } },
  };
}
const call = (env, user, body, token = 'csrf') => onRequest({ env, data: { session: user ? { user, csrfToken: 'csrf' } : null },
  request: new Request('https://example.test/control/api/deriva/save', { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json', 'x-csrf-token': token } : {}, body: body ? JSON.stringify(body) : undefined }) });

test('API saves one game per account with CSRF and optimistic versions', async () => {
  const { env, sqlite } = database();
  const santi = { id: 'u2', username: 'Supersanti86' }, cesar = { id: 'u1', username: 'CesarVapor' };
  assert.equal((await call(env, null)).status, 401);
  let r = await (await call(env, santi)).json();
  assert.deepEqual([r.ok, r.save, r.version], [true, null, 0]);
  const save = M.newSave(); save.wave = 2; save.scrap = 300;
  assert.equal((await call(env, santi, { version: 0, save }, 'bad')).status, 403);
  r = await (await call(env, santi, { version: 0, save })).json();
  assert.equal(r.version, 1);
  assert.equal((await call(env, santi, { version: 0, save })).status, 409, 'stale tab');
  save.wave = 3;
  assert.equal((await (await call(env, santi, { version: 1, save })).json()).version, 2);
  r = await (await call(env, santi)).json();
  assert.deepEqual([r.save.wave, r.save.scrap, r.version], [3, 300, 2]);
  assert.equal((await (await call(env, cesar)).json()).save, null, 'saves are per account');
  assert.deepEqual({ ...sqlite.prepare('SELECT username, wave FROM deriva_saves').get() }, { username: 'Supersanti86', wave: 3 });
  assert.equal((await call(env, santi, { version: 2, save: 'nope' })).status, 400);
});
