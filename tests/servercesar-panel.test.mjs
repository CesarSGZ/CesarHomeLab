import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../control/servercesar.js', import.meta.url), 'utf8');
const now = new Date(2027, 0, 20, 12, 0).getTime(), MIN = 60e3, HOUR = 60 * MIN;
const base = {canWake: true, shutdownEnabled: true, power: {state: 'online', via: 'agent'}, agent: {fresh: true, receivedAt: now - MIN, bootTime: now - 3 * HOUR}};

// Runs the shipped script through its public initialise/refresh path, without power requests.
async function panel(overrides = {}) {
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      hidden: false, disabled: false, dataset: {}, textContent: '', innerHTML: '',
      classList: {contains: () => false}, style: {setProperty() {}}, addEventListener() {}, querySelector: element,
    });
    return elements.get(selector);
  }
  const data = {...base, ...overrides}, window = {};
  runInNewContext(source, {
    window, Date: class extends Date {constructor(...a) {super(...(a.length ? a : [now]));} static now() {return now;}},
    document: {getElementById: element, addEventListener() {}, hidden: false}, localStorage: {getItem: () => null},
    addEventListener() {}, setTimeout: () => 1, clearTimeout() {}, fetch: async () => ({ok: true, json: async () => data}),
  });
  window.ServerCesar.initialise('test-csrf', data.canWake);
  await new Promise(setImmediate);
  return {get: element, ...window.ServerCesar};
}
const {view, usage} = await panel();
const look = overrides => { const v = view({...base, ...overrides}, now); return [v.state, v.label, v.order?.step]; };

test('every button stays usable whatever the cached state says; only the cooldowns block it', async () => {
  for (const lastPower of [null, {action: 'shutdown', status: 'queued', at: now - 10e3}, {action: 'shutdown', status: 'succeeded', at: now - 90e3, completedAt: now - 10e3}]) {
    const p = await panel({lastPower, agent: {...base.agent, fresh: false}});
    for (const id of ['#sc-wake', '#sc-reboot', '#sc-shutdown']) assert.equal(p.get(id).disabled, false);
  }
  assert.equal((await panel({canWake: false})).get('[data-sc-buttons]').hidden, true);
  assert.equal((await panel({power: {state: 'unconfigured'}})).get('#sc-wake').disabled, true);
  assert.equal((await panel({cooldownUntil: now + 30e3})).get('#sc-wake').disabled, true);
  assert.equal((await panel({powerCooldownUntil: now + 30e3})).get('#sc-reboot').disabled, true);
});

test('on, off and no signal are told apart', () => {
  assert.deepEqual(look({}), ['on', 'Encendido', undefined]);
  assert.deepEqual(look({power: {state: 'off'}, plug: {fresh: true, apower: 1.2}}), ['off', 'Apagado', undefined]);
  assert.deepEqual(look({power: {state: 'no-response'}, agent: {fresh: false, receivedAt: now - HOUR}}), ['lost', 'Sin señal', undefined]);
  assert.deepEqual(look({power: {state: 'no-response'}, agent: null, plug: {fresh: true, apower: 60}}), ['lost', 'Encendido, sin señal', undefined]);
});

test('a reboot, a shutdown and a power-on are followed step by step', () => {
  const reboot = (status, more) => look({lastPower: {action: 'reboot', status, at: now - 3 * MIN, claimedAt: now - 2 * MIN}, ...more});
  assert.deepEqual(reboot('queued'), ['busy', 'Orden en cola', 1]);
  assert.deepEqual(reboot('succeeded'), ['busy', 'Reiniciando', 2]);
  assert.deepEqual(reboot('succeeded', {agent: {...base.agent, bootTime: now - MIN}}), ['on', 'Encendido', 4]);

  const off = {action: 'shutdown', status: 'succeeded', at: now - 3 * MIN, completedAt: now - 90e3};
  assert.deepEqual(look({lastPower: {...off, completedAt: now - 10e3}}), ['busy', 'Apagando', 2]);
  assert.deepEqual(look({lastPower: off}), ['lost', 'Apagado sin confirmar', 2]);
  assert.deepEqual(look({lastPower: off, power: {state: 'off'}, plug: {fresh: true, apower: 1}}), ['off', 'Apagado', 4]);
  assert.match(view({...base, lastPower: {...off, completedAt: now - 5 * MIN}}, now).order.error, /sigue encendido/);

  const wake = more => look({power: {state: 'off'}, plug: {fresh: true, apower: 1}, agent: null, lastWake: {at: now - 2 * MIN, ok: true}, ...more});
  assert.deepEqual(wake({lastPowerOn: {at: now - 2 * MIN, status: 'queued'}}), ['busy', 'Encendiendo', 1]);
  assert.deepEqual(wake({lastPowerOn: {at: now - 2 * MIN, status: 'succeeded'}}), ['busy', 'Encendiendo', 2]);
  assert.deepEqual(wake({power: {state: 'online'}, agent: {fresh: true, receivedAt: now, bootTime: now - MIN}}), ['on', 'Encendido', 4]);
  assert.match(view({...base, power: {state: 'off'}, lastWake: {at: now - 6 * MIN, ok: true}}, now).order.error, /no ha vuelto/);
});

test('consumption adds up from the energy counter and leaves the missing hours blank', () => {
  // 10 h at 60 W, 5 h without readings (300 Wh used meanwhile), then 1 h switched off at 2 W.
  const rows = [], start = now - 16 * HOUR; let wh = 1000;
  for (let t = 0; t <= 40; t++) rows.push([start + t * 15 * MIN, wh + t * 15]);
  wh = rows.at(-1)[1] + 300;
  for (let t = 0; t <= 4; t++) rows.push([now - HOUR + t * 15 * MIN, wh + t * .5]);
  const u = usage(rows, 1, now);
  assert.equal(u.on, 10);
  assert.equal(u.measured, 11);
  assert.equal(Math.round(u.month * 1000), 902);
  assert.equal(u.marks.length, 44, 'the gap is not drawn');
  assert.equal(u.marks[0].v, 60);
  assert.equal(usage(rows, 30, now).marks.length, 2, 'only days with readings get a bar');
  assert.equal(usage([], 1, now).month, null);
  assert.equal(usage([[now - HOUR, 500], [now, 3]], 1, now).month, 0, 'a counter reset never subtracts');
});

test('the month is projected and today is compared with yesterday at the same time', () => {
  const rows = []; // 50 W since the 1st, 100 W today
  for (let t = new Date(2027, 0, 1).getTime(), wh = 0; t <= now; t += HOUR) { rows.push([t, wh]); wh += t >= new Date(2027, 0, 20).getTime() ? 100 : 50; }
  const u = usage(rows, 1, now);
  assert.deepEqual([u.today, u.yesterday, u.peak, u.mean], [1.2, .6, 100, 75]);
  assert.equal(Math.round(u.forecast * 10), Math.round((19 * 1.2 + 1.2) / 19.5 * 31 * 10));
  assert.equal(usage(rows.slice(-5), 1, now).forecast, null);
});
