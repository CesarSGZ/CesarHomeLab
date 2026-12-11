// DERIVA sound: procedural music and effects with the Web Audio API. No audio files.
// One soundtrack per era (TRACKS): each has its own key and mode, tempo, drum kit, bass, pad, arpeggio and a lead melody that
// enters when a wave heats up. The milestones (every 50 waves) play their own theme over the era's key (taiko, brass stabs,
// choir), and the big moments get stingers. Everything follows the tension: tempo, filters, drums and melody.
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
const SCALES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygdom: [0, 1, 4, 5, 7, 8, 10], hungarian: [0, 2, 3, 6, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11], locrian: [0, 1, 3, 5, 6, 8, 10],
};
// Drum patterns are 16 steps: x = hit, o = soft hit, . = rest. Bass: 0 root, 5 fifth, 8 octave, 3 third, . rest.
// lead: scale degrees (n = rest), 32 steps (two bars), played an octave and a half up during hot waves.
export const TRACKS = {
  lazaro: { name: 'La Lázaro', root: 45, scale: 'aeolian', prog: [0, 5, 3, 4], bpm: [94, 138], pad: 'triangle', cut: 900, bassType: 'saw', bell: 'glass', swing: 0.04,
    build: { k: 'x.........x.....', s: '................', h: '..o...o...o...o.', p: '................', b: '0..0..5.0..0..8.' },
    wave: { k: 'x...x...x...x...', s: '....x.......x...', h: 'oxoxoxoxoxoxoxox', p: '..........o.....', b: '0.0.0.8.0.0.5.0.' },
    arp: [0, 1, 2, 1, 0, 2, 3, 2], lead: [0, 'n', 2, 'n', 4, 'n', 3, 2, 'n', 'n', 0, 'n', 'n', 'n', 'n', 'n', 0, 'n', 2, 'n', 4, 'n', 5, 4, 'n', 3, 'n', 2, 'n', 'n', 'n', 'n'] },
  casco: { name: 'El casco cede', root: 38, scale: 'phrygian', prog: [0, 1, 0, 6], bpm: [100, 146], pad: 'sawtooth', cut: 520, bassType: 'square', perc: 'clang', swing: 0,
    build: { k: 'x.....x...x.....', s: '................', h: '..x...x...x...x.', p: '...o.......o....', b: '0.....0.0.1.....' },
    wave: { k: 'x..x..x...x..x..', s: '....x.......x...', h: 'xxxoxxxoxxxoxxxo', p: '..o...o...o...oo', b: '0.0.10..0.0.10..' },
    arp: [0, 2, 1, 3, 0, 2, 4, 3], lead: [0, 1, 0, 'n', 4, 'n', 3, 1, 0, 'n', 'n', 'n', 6, 'n', 0, 'n', 0, 1, 0, 'n', 4, 'n', 5, 4, 3, 'n', 1, 'n', 0, 'n', 'n', 'n'] },
  anillo: { name: 'El Anillo', root: 40, scale: 'dorian', prog: [0, 3, 6, 4], bpm: [106, 150], pad: 'sawtooth', cut: 1300, bassType: 'octave', perc: 'clap', swing: 0,
    build: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.', p: '................', b: '0.8.0.8.0.8.0.8.' },
    wave: { k: 'x...x...x...x...', s: '....x.......x...', h: 'oxoxoxoxoxoxoxox', p: '....x.......x..o', b: '0808080808080808' },
    arp: [0, 1, 2, 3, 4, 3, 2, 1], lead: [4, 'n', 4, 3, 2, 'n', 0, 'n', 1, 'n', 2, 'n', 'n', 'n', 'n', 'n', 4, 'n', 5, 4, 3, 'n', 2, 'n', 1, 2, 'n', 0, 'n', 'n', 'n', 'n'] },
  escarcha: { name: 'La Escarcha', root: 42, scale: 'aeolian', prog: [0, 5, 2, 6], bpm: [84, 118], pad: 'sine', cut: 2200, bassType: 'sub', bell: 'glass', perc: 'shaker', swing: 0.08, half: true,
    build: { k: 'x...............', s: '................', h: '....o.......o...', p: 'o.o.o.o.o.o.o.o.', b: '0...........5...' },
    wave: { k: 'x.........x.....', s: '........x.......', h: 'o.o.o.o.o.o.o.oo', p: 'oxoooxoooxoooxoo', b: '0.......0...5...' },
    arp: [4, 2, 0, 2, 4, 3, 1, 3], lead: [4, 'n', 'n', 3, 'n', 'n', 2, 'n', 'n', 'n', 0, 'n', 'n', 'n', 'n', 'n', 4, 'n', 'n', 5, 'n', 'n', 4, 'n', 3, 'n', 2, 'n', 'n', 'n', 'n', 'n'] },
  iglesia: { name: 'El Leviatán', root: 36, scale: 'harmonic', prog: [0, 5, 3, 4], bpm: [88, 126], pad: 'sawtooth', cut: 700, bassType: 'reese', choir: 0.7, perc: 'tom', swing: 0,
    build: { k: 'x.......x.......', s: '................', h: '................', p: '......o.......o.', b: '0.......0...4...' },
    wave: { k: 'x.....x...x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo', p: '..o...o.o.o...oo', b: '0..0..0.0..0..4.' },
    arp: [0, 2, 4, 2, 1, 3, 4, 3], lead: [0, 'n', 'n', 2, 3, 'n', 4, 'n', 'n', 6, 7, 'n', 6, 'n', 4, 'n', 3, 'n', 'n', 2, 0, 'n', 'n', 'n', 6, 'n', 4, 'n', 'n', 'n', 'n', 'n'] },
  eclipse: { name: 'El Eclipse', root: 34, scale: 'locrian', prog: [0, 1, 4, 5], bpm: [100, 140], pad: 'square', cut: 600, bassType: 'reese', perc: 'clang', swing: 0.06,
    build: { k: 'x.........x.....', s: '........x.......', h: '..o...o...o...o.', p: '.o.....o........', b: '0.....0...0.1...' },
    wave: { k: 'x.....x...x..x..', s: '....x.......x.x.', h: 'xoxoxxoxxoxoxxox', p: '..o....o..o....o', b: '0..0.0..0..1.0..' },
    arp: [0, 3, 1, 4, 2, 4, 1, 3], lead: [0, 'n', 1, 'n', 'n', 0, 'n', 4, 3, 'n', 'n', 'n', 1, 'n', 0, 'n', 0, 'n', 1, 'n', 'n', 3, 'n', 4, 5, 'n', 4, 'n', 1, 'n', 'n', 'n'] },
  abismo: { name: 'El Abismo', root: 43, scale: 'hungarian', prog: [0, 3, 4, 0], bpm: [112, 172], pad: 'sawtooth', cut: 800, bassType: 'reese', choir: 0.3, perc: 'shaker', swing: 0,
    build: { k: 'x.........x.....', s: '....x.......x...', h: 'o.o.o.o.o.o.o.o.', p: '................', b: '0.......0.....3.' },
    wave: { k: 'x.........x.....', s: '....x.......x...', h: 'xoxoxoxoxoxoxoxo', p: 'oooooooooooooooo', b: '0.0...3...0.5...' },
    arp: [0, 2, 3, 4, 3, 2, 0, 1], lead: [4, 'n', 3, 'n', 2, 'n', 3, 'n', 0, 'n', 'n', 'n', 'n', 'n', 'n', 'n', 4, 'n', 5, 'n', 6, 'n', 5, 4, 3, 'n', 2, 'n', 'n', 'n', 'n', 'n'] },
  coro: { name: 'El Coro', root: 38, scale: 'phrygdom', prog: [0, 1, 6, 5], bpm: [96, 130], pad: 'sawtooth', cut: 1000, bassType: 'saw', choir: 0.9, perc: 'tom', bell: 'fm', swing: 0,
    build: { k: 'x.......x.......', s: '................', h: '..o...o...o...o.', p: '......o.......oo', b: '0...0...5...0...' },
    wave: { k: 'x...x...x...x...', s: '....x.......x...', h: 'oxoxoxoxoxoxoxox', p: 'o..o..o.o..o..oo', b: '0.0.0.0.1.1.0.0.' },
    arp: [0, 1, 2, 4, 2, 1, 0, 3], lead: [0, 1, 2, 'n', 1, 0, 'n', 'n', 4, 'n', 3, 'n', 1, 'n', 'n', 'n', 0, 1, 2, 'n', 4, 5, 'n', 'n', 6, 'n', 5, 4, 1, 'n', 'n', 'n'] },
  masalla: { name: 'Más allá', root: 41, scale: 'lydian', prog: [0, 1, 0, 4], bpm: [90, 128], pad: 'sine', cut: 2400, bassType: 'sub', choir: 0.5, bell: 'fm', perc: 'clang', swing: 0.1, poly: true,
    build: { k: 'x.......x.......', s: '................', h: 'o..o..o..o..o..o', p: '..o.....o.....o.', b: '0.....5.....0...' },
    wave: { k: 'x..x..x...x..x..', s: '....x.......x...', h: 'oxooxooxooxooxoo', p: 'o..o..o..o..o..o', b: '0..5..0..5..3...' },
    arp: [0, 2, 4, 1, 3, 5, 2, 4], lead: [4, 'n', 'n', 6, 'n', 'n', 3, 'n', 'n', 5, 'n', 'n', 2, 'n', 'n', 'n', 4, 'n', 'n', 6, 'n', 'n', 7, 'n', 'n', 5, 'n', 'n', 4, 'n', 'n', 'n'] },
};
// The milestone theme: the era's key, but taiko, brass stabs, choir and a heartbeat.
const HITO = { bpm: [80, 92], pad: 'sawtooth', cut: 900, bassType: 'reese', choir: 1, perc: 'tom', half: true,
  wave: { k: 'x..x......x.....', s: '........x.......', h: '................', p: 'x.o.x.o.x.x.o.oo', b: '0..0......0.....' },
  stabs: 'x.....x...x.....', lead: [0, 'n', 'n', 'n', 2, 'n', 3, 'n', 4, 'n', 'n', 'n', 3, 'n', 2, 'n', 0, 'n', 'n', 'n', 6, 'n', 'n', 'n', 0, 'n', 'n', 'n', 'n', 'n', 'n', 'n'] };
// Which soundtrack a wave plays.
export const trackFor = n => (n < 25 ? 'lazaro' : n < 100 ? 'casco' : n < 200 ? 'anillo' : n < 300 ? 'escarcha' : n < 400 ? 'iglesia' : n < 500 ? 'eclipse' : n < 700 ? 'abismo' : n < 1000 ? 'coro' : 'masalla');

export class Sound {
  constructor() {
    this.ctx = null; this.tension = 0; this.lastShot = 0; this.track = TRACKS.lazaro; this.trackId = 'lazaro'; this.bossOn = false; this.bar = 0; this.chordIdx = 0;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('deriva:audio') || '{}'); } catch {}
    this.music = Number.isFinite(saved.music) ? saved.music : 0.5;
    this.sfx = Number.isFinite(saved.sfx) ? saved.sfx : 0.6;
  }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    // A gentle compressor on the master so stacked hits glue instead of clipping.
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.music * 0.5; this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfx * 0.6; this.sfxBus.connect(this.master);
    // Space: a feedback echo and a short reverb made from decaying noise.
    this.delay = ctx.createDelay(2); this.delay.delayTime.value = 0.42;
    const fb = this.fb = ctx.createGain(); fb.gain.value = 0.42; const wet = this.wet = ctx.createGain(); wet.gain.value = 0.45;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(wet); wet.connect(this.musicBus);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = noise;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2.6); }
    this.reverb = ctx.createConvolver(); this.reverb.buffer = ir; const rvGain = ctx.createGain(); rvGain.gain.value = 0.35; this.reverb.connect(rvGain); rvGain.connect(this.musicBus);
    // Pad: four voices (triad and octave), two detuned oscillators each, through a breathing low-pass; a formant "choir" copy.
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 800; this.filter.Q.value = 2; this.filter.connect(this.musicBus); this.filter.connect(this.reverb);
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain(); lfo.frequency.value = 0.05; lfoGain.gain.value = 250; lfo.connect(lfoGain); lfoGain.connect(this.filter.frequency); lfo.start();
    this.padIn = ctx.createGain(); this.padIn.gain.value = 1; this.padIn.connect(this.filter);
    this.choirGain = ctx.createGain(); this.choirGain.gain.value = 0;
    for (const [f, q] of [[730, 7], [1090, 9], [2440, 12]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; this.padIn.connect(bp); bp.connect(this.choirGain); }
    this.choirGain.connect(this.musicBus); this.choirGain.connect(this.reverb);
    this.voices = [0, 1, 2, 3].map(() => {
      const g = ctx.createGain(); g.gain.value = 0.05; g.connect(this.padIn);
      const oscs = [-7, 7].map(det => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(57); o.detune.value = det; o.connect(g); o.start(); return o; });
      return { g, oscs };
    });
    // Sub drone and wind, louder with tension.
    this.sub = ctx.createOscillator(); this.sub.type = 'sine'; this.sub.frequency.value = hz(33);
    this.subGain = ctx.createGain(); this.subGain.gain.value = 0.02; this.sub.connect(this.subGain); this.subGain.connect(this.musicBus); this.sub.start();
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    this.wind = ctx.createBiquadFilter(); this.wind.type = 'bandpass'; this.wind.frequency.value = 400; this.wind.Q.value = 0.8;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.004; wind.connect(this.wind); this.wind.connect(this.windGain); this.windGain.connect(this.musicBus); wind.start();
    this.arpFilter = ctx.createBiquadFilter(); this.arpFilter.type = 'lowpass'; this.arpFilter.frequency.value = 1400; this.arpFilter.Q.value = 4; this.arpFilter.connect(this.musicBus); this.arpFilter.connect(this.delay);
    this.drums = ctx.createGain(); this.drums.gain.value = 1; this.drums.connect(this.musicBus);
    this.leadBus = ctx.createGain(); this.leadBus.gain.value = 0.9; this.leadBus.connect(this.musicBus); this.leadBus.connect(this.delay); this.leadBus.connect(this.reverb);
    this.nextBell = ctx.currentTime + 4; this.step = 0; this.nextStep = ctx.currentTime + 0.2;
    this.applyTrack(this.trackId, true);
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 100);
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
  // The soundtrack for a wave (changes at the next bar, with a short riser) and whether a milestone boss is on.
  setWave(n) { const id = trackFor(n); if (id !== this.trackId && id !== this.pending) { this.pending = id; if (this.ctx) this.riser(); } }
  // A boss on the field: the boss theme takes over (at the next bar) until the wave ends; the engine turns it off then.
  setBoss(on) { if (on === this.bossOn) return; this.bossOn = on; this.bossBars = 0; if (this.ctx) { this.applyTrack(this.trackId); if (on) { this.stinger('hito'); this.riser(); } } }
  applyTrack(id, first = false) {
    const T = TRACKS[id] || TRACKS.lazaro, now = this.ctx.currentTime; this.trackId = id; this.track = T; this.pending = null;
    const P = this.bossOn ? HITO : T;
    for (const v of this.voices) for (const o of v.oscs) o.type = P.pad || T.pad;
    this.choirGain.gain.setTargetAtTime((P.choir ?? T.choir ?? 0) * 0.5, now, first ? 0.01 : 1.2);
  }
  chordNotes() {
    const T = this.track, sc = SCALES[T.scale], deg = T.prog[this.chordIdx % T.prog.length];
    const note = d => T.root + 12 + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    return [note(deg), note(deg + 2), note(deg + 4), note(deg + 7)];
  }
  scaleNote(d, oct = 0) { const T = this.track, sc = SCALES[T.scale]; return T.root + 12 * oct + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); }
  tick() {
    // The tension that counts is the one of the current bar (set at its first step), so the calm and the fight never mix.
    const ctx = this.ctx, now = ctx.currentTime, k = this.barK ?? this.tension, T = this.track, P = this.bossOn ? HITO : T;
    this.filter.frequency.setTargetAtTime((P.cut || T.cut) * (1 - 0.35 * k), now, 1.5);
    this.subGain.gain.setTargetAtTime(0.02 + 0.06 * k + (this.bossOn ? 0.05 : 0), now, 1);
    this.windGain.gain.setTargetAtTime(0.004 + 0.03 * k, now, 1.5);
    this.wind.frequency.setTargetAtTime(300 + Math.sin(now * 0.3) * 150, now, 1);
    this.arpFilter.frequency.setTargetAtTime(1100 + 2600 * k, now, 0.8);
    this.drums.gain.setTargetAtTime(1 + 0.6 * k + (this.bossOn ? 0.3 : 0), now, 0.6); // the fight is louder than the calm
    this.voices.forEach((v, i) => v.g.gain.setTargetAtTime((i === 3 ? 0.025 : 0.05) - 0.015 * k + (this.bossOn ? 0.01 : 0), now, 1));
    if (now > this.nextBell) { this.nextBell = now + 5 + Math.random() * 8; if (k < 0.5 && T.bell) this.bell(hz(this.scaleNote(Math.floor(Math.random() * 7) + 7, 2)), 0.03, T.bell); }
    const bpm = this.bossOn ? HITO.bpm[0] + (HITO.bpm[1] - HITO.bpm[0]) * k : T.bpm[0] + (T.bpm[1] - T.bpm[0]) * k, dur = 60 / bpm / 4;
    // The echo is a dotted eighth of THIS tempo (it used to stay on the calm tempo during a wave: the repeats fell off the beat and
    // sounded like the preparation music still playing underneath), and it is drier in a fight.
    this.delay.delayTime.setTargetAtTime(60 / bpm * 0.75, now, 0.08);
    this.fb.gain.setTargetAtTime(k > 0.15 || this.bossOn ? 0.22 : 0.42, now, 0.3); this.wet.gain.setTargetAtTime(k > 0.15 || this.bossOn ? 0.25 : 0.45, now, 0.3);
    if (this.nextStep < now - 0.5) this.nextStep = now + 0.05;
    while (this.nextStep < now + 0.25) {
      const swing = this.step % 2 ? (P.swing ?? T.swing ?? 0) * dur : 0;
      this.playStep(this.step, this.nextStep + swing, k); this.nextStep += dur; this.step++;
    }
  }
  playStep(i, t, k) {
    if (i % 16 === 0) this.barK = k = this.tension; else k = this.barK ?? k;
    const s = i % 16, T = this.track, hot = k > 0.15, boss = this.bossOn, P = boss ? HITO : T;
    if (s === 0) {
      this.bar++; if (boss) this.bossBars = (this.bossBars || 0) + 1;
      // The boss theme opens every four bars with a crash and a low brass swell.
      if (boss && this.bossBars % 4 === 1) { this.noiseHit(t, 0.09, 6000, 2.2, true); this.stab(t, this.chordNotes().map(n => hz(n - 24)), 0.07); }
      if (this.pending) this.applyTrack(this.pending);
      if (this.bar % (hot ? 1 : 2) === 0) { this.chordIdx++; const ch = this.chordNotes(); ch.forEach((n, j) => this.voices[j].oscs.forEach(o => o.frequency.setTargetAtTime(hz(n - (j === 3 ? 0 : 12)), t, 0.35))); }
    }
    const pat = boss ? HITO.wave : hot ? T.wave : T.build, at = (str, j = s) => str[j % str.length];
    const half = (P.half || T.half) && !hot;
    // Drums
    if (at(pat.k) === 'x') this.kick(t, (hot ? 0.22 + 0.06 * k : 0.13) * (boss ? 1.3 : 1));
    if (at(pat.s) === 'x') this.snare(t, 0.07 + 0.05 * k);
    const h = at(pat.h); if (h !== '.') this.hat(t, h === 'x' ? 0.02 : 0.011, hot && s % 8 === 6);
    const p = at(pat.p); if (p !== '.') this.perc(boss ? 'tom' : T.perc || 'clap', t, p === 'x' ? 1 : 0.55, s);
    // Bass
    const b = at(pat.b);
    if (b !== '.' && !(half && s % 4)) { const off = b === '5' ? 7 : b === '8' ? 12 : b === '3' ? 3 : b === '1' ? 1 : 0, root = this.chordNotes()[0] - 24; this.bass(t, hz(root + off), hot ? 0.09 : 0.07, hot ? 0.16 : 0.24, P.bassType || T.bassType); }
    // Arpeggio: eighths while building, sixteenths in a wave; three against four in «Más allá».
    if (!boss && (hot || s % 2 === 0)) {
      const notes = this.chordNotes(), idx = T.poly ? Math.floor(i / (hot ? 3 : 6)) : i >> (hot ? 0 : 1), n = notes[T.arp[idx % T.arp.length] % 4] + (T.arp[idx % T.arp.length] >= 4 ? 12 : 0) + 12 + (hot && k > 0.75 && s >= 12 ? 12 : 0);
      if (!T.poly || i % (hot ? 3 : 6) === 0) this.pluck(t, hz(n), hot ? 0.026 : 0.02);
    }
    // Lead melody: the hook of each era, when the wave heats up (and always against a milestone boss).
    const lead = boss ? HITO.lead : T.lead;
    if (lead && (boss || k > 0.35)) { const d = lead[i % lead.length]; if (d !== 'n') this.lead(t, hz(this.scaleNote(d, 2) + (boss ? -12 : 0)), (boss ? 0.05 : 0.035) * (0.7 + 0.5 * k), boss ? 0.5 : 0.28); }
    // Brass stabs on the milestone theme, and a taiko roll closing every other bar.
    if (boss && at(HITO.stabs) === 'x') this.stab(t, this.chordNotes().map(n => hz(n - 12)), 0.05);
    if (boss && this.bossBars % 2 === 0 && s >= 12) this.perc('tom', t, 0.6 + (s - 12) * 0.15, s);
  }
  // ---- Instruments ----
  kick(t, vol) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.32);
    const c = ctx.createBufferSource(), cf = ctx.createBiquadFilter(), cg = ctx.createGain(); c.buffer = this.noiseBuf; cf.type = 'highpass'; cf.frequency.value = 3000;
    cg.gain.setValueAtTime(vol * 0.15, t); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.015); c.connect(cf); cf.connect(cg); cg.connect(this.drums); c.start(t, Math.random()); c.stop(t + 0.02);
  }
  snare(t, vol) {
    const ctx = this.ctx, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.9;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(f); f.connect(g); g.connect(this.drums); g.connect(this.reverb); n.start(t, Math.random()); n.stop(t + 0.2);
    const o = ctx.createOscillator(), g2 = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    g2.gain.setValueAtTime(vol * 0.7, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g2); g2.connect(this.drums); o.start(t); o.stop(t + 0.12);
  }
  hat(t, vol, open = false) {
    const ctx = this.ctx, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), len = open ? 0.13 : 0.04;
    n.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 7500;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f); f.connect(g); g.connect(this.drums); n.start(t, Math.random()); n.stop(t + len + 0.02);
  }
  perc(kind, t, k, s) {
    const ctx = this.ctx;
    if (kind === 'clang') { // metallic FM hit
      const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(), f = 380 + (s % 4) * 40;
      c.frequency.value = f; m.frequency.value = f * 3.53; mg.gain.setValueAtTime(f * 6, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.25);
      g.gain.setValueAtTime(0.04 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(this.drums); g.connect(this.reverb);
      c.start(t); m.start(t); c.stop(t + 0.4); m.stop(t + 0.4);
    } else if (kind === 'tom') { // taiko / tom
      const o = ctx.createOscillator(), g = ctx.createGain(), f0 = [110, 82, 98, 73][s % 4];
      o.frequency.setValueAtTime(f0 * 1.6, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.08);
      g.gain.setValueAtTime(0.16 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g); g.connect(this.drums); g.connect(this.reverb); o.start(t); o.stop(t + 0.55);
      this.noiseHit(t, 0.04 * k, 900, 0.06);
    } else if (kind === 'shaker') { this.noiseHit(t, 0.012 * k, 6000, 0.05);
    } else { // clap: three quick bursts
      for (let j = 0; j < 3; j++) this.noiseHit(t + j * 0.011, 0.04 * k, 1500, 0.06 + j * 0.03, true);
    }
  }
  noiseHit(t, vol, freq, len, toVerb = false) {
    const ctx = this.ctx, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f); f.connect(g); g.connect(this.drums); if (toVerb) g.connect(this.reverb); n.start(t, Math.random()); n.stop(t + len + 0.02);
  }
  bass(t, freq, vol, len, type = 'saw') {
    const ctx = this.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain(), oscs = [];
    const add = (wave, fr, det = 0, gain = 1) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = wave; o.frequency.value = fr; o.detune.value = det; og.gain.value = gain; o.connect(og); og.connect(f); oscs.push(o); };
    if (type === 'reese') { add('sawtooth', freq, -14); add('sawtooth', freq, 14); add('sine', freq / 2, 0, 0.8); }
    else if (type === 'sub') { add('sine', freq, 0, 1.4); add('triangle', freq * 2, 0, 0.2); }
    else if (type === 'square') { add('square', freq, 0, 0.8); add('square', freq / 2, 0, 0.5); }
    else if (type === 'octave') { add('sawtooth', freq, 0); add('sawtooth', freq * 2, 5, 0.45); }
    else { add('sawtooth', freq); add('square', freq / 2, 0, 0.5); }
    f.type = 'lowpass'; f.Q.value = type === 'reese' ? 3 : 6; f.frequency.setValueAtTime(type === 'sub' ? 400 : 900 + 700 * this.tension, t); f.frequency.exponentialRampToValueAtTime(type === 'reese' ? 260 : 160, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    f.connect(g); g.connect(this.musicBus); for (const o of oscs) { o.start(t); o.stop(t + len + 0.05); }
  }
  pluck(t, freq, vol) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(this.arpFilter); o.start(t); o.stop(t + 0.25);
  }
  lead(t, freq, vol, len) {
    const ctx = this.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
    vib.frequency.value = 5.5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(freq * 0.012, t + len * 0.6);
    const oscs = [-9, 9].map(det => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = det; vib.connect(vg); vg.connect(o.frequency); o.connect(f); return o; });
    f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq * 2, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setTargetAtTime(vol * 0.7, t + 0.05, 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.15);
    f.connect(g); g.connect(this.leadBus); vib.start(t); for (const o of oscs) o.start(t); vib.stop(t + len + 0.2); for (const o of oscs) o.stop(t + len + 0.2);
  }
  stab(t, freqs, vol) {
    const ctx = this.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    for (const fr of freqs) for (const det of [-10, 10]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det; o.connect(f); o.start(t); o.stop(t + 0.55); }
    f.connect(g); g.connect(this.musicBus); g.connect(this.reverb);
  }
  bell(freq, vol, kind = 'glass') {
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * (kind === 'fm' ? 1.41 : 2.76);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    if (kind === 'fm') { g2.gain.value = freq * 2; o2.connect(g2); g2.connect(o.frequency); } else { g2.gain.value = 0.25; o2.connect(g2); g2.connect(g); }
    o.connect(g); g.connect(this.musicBus); g.connect(this.delay); g.connect(this.reverb);
    o.start(t); o2.start(t); o.stop(t + 4.2); o2.stop(t + 4.2);
  }
  // Before a new era's soundtrack: a filtered noise sweep up.
  riser() {
    const ctx = this.ctx, t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this.noiseBuf; n.loop = true; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + 2.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 2); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    n.connect(f); f.connect(g); g.connect(this.musicBus); g.connect(this.reverb); n.start(t); n.stop(t + 2.5);
  }
  // Big moments: a milestone boss arrives, it falls, a new era starts.
  stinger(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.02, ch = this.chordNotes();
    if (kind === 'hito') { this.perc('tom', t, 1.4, 1); this.perc('tom', t + 0.25, 1.4, 3); this.stab(t, ch.map(n => hz(n - 24)), 0.09); this.stab(t + 0.5, ch.map(n => hz(n - 12)), 0.08); this.kick(t, 0.35); }
    else if (kind === 'victory') { ch.concat(ch.map(n => n + 12)).forEach((n, i) => this.lead(t + i * 0.09, hz(n + 12), 0.04, 0.35)); this.stab(t + 0.75, ch.map(n => hz(n)), 0.07); }
    else if (kind === 'era') { this.bell(hz(ch[0] + 12), 0.06, 'fm'); this.stab(t, ch.map(n => hz(n - 12)), 0.06); }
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
  // The sky: a click on empty space, a rock that shatters, a crystal, a ship that boosts, thunder in the ion storm, the jump.
  space(kind) {
    if (!this.ctx || this.ctx.currentTime - (this.lastSpace || 0) < 0.06) return; this.lastSpace = this.ctx.currentTime;
    if (kind === 'sky') { this.bell(880 + Math.random() * 440, 0.025); }
    else if (kind === 'rock') { this.noise(0.5, 0.12, 400, 0.8); this.blip(120, 0.3, 0.05, 'sine', 0.5); }
    else if (kind === 'chime') { this.bell(1320 + Math.random() * 600, 0.04); }
    else if (kind === 'ship') { this.blip(200, 0.6, 0.04, 'sawtooth', 3); }
    else if (kind === 'thunder') { this.noise(1.2, 0.05, 160, 0.5); }
    else if (kind === 'warp') { this.riser(); setTimeout(() => this.boom(), 1400); }
  }
  boss() { if (!this.ctx) return; this.blip(55, 2.5, 0.2, 'sawtooth', 0.8); this.bell(hz(57), 0.06); }
  drill() { this.blip(140 + Math.random() * 40, 0.12, 0.03, 'sawtooth', 1.2); }
}
