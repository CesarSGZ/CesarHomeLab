// Empleo: a job search. Pure functions, shared by the page (control/empleo.js), the API
// (functions/control/api/empleo/status.js, functions/api/empleo.js) and the robot that finds offers
// (scripts/empleo-buscar.mjs), so every change is applied the same way everywhere.
// The repository is public: who is looking, for what and where is not here. It is the search settings («search»), which live
// only in D1 (row empleo-search). compile() turns them into rules; the tests use invented ones.
//   offers  what the robot or Claude found, with a fit score and the reasons behind it
//   apps    every application sent, with what was tried (CV version, channel, message...) and how far it got
//   cvs     the CV versions, so the results can be compared version against version

export const MAX_OFFERS = 3000, MAX_APPS = 2000, MAX_CVS = 40, MAX_RUNS = 60;
const TRACK = /^[A-Z]$/, PLACE = /^[\w-]{1,30}$/, DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/, ID = /^[\w.:-]{1,80}$/;

export const CHANNELS = ['LinkedIn Easy Apply', 'LinkedIn → web empresa', 'Web empresa', 'StepStone', 'Indeed', 'Agencia de Empleo', 'Arbeitnow', 'englishjobs.de', 'Referido', 'Me contactó un recruiter', 'Otro'];
// How far an application got. Everything after 'ghosted' counts as an interview, even if it ended in a no.
// 'ghosted' is set by the robot: more than a month with no answer and nobody touched it.
export const PHASES = {
  sent: 'Enviada',
  ghosted: 'Sin respuesta (+1 mes)',
  rejected: 'Rechazo sin entrevista',
  screen: 'Llamada de recruiter',
  interview: 'Entrevista',
  final: 'Entrevista final',
  offer: 'Oferta',
};
const INTERVIEW = new Set(['screen', 'interview', 'final', 'offer']);
export const OFFER_STATUS = ['new', 'saved', 'applied', 'discarded'];

export const emptyDoc = () => ({ v: 1, offers: [], apps: [], cvs: [{ id: 'CV-A', date: '', what: 'Versión base' }], runs: [] });
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const str = (v, max) => String(v ?? '').trim().slice(0, max);
const oneOf = (v, re) => (typeof v === 'string' && re.test(v) ? v : '');
const pick = (v, list, fallback = '') => (list.includes(v) ? v : fallback);
const url = v => (/^https?:\/\/\S+$/i.test(String(v || '').trim()) ? String(v).trim().slice(0, 600) : '');
const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== '' && v !== null ? Math.max(lo, Math.min(hi, n)) : null; };

export function normOffer(o) {
  if (!o || typeof o !== 'object') throw new Error('invalid_offer');
  const title = str(o.title, 200);
  if (!title) throw new Error('invalid_offer');
  return {
    id: oneOf(o.id, ID) || newId(),
    source: str(o.source, 30) || 'manual',
    ext: str(o.ext, 120),
    title,
    company: str(o.company, 120),
    location: str(o.location, 120),
    url: url(o.url),
    posted: oneOf(o.posted, DATE),
    found: str(o.found, 30),
    lang: pick(o.lang, ['en', 'de', ''], ''),
    german: pick(o.german, ['required', 'plus', 'none', ''], ''),
    spanish: !!o.spanish,
    remote: !!o.remote,
    score: int(o.score, 0, 100) ?? 0,
    reasons: (Array.isArray(o.reasons) ? o.reasons : []).map(r => str(r, 60)).filter(Boolean).slice(0, 8),
    track: oneOf(o.track, TRACK),
    status: pick(o.status, OFFER_STATUS, 'new'),
    snippet: str(o.snippet, 600),
    note: str(o.note, 4000),
    letter: str(o.letter, 8000),
    cv: str(o.cv, 20),
  };
}

export function normApp(a) {
  if (!a || typeof a !== 'object') throw new Error('invalid_app');
  const company = str(a.company, 120);
  if (!company) throw new Error('invalid_app');
  return {
    id: oneOf(a.id, ID) || newId(),
    offer: oneOf(a.offer, ID),
    date: oneOf(a.date, DATE),
    time: oneOf(a.time, TIME),
    company,
    title: str(a.title, 200),
    url: url(a.url),
    track: oneOf(a.track, TRACK),
    channel: pick(a.channel, CHANNELS, ''),
    cv: str(a.cv, 20),
    location: oneOf(a.location, PLACE),
    daysPosted: int(a.daysPosted, 0, 365),
    lang: pick(a.lang, ['en', 'de', ''], ''),
    message: !!a.message,
    contact: str(a.contact, 120),
    phase: pick(a.phase, Object.keys(PHASES), 'sent'),
    open: a.open !== false,
    replyDate: oneOf(a.replyDate, DATE),
    followed: oneOf(a.followed, DATE),
    touched: oneOf(a.touched, DATE),
    notes: str(a.notes, 4000),
  };
}

const normCv = c => {
  const id = str(c?.id, 20);
  if (!id) throw new Error('invalid_cv');
  // The file itself lives in its own row (empleo-cv:<id>); the document keeps only what it is.
  const f = c.file && typeof c.file === 'object' ? c.file : null;
  const file = f && str(f.name, 120) ? { name: str(f.name, 120), type: str(f.type, 100), size: int(f.size, 0, 5e6) ?? 0, uploaded: str(f.uploaded, 30) } : null;
  return { id, date: oneOf(c.date, DATE), what: str(c.what, 300), ...(file ? { file } : {}) };
};
// Same source id, or the same link when one has no id (one added by hand or by Claude). Two robot offers can share a link
// (a company's general careers page) and still be different jobs.
const sameOffer = (a, b) => (a.ext && b.ext ? a.source === b.source && a.ext === b.ext : !!a.url && a.url === b.url);

// The robot runs several times a day and sends everything it sees: an offer already known keeps what was done
// with it (saved, discarded, notes, letter) and only its facts are refreshed.
function addOffers(doc, list) {
  const offers = doc.offers.slice();
  let added = 0;
  for (const raw of Array.isArray(list) ? list : []) {
    const o = normOffer(raw);
    const i = offers.findIndex(x => x.id === o.id || sameOffer(x, o));
    if (i < 0) { offers.unshift(o); added++; continue; }
    const old = offers[i];
    offers[i] = { ...old, ...o, id: old.id, found: old.found || o.found, status: old.status, note: old.note || o.note, letter: old.letter || o.letter, cv: old.cv || o.cv, track: o.track || old.track };
  }
  return { offers: prune(offers), added };
}
// Past the cap, offers saved or applied to are kept; the oldest new and discarded ones go first.
function prune(offers) {
  if (offers.length <= MAX_OFFERS) return offers;
  const keep = offers.filter(o => o.status !== 'discarded' && o.status !== 'new');
  const rest = offers.filter(o => o.status === 'discarded' || o.status === 'new');
  return [...keep, ...rest].slice(0, MAX_OFFERS);
}

export function applyOps(doc, ops) {
  let d = { ...emptyDoc(), ...structuredClone(doc || emptyDoc()) };
  for (const op of Array.isArray(ops) ? ops : []) {
    switch (op?.op) {
      case 'offers.add': { d.offers = addOffers(d, op.offers).offers; break; }
      case 'offer.put': {
        const i = d.offers.findIndex(o => o.id === op.offer?.id);
        const next = normOffer(i < 0 ? op.offer : { ...d.offers[i], ...op.offer });
        if (i < 0) d.offers.unshift(next); else d.offers[i] = next;
        break;
      }
      case 'offer.delete': d.offers = d.offers.filter(o => o.id !== op.id); break;
      case 'app.put': {
        const i = d.apps.findIndex(a => a.id === op.app?.id);
        const next = normApp(i < 0 ? op.app : { ...d.apps[i], ...op.app });
        if (i < 0) d.apps.unshift(next); else d.apps[i] = next;
        if (next.offer) d.offers = d.offers.map(o => (o.id === next.offer ? { ...o, status: 'applied' } : o));
        break;
      }
      case 'app.delete': d.apps = d.apps.filter(a => a.id !== op.id); break;
      case 'cv.put': {
        const i = d.cvs.findIndex(x => x.id === op.cv?.id);
        const c = normCv(i < 0 ? op.cv : { ...d.cvs[i], ...op.cv });
        if (i < 0) d.cvs.push(c); else d.cvs[i] = c;
        break;
      }
      case 'cv.delete': d.cvs = d.cvs.filter(c => c.id !== op.id); break;
      case 'run.log': {
        const r = op.run || {};
        d.runs = [{ at: str(r.at, 30), source: str(r.source, 30), seen: int(r.seen, 0, 1e6) ?? 0, added: int(r.added, 0, 1e6) ?? 0, error: str(r.error, 200) }, ...d.runs].slice(0, MAX_RUNS);
        break;
      }
      default: throw new Error('invalid_op');
    }
  }
  if (d.apps.length > MAX_APPS) throw new Error('too_many_apps');
  if (d.cvs.length > MAX_CVS) throw new Error('too_many_cvs');
  return d;
}

// ---------- Reading an offer: does it fit? ----------
// Rules, not magic: each point has a reason shown on the card, so a wrong score is easy to spot and fix.
const EN_WORDS = /\b(the|and|you|your|with|our|for|will|we|are|team|experience|skills)\b/gi;
const DE_WORDS = /\b(und|die|der|das|mit|für|wir|sie|ihre|eine|einen|bei|unser|deine|du)\b/gi;

export function language(text) {
  const t = String(text || '');
  const en = (t.match(EN_WORDS) || []).length, de = (t.match(DE_WORDS) || []).length;
  if (en + de < 6) return /\(m\/w\/d\)|\(w\/m\/d\)/i.test(t) && de >= en ? 'de' : en > de ? 'en' : '';
  return en > de * 1.3 ? 'en' : 'de';
}

// The search settings with their patterns ready to use, or null if there are none yet. Throws if a pattern is broken.
export function compile(search) {
  if (!search?.rules?.title) return null;
  const rx = p => new RegExp(p || '', 'i'), rule = r => ({ ...r, re: rx(r.re) }), { rules } = search;
  return { ...search, near: rx(search.near), rules: {
    ...rules, title: rx(rules.title), out: rules.out ? rx(rules.out) : null, titles: (rules.titles || []).map(rule), text: (rules.text || []).map(rule),
    required: rules.required && rule(rules.required), plus: rules.plus && rule(rules.plus), tracks: (rules.tracks || []).map(t => ({ ...t, all: t.all.map(rx) })),
  } };
}

export function scoreOffer(o, S) {
  if (!S) return null;
  const R = S.rules, title = String(o.title || ''), text = `${title}\n${o.description || ''}`, reasons = [], extra = {};
  if (R.out?.test(title) || !R.title.test(title)) return null;
  let score = S.base || 0;
  const add = r => { if (!r) return; score += r.score || 0; if (r.reason) reasons.push(r.reason); };
  add(R.titles.find(r => r.re.test(title)));
  const lang = o.lang || language(o.description ? o.description : title);
  add(R.langs?.[lang]);
  let german = '';
  // Sentence by sentence: a language that is «a plus» in one sentence is not a requirement because of another.
  const sentences = text.split(/[.;\n]/), plus = s => !!R.plus?.re.test(s);
  if (sentences.some(s => R.required?.re.test(s) && !plus(s))) { german = 'required'; add(R.required); }
  else if (sentences.some(plus)) { german = 'plus'; add(R.plus); }
  else if (o.description) german = 'none';
  for (const r of R.text) { const hit = r.re.test(r.where === 'title' ? title : text); if (hit) add(r); if (r.field) extra[r.field] = hit; }
  if (o.remote) add(R.remote);
  const via = R.tracks.find(t => t.all.every(re => re.test(t.company ? `${text}\n${o.company || ''}` : text)));
  add(via);
  return { score: Math.max(0, Math.min(100, score)), reasons, lang, german, spanish: false, ...extra, track: via?.track || R.track || '' };
}

// ---------- Results: what is working ----------
export const isReply = a => a.phase !== 'sent' && a.phase !== 'ghosted';
export const isInterview = a => INTERVIEW.has(a.phase);
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const freshness = n => (n === null || n === undefined ? '' : n <= 1 ? '0-1 días' : n <= 3 ? '2-3 días' : n <= 7 ? '4-7 días' : '8+ días');
export const hourBand = time => {
  if (!time) return '';
  const h = Number(time.slice(0, 2));
  return h < 12 ? 'Mañana (<12h)' : h < 15 ? 'Mediodía (12-15h)' : h < 19 ? 'Tarde (15-19h)' : 'Noche (19h+)';
};
export const weekday = date => (date ? WEEKDAYS[new Date(date + 'T12:00:00Z').getUTCDay()] : '');

// Follow-up after 7 days without an answer (once). More than a month since it was sent, last touched or followed up,
// still without an answer: it is given up ('lost'), and the robot closes it as 'ghosted'.
export const GIVE_UP_DAYS = 30;
export function followUp(a, today) {
  if (!a.open || a.phase !== 'sent' || !a.date) return '';
  const last = [a.date, a.touched, a.followed].filter(Boolean).sort().at(-1);
  if (daysBetween(last, today) > GIVE_UP_DAYS) return 'lost';
  return !a.followed && daysBetween(a.date, today) >= 7 ? 'follow' : '';
}
// What really needs César: only processes where the company has answered and it is still open. Waiting is not a task.
const NEXT = { screen: 'Contestar al recruiter y preparar la llamada', interview: 'Preparar la entrevista', final: 'Preparar la entrevista final', offer: 'Leer la oferta y contestar' };
export const linkOf = (doc, a) => a.url || (doc.offers || []).find(o => o.id === a.offer)?.url || '';
export const toDo = doc => (doc.apps || []).filter(a => a.open && NEXT[a.phase]).map(a => ({ app: a, what: NEXT[a.phase], url: linkOf(doc, a) }));
export const closeGhosted = (doc, today) => (doc.apps || []).filter(a => followUp(a, today) === 'lost')
  .map(a => ({ op: 'app.put', app: { id: a.id, phase: 'ghosted', open: false } }));

// The offers worth showing: the settings say which languages rule one out.
export const fits = (o, S) => !(S?.skip?.lang || []).includes(o.lang) && !(S?.skip?.german || []).includes(o.german);

export const DIMENSIONS = [
  { key: 'cv', label: 'Versión de CV', value: a => a.cv },
  { key: 'track', label: 'Vía', value: (a, S) => (a.track ? [a.track, S?.tracks?.[a.track]].filter(Boolean).join(' · ') : '') },
  { key: 'channel', label: 'Canal', value: a => a.channel },
  { key: 'message', label: 'Mensaje al recruiter', value: a => (a.message ? 'Con mensaje' : 'Sin mensaje') },
  { key: 'location', label: 'Ubicación en el CV', value: (a, S) => S?.locations?.[a.location] || a.location || '' },
  { key: 'fresh', label: 'Antigüedad de la oferta', value: a => freshness(a.daysPosted), order: ['0-1 días', '2-3 días', '4-7 días', '8+ días'] },
  { key: 'lang', label: 'Idioma de la oferta', value: a => ({ en: 'Inglés', de: 'Alemán' }[a.lang] || '') },
  { key: 'weekday', label: 'Día de la semana', value: a => weekday(a.date), order: WEEKDAYS.slice(1).concat(WEEKDAYS[0]) },
  { key: 'hour', label: 'Franja horaria', value: a => hourBand(a.time), order: ['Mañana (<12h)', 'Mediodía (12-15h)', 'Tarde (15-19h)', 'Noche (19h+)'] },
];
export const ENOUGH = 10;

export function groupBy(apps, dim, search) {
  const map = new Map();
  for (const a of apps) {
    const k = dim.value(a, search);
    if (!k) continue;
    const g = map.get(k) || { key: k, n: 0, replies: 0, interviews: 0 };
    g.n++; if (isReply(a)) g.replies++; if (isInterview(a)) g.interviews++;
    map.set(k, g);
  }
  const rows = [...map.values()].map(g => ({ ...g, replyRate: g.replies / g.n, interviewRate: g.interviews / g.n, enough: g.n >= ENOUGH }));
  return dim.order ? rows.sort((a, b) => dim.order.indexOf(a.key) - dim.order.indexOf(b.key)) : rows.sort((a, b) => b.n - a.n);
}

export function stats(doc, today, search) {
  const apps = doc.apps || [];
  const n = apps.length, replies = apps.filter(isReply).length, interviews = apps.filter(isInterview).length;
  const week = apps.filter(a => a.date && daysBetween(a.date, today) >= 0 && daysBetween(a.date, today) < 7).length;
  const times = apps.filter(a => a.date && a.replyDate).map(a => daysBetween(a.date, a.replyDate)).filter(x => x >= 0);
  const funnel = Object.keys(PHASES).map(p => ({ phase: p, label: PHASES[p], n: apps.filter(a => a.phase === p).length }));
  // Applications per week, the last 8 weeks (Monday to Sunday).
  const monday = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const thisWeek = monday(today);
  const weeks = Array.from({ length: 8 }, (_, i) => { const x = new Date(thisWeek + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - 7 * (7 - i)); return { start: x.toISOString().slice(0, 10), n: 0, interviews: 0 }; });
  for (const a of apps) { const w = weeks.find(w => a.date && monday(a.date) === w.start); if (w) { w.n++; if (isInterview(a)) w.interviews++; } }
  const groups = DIMENSIONS.map(dim => ({ key: dim.key, label: dim.label, rows: groupBy(apps, dim, search) }));
  return {
    n, replies, interviews, week,
    replyRate: n ? replies / n : 0, interviewRate: n ? interviews / n : 0,
    avgReplyDays: times.length ? times.reduce((s, x) => s + x, 0) / times.length : null,
    followUps: apps.filter(a => followUp(a, today) === 'follow').length,
    open: apps.filter(a => a.open && a.phase !== 'rejected' && followUp(a, today) !== 'lost').length,
    funnel, weeks, groups, insights: insights(groups),
  };
}

// One line per dimension where two options already have enough data and one clearly gets more interviews.
export function insights(groups) {
  const out = [];
  for (const g of groups) {
    const ready = g.rows.filter(r => r.enough);
    if (ready.length < 2) continue;
    // Interviews decide; if they are level, a clear gap in replies is still worth saying.
    for (const [rate, what, gap] of [['interviewRate', 'entrevistas', 0.05], ['replyRate', 'respuestas', 0.1]]) {
      const sorted = [...ready].sort((a, b) => b[rate] - a[rate]), best = sorted[0], worst = sorted.at(-1);
      if (best[rate] - worst[rate] < gap) continue;
      out.push({ dim: g.label, best: best.key, worst: worst.key, text: `${g.label}: «${best.key}» consigue ${Math.round(best[rate] * 100)} % de ${what} frente a ${Math.round(worst[rate] * 100)} % de «${worst.key}».` });
      break;
    }
  }
  return out;
}

// What Claude reads first through /api/empleo.
export function summary(doc, today, search) {
  const s = stats(doc, today, search), byStatus = st => doc.offers.filter(o => o.status === st);
  const lines = [`Empleo a ${today}: ${s.n} candidaturas, ${s.interviews} con entrevista (${Math.round(s.interviewRate * 100)} %), ${s.followUps} follow-ups pendientes.`];
  lines.push('', `# Ofertas nuevas (${byStatus('new').length}), de mejor a peor`);
  for (const o of byStatus('new').sort((a, b) => b.score - a.score).slice(0, 40)) lines.push(`- [${o.score}] ${o.title} · ${o.company} · ${o.location}${o.posted ? ` · ${o.posted}` : ''} · ${o.reasons.join(', ')}${o.letter ? ' · carta lista' : ''} id ${o.id}${o.url ? ` ${o.url}` : ''}`);
  lines.push('', `# Guardadas (${byStatus('saved').length})`);
  for (const o of byStatus('saved')) lines.push(`- [${o.score}] ${o.title} · ${o.company}${o.letter ? ' · carta lista' : ''} id ${o.id}`);
  lines.push('', '# Candidaturas abiertas');
  for (const a of doc.apps.filter(a => a.open)) lines.push(`- ${a.date} ${a.company} · ${a.title} · ${PHASES[a.phase]}${followUp(a, today) === 'follow' ? ' · TOCA FOLLOW-UP' : ''} · ${a.cv || 'sin CV'} id ${a.id}`);
  if (s.insights.length) lines.push('', '# Lo que funciona', ...s.insights.map(i => `- ${i.text}`));
  return lines.join('\n');
}
