// ÚLTIMA SEÑAL: from the door to the beach. The islands one has, the ones friends have open, the loading, and what is around a game: saving it,
// opening it to others, leaving. Behind the menu one sees one's own island.
import * as M from '../marea-model.js';
import { Stage } from './stage.js';
import { Play, readSet } from './play.js';
import { Solo } from './link.js';
import { Host, Guest } from './net.js';
import { newWorld } from './sim.js';
import { Island } from './island.js';
import { Base } from './base.js';
import { Snd } from './sound.js';
import { shoot } from './items.js';
import { mid } from './base.js';
import { Room } from '../lines.js';
import * as FS from '../deriva/pantalla.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), KEEP = 60000;
const ago = t => { const m = Math.max(0, Date.now() - t) / 60000; return m < 2 ? 'ahora mismo' : m < 60 ? `hace ${Math.round(m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
const NAMES = ['Kepler-9', 'Nueva Ceniza', 'Umbra Mayor', 'Puesto Vega', 'Tau Perdida', 'Sal de Orión', 'Mundo Yesca', 'Eco 7'];
export function mount(root, o) { return new Marea(root, o); }

export class Marea {
  // o: api (marea, isles, keep…), user, home() (back to the games).
  constructor(root, o) {
    Object.assign(this, { root, api: o.api, home: o.home, user: o.user || {} }); this.active = true; this.touch = matchMedia('(pointer: coarse)').matches; this.list = []; this.rooms = []; this.top = []; this.slots = 5; this.screen = 'inicio'; this.diff = 'normal'; this.net = { rooms: (q, b) => this.api.isles(q, b) }; this.snd = new Snd(readSet());
    root.innerHTML = '<div class="mn" tabindex="0"><div class="mn-load"><b>Última Señal</b><i><s></s></i><span>Encendiendo la baliza…</span></div><div class="mn-turn"><b>Gira el móvil</b><p>Última Señal se juega en horizontal.</p></div><button type="button" class="mn-full" aria-label="Pantalla completa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path class="a" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="b" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg><span>Pantalla completa</span></button></div>'; this.box = root.firstElementChild; this.load = this.box.firstElementChild; this.box.classList.toggle('touch', this.touch);
    const wake = () => this.snd.start(); this.offs = []; const on = (t, k, f, c) => { t.addEventListener(k, f, c); this.offs.push(() => t.removeEventListener(k, f, c)); }; for (const k of ['pointerdown', 'keydown', 'touchend']) on(window, k, wake, true);
    on(this.box, 'click', e => { if (e.target.closest('.mn-full')) { this.snd.play('tic'); this.toggle(); return; } const b = e.target.closest('[data-m]'); if (b && this.menu?.contains(b) && !b.disabled) { this.snd.play('tic'); this.act(b.dataset.m, b.dataset.v, b); } }); on(this.box, 'submit', e => { e.preventDefault(); const f = new FormData(e.target); if (e.target.dataset.f === 'nueva') this.create(String(f.get('name') || '')); else this.join(String(f.get('code') || '')); });
    on(window, 'pagehide', () => { this.copy(); if (this.g?.shared) this.g.link.close(); }); on(document, 'visibilitychange', () => { this.snd.sleep(document.hidden || !this.active); if (document.hidden && this.g && !this.g.shared && !this.g.paused) { this.g.close(); this.g.pause(true); } if (document.hidden) this.save(); }); on(document, 'fullscreenchange', () => { const full = document.fullscreenElement === this.box; if (full) { this.box.classList.remove('max'); FS.keep(); FS.tellEscape(this.box); } else { FS.drop(); if (!this.want && this.active && !this.touch) { this.box.classList.add('max'); if (this.g?.over) this.g.close(); } } this.want = false; this.fulled(); }); this.offs.push(FS.onBrowser(v => { if (this.active) { this.box.classList.toggle('max', v); this.fulled(); } })); on(this.box, 'pointerdown', e => { if (this.active && !this.touch && !e.target.closest('.mn-full') && this.box.requestFullscreen && this.box.classList.contains('max') && !document.fullscreenElement && !FS.byBrowser()) this.box.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }); on(window, 'keydown', e => { if (!this.active || e.repeat || e.target?.matches?.('input,textarea,select')) return; if (e.code === 'KeyP' && !e.ctrlKey && !e.metaKey || e.code === 'Enter' && e.altKey) { e.preventDefault(); this.toggle(); } });
    this.boot();
  }
  tell(t, k) { const s = this.load.querySelector('s'); this.load.querySelector('span').textContent = t; if (k !== undefined) s.style.width = `${Math.round(k * 100)}%`; }
  cover(on) { this.load.classList.toggle('bye', !on); }
  async boot() {
    try {
      const got = this.fetch(); await shoot(k => this.tell('Preparando herramientas…', k * 0.7)); if (this.dead) return; await got; this.tell('Levantando el planeta…', 0.8); await this.backdrop(); if (this.dead) return; this.tell('Lista', 1); this.show('inicio'); this.cover(false); this.loop = this.loop.bind(this); this.last = performance.now(); requestAnimationFrame(this.loop);
    } catch (e) { console.error(e); this.load.innerHTML = `<b>Última Señal</b><p>${/WebGL|context/i.test(e.message) ? 'Este navegador no puede dibujar en 3D ahora mismo. Cierra otras pestañas con juegos y recarga.' : 'No se ha podido cargar. Recarga la página.'}</p><button type="button" class="out">Volver a los juegos</button>`; this.load.querySelector('.out').onclick = () => this.home?.(); }
  }
  async fetch() { try { const r = await this.api.marea(); this.list = r.islands; this.top = r.top || []; this.god = r.god === true; this.uid = r.me; this.name = r.name; this.slots = r.slots; this.off = false; } catch (e) { this.off = true; this.uid = this.uid || this.user.id || 'yo'; this.name = this.name || this.user.username || 'Superviviente'; if (!this.list.length) this.list = this.copies(); } for (const c of this.copies()) if (!this.list.some(l => l.slot === c.slot) && c.version === 0) this.list.push(c); this.note(); }
  // What the page of the games says about this one.
  note() { const b = this.list.reduce((a, l) => (l.n > (a?.n ?? -1) ? l : a), null); try { const s = JSON.parse(localStorage.getItem('clicknoiz:visto')) || {}; s.marea = b ? `${b.name}: ${b.n ? `${b.n} ${b.n === 1 ? 'noche aguantada' : 'noches aguantadas'}` : 'primer día'}` : ''; localStorage.setItem('clicknoiz:visto', JSON.stringify(s)); } catch { /* it is only a note */ } }

  // ---- Copies in this browser ---- for when there is no connection, or the page is closed in the middle of something.
  key(slot) { return `marea:copia:${this.uid || this.user.id || 'yo'}:${slot}`; }
  copies() { const l = []; for (let i = 1; i <= this.slots; i++) { try { const c = JSON.parse(localStorage.getItem(this.key(i))); if (c?.S) l.push({ slot: i, name: c.S.name, n: c.S.n, day: c.S.day, faro: c.S.faro.l, diff: c.S.diff, version: c.version, at: c.at }); } catch { /* spoilt: as if it was not there */ } } return l; }
  copy() { const g = this.g; if (!g?.link.host || !this.slot || this.stale) return; g.leave(); this.keepCopy(g.link.save()); }
  keepCopy(text) { try { localStorage.setItem(this.key(this.slot), `{"version":${this.version},"at":${Date.now()},"S":${text}}`); } catch { /* no room: the account has it */ } }
  save() {
    const g = this.g; if (!g?.link.host || !this.slot || this.stale) return Promise.resolve(); if (this.saving) { this.again = true; return this.saving; } g.leave(); const text = g.link.save(), slot = this.slot; this.keepCopy(text); this.savedAt = performance.now();
    this.saving = this.api.keep(`{"a":"keep","slot":${slot},"version":${this.version},"save":${text}}`).then(r => { if (this.slot === slot) { this.version = r.version; this.keepCopy(text); } if (this.lost) { this.lost = false; g.hud.feed('Vuelve a guardarse en tu cuenta.', 'good'); } }, e => { if (e.status === 409) { this.stale = true; g.hud.big('Esta base se ha abierto en otro sitio', 'Lo que hagas aquí ya no se guarda. Sal y vuelve a entrar.', 'bad', 7); } else if (!this.lost) { this.lost = true; g.hud.feed('Sin conexión: se guarda en este navegador.', 'bad'); } }).finally(() => { this.saving = null; if (this.again) { this.again = false; return this.save(); } }); return this.saving;
  }

  // ---- What is seen behind ----
  async backdrop() {
    let S = null; const l = this.list[0]; if (l) { try { S = await this.open(l.slot, true); } catch { S = null; } } if (!S) { S = newWorld('', 'normal', 4711); } this.paint(S);
  }
  paint(S) { const isle = new Island(S.seed), base = new Base(isle).load(S.pieces); if (!this.stage) this.stage = new Stage(this.box, this.touch); const st = this.stage; st.S = S; S.relics = S.relics || []; st.world(isle, (x, z) => base.ground(x, z, 9, 0.7)); this.back = { S, base, t: 0 }; st.view.dirty = true; st.view.ids = base.ids; st.land.built(S.pieces, mid); this.back.lamps = st.lamps(S.pieces); st.land.faro(Math.min(9, S.faro.l)); }
  view(dt, real) {
    const b = this.back, st = this.stage, S = b.S; if (!b) return; b.t += dt; const T = b.t * 0.035 + 0.6, r = 33 + Math.sin(b.t * 0.05) * 5, tall = this.box.clientWidth < 760, c = st.cam, x = Math.sin(T) * r, z = Math.cos(T) * r, y = Math.max(st.isle.h(x, z) + 3.4, 10.5 + Math.sin(b.t * 0.07) * 2.5); c.position.set(x, y, z); c.lookAt(0, 10, 0); if (!tall) c.rotateY(0.3); if (Math.abs(c.fov - 62) > 0.1) { c.fov = 62; c.updateProjectionMatrix(); } const h = (b.t * 0.012 + 0.1) % 1, n = h < 0.5 ? 0 : h < 0.58 ? (h - 0.5) / 0.08 : h < 0.92 ? 1 : 1 - (h - 0.92) / 0.08; S.faro.max = M.faroHp(S.faro.l); st.sky(S, M.DAY, dt, [h < 0.5 ? 0.2 + h * 1.6 : h < 0.92 ? 1 : 0.16, n]); st.land.nodes(c.position, c.getWorldDirection(st.dir), S.gone || {}, b.t, false); st.land.lamps(b.lamps, c.position, st.night); st.view.pieces(S.pieces, c.position, dt, S); st.view.done(); st.draw(dt, real); this.snd.theme !== 'menu' && this.snd.music('menu', true);
  }
  loop(t) {
    if (this.dead) return; requestAnimationFrame(this.loop); const real = Math.min(0.5, (t - this.last) / 1000); if (!this.active) { this.last = t; if (this.g?.shared && this.g.link.host) { this.g.link.step(real); this.g.link.missed = true; } return; }
    this.last = t; if (this.busy) return; try { if (this.g) { this.g.frame(t); if (this.g && performance.now() - (this.savedAt || 0) > KEEP) { this.savedAt = performance.now(); this.save(); this.about(); } } else if (this.back) this.view(Math.min(0.05, real), real); } catch (e) { if (!this.moaned) { this.moaned = true; console.error(e); } }
  }

  // ---- The menu ----
  show(screen, err = '') {
    this.screen = screen; this.err = err; if (!this.menu) { this.menu = document.createElement('div'); this.menu.className = 'mn-menu'; this.box.insertBefore(this.menu, this.load); } clearInterval(this.poll); if (screen === 'inicio' || screen === 'amigos') { this.look(); this.poll = setInterval(() => this.active && !document.hidden && !this.g && this.look(), 5000); } this.draw();
  }
  async look() { try { const r = (await this.api.isles('')).rooms; if (JSON.stringify(r) !== JSON.stringify(this.rooms)) { this.rooms = r; if (!this.g && this.menu && !this.menu.contains(document.activeElement?.closest?.('input'))) this.draw(); } } catch { /* there will be another time */ } }
  draw() {
    const m = this.menu; if (!m) return; const err = this.err ? `<p class="err" role="alert">${esc(this.err)}</p>` : '', diff = id => M.DIFFS.find(d => d.id === id)?.name || '';
    const rooms = this.rooms.length ? `<h3>Partidas de tus amigos</h3>${this.rooms.map(r => `<button type="button" class="world" data-m="join" data-v="${esc(r.id)}" ${r.full ? 'disabled' : ''}><b>${esc(r.name)}</b><small>${esc(r.people.join(', '))} · noche ${r.n + 1}</small><em>${r.full ? 'Llena' : 'Entrar'}</em></button>`).join('')}` : '';
    m.innerHTML = `<div class="col">${this.screen === 'inicio' ? `<h1>Última Señal</h1><p>Tu nave se ha estrellado en un planeta que no sale en los mapas. Construye la base de día. Aguanta de noche.</p>${err}${this.off ? '<p class="err">Sin conexión con tu cuenta: juegas con la copia de este navegador.</p>' : ''}
        ${this.list.map((l, i) => `<div class="wrow"><button type="button" class="world ${i ? '' : 'first'}" data-m="play" data-v="${l.slot}"><b>${esc(l.name)}</b><small>${l.n ? `${l.n} ${l.n === 1 ? 'noche' : 'noches'}` : 'Primer día'} · baliza ${l.faro} · ${diff(l.diff).toLowerCase()} · ${ago(l.at)}</small><em>Continuar</em></button><button type="button" class="del ${this.sure === l.slot ? 'sure' : ''}" data-m="del" data-v="${l.slot}" aria-label="Borrar ${esc(l.name)}">${this.sure === l.slot ? '¿Borrarla?' : '✕'}</button></div>`).join('')}
        ${this.list.length < this.slots ? `<button type="button" class="${this.list.length ? 'sec' : 'main'}" data-m="go" data-v="nueva">${this.list.length ? 'Base nueva' : 'Empezar'}</button>` : '<p class="none">Tienes las cinco partidas ocupadas. Borra una para empezar otra.</p>'}
        ${rooms}<button type="button" class="sec" data-m="go" data-v="amigos">Entrar con un código</button>${this.top.length ? `<h3>Quién aguanta más</h3><ol class="top">${this.top.slice(0, 5).map(t => `<li><span>${esc(t.username)}</span><b>${t.nights} ${t.nights === 1 ? 'noche' : 'noches'}</b></li>`).join('')}</ol>` : ''}<button type="button" class="back" data-m="home">← Click Noiz</button>`
      : this.screen === 'nueva' ? `<button type="button" class="back" data-m="go" data-v="inicio">← Volver</button><h2>Planeta nuevo</h2>${err}<form data-f="nueva"><label>Nombre<input type="text" name="name" maxlength="24" value="${esc(this.newName || (this.newName = NAMES[Math.floor(Math.random() * NAMES.length)]))}" autocomplete="off"></label><h3>Dificultad</h3><div class="diff">${M.DIFFS.map(d => `<button type="button" data-m="diff" data-v="${d.id}" class="${d.id === this.diff ? 'on' : ''}" aria-pressed="${d.id === this.diff}"><b>${d.name}</b><small>${d.text}</small></button>`).join('')}</div><button class="main">Desembarcar</button></form><p class="none">Se juega solo o con amigos: dentro, abre la partida desde la pausa y entran cuando quieran. Con más gente vienen más criaturas.</p>`
      : `<button type="button" class="back" data-m="go" data-v="inicio">← Volver</button><h2>Con amigos</h2>${err}<form data-f="codigo"><label>Código de la partida<input type="text" name="code" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters"></label><button class="main">Entrar</button></form><p class="none">Te lo dice quien la tenga abierta: sale en su menú de pausa.</p>${rooms}`}</div>`;
  }
  act(a, v) {
    if (a === 'go') { this.sure = null; this.show(v); return; } if (a === 'home') { this.home?.(); return; } if (a === 'diff') { this.newName = this.menu.querySelector('[name=name]').value; this.diff = v; this.draw(); return; }
    if (a === 'play') { this.play(+v); return; } if (a === 'join') { this.join(v); return; } if (a === 'del') { if (this.sure !== +v) { this.sure = +v; clearTimeout(this.sureT); this.sureT = setTimeout(() => { this.sure = null; if (!this.g) this.draw(); }, 4000); this.draw(); return; } this.sure = null; this.drop(+v); }
  }
  async drop(slot) { try { if (this.list.find(l => l.slot === slot)?.version !== 0) await this.api.keep(JSON.stringify({ a: 'drop', slot })); localStorage.removeItem(this.key(slot)); this.list = this.list.filter(l => l.slot !== slot); this.show('inicio'); } catch (e) { this.show('inicio', e.message); } }

  // ---- Into a game ----
  // The newest of the two copies: the account's, or this browser's when it left without being able to save.
  async open(slot, look) {
    let c = null, r = null; try { c = JSON.parse(localStorage.getItem(this.key(slot))); } catch { c = null; } try { r = await this.api.island(slot); } catch (e) { if (!c || (e.status && e.status !== 404 && e.status < 500)) throw e; }
    const use = c?.S && (!r || (c.version === r.version && c.S.played > r.save.played + 0.5)) ? { save: c.S, version: r ? r.version : c.version } : r; const S = M.cleanSave(use.save); if (!S) throw new Error('Esa base no se puede abrir.'); if (!look) this.version = use.version; return S;
  }
  full() { if (readSet().full === false || document.fullscreenElement) return; if (FS.byBrowser()) { this.box.classList.add('max'); this.fulled(); return; } const e = this.box; e.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => { if (this.touch) screen.orientation?.lock?.('landscape').catch(() => {}); }).catch(() => {}); }
  async wait(t, f) { if (this.busy) return; this.busy = true; clearInterval(this.poll); this.tell(t, 0.2); this.cover(true); await new Promise(k => setTimeout(k, 60)); try { await f(); this.menu?.remove(); this.menu = null; this.back = null; this.tell('', 1); } catch (e) { console.error(e); this.show(this.screen === 'nueva' ? 'nueva' : 'inicio', e.message || 'No se ha podido entrar.'); } this.busy = false; this.last = performance.now(); if (this.g) this.g.last = this.last; setTimeout(() => this.cover(false), 80); }
  play(slot) { this.full(); return this.wait('Entrando en la atmósfera…', async () => { const S = await this.open(slot); this.slot = slot; this.enter(new Solo(S, this.uid, this.name)); }); }
  create(name) { this.full(); return this.wait('Entrando en la atmósfera…', async () => { const used = new Set(this.list.map(l => l.slot)); let slot = 1; while (used.has(slot)) slot++; if (slot > this.slots) throw new Error('No te quedan huecos libres.'); this.slot = slot; this.version = 0; this.newName = null; this.enter(new Solo(newWorld(name, this.diff), this.uid, this.name)); this.save(); }); }
  join(code) {
    const id = code.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(id)) { this.show('amigos', 'El código son cuatro letras.'); return; } this.full(); return this.wait('Buscando el planeta…', async () => {
      const info = await this.api.isles(null, { a: 'join', room: id }), room = new Room(this.net, info); let guest = null; const late = new Promise((k, no) => setTimeout(() => no(new Error('Quien tiene la partida abierta no responde. Prueba otra vez.')), 25000)); guest = new Guest(room, this.uid, { end: m => this.ended(m) });
      this.tell('Entrando en la atmósfera…', 0.5); try { await Promise.race([guest.ready, late]); } catch (e) { guest.close(); throw e; } this.slot = 0; this.enter(guest, room, guest.roll.get(this.uid) || 1);
    });
  }
  enter(link, room = null, coat = 0) { this.stale = this.lost = false; this.savedAt = performance.now(); this.snd.start(); this.g = new Play({ stage: this.stage, box: this.box, link, snd: this.snd, touch: this.touch, god: this.god && link.host, room, shared: !!room, coat, onExit: () => this.leave(), onSave: () => this.save() }); this.g.onInvite = () => this.invite(); this.g.onFull = () => this.toggle(); this.box.focus({ preventScroll: true }); if (!this.touch) this.g.lock(); }
  // Where the browser does not give the whole screen (an iPhone), the game takes the whole window.
  toggle() { if (document.fullscreenElement) { this.want = true; document.exitFullscreen?.(); return; } if (this.box.classList.contains('max')) { this.box.classList.remove('max'); this.fulled(); return; } const wide = () => { this.box.classList.add('max'); this.fulled(); }; if (!this.box.requestFullscreen || FS.byBrowser()) wide(); else this.box.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (this.touch) screen.orientation?.lock?.('landscape').catch(() => {}); }, wide); }
  fulled() { const on = !!document.fullscreenElement || this.box.classList.contains('max'), b = this.box.querySelector('.mn-full'), t = on ? 'Salir de pantalla completa' : 'Pantalla completa'; b.classList.toggle('on', on); b.setAttribute('aria-label', t); b.lastElementChild.textContent = t; if (this.g?.paused) this.g.hud.pause(true); }
  what() { const S = this.g.S; return { name: S.name, n: S.n, faro: S.faro.l, diff: S.diff }; }
  about() { const g = this.g; if (g?.shared && g.link.host) g.room.post({ a: 'about', setup: this.what() }).catch(() => {}); }
  async invite() {
    const g = this.g; if (!g || g.room || this.opening) return; this.opening = true; try { const info = await this.api.isles(null, { a: 'create', setup: this.what() }); if (this.g !== g) return; const room = new Room(this.net, info); g.share(new Host(g.link, room, { roll: () => { if (g.hud.shown) g.hud.pause(true); }, gone: () => {} }), room); g.hud.pause(true); } catch (e) { g.hud.feed(e.message, 'bad'); } this.opening = false;
  }
  ended(m) { if (!this.g) return; this.leave(m); }
  // Out of the island, saved.
  async leave(err = '') {
    const g = this.g; if (!g || this.busy) return; const mine = g.link.host; this.busy = true; g.unlock(); this.tell('Guardando…', 0.6); this.cover(true); if (mine) await Promise.race([this.save(), new Promise(k => setTimeout(k, 6000))]); this.g = null; const S = mine ? JSON.parse(g.link.save()) : null; g.dispose(); g.link.close(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); this.slot = 0; await this.fetch(); if (this.dead) return; if (S) this.paint(S); else await this.backdrop(); this.snd.boss = false; this.snd.hush(false); this.snd.music('menu', true); this.busy = false; this.last = performance.now(); this.show('inicio', err); this.cover(false);
  }
  setActive(on) { if (this.active === on) return; this.active = on; this.last = performance.now(); this.snd.sleep(!on); if (!on && this.g) { this.g.close(); if (!this.g.paused) this.g.pause(true); this.save(); } if (on && this.g) this.g.last = this.last; }
  dispose() { this.dead = true; clearInterval(this.poll); for (const f of this.offs) f(); this.g?.dispose(); this.g?.link.close(); this.snd.dispose(); this.stage?.dispose(); this.root.innerHTML = ''; }
}
