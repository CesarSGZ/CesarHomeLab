// The public CV: dates that move on their own, pages that match cv-data.js,
// files that exist, an honest job check and a film that fits in Pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { PERSON, ROLES, STUDIES, COMPANIES, AIRCRAFT, SKILLS, GROUPS, LEVELS, LANGUAGES, about, career, dates, inCompany, phase, months, span, texts, print, skillLevel, skillText } from '../cv-data.js';
import { FILES, PDF_DATES, fill, pdfSource } from '../scripts/build-cv.mjs';
import { check, verdict, pattern, quote, EXAMPLES } from '../assets/cv/jobcheck.js';
import * as aircraft from '../assets/cv/aircraft.js';

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), 'utf8').replace(/\r\n/g, '\n');
const day = s => new Date(`${s}T10:00:00Z`), role = id => ROLES.find(r => r.id === id), skill = id => SKILLS.find(s => s.id === id);
const page = read('index.html'), sheet = read('cv.html');

test('the avionics role starts by itself on 1 February 2027, German time', () => {
  const before = new Date('2027-01-31T22:59:00Z'), after = new Date('2027-01-31T23:01:00Z');
  assert.equal(career(before).now.id, 'programme'); assert.equal(career(before).next.id, 'avionics'); assert.equal(career(before).days, 1);
  assert.equal(dates(role('avionics'), before).length, 'Starts in 1 day');
  assert.equal(career(after).now.id, 'avionics'); assert.equal(career(after).next, null);
  assert.deepEqual([dates(role('programme'), after).range, dates(role('programme'), after).length], ['April 2024 to January 2027', '3 years']);
  assert.equal(dates(role('avionics'), after).range, 'February 2027 to today');
  assert.equal(skillLevel(skill('avionics'), before), 'next'); assert.equal(skillLevel(skill('avionics'), after), 'work');
  assert.match(skillText(skill('avionics'), after), /since February 2027/);
});

test('every text changes with the role, in the three languages', () => {
  const now = texts(day('2026-12-23')), then = texts(day('2027-02-01'));
  assert.equal(now.jobTitle, 'Aerospace Systems Engineer'); assert.equal(then.jobTitle, 'Avionics Systems Engineer');
  assert.match(now.en, /more than 5 years of experience, more than 4 of them at Airbus/);
  assert.match(now.de, /mit über 5 Jahren Berufserfahrung, davon über 4 bei Airbus/); assert.match(now.es, /con más de 5 años de experiencia, más de 4 en Airbus/);
  for (const l of ['en', 'de', 'es']) { assert.notEqual(now[l], then[l]); assert.match(now[l], /2027/); for (const a of AIRCRAFT) assert.ok(then[l].includes(a.name), `${l} names ${a.name}`); }
  assert.match(print(day('2026-12-23')).title, /^Aerospace/); assert.match(print(day('2027-02-01')).title, /^Avionics/);
});

test('durations are whole years, rounded, and keep growing in the years to come', () => {
  assert.equal(dates(role('programme'), day('2026-12-23')).length, '3 years', '2 years and 9 months are 3 years');
  assert.equal(dates(role('power'), day('2026-12-23')).length, '1 year'); assert.equal(dates(role('data'), day('2026-12-23')).length, '8 months');
  for (const r of ROLES) assert.doesNotMatch(dates(r, day('2028-05-15')).length, /year.*month/, r.id);
  assert.equal(dates(role('avionics'), day('2027-02-01')).length, '1 month');
  assert.equal(dates(role('avionics'), day('2028-01-31')).length, '1 year');
  assert.equal(dates(role('avionics'), day('2030-07-15')).length, '4 years');
  assert.equal(span(months('2021-11', '2022-10')), '1 year'); assert.equal(span(14, 'es'), '1 año'); assert.equal(span(33, 'de'), '3 Jahre');
  // Whole careers say which side they round from, so nobody can call them wrong.
  assert.deepEqual([60, 62, 67, 71].map(n => about(n)), ['5 years', 'more than 5 years', 'almost 6 years', 'almost 6 years']);
  assert.deepEqual(COMPANIES.map(c => inCompany(c.id, day('2026-12-23'))), ['more than 4 years', '6 months', '6 months']);
});

test('roles follow one another without gaps', () => {
  const next = ym => { const [y, m] = ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
  for (let i = 0; i < ROLES.length - 1; i++) assert.ok(ROLES[i].start <= next(ROLES[i + 1].end), `${ROLES[i + 1].id} ends just before ${ROLES[i].id}`);
  assert.equal(ROLES[0].end, null); assert.equal(phase(ROLES.at(-1), day('2026-12-23')), 'past');
});

test('skills are complete, unique and searchable', () => {
  assert.equal(new Set(SKILLS.map(s => s.id)).size, SKILLS.length);
  for (const s of SKILLS) {
    assert.ok(GROUPS.some(g => g.id === s.group) && LEVELS[s.level], s.id); assert.ok(s.text.length > 20 && s.match.length > 1, s.id);
    if (s.level === 'next') assert.ok(role(s.role), s.id); else assert.ok(s.where, `${s.id} says where it was used`);
    for (const m of s.match) assert.ok(pattern(m).test(m.replace(/[\^$]/g, '')), `${s.id}: ${m} finds itself`);
  }
});

test('index.html and cv.html are up to date with cv-data.js (node scripts/build-cv.mjs)', () => {
  for (const [name, regions] of Object.entries(FILES)) assert.ok(fill(read(name), regions) === read(name), `${name} is out of date: run node scripts/build-cv.mjs`);
});

test('the two PDFs were printed from this CV (node scripts/build-cv-pdf.mjs)', () => {
  assert.equal(JSON.parse(read('assets/cv/pdf-source.json')).source, pdfSource(sheet), 'the PDFs are old: run node scripts/build-cv-pdf.mjs');
  for (const name of Object.keys(PDF_DATES)) { const f = readFileSync(at(`assets/cv/${name}`)); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok(f.length > 20_000 && f.length < 400_000); }
});

test('everything the page asks for exists and fits in Cloudflare Pages', () => {
  const used = new Set(); for (const f of ['index.html', 'cv.html', 'cv.css', 'cv.js']) for (const m of read(f).matchAll(/["'(=\s]\/?((?:assets\/[\w./-]+|cv[\w-]*|theme)\.(?:js|css|html|jpg|png|svg|mp4|pdf|webp))/g)) used.add(m[1]);
  for (const f of ['stage-show.js', 'stage-gl.js', 'stage.js', 'stage-models.js']) for (const m of read(`assets/cv/${f}`).matchAll(/from '\.\/([\w-]+\.js)'/g)) used.add(`assets/cv/${m[1]}`);
  for (const t of ['night', 'day']) for (const s of ['wide', 'tall']) for (const x of ['mp4', 'jpg']) used.add(`assets/cv/hero-${t}-${s}.${x}`);
  assert.ok(used.size > 40, `${used.size} files`); for (const f of used) assert.ok(existsSync(at(f)), `${f} exists`);
  const walk = d => readdirSync(at(d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of walk('assets')) assert.ok(statSync(at(f)).size < 25 * 1024 * 1024, `${f} is under the 25 MiB limit of Pages`);
  // Opening the page must stay light: the film and the 3D career load only when they are needed.
  assert.ok(['wide', 'tall'].every(s => statSync(at(`assets/cv/hero-night-${s}.mp4`)).size < 3e6)); assert.match(page, /<video controls playsinline preload="none"/);
});

test('the three disciplines keep their colour in jobs, studies, skills and plan', () => {
  const ids = GROUPS.map(g => g.id); assert.deepEqual(ids, ['systems', 'programme', 'data']); const css = read('cv.css');
  for (const id of ids) { assert.match(css, new RegExp(`\\[data-d="${id}"\\] \\{ --d: var\\(--${id}\\)`)); assert.match(page, new RegExp(`<h3 id="skills-${id}"`)); assert.ok(page.includes(`href="#skills-${id}">${SKILLS.filter(s => s.group === id).length} skills`), id); }
  for (const x of [...ROLES, ...STUDIES]) assert.ok(ids.includes(x.discipline), x.id || x.title);
});

test('email and login stay within reach', () => {
  const top = page.split('</header>')[0]; assert.match(top, /<a class="nav-login" href="\/control\/" rel="nofollow">Login<\/a>/); assert.match(top, /<a class="nav-cv" [^>]*data-pdf[^>]*>Download CV<\/a>/, 'the phone menu also has the CV');
  const hero = page.slice(page.indexOf('data-hero '), page.indexOf('id="summary"')); assert.match(hero, new RegExp(`href="mailto:${PERSON.email}">Email me`)); assert.match(page.split('id="contact"')[1], new RegExp(`href="mailto:${PERSON.email}">Email me`));
});

test('the film waits at the end of the page, in two formats', () => {
  assert.equal((page.match(/data-film-open/g) || []).length, 1); assert.ok(page.indexOf('data-film-open') > page.indexOf('id="contact"')); assert.match(page, /<dialog class="film" data-film aria-label="[^"]+"/);
  const js = read('cv.js'); assert.match(js, /mission-brief-av1\.mp4', 'video\/mp4; codecs="av01/); assert.match(js, /mission-brief\.mp4', 'video\/mp4'/); assert.match(js, /addEventListener\('error'.*mission-brief\.mp4\?v=/, 'falls back when AV1 cannot be decoded');
  for (const f of ['mission-brief-av1.mp4', 'mission-brief.mp4']) {
    const b = readFileSync(at(`assets/brief/${f}`)), moov = b.indexOf('moov'), mdat = b.indexOf('mdat'); assert.ok(b.length > 5e6, f); assert.ok(moov > 0 && moov < mdat, `${f} starts to play before it is all downloaded`);
  }
});

test('the page works without its script and says who it is to search engines', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  assert.equal(ld.name, PERSON.name); assert.ok(ld.knowsAbout.length > 25);
  for (const r of ROLES) assert.ok(page.includes(`data-range="${r.id}"`), r.id);
  for (const id of ['career', 'check', 'skills', 'projects', 'contact', 'background']) assert.match(page, new RegExp(`id="${id}"`));
  assert.equal((page.match(/<h1\b/g) || []).length, 1); assert.match(page, /<html[^>]* lang="en"/);
  for (const m of page.matchAll(/<img\b[^>]*>/g)) assert.match(m[0], /\balt="/, m[0].slice(0, 80));
  for (const m of page.matchAll(/href="#([\w-]+)"/g)) assert.ok(page.includes(`id="${m[1]}"`), `#${m[1]} exists`);
  // If cv.js fails (an old browser, half of a new version), the 3D career gives way to the still pictures.
  assert.match(page.split('</head>')[0], /if\(!\('ready'in r\.dataset\)\)r\.classList\.remove\('has-stage'\)/); assert.match(read('cv.js').trimEnd().split('\n').at(-1), /root\.dataset\.ready = '';$/);
});

test('only the public contact address is published', () => {
  for (const f of ['index.html', 'cv.html', 'cv.js', 'cv-data.js']) {
    const s = read(f); for (const m of s.matchAll(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi)) assert.equal(m[0], PERSON.email, f);
    assert.doesNotMatch(s, /(?:tel:|\+34|\+49)\s?\d/, `${f} has no telephone number`);
  }
});

test('the job check answers in English and German, and admits what is missing', () => {
  const r = check(EXAMPLES.avionics, day('2026-12-23')), by = n => r.rows.find(x => x.name === n)?.status;
  assert.equal(by('Requirements engineering'), 'full'); assert.equal(by('DO-178C and DO-254'), 'none'); assert.equal(by('Avionics data buses'), 'part');
  assert.equal(by('Avionics systems'), 'part'); assert.equal(check(EXAMPLES.avionics, day('2027-02-01')).rows.find(x => x.name === 'Avionics systems').status, 'full');
  assert.equal(by('English'), 'full'); assert.equal(by('German'), 'none', 'German B2 is not claimed'); assert.equal(check('Fluent English is required.\nBasic German skills\nSystems engineering, verification').rows.find(x => x.name === 'German').status, 'part'); assert.equal(by('Location'), 'full'); assert.equal(by('Years of experience'), 'full');
  const de = check(EXAMPLES.de, day('2026-12-23')); assert.equal(de.rows.find(x => x.name === 'German').status, 'none'); assert.equal(de.rows.find(x => x.name === 'Security clearance').status, 'ask'); assert.ok(de.full > 6);
  const pmo = check(EXAMPLES.pmo, day('2026-12-23')); assert.equal(pmo.rows.find(x => x.name === 'People with direct reports').status, 'none'); assert.ok(pmo.full > 8);
  assert.match(verdict(check('')), /Paste a job description/); assert.match(verdict(check('Baker. Bread, cakes and early mornings.')), /too little/);
  assert.equal(quote('First line\nOwn the risk register\nLast', 19, 4), 'Own the risk register');
});

test('the four aircraft have the 2,484 parts the page talks about', () => {
  const n = ['eurodrone', 'tornado', 'ravenstorm', 'tanker'].map(k => aircraft[k]({ q: .5 })); assert.equal(n.reduce((s, m) => s + m.parts.length, 0), 2484);
  for (const m of n) for (const v of m.position) if (!Number.isFinite(v)) assert.fail('a vertex is not a number');
  assert.match(page, /2,484 parts/);
});

test('languages: six, with their real level and a flag', () => {
  const list = page.split('<!-- cv:languages -->')[1].split('<!-- /cv:languages -->')[0];
  assert.deepEqual(LANGUAGES.map(l => [l.name, l.level]), [['Spanish', 'Native'], ['Galician', 'Native'], ['English', 'C1'], ['French', 'B1'], ['Portuguese', 'A2'], ['German', 'Learning']]);
  for (const l of LANGUAGES) { assert.ok(list.includes(`<span class="lang-name">${l.name}</span> <strong>${l.level}</strong>`), l.name); assert.ok(statSync(at(`assets/flags/${l.code}.svg`)).size > 0); }
});
