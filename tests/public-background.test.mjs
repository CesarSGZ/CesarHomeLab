import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';

const file=path=>new URL(`../${path}`,import.meta.url);

test('public page has its own stylesheet and shares only the day and night switch with Mission Control',async()=>{
  const page=await readFile(file('index.html'),'utf8');
  const local=[...page.matchAll(/(?:<link rel="stylesheet" href|<script[^>]* src)="(\/?[^":]+)"/g)].map(m=>m[1].replace(/\?.*$/,''));
  assert.deepEqual(local.sort(),['/cv.css','/cv.js','/theme.js']);
  assert.match(page,/data-theme-toggle/);
  for(const old of ['styles.css','flight-deck.js','capability-atlas.js','assets/vendor/gsap'])assert.ok(!existsSync(file(old)),`${old} is gone`);
});

test('Mission Control keeps the shared theme and its 3D library',async()=>{
  const control=await readFile(file('control/index.html'),'utf8');
  assert.match(control,/\/theme\.css\?v=/);
  assert.match(control,/\/theme\.js\?v=/);
  for(const path of ['theme.css','theme.js','control/mission-tokens.css','assets/vendor/three.module.min.js','assets/vendor/three.core.min.js'])assert.ok(existsSync(file(path)),path);
});
