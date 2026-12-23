import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {buildPagesDist} from '../scripts/build-pages-dist.mjs';

test('Pages output contains the website and nothing else from the repository', () => {
  const dist = buildPagesDist();
  for (const path of ['index.html', 'privacy.html', 'theme.js', '_headers', '_routes.json', 'assets/brief', 'control/index.html', 'control/login.html', 'control/backtest-model.js']) {
    assert.ok(existsSync(join(dist, path)), `${path} is published`);
  }
  for (const path of ['.git', '.github', '.gitignore', '.claude', 'functions', 'server-agent', 'migrations', 'backtest-lab', 'video', 'hf-test', 'docs', 'tests', 'scripts', 'wrangler.jsonc', 'README.md', 'dist']) {
    assert.ok(!existsSync(join(dist, path)), `${path} stays out of Pages`);
  }
});

test('every public video says its size, so that it can be sent in parts', () => {
  const dist = buildPagesDist(), rules = readFileSync(join(dist, '_headers'), 'utf8'), videos = readdirSync(join(dist, 'assets'), {recursive: true}).filter(f => f.endsWith('.mp4'));
  assert.ok(videos.length >= 7);
  for (const f of videos) assert.ok(rules.includes(`/assets/${f.replaceAll('\\', '/')}\n  X-File-Size: ${statSync(join(dist, 'assets', f)).size}\n`), f);
});
