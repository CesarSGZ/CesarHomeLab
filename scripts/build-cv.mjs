// Writes everything that comes from cv-data.js into index.html and cv.html.
//   node scripts/build-cv.mjs           update the files
//   node scripts/build-cv.mjs --check   fail if a file is not up to date
// The generated text is valid on any day; cv.js moves dates and durations on
// the visitor's screen. No dependencies, no build step at deploy time.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PERSON, ROLES, AIRCRAFT, STUDIES, COMPANIES, PROJECTS, LANGUAGES, SKILLS, GROUPS, LEVELS, monthName, months, span, print } from '../cv-data.js';
import { PLAN } from '../assets/cv/silhouettes.js';

const root = new URL('../', import.meta.url);
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const range = r => (r.end ? `${monthName(r.start)} to ${monthName(r.end)}` : `From ${monthName(r.start)}`);

// ---------- plan ----------
// Bars carry their dates as decimal years and the CSS places them between
// --from and --to, so cv.js can make the chart longer when a new year starts.
const T0 = 2017, T1 = 2028, year = ym => { const [y, m = 1] = String(ym).split('-').map(Number); return Number((y + (m - 1) / 12).toFixed(3)); };
const after = ym => { const [y, m] = ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
function plan() {
  const rows = [
    ...ROLES.map(r => ({ id: r.id, name: r.title, sub: `${r.employer.replace(' Defence and Space', '')}, ${r.scope}`, a: r.start, b: r.end && after(r.end), open: !r.end, d: r.discipline, kind: 'work', href: '#role-' + (r.group === 'consulting' ? 'consulting' : r.id), text: range(r) })),
    ...STUDIES.filter(s => s.kind === 'degree').map(s => ({ id: s.id, name: s.title.replace(' in Aerospace Engineering', ', Aerospace'), sub: s.org, a: s.start + '-09', b: s.end + '-09', d: s.discipline, kind: 'study', href: '#background', text: s.years }))
  ].sort((x, y) => y.a.localeCompare(x.a));
  const marks = STUDIES.filter(s => s.kind === 'cert');
  const bar = r => (r.open
    ? `<span class="gantt-bar gantt-ahead" style="--a:${year(r.a)};--b:var(--to)"><span class="sr">${e(r.text)}</span></span><span class="gantt-bar gantt-done" style="--a:${year(r.a)};--b:var(--now)"></span>`
    : `<span class="gantt-bar" style="--a:${year(r.a)};--b:${year(r.b)}"><span class="sr">${e(r.text)}</span></span>`);
  return `
      <ol class="gantt-rows">${rows.map(r => `
        <li class="gantt-row" data-d="${r.d}" data-kind="${r.kind}"${r.open ? ` data-open data-start="${r.a}"` : ''}>
          <a href="${r.href}"><strong>${e(r.name)}</strong> <span>${e(r.sub)}</span></a>
          <span class="gantt-track">${bar(r)}</span>
        </li>`).join('')}
        <li class="gantt-row" data-kind="cert">
          <a href="#background"><strong>Certificates</strong> <span>${e(marks.map(m => `${m.title.includes('PMP') ? 'PMP' : m.title} ${m.years}`).join(', '))}</span></a>
          <span class="gantt-track">${marks.map(m => `<i class="gantt-mark" data-d="${m.discipline}" style="--a:${year(m.start + '-07')}"></i>`).join('')}</span>
        </li>
      </ol>
      <div class="gantt-scale" aria-hidden="true">${Array.from({ length: T1 - T0 }, (_, i) => `<span style="--a:${T0 + i}">${T0 + i}</span>`).join('')}</div>
      <div class="gantt-today" data-today hidden><b>Today</b></div>`;
}

// ---------- career ----------
const list = a => (a.length ? `
            <ul>${a.map(p => `
              <li>${e(p)}</li>`).join('')}
            </ul>` : '');
const tags = a => `
            <p class="tags">${a.map(t => `<span>${e(t)}</span>`).join(' ')}</p>`;
const logo = id => { const c = COMPANIES.find(x => x.id === id); return `<span class="logo logo-${id}" role="img" aria-label="${e(c.name)}"></span>`; };
const when = r => `<p class="role-when"><span data-range="${r.id}">${range(r)}</span> <span data-length="${r.id}">${r.end ? span(months(r.start, r.end)) : ''}</span></p>`;
function role(r) {
  return `
        <article class="role" id="role-${r.id}" data-d="${r.discipline}" data-role="${r.id}">
          <img class="still" src="/assets/cv/stills/${r.id}.jpg" alt="" width="1280" height="720" loading="lazy">
          <div class="role-card">
            <div class="role-top">${logo('airbus')}${when(r)}</div>
            <h3>${e(r.title)}</h3>
            <p class="role-scope">${e(r.scope)}</p>
            <p class="role-place">${e(r.employer)}, ${e(r.place)}</p>
            <p class="role-line">${e(r.line)}</p>${r.id === 'avionics' ? `
            <div class="fleet" role="group" aria-label="Choose an aircraft">${AIRCRAFT.map((a, i) => `<button type="button" data-aircraft="${a.id}" aria-pressed="${!i}">${a.name}</button>`).join('')}</div>
            <p class="fleet-line" aria-live="polite">${e(AIRCRAFT[0].line)}</p>` : ''}${list(r.points.slice(r.skip || 0))}${tags(r.tags)}
          </div>
        </article>`;
}
function consulting() {
  const rs = ROLES.filter(r => r.group === 'consulting');
  return `
        <article class="role" id="role-consulting" data-role="consulting">
          <img class="still" src="/assets/cv/stills/consulting.jpg" alt="" width="1280" height="720" loading="lazy">
          <div class="role-card">
            <h3>Before Airbus, a year in consulting</h3>
            <p class="role-line">Two firms, six months each. I learned to enter somebody else's business, ask the right questions and leave something that works.</p>${rs.map(r => `
            <section class="role-small" data-d="${r.discipline}">
              <div class="role-top">${logo(r.id)}${when(r)}</div>
              <h4>${e(r.title)}, ${e(r.employer)}</h4>
              <p class="role-place">${e(r.scope)}, ${e(r.place.split(',')[0])}</p>
              <p>${e(r.line)}</p>${tags(r.tags)}
            </section>`).join('')}
          </div>
        </article>`;
}
const careerHtml = () => ROLES.filter(r => r.group === 'airbus').map(role).join('') + consulting();
// Airbus has no fixed number here because it grows; cv.js writes it.
const companies = () => COMPANIES.map(c => { const r = ROLES.find(x => x.id === c.id); return `
          <li>${logo(c.id)} <span data-company="${c.id}">${r ? span(months(r.start, r.end)) : `Since ${monthName(ROLES.filter(x => x.group === c.id).at(-1).start)}`}</span></li>`; }).join('');
const chapters = () => [...ROLES.filter(r => r.group === 'airbus').map(r => [r.id, r.side, r.start.slice(0, 4), r.discipline]), ['consulting', 'Consulting', '2021', '']].map(([id, side, y, d]) => `
          <li><a href="#role-${id}" data-chapter="${id}"${d ? ` data-d="${d}"` : ''}><b>${y}</b> ${side}</a></li>`).join('');

// ---------- disciplines ----------
const SEEN = { systems: 'The nose of a Eurodrone, see-through: antennas, computers and wiring', programme: 'The middle of the same Eurodrone, complete and painted', data: 'The tail of the same Eurodrone, part by part, each one tinted by a value' };
const trio = () => GROUPS.map((g, i) => `
          <li data-d="${g.id}">
            <span class="trio-picture"><img src="/assets/cv/disciplines.webp" alt="${SEEN[g.id]}" width="2400" height="800" loading="lazy" style="--i:${i}"></span>
            <h3>${e(g.title)}</h3>
            <p>${e(g.line)}</p>
            <p class="trio-where" data-where="${g.id}">${e(g.where)}.</p>
            <a href="#skills-${g.id}">${SKILLS.filter(s => s.group === g.id).length} skills, with evidence</a>
          </li>`).join('');

// ---------- skills ----------
const skills = () => GROUPS.map(g => `
        <section class="skill-group" data-d="${g.id}" aria-labelledby="skills-${g.id}">
          <h3 id="skills-${g.id}">${e(g.name)}</h3>
          <ul>${SKILLS.filter(s => s.group === g.id).map(s => `
            <li><details class="skill" data-skill="${s.id}" data-level="${s.level}"><summary>${e(s.name)}<span class="sr">, ${LEVELS[s.level].name.toLowerCase()}</span></summary><p><span data-skill-text="${s.id}">${e(s.text)}</span>${s.where ? ` <em>${e(s.where)}</em>` : ''}</p></details></li>`).join('')}
          </ul>
        </section>`).join('');

// ---------- background ----------
const studies = () => STUDIES.map(s => `
          <li data-d="${s.discipline}"><img src="/${s.logo}" alt="" width="56" height="56" loading="lazy"><div><h4>${e(s.title)}</h4><p>${e(s.org)}, ${s.years}</p></div></li>`).join('');
const languages = () => LANGUAGES.map(l => `
          <li><img src="/assets/flags/${l.code}.svg" alt="" width="42" height="28" loading="lazy"><span class="lang-name">${l.name}</span> <strong>${l.level}</strong>${l.note ? ` <span class="lang-note">${l.note}</span>` : ''}<span class="lang-steps" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i${i < l.steps ? ' class="on"' : l.steps === 0 && i === 0 ? ' class="soon"' : ''}></i>`).join('')}</span></li>`).join('');

const jsonld = () => JSON.stringify({
  '@context': 'https://schema.org', '@type': 'ProfilePage', url: PERSON.site,
  mainEntity: {
    '@type': 'Person', name: PERSON.name, url: PERSON.site, image: PERSON.site + 'assets/cesar-hq.png', email: 'mailto:' + PERSON.email, jobTitle: 'Aerospace Systems Engineer', sameAs: [PERSON.linkedin],
    worksFor: { '@type': 'Organization', name: 'Airbus Defence and Space' }, alumniOf: STUDIES.filter(s => s.kind === 'degree').map(s => ({ '@type': 'CollegeOrUniversity', name: s.org })),
    hasCredential: STUDIES.map(s => ({ '@type': 'EducationalOccupationalCredential', name: s.title, credentialCategory: s.kind === 'cert' ? 'certificate' : 'degree' })),
    knowsLanguage: ['es', 'gl', 'en', 'fr', 'pt'], knowsAbout: SKILLS.filter(s => s.level === 'work').map(s => s.name)
  }
}).replace(/</g, '\\u003c');

// ---------- printed CV ----------
const FLEET = { avionics: ['tornado', 'eurodrone', 'ravenstorm'], programme: ['tanker'], power: ['eurodrone'] }, SIZE = { tornado: 32, eurodrone: 52, ravenstorm: 25, tanker: 68 };
const shape = k => { const p = PLAN[k], w = SIZE[k]; return `<svg viewBox="0 0 ${p.w} ${p.h}" width="${w}" height="${Math.round(w * p.h / p.w)}" aria-hidden="true"><path d="${p.d}"/></svg>`; };
// Written as if the avionics role had not started; cv.html updates it from 1 February 2027.
const BEFORE = print(new Date('2026-12-01T12:00:00Z'));
const entry = (when, body, id = '', extra = '', kind = '') => `
        <article class="entry${kind}"${id ? ` data-role="${id}"` : ''}><div class="when"><p>${when}</p>${extra}</div><div class="what">${body}</div></article>`;
function sheet() {
  const two = t => t.replace(/( to )(.+)/, ' <span>to $2</span>'), job = r => entry(two(BEFORE.range(r)), `<h3>${e(r.title)}</h3><p class="org">${e(r.employer)}, ${e(r.place)}</p><p class="scope">${e(r.scope)}</p>${r.points.length ? `<ul>${r.points.map(p => `<li>${e(p)}</li>`).join('')}</ul>` : `<p>${e(r.line)}</p>`}`, r.id, FLEET[r.id] ? `<div class="fleet">${FLEET[r.id].map(shape).join('')}</div>` : '');
  const study = s => entry(s.years, `<h3>${e(s.title)}</h3><p class="org">${e(s.org)}</p>`, '', '', ' study');
  const used = g => SKILLS.filter(s => s.group === g && s.level !== 'lab').map(s => `<span data-skill="${s.id}">${e(BEFORE.skill(s))}</span>`).join(', ');
  return `
      <header>
        <h1>${e(PERSON.name)}</h1>
        <p class="title" data-print="title">${e(BEFORE.title)}</p>
        <p class="contact"><a href="mailto:${PERSON.email}">${PERSON.email}</a> <a href="${PERSON.linkedin}">linkedin.com/in/cesarsgz</a> <a href="${PERSON.site}">cesar-solla.pages.dev</a></p>
      </header>
      <section><h2>Profile</h2><p class="profile" data-print="profile">${e(BEFORE.profile)}</p></section>
      <section><h2>Experience</h2>${ROLES.map(job).join('')}
      </section>
      <section><h2>Education and certificates</h2>${STUDIES.map(study).join('')}
      </section>
      <section class="lists"><h2>Skills</h2>${GROUPS.map(g => entry(e(g.id === 'data' ? 'Data and software' : g.name), `<p>${used(g.id)}.</p>`)).join('')}
      </section>
      <section class="lists"><h2>Languages</h2>${entry('Spoken', `<p>${LANGUAGES.map(l => `${l.name} (${l.level === 'Learning' ? 'learning' : l.level === 'Native' ? 'native' : l.level})`).join(', ')}.</p>`)}
      </section>
      <section class="lists"><h2>Own projects</h2>${PROJECTS.map(p => entry(e(p.name), `<p>${e(p.text)}${p.link ? ` <a href="${PERSON.site}">See it at cesar-solla.pages.dev</a>` : ''}</p>`)).join('')}
      </section>`;
}

// What the PDFs depend on. build-cv-pdf.mjs saves it next to them and the tests compare it.
export const PDF_DATES = { 'cesar-solla-cv.pdf': '2026-12-01', 'cesar-solla-cv-2027.pdf': '2027-02-01' };
export function pdfSource(html) {
  const day = d => { const p = print(new Date(`${d}T12:00:00Z`)); return [p.title, p.profile, ...ROLES.map(p.range), ...SKILLS.map(p.skill)]; };
  return createHash('sha256').update(html.replace(/\r\n/g, '\n')).update(JSON.stringify(Object.values(PDF_DATES).map(day))).digest('hex').slice(0, 16);
}

export const FILES = {
  'index.html': { trio, plan, companies, career: careerHtml, chapters, skills, studies, languages, jsonld: () => `<script type="application/ld+json">${jsonld()}</script>` },
  'cv.html': { sheet }
};

export function fill(html, regions) {
  const seen = new Set();
  const out = html.replace(/<!-- cv:(\w+) -->[\s\S]*?<!-- \/cv:\1 -->/g, (all, k) => { if (!regions[k]) throw new Error(`unknown region ${k}`); seen.add(k); return `<!-- cv:${k} -->${regions[k]()}<!-- /cv:${k} -->`; });
  const missing = Object.keys(regions).filter(k => !seen.has(k)); if (missing.length) throw new Error(`no region for: ${missing.join(', ')}`); return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [name, regions] of Object.entries(FILES)) {
  const file = new URL(name, root), before = readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), out = fill(before, regions);
  if (process.argv.includes('--check')) { if (out !== before) { console.error(`${name} is out of date. Run: node scripts/build-cv.mjs`); process.exitCode = 1; } else console.log(`${name} is up to date`); }
  else { if (out !== before) writeFileSync(file, out); console.log(out === before ? `${name}: nothing to change` : `${name} updated`); }
}
