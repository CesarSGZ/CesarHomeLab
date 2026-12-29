// ANIQUILACIÓN PLANETARIA: how several people play the same game. Everybody runs the simulation (deriva-orbital.js); only orders travel. The one who made the
// room is the host: collects the orders, closes a «frame» every 0.2 s and sends it to all, and nobody moves on without its frame. Browsers talk to
// each other directly (WebRTC); the server only hands over their letters. If two cannot reach each other, their frames go through the
// server in bundles of a second: slower to answer, same game.
//   Solo      the same, without anybody else
//   Host      closes frames; every CHECK frames sends a number that says how its game is, and the whole game to whoever got lost or comes back
//   Guest     plays the frames it gets, asks for the whole game when its number is not the host's
import * as O from '../deriva-orbital.js';
import { Room, Line } from '../lines.js';
export { Room };

export const FRAME_SECS = O.TICK * O.FRAME_TICKS, CHECK = 25;
export class Solo {
  constructor() { this.mine = []; this.n = 0; this.acc = 0; this.speed = 1; }
  send(c) { this.mine.push(c); }
  // The frames ready to be played now.
  pull(real, S) { if (this.paused) return []; this.acc = Math.min(this.acc + real * this.speed, FRAME_SECS * 6); const out = []; while (this.acc >= FRAME_SECS) { this.acc -= FRAME_SECS; out.push(this.mine.map(c => [this.side, c])); this.mine = []; } return out; }
  after() {} close() {}
}
export class Host extends Solo {
  constructor(room, sides, hooks) {
    super(); this.room = room; this.hooks = hooks; this.lines = new Map(); this.sides = sides; this.pool = []; this.gone = new Map(); room.every = 3000;
    room.on.msg = (from, b) => { const l = this.lines.get(from); if (!l) return; if (b.rtc) l.letter(b.rtc); if (b.hi) { this.open(from); } if (b.m) { l.last = performance.now(); if (!l.up) l.relay = true; for (const m of b.m) this.hear(from, m); } };
    for (const [uid] of sides) if (uid !== room.me) this.open(uid);
    room.hand();
  }
  open(uid) { this.lines.get(uid)?.close(); this.lines.set(uid, new Line(this.room, uid, true, (u, m) => this.hear(u, m))); }
  hear(uid, m) { const s = this.sides.get(uid), l = this.lines.get(uid); if (s === undefined) return; if (m.c && this.pool.length < 400) this.pool.push([s, m.c]); if (m.t !== undefined) this.hooks.text?.(s, m.t); if (m.lost) l.sync = true; if (this.gone.has(uid) && !m.bye) { this.gone.delete(uid); this.pool.push([s, { k: 'bot', v: null }]); this.hooks.back?.(s); l.sync = true; } if (m.bye) this.drop(uid); }
  text(t) { for (const l of this.lines.values()) l.send({ x: [this.side, t] }); }
  passText(s, t) { for (const [uid, l] of this.lines) if (this.sides.get(uid) !== s) l.send({ x: [s, t] }); }
  drop(uid) { if (this.gone.has(uid)) return; this.gone.set(uid, 1); const s = this.sides.get(uid); this.pool.push([s, { k: 'bot', v: 1 }]); this.hooks.left?.(s); }
  pull(real, S) {
    const now = performance.now(), out = []; this.acc = Math.min(this.acc + real, FRAME_SECS * 15); this.room.every = [...this.lines].some(([u, l]) => !l.up && !this.gone.has(u)) ? 1000 : 5000;
    while (this.acc >= FRAME_SECS) { this.acc -= FRAME_SECS; const f = [...this.pool, ...this.mine.map(c => [this.side, c])]; this.pool = []; this.mine = []; this.n++; for (const [uid, l] of this.lines) if (!this.gone.has(uid)) l.send({ f: this.n, c: f }); out.push(f); }
    for (const [uid, l] of this.lines) { l.flush(now); if (!this.gone.has(uid) && now - l.last > (l.relay ? 20000 : 12000)) this.drop(uid); } return out;
  }
  // After playing a frame (its number is in the game's own clock: some may be handed out and not played yet): the check, and the whole game to whoever needs it.
  after(S) {
    const n = S.t / O.FRAME_TICKS; if (n % CHECK === 0) { const h = O.check(S); for (const [uid, l] of this.lines) if (!this.gone.has(uid)) l.send({ h: [n, h] }); }
    if (n === this.n) for (const l of this.lines.values()) if (l.sync) { l.sync = false; l.out = l.out.filter(m => !(m.f <= n) && !m.S); l.send({ S: O.pack(S), n }); }
  }
  close() { for (const l of this.lines.values()) { l.send({ end: 1 }); setTimeout(() => l.close(), 400); } this.room.post({ a: 'end' }).catch(() => {}); this.room.close(false); }
}
export class Guest extends Solo {
  constructor(room, hooks, fresh = false) {
    super(); this.room = room; this.hooks = hooks; this.frames = new Map(); this.at = 0; this.sums = new Map(); this.lastBeat = 0; this.heard = performance.now(); room.every = 1000; this.line = new Line(room, room.room.host, false, (u, m) => this.hear(m));
    room.on.msg = (from, b) => { if (from !== room.room.host) return; if (b.rtc) { if (this.line.pc?.remoteDescription) { this.line.close(); this.line = new Line(room, from, false, (u, m) => this.hear(m)); } this.line.letter(b.rtc); } if (b.m) { this.line.last = performance.now(); if (!this.line.up) this.line.relay = true; for (const m of b.m) this.hear(m); } }; room.on.gone = () => this.hooks.end?.(); room.on.room = r => { if (r.state === 'done') this.hooks.end?.(); };
    this.fresh = fresh; if (fresh) { room.say(room.room.host, { hi: 1 }); this.line.send({ lost: 1 }); this.waiting = true; }
    room.hand();
  }
  hear(m) { this.heard = performance.now(); if (m.f) this.frames.set(m.f, m.c); if (m.h) this.sums.set(m.h[0], m.h[1]); if (m.x) this.hooks.text?.(m.x[0], m.x[1]); if (m.S && (this.waiting || m.n > this.at)) { this.at = m.n; for (const l of [this.frames, this.sums]) for (const n of l.keys()) if (n <= m.n) l.delete(n); this.waiting = false; this.synced = true; this.hooks.sync?.(O.unpack(m.S)); } if (m.end) this.hooks.end?.(); }
  send(c) { this.line.send({ c }); }
  text(t) { this.line.send({ t }); }
  pull(real) {
    const now = performance.now(), out = []; this.line.flush(now); if (this.line.up && this.room.every < 15000) this.room.every = 15000; if (!this.line.up && this.line.relay) this.room.every = 1000; if (now - this.lastBeat > 4000) { this.lastBeat = now; this.line.send({ b: 1 }); } if (now - this.heard > 25000) { this.heard = now + 1e9; this.hooks.end?.(); return out; } if (this.waiting) return out;
    // At the pace of the clock, and a little faster when frames pile up.
    const ahead = this.frames.size; this.lag = now - (this.heard || now); this.acc = Math.min(this.acc + real * (ahead > 12 ? 4 : ahead > 4 ? 1.6 : ahead > 2 ? 1.12 : 1), Math.max(real * 4, FRAME_SECS * (ahead > 12 ? 8 : 2))); while (this.acc >= FRAME_SECS) { const f = this.frames.get(this.at + 1); if (!f) { this.acc = Math.min(this.acc, FRAME_SECS); break; } this.frames.delete(++this.at); this.acc -= FRAME_SECS; out.push(f); } return out;
  }
  after(S) { const n = S.t / O.FRAME_TICKS, h = this.sums.get(n); if (h === undefined || this.waiting) return; this.sums.delete(n); if (O.check(S) !== h) { this.waiting = true; this.drift = (this.drift || 0) + 1; this.line.send({ lost: 1 }); } }
  close() { this.line.send({ bye: 1 }); setTimeout(() => this.line.close(), 400); this.room.close(true); }
}
