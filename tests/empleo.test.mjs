import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOps, emptyDoc, scoreOffer, language, stats, followUp, toDo, summary, insights, groupBy, DIMENSIONS, closeGhosted, fits, isReply, compile} from '../control/empleo-model.js';
import {onRequest as page} from '../functions/control/api/empleo/status.js';
import {onRequest as door} from '../functions/api/empleo.js';
import {accessForUser} from '../functions/_lib/auth.js';
import {fromBA, fromArbeitnow, stillFits} from '../scripts/empleo-buscar.mjs';

// A tiny D1 stand-in with the conditional update, the upsert and the delete the stores rely on.
function fakeEnv() {
  const rows = new Map();
  return {rows, CONTROL_DB: {prepare(sql) { return {bind(...a) { return {
    first: async () => rows.get(a[0]) ? {payload: rows.get(a[0]).payload, updated_at: rows.get(a[0]).updated_at} : null,
    run: async () => {
      if (sql.startsWith('DELETE')) { rows.delete(a[0]); return {meta: {changes: 1}}; }
      if (sql.startsWith('INSERT')) { if (rows.has(a[0]) && !/ON CONFLICT/.test(sql)) return {meta: {changes: 0}}; rows.set(a[0], {payload: a[1], updated_at: a[2]}); return {meta: {changes: 1}}; }
      const row = rows.get(a[2]); if (!row || row.updated_at !== a[3]) return {meta: {changes: 0}};
      rows.set(a[2], {payload: a[0], updated_at: a[1]}); return {meta: {changes: 1}};
    }}; }}; }}};
}
const owner = {session: {user: {username: 'cesarvapor'}, csrfToken: 'tok'}};
const post = body => new Request('https://x/control/api/empleo/status', {method: 'POST', headers: {'x-csrf-token': 'tok'}, body: JSON.stringify(body)});

// The repository is public: these search settings are invented. The real ones live only in D1 (row empleo-search).
const SEARCH = {
  title: 'Jardinería en Villa Ejemplo', tracks: {A: 'Parques', B: 'Viveros'}, locations: {villa: 'Villa Ejemplo'}, location: 'villa',
  minScore: 40, base: 10, queries: ['Gardener'], places: [{wo: 'Villa Ejemplo', umkreis: 10}], near: 'villa ejemplo', skip: {lang: ['de'], german: ['required']},
  rules: {
    title: 'gardener|florist', out: 'internship',
    titles: [{re: 'gardener', score: 40, reason: 'Jardinería'}, {re: '', score: 15, reason: 'Flores'}],
    langs: {en: {score: 20, reason: 'En inglés'}, de: {score: -20, reason: 'En alemán'}},
    required: {re: 'fluent german', score: -30, reason: 'Pide alemán'}, plus: {re: 'german is a plus', score: -3, reason: 'Alemán: un plus'},
    text: [{re: 'cactus', score: 10, reason: 'Cactus', field: 'spanish'}, {re: 'head of', score: -10, reason: 'Jefatura', where: 'title'}],
    remote: {score: 4, reason: 'Remoto'}, track: 'A', tracks: [{all: ['nursery'], company: true, track: 'B', score: 5, reason: 'Vivero'}],
  },
};
const RULES = compile(SEARCH);
const EN = 'You will look after our roses. We are a small team and you work in English with the park and our volunteers.';
const DE = 'Wir suchen dich für unser Team und die Pflege der Rosen mit einer tollen Aussicht und der besten Erde.';

test('the score reads the title and the text with the private rules, and says why', () => {
  const good = scoreOffer({title: 'Gardener', description: `${EN} Cactus knowledge helps.`, remote: true}, RULES);
  assert.deepEqual([good.score, good.lang, good.german, good.spanish, good.track], [84, 'en', 'none', true, 'A']);
  assert.deepEqual(good.reasons, ['Jardinería', 'En inglés', 'Cactus', 'Remoto']);
  assert.equal(scoreOffer({title: 'Head of florist team', description: EN}, RULES).score, 35);
  assert.equal(scoreOffer({title: 'Gardener', company: 'Green Nursery', description: EN}, RULES).track, 'B');
  assert.equal(scoreOffer({title: 'Gardener', description: `${EN} Fluent German needed.`}, RULES).german, 'required');
  // A language that is a plus in one sentence is not a requirement.
  assert.equal(scoreOffer({title: 'Gardener', description: `${EN} Fluent English, german is a plus.`}, RULES).german, 'plus');
  assert.equal(scoreOffer({title: 'Java developer'}, RULES), null);
  assert.equal(scoreOffer({title: 'Gardener internship'}, RULES), null);
  assert.equal(scoreOffer({title: 'Gardener'}, null), null, 'no settings, no score');
  assert.equal(compile(null), null); assert.throws(() => compile({rules: {title: '('}}));
  assert.equal(language(DE), 'de'); assert.equal(language(EN), 'en');
});

test('the robot turns both sources into offers and drops what does not fit', () => {
  const now = new Date('2026-11-25T08:00:00Z');
  const item = {refnr: '10001-1', stellenangebotsTitel: 'Gardener (m/w/d)', firma: 'Parque', stellenlokationen: [{adresse: {ort: 'Villa Ejemplo', region: 'BAYERN'}}], datumErsteVeroeffentlichung: '2026-11-24', homeofficemoeglich: true};
  const ba = fromBA(item, {stellenangebotsBeschreibung: `**About us** ${EN}`}, RULES, now);
  assert.equal(ba.source, 'ba'); assert.equal(ba.ext, '10001-1'); assert.equal(ba.location, 'Villa Ejemplo'); assert.equal(ba.posted, '2026-11-24');
  assert.match(ba.url, /arbeitsagentur\.de\/jobsuche\/jobdetail\/10001-1$/);
  assert.ok(ba.remote && ba.score >= 70 && !ba.snippet.includes('**'));
  assert.equal(fromBA({refnr: '2', stellenangebotsTitel: 'Lagerist'}, undefined, RULES, now), null);
  assert.equal(fromBA(item, {stellenangebotsBeschreibung: DE}, RULES, now), null, 'a language the settings skip');
  const job = {slug: 'g', title: 'Gardener', company_name: 'Parque', location: 'Villa Ejemplo', remote: false, url: 'https://www.arbeitnow.com/jobs/x', description: `<p>${EN}</p>`, created_at: 1764000000};
  const an = fromArbeitnow(job, RULES, now);
  assert.equal(an.source, 'arbeitnow'); assert.equal(an.posted, '2025-11-24');
  assert.equal(fromArbeitnow({...job, location: 'Lejos'}, RULES, now), null); assert.equal(fromArbeitnow({...job, location: 'Remote job', remote: true}, RULES, now), null);
});

test('robot offers that no longer pass are cleaned up; the ones added by hand stay', () => {
  assert.equal(fits({lang: 'en', german: 'plus'}, RULES), true);
  assert.equal(fits({lang: 'de'}, RULES), false);
  assert.equal(fits({lang: 'en', german: 'required'}, RULES), false);
  assert.equal(stillFits({source: 'ba', title: 'Gardener', lang: 'de'}, RULES), false);
  assert.equal(stillFits({source: 'arbeitnow', title: 'Gardener', lang: 'en', location: 'Remote job'}, RULES), false);
  assert.equal(stillFits({source: 'ba', title: 'Gardener', lang: 'en'}, RULES), true);
  assert.equal(stillFits({source: 'claude', title: 'Lo que sea', lang: 'de'}, RULES), true);
});

test('the search settings: only with the key or the owner session, and broken ones are refused', async () => {
  const env = fakeEnv();
  const {key} = await (await page({request: post({action: 'agent-key'}), env, data: owner})).json();
  const ask = (body, k = key) => door({request: new Request('https://x/api/empleo', {method: body ? 'POST' : 'GET', headers: {authorization: 'Bearer ' + k}, ...(body ? {body: JSON.stringify(body)} : {})}), env});
  assert.equal((await ask({search: SEARCH}, 'empleo_nope')).status, 401);
  assert.equal((await ask({search: {rules: {title: '('}}})).status, 400);
  assert.equal((await ask({search: SEARCH})).status, 200);
  assert.deepEqual((await (await ask()).json()).search, SEARCH);
  assert.equal((await (await page({request: new Request('https://x/'), env, data: owner})).json()).search.title, SEARCH.title);
  assert.equal((await page({request: new Request('https://x/'), env, data: {session: {user: {username: 'supersanti86'}}}})).status, 403);
  const rows = stats({apps: [{date: '2026-11-02', track: 'A', location: 'villa', phase: 'sent'}]}, '2026-11-25', SEARCH).groups;
  assert.equal(rows.find(g => g.key === 'track').rows[0].key, 'A · Parques'); assert.equal(rows.find(g => g.key === 'location').rows[0].key, 'Villa Ejemplo');
});

test('offers: the robot sends them again and again, what was done with them stays', () => {
  let doc = applyOps(emptyDoc(), [{op: 'offers.add', offers: [{source: 'ba', ext: '1', title: 'Gardener', score: 60}, {source: 'ba', ext: '2', title: 'Florist', score: 40}]}]);
  assert.equal(doc.offers.length, 2);
  const id = doc.offers.find(o => o.ext === '1').id;
  doc = applyOps(doc, [{op: 'offer.put', offer: {id, status: 'saved', letter: 'Dear team'}}]);
  doc = applyOps(doc, [{op: 'offers.add', offers: [{source: 'ba', ext: '1', title: 'Gardener (m/w/d)', score: 65}]}]);
  const o = doc.offers.find(o => o.id === id);
  assert.equal(doc.offers.length, 2);
  assert.deepEqual([o.title, o.score, o.status, o.letter], ['Gardener (m/w/d)', 65, 'saved', 'Dear team']);
  // An application made from an offer marks it as applied.
  doc = applyOps(doc, [{op: 'app.put', app: {id: 'a1', offer: id, company: 'Isar', date: '2026-11-20'}}]);
  assert.equal(doc.offers.find(o => o.id === id).status, 'applied');
  assert.equal(doc.apps[0].phase, 'sent');
  assert.throws(() => applyOps(doc, [{op: 'app.put', app: {id: 'x'}}]), /invalid_app/);
  assert.throws(() => applyOps(doc, [{op: 'nope'}]), /invalid_op/);
  assert.equal(applyOps(doc, [{op: 'offer.put', offer: {id, url: 'javascript:alert(1)'}}]).offers.find(o => o.id === id).url, '');
});

test('follow-up after a week; more than a month untouched and unanswered closes it as «sin respuesta»', () => {
  const a = {open: true, phase: 'sent', date: '2026-11-01'};
  assert.equal(followUp(a, '2026-11-05'), '');
  assert.equal(followUp(a, '2026-11-08'), 'follow');
  assert.equal(followUp({...a, followed: '2026-11-09'}, '2026-11-15'), '', 'one follow-up is enough');
  assert.equal(followUp(a, '2026-12-01'), 'follow', 'day 30 is still waiting');
  assert.equal(followUp(a, '2026-12-02'), 'lost');
  assert.equal(followUp({...a, touched: '2026-11-20'}, '2026-12-02'), 'follow', 'touched recently: not yet');
  assert.equal(followUp({...a, followed: '2026-11-09'}, '2026-12-10'), 'lost');
  assert.equal(followUp({...a, phase: 'screen'}, '2027-01-20'), '', 'only applications still waiting');
  let doc = applyOps(emptyDoc(), [
    {op: 'app.put', app: {id: 'old', company: 'A', date: '2026-10-01'}},
    {op: 'app.put', app: {id: 'kept', company: 'B', date: '2026-10-01', touched: '2026-11-20'}},
    {op: 'app.put', app: {id: 'new', company: 'C', date: '2026-11-20'}},
  ]);
  const ops = closeGhosted(doc, '2026-11-25');
  assert.deepEqual(ops.map(o => o.app.id), ['old']);
  doc = applyOps(doc, ops);
  const old = doc.apps.find(a => a.id === 'old');
  assert.deepEqual([old.phase, old.open, old.touched], ['ghosted', false, ''], 'the robot does not count as touching it');
  assert.equal(isReply(old), false);
  assert.equal(stats(doc, '2026-11-25').replies, 0);
});

test('results: rates by what was tried, and a sentence only when there is enough data', () => {
  const apps = [];
  for (let i = 0; i < 12; i++) apps.push({id: 'a' + i, company: 'X', date: '2026-11-02', time: '09:00', cv: 'CV-A', message: false, phase: i < 1 ? 'screen' : i < 4 ? 'rejected' : 'sent', open: true});
  for (let i = 0; i < 10; i++) apps.push({id: 'b' + i, company: 'Y', date: '2026-11-03', time: '20:00', cv: 'CV-B', message: true, phase: i < 4 ? 'interview' : 'sent', open: true});
  const doc = applyOps(emptyDoc(), apps.map(app => ({op: 'app.put', app})));
  const s = stats(doc, '2026-11-25');
  assert.equal(s.n, 22); assert.equal(s.interviews, 5); assert.equal(s.replies, 8);
  const cv = s.groups.find(g => g.key === 'cv').rows;
  assert.deepEqual(cv.map(r => [r.key, r.n, r.interviews, r.enough]), [['CV-A', 12, 1, true], ['CV-B', 10, 4, true]]);
  assert.match(s.insights.find(i => i.dim === 'Versión de CV').text, /«CV-B» consigue 40 % de entrevistas frente a 8 % de «CV-A»/);
  assert.deepEqual(groupBy(doc.apps, DIMENSIONS.find(d => d.key === 'hour')).map(r => r.key), ['Mañana (<12h)', 'Noche (19h+)']);
  assert.equal(s.weeks.length, 8); assert.equal(s.weeks.reduce((n, w) => n + w.n, 0), 22);
  assert.deepEqual(insights([{label: 'X', rows: [{key: 'a', n: 3, enough: false, interviewRate: 1, replyRate: 1}]}]), []);
  assert.match(summary(doc, '2026-11-25'), /22 candidaturas, 5 con entrevista/);
});

test('API: only the owner, CSRF on writes; the door needs its own key', async () => {
  assert.ok(accessForUser({username: 'CesarVapor'}).views.includes('empleo'));
  assert.ok(!accessForUser({username: 'SuperSanti86'}).capabilities.includes('empleo:read'));
  const env = fakeEnv();
  assert.equal((await page({request: new Request('https://x/'), env, data: {session: {user: {username: 'supersanti86'}}}})).status, 403);
  assert.equal((await page({request: new Request('https://x/', {method: 'POST', body: '{"ops":[]}'}), env, data: owner})).status, 403);
  const empty = await (await page({request: new Request('https://x/'), env, data: owner})).json();
  assert.deepEqual(empty.cvs.map(c => c.id), ['CV-A']);
  let r = await page({request: post({ops: [{op: 'app.put', app: {id: 'a1', company: 'Ejemplo', date: '2026-11-24'}}]}), env, data: owner});
  assert.equal((await r.json()).apps[0].company, 'Ejemplo');
  const ask = (body, key) => door({request: new Request('https://x/api/empleo', {method: body ? 'POST' : 'GET', headers: key ? {authorization: 'Bearer ' + key} : {}, ...(body ? {body: JSON.stringify(body)} : {})}), env});
  assert.equal((await ask(null, 'empleo_nope')).status, 401);
  const {key} = await (await page({request: post({action: 'agent-key'}), env, data: owner})).json();
  assert.match(key, /^empleo_[\w-]{40,}$/);
  assert.equal((await ask(null, key.replace('empleo_', 'tareas_'))).status, 401, 'a Tareas-looking key does not open Empleo');
  r = await ask({ops: [{op: 'offers.add', offers: [{source: 'ba', ext: '9', title: 'Gardener', score: 70}]}, {op: 'run.log', run: {at: '2026-11-25T07:15:00Z', source: 'ba', seen: 120, added: 1}}]}, key);
  const out = await r.json();
  assert.equal(out.added, 1); assert.match(out.summary, /\[70\] Gardener/);
  const read = await (await ask(null, key)).json();
  assert.equal(read.runs[0].seen, 120); assert.equal(read.apps.length, 1);
  await page({request: post({action: 'agent-revoke'}), env, data: owner});
  assert.equal((await ask(null, key)).status, 401);
  assert.ok(!env.rows.has('todo'), 'Empleo never touches Tareas');
});

test('shared careers links stay separate offers', () => {
  const careers = 'https://empleo.ejemplo.org/';
  const doc = applyOps(emptyDoc(), [{op: 'offers.add', offers: [
    {source: 'ba', ext: 'n', title: 'Regional Manager Nord', url: careers},
    {source: 'ba', ext: 'w', title: 'Regional Manager West', url: careers},
  ]}]);
  assert.equal(doc.offers.length, 2);
  // Without an id (added by hand), the same link is the same offer.
  const link = 'https://www.linkedin.com/jobs/view/1';
  assert.equal(applyOps(emptyDoc(), [{op: 'offers.add', offers: [{source: 'manual', title: 'Gardener', url: link}, {source: 'claude', title: 'Gardener', url: link}]}]).offers.length, 1);
});

test('each CV version keeps its file: upload, download, replace and delete', async () => {
  const env = fakeEnv();
  const pdf = Buffer.from('%PDF-1.4 cv de prueba').toString('base64');
  let r = await page({request: post({action: 'cv-upload', id: 'CV-A', name: 'CV Canción.pdf', type: 'application/pdf', data: pdf}), env, data: owner});
  assert.equal(r.status, 200);
  const cv = (await r.json()).cvs.find(c => c.id === 'CV-A');
  assert.equal(cv.what, 'Versión base', 'uploading keeps the description');
  assert.deepEqual([cv.file.name, cv.file.size, cv.file.type], ['CV Canción.pdf', 21, 'application/pdf']);
  assert.ok(!env.rows.get('empleo').payload.includes(pdf), 'the file is not inside the document');
  const down = await page({request: new Request('https://x/control/api/empleo/status?cv=CV-A'), env, data: owner});
  assert.equal(down.headers.get('content-type'), 'application/pdf');
  assert.match(down.headers.get('content-disposition'), /attachment; filename\*=UTF-8''CV%20Canci%C3%B3n\.pdf/);
  assert.equal(Buffer.from(await down.arrayBuffer()).toString(), '%PDF-1.4 cv de prueba');
  // Editing the description keeps the file.
  r = await page({request: post({ops: [{op: 'cv.put', cv: {id: 'CV-A', what: 'Base'}}]}), env, data: owner});
  assert.equal((await r.json()).cvs[0].file.name, 'CV Canción.pdf');
  assert.equal((await page({request: post({action: 'cv-upload', id: 'CV-A', name: 'x.exe', type: 'application/x-msdownload', data: pdf}), env, data: owner})).status, 400);
  assert.equal((await page({request: post({action: 'cv-upload', id: '../x', name: 'a.pdf', type: 'application/pdf', data: pdf}), env, data: owner})).status, 400);
  const big = Buffer.alloc(1_300_001).toString('base64');
  assert.equal((await page({request: post({action: 'cv-upload', id: 'CV-A', name: 'a.pdf', type: 'application/pdf', data: big}), env, data: owner})).status, 413);
  assert.equal((await page({request: new Request('https://x/?cv=CV-A'), env, data: {session: {user: {username: 'supersanti86'}}}})).status, 403);
  await page({request: post({ops: [{op: 'cv.delete', id: 'CV-A'}]}), env, data: owner});
  assert.ok(!env.rows.has('empleo-cv:CV-A'));
  assert.equal((await page({request: new Request('https://x/?cv=CV-A'), env, data: owner})).status, 404);
});

test('only an open process the company has answered is something to do, with its link', () => {
  const app = (id, phase, more = {}) => ({id, phase, open: true, company: 'Vivero', title: 'Gardener', date: '2026-11-01', url: '', offer: '', ...more});
  const doc = {offers: [{id: 'o1', url: 'https://example.com/o1'}], apps: [app('1', 'sent'), app('2', 'rejected'), app('3', 'interview', {open: false}), app('4', 'screen', {offer: 'o1'}), app('5', 'offer', {url: 'https://example.com/5'})]};
  assert.deepEqual(toDo(doc).map(t => [t.app.id, t.url]), [['4', 'https://example.com/o1'], ['5', 'https://example.com/5']]);
  assert.ok(toDo(doc).every(t => t.what));
});
