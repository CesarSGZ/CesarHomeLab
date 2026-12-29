// ANIQUILACIÓN PLANETARIA: its music, recorded by tools/orbital-music/compone.py. Each track is three layers that fit on top of each other (calma, alerta, guerra)
// and what is going on decides how much of each is heard, so a battle grows inside the same tune. Every file brings the end of its echo: the next turn starts under it.
import { Score, ORBITAL } from '../score.js';

export const FORM_BARS = 40, WORLD = { menu: 'menu', templado: 'verde', sabana: 'verde', selva: 'verde', luna: 'frio', hielo: 'frio', asteroide: 'frio', cristal: 'oro', desierto: 'oro', volcan: 'fuego', toxico: 'fuego' };
export const TRACKS = { menu: { name: 'Antes del despegue', bpm: 76, parts: [''] }, verde: { name: 'Mundo natal', bpm: 98 }, frio: { name: 'Cara oculta', bpm: 88 }, fuego: { name: 'Fragua', bpm: 104 }, oro: { name: 'Caravana de acero', bpm: 94 } };
const PARTS = ['calma', 'alerta', 'guerra'], ease = (v, a, b) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export const long = id => FORM_BARS * 240 / TRACKS[id].bpm, files = id => (TRACKS[id].parts || PARTS).map(p => p ? `${id}-${p}` : id);
// How loud each layer is with the heat (0 to 1).
export const levels = h => [1 - 0.45 * ease(h, 0.5, 0.9), ease(h, 0.16, 0.42) * (1 - 0.15 * ease(h, 0.6, 0.9)), ease(h, 0.45, 0.78)];

export class Orchestra {
  constructor(ctx, bus, first) { this.ctx = ctx; this.bus = bus; this.heat = 0; this.tapes = new Map(); this.out = ctx.createGain(); this.out.gain.value = 1.35; this.out.connect(bus); this.set(first); }
  get name() { return TRACKS[this.id].name; }
  load(f) { let p = this.tapes.get(f); if (!p) { p = fetch(new URL(`../../assets/deriva/music/${f}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => this.ctx.decodeAudioData(b)); p.catch(() => { this.tapes.delete(f); }); this.tapes.set(f, p); } return p; }
  // Another world, another track: the old one goes out under the new one. Looking at a planet for a moment does not change it.
  set(world, soon = false) { const id = WORLD[world] || 'frio'; if (id === this.id) { this.want = null; return; } if (soon || !this.id) this.play(id); else if (this.want !== id) { this.want = id; this.since = this.ctx.currentTime; } }
  play(id) {
    this.fade(2.6); this.id = id; this.want = null; const now = this.now = { id, on: [], bufs: [], t0: 0, turn: -1 }; for (const f of [...this.tapes.keys()]) if (!files(id).includes(f) && !/^(victoria|derrota)$/.test(f)) this.tapes.delete(f);
    files(id).forEach((f, i) => { const g = this.ctx.createGain(); g.gain.value = i ? 0 : 1; g.connect(this.out); now.on[i] = g; });
    // The calm layer first, to be heard as soon as possible; the others come in on its beat when they are ready.
    this.load(files(id)[0]).then(b => { if (this.now !== now) return; now.bufs[0] = b; files(id).slice(1).reduce((p, f, i) => p.then(() => this.now === now ? this.load(f) : null).then(q => { if (q && this.now === now) { now.bufs[i + 1] = q; this.join(now, i + 1); } }), Promise.resolve()).catch(() => {}); }).catch(() => { if (this.now === now) this.spare ||= new Score(this.ctx, this.bus, ORBITAL, id === 'menu' ? 'menu' : Object.keys(WORLD).find(k => WORLD[k] === id)); });
  }
  start(now, i, at, from = 0) { const s = this.ctx.createBufferSource(); s.buffer = now.bufs[i]; s.connect(now.on[i]); s.start(at, from); (now.src ||= []).push(s); s.onended = () => { now.src = now.src.filter(q => q !== s); }; }
  join(now, i) { if (now.turn < 0) return; const t = this.ctx.currentTime + 0.06, k = t - now.t0 - (now.turn - 1) * long(now.id); if (k >= long(now.id)) { this.start(now, i, Math.max(t, now.t0 + now.turn * long(now.id))); return; } this.start(now, i, k < 0 ? t - k : t, Math.max(0, k)); if (now.turn > 0 && now.t0 + now.turn * long(now.id) <= t) this.start(now, i, t, t - now.t0 - now.turn * long(now.id)); }
  fade(secs) { const o = this.now; if (!o) return; this.now = null; const t = this.ctx.currentTime; for (const g of o.on) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, secs / 3); } setTimeout(() => { for (const s of o.src || []) { try { s.stop(); } catch { /* it had ended */ } } for (const g of o.on) g.disconnect(); }, secs * 1600); }
  tick(t, tension) {
    if (this.spare) { this.spare.tick(t, tension); return; } if (this.rest && t < this.rest) return; if (this.rest) { this.rest = 0; this.play(this.id); }
    if (this.want && t - this.since > 6) this.play(this.want); this.heat += (tension - this.heat) * (tension > this.heat ? 0.04 : 0.006); const n = this.now; if (!n?.bufs[0]) return; const L = long(n.id);
    if (n.turn < 0) { n.t0 = t + 0.12; n.turn = 0; } while (n.t0 + n.turn * L < t + 1.5) { const at = Math.max(t + 0.02, n.t0 + n.turn * L); n.bufs.forEach((b, i) => b && this.start(n, i, at)); n.turn++; }
    if (n.on.length > 1) levels(this.heat).forEach((v, i) => n.on[i].gain.setTargetAtTime(v, t, 0.5));
  }
  finale(won) { if (this.spare) { this.spare.finale(won); return; } this.fade(1.2); this.heat = 0; this.rest = this.ctx.currentTime + (won ? 11 : 15); this.load(won ? 'victoria' : 'derrota').then(b => { if (!this.rest) return; const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.out); s.start(this.ctx.currentTime + 0.25); this.last = s; }).catch(() => {}); }
  stop() { this.fade(0.8); this.rest = 0; this.spare?.stop(); try { this.last?.stop(); } catch { /* it had ended */ } setTimeout(() => this.out.disconnect(), 2500); }
}
