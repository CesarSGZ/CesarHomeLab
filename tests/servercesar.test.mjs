import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {checkConfig, sendMagicPacket, probe, powerStatus, sanitiseReport, appHealth, requireServerAgent, queuePowerCommand, agentExchange, agentPublicIp, wakeTargets, wakeResult, plugToken, requirePlug, plugExchange, queuePowerOn, cloudDeviceId, checkCloudConfig, cloudPowerOn, touchReport, readReport, saveReport, readEnergy, importCloudEnergy, SLOT_MS} from '../functions/_lib/servercesar.js';
import {userCan, constantTimeEqual} from '../functions/_lib/auth.js';

// Minimal D1 stand-in for the power command queue: answers the handful of statements servercesar.js issues.
function fakeDb({reportAt = null, wolPath = {ok: true, at: reportAt}} = {}) {
  const commands = [];
  const run = (sql, args) => {
    if (sql.startsWith('SELECT report')) return reportAt == null ? null : {report: JSON.stringify({apps: {}, wolPath}), received_at: reportAt};
    if (sql.startsWith('SELECT id, type, status')) return [...commands].sort((a, b) => b.requested_at - a.requested_at)[0] || null;
    if (sql.startsWith('INSERT INTO servercesar_commands')) { commands.push({id: args[0], type: args[1], status: 'queued', requested_by: args[2], requested_at: args[3]}); return {meta: {changes: 1}}; }
    if (sql.startsWith("UPDATE servercesar_commands SET status = 'expired'")) { commands.filter(c => c.status === 'queued' && c.requested_at < args[0]).forEach(c => { c.status = 'expired'; }); return {meta: {}}; }
    if (sql.startsWith('SELECT id, type')) return commands.filter(c => c.status === 'queued' && (!sql.includes('type IN') || ['reboot', 'shutdown'].includes(c.type))).sort((a, b) => a.requested_at - b.requested_at)[0] || null;
    if (sql.startsWith("UPDATE servercesar_commands SET status = 'claimed'")) { const c = commands.find(c => c.id === args[1] && c.status === 'queued'); if (c) { c.status = 'claimed'; c.claimed_at = args[0]; } return {meta: {changes: c ? 1 : 0}}; }
    if (sql.startsWith('UPDATE servercesar_commands SET status = ?')) { const c = commands.find(c => c.id === args[3] && c.status === 'claimed'); if (c) { c.status = args[0]; c.result = args[2]; } return {meta: {changes: c ? 1 : 0}}; }
    throw new Error('unexpected SQL ' + sql);
  };
  const prepare = sql => { let args = []; const s = {bind: (...a) => { args = a; return s; }, first: async () => run(sql, args), run: async () => run(sql, args)}; return s; };
  return {prepare, commands};
}

test('agent report keeps only known apps and fields', () => {
  const r = sanitiseReport({cpu: 12.345, ram: 140, bootTime: 1, apps: {claude: {running: true, signedIn: true, version: '2.1', evil: '<script>'}, unknownapp: {running: true}}});
  assert.deepEqual(Object.keys(r.apps), ['claude']);
  assert.equal(r.apps.claude.evil, undefined);
  assert.equal(r.cpu, 12.3);
  assert.equal(r.ram, null);
  assert.equal(appHealth(r.apps.claude), 'ok');
  assert.equal(appHealth({running: true, signedIn: false}), 'warn');
  assert.equal(appHealth({running: false, signedIn: true}), 'down');
  assert.equal(appHealth({running: true, signedIn: true, service: 'stopped'}), 'down');
  assert.equal(appHealth(undefined), 'down');
});

test('wake outcomes distinguish network, backup timer and unconfirmed boots', () => {
  const at = 1_000_000_000;
  const wake = {at, ok: 1};
  const report = {bootTime: at - 100_000, resumeTime: at + 30_000,
    lastResume: {at: at + 30_000, kind: 'network', from: 'S3'}};
  assert.equal(wakeResult(report, wake, at + 60_000), 'network');
  assert.equal(wakeResult({...report, lastResume: {...report.lastResume, kind: 'timer'}}, wake), 'timer');
  assert.equal(wakeResult({...report, lastResume: null}, wake), 'returned_unconfirmed');
  assert.equal(wakeResult({...report, bootTime: at + 50_000}, wake), 'returned_unconfirmed');
  assert.equal(wakeResult({...report, lastResume: {...report.lastResume, at: at - 100}}, wake), 'returned_unconfirmed');
  assert.equal(wakeResult({bootTime: at - 100_000}, wake, at + 60_000), 'pending');
  assert.equal(wakeResult(null, wake, at + 600_000), 'no_confirmation');
  assert.equal(wakeResult(report, {...wake, ok: 0}), 'send_failed');
});

test('resume evidence is bounded and rejects arbitrary source kinds', () => {
  const valid = {at: 1_000_000, kind: 'timer', from: 'S4'};
  assert.deepEqual(sanitiseReport({lastResume: {...valid, secret: 'not sent'}}).lastResume, valid);
  assert.deepEqual(sanitiseReport({lastResume: {at: -1, kind: 'success', from: 'S5'}}).lastResume,
    {at: null, kind: 'unknown', from: null});
  assert.equal(sanitiseReport({}).lastResume, null);
});

test('Wake-on-LAN also targets the public IP the agent last reported from', () => {
  const req = ip => new Request('https://x', {headers: ip ? {'cf-connecting-ip': ip} : {}});
  assert.equal(agentPublicIp(req('203.0.113.7')), '203.0.113.7');
  assert.equal(agentPublicIp(req('2a0c:5a80::1')), null);
  assert.equal(agentPublicIp(req('')), null);
  assert.deepEqual(wakeTargets({host: 'home.example.org'}, {publicIp: '203.0.113.7'}), ['home.example.org', '203.0.113.7']);
  assert.deepEqual(wakeTargets({host: 'home.example.org'}, null), ['home.example.org']);
  assert.deepEqual(wakeTargets({host: '203.0.113.7'}, {publicIp: '203.0.113.7'}), ['203.0.113.7']);
});

test('the ServerCesar agent token is separate and must be long', () => {
  const req = token => new Request('https://x/api/agent/servercesar', {headers: {authorization: 'Bearer ' + token}});
  const token = 'a'.repeat(40);
  assert.equal(requireServerAgent(req(token), {SERVERCESAR_AGENT_TOKEN: token}, constantTimeEqual), true);
  assert.equal(requireServerAgent(req('short'), {SERVERCESAR_AGENT_TOKEN: 'short'}, constantTimeEqual), false);
});

test('reboot: needs a live agent, is handed out once, has a cooldown and records the result', async () => {
  const now = 1_000_000_000;
  // a silent agent does not block the order (owner's decision): it waits in the queue
  assert.equal((await queuePowerCommand(fakeDb(), 'reboot', 'CesarVapor', now)).agentOffline, true);
  assert.equal((await queuePowerCommand(fakeDb({reportAt: now - 400_000}), 'reboot', 'CesarVapor', now)).agentOffline, true);
  const db = fakeDb({reportAt: now - 10_000});
  const queued = await queuePowerCommand(db, 'reboot', 'CesarVapor', now);
  assert.equal(queued.ok, true);
  assert.equal((await queuePowerCommand(db, 'reboot', 'CesarVapor', now + 1000)).error, 'cooldown');
  const command = await agentExchange(db, null, now + 5000);
  assert.deepEqual(command, {id: queued.id, type: 'reboot'});
  assert.equal(await agentExchange(db, null, now + 6000), null);
  await agentExchange(db, {id: queued.id, ok: true, detail: 'shutdown /r programado'}, now + 7000);
  assert.equal(db.commands[0].status, 'succeeded');
});

test('verified shutdown can be queued with a recent WOL route', async () => {
  const now = 1_000_000_000;
  const db = fakeDb({reportAt: now});
  assert.equal((await queuePowerCommand(db, 'format-c', 'CesarVapor', now)).error, 'invalid_action');
  assert.equal((await queuePowerCommand(db, 'shutdown', 'CesarVapor', now)).ok, true);
  assert.equal(db.commands.length, 1);
});

test('"Apagar" is allowed even when the Internet power-on route is not verified (owner decision)', async () => {
  const now = 1_000_000_000;
  assert.equal((await queuePowerCommand(fakeDb({reportAt: now, wolPath: null}), 'shutdown', 'CesarVapor', now)).ok, true);
  assert.equal((await queuePowerCommand(fakeDb({reportAt: now, wolPath: {ok: false, at: now}}), 'shutdown', 'CesarVapor', now)).ok, true);
  assert.equal((await queuePowerCommand(fakeDb({reportAt: now, wolPath: {ok: true, at: now - 13 * 3600_000}}), 'shutdown', 'CesarVapor', now)).ok, true);
  // a silent agent does not block it either: the order waits in the queue
  assert.equal((await queuePowerCommand(fakeDb({reportAt: now - 400_000}), 'shutdown', 'CesarVapor', now)).ok, true);
  // a reboot comes back on its own, so it does not need the route
  assert.equal((await queuePowerCommand(fakeDb({reportAt: now, wolPath: null}), 'reboot', 'CesarVapor', now)).ok, true);
});

test('a forgotten queued reboot expires instead of firing hours later', async () => {
  const now = 1_000_000_000;
  const db = fakeDb({reportAt: now});
  await queuePowerCommand(db, 'reboot', 'CesarVapor', now);
  assert.equal(await agentExchange(db, null, now + 16 * 60_000), null);
  assert.equal(db.commands[0].status, 'expired');
});

test('a fresh agent report alone marks ServerCesar as online, even without a Wake-on-LAN config', async () => {
  const db = {prepare: () => ({first: async () => null})};
  const now = Date.now();
  assert.deepEqual(await powerStatus(db, null, null, now, now - 5000), {state: 'online', via: 'agent', agentLastSeen: now - 5000, probed: []});
  assert.equal((await powerStatus(db, null, null, now, now - 400_000)).state, 'unconfigured');
});

test('configuration is validated and normalised', () => {
  const ok = checkConfig({mac: 'aa:bb:cc:dd:ee:ff', host: 'Example.DuckDNS.org', wolPort: '9', probePorts: '3389, 25565 3389'});
  assert.deepEqual(ok, {ok: true, config: {mac: 'AA-BB-CC-DD-EE-FF', host: 'example.duckdns.org', wolPort: 9, probePorts: [3389, 25565]}});
  assert.equal(checkConfig({mac: 'nope', host: 'a.org', wolPort: 9}).error, 'invalid_mac');
  assert.equal(checkConfig({mac: 'AA-BB-CC-DD-EE-FF', host: 'bad host', wolPort: 9}).error, 'invalid_host');
  assert.equal(checkConfig({mac: 'AA-BB-CC-DD-EE-FF', host: 'a.org', wolPort: 70000}).error, 'invalid_wol_port');
  assert.equal(checkConfig({mac: 'AA-BB-CC-DD-EE-FF', host: 'a.org', wolPort: 9, probePorts: '25'}).error, 'invalid_probe_ports');
});

test('the magic packet is relayed through depicus with the same form the website uses', async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = {url, init}; return new Response(JSON.stringify({line0: 'Magic packet sent to example.org:9'})); };
  const r = await sendMagicPacket({mac: 'AA-BB-CC-DD-EE-FF', host: 'example.org', wolPort: 9}, fetchImpl);
  assert.equal(seen.url, 'https://www.depicus.com/wake-on-lan/woli-ajax.php');
  assert.equal(seen.init.method, 'POST');
  const form = new URLSearchParams(String(seen.init.body));
  assert.deepEqual(Object.fromEntries(form), {macaddress: 'AA-BB-CC-DD-EE-FF', ip: 'example.org', subnet: '255.255.255.255', port: '9', secureon: ''});
  assert.deepEqual(r, {ok: true, message: 'Magic packet sent to example.org:9'});
  const bad = await sendMagicPacket({mac: 'AA-BB-CC-DD-EE-FF', host: 'example.org', wolPort: 9}, async () => new Response('down', {status: 503}));
  assert.equal(bad.ok, false);
});

test('status: an open probe port or a fresh agent heartbeat means the PC is on', async () => {
  const connect = ({port}) => ({opened: port === 3389 ? Promise.resolve() : Promise.reject(new Error('refused')), close() {}});
  assert.equal(await probe('example.org', [25565, 3389], connect), 3389);
  assert.equal(await probe('example.org', [25565], connect), null);
  const db = lastSeen => ({prepare: () => ({first: async () => ({last_seen: lastSeen})})});
  const cfg = {host: 'example.org', probePorts: [3389]};
  assert.deepEqual(await powerStatus(db(0), cfg, connect), {state: 'online', via: 'port 3389', agentLastSeen: null, probed: [3389]});
  assert.equal((await powerStatus(db(0), {...cfg, probePorts: []}, connect, Date.now(), Date.now() - 5000)).via, 'agent');
  assert.equal((await powerStatus(db(0), {...cfg, probePorts: [80]}, connect)).state, 'no-response');
  assert.equal((await powerStatus(db(0), null, connect)).state, 'unconfigured');
});

test('only the owner can wake ServerCesar and the home address never lands in the repository', async () => {
  assert.equal(userCan({username: 'CesarVapor'}, 'servercesar:wake'), true);
  assert.equal(userCan({username: 'SuperSanti86'}, 'servercesar:wake'), false);
  const files = ['functions/_lib/servercesar.js', 'control/servercesar.js', 'control/index.html', ...(await readdir(new URL('../functions/control/api/servercesar/', import.meta.url))).map(f => 'functions/control/api/servercesar/' + f)];
  for (const f of files) {
    const text = await readFile(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /B4-2E-99|cesarvapor\.duckdns/i, f + ' must not contain the home MAC or host');
  }
});

test('mission control sidebar scrolls when the module list is long', async () => {
  const css = await readFile(new URL('../control/flight-control.css', import.meta.url), 'utf8');
  assert.match(css, /\.sidebar nav\{flex:1 1 auto;min-height:0;overflow-y:auto/);
});

test('defaults come from encrypted deployment secrets and a saved override wins', async () => {
  const {readConfig, envConfig} = await import('../functions/_lib/servercesar.js');
  const env = {SERVERCESAR_MAC: 'aa:bb:cc:dd:ee:ff', SERVERCESAR_HOST: 'home.example.org', SERVERCESAR_WOL_PORT: '9', SERVERCESAR_PROBE_PORTS: '3389'};
  assert.deepEqual(envConfig(env), {mac: 'AA-BB-CC-DD-EE-FF', host: 'home.example.org', wolPort: 9, probePorts: [3389], source: 'secrets'});
  assert.equal(envConfig({}), null);
  const db = row => ({prepare: () => ({first: async () => row})});
  assert.equal((await readConfig(db(null), env)).source, 'secrets');
  const saved = await readConfig(db({mac: 'AA-AA-AA-AA-AA-AA', host: 'other.example.org', wol_port: 7, probe_ports: '', updated_at: 1}), env);
  assert.equal(saved.host, 'other.example.org'); assert.equal(saved.source, 'mission-control');
});

test('a bare heartbeat only refreshes the report timestamp and asks for a full report when none is stored', async () => {
  const {onRequest} = await import('../functions/api/agent/servercesar.js');
  const token = 'h'.repeat(40);
  const run = async (stored) => {
    const writes = [];
    const db = {
      prepare: (sql) => {
        let args = [];
        const s = {bind: (...a) => { args = a; return s; },
          run: async () => { writes.push(sql); return {meta: {changes: sql.startsWith('UPDATE servercesar_report') ? (stored ? 1 : 0) : 0}}; },
          first: async () => null};
        return s;
      },
      batch: async () => [],
    };
    const request = new Request('https://x/api/agent/servercesar', {method: 'POST', headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json'}, body: JSON.stringify({heartbeat: true})});
    const response = await onRequest({request, env: {SERVERCESAR_AGENT_TOKEN: token, CONTROL_DB: db}});
    return {body: await response.json(), writes};
  };
  const withRow = await run(true);
  assert.equal(withRow.body.needReport, false);
  assert.ok(withRow.writes.some((s) => s.startsWith('UPDATE servercesar_report SET received_at = ?, report = json_patch')));
  assert.ok(!withRow.writes.some((s) => s.startsWith('INSERT INTO servercesar_report')), 'a heartbeat never rewrites the report');
  assert.equal((await run(false)).body.needReport, true);
});

// D1 stand-in for the plug: one plug row, the agent report and the poweron queue.
function plugDb({reportAt = null, plugAt = null} = {}) {
  const commands = [];
  let plug = plugAt == null ? null : {output: 1, apower: 2, received_at: plugAt};
  const run = (sql, args) => {
    if (sql.startsWith('SELECT report')) return reportAt == null ? null : {report: JSON.stringify({apps: {}}), received_at: reportAt};
    if (sql.startsWith('SELECT output')) return plug;
    if (sql.startsWith('INSERT INTO servercesar_plug')) { plug = {output: args[0], apower: args[1], received_at: args[2]}; return {meta: {changes: 1}}; }
    if (sql.startsWith('SELECT id, status')) return [...commands].filter(c => c.type === 'poweron').sort((a, b) => b.requested_at - a.requested_at)[0] || null;
    if (sql.startsWith('INSERT INTO servercesar_commands')) { commands.push({id: args[0], type: 'poweron', status: 'queued', requested_by: args[1], requested_at: args[2]}); return {meta: {changes: 1}}; }
    if (sql.startsWith("UPDATE servercesar_commands SET status = 'expired'")) return {meta: {}};
    if (sql.startsWith('SELECT id, type')) return commands.filter(c => c.status === 'queued' && ['reboot', 'shutdown'].includes(c.type))[0] || null;
    if (sql.startsWith('SELECT id FROM')) return commands.filter(c => c.status === 'queued' && c.type === 'poweron' && c.requested_at > args[0])[0] || null;
    if (sql.startsWith("UPDATE servercesar_commands SET status = 'claimed'")) { const c = commands.find(c => c.id === args[1] && c.status === 'queued'); if (c) c.status = 'claimed'; return {meta: {changes: c ? 1 : 0}}; }
    if (sql.startsWith('UPDATE servercesar_commands SET status = ?')) { const c = commands.find(c => c.id === args[3] && c.status === 'claimed'); if (c) { c.status = args[0]; c.result = args[2]; } return {meta: {changes: c ? 1 : 0}}; }
    throw new Error('unexpected SQL ' + sql);
  };
  const prepare = sql => { let args = []; const s = {bind: (...a) => { args = a; return s; }, first: async () => run(sql, args), run: async () => run(sql, args)}; return s; };
  return {prepare, commands, get plug() { return plug; }};
}

test('the plug token is derived from the agent secret and differs from it', async () => {
  const env = {SERVERCESAR_AGENT_TOKEN: 'a'.repeat(40)};
  const token = await plugToken(env);
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.notEqual(token, env.SERVERCESAR_AGENT_TOKEN);
  const req = t => new Request('https://x/api/agent/servercesar-plug', {headers: {authorization: 'Bearer ' + t}});
  assert.equal(await requirePlug(req(token), env, constantTimeEqual), true);
  assert.equal(await requirePlug(req(env.SERVERCESAR_AGENT_TOKEN), env, constantTimeEqual), false);
  assert.equal(await plugToken({SERVERCESAR_AGENT_TOKEN: 'short'}), null);
});

test('power-on: needs an online plug and an offline PC, goes only to the plug, once, and records the result', async () => {
  const now = 2_000_000_000;
  assert.equal((await queuePowerOn(plugDb(), 'CesarVapor', now)).error, 'plug_offline');
  assert.equal((await queuePowerOn(plugDb({plugAt: now - 10_000, reportAt: now - 10_000}), 'CesarVapor', now)).error, 'already_on');
  const db = plugDb({plugAt: now - 10_000, reportAt: now - 3_600_000});
  const queued = await queuePowerOn(db, 'CesarVapor', now);
  assert.equal(queued.ok, true);
  assert.equal((await queuePowerOn(db, 'CesarVapor', now + 1000)).error, 'cooldown');
  assert.equal(await agentExchange(db, null, now + 2000), null);
  assert.deepEqual(await plugExchange(db, {output: true, apower: 1.5}, now + 3000), {id: queued.id, type: 'poweron'});
  assert.equal(db.plug.apower, 1.5);
  assert.equal(await plugExchange(db, {output: true, apower: 1.5}, now + 4000), null);
  await plugExchange(db, {output: true, apower: 80, done: {id: queued.id, ok: true, detail: 'Corriente cortada 10 s'}}, now + 70_000);
  assert.equal(db.commands[0].status, 'succeeded');
});

test('Shelly Cloud fallback: config is validated, the device id comes from the plug, and 20 W is respected', async () => {
  assert.equal(cloudDeviceId('shellyplugsg3-AABBCCDDEEFF'), 'aabbccddeeff');
  assert.equal(cloudDeviceId('not-a-device'), null);
  assert.deepEqual(checkCloudConfig({server: 'https://shelly-123-eu.shelly.cloud/', key: 'k'.repeat(40)}), {ok: true, config: {server: 'shelly-123-eu.shelly.cloud', key: 'k'.repeat(40)}});
  assert.equal(checkCloudConfig({server: 'evil.example.com', key: 'k'.repeat(40)}).error, 'invalid_cloud_server');
  assert.equal(checkCloudConfig({server: 'shelly-1-eu.shelly.cloud', key: 'short'}).error, 'invalid_cloud_key');

  const cloud = {server: 'shelly-1-eu.shelly.cloud', key: 'k'.repeat(40), deviceId: 'aabbccddeeff'};
  const fakeFetch = (apower, online = true) => {
    const calls = [];
    const impl = async (url, init) => {
      calls.push({url: String(url), body: JSON.parse(init.body)});
      if (String(url).includes('/get?')) return new Response(JSON.stringify([{id: 'aabbccddeeff', online, status: {'switch:0': {output: true, apower}}}]));
      return new Response('');
    };
    return {impl, calls};
  };
  const running = fakeFetch(120);
  assert.equal((await cloudPowerOn(cloud, running.impl)).ok, false);
  assert.equal(running.calls.length, 1);
  const off = fakeFetch(1.2);
  assert.equal((await cloudPowerOn(cloud, off.impl)).ok, true);
  assert.deepEqual(off.calls[1].body, {id: 'aabbccddeeff', channel: 0, on: false, toggle_after: 10});
  assert.match(off.calls[1].url, /^https:\/\/shelly-1-eu\.shelly\.cloud\/v2\/devices\/api\/set\/switch\?auth_key=/);
  assert.equal((await cloudPowerOn(cloud, fakeFetch(1, false).impl)).ok, false);
  assert.equal((await cloudPowerOn({...cloud, deviceId: null}, off.impl)).ok, false);
});

// A real SQLite behind D1's interface, so the statements themselves are tested.
async function sqliteDb() {
  const sqlite = new DatabaseSync(':memory:');
  const prepare = sql => { let args = []; const s = {bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({results: sqlite.prepare(sql).all(...args)}), run: async () => ({meta: {changes: Number(sqlite.prepare(sql).run(...args).changes)}})}; return s; };
  const db = {prepare, batch: async list => { for (const s of list) await s.run(); }};
  await (await import('../functions/_lib/servercesar.js?' + Math.random())).ensureTables(db); // a fresh copy: tables are set up once per copy
  return db;
}

test('history: one row per quarter, hourly after two days, nothing after 32, and polls without energy add none', async () => {
  const db = await sqliteDb(), first = 1_000_000 * SLOT_MS;
  for (let q = 0; q <= 40 * 96; q++) await plugExchange(db, {output: true, apower: 60, energy: q * 15, volts: 230, temp: 30}, first + q * SLOT_MS + 20_000);
  const end = first + 40 * 96 * SLOT_MS;
  await plugExchange(db, {output: true, apower: 60}, end + 60_000);
  await plugExchange(db, {output: true, apower: 60, energy: 1}, end + 80_000);
  const rows = await readEnergy(db, end);
  assert.ok(rows.length > 880 && rows.length < 1050, String(rows.length));
  assert.deepEqual(rows.at(-1), [end + 20_000, 40 * 96 * 15, 230, 30]);
  assert.equal(rows.at(-1)[0] - rows.at(-2)[0], SLOT_MS);
  assert.equal(rows[1][0] - rows[0][0], 4 * SLOT_MS);
  assert.ok(end - rows[0][0] <= 32 * 86_400_000);
});

test('a heartbeat updates the live figures without touching the rest of the report', async () => {
  const db = await sqliteDb();
  assert.equal(await touchReport(db, {cpu: 5}), false);
  await saveReport(db, sanitiseReport({cpu: 1, ram: 2, bootTime: 7}), 1000);
  assert.equal(await touchReport(db, {cpu: 50, ram: 60.25, diskFreeGb: 'x'}, 2000), true);
  const report = await readReport(db);
  assert.deepEqual([report.cpu, report.ram, report.bootTime, report.receivedAt], [50, 60.3, 7, 2000]);
});

test('a plug reading newer than the last report tells the PC is off, and then it can be powered on at once', async () => {
  const now = 3_000_000_000, plug = {receivedAt: now - 20_000, output: true, apower: 1.4};
  const state = async (p, reportAt) => (await powerStatus(null, null, null, now, reportAt, p)).state;
  assert.equal(await state(plug, now - 60_000), 'off');
  assert.equal(await state(plug, now - 10_000), 'online');
  assert.equal(await state({...plug, apower: 60}, now - 60_000), 'online');
  assert.equal(await state({...plug, receivedAt: now - 600_000}, now - 900_000), 'unconfigured');
  assert.equal((await queuePowerOn(plugDb({plugAt: now - 20_000, reportAt: now - 60_000}), 'CesarVapor', now)).ok, true);
});

test('the plug script reports energy once per quarter, repeats it after a failed poll and never cuts a running PC', async () => {
  const code = await readFile(new URL('../server-agent/servercesar/shelly-plug.js', import.meta.url), 'utf8');
  const sent = [], sets = []; let unixtime = 9000, apower = 60, reply = {code: 200, body: '{"command":null}'}, tick;
  const Shelly = {
    getComponentStatus: k => k === 'sys' ? {unixtime} : {output: true, apower, voltage: 230, aenergy: {total: 5}, temperature: {tC: 30}},
    getDeviceInfo: () => ({id: 'shellyplugsg3-aabbccddeeff'}),
    call: (method, p, cb) => { if (method === 'KVS.Get') cb({value: 't'}); else if (method === 'HTTP.Request') { sent.push(JSON.parse(p.body)); cb(reply, 0); } else sets.push(p); },
  };
  new Function('Shelly', 'Timer', code)(Shelly, {set: (ms, repeat, fn) => { tick = fn; }});
  tick(); reply = {code: 500}; unixtime += 900; tick(); reply = {code: 200, body: '{"command":{"id":"1","type":"poweron"}}'}; tick();
  assert.deepEqual(sent.map(b => b.energy), [5, undefined, 5, 5]);
  assert.equal(sets.length, 0);
  apower = 1; tick();
  assert.deepEqual(sets, [{id: 0, on: false, toggle_after: 10}]);
  assert.equal(sent.at(-1).done.ok, false);
});

test('the older history comes from Shelly Cloud: hourly, in the account time zone, with its gaps, and only once', async () => {
  const db = await sqliteDb(), HOUR = 3_600_000, on = 500_000 * HOUR, local = t => new Date(t).toLocaleString('sv-SE', {timeZone: 'America/Chicago'});
  const cloud = {server: 'shelly-1-eu.shelly.cloud', key: 'k'.repeat(40), deviceId: 'aabbccddeeff'};
  await plugExchange(db, {output: true, apower: 60, energy: 100_000, volts: 230, temp: 30}, on + 20_000);
  const hours = new Map(); // 60 Wh every hour of the last 10 days, except one hour without data
  for (let i = 1; i <= 240; i++) hours.set(local(on - i * HOUR), i === 5 ? {missing: true} : {consumption: 60, voltage: 231});
  let calls = 0;
  const fetchImpl = async url => {
    calls++; const q = new URL(url).searchParams, history = [...hours].filter(([d]) => d >= q.get('date_from') && d <= q.get('date_to')).map(([datetime, h]) => ({datetime, ...h}));
    return new Response(JSON.stringify({timezone: 'America/Chicago', interval: 'hour', history}));
  };
  assert.equal(await importCloudEnergy(db, cloud, on + HOUR, fetchImpl, 0), 239);
  assert.ok(calls <= 34, 'stays under the subrequest limit');
  const rows = await readEnergy(db, on + HOUR);
  assert.equal(rows.length, 240);
  assert.deepEqual(rows[0].slice(0, 2), [on - 240 * HOUR, 100_000 - 239 * 60]);
  assert.deepEqual(rows.at(-2).slice(0, 2), [on - HOUR, 99_940]);
  assert.ok(!rows.some(([at]) => at === on - 5 * HOUR));
  await assert.rejects(importCloudEnergy(db, cloud, on, async () => new Response('', {status: 401}), 0), /401/);
});
