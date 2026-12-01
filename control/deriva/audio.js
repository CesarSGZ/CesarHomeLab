// DERIVA sound: procedural music and small effects with the Web Audio API. No audio files.
// A step sequencer over a minor pad: a relaxed groove (bass, soft kick, plucked arpeggio) while you build,
// and a driving one during waves (four-on-the-floor kick, snare, sixteenth hats, rolling bass) that speeds up with the danger.
const CHORDS = [[45, 48, 52], [41, 45, 48], [38, 41, 45], [40, 44, 47]]; // Am, F, Dm, E (MIDI)
const BELLS = [69, 72, 74, 76, 79, 81];
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null; this.tension = 0; this.chord = 0; this.lastShot = 0;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('deriva:audio') || '{}'); } catch {}
    this.music = Number.isFinite(saved.music) ? saved.music : 0.5;
    this.sfx = Number.isFinite(saved.sfx) ? saved.sfx : 0.6;
  }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.music * 0.5; this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfx * 0.6; this.sfxBus.connect(this.master);
    // Echo for bells and booms.
    this.delay = ctx.createDelay(2); this.delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.45; const wet = ctx.createGain(); wet.gain.value = 0.5;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(wet); wet.connect(this.musicBus);
    // Pad: three voices, two detuned oscillators each, through a slowly breathing low-pass filter.
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 700; this.filter.Q.value = 2;
    this.filter.connect(this.musicBus);
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain(); lfo.frequency.value = 0.05; lfoGain.gain.value = 250; lfo.connect(lfoGain); lfoGain.connect(this.filter.frequency); lfo.start();
    this.voices = CHORDS[0].map(n => {
      const g = ctx.createGain(); g.gain.value = 0.07; g.connect(this.filter);
      const oscs = [-6, 6].map(det => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = det; o.connect(g); o.start(); return o; });
      return { g, oscs };
    });
    // Sub drone and wind, louder with tension.
    this.sub = ctx.createOscillator(); this.sub.type = 'sine'; this.sub.frequency.value = hz(33);
    this.subGain = ctx.createGain(); this.subGain.gain.value = 0.02; this.sub.connect(this.subGain); this.subGain.connect(this.musicBus); this.sub.start();
    const noise = ctx.createBufferSource(), buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf; noise.buffer = buf; noise.loop = true;
    this.wind = ctx.createBiquadFilter(); this.wind.type = 'bandpass'; this.wind.frequency.value = 400; this.wind.Q.value = 0.8;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.004;
    noise.connect(this.wind); this.wind.connect(this.windGain); this.windGain.connect(this.musicBus); noise.start();
    this.nextBell = ctx.currentTime + 4; this.step = 0; this.nextStep = ctx.currentTime + 0.2;
    // Drum and synth buses: a gentle low-pass on the arpeggio that opens up with the tension.
    this.arpFilter = ctx.createBiquadFilter(); this.arpFilter.type = 'lowpass'; this.arpFilter.frequency.value = 1400; this.arpFilter.Q.value = 4; this.arpFilter.connect(this.musicBus); this.arpFilter.connect(this.delay);
    this.drums = ctx.createGain(); this.drums.gain.value = 1; this.drums.connect(this.musicBus);
    this.timer = setInterval(() => this.tick(), 100);
  }
  setVolumes(music, sfx) {
    this.music = music; this.sfx = sfx;
    try { localStorage.setItem('deriva:audio', JSON.stringify({ music, sfx })); } catch {}
    if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime(music * 0.5, this.ctx.currentTime, 0.1);
    this.sfxBus.gain.setTargetAtTime(sfx * 0.6, this.ctx.currentTime, 0.1);
  }
  suspend(off) { if (!this.ctx) return; if (off) this.ctx.suspend?.(); else this.ctx.resume?.(); }
  setTension(v) { this.tension = Math.max(0, Math.min(1, v)); }
  tick() {
    const ctx = this.ctx, now = ctx.currentTime, k = this.tension;
    this.filter.frequency.setTargetAtTime(700 - 380 * k, now, 1.5);
    this.subGain.gain.setTargetAtTime(0.02 + 0.06 * k, now, 1);
    this.windGain.gain.setTargetAtTime(0.004 + 0.03 * k, now, 1.5);
    this.wind.frequency.setTargetAtTime(300 + Math.sin(now * 0.3) * 150, now, 1);
    this.arpFilter.frequency.setTargetAtTime(1200 + 2200 * k, now, 0.8);
    this.voices.forEach(v => v.g.gain.setTargetAtTime(0.055 - 0.02 * k, now, 1));
    if (now > this.nextBell) { this.nextBell = now + 6 + Math.random() * 9; if (k < 0.5) this.bell(hz(BELLS[Math.floor(Math.random() * BELLS.length)]), 0.03); }
    // Schedule the sequencer a little ahead so it never stutters.
    const bpm = 98 + 44 * k, dur = 60 / bpm / 4;
    if (this.nextStep < now - 0.5) this.nextStep = now + 0.05;
    while (this.nextStep < now + 0.25) { this.playStep(this.step, this.nextStep, k); this.nextStep += dur; this.step++; }
  }
  playStep(i, t, k) {
    const s = i % 16, wave = k > 0.15, barLen = wave ? 16 : 32;
    if (i % barLen === 0) {
      this.chord = (this.chord + 1) % CHORDS.length;
      CHORDS[this.chord].forEach((n, j) => this.voices[j].oscs.forEach(o => o.frequency.setTargetAtTime(hz(n), t, 0.4)));
    }
    const chord = CHORDS[this.chord], root = chord[0];
    // Drums
    if (wave ? s % 4 === 0 : s === 0 || s === 10) this.kick(t, wave ? 0.22 + 0.06 * k : 0.13);
    if (wave && (s === 4 || s === 12)) this.snare(t, 0.07 + 0.04 * k);
    if (wave ? true : s % 4 === 2) this.hat(t, wave ? (s % 2 ? 0.012 : 0.02) : 0.014, wave && s % 4 === 2);
    if (!wave && (s === 6 || s === 14) && Math.random() < 0.5) this.hat(t, 0.008);
    // Bass: syncopated while building, rolling eighths during a wave
    const bassHit = wave ? s % 2 === 0 : [0, 3, 6, 8, 11, 14].includes(s);
    if (bassHit) this.bass(t, hz(root - 12 + (wave && s % 8 === 6 ? 12 : 0)), wave ? 0.09 : 0.075, wave ? 0.16 : 0.22);
    // Arpeggio over the chord
    const pattern = [0, 1, 2, 1, 0, 2, 3, 2], notes = [...chord, chord[0] + 12];
    if (wave || s % 2 === 0) { const n = notes[pattern[(i >> (wave ? 0 : 1)) % pattern.length]] + 12 + (wave && k > 0.7 && s >= 12 ? 12 : 0); this.pluck(t, hz(n), wave ? 0.03 : 0.022); }
  }
  kick(t, vol) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.3);
  }
  snare(t, vol) {
    const ctx = this.ctx, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.9;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    n.connect(f); f.connect(g); g.connect(this.drums); n.start(t, Math.random()); n.stop(t + 0.18);
    const o = ctx.createOscillator(), g2 = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    g2.gain.setValueAtTime(vol * 0.7, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g2); g2.connect(this.drums); o.start(t); o.stop(t + 0.12);
  }
  hat(t, vol, open = false) {
    const ctx = this.ctx, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), len = open ? 0.12 : 0.04;
    n.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f); f.connect(g); g.connect(this.drums); n.start(t, Math.random()); n.stop(t + len + 0.02);
  }
  bass(t, freq, vol, len) {
    const ctx = this.ctx, o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq; o2.type = 'square'; o2.frequency.value = freq / 2;
    f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(900 + 600 * this.tension, t); f.frequency.exponentialRampToValueAtTime(160, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const g2 = ctx.createGain(); g2.gain.value = 0.5; o2.connect(g2); g2.connect(f);
    o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  }
  pluck(t, freq, vol) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(this.arpFilter); o.start(t); o.stop(t + 0.25);
  }
  bell(freq, vol) {
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 2.76;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    const g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(g);
    o.connect(g); g.connect(this.musicBus); g.connect(this.delay);
    o.start(t); o2.start(t); o.stop(t + 4.2); o2.stop(t + 4.2);
  }
  thump(t, vol) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.3);
  }
  // ---- Effects ----
  blip(freq, dur, vol, type = 'square', slide = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2400;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, freq = 1200, q = 0.7) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  shot() { if (!this.ctx || this.ctx.currentTime - this.lastShot < 0.05) return; this.lastShot = this.ctx.currentTime; this.blip(880 + Math.random() * 80, 0.06, 0.05, 'square', 0.5); }
  kill() { this.noise(0.12, 0.08, 2200, 1.5); this.blip(300, 0.1, 0.03, 'triangle', 0.4); }
  hit() { this.noise(0.05, 0.03, 3000, 2); }
  build() { this.blip(330, 0.12, 0.06, 'triangle', 2); setTimeout(() => this.blip(660, 0.12, 0.05, 'triangle', 1.5), 90); }
  boom() { this.noise(0.8, 0.25, 180, 0.6); this.blip(90, 0.6, 0.15, 'sine', 0.4); }
  alarm() { this.blip(520, 0.35, 0.06, 'sawtooth', 0.7); setTimeout(() => this.blip(520, 0.35, 0.06, 'sawtooth', 0.7), 450); }
  hurt() { this.blip(180, 0.15, 0.08, 'sawtooth', 0.5); }
  ui() { this.blip(1200, 0.04, 0.03, 'square', 1); }
  boss() { if (!this.ctx) return; this.blip(55, 2.5, 0.2, 'sawtooth', 0.8); this.bell(hz(57), 0.06); }
  drill() { this.blip(140 + Math.random() * 40, 0.12, 0.03, 'sawtooth', 1.2); }
}
