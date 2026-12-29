import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as M from '../control/deriva-model.js';
import { accessForUser } from '../functions/_lib/auth.js';
import { onRequest } from '../functions/control/api/deriva/save.js';
import { onRequest as ranking } from '../functions/control/api/deriva/ranking.js';
import { onRequest as raidsApi } from '../functions/control/api/deriva/raids.js';
import { simulateRun, simulateCareer, profile, OPTIMAL } from '../tools/deriva-sim/sim.mjs';
import { onRequest as adminUsers } from '../functions/control/api/admin/users.js';
import { onRequest as changePassword } from '../functions/control/api/auth/change-password.js';

const fullStation = (wave = 0) => { const s = M.newSave(); s.wave = wave; s.modules = { taller: 1, lab: 1, refineria: 1 }; return s; };

test('guests see only the game; the owner also manages accounts', () => {
  for (const username of ['SuperSanti86', 'Sepress', 'cualquiera']) {
    const access = accessForUser({ username });
    assert.deepEqual(access.views, ['deriva']);
    assert.deepEqual(access.capabilities, ['deriva:play']);
  }
  const owner = accessForUser({ username: 'CesarVapor' });
  assert.ok(owner.views.includes('deriva') && owner.views.includes('cuentas') && owner.capabilities.includes('users:admin'));
});

test('the reactor room has no hatches; creatures only come from the wide zones', () => {
  for (const h of M.HATCHES) assert.ok(M.AREAS[h.area].wide || h.area === 'conduit', `${h.id} belongs to a wide zone or the conduit that leaves the hangar`);
  assert.ok(!M.HATCHES.some(h => ['core', 'taller', 'lab', 'refineria'].includes(h.area)), 'no hatch in the reactor room or the module rooms');
  for (const [id, m] of Object.entries(M.MODULES)) assert.ok(m.areas.some(a => M.AREAS[a].wide), `${id} docks its own wide zone`);
  assert.equal(M.AREAS.conduit.x1 + 1, M.AREAS.hangar.x0, 'the long conduit runs out of the hangar');
});

test('hatches sit on the hull, scenery leaves every entrance a way to the reactor', () => {
  for (const save of [M.newSave(), fullStation(), fullStation(60)]) {
    const areas = M.builtAreas(save), floor = M.floorTiles(areas), deco = M.decorTiles(areas);
    const extra = new Map([...deco.keys()].map(k => [k, Infinity])); for (const m of M.machineTiles(save)) extra.set(M.tileKey(m.x, m.z), Infinity);
    const field = M.costField(floor, extra);
    for (const [k] of deco) assert.ok(floor.has(k), 'scenery sits on the floor');
    for (const h of M.activeHatches(save)) for (const [x, z] of h.tiles) {
      assert.ok(!floor.has(M.tileKey(x, z)), `${h.id} is on the wall`);
      assert.ok(field.has(M.tileKey(x - h.nx, z - h.nz)), `${h.id} reaches the reactor`);
    }
    for (const m of M.machineTiles(save)) assert.ok(!deco.has(M.tileKey(m.x, m.z)));
  }
  assert.deepEqual(M.activeHatches(M.newSave()).map(h => h.id), ['conduit-end', 'hangar-n', 'hangar-s']);
  assert.ok(M.activeHatches(fullStation(60)).length > M.activeHatches(fullStation(0)).length, 'the hull gives way at waves 25 and 50');
});

test('waves never end, grow exponentially and bring bosses, elites and mutations', () => {
  const save = fullStation();
  assert.deepEqual(M.waveBreaches(1, M.newSave()).map(h => h.id), ['hangar-s']);
  for (const n of [1, 5, 10, 15, 25, 50, 100, 200]) {
    const list = M.waveSchedule(n, save), open = new Set(M.activeHatches({ ...save, wave: n - 1 }).map(h => h.id));
    assert.ok(list.length > 0 && list.length <= 410 * M.horde(n) + 10, `wave ${n}`);
    assert.ok(list.every(e => M.ENEMIES[e.type] && (e.breach === null ? M.ENEMIES[e.type].drill : open.has(e.breach))));
    assert.ok(list.every((e, i) => i === 0 || e.t >= list[i - 1].t));
    assert.deepEqual(list.filter(e => M.ENEMIES[e.type].boss).map(e => e.type).sort(), [...M.bossesFor(n)].sort());
  }
  assert.ok(M.waveSchedule(50, save).length > 3 * M.waveSchedule(10, save).length);
  assert.ok(M.hpScale(50) / M.hpScale(25) > 5 && M.hpScale(500) / M.hpScale(400) > 1000, 'creature health grows exponentially, faster in later eras');
  for (let n = 1; n < 1300; n++) if (n % 50) { assert.deepEqual(M.bossesFor(n), [], `no bosses on ${n}`); assert.ok(!M.setPieceFor(n) && !M.soloBossFor(n)); } else assert.ok(M.setPieceFor(n) || M.soloBossFor(n), `one on ${n}`);
  assert.equal(M.bossesFor(50).length, 1); assert.equal(M.bossesFor(350).length, 1); for (let n = 50; n < 3000; n += 50) assert.ok(!M.bossesFor(n).includes(M.setPieceFor(n)?.base), `the escort is not its own boss (${n})`);
  assert.ok(M.waveSchedule(30, save).some(e => e.mutation === 'armored'));
  assert.ok(M.waveSchedule(3, save).every(e => M.ENEMIES[e.type].from <= 3 || M.ENEMIES[e.type].boss));
  assert.ok(M.unlocksAt(25).length >= 4 && M.unlocksAt(50).length >= 3 && M.unlocksAt(100).length >= 3);
});

test('early waves pay double so everything can be tried; upgrades are exponential too', () => {
  const save = M.newSave();
  assert.ok(M.waveReward(3, save).scrap > M.waveReward(9, save).scrap * 0.9, 'the early bonus is generous');
  assert.ok(M.killScrap('moth', 8, save) > M.killScrap('moth', 9, save));
  assert.ok(M.structureStats('pulse', 5).dmg / M.structureStats('pulse', 1).dmg > 4);
  assert.ok(M.upgradeCost('pulse', 4) > M.upgradeCost('pulse', 1) * 4);
});

test('turrets cost power; selling gives back everything that is not broken; lamps and mines take no tile', () => {
  const save = M.newSave();
  assert.equal(M.powerCap(save), 10); assert.equal(M.powerCap({ ...save, reactor: 3 }), 20);
  save.structures = [{ type: 'pulse', x: -15, z: 0, lvl: 1, hp: 1 }, { type: 'mortar', x: -15, z: 2, lvl: 1, hp: 1 }];
  save.robots = [{ type: 'soldier' }];
  assert.equal(M.powerUsed(save), 1 + 3 + 1);
  assert.equal(M.sellValue({ type: 'pulse', lvl: 3, hp: 1 }), M.invested('pulse', 3));
  assert.equal(M.sellValue({ type: 'pulse', lvl: 1, hp: 0.5 }), 25);
  assert.equal(M.canPlace(save, -15, 0, 'lamp'), true, 'a lamp can share a tile with a turret');
  assert.equal(M.canPlace(save, -15, 0, 'mine'), false);
  assert.equal(M.canPlace(save, -20, -6, 'pulse'), false, 'the shuttle is in the way');
  assert.equal(M.canPlace(save, 0, 0), false);
  assert.equal(M.maxLevel(save), 5); save.research.ingenieria = 5; assert.equal(M.maxLevel(save), 15); save.wave = 80; assert.equal(M.maxLevel(save), 25);
});

test('research is gated by wave and capped by the lab', () => {
  assert.equal(M.researchCap('riel', 3, 24), 0); assert.equal(M.researchCap('riel', 3, 25), 1);
  assert.equal(M.researchCap('calibre', 2), 12); assert.equal(M.researchCap('calibre', 2, 400), 112); assert.equal(M.researchCap('titan', 8, 99), 0);
  const save = M.newSave();
  assert.equal(M.moduleState(save, 'taller'), 'locked'); save.wave = 1; assert.equal(M.moduleState(save, 'taller'), 'available');
  assert.ok(M.perkCost('veterano', 5) > M.perkCost('veterano', 0));
  // The legacy applies itself from the record of previous runs; anything bought before is kept.
  assert.deepEqual(M.legacyPerks(0), { veterano: 0, casco: 0, chatarrero: 0, herencia: 0, archivista: 0, contactos: 0, escolta: 0, arsenal: 0 });
  assert.equal(M.legacyPerks(100).veterano, 16); assert.equal(M.mergePerks({ casco: 40 }, 100).casco, 40); assert.equal(M.mergePerks({}, 100).casco, 5);
  const ls = M.normaliseSave({ ...M.newSave(), legacy: 300, perks: { herencia: 1 } }); assert.equal(ls.legacy, 300); assert.equal(ls.perks.veterano, 50); assert.equal(ls.perks.herencia, 30);
  const veteran = M.newSave({ herencia: 2, escolta: 1, arsenal: 1 });
  assert.equal(veteran.scrap, M.START.scrap + 500); assert.equal(veteran.robots.length, 1); assert.equal(veteran.research.arco, 1);
});

test('old saves are migrated, never wiped', () => {
  const v2 = { v: 2, wave: 12, best: 14, scrap: 300, shards: 9, reactor: 3, modules: { taller: 2, lab: 1 }, research: { calibre: 4, arco: 1, nonsense: 3 },
    structures: [{ type: 'pulse', x: -15, z: 0, lvl: 2, hp: 1 }, { type: 'wall', x: 3, z: 3, lvl: 1, hp: 0.5 }], robots: [{ type: 'soldier' }, { type: 'mechanic' }],
    achievements: { primer: 5, oleada10: 6, removed: 1 }, stats: { kills: 900, bosses: 2 }, seen: ['moth', 'roller'] };
  const s = M.normaliseSave(v2);
  assert.equal(s.v, M.SAVE_VERSION); assert.equal(s.wave, 12); assert.equal(s.best, 14); assert.equal(s.reactor, 3);
  assert.equal(s.scrap, 300 + M.invested('pulse', 2) + Math.floor(M.invested('wall', 1) * 0.5), 'turrets come back as scrap');
  assert.deepEqual(s.modules, { taller: 2, lab: 1 }); assert.deepEqual(s.research, { calibre: 4, arco: 1 });
  assert.equal(s.robots.length, 2); assert.deepEqual(s.achievements, { primer: 5, oleada10: 6 }); assert.equal(s.stats.kills, 900);
  assert.ok(s.memory > 0, 'survived waves become legacy memories');
  const v1 = M.normaliseSave({ v: 1, wave: 7, stats: { kills: 300 }, achievements: { primer: 1 } });
  assert.deepEqual([v1.stats.kills, v1.achievements.primer, v1.v], [300, 1, M.SAVE_VERSION]);
  // A v3 save round-trips unchanged.
  const again = M.normaliseSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual({ ...again, updatedAt: 0 }, { ...s, updatedAt: 0 });
});

test('normaliseSave drops anything forged', () => {
  const save = M.normaliseSave({
    v: 3, wave: 12, scrap: -5, shards: 3.7, reactor: 99, core: 2, modules: { taller: 2, hack: 1 }, research: { calibre: 99, god: 1 }, perks: { veterano: 999, fake: 1 },
    structures: [{ type: 'pulse', x: -15, z: 0, lvl: 99, hp: 2 }, { type: 'pulse', x: -15, z: 0 }, { type: 'nuke', x: -14, z: 0 }, { type: 'wall', x: 0, z: 0 }, { type: 'lamp', x: -14, z: 1 }, { type: 'wall', x: -20, z: -6 }],
    lamps: [[-14, 1], [-14, 1], [0, 0], [99, 99]], favor: 12, radio: { done: 3, last: 36 }, mines: [[-15, 0], [-13, 2]], robots: [{ type: 'tank' }, { type: 'soldier', x: 1.234, z: 3, mode: 'guard', hp: 0.5 }],
    holes: [[-25, -11, 0, -1], [-22, -11, 0, -1], [0, 0, 1, 0]], achievements: { primer: 123, fake: 1 }, seen: ['moth', 'dragon'],
  });
  assert.equal(save.scrap, M.invested('wall', 1), 'the barricade on the shuttle comes back as scrap'); assert.equal(save.shards, 3); assert.equal(save.reactor, 99, 'no absolute ceiling on the reactor'); assert.equal(save.core, 1);
  assert.deepEqual(save.modules, { taller: 2 }); assert.deepEqual(save.research, { calibre: 99 }); assert.deepEqual(save.perks, { veterano: 999 });
  assert.deepEqual(save.structures, [{ type: 'pulse', x: -15, z: 0, lvl: 99, hp: 1 }]);
  assert.deepEqual(save.lamps, [[-14, 1]]); assert.deepEqual(save.mines, [[-13, 2]]);
  assert.deepEqual(save.robots, [{ type: 'soldier', x: 1.2, z: 3, mode: 'guard', hp: 0.5, lvl: 1, spec: null, zone: null }]);
  assert.deepEqual(save.holes, [[-25, -11, 0, -1]], 'hull only, never a door');
  assert.deepEqual(save.achievements, { primer: 123 }); assert.deepEqual(save.seen, ['moth']); assert.equal(save.favor, 12); assert.deepEqual(save.radio, { done: 3, last: 36 });
  assert.throws(() => M.normaliseSave(null));
});

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT NOT NULL, username_normalized TEXT NOT NULL UNIQUE, password_salt TEXT NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'operator')), must_change_password INTEGER NOT NULL DEFAULT 1, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE sessions (session_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, csrf_token TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, last_seen INTEGER NOT NULL);
    INSERT INTO users VALUES ('u1','CesarVapor','cesarvapor','s','h','owner',0,0,NULL,1,1), ('u2','Supersanti86','supersanti86','s','h','operator',0,0,NULL,2,2);`);
  const stmt = (sql, bindings = []) => ({
    async first() { return sqlite.prepare(sql).get(...bindings) || null; },
    async all() { return { results: sqlite.prepare(sql).all(...bindings) }; },
    async run() { const r = sqlite.prepare(sql).run(...bindings); return { meta: { changes: Number(r.changes) } }; },
  });
  return { sqlite, env: { AUTH_PEPPER: 'pepper', CONTROL_DB: { prepare(sql) { return { bind(...b) { return stmt(sql, b); } }; }, async batch(list) { for (const s of list) await s.run(); } } } };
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
  assert.equal((await (await call(env, santi, { version: 0, save })).json()).version, 1);
  assert.equal((await call(env, santi, { version: 0, save })).status, 409, 'stale tab');
  save.wave = 3;
  assert.equal((await (await call(env, santi, { version: 1, save })).json()).version, 2);
  r = await (await call(env, santi)).json();
  assert.deepEqual([r.save.wave, r.save.scrap, r.version], [3, 300, 2]);
  assert.equal((await (await call(env, cesar)).json()).save, null, 'saves are per account');
  assert.deepEqual({ ...sqlite.prepare('SELECT username, wave FROM deriva_saves').get() }, { username: 'Supersanti86', wave: 3 });
});

const admin = (env, user, body, token = 'csrf') => adminUsers({ env, data: { session: user ? { user, csrfToken: 'csrf' } : null },
  request: new Request('https://example.test/control/api/admin/users', { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json', 'x-csrf-token': token } : {}, body: body ? JSON.stringify(body) : undefined }) });

test('only the owner creates accounts and sees temporary passwords until they are changed', async () => {
  const { env, sqlite } = database();
  const cesar = { id: 'u1', username: 'CesarVapor' }, santi = { id: 'u2', username: 'Supersanti86' };
  assert.equal((await admin(env, santi)).status, 403);
  assert.equal((await admin(env, cesar, { action: 'create', username: 'Sepress' }, 'bad')).status, 403);
  const created = await (await admin(env, cesar, { action: 'create', username: 'Sepress' })).json();
  assert.match(created.temporaryPassword, /^[A-Za-z0-9]{5}(-[A-Za-z0-9]{5}){3}$/);
  const row = sqlite.prepare("SELECT role, must_change_password, password_hash FROM users WHERE username = 'Sepress'").get();
  assert.deepEqual([row.role, row.must_change_password], ['operator', 1]); assert.notEqual(row.password_hash, created.temporaryPassword);
  assert.equal((await admin(env, cesar, { action: 'create', username: 'sepress' })).status, 409);
  const chosen = await (await admin(env, cesar, { action: 'reset', username: 'Supersanti86', password: 'elegida-por-cesar' })).json();
  assert.equal(chosen.temporaryPassword, 'elegida-por-cesar');
  let list = (await (await admin(env, cesar)).json()).users;
  assert.equal(list.find(u => u.username === 'Supersanti86').temporaryPassword, 'elegida-por-cesar');
  // Once they pick their own password, the owner no longer sees any.
  const sepressId = sqlite.prepare("SELECT id FROM users WHERE username = 'Sepress'").get().id;
  const res = await changePassword({ env, data: { session: { user: { id: sepressId, username: 'Sepress' }, csrfToken: 'csrf', sessionHash: 'x' } },
    request: new Request('https://example.test/control/api/auth/change-password', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'csrf' }, body: JSON.stringify({ password: 'una-contrasena-larga-propia' }) }) });
  assert.equal(res.status, 200);
  list = (await (await admin(env, cesar)).json()).users;
  assert.deepEqual(list.map(u => [u.username, u.temporaryPassword]), [['CesarVapor', null], ['Supersanti86', 'elegida-por-cesar'], ['Sepress', null]]);
  assert.equal((await admin(env, cesar, { action: 'reset', username: 'CesarVapor' })).status, 400, 'not your own');
});

test('eras, milestones and new content keep coming until wave 1000 and beyond', () => {
  const marks = M.milestones();
  assert.ok(marks.length >= 35, 'plenty of milestones');
  for (const [a, b] of [[1, 100], [100, 300], [300, 600], [600, 1000]]) assert.ok(marks.filter(w => w > a && w <= b).length >= 3, `new things between ${a} and ${b}`);
  for (const w of marks) assert.ok(M.unlocksAt(w).length > 0, `milestone ${w} unlocks something`);
  assert.equal(M.eraOf(1).name, 'La Lázaro'); assert.equal(M.eraOf(450).name, 'El Eclipse'); assert.equal(M.eraOf(1100).name, 'Más allá'); assert.equal(M.eraOf(5000).name, 'El Origen');
  assert.equal(M.corruption(999), 0); assert.equal(M.corruption(1000), 1); assert.equal(M.corruption(1550), 6);
  assert.deepEqual(M.bossesFor(1500)[0], 'void'); assert.deepEqual(M.bossesFor(2500)[0], 'origin');
  assert.ok(M.waveSchedule(2000, fullStation(1999)).length > 300, 'waves never run out');
  assert.equal(M.infiniteAchievement(1500).id, 'infinito-1500'); assert.equal(M.infiniteAchievement(950), null);
  assert.ok(M.isAchievementId('infinito-12300') && !M.isAchievementId('infinito-x'));
  const ev = M.waveEvents(500); assert.ok(ev.nests > 0 && ev.storms && ev.rifts && ev.eclipse);
  assert.ok(M.waveSchedule(600, fullStation(599)).some(e => e.breach === 'rift'));
});

test('the map adapts: the radio tower closes the hatches it covers, frost grows without sealing anything', () => {
  const s = fullStation(99); s.modules.radio = 1;
  const ids = M.activeHatches(s).map(h => h.id);
  assert.ok(!ids.includes('hangar-n') && !ids.includes('yard-w') && ids.includes('pad-n'));
  let last = 0;
  for (const w of [0, 199, 299, 449, 599, 799, 999]) {
    s.wave = w;
    const areas = M.builtAreas(s), floor = M.floorTiles(areas), deco = M.decorTiles(areas), ice = M.frostLayout(s);
    const extra = new Map([...deco.keys(), ...ice.map(([x, z]) => M.tileKey(x, z))].map(k => [k, Infinity])); for (const m of M.machineTiles(s)) extra.set(M.tileKey(m.x, m.z), Infinity);
    const field = M.costField(floor, extra);
    for (const h of M.activeHatches(s)) for (const [x, z] of h.tiles) assert.ok(field.has(M.tileKey(x - h.nx, z - h.nz)), `${h.id} reachable at wave ${w}`);
    assert.ok(ice.length >= last, 'frost only grows'); last = ice.length;
  }
  assert.ok(last > 40, 'by wave 1000 the frost has changed the map');
  // The frost never takes a tile from you: between waves you can build where it grows, and it does not grow on what you built.
  const old = fullStation(999); old.structures = [];
  const [x, z] = M.frostLayout(old)[0]; assert.ok(M.canPlace(old, x, z), 'the tile is free to build on');
  const v4 = M.normaliseSave({ ...old, scrap: 0, structures: [{ type: 'pulse', x, z, lvl: 3, hp: 1 }] });
  assert.equal(v4.structures.length, 1, 'and what stands there is kept'); assert.equal(v4.scrap, 0);
  assert.ok(!M.frostLayout(v4).some(([a, b]) => a === x && b === z), 'and no crystal comes out of it');
  assert.equal(M.frostLayout({ ...old, wave: 150 }).length, 0); assert.equal(M.frostLayout({ ...old, mission: 'vega' }).length, 0);
});

test('rescue missions: every allied station is playable and pays well', () => {
  for (const [id, m] of Object.entries(M.MISSIONS)) {
    const save = { ...M.newSave(), mission: id, wave: m.from };
    const areas = M.builtAreas(save), floor = M.floorTiles(areas), deco = M.decorTiles(areas);
    assert.ok(areas.every(a => M.AREAS[a]) && !areas.includes('core'));
    const field = M.costField(floor, new Map([...deco.keys()].map(k => [k, Infinity])));
    for (const h of M.activeHatches(save)) for (const [x, z] of h.tiles) { assert.ok(!floor.has(M.tileKey(x, z))); assert.ok(field.has(M.tileKey(x - h.nx, z - h.nz)), `${id}/${h.id}`); }
    assert.ok(M.waveSchedule(m.from, save).length > 0);
  }
  assert.equal(M.missionFor(29), null); assert.equal(M.missionFor(30).id, 'vega');
  assert.ok(Object.keys(M.MISSIONS).includes(M.missionFor(600).id));
  const s = M.newSave(); s.wave = 60;
  assert.ok(M.missionReward(60, s).scrap > M.waveReward(60, s).scrap * 2);
  { const v = { ...fullStation(251), legacy: 250, perks: { veterano: 20 } }, pl = M.missionPlan('vega', 252, v); assert.deepEqual(M.missionReward(252, { ...v, mission: 'vega' }, 1.3), pl.max, 'what is announced is what is paid'); }
  assert.ok(M.missionReward(60, s).favor >= 3 * M.favorPerWave(60, s), 'a mission is worth at least three waves of favour');
  assert.equal(M.favorPerWave(10, s), 0); assert.ok(M.favorPerWave(150, s) >= 2);
});


// Whole games, wave by wave (tools/deriva-sim/sim.mjs): the best known play, a ladder of players from the worst to the
// best, and careers of several runs spending the legacy. `node tools/deriva-sim/sim.mjs` prints the full ladder.
test('balance: difficulty climbs exponentially; even playing perfectly walls around 350 without legacy, each profile stalls further, legacy helps', () => {
  const opt = simulateRun(OPTIMAL);
  assert.ok(opt.wall >= 300 && opt.wall <= 500, `playing as well as possible gets to about wave 350 without legacy (got ${opt.wall})`);
  // Past 300 nothing goes flat any more: life and damage keep climbing on top of the curve.
  for (const n of [320, 450, 700, 1200]) assert.ok(M.hpScale(n + 50) / M.hpScale(n) > 1.8, `×1.8 or more every 50 waves after 300 (${n})`);
  // The best answer changes with the waves: the optimal player uses many different pieces over a run.
  const used = new Set(); for (const m of Object.values(opt.mixes)) { const t = Object.values(m).reduce((a, v) => a + v, 0); for (const [id, v] of Object.entries(m)) if (v / t > 0.05) used.add(id); }
  assert.ok(used.size >= 8, `the best play mixes turrets, robots and support (${[...used].join(', ')})`);
  // The skill ladder since the squeeze (December 2026): even a very good player stalls round the milestones of 200-300.
  const ladder = [[0, 20, 40], [0.25, 40, 70], [0.35, 50, 120], [0.45, 70, 160], [0.55, 120, 220], [0.7, 150, 300], [0.9, 200, 400]];
  let last = 0;
  for (const [s, lo, hi] of ladder) {
    const w = simulateRun(profile(s)).wall;
    assert.ok(w >= lo && w <= hi, `skill ${s} stalls between ${lo} and ${hi} (got ${w})`);
    assert.ok(w >= last, `better play never stalls earlier (${s}: ${w} < ${last})`); last = w;
  }
  for (const j of [50, 100, 300]) assert.ok(M.hpScale(j) / M.hpScale(j - 1) < 1.28, `no jump on the boss's wave ${j}`);
  for (const j of [51, 76, 101, 501]) assert.ok(M.hpScale(j) / M.hpScale(j - 1) > 1.25 && M.hpScale(j + 1) / M.hpScale(j) < 1.2, `wave ${j} is a threat jump (the one after the boss), and the next waves are flatter`);
  // Legacy: about fifty waves more for everyone, never a free pass.
  for (const s of [0, 0.5, 0.9]) {
    const c = simulateCareer(profile(s), 3);
    for (let i = 1; i < c.walls.length; i++) assert.ok(c.walls[i] >= c.walls[i - 1] * 0.95, `the legacy never takes you far backwards (${c.walls.join(' → ')})`);
    const gain = Math.max(...c.walls) - c.walls[0];
    assert.ok(gain >= 15 && gain <= 800, `with legacy every profile gets further (behind a big wall there can be a long plain) (${s}: ${c.walls.join(' → ')})`);
  }
});

test('one single kind of defence is not enough: the Vítreos learn, and themed waves ask for different answers', () => {
  // Learning: nothing before 60, full by 150; a single kind ends up doing ~30 %, a spread defence loses nothing.
  assert.equal(M.learnK(59), 0); assert.ok(M.learnK(150) >= 0.65);
  let learn = {}; for (let i = 0; i < 12; i++) learn = M.learnUpdate(learn, { laser: 100 });
  assert.ok(M.learnResist({ learn }, 'laser', 200) < 0.35, 'a laser-only defence is learned');
  let spread = {}; for (let i = 0; i < 12; i++) spread = M.learnUpdate(spread, { laser: 25, rocket: 25, soldier: 25, sniper: 25 });
  assert.ok(M.learnResist({ learn: spread }, 'laser', 200) > 0.97, 'a spread defence is not');
  let swap = {}; for (let i = 0; i < 12; i++) swap = M.learnUpdate(swap, i % 2 ? { laser: 1 } : { rocket: 1 });
  assert.ok(M.learnResist({ learn: swap }, 'laser', 200) < 0.8, 'swapping weapons every wave does not fool them');
  assert.equal(M.learnResist({ learn, mission: 'vega' }, 'laser', 200), 1, 'other stations have not learned anything');
  const saved = M.normaliseSave({ ...M.newSave(), learn: { laser: 0.7, hack: 9 } }); assert.deepEqual(saved.learn, { laser: 0.7 });
  // Themed waves: one in four from 35, every theme shows up, and they really change the wave.
  const seen = new Set(); for (let n = 1; n <= 600; n++) { const t = M.waveTheme(n); if (t) { assert.ok(n >= 35 && n % 4 === 3 && t.from <= n); seen.add(t.id); if (t.storm) assert.ok(M.STRUCTURES[t.family]); } }
  for (const id of Object.keys(M.THEMES)) assert.ok(seen.has(id), `theme ${id} shows up`);
  const count = (n, pred) => M.waveSchedule(n, M.newSave()).filter(pred).length;
  const swarmWave = [...Array(400).keys()].map(i => i + 40).find(n => M.waveTheme(n)?.id === 'enjambre');
  assert.ok(count(swarmWave, e => ['moth', 'roller', 'swarmer'].includes(e.type)) > count(swarmWave - 4, e => ['moth', 'roller', 'swarmer'].includes(e.type)));
  const loot = [...Array(400).keys()].map(i => i + 35).find(n => M.waveTheme(n)?.id === 'chatarra'), sv = M.newSave(); sv.wave = loot - 1;
  assert.equal(M.killScrap('brute', loot, sv), 2 * M.killScrap('brute', loot, { ...sv, mission: 'vega' }) / 1, 'scrap rain doubles the loot');
  // Robots: they can heal themselves and be rebuilt (cheaper with each level), and they level up with Ingeniería too.
  assert.equal(M.robotRegen({}), 0); assert.ok(M.robotRegen({ autorreparacion: 5 }) > 0.015 && M.robotRegen({ autorreparacion: 500 }) <= 0.04);
  assert.equal(M.rebuildK({}), 1); assert.ok(M.rebuildK({ reconstruccion: 1 }) === 0.6 && M.rebuildK({ reconstruccion: 10 }) < 0.15);
  assert.equal(M.robotMaxLevel(5, { ingenieria: 10 }), M.robotMaxLevel(5) + 20);
  assert.ok(M.robotStats('soldier', { actuadores: 10, sincronia: 10 }).dmg > M.robotStats('soldier', {}).dmg);
});

test('hatches and barricades: no fixed ceiling, saves are never cut down, and they count in the simulator', () => {
  const s = M.newSave(); assert.equal(M.hatchMax(s), 20);
  s.wave = 100; s.research.ingenieria = 10; assert.equal(M.hatchMax(s), 60, 'grows with the wave and with Ingeniería');
  assert.equal(M.hatchInvested(1), 0); assert.equal(M.hatchInvested(3), M.hatchUpgradeCost(1) + M.hatchUpgradeCost(2));
  const saved = M.normaliseSave({ ...M.newSave(), wave: 5, hatches: { 'hangar-s': { lvl: 150, hp: 1 } } });
  assert.equal(saved.hatches['hangar-s'].lvl, 150, 'a reinforced hatch is never lowered');
  // Without hatches or barricades a top player does clearly worse late in the game, but they are not mandatory.
  const all = simulateRun(OPTIMAL, {}, { cap: 600, noWall: true }), none = simulateRun({ ...OPTIMAL, only: ['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket', 'beacon', 'amplifier', 'shield', 'medbay', 'soldier', 'sniper', 'swarm', 'bastion', 'titan', 'halcon', 'mechanic'] }, {}, { cap: 600, noWall: true });
  let a = 0, b = 0; for (let n = 300; n < 600; n++) { a += Math.log(all.ratio[n]); b += Math.log(none.ratio[n]); }
  const k = Math.exp((b - a) / 300); assert.ok(k < 0.97 && k > 0.4, `passive defence helps (${k.toFixed(2)})`);
});

test('mechanics repair a share of the life (capped per target), hatches grow ×1.6, missions are mini-games with a clear reward', () => {
  assert.ok(M.mechanicRate(1) > 0.01 && M.mechanicRate(100) < 0.045 && M.mechanicRate(10, 'veloz') > 1.9 * M.mechanicRate(10));
  assert.ok(M.MECH_CAP <= 0.05);
  assert.equal(M.hatchHp(2) / M.hatchHp(1), 1.6); assert.equal(M.hatchUpgradeCost(2) / M.hatchUpgradeCost(1), 1.75);
  const s = M.newSave(); s.wave = 65;
  const g = M.missionPlan('vega', 66, s), a = M.missionPlan('kepler', 66, s);
  assert.equal(g.kind, 'guarnicion'); assert.equal(a.kind, 'aguante'); assert.ok(a.secs >= 60 && a.secs <= 120);
  assert.ok(g.garrison.length && g.budget > 0 && g.min.scrap < g.base.scrap && g.max.scrap > g.base.scrap);
  assert.equal(M.missionPay(g, { won: false, coreFrac: 1 }), 0); assert.ok(Math.abs(M.missionPay(g, { won: true, coreFrac: 1 }) - 1.3) < 1e-9); assert.ok(Math.abs(M.missionPay(g, { won: true, coreFrac: 0 }) - 0.6) < 1e-9);
  assert.equal(M.missionPay(a, { held: 0.2 }), 0); assert.equal(M.missionPay(a, { held: 0.5 }), 0.5); assert.equal(M.missionPay(a, { held: 1 }), 1.3);
});

test('veterancy is counted in waves and the Vítreos hit turrets harder as they grow', () => {
  const s = M.newSave(); s.wave = 299;
  assert.equal(M.veteranWaves(s), 0); assert.equal(M.effWave(s), 300);
  s.perks = { veterano: 10 }; assert.equal(M.veteranWaves(s), 16); assert.equal(M.effWave(s), 284);
  s.perks = { veterano: 30 }; assert.ok(M.veteranWaves(s) >= 26 && M.veteranWaves(s) <= 29);
  s.mission = 'vega'; assert.equal(M.veteranWaves(s), 0, 'other stations do not know you'); delete s.mission;
  { const v = { ...s, legacy: 300 }, full = M.veteranFull(v); assert.equal(M.effWave(v, 250), 250 - full); assert.equal(M.effWave(v, 300), 300 - full, 'whole up to the record'); assert.equal(M.effWave(v, 320), 330 - full, 'and worn off wave by wave past it'); assert.equal(M.effWave(v, 300 + 2 * full), 300 + 2 * full); }
  const plain = M.newSave(); plain.wave = 299;
  assert.ok(M.waveReward(300, s).scrap < M.waveReward(300, plain).scrap, 'the loot is that of the earlier wave too');
  assert.equal(M.breakK(50), 1); assert.ok(M.breakK(300) > 10 && M.breakK(1000) > M.breakK(500) * 100, 'turrets of a good player still break late in the game');
  assert.ok(M.MIRROR_BACK > 0 && M.MIRROR_BACK <= 0.05, 'mirrors hurt, but a single hit never erases a turret');
  // Explosives replace ballistics in explosive turrets instead of stacking on top.
  const r = { balistica: 10, explosivos: 0 }; assert.equal(M.structureStats('mortar', 1, r).dmg, M.structureStats('mortar', 1, {}).dmg);
  assert.ok(M.structureStats('pulse', 1, r).dmg > M.structureStats('pulse', 1, {}).dmg);
});

test('lab levels open research lines and the toolbar shows the future little by little', () => {
  assert.equal(M.researchCap('laser', 3, 40), 0, 'the laser needs lab 4');
  assert.equal(M.researchCap('laser', 4, 40), 1);
  assert.ok(M.labUnlocks(1).includes('lanzallamas') && M.labUnlocks(4).includes('laser'));
  for (const id of Object.keys(M.RESEARCH)) assert.ok(M.researchLab(id) >= 1 && M.researchLab(id) <= M.MODULE_MAX, id);
  const save = M.newSave();
  save.wave = 10; assert.equal(M.moduleVisible(save, 'radio'), false, 'the radio tower is not announced at wave 11');
  save.wave = 24; assert.equal(M.moduleVisible(save, 'radio'), true, 'it shows up from wave 25');
  assert.ok(M.horizon(1) >= 11 && M.horizon(25) === 100);
});

test('moving costs a little and buying at a level costs the same as upgrading', () => {
  assert.equal(M.buyCost('pulse', 1), M.STRUCTURES.pulse.cost);
  assert.equal(M.buyCost('pulse', 6), M.invested('pulse', 6));
  const c = M.moveCost('pulse', 6);
  assert.ok(c > 0 && c < M.invested('pulse', 6) * 0.15);
  assert.equal(M.moveCost('lamp', 1), 0);
});

test('robots level up, specialise and keep their patrol zone across saves', () => {
  const save = M.newSave(); save.modules.taller = 2; save.wave = 20;
  const a = M.robotStats('soldier', {}, save, 1), b = M.robotStats('soldier', {}, save, 5), c = M.robotStats('soldier', {}, save, 5, 'asalto');
  assert.ok(b.dmg > a.dmg * 3 && b.hp > a.hp * 2.5 && b.speed > a.speed);
  assert.ok(c.rate > b.rate * 1.9);
  assert.ok(M.robotInvested('soldier', 5, 'asalto') > M.robotInvested('soldier', 5));
  const s = M.normaliseSave({ ...save, robots: [{ type: 'soldier', x: 0, z: 3, mode: 'patrol', zone: 'hangar', hp: 1, lvl: 6, spec: 'asalto' }, { type: 'sniper', lvl: 99, spec: 'nope', mode: 'patrol', zone: 'nowhere' }] });
  assert.deepEqual(s.robots.map(r => [r.lvl, r.spec, r.mode, r.zone]), [[6, 'asalto', 'patrol', 'hangar'], [M.robotMaxLevel(2), null, 'follow', null]]);
});

test('god mode is only offered to CesarVapor; everyone sees the ranking', async () => {
  const { env } = database();
  const santi = { id: 'u2', username: 'Supersanti86' }, cesar = { id: 'u1', username: 'CesarVapor' };
  assert.equal((await (await call(env, santi)).json()).god, false);
  assert.equal((await (await call(env, cesar)).json()).god, true);
  assert.ok(!accessForUser(santi).capabilities.includes('deriva:god'));
  const a = M.newSave(); a.wave = 40; a.best = 55; a.stats.kills = 900;
  { const h = M.AREAS.hangar, x = h.x0 + 2, z = h.z0 + 2; a.structures = [{ type: 'pulse', x, z, lvl: 1, hp: 1 }, { type: 'wall', x: x + 1, z, lvl: 1, hp: 1 }, { type: 'wall', x: x + 2, z, lvl: 1, hp: 1 }]; }
  const b = M.newSave(); b.wave = 12; b.best = 12; b.stats.god = 1;
  await call(env, santi, { version: 0, save: a }); await call(env, cesar, { version: 0, save: b });
  const rank = (user) => ranking({ env, data: { session: user ? { user, csrfToken: 'csrf' } : null }, request: new Request('https://example.test/control/api/deriva/ranking') });
  assert.equal((await rank(null)).status, 401);
  const r = await (await rank(santi)).json();
  assert.deepEqual(r.players.map(p => [p.name, p.best, p.you]), [['Supersanti86', 55, true], ['CesarVapor', 12, false]]);
  assert.ok(r.players.every(p => !('god' in p)), 'nobody can tell who uses god mode');
  assert.deepEqual([r.players[0].turrets, r.players[0].walls], [1, 2], 'barricades are not counted as turrets');
  assert.ok(!('state_json' in r.players[0]) && !('research' in r.players[0]), 'only game numbers leave the server');
});

test('relics arrive every 10 waves forever and never go away', () => {
  assert.equal(M.relicAt(9), null); assert.equal(M.relicAt(10).id, 'filo'); assert.equal(M.relicAt(110).tier, 2);
  const marks = M.milestones();
  for (let w = 10; w <= 1000; w += 10) assert.ok(marks.includes(w) && M.unlocksAt(w).some(x => x.startsWith('Reliquia')), `relic at ${w}`);
  const save = M.newSave(); assert.equal(M.relicK(save, 'turretDmg'), 1);
  save.best = 9; assert.equal(M.relicCount(save), 1); assert.ok(M.relicK(save, 'turretDmg') > 1);
  save.best = 1999; assert.ok(M.relicK(save, 'cool') >= 0.5);
  assert.ok(M.structureStats('pulse', 1, {}, save).dmg > M.structureStats('pulse', 1, {}, M.newSave()).dmg);
});

test('turret and robot records and robot names survive saving', () => {
  const save = M.newSave(); save.modules.taller = 1;
  const s = M.normaliseSave({ ...save, structures: [{ type: 'pulse', x: -15, z: 0, lvl: 2, hp: 1, dmg: 1234.7, kills: 9 }, { type: 'pulse', x: -15, z: 2, lvl: 1, hp: 1 }],
    robots: [{ type: 'soldier', name: '  <b>Rambo</b>  ', dmg: 50, kills: 2 }, { type: 'mechanic', name: 42 }] });
  assert.deepEqual(s.structures.map(x => [x.dmg, x.kills]), [[1234, 9], [undefined, undefined]]);
  assert.deepEqual(s.robots.map(r => [r.name, r.dmg, r.kills]), [['bRambo/b', 50, 2], [undefined, undefined, undefined]]);
  const again = M.normaliseSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(again.structures, s.structures); assert.deepEqual(again.robots, s.robots);
});

test('the record carries a new run: huge momentum early, gone near the record, and a head start', () => {
  const s = M.newSave(); s.best = 300;
  s.wave = 0; const early = M.momentum(s); assert.ok(early.dmg > 1e6 && early.loot > 1 && early.loot <= 1.3, 'early waves are a walk, and the loot boost stays small so nothing snowballs');
  s.wave = 200; assert.ok(M.momentum(s).dmg > 10);
  s.wave = 290; assert.equal(M.momentum(s).dmg, 1, 'near the record it is a real fight again');
  s.wave = 400; assert.equal(M.momentum(s).dmg, 1);
  s.wave = 0; s.mission = 'vega'; assert.equal(M.momentum(s).dmg, 1, 'missions are not affected'); delete s.mission;
  const fresh = M.newSave(); assert.equal(M.momentum(fresh).dmg, 1);
  s.wave = 50; assert.ok(M.structureStats('pulse', 1, {}, s).dmg > M.structureStats('pulse', 1, {}, { ...s, best: 0 }).dmg * 100);
});

test('falling: back to the last boss (or 25 waves) with the whole station repaired, the insurance, a trophy to change and a pact', async () => {
  const s = M.newSave(); s.wave = 331; s.best = 331; s.scrap = 1000; s.shards = 50; s.reactor = 30; s.modules = { lab: 9, taller: 7, refineria: 3 }; s.machines = { lab: 0, taller: 0.4 }; s.research = { balistica: 40, mortero: 1 };
  s.structures = [{ type: 'pulse', x: 2, z: 3, lvl: 10, hp: 0 }, { type: 'wall', x: 3, z: 3, lvl: 4, hp: 0.3 }]; s.robots = [{ type: 'soldier', lvl: 5, hp: 0.2 }]; s.hatches = { 'hangar-s': { lvl: 3, hp: 0 } }; s.lost = true; s.tries = { wave: 332, count: 2 }; s.trophies = { colosorey: ['puno'] }; s.eaten = [1, 2];
  assert.deepEqual([331, 349, 300, 301, 40, 12].map(M.fallWave), [306, 324, 300, 300, 15, 0]);
  const k = M.fallSave(s, 'vidrio'), n = M.normaliseSave(k);
  assert.equal(n.wave, 306); assert.equal(n.legacy, 331); assert.ok(!n.lost && !n.tries && !n.eaten); assert.equal(n.scrap, 1000 + M.rescueScrap(s)); assert.equal(n.shards, 50); assert.equal(n.reactor, 30); assert.deepEqual(n.research, s.research);
  assert.deepEqual([...n.structures.map(x => x.hp), n.robots[0].hp, n.hatches['hangar-s'].hp, n.machines.lab], [1, 1, 1, 1, 1], 'everything repaired'); assert.equal(n.structures.length, 2);
  assert.equal(n.reforge, 1); assert.deepEqual(n.trophies, { colosorey: ['puno'] }); assert.deepEqual(n.pact, { id: 'vidrio', at: 306, goal: 350 }); assert.equal(M.freeSellLeft(n), M.FREE_SELL_WAVES); assert.equal(s.wave, 331, 'the old save is not touched'); { const on = M.fallSave({ ...s, lost: false }); assert.equal(on.scrap, 1000, 'going back on purpose pays nothing'); assert.ok(!on.reforge); }
  assert.ok(M.veteranWaves(n) > M.veteranWaves({ ...n, legacy: 0, perks: {} }), 'the record helps on the way back');
  // Each fall takes a good player further, a bit at a time.
  const { simulateCareer, profile } = await import('../tools/deriva-sim/sim.mjs');
  const w = simulateCareer(profile(0.93), 6).walls, gains = w.slice(1).map((x, i) => x - w[i]);
  assert.ok(w[0] >= 200 && w[0] <= 340, `walls around 300 the first time (${w.join(' → ')})`);
  assert.ok(gains.every(g => g >= -30 && g <= 130) && w.at(-1) - w[0] >= 25, `falling is progress, never hundreds at once (${w.join(' → ')})`);
});

test('trophies: one of three for each boss your record has gone past, also for who was already far along; they can be changed', () => {
  const ids = [...M.SETPIECES.map(x => x.id), M.SOLO.id]; assert.deepEqual(Object.keys(M.TROPHIES).sort(), [...ids].sort());
  for (const [b, l] of Object.entries(M.TROPHIES)) { assert.equal(l.length, 3, b); for (const t of l) assert.ok(t.name && t.text.length > 20 && t.icon, `${b}:${t.id}`); for (const t of l) for (const k of Object.keys(t.mods || {})) assert.ok(M.MOD_KEYS.includes(k), k); }
  const old = { ...M.newSave(), wave: 291, best: 291 }; delete old.powV; delete old.trophies; const s = M.normaliseSave(old);
  assert.deepEqual(M.trophiesPending(s).map(x => x.boss), ['colosorey', 'madre', 'garra', 'tirano', 'tragamundos']); assert.equal(s.sealFree, 2, 'two free seals for a record of 291');
  assert.ok(M.takeTrophy(s, 'colosorey', 'piel') && !M.takeTrophy(s, 'colosorey', 'puno') && !M.takeTrophy(s, 'leviatan', 'canon'));
  assert.equal(M.trophiesPending(s).length, 4); assert.ok(M.hasPower(s, 'colosorey:piel') && M.structureStats('wall', 5, {}, s).hp > M.structureStats('wall', 5, {}, { ...s, trophies: {} }).hp * 1.5);
  assert.ok(!M.swapTrophy(s, 'colosorey', 'piel', 'puno')); s.reforge = 1; assert.ok(M.swapTrophy(s, 'colosorey', 'piel', 'puno') && !s.reforge && M.hasPower(s, 'colosorey:puno'));
  const back = M.normaliseSave(JSON.parse(JSON.stringify(s))); assert.deepEqual(back.trophies, s.trophies); assert.equal(back.sealFree, 2);
  assert.deepEqual(M.normaliseSave({ ...s, best: 40, wave: 40, trophies: { leviatan: ['canon'], colosorey: ['puno'] } }).trophies, {}, 'never for a boss you have not beaten');
  assert.equal(M.trophySlots({ best: 50 + M.MILESTONE_CYCLE }).filter(x => x.boss === 'colosorey').length, 2, 'when it comes back, a second one');
});

test('pacts: one at a time, near the record, kept to a boss they leave their seal for ever', () => {
  for (const [id, p] of Object.entries(M.PACTS)) { assert.ok(p.name && p.curse && p.boon && p.seal.text && p.skulls >= 1 && p.skulls <= 3, id); for (const k of [...Object.keys(p.mods), ...Object.keys(p.seal.mods || {})]) assert.ok(M.MOD_KEYS.includes(k), `${id} ${k}`); }
  const s = M.newSave(); s.wave = 40; s.best = 40; assert.ok(M.pactBlock(s)); s.wave = s.best = 288; assert.equal(M.pactBlock(s), '');
  const offers = M.pactOffers(s); assert.equal(new Set(offers).size, 3); assert.deepEqual(offers.map(id => M.PACTS[id].skulls), [1, 2, 3]); assert.deepEqual(M.pactOffers(s), offers, 'the same until you sign');
  const dmg = M.structureStats('pulse', 5, {}, s).dmg; assert.ok(M.signPact(s, 'vidrio') && !M.signPact(s, 'noche')); assert.equal(s.pact.goal, 300); assert.ok(M.structureStats('pulse', 5, {}, s).dmg > dmg * 1.8 && M.structureStats('pulse', 5, {}, { ...s, mission: 'vega' }).dmg < dmg * 1.1, 'not in missions');
  s.wave = 299; assert.equal(M.settlePact(s), null); s.wave = 300; const scrap = s.scrap, won = M.settlePact(s); assert.ok(won.pay > 0 && s.scrap === scrap + won.pay && !s.pact && s.seals.vidrio === 1); assert.ok(M.structureStats('pulse', 5, {}, s).dmg > dmg);
  s.best = 300; M.signPact(s, 'noche'); M.breakPact(s); assert.equal(s.pactLock, 350); assert.ok(M.pactBlock(s)); assert.deepEqual(M.normaliseSave(JSON.parse(JSON.stringify(s))).pactLock, 350);
  assert.ok(M.pactBlock({ ...s, pactLock: 0, wave: 60, best: 300 }), 'no farming seals on old waves'); s.sealFree = 1; assert.ok(M.takeSeal(s, 'marea') && !M.takeSeal(s, 'marea'));
  assert.ok(M.waveSchedule(120, { ...s, pact: { id: 'marea', at: 110, goal: 150 } }).length > M.waveSchedule(120, { ...s, pact: null }).length * 1.4);
});

test('late wrecks dock by themselves, with their own breaches, reachable and without covering anything', () => {
  const at = w => M.normaliseSave({ ...M.newSave(), wave: w, best: w, modules: { taller: 1, lab: 1, refineria: 1, radio: 1 } });
  assert.deepEqual([419, 469, 518, 519, 619, 719, 819].map(w => Object.keys(at(w).modules).length), [5, 6, 6, 7, 8, 9, 10]); const s = at(900), areas = M.builtAreas(s), seen = new Map();
  for (const a of areas) { const A = M.AREAS[a]; for (let x = A.x0; x <= A.x1; x++) for (let z = A.z0; z <= A.z1; z++) { assert.ok(!seen.has(`${x},${z}`), `${a} over ${seen.get(`${x},${z}`)}`); assert.ok(Math.abs(x) < M.GRID && Math.abs(z) < M.GRID - 2); seen.set(`${x},${z}`, a); } }
  for (const h of M.activeHatches(s)) for (let q = 0; q < 7; q++) assert.ok(!seen.has(`${h.tiles[1][0] + h.nx * q},${h.tiles[1][1] + h.nz * q}`), `${h.id} has room to come in`);
  const field = M.costField(M.floorTiles(areas)); for (const h of M.activeHatches(s)) assert.ok(field.has(M.tileKey(h.tiles[0][0] - h.nx, h.tiles[0][1] - h.nz)), `${h.id} leads to the reactor`);
  assert.ok(M.activeHatches(s).length > M.activeHatches({ ...s, modules: { taller: 1, lab: 1, refineria: 1, radio: 1 } }).length + 2, 'more to defend');
  for (let n = 215; n < 1400; n += 20) { const d = M.detachFor(n, s); if (d) assert.ok(!Object.keys(s.modules).some(o => M.MODULES[o].needs === d.module), 'what breaks away carries nobody else'); }
  assert.ok(M.powK({ ...s, trophies: {}, modules: { ...s.modules, arsenal: 30 } }, 'turretDmg') < 1.31 && M.cryptK({ ...s, modules: { cripta: 99 } }) >= 0.78); assert.equal(M.powK({ ...s, machines: { ...s.machines, arsenal: 0 } }, 'turretDmg'), 1, 'wrecked, it gives nothing');
});

test('leaders: a few of each wave carry a share of its life in one body and say what they do', () => {
  const s = M.newSave(); s.modules = { taller: 1, lab: 1, refineria: 1 }; let withLeads = 0;
  for (let n = M.LEAD_FROM; n < 300; n += 7) { const w = M.waveSchedule(n, s), l = w.filter(e => e.lead); if (n % 50 === 0) { assert.equal(l.length, 0); continue; } if (l.length) withLeads++; assert.ok(l.length <= 6); for (const e of l) assert.ok(M.leadTag(M.ENEMIES[e.type]) && !M.ENEMIES[e.type].boss); const life = M.waveLife(w, n), share = M.waveLife(l, n) / life; assert.ok(share < 0.45, `${n}: ${share}`); }
  assert.ok(withLeads > 25);
});

test('a wave can be retried once; the attempt count and a lost run survive saving', () => {
  const s = M.newSave(); s.wave = 40; s.tries = { wave: 41, count: 1 };
  assert.deepEqual(M.normaliseSave(s).tries, { wave: 41, count: 1 });
  assert.equal(M.normaliseSave({ ...s, tries: { wave: 12, count: 2 } }).tries, undefined, 'tries of another wave are dropped');
  assert.equal(M.normaliseSave({ ...s, tries: { wave: 41, count: 99 } }).tries.count, M.MAX_TRIES);
  assert.equal(M.normaliseSave({ ...s, lost: true }).lost, true);
  assert.equal(M.normaliseSave({ ...s, lost: 'yes' }).lost, undefined);
  assert.ok(M.coreRepairCost(s, 0) < M.waveReward(41, s).scrap * 2, 'repairing the reactor costs less than two wave rewards');
});

test('counter-enemies: robot hunters, turret sappers and lancers that outrange basic turrets', () => {
  assert.ok(M.ENEMIES.hunter.robothunter && M.ENEMIES.hunter.from <= 15);
  assert.ok(M.ENEMIES.sapper.sapper && M.ENEMIES.sapper.from <= 20);
  assert.ok(M.ENEMIES.lancer.range > M.structureStats('pulse', 1).range + 1, 'lancers shoot from beyond a basic pulse turret');
  const types = new Set(); for (let n = 22; n <= 40; n++) for (const e of M.waveSchedule(n, M.newSave())) types.add(e.type);
  for (const t of ['hunter', 'sapper', 'lancer']) assert.ok(types.has(t), `${t} shows up in waves 22-40`);
  assert.ok(M.hpScale(40) / M.hpScale(1) > 1.8 * Math.pow(1.07, 14) * Math.pow(1.1, 25), 'enemies get much tougher by wave 40, on top of the per-wave growth');
});

test('meteors cut corridors with rubble that blocks building and survives saving; portals unlock at 30', () => {
  assert.equal(M.meteorsFor(29), 0); assert.equal(M.meteorsFor(30), 1); assert.equal(M.meteorsFor(31), 0); assert.ok(M.meteorsFor(500) >= 3);
  const s = M.newSave(); s.wave = 40; s.modules = { taller: 1 };
  const [x, z] = M.rubbleTiles('wcor')[2];
  assert.ok(M.canPlace(s, x, z, 'pulse'));
  const cut = M.normaliseSave({ ...s, rubble: ['wcor', 'wcor', 'scor', 'nope'], structures: [{ type: 'pulse', x, z, lvl: 3, hp: 1 }] });
  assert.deepEqual(cut.rubble, ['wcor'], 'only built corridors, once');
  assert.deepEqual([cut.structures.length, cut.structures[0].lvl, cut.structures[0].hp], [1, 3, 0], 'a turret under the rubble stays, broken, with its level');
  assert.equal(cut.scrap, s.scrap);
  assert.ok(!M.canPlace(cut, x, z, 'pulse'), 'nothing is built on rubble');
  assert.equal(M.RESEARCH.portales.wave, 30); assert.equal(M.STRUCTURES.portal.research, 'portales');
  const mixed = M.waveSchedule(80, M.newSave());
  assert.ok(mixed.some(e => e.mutation === 'turretproof') && mixed.some(e => e.mutation === 'botproof'), 'from wave 80 every wave mixes turret-proof and robot-proof Vítreos');
});

test('late game: lethal specialists, three new bosses and achievements for deep waves', () => {
  for (const [t, from] of [['parasite', 60], ['disruptor', 80], ['devourer', 120], ['mirror', 150], ['shredder', 250]]) assert.equal(M.ENEMIES[t].from, from, t);
  for (const b of ['tyrant', 'architect', 'void']) { assert.ok(M.ENEMIES[b].boss && M.BOSS_ORDER.includes(b), b); }
  const ids = M.ACHIEVEMENTS.map(a => a.id); assert.equal(new Set(ids).size, ids.length, 'achievement ids are unique');
  for (const id of ['tirano', 'arquitecta', 'vacio', 'jefes1000', 'intocable200', 'puro', 'salto40', 'oleada5000', 'diezmillones']) assert.ok(ids.includes(id), id);
});

test('robots: a low cap (the strongest stay, the rest come back as scrap) and no growth with the waves', () => {
  const s = M.newSave(); s.modules = { taller: 4 }; s.wave = 80;
  assert.equal(M.robotCap(s), 4); assert.equal(M.robotCap({ modules: { taller: 16 } }), 10); assert.equal(M.robotCap({ modules: { taller: 16 }, research: { hangarrobots: 3 } }), 16); assert.equal(M.robotCap({ modules: { taller: 99 }, research: { hangarrobots: 9 } }), 2 + 49 + 18, 'no absolute ceiling on robots'); assert.equal(M.robotCap({ modules: {} }), 0);
  const robots = Array.from({ length: 8 }, (_, i) => ({ type: 'soldier', lvl: i + 1, hp: 1 }));
  const out = M.normaliseSave({ ...s, robots });
  assert.deepEqual(out.robots.map(r => r.lvl).sort((a, b) => a - b), [5, 6, 7, 8], 'the four strongest stay');
  const refund = [1, 2, 3, 4].reduce((t, l) => t + M.robotInvested('soldier', l), 0);
  assert.equal(out.scrap, s.scrap + refund, 'the others are paid back');
  const early = M.robotStats('soldier', {}, { ...s, wave: 0 }, 5), late = M.robotStats('soldier', {}, { ...s, wave: 300 }, 5);
  assert.equal(late.dmg, early.dmg); assert.equal(late.hp, early.hp);
});

test('support towers: repair in an area and a tactical beacon, unlocked along the way', () => {
  assert.equal(M.RESEARCH.nanoreparacion.wave, 45); assert.equal(M.RESEARCH.balizas.wave, 70);
  const m1 = M.structureStats('medbay', 1), m20 = M.structureStats('medbay', 20);
  assert.ok(m1.heal === 0.045 && m20.heal > m1.heal && m20.heal <= 0.07, 'healing grows with levels, with a ceiling');
  const b1 = M.structureStats('beacon', 1), b50 = M.structureStats('beacon', 50);
  assert.ok(b1.rateBoost === 0.2 && b50.rateBoost <= 0.6 && b50.rangeBoost <= 2, 'the beacon helps, never doubles everything');
  assert.equal(M.structureStats('pulse', 5).heal, 0);
});

test('boardings by pirates and the Church, defences against them, and adaptation to one-sided defences', () => {
  assert.equal(M.boardingsFor(149).length, 0); assert.equal(M.boardingsFor(153)[0].faction, 'pirates'); assert.equal(M.boardingsFor(308)[0].faction, 'church');
  assert.ok(M.boardingsFor(163)[0].squad.includes('captain') && !M.boardingsFor(173)[0].squad.includes('captain'), 'a captain every fourth pirate boarding');
  const walled = M.boardingsFor(153, { research: { mamparos: 5 } })[0].squad.filter(t => t === 'pirate').length;
  assert.ok(walled < M.boardingsFor(153)[0].squad.filter(t => t === 'pirate').length && walled >= 2, 'bulkheads keep boarders out');
  for (const t of ['pirate', 'raider', 'captain', 'zealot', 'acolyte', 'inquisitor']) { assert.ok(M.ENEMIES[t].human && M.ENEMIES[t].weight === 0, t); }
  for (let n = 1; n < 400; n += 7) for (const e of M.waveSchedule(n, M.newSave())) assert.ok(!M.ENEMIES[e.type].human, 'humans only come by boarding');
  assert.equal(M.adaptation(20, 900, 100), null, 'no adaptation before wave 30');
  assert.deepEqual(M.adaptation(40, 900, 100), { wave: 41, turret: M.ADAPT_K });
  assert.deepEqual(M.adaptation(40, 100, 900), { wave: 41, robot: M.ADAPT_K });
  assert.equal(M.adaptation(40, 500, 500), null, 'a mixed defence is never punished');
  const s = M.newSave(); s.wave = 40; assert.deepEqual(M.normaliseSave({ ...s, adapt: { wave: 41, turret: 0.6 } }).adapt, { wave: 41, turret: 0.6 });
  assert.equal(M.normaliseSave({ ...s, adapt: { wave: 12, turret: 0.6 } }).adapt, undefined);
});

test('frigates: cargo, price fair to both sides, reward from what they broke', () => {
  assert.equal(M.normaliseFrigate({ hull: 3 }), null, 'a frigate needs some cargo');
  assert.deepEqual(M.normaliseFrigate({ bombs: 999, nope: 4, emp: -2 }), { bombs: M.CARGO.bombs.max });
  const f = { bombs: 3, raiders: 2 };
  assert.ok(M.frigateCost(f, 100) > M.frigateCost(f, 50), 'the price follows the economy of the wave it hits');
  assert.ok(M.frigateEffects({ bombs: 12 }, 100).bombs.dmg > 50 * M.frigateEffects({ bombs: 1 }, 100).bombs.dmg, 'paying a lot makes it very heavy');
  assert.ok(M.frigateEffects(f, 200).bombs.dmg > M.frigateEffects(f, 100).bombs.dmg, 'the punch follows the target wave');
  assert.equal(M.raidReward(1000, { shotDown: true, lost: true }), 0);
  assert.equal(M.raidReward(1000, { lost: true, destroyed: 20 }), 1500, 'capped at 1.5x');
  assert.ok(M.raidReward(1000, { destroyed: 3 }) > 0 && M.raidReward(1000, { destroyed: 3 }) < 1000);
  assert.equal(M.raidReward(1000, { lost: true, destroyed: 20, stolen: 900 }), 2400, 'a lost wave also pays what was looted');
  assert.equal(M.raidReward(1000, { lost: true, stolen: 1e9 }), 4000, 'looting is capped at 3x the price');
  assert.deepEqual(M.raidLoot(1000, 10000, 500), { scrap: 2000, shards: 75 }); assert.equal(M.raidLoot(100, 1e9, 0).scrap, 300);
  assert.equal(M.RAID_PER_WAVE, 1);
  assert.ok(M.frigateArrives({ tries: { wave: 50, count: 1 } }, 50) && !M.frigateArrives({ tries: { wave: 50, count: 2 } }, 50), 'the retry is frigate-free');
});

test('frigate API: send within the window, the target resolves it, the sender claims; expired ones pay back', async () => {
  const { env } = database();
  const santi = { id: 'u2', username: 'Supersanti86' }, cesar = { id: 'u1', username: 'CesarVapor' };
  const a = M.newSave(); a.wave = 60; a.best = 60; const b = M.newSave(); b.wave = 30; b.best = 30;
  await call(env, cesar, { version: 0, save: a }); await call(env, santi, { version: 0, save: b });
  const raid = (user, body) => raidsApi({ env, data: { session: { user, csrfToken: 'csrf' } }, request: new Request('https://example.test/control/api/deriva/raids', body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'csrf' }, body: JSON.stringify(body) } : {}) });
  let r = await (await raid(cesar)).json();
  assert.deepEqual(r.targets.map(t => [t.name, t.window.min, t.window.max]), [['Supersanti86', 33, 61]]);
  assert.equal((await raid(santi, { action: 'send', to: 'CesarVapor', wave: 70, frigate: { bombs: 1 } })).status, 400, 'a record under 40 cannot send');
  assert.equal((await raid(cesar, { action: 'send', to: 'Supersanti86', wave: 32, frigate: { bombs: 1 } })).status, 400, 'too soon');
  assert.equal((await raid(cesar, { action: 'send', to: 'Supersanti86', wave: 40, frigate: { hull: 2 } })).status, 400, 'empty frigate');
  const sent = await (await raid(cesar, { action: 'send', to: 'Supersanti86', wave: 40, frigate: { bombs: 2, raiders: 1 } })).json();
  assert.ok(sent.ok && sent.cost === M.frigateCost({ bombs: 2, raiders: 1 }, 40));
  assert.equal((await raid(cesar, { action: 'send', to: 'Supersanti86', wave: 40, frigate: { emp: 1 } })).status, 400, 'one frigate per wave');
  r = await (await raid(santi)).json(); assert.equal(r.incoming.length, 1); assert.equal(r.incoming[0].from, 'CesarVapor');
  const id = r.incoming[0].id;
  assert.equal((await raid(cesar, { action: 'resolve', id, result: { lost: true } })).status, 404, 'only the target resolves');
  assert.ok((await (await raid(santi, { action: 'resolve', id, result: { lost: true, destroyed: 4 } })).json()).ok);
  const claim = await (await raid(cesar, { action: 'claim', id })).json();
  assert.equal(claim.reward, M.raidReward(sent.cost, { lost: true, destroyed: 4 }));
  assert.equal((await raid(cesar, { action: 'claim', id })).status, 404, 'claimed once');
  // Two clicks at once: only one of them is paid.
  await raid(cesar, { action: 'send', to: 'Supersanti86', wave: 41, frigate: { bombs: 1 } });
  const id2 = (await (await raid(santi)).json()).incoming.find(x => x.wave === 41).id;
  await raid(santi, { action: 'resolve', id: id2, result: { shotDown: true } });
  const both = await Promise.all([raid(cesar, { action: 'claim', id: id2 }), raid(cesar, { action: 'claim', id: id2 })]);
  assert.equal(both.filter(x => x.status === 200).length, 1, 'a double click pays once');
  // A frigate to a wave the target already passed comes back at 80 %.
  await raid(cesar, { action: 'send', to: 'Supersanti86', wave: 35, frigate: { emp: 1 } });
  const later = M.normaliseSave(b); later.wave = 50; await call(env, santi, { version: 1, save: later });
  r = await (await raid(cesar)).json();
  const exp = r.outgoing.find(x => x.wave === 35); assert.equal(exp.status, 'expired'); assert.equal(exp.reward, Math.round(exp.cost * 0.8));
});

test('facilities: researched in the lab late, they pay in proportion to the wave and never take anything away', () => {
  const s = M.newSave(); s.wave = 129; s.best = 129; s.modules = { taller: 6, lab: 11, refineria: 6 };
  for (const id of ['minero', 'prensa']) assert.equal(M.facilityOn(s, id), false, `${id} needs its research`);
  assert.ok(M.facilityOn(s, 'oxigeno'), 'the air purifier comes with the lab'); assert.equal(M.gardenShards(130, s), 0, 'its garden needs Hidroponía');
  assert.ok(M.OXYGEN_SECS >= 60 && M.SUFFOCATE <= 0.02, 'losing the air hurts, slowly');
  for (const id of ['hidroponia', 'mineria', 'prensa', 'escuadrones']) assert.ok(M.RESEARCH[id].wave >= 100 && M.RESEARCH[id].lab >= 8, `${id} comes late`);
  s.research = { hidroponia: 4, mineria: 4, prensa: 3 };
  assert.ok(M.facilityOn(s, 'oxigeno') && M.facilityOn(s, 'minero') && M.facilityOn(s, 'prensa') && !M.facilityOn(s, 'pista'));
  const r = M.waveReward(130, s);
  assert.ok(M.gardenShards(130, s) > 0.5 * r.shards && M.gardenShards(130, s) < 2 * r.shards, 'the garden is strong, not broken');
  assert.ok(M.miningScrap(130, s) > 0.2 * r.scrap && M.miningScrap(130, s) < r.scrap);
  assert.equal(M.salvageK({ research: { prensa: 200 } }), 0.7);
  // The comms tower is priced on your economy (no more 150 000 at wave 112 with tens of millions).
  assert.ok(M.dockCost('radio', s, 112) > 1e6 && M.dockCost('radio', M.newSave(), 1) === M.MODULES.radio.cost);
  const big = { ...s, modules: { ...s.modules, radio: 3 }, research: { escuadrones: 6 } };
  assert.ok(M.squadSize(big) > M.squadSize({ modules: { radio: 1 } }) && M.squadK(big) > M.squadK({ modules: { radio: 1 } }));
  assert.ok(M.squadSize({ modules: { radio: 1 } }) >= 4, 'a squad is a proper squad');
  assert.equal(M.ENEMIES.saboteur.from, 115);
  // Something built where a facility appears is moved next to it, never lost.
  s.structures = [{ type: 'pulse', x: 0, z: 28, lvl: 3 }, { type: 'flame', x: 1, z: 27, lvl: 2 }, { type: 'pulse', x: 0, z: 14, lvl: 5 }];
  const n = M.normaliseSave(s), foot = M.machineFootprint(n);
  assert.equal(n.structures.length, 3);
  for (const st of n.structures) assert.ok(!foot.has(M.tileKey(st.x, st.z)));
  assert.equal(M.canPlace(n, 1, 29), false); assert.equal(M.canPlace(n, 3, 31), true);
});

test('hordes: they grow up to 350 and then come few and tough, and the wave weighs the same in total', () => {
  const save = n => { const s = M.newSave(); s.wave = n - 1; s.modules = { taller: 5, lab: 5, refineria: 5 }; return s; };
  assert.ok(M.waveSchedule(60, save(60)).length < 500);
  for (const n of [366, 400, 700, 1500]) { const l = M.waveSchedule(n, save(n)); assert.ok(l.length < 900, `few and tough at ${n} (${l.length})`); assert.ok(l.every(e => !e.hk || e.hk > 0.5), 'each one whole or nearly'); }
  for (let n = 351; n <= 365; n++) assert.ok(M.horde(n) < M.horde(n - 1), 'fewer each wave');
  const per = n => M.waveLife(M.waveSchedule(n, save(n)), n) / M.hpScale(n); assert.ok(per(366) / per(345) > 0.7 && per(366) / per(345) < 1.4, 'the same weight as the hordes before');
  assert.equal(M.killWeight(300), 1); assert.ok(M.killWeight(400) > 5);
  assert.ok(M.waveSchedule(300, save(300)).length > 3000);
  // Each creature of a horde carries a share of the life, so the total stays where the curve put it.
  for (const n of [120, 300]) {
    const life = M.waveLife(M.waveSchedule(n, save(n)), n), plain = M.waveSchedule(n, save(n)).filter(e => !e.hk || e.hk === 1);
    assert.ok(life > 0 && plain.every(e => M.ENEMIES[e.type].boss), 'only bosses come whole');
    const raw = M.waveSchedule(n, save(n)).reduce((t, e) => t + M.ENEMIES[e.type].hp * (M.ENEMIES[e.type].boss ? 0 : 1), 0);
    assert.ok(raw / M.horde(n) < raw, 'weaker one by one');
  }
  // Missions keep their own size; the schedule is the same every time (cached, never shared by reference).
  const m = save(300); m.mission = 'vega'; assert.ok(M.waveSchedule(300, m).every(e => !e.hk));
  const a = M.waveSchedule(200, save(200)), b = M.waveSchedule(200, save(200)); a[0].type = 'x'; assert.notEqual(b[0].type, 'x');
});

test('rifle: fan, explosive, piercing, bouncing and charged shots, strong but bounded', () => {
  assert.deepEqual(M.rifle({ research: {} }), { rate: 1, spread: 0, sideK: 0.25, splash: 0, splashK: 0, pierce: 0, bounce: 0, chargeEvery: 0, chargeK: 1, dmgK: 1, scatter: 1, range: 0, speed: 1, twin: 0, chill: 0, burn: 0, frag: 0, sees: false, hidden: 1, crit: 0, critK: 1 });
  for (const id of ['gatillo', 'abanico', 'explosiva', 'perforante', 'rebote', 'cargado']) assert.ok(M.RESEARCH[id].wave >= 12, `${id} comes along the run`);
  const max = M.rifleK({ research: { gatillo: 500, abanico: 99, explosiva: 500, perforante: 99, rebote: 99, cargado: 99 } });
  assert.ok(max > 8 && max < 30, `bounded (${max})`);
  assert.equal(M.rifle({ research: { abanico: 1 } }).spread, 1);
});

test('late game: breakaways, evolved bosses, bounded family lines, barricade abilities and a marine who keeps up', () => {
  const s = M.newSave(); s.wave = 214; s.modules = { taller: 5, lab: 10, refineria: 5 };
  assert.equal(M.detachFor(199, s), null); assert.ok(M.detachFor(215, s)?.cut, 'a module tears off at 215');
  assert.equal(M.detachFor(215, { ...s, mission: 'vega' }), null);
  assert.equal(M.bossTier('colossus', 15), 0); assert.ok(M.bossTier('colossus', 500) >= 3 && M.bossTier('colossus', 5000) === 4);
  assert.match(M.bossTitle('colossus', 500), /V|IV/);
  assert.ok(M.familyK('laser', { fotonica: 999 }) <= 1 + M.FAMILY_MAX + 1e-9 && M.familyK('pulse', { fotonica: 999 }) === 1);
  const w = M.wallPerks({ research: { espinas: 999, electrica: 999, trampa: 999 } }); assert.ok(w.thorns <= 0.6 && w.zap <= 0.8 && w.boom <= 1.25);
  assert.equal(M.wallMaxLevel({ wave: 100, research: { muralla: 99 } }), M.maxLevel({ wave: 100, research: {} }) + 20);
  // The marine's life keeps pace with the Vítreos' damage; armour and leech are bounded.
  const hit = n => (30 * M.dmgScale(n)) / (140 * M.playerHpK({ wave: n - 1, research: {} }));
  assert.ok(hit(100) < 1 && hit(500) < 1, 'a plain hit never one-shots a fresh marine');
  assert.ok(M.marineArmor({ research: { coraza: 999 } }) >= 0.4 - 1e-9 && M.marineLeech({ research: { sifon: 999 } }) <= 0.03);
});

test('tutorial: only the first run, and it waits for each step', () => {
  const s = M.newSave();
  assert.equal(M.tutorialStep(s).id, 'build');
  s.structures = [{ type: 'pulse', x: 0, z: 8, lvl: 1 }, { type: 'pulse', x: 1, z: 8, lvl: 1 }];
  assert.equal(M.tutorialStep(s).id, 'go');
  assert.equal(M.tutorialStep({ ...s, best: 40 }), null, 'never for someone who has played');
  assert.equal(M.tutorialStep({ ...s, legacy: { best: 30 } }), null, 'never with legacy');
  assert.equal(M.tutorialStep({ ...s, tutOff: true }), null);
  const n = M.normaliseSave({ ...M.newSave(), tutOff: true, lastbb: { n: 12, won: true, secs: 50, core: 0.8, dmg: { turret: 100 }, coreBy: [['moth', 0.5]] }, zlast: { hurt: { hangar: 3 } } });
  assert.equal(n.tutOff, true); assert.equal(n.lastbb.n, 12); assert.deepEqual(n.zlast.hurt, { hangar: 3 });
});

test('news cards explain each new thing once, and old saves are not flooded', () => {
  const s = M.normaliseSave({});
  const first = M.newsFor(s);
  assert.ok(first.some(c => c.kind === 'enemy' && c.type === 'moth' && c.text && c.traits.length), 'the first creature has a card with its traits');
  s.known = first.flatMap(c => c.ids || [c.id]);
  assert.equal(M.newsFor(s).length, 0, 'a card once read does not come back');
  const later = M.normaliseSave({}); Object.assign(later, { wave: 24, modules: { lab: 3 }, seen: Object.keys(M.ENEMIES) });
  later.known = M.seedKnown(later);
  const cards = M.newsFor(later);
  assert.ok(!cards.some(c => c.kind === 'research'), 'research already there on the first load is not news');
  assert.ok(cards.some(c => c.kind === 'era') && cards.some(c => c.kind === 'hatch'), 'what starts at wave 25 is announced');
  assert.ok(M.enemyTraits(M.ENEMIES.stalker).some(t => t.label === 'Invisible'));
  assert.deepEqual(M.normaliseSave({ ...M.normaliseSave({}), known: ['enemy:moth', 'enemy:moth', 5] }).known, ['enemy:moth']);
});


test('the squeeze and the milestones: harder from 20, a boss every 50 waves, and a normal player never sees 750', async () => {
  assert.deepEqual(M.ramp(20), { hp: 1, dmg: 1 }, 'the first 20 waves are as they were'); assert.ok(M.ramp(80).hp > 1.1 && M.ramp(80).hp < 1.3);
  assert.ok(Math.abs(M.ramp(262).dmg - 55) < 1e-6 && Math.abs(M.ramp(284).hp - 9.8) < 1e-6 && Math.abs(M.ramp(300).hp - 10.6) < 1e-6, 'the knots measured on the engine with a real save');
  assert.ok(Math.abs(M.coreRampK(262) - Math.sqrt(M.ramp(262).dmg * M.edge(262).dmg)) < 1e-9, 'the reactor only feels the square root of the squeeze');
  assert.deepEqual(M.edge(30), { hp: 1, dmg: 1 }, 'nothing changes for somebody who starts'); assert.ok(M.edge(300).hp > 5 && M.edge(1500).hp > 5); for (let n = 2; n < 1600; n++) assert.ok(M.hpScale(n) >= M.hpScale(n - 1) && M.dmgScale(n) >= M.dmgScale(n - 1), `wave ${n} is never softer than the one before`);
  for (let n = 50; n <= M.MILESTONE_CYCLE; n += 50) { if (M.soloBossFor(n)) continue; const sp = M.setPieceFor(n); assert.ok(sp && sp.n === n && sp.name && sp.title && sp.intro && sp.phases.length === 3, `a set piece at ${n}`); assert.ok(M.ENEMIES[sp.base], `${sp.id} is built on a real creature`); assert.ok(M.achievementInfo(`hito_${sp.id}`), `${sp.id} has its achievement`); for (const id of sp.phases.flat()) { const [a, t] = id.split(':'); assert.ok(M.SP_ATTACKS[a], `${sp.id}: attack ${a}`); if (t) assert.ok(M.ENEMIES[t], `${sp.id}: summons ${t}`); } }
  assert.equal(M.setPieceFor(125), null); assert.ok(M.setPieceFor(M.MILESTONE_CYCLE + 100).name.includes('Retorno'), 'after 1500 they come back stronger'); assert.equal(new Set(M.SETPIECES.map(x => x.base)).size, M.SETPIECES.length, 'thirty bosses, thirty bodies');
  assert.ok(M.setPieceFor(1400).life > M.setPieceFor(300).life); assert.equal(M.nextSetPiece(401).id, 'peregrino');
  for (const t of ['sp_egg', 'sp_pylon', 'sp_crystal']) assert.ok(M.ENEMIES[t] && !M.ENEMIES[t].weight && !M.ENEMIES[t].from, `${t} never comes in a normal wave`);
  for (let n = 1; n < 400; n++) assert.ok(M.waveSchedule(n, M.normaliseSave({})).every(e => !M.ENEMIES[e.type].spRole));
  const s = M.normaliseSave({}); Object.assign(s, { wave: 299, seen: Object.keys(M.ENEMIES) });
  assert.ok(M.newsFor(s).some(c => c.kind === 'hito' && c.title === 'El Leviatán'), 'the coming milestone gets its card');
  assert.equal(M.nextSetPiece(262).n, 300);
  // A player with Sepress's economy (the simulated 0.85 profile) stalls round 250-300 and, even with legacy, stays far from 750.
  const c = simulateCareer(profile(0.85), 3);
  assert.ok(c.walls[0] >= 200 && c.walls[0] <= 330, `a normal good player hits the wall round 300 (${c.walls.join(' → ')})`);
  assert.ok(Math.max(...c.walls) < 750, `and does not reach 750 with three runs of legacy (${c.walls.join(' → ')})`);
});

test('irruptions and the creatures that hunt the repairers', () => {
  for (const n of [110, 130, 170, 190, 210]) assert.equal(M.irruptionFor(n)?.kind, 'event', `irruption event at ${n}`);
  for (const n of [100, 120, 150, 250]) assert.ok(!M.irruptionFor(n) || M.irruptionFor(n).kind === 'boss', `no irruption event at ${n}`);
  assert.equal(M.irruptionFor(300).kind, 'boss', 'the Leviathan breaks in');
  for (let n = 110; n < 1200; n += 20) { const ir = M.irruptionFor(n); if (ir?.kind === 'event') assert.ok(M.ENEMIES[ir.creature], `${n}: ${ir.creature}`); }
  assert.ok(M.ENEMIES.scavenger.mechhunter && M.ENEMIES.jammer.jammer, 'the repair hunters exist');
  assert.ok(M.enemyTraits(M.ENEMIES.scavenger).some(t => t.label === 'Caza mecánicos'));
  const s = M.normaliseSave({}); Object.assign(s, { wave: 129, seen: Object.keys(M.ENEMIES) });
  assert.ok(M.newsFor(s).some(c => c.id === 'irr:130'), 'an irruption is announced before the wave');
});

test('the way back after a fall: a win clears several waves, paid, and gives one of three until the next boss', () => {
  const s = M.newSave(); s.wave = 331; s.best = 331; s.lost = true; s.modules = { lab: 5 }; const b = M.normaliseSave(M.fallSave(s)); assert.deepEqual(b.back, { to: 332, boons: [] }); assert.ok(!M.normaliseSave(M.fallSave({ ...s, lost: false })).back, 'going back on purpose has no shortcut');
  assert.deepEqual([1, 0.6, 0.1].map(c => M.backSkip(b, 307, c)), [4, 2, 1]); assert.equal(M.backSkip(b, 331, 1), 0, 'never past the wave where you fell'); assert.equal(M.backSkip(b, 330, 1), 1);
  let w = b.wave, fights = 0; while (w + 1 < b.back.to) { w += 1 + M.backSkip(b, w + 1, 1); fights++; } assert.ok(w === 331 && fights <= 6, `back in ${fights} fights`);
  b.back.pick = true; const offers = M.backOffers(b); assert.equal(new Set(offers).size, 3); const d0 = M.powK(b, 'turretDmg'); assert.ok(!M.takeBack(b, 'nope')); assert.ok(M.takeBack(b, offers[0])); assert.ok(!M.takeBack(b, offers[1]), 'only one per wave');
  for (const x of Object.values(M.BACK_BOONS)) for (const k of Object.keys(x.mods)) assert.ok(M.MOD_KEYS.includes(k), k); b.back = { to: 332, boons: ['calibres'] }; assert.ok(M.powK(b, 'turretDmg') > d0 * 1.2); assert.deepEqual(M.normaliseSave(b).back, b.back); b.wave = 350; assert.ok(!M.normaliseSave(b).back, 'over once the boss is beaten');
});

test('wave 300 (the Leviathan) is a wall only perfect play gets through', async () => {
  const { bestSpec, waveInfo } = await import('../tools/deriva-sim/sim.mjs');
  const r300 = p => simulateRun(p, {}, { cap: 301, noWall: true }).ratio[300];
  const sep = profile(0.85), good = { ...OPTIMAL, eff: sep.eff, split: sep.split, missions: 0.7, place: 0.85, search: 0.85 };
  assert.ok(r300(OPTIMAL) >= 0.6, `perfect play gets through (${r300(OPTIMAL).toFixed(2)})`);
  // On the engine, played (field-bench `play`, December 2026): Sepress as he is loses it with the Leviathan at 77 %, with three levels more wins.
  assert.ok(r300(good) < 0.65, `a good but not perfect player with Sepress's economy does not (${r300(good).toFixed(2)})`);
  assert.ok(r300(sep) < 0.6, `nor Sepress as he plays (${r300(sep).toFixed(2)})`);
  assert.ok(['asalto', 'pesado'].includes(bestSpec('soldier', waveInfo(262))), 'robots are specialised against the wave they face');
});

test('wave log: one clean row per wave played, by account, never flooded', async () => {
  const { onRequest: logApi } = await import('../functions/control/api/deriva/log.js');
  const { env, sqlite } = database();
  const santi = { id: 'u2', username: 'Supersanti86' };
  const send = (body, token = 'csrf') => logApi({ env, data: { session: { user: santi, csrfToken: 'csrf' } }, request: new Request('https://example.test/control/api/deriva/log', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': token }, body: JSON.stringify(body) }) });
  assert.equal((await send({ n: 5 }, 'bad')).status, 403);
  assert.equal((await send({ n: 0 })).status, 400);
  assert.equal((await (await send({ n: 300, won: false, core: 2, sp: 'leviatan', build: { turrets: { pulse: 3, fake: 9 } }, dmg: { turret: 0.9 } })).json()).ok, true);
  assert.equal((await (await send({ n: 300, won: false })).json()).skipped, true, 'the same wave twice in a row within 20 s is ignored');
  const row = sqlite.prepare('SELECT username, wave, won, record_json FROM deriva_waves').get(), rec = JSON.parse(row.record_json);
  assert.deepEqual([row.username, row.wave, row.won, rec.core, rec.sp, Object.keys(rec.build.turrets)], ['Supersanti86', 300, 0, 1, 'leviatan', ['pulse']]);
  // Every unit, with position, level and what it did (for internal analysis), cleaned and capped.
  const units = { turrets: [['pulse', 10, -4, 40, 6.2e12, 18, 1, 'hangar'], ['bogus', 1, 1, 1, 1, 1, 1, 'x'], 'junk'], walls: [[1, 2, 7, 0]], robots: [['soldier', 12, 'asalto', 'patrol:hangar', 1e9, 40, 0], ['nope']], fallen: ['Rex'], hatches: [['h1', 30, 1]], machines: [['oxygen', 0.42]], allies: { landed: 8, squads: 2, dmg: 5e8 }, player: { dmg: 3e9, dead: true } };
  assert.equal((await (await send({ n: 301, won: true, units, research: { balistica: 9 }, modules: { taller: 4 } })).json()).ok, true);
  const u = JSON.parse(sqlite.prepare('SELECT record_json FROM deriva_waves WHERE wave = 301').get().record_json);
  assert.deepEqual(u.units.turrets, [['pulse', 10, -4, 40, 6.2e12, 18, 1, 'hangar']], 'only real turrets');
  assert.deepEqual(u.units.robots.map(r => r[0]), ['soldier']);
  assert.deepEqual([u.units.walls.length, u.units.allies.squads, u.units.player.dead, u.units.machines[0][1], u.research.balistica, u.modules.taller], [1, 2, 1, 0.42, 9, 4]);
  const big = M.normaliseWaveLog({ n: 50, units: { turrets: Array.from({ length: 2000 }, (_, i) => ['pulse', i, i, 1, 1, 1, 1, 'z']) } });
  assert.equal(big.units.turrets.length, 600, 'capped');
});

test('a soundtrack per era, every pattern well formed', async () => {
  const A = await import('../control/deriva/audio.js');
  // No state field may shadow a sound the engine calls (a `boss` flag once hid boss() and every boss entrance threw).
  const snd = new A.Sound(); for (const fx of ['shot', 'kill', 'hit', 'build', 'boom', 'alarm', 'hurt', 'ui', 'boss', 'drill', 'stinger', 'setWave', 'setBoss', 'setTension']) assert.equal(typeof snd[fx], 'function', `sound.${fx}() is callable`);
  const seen = new Set(); for (let n = 1; n <= 1200; n++) { seen.add(A.trackFor(n)); if (n > 1 && ![25, 100, 200, 300, 400, 500, 700, 1000].includes(n)) assert.notEqual(A.trackFor(n), A.trackFor(n - 1), `wave ${n} changes the song`); }
  assert.ok(seen.size >= 16, `a jukebox (${seen.size})`);
  assert.equal(A.bossSongFor(280, true), 'peregrino'); for (let n = 1; n < 1200; n++) assert.ok(A.SONGS[A.bossSongFor(n)]?.boss, `boss theme for ${n}`);
  const { SCALES } = await import('../control/deriva/music.js');
  for (const [id, S] of Object.entries(A.SONGS)) {
    assert.ok(S.name && SCALES[S.scale] && S.prog.length === 4 && S.bpm[1] > S.bpm[0], id); assert.ok(S.bpm[1] >= 135, `${id} is fast in a fight`);
    for (const k of ['bass', 'riff', 'growl', 'stabs']) if (S[k]) assert.equal(S[k].length, 16, `${id}.${k}`);
    for (const k of ['hookA', 'hookB']) assert.ok(/^[0-9a-f.]{32}$/.test(S[k]), `${id}.${k}: two bars`);
    assert.ok(/^[0-9a-f]+$/.test(S.arp), `${id}.arp`);
  }
});

test('the orchestra of the other games: every theme well formed and in tune', async () => {
  const { ORBITAL, PUERTAS, MODES } = await import('../control/score.js'), O = await import('../control/deriva-orbital.js');
  for (const [k, K] of Object.entries(O.KINDS)) if (!K.gas) assert.ok(ORBITAL[k], `a theme for ${k}`);
  const Mu = await import('../control/deriva/orbital-music.js'), { statSync } = await import('node:fs'); for (const [k, K] of Object.entries(O.KINDS)) if (!K.gas) assert.ok(Mu.TRACKS[Mu.WORLD[k]], `a recorded track for ${k}`);
  for (const f of [...Object.keys(Mu.TRACKS).flatMap(Mu.files), 'victoria', 'derrota']) assert.ok(statSync(new URL(`../assets/deriva/music/${f}.mp3`, import.meta.url)).size > 1e5, f);
  assert.deepEqual(Mu.levels(0), [1, 0, 0]); assert.ok(Mu.levels(1)[2] === 1 && Mu.levels(1)[0] > 0);
  for (const [id, T] of Object.entries({ ...ORBITAL, ...PUERTAS })) {
    assert.ok(T.name && MODES[T.mode] && T.prog.length === 8 && T.bpm > 50, id); for (const k of ['arp', 'push', 'drum', 'soft']) if (T[k]) assert.equal(T[k].length, T.len * 2, `${id}.${k}`);
    for (const k of ['mel', 'alt']) { const bars = T[k].split('|'); assert.equal(bars.length, 8, id); bars.forEach((b, i) => { assert.ok(/^[0-9a-f.]+$/.test(b) && b.length === T.len, `${id}.${k} bar ${i + 1}`); assert.ok([0, 2, 4].includes(((parseInt(b[0], 16) - T.prog[i]) % 7 + 7) % 7), `${id}.${k} bar ${i + 1} starts on its chord`); }); }
  }
});

test('something new all the way to 1000, and forever after', () => {
  // Between milestones there are station events from 205; each debuts on its wave, never on a milestone.
  for (const ev of M.STATION_EVENTS) { assert.deepEqual(M.stationEventsFor(ev.from).map(e => e.id), [ev.id], `${ev.id} debuts on ${ev.from}`); assert.ok(ev.from % 50, `${ev.id} not on a milestone`); }
  for (let n = 205; n < 1200; n++) if (n % 50 === 0) assert.equal(M.stationEventsFor(n).length, 0, `no event on milestone ${n}`);
  for (let n = 1001; n < 1100; n++) if (n % 50 && !M.soloBossFor(n)) assert.equal(M.stationEventsFor(n).length, M.STATION_EVENTS.some(e => e.from === n) ? 1 : n % M.RULE_EVERY === M.RULE_SLOT ? 0 : 2, `two events after 1000, but for the debuts and the waves kept for a rule (${n})`);
  // A new creature every few dozen waves between 200 and 1000, each with its text and a weight in the waves.
  const late = Object.entries(M.ENEMIES).filter(([, e]) => e.from >= 200 && e.from <= 1000 && e.weight && !e.boss);
  assert.ok(late.length >= 25, `plenty of new creatures between 200 and 1000 (${late.length})`);
  // Something new (enemy, event, milestone, theme, research, mechanic) at least every 20 waves up to 1000.
  let gap = 0, worst = 0; for (let n = 200; n <= 1000; n++) { const fresh = M.unlocksAt(n).filter(x => !x.startsWith('Reliquia')).length; gap = fresh ? 0 : gap + 1; worst = Math.max(worst, gap); }
  assert.ok(worst < 20, `never 20 waves without something new before 1000 (longest gap ${worst})`);
  // After 1000: a generated variant every 10 waves, always the same for everyone, with a name that agrees.
  for (const n of [1010, 1020, 1130, 2470]) { const v = M.variantFor(n); assert.ok(v && M.ENEMIES[v.base] && v.flags.length === 3 && v.name.length > 3, `variant at ${n}`); assert.deepEqual(M.variantFor(n), v); }
  assert.equal(M.variantFor(1050), null, 'milestones keep their boss');
  assert.ok(M.unlocksAt(DETACH()).includes('Desacoples de módulos'), 'the detaching modules are announced');
});
function DETACH() { return M.DETACH_WAVE + 15; }

test('El Tragamundos: the boss of wave 250; it eats floor, the save keeps it and paying puts it back', async () => {
  assert.ok(M.isEaterWave(250) && M.isEaterWave(250 + M.MILESTONE_CYCLE) && !M.isEaterWave(240)); const sp = M.setPieceFor(250); assert.ok(sp.eater && sp.id === 'tragamundos'); assert.equal(M.irruptionFor(250), null); assert.equal(M.stationEventsFor(250).length, 0);
  assert.equal(M.nextSetPiece(231).n, 250); for (const a of sp.phases.flat()) assert.ok(M.SP_ATTACKS[a], a); assert.ok(M.ACHIEVEMENTS.some(a => a.id === 'hito_tragamundos'));
  // Whatever modules you have there is a side to grab, never the reactor nor the purifier's zone, with plenty to eat.
  for (const modules of [{}, { taller: 1 }, { lab: 2 }, { radio: 1 }, { taller: 5, lab: 5, refineria: 5, radio: 5 }]) for (const n of [250, 250 + M.MILESTONE_CYCLE, 250 + 2 * M.MILESTONE_CYCLE]) {
    const s = { ...M.newSave(), wave: n - 1, modules }, at = M.eaterSide(n, s); assert.ok(at && M.AREAS[at.zone].wide && at.zone !== 'garden' && at.z === M.AREAS[at.zone].z0);
    const near = M.eatable(s, at.zone).filter(t => Math.abs(t.x - at.x) <= 7 && t.z - at.z < 9), foot = M.machineFootprint(s); assert.ok(near.length > 50, `${at.zone}: ${near.length}`); assert.ok(near.every(t => !foot.has(M.tileKey(t.x, t.z))));
  }
  // The save: the hole and the wrecks on it survive a reload; nothing is built there; rubbish is dropped.
  const s = M.normaliseSave({ v: M.SAVE_VERSION, gk: 1, wave: 250, best: 250, scrap: 1e9, modules: { taller: 5 }, structures: [{ type: 'pulse', x: -8, z: -31, lvl: 3, hp: 0 }, { type: 'pulse', x: 5, z: -31, lvl: 3, hp: 1 }], eaten: [M.tileKey(-8, -31), M.tileKey(-7, -31), 99999999, M.tileKey(0, 0), '-8,-31', null] });
  assert.deepEqual(s.eaten, [M.tileKey(-8, -31), M.tileKey(-7, -31)]); assert.deepEqual(M.normaliseSave(JSON.parse(JSON.stringify(s))).eaten, s.eaten); assert.equal(s.structures.length, 2, 'the wreck over the hole is still yours');
  assert.equal(M.canPlace(s, -7, -31), false); assert.equal(M.canPlace({ ...s, eaten: undefined }, -7, -31), true); assert.ok(M.floorRepairCost(s, 100) < M.waveIncome(251, s), 'putting a hundred tiles back costs less than a wave gives');
  assert.ok(M.logbook(s).some(e => e.id === 'hito:250')); s.wave = 249; assert.ok(M.newsFor(s).some(c => c.id === 'hito:250' && /Desguace/.test(c.text)), 'the card says which zone');
});

test('what protects a milestone boss is really applied to every hit', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../control/deriva/engine.js', import.meta.url), 'utf8'); assert.ok(/adjustHit\(e, dmg, source\)/.test(src), 'hitEnemy asks the set piece');
  const { SetPieceRun } = await import('../control/deriva/setpieces.js'), g = { floatText() {}, godFlag: () => false }, hit = (e, dmg, src = 'turret') => SetPieceRun.prototype.adjustHit.call({ g }, { armor: 0, pos: { x: 0, z: 0 }, ...e }, dmg, src);
  assert.equal(hit({ shielded: true }, 100), 0, 'pillars'); assert.equal(hit({ domeT: 3 }, 100), 15, 'dome'); assert.equal(hit({ domeT: 3 }, 100, 'player'), 100, 'but not your rifle'); assert.equal(hit({ vuln: 2 }, 100), 150, 'stunned');
  const e = { armor: 0.5, drinking: true, room: 30 }; assert.equal(SetPieceRun.prototype.adjustHit.call({ g }, e, 1000, 'turret'), 60, 'a great boss loses at most what it has room for'); assert.equal(e.room, 0);
});

test('repairing one piece never costs more than a small share of a wave', () => {
  const s = { ...M.newSave(), wave: 230, modules: { refineria: 40 } }, cap = M.repairCap(s); assert.ok(cap > 0 && cap <= M.waveIncome(231, s) * M.REPAIR_CAP + 1);
  assert.ok(M.repairCost({ type: 'rocket', lvl: 45, hp: 0 }) > 50 * M.waveIncome(231, s), 'without it, a launcher brought from a later run was worth hundreds of waves');
  assert.ok(M.repairCost({ type: 'rocket', lvl: 45, hp: 0 }, cap) <= cap + 1); assert.ok(Math.abs(M.repairCost({ type: 'rocket', lvl: 45, hp: 0.5 }, cap) - cap / 2) <= 1); assert.equal(M.repairCost({ type: 'wall', lvl: 1, hp: 0 }, cap), M.repairCost({ type: 'wall', lvl: 1, hp: 0 }), 'cheap things cost what they did');
  assert.ok(M.hatchRepairCost(42, 0, cap) <= cap + 1);
});

test('El Peregrino: the boss of wave 450, alone in it; only chill slows it', () => {
  assert.equal(M.soloBossFor(280), null); for (const n of [450, 450 + M.MILESTONE_CYCLE, 450 + 2 * M.MILESTONE_CYCLE]) assert.ok(M.soloBossFor(n), `solo boss on ${n}`);
  for (let n = 1; n < 3000; n++) if (M.soloBossFor(n)) {
    assert.equal(M.setPieceFor(n), null); assert.equal(M.bossesFor(n).length, 0);
    assert.equal(M.waveSchedule(n, M.newSave()).length, 0, 'nothing else in the wave'); assert.ok(M.waveSchedule(n, { ...M.newSave(), noSolo: true }).length > 0);
    assert.equal(M.stationEventsFor(n).length, 0); assert.equal(M.variantFor(n), null); assert.equal(M.irruptionFor(n), null); assert.equal(M.boardingsFor(n).length, 0);
  }
  assert.ok(M.soloSpeedK(0) === 1 && M.soloSpeedK(20) < 0.4 && M.soloSpeedK(1e6) === M.SOLO_CHILL.min[0] && M.soloSpeedK(1e6, 2) > M.soloSpeedK(1e6, 1) && M.soloSpeedK(1e6, 1) > M.soloSpeedK(1e6), 'chill slows it down to a floor');
  const s = M.newSave(); s.wave = 449; assert.ok(M.soloLife(450, s) > 0 && M.soloLoot(450, s).scrap > 0);
  assert.ok(M.newsFor(s).some(c => c.id === 'solo:450' && c.type === 'pilgrim'), 'announced in the preparation');
  assert.ok(M.ACHIEVEMENTS.some(a => a.id === 'hito_peregrino') && M.ACHIEVEMENTS.some(a => a.id === 'peregrino_lejos'));
  assert.equal(M.normaliseWaveLog({ n: 450, sp: 'peregrino' }).sp, 'peregrino');
});

test('after a fall selling gives 100 % and moving is free for five waves', () => {
  const n = { ...M.newSave(), wave: 161, freeSell: 161 + M.FREE_SELL_WAVES }, broken = { type: 'pulse', lvl: 10, hp: 0.3 };
  assert.equal(M.sellValue(broken, n), M.invested('pulse', 10)); assert.equal(M.moveCost('pulse', 10, n), 0); assert.equal(M.freeSellLeft(n), 5);
  n.wave = 166; assert.ok(!M.freeSell(n) && M.sellValue(broken, n) < M.invested('pulse', 10) && M.moveCost('pulse', 10, n) > 0, 'the window closes after 5 waves');
  assert.equal(M.normaliseSave({ ...n, wave: 163 }).freeSell, 166, 'it survives saving'); assert.equal(M.normaliseSave({ ...n, wave: 170 }).freeSell, undefined);
});

test('saving never drops what you built: hundreds of pieces, focos and mines survive a reload, the rest comes back as scrap', async () => {
  const s = M.newSave(); s.wave = 261; s.modules = { taller: 20, lab: 20, refineria: 20, radio: 10 }; s.research = { ingenieria: 10 }; s.scrap = 0;
  const areas = M.builtAreas(s), deco = M.decorTiles(areas), foot = M.machineFootprint(s), machines = new Set(M.machineTiles(s).map(m => M.tileKey(m.x, m.z)));
  const free = [...M.floorTiles(areas).values()].filter(t => !deco.has(M.tileKey(t.x, t.z)) && !foot.has(M.tileKey(t.x, t.z)) && !machines.has(M.tileKey(t.x, t.z)) && !M.isCoreTile(t.x, t.z));
  assert.ok(free.length > 650, `room for many (${free.length})`);
  s.structures = free.slice(0, 650).map((t, i) => ({ type: i % 5 ? 'wall' : 'pulse', x: t.x, z: t.z, lvl: i % 5 ? 3 : 600, hp: 1 }));
  const back = M.normaliseSave(JSON.parse(JSON.stringify(s)));
  assert.equal(back.structures.length, 650, 'all 650 kept (only 400 were, before December 2026)');
  assert.equal(back.structures.find(x => x.type === 'pulse').lvl, 600, 'levels over 500 are kept');
  assert.equal(back.scrap, 0, 'nothing refunded when everything fits');
  // Over the caps: kept up to SAVE_CAPS, the rest paid back, never lost.
  const over = { ...s, structures: [...s.structures, ...Array.from({ length: M.SAVE_CAPS.structures }, () => ({ type: 'wall', x: 0, z: 3, lvl: 1, hp: 1 }))] };
  assert.ok(M.normaliseSave(JSON.parse(JSON.stringify(over))).scrap >= M.STRUCTURES.wall.cost * 650, 'what is over the cap comes back as scrap');
  // Focos and mines past the old 200.
  const lit = { ...s, structures: [], lamps: free.slice(0, 300).map(t => [t.x, t.z]), mines: free.slice(300, 560).map(t => [t.x, t.z]) };
  const lb = M.normaliseSave(JSON.parse(JSON.stringify(lit)));
  assert.deepEqual([lb.lamps.length, lb.mines.length], [300, 260]);
  // The server takes a station that size (the body limit was 64 KB).
  const { onRequest } = await import('../functions/control/api/deriva/save.js');
  const { env } = database(), user = { id: 'u9', username: 'Sepress' };
  const big = JSON.stringify({ version: 0, save: { ...s, known: Array.from({ length: 1400 }, (_, i) => `enemy:${'x'.repeat(40)}${i}`) } });
  assert.ok(big.length > 64 * 1024, `the body is over the old 64 KB limit (${big.length})`);
  const r = await onRequest({ env, data: { session: { user, csrfToken: 'c' } }, request: new Request('https://example.test/control/api/deriva/save', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'c' }, body: big }) });
  const out = await r.json(); assert.equal(out.ok, true, JSON.stringify(out)); assert.deepEqual(out.kept, { structures: 650, sent: 650 });
});

test('fallen robots are saved: they can be put back after a reload, all of them, not only the last 10', () => {
  const s = M.newSave(); s.wave = 262; s.modules = { taller: 29 }; s.research = { hangarrobots: 34 };
  s.fallen = Array.from({ length: 34 }, (_, i) => ({ type: i % 2 ? 'bastion' : 'soldier', lvl: 12, spec: i % 2 ? 'muralla' : 'asalto', mode: 'patrol', zone: 'hangar', x: 1.25, z: -3, name: i === 0 ? 'Rex' : undefined }));
  s.fallen.push({ type: 'dragon', lvl: 5 }, null);
  const back = M.normaliseSave(JSON.parse(JSON.stringify(s)));
  assert.equal(back.fallen.length, 34, 'every fallen robot is kept, forged ones are dropped');
  assert.deepEqual(back.fallen[0], { type: 'soldier', lvl: 12, spec: 'asalto', mode: 'patrol', zone: 'hangar', x: 1.3, z: -3, name: 'Rex' });
  assert.equal(M.normaliseSave({ ...s, fallen: [] }).fallen, undefined, 'nothing stored when there are none');
  assert.equal(M.normaliseSave({ ...s, fallen: Array.from({ length: 500 }, () => ({ type: 'soldier', lvl: 1 })) }).fallen.length, M.FALLEN_MAX);
});

test('the logbook keeps every announced thing, grows with the wave and survives a reload', () => {
  const s = M.normaliseSave({}); s.wave = 262; s.best = 262; s.modules = { lab: 5 }; s.seen = ['crawler'];
  const L = M.logbook(s), ids = new Set(L.map(e => e.id));
  assert.ok(L.every(e => e.wave <= 263 && e.title), 'nothing from the future');
  for (const id of ['event:frost', 'mech:learn', 'mech:horde', 'hito:250', 'irrupciones', 'detach', 'ev:cristales', 'era:200']) assert.ok(ids.has(id), id);
  assert.ok(!ids.has('hito:300') && !ids.has('mech:frost3'), 'the 300 is not there yet');
  for (let i = 1; i < L.length; i++) assert.ok(L[i - 1].wave >= L[i].wave, 'newest first');
  s.wave = 999; s.best = 999; assert.ok(M.logbook(s).length > L.length);
  for (const m of M.MECHANICS) { const t = M.normaliseSave({}); t.wave = m.from - 1; t.known = []; assert.ok(M.newsFor(t).some(c => c.id === `mech:${m.id}`), `card for ${m.id}`); }
});

test('the station drifts through sectors: one for every wave, new ones keep coming, and each is announced', () => {
  for (const n of [1, 24, 25, 99, 100, 999, 1000, 1099, 1100, 1234, 5000]) { const sc = M.sectorFor(n); assert.ok(sc && sc.name && sc.text && sc.from <= n, `wave ${n}`); }
  assert.equal(M.sectorFor(1).id, 'tantalo'); assert.equal(M.sectorFor(500).id, 'abismo');
  assert.notEqual(M.sectorFor(1150).name, M.sectorFor(1250).name, 'after 1100 a new one every 100');
  for (const sc of M.SECTORS.slice(1)) { const s = M.normaliseSave({}); s.wave = sc.from - 1; s.known = []; assert.ok(M.newsFor(s).some(c => c.kind === 'sector'), `card for ${sc.id}`); }
  const s = M.normaliseSave({}); s.wave = 520; s.best = 520; assert.ok(M.logbook(s).some(e => e.id === 'sector:500'));
});

test('bestiary and logbook remember what you have read, one by one; everything starts unread', () => {
  const v = M.normaliseSave({}).v, s = M.normaliseSave({ v, seen: ['sapper', 'brute', 'spitter'] });
  assert.deepEqual(M.unreadBeasts(s), ['sapper', 'brute', 'spitter'], 'old saves start all unread');
  const t = M.normaliseSave({ v, seen: ['sapper', 'brute', 'spitter'], bread: ['sapper', 'nope'], logSeen: ['hito:50', 'mech:learn', 'mech:learn', 7] });
  assert.deepEqual(t.bread, ['sapper']); assert.deepEqual(M.unreadBeasts(t), ['brute', 'spitter']);
  assert.deepEqual(t.logSeen, ['hito:50', 'mech:learn']);
});

// node --check reads a file as a classic script and let through a line whose closing brace a «//» comment had swallowed (December
// 2026: the game did not load, «Unexpected token '{'»). Load every module of the game as the browser does: as a module.
test('every game module parses as an ES module (what the browser does)', async () => {
  for (const f of ['deriva-model.js', 'deriva/engine.js', 'deriva/audio.js', 'score.js', 'deriva/setpieces.js', 'deriva/wow.js', 'deriva/space.js', 'deriva/models.js', 'deriva/music.js', 'deriva/glossary.js', 'deriva/bosses.js', 'deriva/grand.js', 'deriva/batch.js', 'deriva/fluidez.js', 'deriva/asalto.js', 'deriva-orbital.js', 'deriva/orbital.js', 'deriva/orbital-net.js', 'deriva/orbital-menu.js', 'deriva/orbital-hud.js', 'deriva/orbital-break.js', 'deriva/orbital-grass.js', 'deriva/orbital-tutor.js', 'deriva/orbital-god.js', 'deriva/orbital-models.js', 'deriva/orbital-world.js', 'deriva/orbital-light.js', 'deriva/orbital-fx.js', 'deriva/orbital-music.js', 'deriva/orbital-nuke.js', 'deriva/orbital-squad.js', 'deriva/orbital-studio.js', 'deriva/dones.js', 'deriva/lords.js', 'deriva/armeria.js', 'deriva/modulos.js', 'deriva/helmet.js', 'deriva/shell.js', 'deriva/navigation.js', 'deriva/tactical.js']) {
    try { await import(`../control/${f}?parse=${Date.now()}`); }
    catch (e) { assert.ok(!(e instanceof SyntaxError), `${f}: ${e.message}`); }
  }
});

test('the glossary explains every event, theme and mutation, and only what has come up', async () => {
  const G = await import('../control/deriva/glossary.js'), all = G.allEntries(), ids = new Set(all.map(e => e.id)), secs = new Set(G.GLOSSARY_SECTIONS.map(x => x[0]));
  assert.equal(ids.size, all.length, 'no repeated ids');
  for (const e of all) assert.ok(e.name && e.what && e.todo && secs.has(e.sec) && e.from >= 1, `${e.id}: what it is and what to do`);
  for (const e of M.STATION_EVENTS) assert.ok(ids.has(`ev:${e.id}`)); for (const t of Object.keys(M.THEMES)) assert.ok(ids.has(`theme:${t}`)); for (const m of M.MUTATIONS) assert.ok(ids.has(`mut:${m.id}`));
  const s = M.normaliseSave({ v: M.SAVE_VERSION }); s.wave = 243; s.best = 243; s.modules = { lab: 5, taller: 5 };
  const g = G.glossary(s); assert.ok(g.entries.every(e => e.from <= 244)); assert.ok(g.hidden > 0); assert.ok(g.entries.some(e => e.id === 'frost') && !g.entries.some(e => e.id === 'ev:avalancha'));
  for (let n = 1; n <= 1100; n++) { const at = { ...s, wave: n - 1, best: n - 1 }, shown = new Set(G.glossary(at).entries.map(e => e.id)); for (const id of G.inWave(n, at)) assert.ok(shown.has(id), `wave ${n}: ${id} is explained by then`); }
});

test('a blow of a station event never kills a healthy turret', () => { assert.ok(M.EVENT_HIT_CAP > 0 && M.EVENT_HIT_CAP < 0.34); });

test('the music never plays late notes piled up when the game stalls', async () => {
  const A = await import('../control/deriva/audio.js');
  for (const gap of [i => 0.06, i => (i % 20 ? 0.07 : 0.6), i => 0.3 + (i % 5) * 0.1]) {
    const S = new A.Sound(), plays = []; S.ctx = { currentTime: 0, state: 'running' }; S.nextStep = 0.1;
    S.band = { step: t => { plays.push([t, S.ctx.currentTime]); return 0.083; }, skip: () => 0.083 };
    for (let t = 0, i = 0; t < 60; t += gap(i++)) { S.ctx.currentTime = t; S.tick(); }
    assert.ok(plays.every(([t, now]) => t >= now), 'nothing is scheduled in the past'); assert.ok(plays.length > 60 / 0.083 * 0.95, `and hardly a note is lost (${plays.length})`);
  }
});

test('favour cannot buy endless supplies: one capsule per wave, dearer bombardments, remembered by the save', () => {
  const s = fullStation(252); s.favor = 6000; const base = M.callCost('barrage', s);
  assert.ok(!M.callSpent('supplies', s)); M.noteCall('supplies', s); M.noteCall('barrage', s); M.noteCall('barrage', s);
  assert.ok(M.callSpent('supplies', s)); assert.equal(M.callCost('barrage', s), base * 4);
  const back = M.normaliseSave(JSON.parse(JSON.stringify(s))); assert.ok(M.callSpent('supplies', back), 'reloading does not give another one'); assert.equal(back.favor, 6000);
  back.wave++; assert.ok(!M.callSpent('supplies', back), 'the next wave brings a new one'); assert.equal(M.callCost('barrage', back), base);
});

test('a hatch cannot be healed for ever, and a mission is announced for what it is worth', () => {
  assert.equal(M.hatchFatigue(0), 1); assert.ok(M.hatchFatigue(30) === 5 && M.hatchFatigue(120) > 60);
  // Even a crowd that barely scratches it breaks it in under four minutes while the mechanics heal all they can (MECH_CAP).
  let hp = 1, t = 0; while (hp > 0 && t < 600) { hp = Math.min(1, hp + M.MECH_CAP * 0.1) - 0.0005 * M.hatchFatigue(t) * 0.1; t += 0.1; } assert.ok(t < 240, `${t}`);
  const s = fullStation(283); s.research.diplomacia = 40; const pl = M.missionPlan('vega', 284, s), w = M.missionWaves(pl.max.scrap, 284, s);
  assert.ok(w > 0.7 && w < 2, `a mission is about one whole wave, kills included (${w.toFixed(2)})`);
});

test('the Leviathan: its body lies along the path of its head and comes up out of the floor', async () => {
  const V = await import('../control/deriva/models.js'), g = V.cloneModel(V.bake(V.enemy('leviathan'))), p = g.userData.parts, e = { seed: 0.3, mesh: g, pos: { x: 0, y: 0, z: 0 }, hp: 1, maxHp: 1 };
  V.animateEnemy(g, 'leviathan', 1, e); assert.ok(p.segs.at(-1).position.y < -5, 'nothing but the neck is out at first');
  for (let i = 0; i < 300; i++) { e.pos.z += 0.1; e.pos.x = Math.sin(i / 30) * 2; V.animateEnemy(g, 'leviathan', 1 + i / 60, e); }
  for (const s of p.segs) assert.ok(s.position.y > 0.2 && Number.isFinite(s.position.x + s.position.z)); assert.ok(p.segs.at(-1).position.z < -8, 'then the whole body trails behind');
  e.pos.x += 30; V.animateEnemy(g, 'leviathan', 7, e); assert.ok(p.segs.at(-1).position.y < -5, 'after a jump it comes out of the floor again');
});

test('gear: levels, forks, a floor for every reload and a marine that can be hurt', () => {
  const s = M.newSave(); s.wave = 312; s.research.reflejos = 48; s.research.exoesqueleto = 48;
  assert.ok(M.ABILITIES.barrier.cool * M.coolK(s, 'barrier') >= 18, 'the personal shield never comes back faster than it runs out');
  for (const id of Object.keys(M.ABILITIES)) assert.ok(M.coolK(s, id) >= 0.4);
  assert.ok(M.exoK(1) > 1.1 && M.exoK(1e6) <= M.EXO_MAX);
  assert.equal(M.gearFork({ gear: { grenade: { l: 4, f: 'iman' } } }, 'grenade'), null); assert.equal(M.gearFork({ gear: { grenade: { l: 5, f: 'iman' } } }, 'grenade'), 'iman');
  for (const id of Object.keys(M.GEAR)) { assert.equal(Object.keys(M.GEAR[id].forks).length, 2); const a = M.gearStats(s, id), b = M.gearStats({ gear: { [id]: { l: 10 } } }, id); for (const k of Object.keys(a)) assert.ok(b[k] > a[k], `${id}.${k} grows`); }
  const keys = Object.values(M.ABILITIES).map(a => a.key); assert.equal(new Set(keys).size, keys.length); assert.ok(!keys.includes('B'), 'B is for repairing');
});

test('raids: from 375 every 150 waves, 25 waves to try again, none is ever missed', () => {
  const s = M.newSave(); s.wave = 373; assert.ok(!M.raidState(s).open); s.wave = 374; assert.ok(M.raidState(s).open);
  M.raidStart(s); assert.ok(!M.raidState(s).open, 'going down counts as the try'); assert.equal(M.raidState(s).from, 400); s.wave = 399; assert.ok(M.raidState(s).open);
  const p = M.raidWin(s); assert.equal(p.merc, 'brasa'); assert.equal(M.raidState(s).from, 525); s.wave = 900; assert.equal(M.raidState(s).merc, 'boreal', 'the first one not won is the one that waits');
  for (let i = 0; i < 4; i++) M.raidWin(s); assert.equal(Object.keys(s.mercs).length, 5); assert.equal(M.raidWin(s).star, 2); assert.ok(M.mercK({ l: 1, s: 1 }) >= 1.6 && M.mercK({ l: 20, s: 9 }) <= 3.6);
  const back = M.normaliseSave({ ...s, v: M.SAVE_VERSION }); assert.deepEqual(back.mercs, s.mercs); assert.equal(back.raid.won, 6); assert.deepEqual(M.fallSave(back).mercs, s.mercs, 'falling keeps the mercenaries');
  assert.deepEqual(M.normaliseSave({ v: 5, mercs: { nadie: { l: 3 } }, gear: { x: 1 }, raid: 'x', alert: 999 }).mercs, undefined);
  for (const d of M.DUNGEONS) { assert.ok(M.MERCS[d.merc]); for (const t of [...d.foes, d.mini]) assert.ok(M.ENEMIES[t], t); }
  assert.ok(M.raidPay(5, true) > 2 * M.raidPay(5, false));
});

test('the alert climbs only while you win easily, and comes down', () => {
  const s = { alert: 5 }; assert.equal(M.alertAfter(s, 200, { won: true, minCore: 1 }), 6); assert.equal(M.alertAfter(s, 200, { won: true, minCore: 0.75 }), 5); assert.equal(M.alertAfter(s, 200, { won: true, minCore: 0.3 }), 3); assert.equal(M.alertAfter(s, 200, { won: false }), 0);
  assert.equal(M.alertAfter({}, 50, { won: true, minCore: 1 }), 0); assert.equal(M.alertAfter({ alert: 30 }, 999, { won: true }), M.ALERT_MAX); assert.equal(M.alertHp({ alert: 9, mission: 'vega' }), 1);
  assert.equal(M.monoliths(119), 0); assert.equal(M.monoliths(300), 0, 'never on a boss wave'); { const l = []; for (let n = 120; n < 1000; n++) if (M.monoliths(n)) l.push(n); assert.ok(l.every(n => M.monoliths(n) === 1), 'one at a time'); assert.ok(l.length > 80 && l.length < 120 && l.slice(1).every((n, i) => n - l[i] >= 4 || l[i] === 121 || n === 121), `about one wave in eight (${l.length} of 880)`); assert.ok(M.monoBite(0) >= 0.08 && M.monoBite(4) > 0.25, 'each beat worse'); }
  // The marine can die: a plain blow of the hordes is felt, big ones do not change, and nobody goes down in one second.
  assert.ok(M.youFeel(0.004, 330) > 0.03 && M.youFeel(0.004, 330) < 0.06); assert.equal(M.youFeel(0.4, 330), 0.4); assert.equal(M.youFeel(0.004, 40), 0.004); assert.ok(M.YOU_PER_SEC <= 0.35 && M.youDown(1) < M.youDown(3));
});

test('every milestone boss has a body of its own', () => {
  const own = M.SETPIECES.map(s => s.base); assert.equal(new Set(own).size, own.length); for (const s of M.SETPIECES) { assert.ok(M.ENEMIES[s.base]); if (s.kin) assert.ok(M.ENEMIES[s.base].boss, s.base); assert.ok(!s.kin || !M.BOSS_ORDER.includes(s.base), s.base); }
});

test('the reactor feels a crowd, repairs never eat more than a third of a wave, and energy grows with the record', () => {
  assert.ok(M.coreShare(8e-7, 328) > 50 * 8e-7, 'late on an ordinary hit counts'); assert.ok(Math.abs(M.coreShare(8e-7, 50) / 8e-7 - 1) < 1e-9); assert.equal(M.coreShare(0.04, 400), 0.04, 'the blows of a boss stay as they are'); assert.ok(M.coreShare(1e-6, 328) < M.coreShare(2e-6, 328), 'a tougher reactor still lasts longer');
  const s = M.newSave(); s.wave = s.best = 327; s.modules = { refineria: 60 }; const inc = M.waveIncome(328, s); assert.ok(Math.abs(17 * inc * M.repairK(17 * inc, s) - M.REPAIR_ALL * inc) < inc * 1e-6); assert.equal(M.repairK(inc * 0.1, s), 1);
  assert.equal(M.wavePower(80), 0); assert.ok(M.wavePower(400) >= 100); s.reactor = 10; const p = M.powerCap(s); s.wave = 250; assert.equal(M.powerCap(s), p, 'falling back never takes energy away');
  for (const [type, e] of Object.entries(M.EVOLUTIONS)) { assert.ok(M.RESEARCH[e.research].wave >= 330); assert.ok(M.structureStats(type, 40, { [e.research]: 1 }).dmg > 1.9 * M.structureStats(type, 40, {}).dmg); }
});

test('new systems open one at a time, also for whoever was already far along', () => {
  const old = M.normaliseSave({ v: 5, wave: 327, best: 327 }); assert.equal(old.drip, 328); const at = M.DRIP.map(d => M.opensAt(old, d.id)); assert.ok(M.isOpen(old, 'grenade') && !M.isOpen(old, 'orbital'));
  const after = [...new Set(at)].sort((a, b) => a - b); for (let i = 1; i < after.length; i++) assert.ok(after[i] - after[i - 1] >= 1); assert.equal(M.normaliseSave(old).drip, 328, 'fixed the day it arrives'); assert.equal(M.normaliseSave({ v: 5, wave: 3 }).drip, 0); assert.equal(M.opensAt(M.newSave(), 'monolith'), 120);
});

// ---------- Núcleo gráfico and drawing in series ----------
const nucleoRun = (n, secs, model, calm = false) => { for (let t = 0; t < secs;) { const [gap, work] = model(n.levels); n.frame(gap, work, calm); t += gap; } };
test('the graphics core gives way until the frames are there, guards what you asked and stops at what fits', async () => {
  const { Nucleo, IDS } = await import('../control/deriva/fluidez.js');
  // A modest graphics card: every notch of sharpness and shadows costs; the processor is fine. The screen shows 60.
  const card = l => [Math.max(1 / 60, 0.008 + l.nitidez * 0.005 + l.sombras * 0.003), 0.004];
  const n = new Nucleo({ glow: false }); nucleoRun(n, 60, card); assert.ok(n.fps >= 55, `se queda en ${n.fps}`); assert.equal(n.levels.luces, 3, 'the lights (a hitch) are never touched in the middle of a wave');
  const g = new Nucleo({ guard: 'nitidez' }); nucleoRun(g, 12, card); assert.equal(g.levels.nitidez, 3, 'the guarded one goes last');
  const cuts = []; n.onChange = (id, v, from) => cuts.push(v - from); nucleoRun(n, 300, card); assert.ok(cuts.length < 14, `no baila: ${cuts.length} cambios en 5 minutos`);
  // When the fight calms down the power comes back.
  const back = new Nucleo({ levels: Object.fromEntries(IDS.map(id => [id, 1])) }); nucleoRun(back, 240, () => [1 / 60, 0.003]); assert.ok(IDS.filter(id => id !== 'luces').every(id => back.levels[id] === 3));
});
test('the graphics core does not punish a screen that only shows 30, nor a game that was away, and by hand it keeps still', async () => {
  const { Nucleo, normaliseCore, IDS, VALUES, SYSTEMS } = await import('../control/deriva/fluidez.js');
  const n = new Nucleo(null); nucleoRun(n, 60, () => [1 / 30, 0.004]); assert.ok(IDS.filter(id => id !== 'luces').every(id => n.levels[id] === 3), JSON.stringify(n.levels)); assert.ok(n.cap < 31);
  const a = new Nucleo(null); for (let i = 0; i < 50; i++) a.frame(5, 0.004); assert.deepEqual(a.levels, normaliseCore(null).levels);
  const h = new Nucleo(null); h.preset('equilibrado'); nucleoRun(h, 30, () => [0.1, 0.05]); assert.equal(h.presetNow(), 'equilibrado'); assert.equal(h.auto, false);
  const junk = normaliseCore({ target: 7, guard: 'toString', levels: { nitidez: 9, sombras: '1', luces: -1 } }); assert.equal(junk.target, 60); assert.equal(junk.guard, 'nada'); assert.deepEqual([junk.levels.nitidez, junk.levels.sombras, junk.levels.luces], [3, 1, 3]);
  for (const id of IDS) { assert.equal(VALUES[id].length, 4); assert.equal(SYSTEMS[id].levels.length, 4); }
});
test('drawing in series: equal pieces share geometry, go in one draw and everything is left as it was', async () => {
  const THREE = await import('../control/vendor/three.module.min.js'), V = await import('../control/deriva/models.js'), { Batcher } = await import('../control/deriva/batch.js');
  const cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400); cam.position.set(0, 17, 16); cam.lookAt(0, 0, 0);
  const scene = new THREE.Scene(), walls = Array.from({ length: 12 }, (_, i) => { const m = V.bake(V.structure('wall', 5)); m.position.set(i < 10 ? i - 5 : 200, 0, 0); m.userData.cull = 1.6; scene.add(m); return m; });
  const geos = new Set(); for (const w of walls) w.traverse(o => o.isMesh && o.geometry.type === 'BufferGeometry' && geos.add(o.geometry)); let per = 0; walls[0].traverse(o => { if (o.isMesh && o.geometry.type === 'BufferGeometry') per++; }); assert.equal(geos.size, per, 'twelve equal walls, one copy of each shape');
  const b = new Batcher(cam), kids = scene.children.length; let seen = null;
  b.render({ render: s => { seen = { calls: b.root.children.length, n: Math.max(...b.root.children.map(m => m.count)), hidden: walls.every(w => !w.visible), in: s.children.includes(b.root) }; } }, scene);
  assert.ok(seen.in && seen.hidden && seen.n >= 10 && seen.calls <= 12, JSON.stringify(seen)); assert.equal(b.stats.culled, 2, 'the two far away are skipped');
  assert.equal(scene.children.length, kids); assert.ok(walls.every(w => w.visible)); walls[0].traverse(o => assert.equal(o.layers.mask, 1)); assert.equal(scene.matrixWorldAutoUpdate, true);
  assert.throws(() => b.render({ render: () => { throw new Error('x'); } }, scene)); assert.ok(walls.every(w => w.visible) && scene.children.length === kids, 'also after an error');
});

test('the escort of a great boss is marked so the page can tell it apart', () => {
  const s = { ...M.newSave(), wave: 99, best: 99, modules: { taller: 5, lab: 5 } }, list = M.waveSchedule(100, s).filter(e => M.ENEMIES[e.type].boss); assert.equal(list.length, 1); assert.equal(list[0].escort, true);
});

test('El Pasillo is gone for good and a game remembers the version it was saved with', () => {
  const s = M.normaliseSave({ ...M.newSave(), pasillo: { stars: { p1: 3 } }, ver: '20270101a' });
  assert.equal(s.pasillo, undefined); assert.equal(s.ver, '20270101a'); assert.equal(M.normaliseSave({ ...M.newSave(), ver: '<script>' }).ver, undefined);
});

test('the map grew to ±80 and the floor the Tragamundos ate is kept on the same tiles', () => {
  const s = { ...M.newSave(), wave: 300, best: 300, modules: { taller: 1, lab: 1, refineria: 1, radio: 1 } }; delete s.gk;
  const old = (x, z) => (x + 50) * 101 + (z + 50), tiles = [[-8, 25], [25, -5], [-27, 0]];
  const n = M.normaliseSave({ ...s, eaten: tiles.map(([x, z]) => old(x, z)) });
  assert.equal(n.gk, 1); assert.deepEqual([...n.eaten].sort(), tiles.map(([x, z]) => M.tileKey(x, z)).sort());
  assert.deepEqual(M.normaliseSave(n).eaten, n.eaten, 'a save already turned over stays as it is');
});

test('the modules of the Eclipse: energy, three breaches each and the assault dock is bought', () => {
  const at = (w, mods = {}) => M.normaliseSave({ ...M.newSave(), wave: w, best: w, reactor: 40, modules: { taller: 1, lab: 1, refineria: 1, radio: 1, ...mods } });
  const s = at(480); assert.ok(s.modules.canon && s.modules.colmena && !s.modules.asalto, 'the cannon and the hive dock by themselves');
  assert.equal(M.moduleState(at(374), 'asalto'), 'locked'); assert.equal(M.moduleState(at(375), 'asalto'), 'available'); assert.equal(M.moduleState(at(380, { refineria: 0 }), 'asalto'), 'locked');
  const b = at(480, { asalto: 1 }); assert.equal(M.moduleEnergy(b), 40 + 45 + 45);
  for (const id of ['bahia-e', 'tiro-s', 'panal-w']) assert.ok(M.activeHatches(b).some(h => h.id === id), id);
  for (const id of ['dock-e', 'garden-s', 'conduit-end']) assert.ok(!M.activeHatches(b).some(h => h.id === id), `${id} is sealed`);
  assert.ok(M.canonShot(b).every < 20 && M.hiveSwarm(b).n >= 4);
});

test('energy: jumps at the milestones, 1 per turret from 400 and Armonía levels them up', () => {
  assert.equal(M.energyJumps(99), 0); assert.ok(M.energyJumps(100) >= 8 && M.energyJumps(365) > M.energyJumps(300)); assert.equal(M.energyJumps(1e7) > 0, true);
  const s = { ...M.newSave(), wave: 398, structures: [{ type: 'rocket', x: 0, z: 0, lvl: 1 }, { type: 'pulse', x: 1, z: 0, lvl: 1 }], robots: [] };
  assert.equal(M.powerUsed(s), 6); assert.equal(M.powerUsed({ ...s, wave: 399 }), 2); assert.equal(M.powerUsed({ ...s, wave: 399, mission: 'vega' }), 6);
  const r = { armonia: 30 }; assert.ok(M.harmonyK('pulse', r) > 4.5 && M.harmonyK('rocket', r) === 1 && M.harmonyK('wall', r) === 1);
});

test('the armoury: parts trade something for something, are bought once and the save keeps them', () => {
  const s = { ...M.newSave(), wave: 320, best: 320 };
  for (const [slot] of M.RIFLE_SLOTS) for (const [id, p] of Object.entries(M.RIFLE_PARTS[slot])) { assert.ok(p.name && p.text, id); if (p.wave) { assert.ok(M.partCost(s, slot, id) > 0); const k = M.rifleK({ ...s, rifle: { on: { [slot]: id }, own: [`${slot}:${id}`] } }); assert.ok(k > 0.6 && k < 2.2, `${id} ${k}`); } }
  const bad = M.normaliseSave({ ...s, rifle: { on: { b: 'gauss', m: 'nope' }, own: ['b:largo', 'x:y', 7] } }); assert.deepEqual(bad.rifle, { on: {}, own: ['b:largo'] }, 'what was not bought cannot be on');
  const ok = M.normaliseSave({ ...s, rifle: { on: { b: 'largo' }, own: ['b:largo'] } }); assert.equal(M.rifleBuild(ok).b, 'largo'); assert.equal(M.normaliseSave(ok).rifle.on.b, 'largo');
  assert.ok(!M.partOpen({ ...s, wave: 5, best: 5 }, 'b', 'gauss') && M.partOpen(s, 'b', 'gauss'));
});

test('assault API: the dock is needed, the base is a clean picture and the friend is told once', async () => {
  const { env } = database(), santi = { id: 'u2', username: 'Santi' }, cesar = { id: 'u1', username: 'Cesar' };
  const a = { ...M.newSave(), wave: 380, best: 380, modules: { taller: 1, lab: 1, refineria: 1, asalto: 1 } }, b = { ...M.newSave(), wave: 60, best: 60, structures: [{ type: 'pulse', x: -12, z: 2, lvl: 3, hp: 1 }] };
  await call(env, cesar, { version: 0, save: a }); await call(env, santi, { version: 0, save: b });
  const go = (user, body, q = '') => raidsApi({ env, data: { session: { user, csrfToken: 'csrf' } }, request: new Request(`https://example.test/control/api/deriva/raids${q}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'csrf' }, body: JSON.stringify(body) } : {}) });
  assert.equal((await go(santi, null, '?base=Cesar')).status, 400, 'no dock');
  const { base } = await (await go(cesar, null, '?base=Santi')).json(); assert.deepEqual(base.structures, [['pulse', -12, 2, 3]]); assert.equal(base.scrap, undefined); assert.equal(base.research, undefined);
  assert.ok((await (await go(cesar, { action: 'assault', to: 'Santi', result: { won: true, broke: 999, core: -4 } })).json()).ok);
  const news = (await (await go(santi)).json()).assaulted; assert.deepEqual([news[0].from, news[0].won, news[0].broke, news[0].core], ['Cesar', true, 100, 0]);
  await go(santi, { action: 'seen' }); assert.equal((await (await go(santi)).json()).assaulted.length, 0);
  const s = M.normaliseSave({ ...a, asl: { Santi: 379 } }); assert.equal(M.assaultWait(s, 'Santi'), 3); assert.equal(M.assaultWait(s, 'Otro'), 0);
});

test('gifted Vítreos: every wave from 12 brings a few more, on top of the wave and within their share', () => {
  const s = { ...M.newSave(), modules: { taller: 1, lab: 1, refineria: 1, radio: 1 } };
  for (const n of [5, 12, 40, 100, 187, 366, 600]) { const w = M.waveSchedule(n, s), g = w.filter(e => e.gift); assert.equal(g.length, M.giftCount(n), `wave ${n}`); if (!g.length) continue; for (const e of g) assert.ok(M.GIFTS[e.gift].from <= n && e.extra && !M.ENEMIES[e.type].boss);
    const own = M.waveLife(w, n), add = g.reduce((t, e) => t + M.ENEMIES[e.type].hp * M.hpScale(n) * e.hk, 0); assert.ok(add < own * 0.45, `${n}: ${add / own}`); }
});

test('no wave can go on for ever: cures share one purse and those left crumble', async () => {
  const M = await import('../control/deriva-model.js'), fs = await import('node:fs'); assert.ok(M.MEND.rate <= 0.03 && M.MEND.life <= 1 && M.MEND.bossRate < M.MEND.rate);
  let left = 1, t = 0; while (left > 0 && t < 400) { t += 0.5; left -= M.wearShare(t) * 0.5; } assert.ok(t > 40 && t < 90, `${t}`); assert.equal(M.wearK(-5), 1); assert.ok(M.wearK(60) > 8);
  for (const f of ['engine', 'dones', 'gear']) assert.doesNotMatch(fs.readFileSync(new URL(`../control/deriva/${f}.js`, import.meta.url), 'utf8'), /[eo]\.hp = Math\.min\([eo]\.maxHp, [eo]\.hp \+ [eo]\.maxHp \* (?:0\.0[234]|M\.MONO_HEAL|this\.bloodK)/);
});
test('the glow is the first thing the graphics core gives up, and only exists with everything full', async () => {
  const { Nucleo } = await import('../control/deriva/fluidez.js'), n = new Nucleo(null); assert.ok(n.shines); for (let i = 0; i < 400 && n.glow; i++) n.frame(1 / 40, 0.004); assert.equal(n.glow, false); assert.ok(Object.values(n.levels).every(v => v === 3), 'before touching anything else'); assert.equal(new Nucleo(JSON.parse(JSON.stringify(n))).glow, false, 'remembered');
  n.preset('bonito'); assert.ok(n.shines); n.set('luces', 2); assert.ok(!n.shines);
});
test('each family dies its own way, and every way ends', async () => {
  const { die, wayOf, SECS } = await import('../control/deriva/muertes.js'), T = await import('../control/vendor/three.module.min.js'), used = new Set(); for (const d of Object.values(M.ENEMIES)) used.add(wayOf(d, 0.2)).add(wayOf(d, 0.8)); assert.deepEqual([...used].sort(), Object.keys(SECS).sort());
  for (const way of used) for (const dt of [1 / 60, 0.3]) { const d = { m: new T.Object3D(), t: 0, way, s0: 1, x0: 0, y0: 0.9, z0: 0, yaw: 0, ax: 1, az: 0, rz: 0.5, side: 1 }; let n = 0; for (; n < 200; n++) { d.t += dt; const over = die(d); assert.ok([...d.m.position, ...d.m.scale].every(Number.isFinite)); if (over) break; } assert.ok(n < 80, way); }
});
