// ANIQUILACIÓN PLANETARIA: what each thing is for, at a glance. One drawing and one colour for each job, the same over the world, on the cards and in the
// arsenal. The outline says where it moves: round on the ground, a diamond in the air, a hull in the sea and a hexagon in orbit.
import { UNITS, BUILDS, isB } from '../deriva-orbital.js';

const R = (name, col, d) => ({ name, col, d });
// Drawn on 24 × 24, filled.
export const ROLES = Object.freeze({
  mando: R('Comandante', '#ffe27a', 'M12 2l3 6.4 7 .9-5.1 4.8 1.3 6.9L12 17.6 5.8 21l1.3-6.9L2 9.3l7-.9z'),
  obra: R('Constructor', '#ffd23f', 'M20.6 6.2a5.6 5.6 0 0 1-7.4 7L6.6 19.8a2.2 2.2 0 0 1-3.1-3.1l6.6-6.6a5.6 5.6 0 0 1 7-7.4l-3.4 3.4.6 2.9 2.9.6z'),
  asalto: R('Asalto', '#ff7a4d', 'M4 3l7.6 7.6-2 2L3 5zM20 3l1 2L9.4 16.6l2 2-1.6 1.6-2.4-2.4L4.6 21 3 19.4l2.8-2.8-2.4-2.4L5 12.6l2 2zM14.6 13.6l2-2 2.4 2.4 1.6-1.4 1.4 1.6-2.4 2.4 2.4 2.8L20.4 21l-2.8-2.8-2.4 2.4-1.6-1.6 2-2z'),
  lejos: R('Largo alcance', '#ff9ad0', 'M11 1h2v4.100a7 7 0 0 1 5.9 5.900H23v2h-4.100a7 7 0 0 1-5.9 5.900V23h-2v-4.100A7 7 0 0 1 5.1 13H1v-2h4.100A7 7 0 0 1 11 5.100zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  aa: R('Antiaéreo', '#8fd8ff', 'M12 1l5 6h-3v5h-4V7H7zM4 13h4v3h8v-3h4v8H4z'),
  caza: R('Caza', '#6fe0ff', 'M12 1l2.2 8L22 14v2.500l-7.8-2V19l2.8 2v1.500L12 21l-5 1.500V21l2.8-2v-4.500L2 16.500V14l7.8-5z'),
  bomba: R('Bombardero', '#ff5a5a', 'M9 1h6l-1 4.200c3 1.3 4.6 4 4.6 7.3 0 4.5-3 8-6.6 10.5-3.6-2.5-6.6-6-6.6-10.500C5.4 9.2 7 6.5 10 5.200z'),
  boom: R('Kamikaze', '#ff4d2e', 'M12 1l2.6 6L20 3.5 17.8 9.3 23 12l-5.2 2.700L20 20.5 14.6 17 12 23l-2.6-6L4 20.500l2.2-5.800L1 12l5.2-2.700L4 3.5 9.4 7z'),
  carga: R('Transporte', '#c9b6ff', 'M12 2l9 4.500v11L12 22l-9-4.500v-11zM12 4.500L6.5 7.2 12 10l5.5-2.800zM5 9.200v7l6 3v-7z'),
  ojo: R('Explorador', '#b8ffcf', 'M12 5c5 0 9 4 11 7-2 3-6 7-11 7S3 15 1 12c2-3 6-7 11-7zm0 2.500a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'),
  sub: R('Submarino', '#5affd8', 'M11 4h5v3h-2v2h3c3.3 0 6 2 6 4.500S20.3 18 17 18H7l-5 3v-15l5 3h4zM16 12a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'),
  energia: R('Energía', '#ffe45a', 'M14 1L4 14h6l-1.5 9L20 9h-6.500z'),
  mineral: R('Mineral', '#7fe8ff', 'M7 3h10l5 6-10 13L2 9zM8.5 5L5.5 8.500H9zM15.5 5L15 8.500h3.500zM12 5l-1.5 3.500h3zM9.5 10.500L12 17l2.5-6.500z'),
  titan: R('Titán', '#ff9a2e', 'M2 6l5 4.500L12 2l5 8.500L22 6l-2 12H4zM4 20h16v2.500H4z'),
  fabrica: R('Fábrica', '#ffb86a', 'M2 22V10l6 4v-4l6 4V3h6v19zM5 17v2.500h3V17zM11 17v2.500h3V17z'),
  torre: R('Torre', '#ff7a4d', 'M5 2h3v3h2.500V2h3v3H16V2h3v7l-2 2v7l3 4H4l3-4v-7L5 9z'),
  muro: R('Barrera', '#c8d2e6', 'M2 4h9v4H2zM13 4h9v4h-9zM2 10h5v4H2zM9 10h7v4H9zM18 10h4v4h-4zM2 16h9v4H2zM13 16h9v4h-9z'),
  antiorb: R('Antiorbital', '#c0a0ff', 'M12 1l4 6h-2.500v6h-3V7H8zM12 15.500c4.400 0 8-1 9.500-2.500 1 3.500-3.500 7.500-9.500 7.500S1.500 16.500 2.500 13c1.500 1.500 5.100 2.500 9.500 2.500z'),
  ciencia: R('Laboratorio', '#c79aff', 'M8 1h8v2.500h-1.500V9l6 10.500c.8 1.5-.2 3-1.8 3H5.300c-1.6 0-2.6-1.5-1.8-3L9.5 9V3.500H8z'),
  especial: R('Estratégico', '#ff5ac0', 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zm0 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z'),
});
const SPECIAL = { capitana: 'mando', chispa: 'boom', batidor: 'ojo', sonda: 'ojo', pelicano: 'carga', lanzadera: 'carga', espejo: 'energia', cosechadora: 'energia', anguila: 'sub', almacen: 'mineral', laboratorio: 'ciencia', radar: 'ojo', radar2: 'ojo', coronel: 'asalto', eclipse: 'titan', lanza: 'bomba', condor: 'bomba', torpedos: 'sub', muro: 'muro', mina: 'boom', aguja: 'antiorb' };
const memo = new Map();
// The job of a unit or building: what it is told by its own numbers, but for the few that say it themselves.
export function roleOf(k) {
  let r = memo.get(k); if (r) return r; const D = isB(k) ? BUILDS[k] : UNITS[k], w = D.w?.[0];
  r = SPECIAL[k] || (D.tier === 3 && !isB(k) ? 'titan' : isB(k) ? (D.br ? 'fabrica' : D.m ? 'mineral' : D.e ? 'energia' : D.group === 'esp' ? 'especial' : w && w.hit === 'a' ? 'aa' : w && w.rng > 20 ? 'lejos' : D.group === 'def' ? 'torre' : 'especial')
    : D.br ? 'obra' : D.plane ? (w.hit === 'a' ? 'caza' : 'bomba') : w && w.hit === 'a' ? 'aa' : w && w.hit === 'o' ? 'caza' : w && w.rng >= 15 ? 'lejos' : 'asalto'); memo.set(k, r); return r;
}
export const roleSvg = (k, size = 16) => { const r = ROLES[roleOf(k)]; return `<svg class="ow-role" viewBox="0 0 24 24" width="${size}" height="${size}" role="img" aria-label="${r.name}" style="color:${r.col}"><path fill="currentColor" fill-rule="evenodd" d="${r.d}"/></svg>`; };
// What it can shoot at, said with words: the first thing anybody wants to know of a tower.
const HITS = [['g', 'Tierra', '#ffb27a'], ['n', 'Mar', '#7fc4ff'], ['s', 'Submarinos', '#5affd8'], ['a', 'Aire', '#a8e4ff'], ['o', 'Órbita', '#c8aaff']];
export const hitTag = k => { const l = (isB(k) ? BUILDS[k] : UNITS[k]).w || []; return l.length ? `<span class="ow-hits">${HITS.filter(h => l.some(w => w.hit.includes(h[0]))).map(h => `<i style="--c:${h[2]}">${h[1]}</i>`).join('')}</span>` : ''; };
// What comes at you, and what to answer it with: early on, and with the advanced ones.
export const GUARDS = Object.freeze([['Soldados y tanques', 'pulso', 'laser'], ['Aviones', 'espino', 'metralla'], ['Artillería y grupos que esperan lejos', 'bateria', 'obus'], ['Barcos y submarinos', 'torpedos', null], ['Satélites láser y plataformas', 'aguja', null], ['Misiles nucleares', null, 'paraguas']]);
export const roleTag = k => `<span class="ow-job" style="--c:${ROLES[roleOf(k)].col}">${roleSvg(k, 13)}${ROLES[roleOf(k)].name}</span>`;

// The badges are drawn once and then stamped: two hundred of them cost next to nothing.
const stamps = new Map();
function outline(c, L, m, r) {
  c.beginPath(); if (L === 'air') { c.moveTo(m, m - r * 1.14); c.lineTo(m + r * 1.14, m); c.lineTo(m, m + r * 1.14); c.lineTo(m - r * 1.14, m); c.closePath(); } else if (L === 'orb') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(m + Math.cos(a) * r * 1.06, m + Math.sin(a) * r * 1.06); } c.closePath(); }
  else if (L === 'sea' || L === 'sub') { c.moveTo(m - r * 1.12, m - r * 0.8); c.lineTo(m + r * 1.12, m - r * 0.8); c.lineTo(m + r * 0.62, m + r * 0.95); c.lineTo(m - r * 0.62, m + r * 0.95); c.closePath(); } else if (L === 'b') c.rect(m - r * 0.9, m - r * 0.9, r * 1.8, r * 1.8); else c.arc(m, m, r, 0, 7);
}
export function stamp(k, side, size, dpr) {
  const role = roleOf(k), L = isB(k) ? 'b' : UNITS[k].layer, id = `${role}|${L}|${side}|${size}|${dpr}`; let s = stamps.get(id); if (s) return s; const px = Math.ceil(size * 1.3 * dpr); s = document.createElement('canvas'); s.width = s.height = px; const c = s.getContext('2d'), m = px / 2, r = size * dpr / 2 - 1; c.lineJoin = 'round';
  outline(c, L, m, r); c.fillStyle = '#0a1122e8'; c.fill(); c.lineWidth = Math.max(1.5, size * dpr * 0.11); c.strokeStyle = side; c.stroke(); const g = size * dpr * (L === 'air' ? 0.52 : 0.6) / 24; c.translate(m - 12 * g, m - 12 * g - (L === 'sea' || L === 'sub' ? r * 0.05 : 0)); c.scale(g, g); c.fillStyle = ROLES[role].col; c.fill(new Path2D(ROLES[role].d), 'evenodd'); if (stamps.size > 600) stamps.clear(); stamps.set(id, s); return s;
}
// Over each one, or over each bunch of the same with how many there are. l: [kind, side colour, x, y, chosen], nearest last.
export function badges(c, l, size, dpr) {
  const seen = new Map(), step = size * 1.35; for (const q of l) { const id = `${roleOf(q[0])}|${isB(q[0]) ? 'b' : UNITS[q[0]].layer}|${q[1]}|${Math.round(q[2] / step)}|${Math.round(q[3] / step)}`, o = seen.get(id); if (o) { o.n++; o.on ||= q[4]; } else seen.set(id, { q, n: 1, on: q[4] }); }
  c.textAlign = 'left'; c.font = '700 12px "Chakra Petch",sans-serif'; const w = size * 1.3; for (const { q, n, on } of seen.values()) { c.globalAlpha = on ? 1 : 0.9; c.drawImage(stamp(q[0], q[1], size, dpr), q[2] - w / 2, q[3] - w / 2, w, w); if (n > 2) { c.lineWidth = 3; c.strokeStyle = '#0a1020'; c.strokeText(n, q[2] + size * 0.5, q[3] + 4); c.fillStyle = '#fff'; c.fillText(n, q[2] + size * 0.5, q[3] + 4); } } c.globalAlpha = 1; c.textAlign = 'center';
}
