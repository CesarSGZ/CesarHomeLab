import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const worker = read('control/entreno/sw.js'), shell = [...worker.split('const SHELL')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(m => m[1]);
const file = path => path.slice(1) + (path.endsWith('/') ? 'index.html' : '');

test('the offline copy has every file the Training app loads', () => {
  const seen = new Set(), visit = path => {
    if (seen.has(path)) return; seen.add(path);
    assert.ok(shell.includes(path), `${path} is missing in SHELL (control/entreno/sw.js)`);
    if (path.endsWith('.js')) for (const [, to] of read(file(path)).matchAll(/(?:from |import\()'(\.\/[^'?]+)/g)) visit(new URL(to, 'https://x' + path).pathname);
  };
  visit('/control/entreno/');
  for (const [, , path] of read('control/entreno/index.html').matchAll(/(src|href)="(\/[^"?]+)/g)) visit(path);
  assert.equal(seen.size, shell.length, 'nothing extra either');
  for (const path of shell) assert.ok(existsSync(new URL('../' + file(path), import.meta.url)), path);
});

test('any change in those files makes a new version of the copy', async () => {
  const {mkdtempSync, cpSync, writeFileSync, mkdirSync} = await import('node:fs'), {tmpdir} = await import('node:os'), {join, dirname} = await import('node:path');
  const {stampTraining} = await import('../scripts/build-pages-dist.mjs');
  const version = change => {
    const dir = mkdtempSync(join(tmpdir(), 'entreno-'));
    for (const path of [...shell.map(file), 'control/entreno/sw.js']) { mkdirSync(dirname(join(dir, path)), {recursive: true}); cpSync(new URL('../' + path, import.meta.url), join(dir, path)); }
    if (change) writeFileSync(join(dir, change), readFileSync(join(dir, change), 'utf8') + '\n');
    stampTraining(dir);
    return /const VERSION = '(\w{12})'/.exec(readFileSync(join(dir, 'control/entreno/sw.js'), 'utf8'))[1];
  };
  const base = version(); assert.equal(version(), base);
  for (const path of ['control/training-model.js', 'theme.css', 'control/entreno/index.html']) assert.notEqual(version(path), base, path);
});

test('the Training app is private and comes back to itself after signing in', async () => {
  const {onRequest} = await import('../functions/control/_middleware.js');
  const ask = path => onRequest({request: new Request('https://x' + path), env: {}, data: {}, next: () => 'open'});
  for (const path of ['/control/entreno/', '/control/entreno/Training.apk', '/control/entreno/app.json', '/control/entreno/sw.js']) {
    const r = await ask(path); assert.equal(r.status, 302, path); assert.equal(r.headers.get('location'), 'https://x/control/login?app=entreno');
  }
  assert.equal((await ask('/control/tareas/')).headers.get('location'), 'https://x/control/login?app=tareas');
  assert.equal((await ask('/control/entrenos')).headers.get('location'), 'https://x/control/login');
  assert.match(read('control/login.js'), /entreno:'\/control\/entreno\/'/);
});

test('the published APK is signed, small and matches its notice', () => {
  const apk = readFileSync(new URL('../control/entreno/Training.apk', import.meta.url)), notice = JSON.parse(read('control/entreno/app.json'));
  assert.equal(apk.subarray(0, 4).toString('latin1'), 'PK\x03\x04'); assert.ok(apk.includes('APK Sig Block 42')); assert.ok(apk.length < 1e6);
  assert.ok(Number.isInteger(notice.version) && notice.version >= 1 && notice.notes.length > 3);
});
