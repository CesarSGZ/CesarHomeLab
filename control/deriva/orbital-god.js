// ANIQUILACIÓN PLANETARIA: the owner's workshop (F9, only on the account the server says). What it does travels as orders
// (`wish` in the rules), so it is the same war for everybody.
import * as O from '../deriva-orbital.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ON = [['money', 'Recursos infinitos'], ['fast', 'Obras y fábricas al instante'], ['firm', 'Lo tuyo aguanta el triple'], ['tough', 'Lo tuyo no recibe daño'], ['eyes', 'Ver todo el mapa'], ['freeze', 'Bots quietos']];
const RATES = [0.25, 0.5, 1, 2, 4, 8];
export class God {
  constructor(w) { this.w = w; this.on = {}; this.n = 5; this.k = 'soldado'; this.s = w.me; }
  html() {
    const w = this.w, S = w.S, sides = S.sides.filter(s => !s.wild), b = (v, t, on = '', k = 'god') => `<button type="button" class="${on}" data-o="${k}" data-v="${v}">${t}</button>`, body = S.bodies[w.view.b], alone = !w.together(), groups = [['Unidades', Object.entries(O.UNITS)], ['Edificios', Object.entries(O.BUILDS).filter(([k]) => k !== 'nido')]];
    return `<header><b>Modo dios</b><button type="button" class="ow-x" data-o="god" data-v="close" aria-label="Cerrar">×</button></header>
      <section>${ON.map(([k, t]) => b(`on:${k}`, t, this.on[k] ? 'on' : '')).join('')}</section>
      ${alone ? `<section><h3>Velocidad</h3><div>${RATES.map(v => b(`rate:${v}`, `x${String(v).replace('.', ',')}`, w.speed === v ? 'on' : '')).join('')}</div></section>` : ''}
      <section><h3>Crear donde hagas clic</h3><div><select data-god="k" aria-label="Qué crear">${groups.map(([g, l]) => `<optgroup label="${g}">${l.map(([k, D]) => `<option value="${k}" ${k === this.k ? 'selected' : ''}>${esc(D.name)}</option>`).join('')}</optgroup>`).join('')}</select><select data-god="n" aria-label="Cuántas">${[1, 5, 10, 25, 50].map(n => `<option ${n === this.n ? 'selected' : ''}>${n}</option>`).join('')}</select><select data-god="s" aria-label="De quién">${sides.map(s => `<option value="${s.i}" ${s.i === this.s ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>${b('put', w.aim === 'god' && this.what === 'put' ? 'Haz clic en el suelo' : 'Colocar', w.aim === 'god' && this.what === 'put' ? 'on' : '')}</div></section>
      <section><h3>Hacer ya</h3><div>${b('nova', w.aim === 'god' && this.what === 'nova' ? 'Haz clic donde caiga' : 'Misil nuclear', w.aim === 'god' && this.what === 'nova' ? 'on' : '')}${b('tech', 'Todas las mejoras')}${b('kill', 'Borrar lo elegido')}${body.need && !body.dead ? b('push', `Propulsores en ${esc(body.name)}`) : ''}</div></section>
      <section><h3>Bandos</h3>${sides.map(s => `<p><i style="background:#${O.COLORS[s.color].toString(16).padStart(6, '0')}"></i><span>${esc(s.name)}${s.alive ? '' : ' · fuera'}</span>${s.alive ? `${!alone ? '' : s.i === w.me && !w.watch ? b('watch', 'Dejarlo y mirar') : b(`be:${s.i}`, 'Jugar con este')}${alone && (s.i !== w.me || w.watch) ? `<select data-god="bot" data-i="${s.i}" aria-label="Nivel del bot">${O.LEVEL_ORDER.map(i => `<option value="${i}" ${i === s.bot ? 'selected' : ''}>${O.LEVELS[i].name}</option>`).join('')}</select>` : ''}${b(`out:${s.i}`, 'Eliminar')}` : ''}</p>`).join('')}</section>`;
  }
  draw() { this.el ||= Object.assign(document.createElement('div'), { className: 'ow-god' }); if (!this.el.parentNode) this.w.el.append(this.el); this.el.innerHTML = this.html(); }
  toggle() { if (this.el?.parentNode) this.el.remove(); else this.draw(); }
  // Orders like any other.
  wish(v, o = {}) { this.w.net.send({ k: 'gd', v, ...o }); }
  set(k, v, i) { if (k === 'bot') this.w.S.sides[i].bot = Number(v); else this[k] = k === 'k' ? v : Number(v); }
  act(v) {
    const w = this.w, S = w.S, [a, x] = v.split(':');
    if (a === 'close') { this.el.remove(); return; }
    if (a === 'on') { this.on[x] = !this.on[x]; if (x === 'eyes') w.eyes = this.on.eyes; else this.wish('on', { x, on: this.on[x] ? 1 : 0 }); }
    else if (a === 'rate') w.rate(Number(x));
    else if (a === 'put' || a === 'nova') { const same = w.aim === 'god' && this.what === a; this.what = a; w.ghost = null; w.aim = same ? null : 'god'; w.hudKey = ''; }
    else if (a === 'tech') { this.wish('tech'); w.hudKey = ''; w.alert('Todas las mejoras investigadas.', 'ok'); }
    else if (a === 'kill') { this.wish('kill', { u: [...w.sel] }); w.select([]); }
    else if (a === 'push') this.wish('push', { b: w.view.b });
    else if (a === 'out') this.wish('out', { s: Number(x) });
    else if (a === 'be' || a === 'watch') this.be(a === 'be' ? Number(x) : null);
    this.draw();
  }
  // Another side's shoes, or nobody's. Only in a war of this browser alone.
  be(i) {
    const w = this.w, S = w.S, old = S.sides[w.me]; if (w.together()) return; if (!w.watch) old.bot = old.was ?? 2; delete old.gd; for (const k in this.on) if (k !== 'freeze' && k !== 'eyes') this.on[k] = false;
    if (i === null) w.watch = true; else { const s = S.sides[i]; s.was = s.bot ?? 2; s.bot = null; s.g = 1; w.watch = false; w.net.side = i; } w.follow(i ?? w.me);
  }
  // A click on the ground with something in hand.
  place(p) {
    const w = this.w, b = w.view.b, D = O.DEFS[this.k], at = { b, x: p.x, y: p.y, z: p.z }; if (this.what === 'nova') { this.wish('nova', { p: at }); return; }
    if (!O.isB(this.k) && O.KINDS[w.S.bodies[b].kind].gas && D.layer !== 'orb') { w.alert('Aquí no hay suelo.', 'bad'); return; } this.wish('add', { t: this.k, n: this.n, s: this.s, p: at });
  }
}
