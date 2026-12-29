// ANIQUILACIÓN PLANETARIA: whom you command. The army sorted by what it is (land, air, sea, orbit, builders, transports, missiles) in one row of buttons, the groups
// that are kept, and how a mixed crowd forms up: the tough ones in front, the long guns behind. It only chooses and orders; `w` is the game in orbital.js.
import * as THREE from '../vendor/three.module.min.js';
import * as O from '../deriva-orbital.js';
import { ROLES } from './orbital-roles.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LAYER = { land: 'land', air: 'air', sea: 'sea', sub: 'sea', orb: 'orb' };
const TANK = 'M3 13h18l2 3.500-2.500 4h-17L1 16.500zM7 7.500h7l1.500 4.500H6zM14.500 8.500H23v2h-8z', SHIP = 'M2 14h20l-3 6.500H5zM7 8.500h8V13H7zM10 3h2.500v5H10z', SAT = 'M9.500 9.500h5v5h-5zM1 8h7v8H1zM16 8h7v8h-7zM11 3h2v5h-2zM11 16h2v5h-2z';
export const CLASSES = { con: ['Constructores', ROLES.obra.d, '#ffd23f'], land: ['Tierra', TANK, '#ffa07a'], air: ['Aire', ROLES.caza.d, '#8fd8ff'], sea: ['Mar', SHIP, '#7fb0ff'], orb: ['Órbita', SAT, '#c9b6ff'], tra: ['Transporte', ROLES.carga.d, '#d8c8ff'], tit: ['Titanes', ROLES.titan.d, '#ff9a2e'], sil: ['Misiles', ROLES.especial.d, '#ff6a6a'] };
export const classOf = k => (O.isB(k) ? (k === 'silo' ? 'sil' : null) : k === 'capitana' ? null : O.UNITS[k].br ? 'con' : O.UNITS[k].hold ? 'tra' : O.UNITS[k].tier === 3 ? 'tit' : LAYER[O.UNITS[k].layer]);
const svg = (d, c) => `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="color:${c}"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
export const busy = e => e.q.length || e.bj || e.at;

const own = w => w.S.ents.filter(e => e.s === w.me && e.hp > 0 && !e.tr && !(e.pg < 1));
// The row: what there is of each kind in this world (and, if there is none here, elsewhere), and the groups.
export function bar(w) {
  const here = {}, away = {}, idle = own(w).filter(e => O.UNITS[e.k]?.br && !busy(e) && e.k !== 'capitana').length; for (const e of own(w)) { const c = classOf(e.k); if (c) (e.b === w.view.b ? here : away)[c] = ((e.b === w.view.b ? here : away)[c] || 0) + 1; }
  const kinds = new Set([...w.sel].map(i => O.byId(w.S, i)).filter(e => e && e.s === w.me).map(e => classOf(e.k))), g = Object.entries(w.groups).map(([n, l]) => [n, l.filter(i => O.byId(w.S, i)?.hp > 0).length]).filter(q => q[1]);
  const chips = Object.entries(CLASSES).filter(([c]) => here[c] || away[c]).map(([c, [t, d, col]]) => `<button type="button" class="${kinds.has(c) ? 'on' : ''} ${here[c] ? '' : 'away'}" data-o="squad" data-v="${c}" title="${t}: ${here[c] ? 'elegirlos todos en este mundo' : 'están en otro mundo'}. Mayús: añadir${c === 'con' && idle ? `. ${idle} sin trabajo` : ''}">${svg(d, col)}<span>${t}</span><b>${here[c] || away[c]}</b>${c === 'con' && idle ? `<u>${idle}</u>` : ''}</button>`);
  return `<button type="button" class="cap" data-o="cap" title="Tu Comandante (Espacio)">${svg(ROLES.mando.d, ROLES.mando.col)}<span>Comandante</span></button>${chips.join('')}${g.map(([n, c]) => `<button type="button" class="grp" data-o="group" data-v="${n}" title="Grupo ${n} (tecla ${n})"><i>${n}</i><b>${c}</b></button>`).join('')}`;
}
// All of a kind here; asked again, the camera goes to them, world by world.
export function choose(w, c, add) {
  const all = own(w).filter(e => classOf(e.k) === c); if (!all.length) return; let l = all.filter(e => e.b === w.view.b); const same = l.length && l.length === w.sel.size && l.every(e => w.sel.has(e.i));
  if (!l.length || same) { const on = [...new Set(all.map(e => e.b))].sort((a, b) => a - b), b = l.length ? on[(on.indexOf(w.view.b) + 1) % on.length] : on[0]; l = all.filter(e => e.b === b); w.look(b, l[0]); } w.select(l.map(e => e.i), add);
}
// Of what is chosen, one kind only, or all but that one.
export function narrow(w, k, off) { const l = w.mine().filter(i => (O.byId(w.S, i).k === k) !== off); w.select(l); }
export function keep(w, n) { const l = w.mine(); if (!l.length) return; n ||= [1, 2, 3, 4, 5, 6, 7, 8, 9].find(i => !w.groups[i]?.some(q => O.byId(w.S, q))) || 9; for (const q in w.groups) w.groups[q] = w.groups[q].filter(i => !l.includes(i)); w.groups[n] = [...l]; w.alert(`Grupo ${n}: ${l.length} ${l.length === 1 ? 'unidad' : 'unidades'}. Tecla ${n} para llamarlo.`, 'ok'); w.squadKey = ''; }

// ---------------- Forming up ----------------
// In which row each one goes: 0 in front, 2 behind. What flies, floats or orbits makes its own line.
export function rank(k) { const D = O.UNITS[k], rng = Math.max(0, ...(D.w || []).map(q => q.rng)); return D.layer !== 'land' ? LAYER[D.layer] : D.br || !D.w || k === 'capitana' ? 3 : rng >= 13 ? 2 : D.w.every(q => !q.hit.includes('g')) || rng >= 9 ? 1 : 0; }
// l: units; a, b: the ends of the front line. The rows go back from it, away from where they face.
export function form(w, l, a, b, o, q) {
  const R = w.S.bodies[w.view.b].R, A = V3(a.x, a.y, a.z), B = V3(b.x, b.y, b.z), mid = A.clone().add(B).normalize(), along = B.clone().sub(A).normalize(), c = V3(), len = Math.max(1.5, A.distanceTo(B) * R); for (const e of l) c.add(V3(e.x, e.y, e.z)); c.normalize();
  const face = V3().crossVectors(mid, along).normalize(), way = mid.clone().sub(c).dot(face); if (way < 0 || (Math.abs(way) * R < 2 && face.dot(w.view.up) < 0)) face.negate();
  const rows = new Map(); for (const e of l) { const r = rank(e.k); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(e); } let back = 0; const out = [], order = [...rows.keys()].sort((x, y) => (typeof x === 'number' ? x : 9) - (typeof y === 'number' ? y : 9));
  for (const r of order) { const land = typeof r === 'number'; let at = land ? back : 0; const list = rows.get(r).sort((x, y) => V3(x.x, x.y, x.z).dot(along) - V3(y.x, y.y, y.z).dot(along)), size = Math.max(...list.map(e => O.UNITS[e.k].big || 1)), gap = 1.15 * size + 0.35, n = Math.max(1, Math.floor(len / gap) + 1); for (let i = 0; i < list.length; i += n) { const some = list.slice(i, i + n), k = some.length < n && list.length > n ? 0.5 * (1 - (some.length - 1) / Math.max(1, n - 1)) : 0, put = t => { const p = A.clone().lerp(B, t).addScaledVector(face, -at / R).normalize(); return { x: p.x, y: p.y, z: p.z }; }; out.push({ k: o, u: some.map(e => e.i), p: { b: w.view.b, ...put(k) }, p2: some.length > 1 ? put(1 - k) : undefined, q }); at += gap + 0.35; } if (land) back = at; }
  for (const c1 of out.slice(0, 24)) w.send(c1); return out;
}
// Without a line: right where they are, facing what the camera faces.
export function here(w) {
  const l = w.mine().map(i => O.byId(w.S, i)).filter(e => e && !O.isB(e.k) && e.b === w.view.b); if (l.length < 2) return; const c = V3(), R = w.S.bodies[w.view.b].R; for (const e of l) c.add(V3(e.x, e.y, e.z)); c.normalize(); const up = w.view.up.clone().addScaledVector(c, -w.view.up.dot(c)).normalize(), side = V3().crossVectors(up, c).normalize(), front = l.filter(e => rank(e.k) === 0).length || l.length, L = Math.min(R * 0.6, Math.max(4, Math.sqrt(l.length) * 2.6, Math.min(front, 14) * 1.5)) / 2, top = c.clone().addScaledVector(up, 2 / R);
  const a = top.clone().addScaledVector(side, -L / R).normalize(), b = top.clone().addScaledVector(side, L / R).normalize(); form(w, l, a, b, 'mv', 0); for (const p of [a, b]) w.mark('go', p, '#8dffa8');
}
