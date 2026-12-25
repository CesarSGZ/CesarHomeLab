import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const data = JSON.parse(await readFile(new URL('../control/data/terra-thermal-summary.json', import.meta.url), 'utf8'));
const story = data.story;

test('the Thermal Lab dataset carries the story the presentation is drawn from', () => {
  assert.ok(story, 'story section exists');
  for (const key of ['question_es', 'one_liner_es', 'phases', 'timeline', 'next_steps', 'cfd_gate', 'conclusions', 'uses', 'research']) {
    assert.ok(story[key], `story.${key} exists`);
  }
});

test('there is a next step while the project is open, and none once it is closed', () => {
  const pending = list => list.filter(x => x.status === 'next').length, wanted = story.closed ? 0 : 1;
  assert.equal(pending(story.next_steps), wanted, 'steps marked next');
  assert.equal(pending(story.phases), wanted, 'current phase');
  if (story.closed) assert.ok(/^\d{4}-\d\d-\d\d$/.test(story.closed.date) && story.closed.es && story.closed.en, 'the closing says when and what was learnt');
  for (const step of story.next_steps) {
    assert.ok(step.title.es && step.title.en && step.detail.es && step.detail.en, 'every step is written in Spanish and English');
  }
});

test('the timeline is in order and the update date follows the last entry', () => {
  const dates = story.timeline.map(item => item.date);
  assert.deepEqual(dates, [...dates].sort(), 'timeline is chronological');
  assert.ok(story.updated >= dates.at(-1), 'story.updated is not older than the last timeline entry');
  assert.ok(data.generated_at.slice(0, 10) >= story.updated, 'generated_at was bumped with the story');
});

test('every idea and model has a plain-language name for the presentation', () => {
  for (const row of data.configuration_screening) assert.ok(row.plain_es?.title, `${row.configuration_id} has plain_es`);
  for (const model of data.model_lineage) assert.ok(model.plain_es?.verdict, `${model.id} has plain_es`);
});

test('the page loads the presentation before the Thermal Lab renders', async () => {
  const html = await readFile(new URL('../control/index.html', import.meta.url), 'utf8');
  assert.match(html, /<dialog class="tl-deck" id="tl-deck"/);
  assert.match(html, /data-open-deck/);
  assert.ok(html.indexOf('thermal-deck.js') < html.indexOf('control.js?'), 'thermal-deck.js loads before control.js');
  const control = await readFile(new URL('../control/control.js', import.meta.url), 'utf8');
  assert.match(control, /window\.ThermalDeck\?\.render\(data\)/);
});

test('the printed-duct A/B results have a reference and complete numbers', () => {
  const ab = story.ab_tests;
  assert.ok(ab?.rows?.length, 'story.ab_tests.rows exists');
  const done = ab.rows.filter(row => row.status === 'done');
  assert.ok(done.some(row => row.id === ab.reference), 'the reference is a finished test');
  for (const row of done) {
    for (const key of ['cpu_alone_W', 'cpu_combined_W', 'gpu_fan_pct', 'ambient_C']) assert.equal(typeof row[key], 'number', `${row.id}.${key}`);
  }
  for (const row of ab.rows) assert.ok(row.title_es && row.title_en, `${row.id} has titles in both languages`);
});

test('the 3D geometry labels every part with its role and how sure it is', () => {
  const geometry = data.geometry;
  const roles = new Set(['heat', 'fan', 'duct', 'structure', 'porous']);
  const levels = new Set(Object.keys(geometry.certainty_levels));
  const ids = geometry.components.map(part => part.id);
  assert.equal(new Set(ids).size, ids.length, 'component ids are unique');
  for (const part of geometry.components) {
    assert.ok(roles.has(part.role), `${part.id} has a known role`);
    assert.ok(levels.has(part.certainty), `${part.id} has a known certainty`);
    assert.ok(part.label && part.basis, `${part.id} says what it is and where it comes from`);
    part.box.min.forEach((value, axis) => {
      assert.ok(value >= 0 && value + part.box.size[axis] <= geometry.case.outer_body_mm[axis] + 0.01, `${part.id} fits inside the case`);
    });
  }
  const ram = geometry.components.find(part => part.id === 'RAM');
  assert.ok(ram.box.size[2] > ram.box.size[0], 'the RAM stands upright beside the CPU cooler');
});
