// ÚLTIMA SEÑAL with friends. The island lives in the page of whoever opened it (Host): it runs the rules for everybody and tells the others what
// happened, where the creatures are and what has changed. The others (Guest) keep a copy that only changes with what they are told, and send what
// they want to do. Both look like Solo (link.js) to the rest of the game.
import { Solo } from './link.js';
import { Sim } from './sim.js';
import { Island } from './island.js';
import { Base } from './base.js';
import { DAY, WEAPONS, COATS, clamp } from '../marea-model.js';
import { Line } from '../lines.js';

export const BEAT = 0.1, MAXP = 8;
// What only its owner needs to hear.
const OWN = new Set(['got', 'no', 'full', 'dump', 'made', 'ate', 'found', 'ow', 'second', 'level']);
const POS = new Set(['x', 'y', 'z', 'yaw', 'pitch', 'act', 'inm', 'dashT', 'dodge', 'hitT', 'uid']), LIVE = new Set(['cd', 'tg', 'ramp', 'pop', 'jam', 'jamT', 'shT', 'fuel']), SKIP = new Set(['pieces', 'gone', 'ps', 't', 'played']);
const now = () => performance.now(), r2 = v => Math.round(v * 100) / 100, bare = (k, v) => (LIVE.has(k) ? undefined : typeof v === 'number' && !Number.isInteger(v) ? r2(v) : v);
const sig = p => `${Math.round(p.hp)},${p.l || 0},${p.k || 0},${p.off > 0 ? 1 : 0},${p.cold ? 1 : 0},${p.sh === undefined ? '' : Math.round(p.sh / 15)}`;
// How somebody is seen from outside.
const face = (p, c) => { const a = p.arms[p.w], w = a && WEAPONS[a.id]; return { uid: p.uid, name: p.name, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, act: p.act, dead: p.dead, c, col: COATS[c % 8], w: a?.id || null, tool: p.tool, gun: !!w && w.kind !== 'melee', hp: p.hp, mhp: p.mhp, lv: p.lv }; };

export class Host extends Solo {
  // solo: the game that was being played alone. hooks: gone(message), roll(people).
  constructor(solo, room, hooks = {}) {
    super(solo); this.room = room; this.hooks = hooks; this.lines = new Map(); this.coat = new Map([[this.uid, 0]]); this.said = { S: new Map(), p: new Map(), q: new Map(), n: new Map() }; this.q = []; this.beat = 0; this.n = 0; room.every = 3000;
    room.on.msg = (from, b) => { let l = this.lines.get(from); if (b.hi || (b.rtc && !l)) { this.open(from); l = this.lines.get(from); } if (!l) return; if (b.rtc) l.letter(b.rtc); if (b.m) { l.last = now(); if (!l.up) l.relay = true; for (const m of b.m) this.hear(from, m); } };
    room.on.gone = m => hooks.gone?.(m); room.hand(); this.awake();
  }
  // A page that is not in front stops drawing; the island cannot stop with friends inside, so a clock of its own keeps it going.
  awake() { if (typeof Worker === 'undefined' || typeof document === 'undefined') return; try { this.clock = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); let last = now(); this.clock.onmessage = () => { const t = now(), dt = Math.min(0.3, (t - last) / 1000); last = t; if (document.hidden) { this.step(dt); this.missed = true; } }; } catch { /* then it waits while it is hidden */ } }
  open(uid) { if (uid === this.uid) return; this.lines.get(uid)?.close(); const l = new Line(this.room, uid, true, (u, m) => this.hear(u, m)); l.gone = true; this.lines.set(uid, l); }
  name(uid) { return this.room.room.setup.people.find(p => p.uid === uid)?.name || 'Superviviente'; }
  hear(uid, m) {
    const l = this.lines.get(uid); if (!l) return; l.last = now(); if (m.bye) { this.drop(uid); return; }
    if (l.gone || m.lost) { if (!this.room.room.setup.people.some(p => p.uid === uid)) return; if (l.gone && this.sim.on.size >= MAXP) { l.send({ end: 'La base está llena.' }); return; } if (l.gone) { l.gone = false; if (!this.coat.has(uid)) { const used = new Set(this.coat.values()); let c = 1; while (used.has(c)) c++; this.coat.set(uid, c); } this.sim.join(uid, this.name(uid)); this.hooks.roll?.(this.people()); } this.whole(l, uid); }
    const c = m.c; if (!c) return; l.n = (l.n || 0) + 1; if (l.n > 60) return; try { this.sim.apply(uid, c); } catch (e) { console.error(e); }
  }
  roll() { return [...this.sim.on].map(u => [u, this.S.ps[u].name, this.coat.get(u) || 0]); }
  // Everything there is, for whoever arrives or got lost.
  whole(l, uid) { this.sim.sum(); l.send({ S: JSON.stringify(this.S, bare), d: this.sim.drops, r: this.roll(), me: uid }); }
  drop(uid) { const l = this.lines.get(uid); if (!l || l.gone) return; l.gone = true; this.coat.delete(uid); this.sim.leave(uid); this.hooks.roll?.(this.people()); }
  kick(uid) { const l = this.lines.get(uid); l?.send({ end: 'Quien abrió la partida te ha sacado.' }); this.drop(uid); this.lines.delete(uid); setTimeout(() => l?.close(), 500); this.room.post({ a: 'kick', uid }).catch(() => {}); }
  step(dt) { const ev = super.step(dt); if (ev.length) this.q.push(...ev); if ((this.beat += dt) >= BEAT) { this.beat %= BEAT; this.cast(); } return ev; }
  people() { const o = []; for (const u of this.sim.on) if (u !== this.uid) o.push(face(this.S.ps[u], this.coat.get(u) || 0)); return o; }
  // What has changed since the last time it was told. Pieces with their number; what is null is no longer there.
  news() {
    const S = this.S, D = this.said, o = {}, put = (m, k, v, f) => { if (m.get(k) !== v) { m.set(k, v); f(); } };
    for (const k in S) if (!SKIP.has(k)) { const t = JSON.stringify(S[k], bare); put(D.S, k, t, () => { (o.s = o.s || {})[k] = S[k]; }); }
    for (const p of this.sim.people) { const c = this.coat.get(p.uid) || 0; for (const k in p) if (!POS.has(k)) { const v = k === 'hp' || k === 'food' || k === 'dead' ? Math.ceil(p[k] * 10) / 10 : k === 'xp' ? Math.round(p[k]) : p[k]; put(D.p, `${p.uid}|${k}`, JSON.stringify(v, bare) ?? '0', () => { const q = ((o.p = o.p || {})[c] = o.p[c] || {}); q[k] = v ?? 0; if (k === 'warp') { q.x = r2(p.x); q.y = r2(p.y); q.z = r2(p.z); } }); } }
    const was = D.q, seen = this.seen === 1 ? 2 : 1; this.seen = seen; for (const p of S.pieces) { const e = was.get(p.id), g = sig(p); if (!e || e[0] !== g) (o.q = o.q || []).push(p); if (e) { e[0] = g; e[1] = seen; } else was.set(p.id, [g, seen]); } if (was.size > S.pieces.length) for (const [id, e] of was) if (e[1] !== seen) { was.delete(id); (o.x = o.x || []).push(id); }
    for (const i in S.gone) if (!D.n.has(i)) { D.n.set(i, 1); (o.n = o.n || []).push(+i); } if (this.n % 10 === 0) for (const i of D.n.keys()) if (!S.gone[i]) { D.n.delete(i); (o.b = o.b || []).push(+i); } return o;
  }
  cast() {
    const t = now(), S = this.S, live = []; this.n++; for (const [u, l] of this.lines) { l.n = 0; l.flush(t); if (l.gone) continue; if (t - l.last > (l.relay ? 25000 : 14000)) { this.drop(u); continue; } live.push([u, l]); }
    this.room.every = [...this.lines.values()].some(l => l.relay && !l.up && !l.gone) ? 1000 : [...this.lines.values()].some(l => !l.up && !l.gone) ? 1200 : 3000; const q = this.q; this.q = []; if (!live.length) return; const sail = q.some(e => e[0] === 'sail'); if (sail) { this.said = { S: new Map(), p: new Map(), q: new Map(), n: new Map() }; }
    const w = this.news(), snap = this.sim.snap(), pos = [...this.sim.on].map(u => { const p = S.ps[u]; return [this.coat.get(u) || 0, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pitch), p.act]; }), N = this.night(), roll = q.some(e => e[0] === 'in' || e[0] === 'out') ? this.roll() : undefined;
    for (const [u, l] of live) { if (sail) this.whole(l, u); const e = q.filter(v => !OWN.has(v[0]) || v[1] === u), m = { t: [r2(S.t), r2(S.played), ...N] }; if (e.length) m.e = JSON.parse(JSON.stringify(e, bare)); if (roll) m.r = roll; if (!sail && Object.keys(w).length) m.w = JSON.parse(JSON.stringify(w, bare)); const slow = l.relay && !l.up, full = (l.ch?.bufferedAmount || 0) > 300000; if (!full && (!slow || this.n % 5 === 0)) { m.m = snap; m.o = pos; } if (slow) for (const x of l.out) { delete x.m; } l.send(m); }
  }
  night() { return [this.left, this.total]; }
  close() { this.clock?.terminate(); for (const l of this.lines.values()) { l.send({ end: 'Quien abrió la partida se ha ido.' }); setTimeout(() => l.close(), 500); } this.room.post({ a: 'end' }).catch(() => {}); this.room.close(false); }
}

export class Guest {
  // hooks: end(message), roll(people). ready: a promise that says the island has arrived.
  constructor(room, uid, hooks = {}) {
    this.room = room; this.uid = uid; this.hooks = hooks; this.q = []; this.roll = new Map(); this.byC = new Map(); this.drops = []; this.left = this.total = 0; this.heard = now(); this.last = 0; this.mvT = 0; this.span = BEAT; this.snapAt = 0; this.ready = new Promise((ok, no) => { this.ok = ok; this.no = no; }); this.ready.catch(() => {}); room.every = 1000; this.dial();
    room.on.msg = (from, b) => { if (from !== room.room.host) return; if (b.rtc) { if (this.line.pc?.remoteDescription) this.dial(); this.line.letter(b.rtc); } if (b.m) { this.line.last = now(); if (!this.line.up) this.line.relay = true; for (const m of b.m) this.hear(m); } }; room.on.gone = m => this.end(m || 'La base se ha cerrado.'); room.on.room = r => { if (r.state === 'done') this.end('Quien abrió la partida se ha ido.'); };
    room.say(room.room.host, { hi: 1 }); this.line.send({ lost: 1 }); room.hand(); if (typeof setInterval === 'function') this.pulse = setInterval(() => { this.line.flush(); if (!this.S || now() - this.last > 1500) { this.last = now(); this.line.send({ b: 1 }); } if (now() - this.heard > 30000) this.end('Se ha perdido la conexión con la partida.'); }, 1000);
  }
  dial() { const out = this.line?.out || []; this.line?.close(); this.line = new Line(this.room, this.room.room.host, false, (u, m) => this.hear(m)); this.line.out = out; }
  get me() { return this.S.ps[this.uid]; } get host() { return false; } get dayLen() { return DAY * (this.S.relics.includes('reloj') ? 1.25 : 1); }
  end(m) { if (this.over) return; this.over = true; clearInterval(this.pulse); this.no(new Error(m)); this.hooks.end?.(m); }
  hear(m) {
    this.heard = now(); if (m.end) { this.end(typeof m.end === 'string' ? m.end : 'La base se ha cerrado.'); return; }
    if (m.S) { const S = JSON.parse(m.S), first = !this.S; if (!this.isle || this.S?.seed !== S.seed) this.isle = new Island(S.seed); this.base = new Base(this.isle).load(S.pieces); S.pieces = this.base.list; this.S = S; this.drops = m.d; this.names(m.r); if (first) this.ok(this); else this.q.push(['whole']); return; }
    if (!this.S) return; if (m.r) this.names(m.r); if (m.w) this.change(m.w); if (m.t) { const [t, played, left, total] = m.t; this.S.t = t; this.S.played = played; this.left = left; this.total = total; }
    if (m.o) for (const [c, x, y, z, yaw, pitch, act] of m.o) { const u = this.byC.get(c), p = this.S.ps[u]; if (p && u !== this.uid) { p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.pitch = pitch; p.act = act; } }
    if (m.m) { const t = now(); if (this.snapAt) this.span += (clamp((t - this.snapAt) / 1000, 0.06, 0.7) - this.span) * 0.2; this.snapAt = t; this.snap = m.m; this.isNew = true; }
    if (m.e) for (const e of m.e) { if (e[0] === 'drop') this.drops.push(e[1]); else if (e[0] === 'undrop') this.drops = this.drops.filter(d => d.id !== e[1]); this.q.push(e); } if (this.q.length > 700) { this.q = this.q.slice(-150); this.q.push(['whole']); }
  }
  names(r) { this.byC.clear(); this.roll.clear(); for (const [u, name, c] of r) { this.byC.set(c, u); this.roll.set(u, c); const p = this.S.ps[u] || (this.S.ps[u] = { uid: u, name, arms: [], perks: {}, gifts: {}, bag: {}, items: {}, buffs: {}, b: {}, hp: 100, mhp: 100, lv: 1, w: -1, tool: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, act: 0, dead: 0 }); p.name = name; } this.hooks.roll?.(this.people()); }
  change(w) {
    const S = this.S, B = this.base; if (w.s) Object.assign(S, w.s); if (w.p) for (const c in w.p) { const p = S.ps[this.byC.get(+c)]; if (p) Object.assign(p, w.p[c]); } let made = false;
    if (w.x) for (const id of w.x) { const p = B.ids.get(id); if (p) { B.remove(p); made = true; } } if (w.q) for (const q of w.q) { const p = B.ids.get(q.id); if (!p) { B.add(q); made = true; } else { if (p.k !== q.k || p.l !== q.l || !p.cold !== !q.cold) made = true; if (!q.off) delete p.off; if (!q.cold) delete p.cold; Object.assign(p, q); } }
    if (w.n) for (const i of w.n) S.gone[i] = 1; if (w.b) for (const i of w.b) delete S.gone[i]; if (made) this.q.push(['rebuilt']); if (w.b) this.q.push(['grown']);
  }
  // What one does with one's own things is seen at once; the host has the last word.
  send(c) {
    const p = this.me; if (c.k === 'mv') { p.x = c.v[0]; p.y = c.v[1]; p.z = c.v[2]; const t = now(); if (t - this.mvT < 90) return; this.mvT = t; if (this.line.relay && !this.line.up) this.line.out = this.line.out.filter(m => m.c?.k !== 'mv'); } else if (c.k === 'load') p.items[c.a] = Math.max(0, (p.items[c.a] || 0) - c.n); else if (c.k === 'w') p.w = c.i;
    this.last = now(); this.line.send({ c });
  }
  step(dt) { if (now() - this.last > 1500) { this.last = now(); this.line.send({ b: 1 }); } this.line.flush(); if (this.line.up) this.room.every = 15000; else if (this.line.relay) this.room.every = 1000; this.S.t += dt; this.S.played += dt; this.fresh = !!this.isNew; this.isNew = false; const q = this.q; this.q = []; return q; }
  people() { const o = []; for (const [u, c] of this.roll) if (u !== this.uid && this.S.ps[u]) o.push(face(this.S.ps[u], c)); return o; }
  save() { return null; }
  close() { clearInterval(this.pulse); this.over = true; this.line.send({ bye: 1 }); setTimeout(() => this.line.close(), 500); this.room.close(true); }
}
export { Sim };
