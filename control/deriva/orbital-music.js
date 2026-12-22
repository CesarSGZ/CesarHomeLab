// GUERRA ORBITAL: its own music. Slow and quiet: long chords that open and close like breathing, a low note under them, and now and then a few notes of
// a soft piano or a glass bell, with a lot of room around. When there is fighting it gets a little darker and a low heartbeat comes in; never drums, never haste.
const hz = n => 440 * 2 ** ((n - 69) / 12);
// Four chords each, as notes; every «place» lasts a few minutes and then moves on to the next.
const PLACES = [
  { bar: 11, ch: [[45, 52, 57, 60, 64, 71], [41, 48, 57, 60, 64, 67], [48, 55, 59, 64, 67, 71], [43, 50, 59, 62, 66, 69]], sc: [69, 71, 72, 74, 76, 79, 81, 83] },
  { bar: 12, ch: [[38, 50, 57, 62, 65, 69], [46, 53, 57, 62, 65, 69], [41, 53, 57, 60, 65, 72], [43, 50, 58, 62, 67, 69]], sc: [69, 70, 72, 74, 77, 79, 81, 84] },
  { bar: 13, ch: [[40, 52, 59, 62, 66, 71], [36, 52, 55, 59, 64, 71], [43, 50, 59, 62, 66, 69], [38, 50, 57, 61, 66, 69]], sc: [66, 69, 71, 74, 76, 78, 81, 83] },
];
export const CALM_NAMES = ['Marea lenta', 'Luz de hielo', 'Desde la órbita'];
export class Calm {
  constructor(ctx, bus) {
    this.ctx = ctx; const out = this.out = ctx.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(1.75, ctx.currentTime + 0.6, 1.6); out.connect(bus);
    // The room: five seconds of tail, darker as it goes.
    const n = Math.floor(ctx.sampleRate * 5), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, a = 0.55 * (1 - t) ** 1.2 + 0.03; y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * (1 - t) ** 2.6 * Math.min(1, i / 900); } } const rv = ctx.createConvolver(); rv.buffer = b; const wet = ctx.createGain(); wet.gain.value = 1.1; rv.connect(wet); wet.connect(out); this.room = rv; this.dry = ctx.createGain(); this.dry.gain.value = 0.62; this.dry.connect(out);
    this.next = ctx.currentTime + 0.4; this.i = 0; this.place = Math.floor(Math.random() * PLACES.length); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 900; this.tone.Q.value = 0.3; this.tone.connect(this.dry); this.tone.connect(rv); this.heat = 0;
  }
  // Called often; writes a whole chord ahead when the last one is about to end.
  tick(now, tension) { this.heat += (tension - this.heat) * 0.004; this.tone.frequency.setTargetAtTime(760 + 420 * Math.sin(now * 0.05) - 220 * this.heat, now, 2); if (this.next < now - 5) this.next = now + 0.2; if (this.next > now + 1.5) return; this.chord(Math.max(now + 0.05, this.next)); }
  chord(t) {
    const P = PLACES[this.place], c = P.ch[this.i % 4], L = P.bar, h = this.heat; c.slice(1).forEach((n, k) => this.pad(t + k * 0.35, n, L + 3.5, 0.034 - k * 0.0028, k)); this.low(t, c[0] - (c[0] > 43 ? 12 : 0), L + 1.5);
    // The piano: a short phrase that goes up or down the scale, not in every chord.
    if (this.i % 2 === 0 || Math.random() < 0.45) { let q = Math.floor(Math.random() * P.sc.length), at = t + 1.5 + Math.random() * 2; const many = 2 + Math.floor(Math.random() * 4); for (let k = 0; k < many && at < t + L - 0.5; k++) { this.key(at, P.sc[q], 0.055 + Math.random() * 0.03); q = Math.max(0, Math.min(P.sc.length - 1, q + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); at += [0.9, 1.35, 1.8, 2.7][Math.floor(Math.random() * 4)]; } }
    if (Math.random() < 0.4) this.glass(t + L * (0.35 + Math.random() * 0.4), P.sc[Math.floor(Math.random() * P.sc.length)] + 12);
    if (h > 0.4) for (let k = 0; k * 2.75 < L - 0.5; k++) { this.heart(t + k * 2.75, 0.1 * (h - 0.3)); this.heart(t + k * 2.75 + 0.42, 0.06 * (h - 0.3)); }
    this.next = t + L; if (++this.i % 16 === 0) this.place = (this.place + 1) % PLACES.length;
  }
  env(t, a, hold, r, v, to) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + hold); g.gain.linearRampToValueAtTime(0.0001, t + a + hold + r); for (const q of to) g.connect(q); return g; }
  pad(t, n, L, v, k) { const g = this.env(t, L * 0.36, L * 0.18, L * 0.46, v, [this.tone]), p = this.ctx.createStereoPanner?.(); if (p) { p.pan.value = (k % 2 ? 1 : -1) * (0.2 + k * 0.1); g.disconnect(); g.connect(p); p.connect(this.tone); } for (const d of [-5, 4]) { const o = this.ctx.createOscillator(); o.type = d < 0 ? 'sawtooth' : 'triangle'; o.frequency.value = hz(n); o.detune.setValueAtTime(d, t); o.detune.linearRampToValueAtTime(-d, t + L); o.connect(g); o.start(t); o.stop(t + L + 0.1); } }
  low(t, n, L) { const g = this.env(t, 2.6, L - 5.5, 2.9, 0.1, [this.dry]), o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n); o.connect(g); o.start(t); o.stop(t + L + 0.1); }
  key(t, n, v) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(380, t + 2.4); f.connect(this.dry); f.connect(this.room); [[1, 1], [2.001, 0.28], [3.004, 0.1]].forEach(([m, a]) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = hz(n) * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * a, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6 / Math.sqrt(m)); o.connect(g); g.connect(f); o.start(t); o.stop(t + 3.7); }); }
  glass(t, n) { [[1, 0.022], [2.76, 0.007]].forEach(([m, v]) => { const o = this.ctx.createOscillator(), g = this.env(t, 0.03, 0.02, 3.4, v, [this.room]); o.frequency.value = hz(n) * m; o.connect(g); o.start(t); o.stop(t + 3.6); }); }
  heart(t, v) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, v), t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + 0.75); }
  stop() { const t = this.ctx.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => this.out.disconnect(), 4000); }
}
