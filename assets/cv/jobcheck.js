// Compares a job description with the CV, on the visitor's device. Pure
// functions: no network, no storage. Honest by design: what is not on the CV is
// answered with "not covered", never with a guess.
import { SKILLS, LEVELS, STUDIES, career, skillLevel, skillText, span } from '../../cv-data.js';

const L = 'a-z0-9äöüßáéíóúàèìòùâêîôûãõñç', esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), cache = new Map();
// 'engine$' whole word (plural allowed), '^antrieb' start of a word, 'integration' anywhere.
export function pattern(term) {
  if (cache.has(term)) return cache.get(term);
  const whole = term.endsWith('$'), start = term.startsWith('^'), t = esc(term.replace(/^\^|\$$/g, '')).replace(/[ -]/g, '[ \\-\\u2010-\\u2013]');
  const re = new RegExp((whole || start || term.length < 7 ? `(?<![${L}])` : '') + t + (whole ? `(?:s|es|en|n)?(?![${L}])` : ''), 'i');
  cache.set(term, re); return re;
}
export const find = (text, terms) => { let best = null; for (const k of terms) { const m = pattern(k).exec(text); if (m && (!best || m.index < best.index)) best = { index: m.index, length: m[0].length }; } return best; };

// The words around a match, cut at the end of the line or sentence.
export function quote(text, at, length, room = 46) {
  const line = c => c === undefined || /[\n\r•;]/.test(c), stop = i => /[.!?]/.test(text[i] || '') && /\s|undefined/.test(String(text[i + 1]));
  let a = at, b = at + length, l = false, r = false;
  while (a > 0) { if (line(text[a - 1]) || stop(a - 2) && /\s/.test(text[a - 1])) break; if (at - a >= room) { l = true; break; } a--; }
  while (b < text.length) { if (line(text[b]) || stop(b)) break; if (b - at - length >= room) { r = true; break; } b++; }
  let s = text.slice(a, b); if (l) s = s.replace(/^\S*\s/, ''); if (r) s = s.replace(/\s\S*$/, '');
  s = s.replace(/^[\s\-–*·,:]+|[\s,:.]+$/g, '').replace(/\s+/g, ' '); return (l ? '… ' : '') + s + (r ? ' …' : '');
}

// Frequent requirements that are not on the CV, answered as they are.
const OPEN = [
  { name: 'Avionics data buses', status: 'part', match: ['arinc', 'mil-std-1553', '1553$', 'milbus', 'mil-bus', 'afdx', 'can bus', 'can-bus', 'spacewire'], text: 'The field of my avionics role. Not claimed as experience on this CV yet, so ask me where I am.' },
  { name: 'DO-178C and DO-254', match: ['do-178', 'do178', 'do-254', 'do254', 'ed-12', 'ed-80'] },
  { name: 'Radar, sensors and electronic warfare', match: ['radar', 'electronic warfare', 'elektronische kampfführung', 'elektronischer kampf', 'guerra electrónica', 'sigint', 'elint', 'lidar', 'sensor fusion', 'sensorfusion'] },
  { name: 'Embedded software, C or C++', match: ['c++', 'embedded', 'eingebettete', 'c/c++', 'rtos$', 'sistemas embebidos', 'ada$'] },
  { name: 'FPGA and electronics design', match: ['fpga', 'vhdl', 'verilog', 'pcb$', 'electronics design', 'electronic design', 'elektronikentwicklung', 'schaltungsentwicklung', 'leistungselektronik', 'power electronics', 'diseño electrónico'] },
  { name: 'Safety analysis', match: ['arp4761', 'fmea', 'fmeca', 'fault tree', 'fehlerbaum', 'safety analysis', 'safety assessment', 'sicherheitsanalyse', 'análisis de seguridad'] },
  { name: 'Structural analysis', match: ['finite element', 'finite-elemente', 'fem$', 'nastran', 'stress analysis', 'strukturanalyse', 'elementos finitos', 'cálculo estructural'] },
  { name: 'Configuration management', match: ['configuration management', 'konfigurationsmanagement', 'gestión de la configuración', 'gestión de configuración'] },
  { name: 'Quality management systems', match: ['en 9100', 'en9100', 'iso 9001', 'iso9001', 'quality management', 'qualitätsmanagement', 'six sigma', 'gestión de calidad'] },
  { name: 'LabVIEW or TestStand', match: ['labview', 'teststand', 'dspace'] },
  { name: 'Polarion, Jama or Teamcenter', status: 'part', match: ['polarion', 'jama$', 'teamcenter', 'windchill', 'codebeamer'], text: 'I have done the same work in DOORS and CAMEO.' },
  { name: 'CATIA or another industrial CAD', match: ['catia', 'solidworks', 'siemens nx', 'creo$'] },
  { name: 'Java or C#', match: ['java$', 'c#', '.net$'] },
  { name: 'Cybersecurity', match: ['cyber', 'it-sicherheit', 'it security', 'ciberseguridad'] },
  { name: 'Logistic support', match: ['integrated logistic', 'ils$', 's1000d', 'logistische unterstützung', 'apoyo logístico'] },
  { name: 'People with direct reports', match: ['direct reports', 'personalverantwortung', 'disziplinarisch', 'line management', 'people management', 'mitarbeiterführung', 'equipo a cargo'], text: 'I lead across teams, without direct reports so far.' },
  { name: 'Doctorate', match: ['phd', 'ph.d', 'doctorate', 'doktortitel', 'promoviert', 'doctorado'] },
  { name: 'Security clearance', status: 'ask', match: ['security clearance', 'sicherheitsüberprüfung', 'sicherheitsfreigabe', 'ü2$', 'ü3$', 'habilitación de seguridad', 'nato secret'], text: 'I answer this in person, not on a public page.' },
  { name: 'Driving licence', status: 'ask', match: ['driving licence', 'driving license', "driver's licen", 'führerschein', 'carné de conducir', 'carnet de conducir'], text: 'This CV does not say. A quick email does.' },
  { name: 'Travel', status: 'ask', match: ['willingness to travel', 'willing to travel', 'business trip', 'reisebereitschaft', 'dienstreise', 'disponibilidad para viajar', 'travel up to', 'occasional travel'], text: 'It depends on how often and how far, so tell me more.' }
];

const LANGS = [
  { name: 'English', words: 'english|englisch\\w*|ingl[eé]s', have: 5, text: 'C1, certified by Cambridge.' },
  { name: 'German', words: 'german|deutsch(?:e|en|er|kenntnisse|sprache)?|alem[aá]n', have: 0, text: 'I am learning German. I do not claim a level yet.' },
  { name: 'Spanish', words: 'spanish|spanisch\\w*|espa[nñ]ol|castellano', have: 7, text: 'Native.' },
  { name: 'French', words: 'french|franz[oö]sisch\\w*|franc[eé]s', have: 3, text: 'B1.' },
  { name: 'Portuguese', words: 'portuguese|portugiesisch\\w*|portugu[eé]s', have: 2, text: 'A2, and native Galician helps a lot.' },
  { name: 'Italian', words: 'italian|italienisch\\w*|italiano', have: 0, text: 'Not on my CV.' }
];
const CONTEXT = /\b[abc][12]\b|fluen|proficien|native|command of|language|spoken|written|knowledge of|skills|speak|flie[sß]+end|verhandlungssicher|muttersprach|kenntnisse|sprach|wort und schrift|gute[ns]?|idioma|nivel|hablad|escrito|dominio|fluid|imprescindible|valorable/i;
function wanted(near) {
  const m = /\b([abc])([12])\b/i.exec(near); if (m) return 'abc'.indexOf(m[1].toLowerCase()) * 2 + Number(m[2]);
  if (/native|muttersprach|nativo|bilingual|bilingüe/i.test(near)) return 6; if (/fluen|flie[sß]+end|verhandlungssicher|business|excellent|sehr gut|proficien|fluid|alto|strong/i.test(near)) return 5; if (/basic|grundkenntnisse|básico/i.test(near)) return 1; return 4;
}

const DEGREE = ['university degree', "bachelor", "master's", 'master of', 'master degree', 'msc$', 'm.sc', 'degree in', 'studium', 'hochschulabschluss', 'ingenieurwesen', 'diplom$', 'ingeniería aeroespacial', 'ingeniería aeronáutica', 'grado en', 'titulación', 'máster en', 'engineering degree', 'graduate in'];
const PLACE = ['manching', 'ingolstadt', 'munich', 'münchen', 'ottobrunn', 'taufkirchen', 'donauwörth', 'bavaria', 'bayern', 'baviera'], HOME = ['getafe', 'madrid$', 'illescas'];

export function check(raw, date = new Date()) {
  const text = String(raw || '').replace(/\u00ad/g, '').replace(/[\u2018\u2019]/g, "'").slice(0, 60000), rows = [], c = career(date);
  const add = (kind, name, status, evidence, at, length, extra) => rows.push({ kind, name, status, evidence, at, quote: quote(text, at, length), ...extra });
  for (const s of SKILLS) {
    const m = find(text, s.match); if (!m) continue; const level = skillLevel(s, date);
    add('skill', s.name, level === 'work' && !s.partial ? 'full' : 'part', skillText(s, date), m.index, m.length, { level, where: s.where, note: level === 'work' ? '' : LEVELS[level].name });
  }
  for (const o of OPEN) { const m = find(text, o.match); if (m) add('gap', o.name, o.status || 'none', o.text || 'Not on my CV.', m.index, m.length); }
  const y = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to|bis|a|or|oder)\s*\d{1,2}\s*)?(?:\+\s*)?(?:years?|yrs|jahren?|jahre|años)/gi; let m, need = null;
  while ((m = y.exec(text))) { const near = text.slice(Math.max(0, m.index - 50), m.index + m[0].length + 70); if (/experien|erfahrung|berufs/i.test(near) && Number(m[1]) <= 30 && (!need || Number(m[1]) > need.n)) need = { n: Number(m[1]), at: m.index, l: m[0].length }; }
  if (!need) { m = /(several years|mehrjährige|varios años)[^.\n]{0,40}(experien|erfahrung)/i.exec(text); if (m) need = { n: 3, at: m.index, l: m[0].length, loose: true }; }
  if (need) { const have = `${span(c.total)} in total, ${span(c.airbus)} of them in aerospace at Airbus.`; add('years', 'Years of experience', need.n * 12 <= c.airbus ? 'full' : need.n * 12 <= c.total + 12 ? 'part' : 'none', have, need.at, need.l); }
  const d = find(text, DEGREE); if (d) add('degree', 'Degree', 'full', STUDIES.filter(s => s.kind === 'degree').map(s => `${s.title}, ${s.org}`).join('. ') + '.', d.index, d.length);
  for (const g of LANGS) {
    const re = new RegExp(`(?<![${L}])(?:${g.words})(?![${L}])`, 'gi'); let best = null;
    while ((m = re.exec(text))) { const line = [text.lastIndexOf('\n', m.index) + 1, (text.indexOf('\n', m.index) + 1 || text.length + 1) - 1], near = text.slice(Math.max(line[0], m.index - 60), Math.min(line[1], m.index + m[0].length + 45)); if (CONTEXT.test(near.replace(m[0], ' ')) || /kenntnisse/i.test(m[0])) { best = { at: m.index, l: m[0].length, need: wanted(near) }; break; } }
    if (best) add('language', g.name, g.have >= best.need ? 'full' : g.have >= best.need - 1 && g.have ? 'part' : g.name === 'German' && best.need < 4 ? 'part' : 'none', g.text, best.at, best.l);
  }
  const p = find(text, PLACE), h = find(text, HOME), moved = c.now?.id === 'avionics';
  if (p) add('place', 'Location', 'full', moved ? 'I work in Manching, Germany.' : 'I work in Getafe, near Madrid, and in Manching from February 2027.', p.index, p.length);
  else if (h) add('place', 'Location', moved ? 'part' : 'full', moved ? 'I worked in Getafe until January 2027. Now I am in Manching, Germany.' : 'I work in Getafe, near Madrid, until January 2027.', h.index, h.length);
  rows.sort((a, b) => a.at - b.at); const n = k => rows.filter(r => r.status === k).length;
  return { rows, full: n('full'), part: n('part'), none: n('none'), ask: n('ask'), words: (text.match(/\S+/g) || []).length };
}

export const STATUS = { full: 'Covered', part: 'In part', none: 'Not covered', ask: 'Ask me' };
export function verdict(r) {
  if (!r.words) return 'Paste a job description first.';
  if (r.rows.length < 3) return 'I recognise too little in this text to say anything useful. Paste the list of requirements as well.';
  const s = [`${r.full} covered`]; if (r.part) s.push(`${r.part} in part`); if (r.none) s.push(`${r.none} not covered`); if (r.ask) s.push(`${r.ask} to ask me about`);
  return `Your text asks for ${r.rows.length} things this page can recognise: ${s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s.at(-1) : s[0]}.`;
}
export const asText = r => [`César Solla González, compared with your job description`, verdict(r), '', ...r.rows.map(x => `${STATUS[x.status]}: ${x.name}. ${x.evidence}`), '', 'https://cesar-solla.pages.dev/'].join('\n');

// Invented adverts, only to show how it works.
export const EXAMPLES = {
  avionics: `Avionics Systems Engineer (all genders), military aircraft
Location: Manching, Germany

Your tasks
• Define and manage system requirements for avionics and mission systems in DOORS
• Manage interfaces between avionics, electrical and engine systems, including ICDs
• Plan and support integration and verification on test rigs, ground tests and flight tests
• Prepare evidence for design reviews (PDR, CDR) and airworthiness authorities
• Coordinate suppliers and international teams

Your profile
• University degree in aerospace or electrical engineering
• At least 3 years of experience in systems engineering for aircraft
• Knowledge of ARP4754A and DO-160; DO-178C is a plus
• Experience with MIL-STD-1553 or ARINC 429 data buses
• Model-based systems engineering with SysML
• Fluent English; German at level B2 is an advantage
• Willingness to travel`,
  pmo: `Programme Manager, defence and aerospace
Location: Madrid or Munich

What you will do
• Lead project management for a multinational military programme
• Own the integrated schedule, milestones and critical path in MS Project
• Control the budget, forecast costs and prepare business cases
• Run risk management and present to senior management
• Manage customers, suppliers and contractual changes, from RFP to delivery

What you bring
• PMP certification or similar
• 5+ years of experience in complex engineering projects
• Technical background, ideally a degree in engineering
• Dashboards and KPIs in Power BI or Tableau
• Experience with agile methods and Jira
• People management with direct reports is a plus
• Excellent English, Spanish is an advantage`,
  de: `Systemingenieur Avionik (m/w/d)
Standort: Manching

Ihre Aufgaben
• Anforderungsmanagement für Avioniksysteme mit DOORS
• Definition und Abstimmung von Schnittstellen zwischen den Systemen
• Verifikation und Validierung, Erstellung von Testplänen und Begleitung am Prüfstand
• Koordination von Lieferanten und internationalen Teams
• Technische Dokumentation und Vorbereitung von Design Reviews

Ihr Profil
• Abgeschlossenes Studium der Luft- und Raumfahrttechnik oder Elektrotechnik
• Mindestens 3 Jahre Berufserfahrung in der Luftfahrt
• Kenntnisse in Matlab/Simulink und Python
• Erfahrung mit modellbasierter Systementwicklung (SysML, Cameo)
• Sicherheitsüberprüfung Ü2 erforderlich
• Sehr gute Englischkenntnisse und verhandlungssichere Deutschkenntnisse`
};
