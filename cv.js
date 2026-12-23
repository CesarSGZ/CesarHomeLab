// Behaviour of the public CV. The page is complete without it: this file adds
// what depends on today's date, the job check, the film and the 3D career.
import { PERSON, ROLES, AIRCRAFT, COMPANIES, GROUPS, SKILLS, LEVELS, about, career, dates, inCompany, phase, skillLevel, skillText, texts, monthOf } from './cv-data.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const params = new URLSearchParams(location.search), asked = params.get('date');
// ?date=2027-02-01 shows the page as it will look on another day.
const today = asked && !Number.isNaN(Date.parse(asked)) ? new Date(`${asked.slice(0, 10)}T09:00:00Z`) : new Date();
const still = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;
const VERSION = '20261223b';

// ---------- texts that move with the calendar ----------
const c = career(today), moved = c.now?.id === 'avionics', T = texts(today);
const cap = t => t[0].toUpperCase() + t.slice(1), set = (s, t) => $$(s).forEach(e => { e.textContent = t; });
function live() {
  set('[data-text="headline"]', T.headline);
  const name = { avionics: 'Avionics Systems Engineer', programme: 'A330 MRTT programme office' }, city = r => r.place.split(',')[0];
  const now = c.now ? `Now: ${name[c.now.id] || c.now.title}, ${city(c.now)}.` : '';
  set('[data-status]', c.next ? `${now} In ${c.days} ${c.days === 1 ? 'day' : 'days'}: ${name[c.next.id] || c.next.title}, ${city(c.next)}.` : `${now.slice(0, -1)}, Germany.`);
  const fact = (k, dt, dd) => { const e = $(`[data-fact="${k}"]`); if (!e) return; if (!dd) { e.remove(); return; } $('dt', e).textContent = dt; $('dd', e).textContent = dd; };
  if (c.now) fact('now', 'Now', `${c.now.title === 'Project Management Office' ? 'Project Management Office, A330 MRTT' : c.now.title}, ${c.now.place}`);
  fact('next', 'Next', c.next ? `${c.next.title}, ${c.next.place}. Starts in ${c.days} ${c.days === 1 ? 'day' : 'days'}` : '');
  fact('total', 'Experience', `${cap(about(c.total))}, ${about(c.airbus, 'en', false)} of them at Airbus`);
  for (const x of COMPANIES) set(`[data-company="${x.id}"]`, cap(inCompany(x.id, today)));
  for (const r of ROLES) {
    const d = dates(r, today); set(`[data-range="${r.id}"]`, d.range); set(`[data-length="${r.id}"]`, d.length);
    $$(`[data-role="${r.id}"]`).forEach(e => { e.dataset.phase = d.phase; });
  }
  for (const s of SKILLS) { const l = skillLevel(s, today), e = $(`[data-skill="${s.id}"]`); if (!e) continue; e.dataset.level = l; set(`[data-skill-text="${s.id}"]`, skillText(s, today)); const sr = $('.sr', e); if (sr) sr.textContent = `, ${LEVELS[l].name.toLowerCase()}`; }
  if (!SKILLS.some(s => skillLevel(s, today) === 'next')) $('[data-level-next]')?.remove();
  set('[data-year]', monthOf(today).slice(0, 4));
  const ld = $('script[type="application/ld+json"]'), data = JSON.parse(ld.textContent); data.mainEntity.jobTitle = T.jobTitle; ld.textContent = JSON.stringify(data);
  if (phase(ROLES[0], today) !== 'next') {
    $$('[data-pdf]').forEach(a => { a.href = `/assets/cv/cesar-solla-cv-2027.pdf?v=${VERSION}`; });
    set('.plan-lead', 'Solid bars are jobs and pale ones are degrees. The line is today, and the bar of the current job grows with it.');
    for (const g of GROUPS) if (g.later) set(`[data-where="${g.id}"]`, `${g.later}.`);
  }
}

// ---------- the plan ----------
function plan() {
  const g = $('.gantt'), line = $('[data-today]'), scale = $('.gantt-scale'); if (!g || !line) return;
  const [y, m, d] = monthDay(today); let to = Number(getComputedStyle(g).getPropertyValue('--to'));
  // The chart ends with the current year, so it gets one column longer every January.
  for (; to <= y; to++) { const s = document.createElement('span'); s.style.setProperty('--a', to); s.textContent = to; scale.append(s); }
  g.style.setProperty('--to', to); g.style.setProperty('--now', (y + (m - 1 + (d - 1) / 31) / 12).toFixed(3)); line.hidden = false;
  const n = to - 1 - Number(getComputedStyle(g).getPropertyValue('--from')); $('#plan-title').textContent = `${['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'][n - 10] || n} years in one plan`;
  $$('.gantt-row[data-open]').forEach(r => { r.dataset.phase = r.dataset.start > monthOf(today) ? 'next' : 'now'; });
}
const monthDay = d => { const [y, m] = monthOf(d).split('-').map(Number); return [y, m, Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric' }).format(d))]; };

// ---------- small pieces ----------
let toastTimer = 0;
const toast = t => { const e = $('[data-toast]'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 2600); };
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); } catch {
    const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) { toast('Your browser did not allow copying. Select the text instead.'); return; }
  } toast(done);
}
function summary() {
  const p = $('[data-summary]'); let lang = 'en'; const show = l => { lang = l; p.lang = l; p.textContent = T[l]; $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l))); };
  show('en'); $$('[data-lang]').forEach(b => b.addEventListener('click', () => show(b.dataset.lang)));
  $('[data-copy-summary]').addEventListener('click', () => copy(T[lang], 'Summary copied'));
  $('[data-vcard]').addEventListener('click', () => {
    const role = c.now?.title || T.jobTitle, card = ['BEGIN:VCARD', 'VERSION:3.0', 'N:Solla González;César;;;', `FN:${PERSON.name}`, 'ORG:Airbus Defence and Space', `TITLE:${role}`, `EMAIL;TYPE=INTERNET:${PERSON.email}`, `URL:${PERSON.site}`, `X-SOCIALPROFILE;TYPE=linkedin:${PERSON.linkedin}`, 'END:VCARD', ''].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([card], { type: 'text/vcard' })); a.download = 'cesar-solla-gonzalez.vcf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Contact card saved');
  });
}
const mail = () => $('[data-copy-mail]').addEventListener('click', () => copy(PERSON.email, 'Address copied'));
function menu() {
  const b = $('.menu-toggle'), n = $('#menu'), top = $('[data-top]'), open = v => { b.setAttribute('aria-expanded', String(v)); top.classList.toggle('open', v); };
  b.addEventListener('click', () => open(b.getAttribute('aria-expanded') !== 'true')); n.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { open(false); b.focus(); } });
  const on = () => top.classList.toggle('solid', scrollY > innerHeight * .72); addEventListener('scroll', on, { passive: true }); on();
}
const colour = () => { const m = $('meta[name="theme-color"]'); if (m) m.content = root.dataset.theme === 'night' ? '#121c31' : '#f4f7f9'; };

// ---------- the opening ----------
function hero() {
  const v = $('[data-hero-video]'), pause = $('[data-hero-pause]'), box = $('[data-hero]'); if (!v) return;
  const tall = matchMedia('(max-aspect-ratio: 4/5)'), light = navigator.connection?.saveData; let stopped = false, seen = true;
  const src = () => `/assets/cv/hero-${root.dataset.theme === 'day' ? 'day' : 'night'}-${tall.matches ? 'tall' : 'wide'}`;
  const load = () => { const s = src(); $$('picture *', box).forEach(e => { const k = e.srcset ? 'srcset' : 'src'; e.setAttribute(k, `/assets/cv/hero-${root.dataset.theme === 'day' ? 'day' : 'night'}-${e.tagName === 'SOURCE' ? 'tall' : 'wide'}.jpg`); }); v.classList.remove('on'); if (still.matches || light) return; v.src = `${s}.mp4?v=${VERSION}`; play(); };
  const play = () => { if (!stopped && seen && !still.matches && !light) v.play().then(() => { v.classList.add('on'); pause.hidden = false; }).catch(() => {}); };
  pause.addEventListener('click', () => { stopped = !stopped; pause.setAttribute('aria-pressed', String(stopped)); $('span', pause).textContent = stopped ? 'Play background' : 'Pause background'; if (stopped) v.pause(); else play(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) play(); else v.pause(); }).observe(box);
  addEventListener('csg:theme', load); tall.addEventListener('change', load); still.addEventListener('change', () => (still.matches ? (v.pause(), v.classList.remove('on')) : load()));
  if (document.readyState === 'complete') load(); else addEventListener('load', load, { once: true });
}
function film() {
  const d = $('[data-film]'), v = $('video', d); let from = null;
  const src = () => { if (v.childElementCount) return; v.poster = v.dataset.poster; for (const [s, t] of [['/assets/brief/mission-brief-av1.mp4', 'video/mp4; codecs="av01.0.08M.10"'], ['/assets/brief/mission-brief.mp4', 'video/mp4']]) { const e = document.createElement('source'); e.src = `${s}?v=6`; e.type = t; v.append(e); } v.load(); };
  // Some computers say they can play AV1 and then cannot: go on with the H.264 file from the same second.
  v.addEventListener('error', () => { if (!v.currentSrc.includes('-av1')) return; const t = v.currentTime; v.src = '/assets/brief/mission-brief.mp4?v=6'; v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true }); if (d.open) v.play().catch(() => {}); });
  $$('[data-film-open]').forEach(b => b.addEventListener('click', () => { from = b; src(); d.showModal(); $('[data-hero-video]')?.pause(); v.currentTime = 0; v.play().catch(() => {}); }));
  $('[data-film-close]').addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { v.pause(); if (document.fullscreenElement) document.exitFullscreen(); from?.focus(); if (!still.matches && $('[data-hero-pause]')?.getAttribute('aria-pressed') !== 'true' && $('[data-hero]').getBoundingClientRect().bottom > 0) $('[data-hero-video]')?.play().catch(() => {}); });
}
function lazyVideos() {
  const io = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => { if (!isIntersecting) { v.pause(); return; } if (!v.src) v.src = v.dataset.src; if (!still.matches) v.play().catch(() => {}); }), { rootMargin: '120px' });
  const near = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting) { v.poster = v.dataset.poster; near.unobserve(v); } }), { rootMargin: '1200px' });
  $$('[data-lazy-video]').forEach(v => { near.observe(v); io.observe(v); if (still.matches) v.controls = true; });
}

// ---------- the job check ----------
function jobCheck() {
  const f = $('[data-check]'), out = $('[data-check-result]'), area = $('textarea', f); let mod = null; const load = () => (mod ||= import('./assets/cv/jobcheck.js'));
  area.addEventListener('focus', load, { once: true });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  async function run(scroll = true) {
    const { check, verdict, asText, STATUS } = await load(), r = check(area.value, today); out.replaceChildren(); out.hidden = false;
    out.append(el('h3', '', verdict(r)));
    if (r.rows.length >= 3) {
      const bar = el('div', 'match-bar'); bar.setAttribute('aria-hidden', 'true'); for (const k of ['full', 'part', 'none', 'ask']) if (r[k]) { const i = el('i'); i.dataset.status = k; i.style.flexGrow = r[k]; bar.append(i); } out.append(bar);
      const t = el('table', 'matrix'), h = el('thead'), hr = el('tr'), b = el('tbody'); for (const x of ['Your text says', 'Result', 'My answer']) { const th = el('th', '', x); th.scope = 'col'; hr.append(th); } h.append(hr); t.append(el('caption', 'sr', 'Compliance matrix'), h, b);
      for (const x of r.rows) {
        const tr = el('tr'), q = el('td', 'm-quote', x.quote), s = el('td', 'm-status'), a = el('td', 'm-answer'), pill = el('span', 'pill', STATUS[x.status]); pill.dataset.status = x.status; tr.dataset.status = x.status; q.dataset.label = 'Your text says'; s.append(pill);
        a.append(el('strong', '', x.name), document.createTextNode(` ${x.evidence}`)); if (x.note) a.append(document.createTextNode(` ${x.note}.`)); if (x.where) a.append(document.createTextNode(' '), el('em', '', x.where)); tr.append(q, s, a); b.append(tr);
      }
      const act = el('div', 'actions'), cp = el('button', 'button', 'Copy the matrix'), mail = el('a', 'button button-quiet', 'Email me about this job'); cp.type = 'button'; cp.addEventListener('click', () => copy(asText(r), 'Matrix copied')); mail.href = `mailto:${PERSON.email}?subject=${encodeURIComponent('A job for you')}`; act.append(cp, mail);
      out.append(t, act, el('p', 'note', 'The page compares words, not people. If something important is missing, ask me.'));
    }
    if (scroll) { out.focus({ preventScroll: true }); out.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' }); }
  }
  f.addEventListener('submit', e => { e.preventDefault(); run(); });
  $$('[data-example]', f).forEach(b => b.addEventListener('click', async () => { area.value = (await load()).EXAMPLES[b.dataset.example]; run(); }));
}

// On a phone each group shows eight skills first.
function shortLists() {
  $$('.skill-group').forEach(g => {
    const items = $$('li', g), b = document.createElement('button'); b.type = 'button'; b.className = 'button button-quiet button-small skill-more'; b.textContent = `Show all ${items.length}`; g.classList.add('short'); g.append(b);
    b.addEventListener('click', () => { g.classList.remove('short'); $('summary', items[8]).focus(); });
  });
}

// ---------- the career in 3D ----------
function careerStage() {
  const box = $('[data-stage]'), roles = $$('.role'), links = $$('[data-chapter]'), buttons = $$('[data-aircraft]'); let stage = null, tried = false;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => { if (a.dataset.chapter === e.target.dataset.role) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }), { rootMargin: '-48% 0px -48% 0px' });
  roles.forEach(r => io.observe(r));
  buttons.forEach(b => b.addEventListener('click', () => { buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('.fleet-line').textContent = AIRCRAFT.find(a => a.id === b.dataset.aircraft).line; stage?.aircraft(b.dataset.aircraft); }));
  const off = err => { root.classList.remove('has-stage'); if (err) console.warn('3D career not available, showing pictures instead.', err); };
  if (!root.classList.contains('has-stage')) return;
  new IntersectionObserver(async ([e], o) => {
    if (!e.isIntersecting || tried) return; tried = true; o.disconnect();
    try { const { mount } = await import(`./assets/cv/stage.js?v=${VERSION}`); stage = await mount(box, { roles, still, lost: off }); if (!stage) off(); } catch (err) { off(err); }
  }, { rootMargin: '150% 0px' }).observe(box);
}

// A part that fails does not take the others with it. If this file never gets here, the head of index.html goes back to the still pictures.
for (const start of [live, plan, summary, mail, menu, colour, hero, film, lazyVideos, jobCheck, shortLists, careerStage]) { try { start(); } catch (err) { console.error(err); } }
addEventListener('csg:theme', colour); root.dataset.ready = '';
