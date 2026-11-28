import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as M from '../control/deriva-model.js';
import { accessForUser } from '../functions/_lib/auth.js';
import { onRequest } from '../functions/control/api/deriva/save.js';

test('every account can see and play DERIVA', () => {
  for (const username of ['CesarVapor', 'SuperSanti86', 'cualquiera']) {
    const access = accessForUser({ username });
    assert.ok(access.views.includes('deriva'));
    assert.ok(access.capabilities.includes('deriva:play'));
  }
});

test('every wave of chapter 1 has a schedule through open windows', () => {
  const save = M.newSave();
  save.modules = ['taller', 'lab', 'refineria', 'antena'];
  for (let n = 1; n <= M.CHAPTER_WAVES; n++) {
    const schedule = M.waveSchedule(n, save), expected = M.WAVES[n].groups.reduce((t, [, c]) => t + c, 0);
    assert.equal(schedule.length, expected, `wave ${n}`);
    const open = new Set(M.activeWindows(M.builtAreas(save)).map(w => w.id));
    assert.ok(schedule.every(s => open.has(s.window) && M.ENEMIES[s.type]));
    assert.ok(schedule.every((s, i) => i === 0 || s.t >= schedule[i - 1].t));
  }
  assert.deepEqual(M.waveBreaches(1, M.newSave()).map(w => w.id), ['cw-n']);
  // A docked module removes the window at the corridor tip and adds its own.
  const ids = M.activeWindows(M.builtAreas(save)).map(w => w.id);
  assert.ok(!ids.includes('cw-t') && ids.includes('ta-1'));
});

test('every window has an entry tile that walks to the core', () => {
  const save = M.newSave(); save.modules = Object.keys(M.MODULES);
  const floor = M.floorTiles(M.builtAreas(save)), field = M.flowField(floor, new Set(M.machineTiles(save).map(m => M.tileKey(m.x, m.z))));
  for (const w of M.activeWindows(M.builtAreas(save))) {
    assert.ok(!floor.has(M.tileKey(w.x, w.z)), `${w.id} is on the wall`);
    assert.ok(field.has(M.tileKey(w.x - w.nx, w.z - w.nz)), `${w.id} reaches the core`);
  }
});

test('structures cannot seal a corridor or sit on the core', () => {
  const save = M.newSave();
  assert.equal(M.canPlace(save, 0, 0), false);
  assert.equal(M.canPlace(save, -6, 0), true);
  save.structures = [{ type: 'wall', x: -6, z: -1 }, { type: 'wall', x: -6, z: 0 }];
  assert.equal(M.canPlace(save, -6, 1), false, 'would close the west corridor');
  assert.equal(M.canPlace(save, -7, -1), false, 'entry tile of a window');
  assert.equal(M.canPlace(save, -20, -20), false, 'outside the station');
});

test('the tenth wave needs the antenna, and modules unlock with the story', () => {
  const save = M.newSave();
  assert.equal(M.moduleState(save, 'taller'), 'locked');
  save.wave = 1; assert.equal(M.moduleState(save, 'taller'), 'available');
  save.wave = 9; assert.equal(M.canStartWave(save).ok, false);
  save.modules.push('antena'); assert.equal(M.canStartWave(save).ok, true);
  save.wave = 10; assert.equal(M.canStartWave(save).ok, false);
});

test('normaliseSave keeps valid progress and drops anything forged', () => {
  const save = M.normaliseSave({
    wave: 99, scrap: -5, shards: 3.7, modules: ['taller', 'hack', 'taller'], research: ['rifle', 'god'],
    structures: [{ type: 'pulse', x: -6, z: 0, lvl: 9, hp: 2 }, { type: 'pulse', x: -6, z: 0 }, { type: 'nuke', x: -5, z: 0 }, { type: 'wall', x: 0, z: 0 }, { type: 'wall', x: -13, z: 0 }, { type: 'wall', x: 50, z: 0 }],
    drones: ['sentinel', 'tank'], achievements: { primer: 123, fake: 1 }, stats: { kills: 40, hacks: 3 },
  });
  assert.equal(save.wave, M.CHAPTER_WAVES); assert.equal(save.scrap, 0); assert.equal(save.shards, 3);
  assert.deepEqual(save.modules, ['taller']); assert.deepEqual(save.research, ['rifle']);
  assert.deepEqual(save.structures, [{ type: 'pulse', x: -6, z: 0, lvl: 3, hp: 1 }]);
  assert.deepEqual(save.drones, ['sentinel']);
  assert.deepEqual(save.achievements, { primer: 123 });
  assert.equal(save.stats.kills, 40); assert.equal(save.stats.hacks, undefined);
  assert.throws(() => M.normaliseSave(null));
});

test('every story line has a known speaker', () => {
  const all = [...M.STORY.intro, ...M.STORY.ending, ...Object.values(M.STORY.before).flat(), ...Object.values(M.STORY.after).flat()];
  assert.ok(all.every(([who, text]) => ['VERA', 'RADIO', 'TÚ'].includes(who) && text.length > 0));
  assert.equal(M.fillName('Cabo {name}', 'Supersanti86'), 'Cabo Supersanti86');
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
  assert.equal(sqlite.prepare('SELECT username, wave FROM deriva_saves').get().username, 'Supersanti86');
  assert.equal((await call(env, santi, { version: 2, save: 'nope' })).status, 400);
});
