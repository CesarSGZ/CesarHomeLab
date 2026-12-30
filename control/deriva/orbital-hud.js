// ANIQUILACIÓN PLANETARIA: what the hand does, seen on the ground. Circles that follow the hills (what you are choosing, building or sweeping), the marks an
// order leaves, the big announcements and the pause menu. It only draws: `w` is the OrbitalWar that is open.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FONT = '"Chakra Petch",sans-serif', out3 = k => 1 - (1 - k) ** 3;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), hex = c => `#${c.toString(16).padStart(6, '0')}`;
export const back = k => { const q = k - 1; return 1 + 2.4 * q * q * q + 1.4 * q * q; };
export const RING_MAX = 60;
// How far a drag from a reaches (tiles, in a straight line; twice R is the whole world). Beyond the edge of what is seen it goes on round the back.
export function sweep(w, a, m) {
  const R = w.S.bodies[w.view.b].R, q = w.ground(m.x, m.y); if (q) return Math.min(2 * R, O.chord(q, a) * R); const s = w.project({ x: 0, y: 0, z: 0 }, 0); if (!w.ground(s.x, s.y)) return null;
  let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2; if (w.ground(s.x + (m.x - s.x) * k, s.y + (m.y - s.y) * k)) lo = k; else hi = k; } const e = { x: s.x + (m.x - s.x) * lo, y: s.y + (m.y - s.y) * lo }, g = w.ground(e.x, e.y); if (!g) return null;
  const t = 2 * Math.asin(clamp(O.chord(g, a) / 2, 0, 1)) + Math.hypot(m.x - e.x, m.y - e.y) / Math.max(50, Math.min(160, Math.hypot(e.x - s.x, e.y - s.y) * 0.45)); return t > 2.75 ? 2 * R : 2 * R * Math.sin(t / 2);
}
export const whole = (w, d) => d >= w.S.bodies[w.view.b].R * 1.999;
// An area that may be the whole world: then it is the rim of what is seen.
export function area(w, c, p, d, col, o) {
  if (!whole(w, d)) { circle(w, c, p, d, col, o); return; } const R = w.S.bodies[w.view.b].R, k = w.cam.position, q = V3(k.x - w.sky.x, k.y - w.sky.y, k.z - w.sky.z), D = q.length(); q.normalize(); circle(w, c, q, 2 * R * Math.sin(Math.acos(clamp(R / D, 0, 1)) * 0.94 / 2), col, o);
}

// n points at a distance d (tiles, in a straight line, as the rules measure) from p, the first one towards `to`.
export function around(p, d, R, n, to = null) {
  const c = V3(p.x, p.y, p.z), a = 2 * Math.asin(clamp(d / (2 * R), 0, 1)), u = to ? V3(to.x, to.y, to.z).addScaledVector(c, -c.dot(to)) : V3(); if (u.lengthSq() < 1e-9) u.set(-c.z, 0.001, c.x).addScaledVector(c, -c.dot(V3(-c.z, 0.001, c.x))); u.normalize(); const v = V3().crossVectors(c, u);
  return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return c.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a) * Math.cos(t)).addScaledVector(v, Math.sin(a) * Math.sin(t)); });
}
// The circle of a build: how many fit side by side, and the radius they really take.
export function ringOf(from, to, gap, R) {
  const long = d => 2 * Math.PI * d * Math.sqrt(Math.max(0.04, 1 - d * d / (4 * R * R))); let d = O.chord(from, to) * R; while (long(d) / gap > RING_MAX && d > gap) d -= gap * 0.25; const n = Math.max(3, Math.floor(long(d) / gap + 0.02)); return { d, n, list: around(from, d, R, n, to) };
}

// A circle on the ground. dash: 0 solid, or how fast its dashes walk.
export function circle(w, c, p, d, col, { fill = '', width = 1.6, dash = 0, glow = 0, alpha = 1, up = null, skip = null } = {}) {
  const b = w.view.b, R = w.S.bodies[b].R, W = w.worlds[b], n = Math.round(clamp(d * 4, 28, 110)); let pen = false, whole = true; const path = [];
  for (const q of around(p, d, R, n)) { const r = R + (up ?? (W.dead ? 0 : Math.max(0, W.height(q.x, q.y, q.z))) + 0.12); path.push(!skip?.(q) && w.facing(q, r) ? w.project(q, r) : null); } if (path.some(q => !q)) whole = false;
  c.save(); c.globalAlpha = alpha; c.beginPath(); for (const q of [...path, path[0]]) { if (!q) { pen = false; continue; } pen ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); pen = true; } if (fill && whole) { c.fillStyle = fill; c.fill(); }
  c.strokeStyle = col; if (glow) { c.lineWidth = width + glow; c.globalAlpha = alpha * 0.22; c.stroke(); c.globalAlpha = alpha; } c.lineWidth = width; if (dash) { c.setLineDash([9, 6]); c.lineDashOffset = -w.time * dash; } c.stroke(); c.restore();
}
// How far the chosen ones reach. l: [{ p, rad, col, up }]. Those of one colour and height make one outline, so a whole fleet reads as the patch it covers.
export function reach(w, c, l) {
  const R = w.S.bodies[w.view.b].R, sets = new Map(); for (const q of l) { const id = `${q.col}${q.up ? 'o' : ''}`; (sets.get(id) || sets.set(id, []).get(id)).push(q); }
  for (const s of sets.values()) s.forEach((q, i) => circle(w, c, q.p, q.rad, q.col, { dash: 10, width: q.up ? 1.3 : 2, glow: q.up ? 0 : 5, alpha: q.up ? 0.6 : 0.95, up: q.up || null, fill: q.up || s.length > 6 ? '' : `${q.col}14`, skip: s.length > 1 ? z => s.some((o, k) => k !== i && O.chord(z, o.p) * R < o.rad - (k < i ? 0 : 0.02)) : null }));
}
// What is in orbit hangs from a thread: where it is over the ground is where it shoots, sees and is seen from.
export function thread(w, c, p, s, col, on) {
  const b = w.view.b, W = w.worlds[b], r = w.S.bodies[b].R + (W.dead ? 0 : Math.max(0, W.height(p.x, p.y, p.z))) + 0.12; if (!w.facing(p, r)) return null; const g = w.project(p, r); if (g.z > 1) return null;
  c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = on ? 1.6 : 1; c.globalAlpha = on ? 0.85 : 0.3; if (s) { c.setLineDash([3, 5]); c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(g.x, g.y); c.stroke(); c.setLineDash([]); } c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(g.x + Math.cos(a) * (on ? 7 : 5), g.y + Math.sin(a) * (on ? 4.4 : 3)); } c.closePath(); c.stroke(); c.globalAlpha *= 0.5; c.fill(); c.restore(); return g;
}
// A small label that never leaves the screen.
export function tag(w, c, x, y, big, small = '', col = '#eaf4ff') {
  c.save(); c.textAlign = 'left'; c.font = `700 14px ${FONT}`; const a = c.measureText(big).width; c.font = `500 12px ${FONT}`; const b = small ? c.measureText(small).width : 0, W = Math.max(a, b) + 18, H = small ? 40 : 25, x0 = clamp(x, 6, w.w - W - 6), y0 = clamp(y, 6, w.h - H - 6);
  c.fillStyle = '#0a1020ea'; c.fillRect(x0, y0, W, H); c.fillStyle = col; c.fillRect(x0, y0, 3, H); c.font = `700 14px ${FONT}`; c.fillText(big, x0 + 10, y0 + 17); if (small) { c.fillStyle = '#a8b8da'; c.font = `500 12px ${FONT}`; c.fillText(small, x0 + 10, y0 + 33); } c.restore();
}
const n1 = v => Math.round(v).toLocaleString('es-ES'), some = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// What is being drawn with the mouse or the finger: an area of deposits, a ring or row of works, a sweep, or a choice.
export function hand(w, c) {
  const S = w.S, R = S.bodies[w.view.b].R, m = w.mouse, g = w.ghost;
  if (g?.list && g.from) {
    const B = O.BUILDS[g.k], good = g.list.filter(q => !q.bad).length, no = g.list.length - good, col = good ? '#7fe8ff' : '#ff6a5a', name = B.name.toLowerCase();
    if (g.round) { area(w, c, g.from, Math.max(0.3, g.round), col, { fill: good ? '#7fe8ff1c' : '#ff5a4a1c', width: 2.2, dash: 26, glow: 6 }); spoke(w, c, g.from, R, m, col); } else if (B.on === 'spot') spoke(w, c, g.from, R, m, col);
    tag(w, c, m.x + 18, m.y + 14, good ? `${good} × ${name}` : B.on === 'spot' ? 'Sin vetas libres aquí' : 'Aquí no cabe', good ? `${n1(good * B.cost)} mineral${no ? ` · ${no} no caben` : ''}${g.away ? ` · a ${g.away} no se llega andando` : ''}${g.round ? whole(w, g.round) ? ' · TODO EL PLANETA' : ` · radio ${Math.round(g.round)}` : ''}` : '', col);
  }
  if (w.zone) { const d = w.reach(), scrap = S.wrecks.filter(q => q.b === w.view.b && O.chord(q, w.zone.a) * R < d).length; if (w.zone.lift || w.aim === 'lift') { const k = S.ents.filter(e => e.s === w.me && e.b === w.view.b && e.hp > 0 && !e.tr && O.boards(e.k) && O.chord(e, w.zone.a) * R < d).length; area(w, c, w.zone.a, d, '#7fe8ff', { fill: '#7fe8ff1f', width: 2.2, dash: 26, glow: 6 }); spoke(w, c, w.zone.a, R, m, '#7fe8ff'); tag(w, c, m.x + 18, m.y + 14, k ? `Recoger ${some(k, 'unidad', 'unidades')}` : 'Nadie que recoger aquí', '', '#7fe8ff'); return; } if (w.aim === 'patrol') { const n = w.mine().filter(i => !O.isB(O.byId(S, i).k)).length; area(w, c, w.zone.a, d, '#ffe070', { fill: '#ffe07018', width: 2.2, dash: 26, glow: 6 }); spoke(w, c, w.zone.a, R, m, '#ffe070'); tag(w, c, m.x + 18, m.y + 14, whole(w, d) ? 'Patrullar todo el planeta' : `Patrullar · radio ${Math.round(d)}`, n ? some(n, 'unidad', 'unidades') : 'Las que salgan de la fábrica', '#ffe070'); return; } area(w, c, w.zone.a, d, '#ffd070', { fill: '#ffd0701f', width: 2.2, dash: 26, glow: 6 }); spoke(w, c, w.zone.a, R, m, '#ffd070'); tag(w, c, m.x + 18, m.y + 14, scrap ? some(scrap, 'resto', 'restos') : 'Sin chatarra a la vista', whole(w, d) ? 'Reciclar todo el planeta' : `Reciclar · radio ${Math.round(d)}`, '#ffd070'); }
  const b = w.box; if (!b || b.small) return; const l = w.picked(b); w.would = new Set(l.map(q => q.i)); const text = l.length ? O.isB(l[0].k) ? some(l.length, 'edificio', 'edificios') : some(l.length, 'unidad', 'unidades') : 'Nada tuyo aquí';
  if (b.round) { circle(w, c, b.a, b.d, '#8dffb4', { fill: '#6dff8c1c', width: 2.2, dash: 26, glow: 6 }); spoke(w, c, b.a, R, b, '#8dffb4'); }
  else { const x = Math.min(b.x0, b.x), y = Math.min(b.y0, b.y), W = Math.abs(b.x - b.x0), H = Math.abs(b.y - b.y0), q = Math.min(14, W / 3, H / 3); c.save(); c.fillStyle = '#6dff8c1c'; c.fillRect(x, y, W, H); c.strokeStyle = '#8dffb4'; c.lineWidth = 1.2; c.setLineDash([9, 6]); c.lineDashOffset = -w.time * 26; c.strokeRect(x, y, W, H); c.setLineDash([]); c.lineWidth = 3; c.beginPath(); for (const [X, Y, sx, sy] of [[x, y, 1, 1], [x + W, y, -1, 1], [x, y + H, 1, -1], [x + W, y + H, -1, -1]]) { c.moveTo(X + q * sx, Y); c.lineTo(X, Y); c.lineTo(X, Y + q * sy); } c.stroke(); c.restore(); }
  tag(w, c, b.x + 18, b.y + 14, text, '', '#8dffb4');
}
// From the centre to the hand.
function spoke(w, c, p, R, m, col) { if (!w.facing(p, R)) return; const h = Math.max(0, w.worlds[w.view.b].height(p.x, p.y, p.z)), q = w.project(p, R + h + 0.12); c.save(); c.strokeStyle = c.fillStyle = col; c.globalAlpha = 0.75; c.lineWidth = 1.2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(m.x, m.y); c.stroke(); c.beginPath(); c.arc(q.x, q.y, 3.5, 0, 7); c.fill(); c.restore(); }

// The marks that orders leave: they close on the place (go, attack), or stay a moment where the area was (zone).
const LIFE = { go: 0.55, hit: 0.6, zone: 0.6, pop: 0.45 };
export function marks(w, c) {
  w.marks = (w.marks || []).filter(q => w.time - q.T < LIFE[q.k]).slice(-90); const R = w.S.bodies[w.view.b].R;
  for (const q of w.marks) {
    if (q.b !== w.view.b) continue; const k = clamp((w.time - q.T) / LIFE[q.k], 0, 1), e = out3(k);
    if (q.k === 'zone') { area(w, c, q.p, whole(w, q.d) ? q.d : q.d * (1 + 0.06 * e), q.col, { fill: `${q.col}${Math.round((1 - k) * 70).toString(16).padStart(2, '0')}`, width: 3 - 2 * k, glow: 8, alpha: 1 - k }); continue; }
    if (q.k === 'pop') { circle(w, c, q.p, q.d * (0.4 + 0.9 * e), q.col, { width: 3 * (1 - k) + 0.6, alpha: 1 - k }); continue; }
    const r = R + Math.max(0, w.worlds[q.b].height?.(q.p.x, q.p.y, q.p.z) || 0) + 0.12; if (!w.facing(q.p, r)) continue; const s = w.project(q.p, r); circle(w, c, q.p, 1.9 - 1.3 * e, q.col, { width: 2.4, alpha: 1 - k * k, glow: 5 });
    c.save(); c.translate(s.x, s.y); c.globalAlpha = 1 - k * k; c.strokeStyle = c.fillStyle = q.col; c.lineWidth = 3; const d = 34 - 22 * e; if (q.k === 'hit') c.rotate(Math.PI / 4 + (1 - e) * 0.9);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); if (q.k === 'hit') { c.moveTo(d, -7); c.lineTo(d, 0); c.lineTo(d + 9, 0); c.moveTo(d, 0); c.lineTo(d, 7); c.stroke(); } else { c.moveTo(d - 6, 0); c.lineTo(d + 5, -6); c.lineTo(d + 5, 6); c.closePath(); c.fill(); } } c.restore();
  }
}

// ---------------- Announcements and pause ----------------
export function banner(w, text, sub = '', kind = '') { w.el.querySelector('.ow-banner')?.remove(); const d = document.createElement('div'); d.className = `ow-banner ${kind}`; d.innerHTML = `<b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; d.addEventListener('animationend', e => { if (e.target === d) d.remove(); }); w.el.append(d); }

const KEYS = [['La vista', [['WASD o bordes', 'moverla'], ['Q E', 'girar'], ['Rueda', 'acercar'], ['Y', 'todo el sistema'], ['Tab', 'siguiente mundo'], ['Espacio', 'tu Comandante'], ['L', 'último aviso']]], ['Elegir', [['Clic', 'una; otra vez en el mismo sitio, la de debajo'], ['Arrastrar', 'varias, en caja o en círculo'], ['O', 'cambiar entre caja y círculo'], ['Alt al arrastrar', 'la otra forma, solo esa vez'], ['Doble clic', 'todas las iguales'], ['F', 'constructores parados'], ['G', 'todo el ejército'], ['Fila de tipos', 'todos los de tierra, aire, órbita…'], ['Ctrl 1-9', 'guardar grupo'], ['1-9', 'llamar al grupo']]], ['Mandar', [['Clic derecho', 'ir; sobre un enemigo, atacarlo; sobre lo tuyo, ayudar'], ['K, o Alt y derecho', 'avanzar peleando'], ['Derecho y arrastrar', 'formar: duros delante, largo alcance detrás'], ['J', 'formar donde están'], ['U', 'que la nave recoja a quien elijas'], ['I', 'seguir tu misil'], ['Mayús', 'añadir a la cola'], ['H T', 'alto, postura'], ['P y arrastrar', 'patrullar una zona o el planeta'], ['B', 'descarga del Comandante'], ['R y arrastrar', 'reciclar un círculo'], ['N', 'señalar al equipo']]], ['Construir', [['Z X C V', 'menús de obra'], ['1-9', 'construir o fabricar'], ['Arrastrar extractor', 'todas las vetas del círculo; con Alt, en línea'], ['Arrastrar otra obra', 'en línea; con Alt, en círculo'], ['Mayús', 'seguir poniendo']]]];
// The settings one by one: [what it is called, what it can be]. null goes with the quality chosen.
const GFX = { res: ['Resolución', [[null, 'Auto'], [1, 'Completa'], [0.75, '75 %'], [0.5, '50 %']]], shade: ['Sombras', [[null, 'Auto'], [1, 'Sí'], [0, 'No']]], green: ['Hierba y árboles', [[null, 'Auto'], [1, 'Sí'], [0, 'No']]], bits: ['Chispas y humo', [[null, 'Auto'], [1, 'Todo'], [0, 'Poco']]], fps: ['Máximo de imágenes/s', [[0, 'Sin límite'], [60, '60'], [30, '30']]], calm: ['Destellos y temblores', [[0, 'Sí'], [1, 'No']]] };
export const cleanGfx = g => Object.fromEntries(Object.entries(GFX).map(([k, [, l]]) => [k, l.some(([v]) => v === g?.[k]) ? g[k] : l[0][0]]));
export const nextGfx = (k, v) => { const l = GFX[k][1]; return l[(l.findIndex(([q]) => q === v) + 1) % l.length][0]; };
export function pauseHtml(w, page, solo, qual) {
  const S = w.S, s = S.sides[w.me], b = (o, t, on = '', v = '') => `<button type="button" class="${on}" data-o="${o}"${v ? ` data-v="${v}"` : ''}>${t}</button>`, sure = (k, t, ask) => b(k, w.sure === k ? ask : t, w.sure === k ? 'sure' : ''), t = Math.floor((S.land ? 0 : S.t - S.t0) * O.TICK), tab = (k, n) => b('page', n, page === k ? 'on' : '', k);
  const own = S.ents.filter(e => e.s === w.me && e.hp > 0), body = page === 'keys' ? `<div class="ow-keys">${KEYS.map(([n, l]) => `<section><h3>${n}</h3><dl>${l.map(([k, q]) => `<dt>${k}</dt><dd>${q}</dd>`).join('')}</dl></section>`).join('')}</div>`
    : page === 'opts' ? `<div class="ow-set"><label>Música <input type="range" min="0" max="100" value="${Math.round((w.g.sound.music ?? 0.5) * 100)}" data-vol="music"></label><label>Efectos <input type="range" min="0" max="100" value="${Math.round((w.g.sound.sfx ?? 0.5) * 100)}" data-vol="sfx"></label><div>Gráficos ${b('qual', qual)}</div>${w.auto || w.qual > -1 ? '<p>¿Va a tirones? Elige «PC flojo»: quita sombras, brillos y nubes, y baja la resolución.</p>' : '<p>El suelo más sencillo llega en la próxima partida.</p>'}${Object.entries(GFX).map(([k, [n, l]]) => `<div>${n} ${b('gfx', l.find(([v]) => v === w.gfx[k])[1], w.gfx[k] === l[0][0] ? '' : 'mine', k)}</div>`).join('')}<div>Iconos sobre las unidades ${b('badge', ['No', 'Solo de lejos', 'Siempre'][w.badge])}</div><div>Arrastrar elige en ${b('round', w.round ? 'Círculo' : 'Caja')}</div>${solo ? `<div>Velocidad ${b('speed', `x${w.speed}`)}</div>` : ''}<div>Pantalla completa ${b('full', 'Cambiar')}</div></div>`
      : `<div class="ow-now"><div><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b><span>de guerra</span></div><div><b>${s.n || 0}</b><span>unidades</span></div><div><b>${own.filter(e => O.isB(e.k)).length}</b><span>edificios</span></div><div><b>${new Set(own.map(e => e.b)).size}</b><span>${new Set(own.map(e => e.b)).size === 1 ? 'mundo' : 'mundos'}</span></div><div><b>${s.kills}</b><span>bajas hechas</span></div><div><b>${s.lost}</b><span>perdidas</span></div></div><ul class="ow-foes">${S.sides.filter(q => !q.wild).map(q => `<li class="${q.alive ? '' : 'gone'}"><i style="background:${hex(O.COLORS[q.color])}"></i><b>${esc(q.name)}</b><span>${w.watch ? `Equipo ${q.team + 1}` : q.i === w.me ? 'Tú' : q.team === w.team ? 'Aliado' : 'Rival'}${q.alive ? '' : ' · fuera'}</span></li>`).join('')}</ul><p class="ow-hint">${esc(w.tip || '')}</p>`;
  return `<div class="ow-card ow-pause" role="dialog" aria-label="${solo ? 'Pausa' : 'Menú'}"><header><h2>${solo ? 'En pausa' : 'Menú'}</h2><small>${esc(S.map)}${solo ? '' : ' · la partida sigue para todos'}</small></header><nav>${b('resume', 'Seguir', 'go')}${solo && !S.land ? b('peek', 'Mirar y ordenar en pausa') : ''}${solo && w.again ? sure('again', 'Empezar de nuevo', '¿Seguro? Empezar de nuevo') : ''}${b('codex', 'Arsenal y costes', '', 'land')}${s.alive && !w.watch ? sure('giveup', 'Rendirse', '¿Seguro? Rendirse') : ''}${sure('quit', 'Salir al menú', '¿Seguro? Se pierde la partida')}</nav><div class="ow-page"><div class="ow-tabs">${tab('now', 'Cómo va')}${tab('opts', 'Ajustes')}${tab('keys', 'Controles')}</div>${body}</div></div>`;
}
