// ANIQUILACIÓN PLANETARIA: the owner's workshop (F9, only on the account the server says). It touches the war directly, so it only opens in wars that run in this
// browser alone: with other people everybody must be playing the same one.
import * as O from '../deriva-orbital.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ON = [['money', 'Recursos infinitos'], ['fast', 'Obras y fábricas al instante'], ['tough', 'Lo tuyo no recibe daño'], ['eyes', 'Ver todo el mapa'], ['freeze', 'Bots quietos']];
const RATES = [0.25, 0.5, 1, 2, 4, 8], TOUGH = 1e9;
export class God {
  constructor(w) { this.w = w; this.on = {}; this.n = 5; this.k = 'soldado'; this.s = w.me; this.froze = new Map(); }
  html() {
    const w = this.w, S = w.S, sides = S.sides.filter(s => !s.wild), b = (v, t, on = '', k = 'god') => `<button type="button" class="${on}" data-o="${k}" data-v="${v}">${t}</button>`, body = S.bodies[w.view.b], groups = [['Unidades', Object.entries(O.UNITS)], ['Edificios', Object.entries(O.BUILDS).filter(([k]) => k !== 'nido')]];
    return `<header><b>Modo dios</b><button type="button" class="ow-x" data-o="god" data-v="close" aria-label="Cerrar">×</button></header>
      <section>${ON.map(([k, t]) => b(`on:${k}`, t, this.on[k] ? 'on' : '')).join('')}</section>
      <section><h3>Velocidad</h3><div>${RATES.map(v => b(`rate:${v}`, `x${String(v).replace('.', ',')}`, w.speed === v ? 'on' : '')).join('')}</div></section>
      <section><h3>Crear donde hagas clic</h3><div><select data-god="k" aria-label="Qué crear">${groups.map(([g, l]) => `<optgroup label="${g}">${l.map(([k, D]) => `<option value="${k}" ${k === this.k ? 'selected' : ''}>${esc(D.name)}</option>`).join('')}</optgroup>`).join('')}</select><select data-god="n" aria-label="Cuántas">${[1, 5, 10, 25, 50].map(n => `<option ${n === this.n ? 'selected' : ''}>${n}</option>`).join('')}</select><select data-god="s" aria-label="De quién">${sides.map(s => `<option value="${s.i}" ${s.i === this.s ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>${b('put', w.aim === 'god' && this.what === 'put' ? 'Haz clic en el suelo' : 'Colocar', w.aim === 'god' && this.what === 'put' ? 'on' : '')}</div></section>
      <section><h3>Hacer ya</h3><div>${b('nova', w.aim === 'god' && this.what === 'nova' ? 'Haz clic donde caiga' : 'Supernova', w.aim === 'god' && this.what === 'nova' ? 'on' : '')}${b('tech', 'Todas las mejoras')}${b('kill', 'Borrar lo elegido')}${body.need && !body.dead ? b('push', `Propulsores en ${esc(body.name)}`) : ''}</div></section>
      <section><h3>Bandos</h3>${sides.map(s => `<p><i style="background:#${O.COLORS[s.color].toString(16).padStart(6, '0')}"></i><span>${esc(s.name)}${s.alive ? '' : ' · fuera'}</span>${s.alive ? `${s.i === w.me && !w.watch ? b('watch', 'Dejarlo y mirar') : b(`be:${s.i}`, 'Jugar con este')}${s.i !== w.me || w.watch ? `<select data-god="bot" data-i="${s.i}" aria-label="Nivel del bot">${O.LEVELS.map((l, i) => `<option value="${i}" ${i === (this.froze.get(s.i) ?? s.bot) ? 'selected' : ''}>${l.name}</option>`).join('')}</select>` : ''}${b(`out:${s.i}`, 'Eliminar')}` : ''}</p>`).join('')}</section>`;
  }
  draw() { this.el ||= Object.assign(document.createElement('div'), { className: 'ow-god' }); if (!this.el.parentNode) this.w.el.append(this.el); this.el.innerHTML = this.html(); }
  toggle() { if (this.el?.parentNode) this.el.remove(); else this.draw(); }
  set(k, v, i) { if (k === 'bot') { if (this.froze.has(Number(i))) this.froze.set(Number(i), Number(v)); else this.w.S.sides[i].bot = Number(v); } else this[k] = k === 'k' ? v : Number(v); }
  mine() { return this.w.S.ents.filter(e => e.s === this.w.me && e.hp > 0); }
  act(v) {
    const w = this.w, S = w.S, [a, x] = v.split(':');
    if (a === 'close') { this.el.remove(); return; }
    if (a === 'on') { this.on[x] = !this.on[x]; if (x === 'eyes') w.eyes = this.on.eyes; if (x === 'freeze') { if (this.on.freeze) { for (const s of S.sides) if (!s.wild && s.bot !== null) { this.froze.set(s.i, s.bot); s.bot = null; } } else { for (const [i, n] of this.froze) S.sides[i].bot = n; this.froze.clear(); } } if (x === 'tough' && !this.on.tough) for (const e of S.ents) if (e.hp > TOUGH / 2) e.hp = O.DEFS[e.k].hp; }
    else if (a === 'rate') w.rate(Number(x));
    else if (a === 'put' || a === 'nova') { const same = w.aim === 'god' && this.what === a; this.what = a; w.ghost = null; w.aim = same ? null : 'god'; w.hudKey = ''; }
    else if (a === 'tech') { for (const t of Object.keys(O.TECH)) S.sides[w.me].tech[t] = O.TECH_COST.length; w.hudKey = ''; w.alert('Todas las mejoras investigadas.', 'ok'); }
    else if (a === 'kill') { for (const i of w.sel) { const e = O.byId(S, i); if (e) e.hp = 0; } w.select([]); }
    else if (a === 'push') { const b = S.bodies[w.view.b], T = O.terrain(b); let n = O.thrusters(S, w.me, b.i); for (let c = T.land.indexOf(T.main); c < T.n && n < b.need; c += 7) if (c >= 0 && T.land[c] === T.main && !O.placeProblem(S, w.me, 'propulsor', b.i, T.at(c)).match(/cabe|terreno|veta/)) { O.add(S, w.me, 'propulsor', b.i, T.at(c)); n++; } w.drawBodies(); }
    else if (a === 'out') S.ents.filter(e => e.s === Number(x)).forEach(e => { if (e.k === 'capitana') e.hp = 0; });
    else if (a === 'be' || a === 'watch') this.be(a === 'be' ? Number(x) : null);
    this.draw();
  }
  // Another side's shoes, or nobody's.
  be(i) {
    const w = this.w, S = w.S; if (!w.watch) { const old = S.sides[w.me]; if (this.on.freeze) this.froze.set(w.me, old.was ?? 2); else old.bot = old.was ?? 2; } for (const e of S.ents) if (e.hp > TOUGH / 2) e.hp = O.DEFS[e.k].hp;
    if (i === null) { w.watch = true; } else { const s = S.sides[i]; s.was = this.froze.get(i) ?? s.bot ?? 2; s.bot = null; this.froze.delete(i); w.watch = false; w.net.side = i; } w.follow(i ?? w.me);
  }
  // Just before every step of the war.
  step() {
    const S = this.w.S, s = S.sides[this.w.me], on = this.on; if (this.w.watch || !s.alive) return; if (on.money) { s.m = 1e6; s.e = 1e7; } if (!on.fast && !on.tough) return;
    for (const e of this.mine()) {
      if (on.fast) { if (e.pg < 1) { delete e.pg; e.hp = O.DEFS[e.k].hp; (S.ev ||= []).push({ k: 'built', s: e.s, t: e.k, b: e.b, x: e.x, y: e.y, z: e.z }); } if (e.pq?.length) e.pp = Math.max(e.pp || 0, O.UNITS[e.pq[0]].cost - 0.01); if (e.rq?.length) e.rv = O.TECH_COST[Math.min(2, s.tech[e.rq[0]] || 0)] - 0.01; if (e.ap !== undefined) e.ap = O.BUILDS[e.k].ammo[1] - 0.01; }
      if (on.tough) e.hp = TOUGH;
    }
  }
  // A click on the ground with something in hand.
  place(p) {
    const w = this.w, S = w.S, b = w.view.b, body = S.bodies[b]; if (this.what === 'nova') { S.trans.push({ k: 'nova', s: w.me, b, from: b, fx: p.x, fy: p.y, fz: p.z, x: p.x, y: p.y, z: p.z, t: 3, T: 3 }); return; }
    const T = O.terrain(body), D = O.DEFS[this.k], B = O.isB(this.k); if (B) { const at = D.on === 'spot' ? O.spotAt(S, b, p) || p : p; O.add(S, this.s, this.k, b, at); return; }
    if (T.gas || O.KINDS[body.kind].gas && D.layer !== 'orb') { w.alert('Aquí no hay suelo.', 'bad'); return; } const wide = Math.ceil(Math.sqrt(this.n)), gap = 1.3 * (D.big || 1); for (let i = 0; i < this.n; i++) O.add(S, this.s, this.k, b, O.nearestPass(T, O.offset(p, (i % wide - (wide - 1) / 2) * gap, (Math.floor(i / wide) - (wide - 1) / 2) * gap, body.R), D.layer)); 
  }
}
