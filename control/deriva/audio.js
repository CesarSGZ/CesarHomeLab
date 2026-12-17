// DERIVA sound: the effects (Web Audio, no audio files) and the knobs of the music, that lives in music.js (songs and band).
// The engine tells it the wave (which song), the tension (preparing or fighting, and how hot it is) and whether there is a boss.
import { Music, SONGS, songsFor, trackFor, bossSongFor } from './music.js';
export { SONGS, songsFor, trackFor, bossSongFor };
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null; this.tension = 0; this.lastShot = 0; this.songId = 'neon'; this.bossSong = null; this.skips = 0;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('deriva:audio') || '{}'); } catch {}
    this.music = Number.isFinite(saved.music) ? saved.music : 0.5;
    this.sfx = Number.isFinite(saved.sfx) ? saved.sfx : 0.6;
  }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    // Phones play it at 32 kHz: a third less work, and no difference through their speaker.
    let ctx; try { ctx = new AC(globalThis.matchMedia?.('(pointer: coarse)').matches ? { sampleRate: 32000 } : {}); } catch { ctx = new AC(); } this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    // A gentle compressor on the master so stacked hits glue instead of clipping.
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    // And a limiter at the very end: with the music at full volume and a boss on, nothing crackles.
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    this.master.connect(comp); comp.connect(lim); const end = ctx.createGain(); end.gain.value = 0.88; lim.connect(end); end.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.music * 0.5; this.musicBus.connect(this.master);
    // The effects have their own compressor and go straight to the limiter: a massacre no longer squashes the music.
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfx * 0.6; const sc = ctx.createDynamicsCompressor(); sc.threshold.value = -20; sc.ratio.value = 6; sc.attack.value = 0.003; sc.release.value = 0.12; const trim = ctx.createGain(); trim.gain.value = 0.62; this.sfxBus.connect(sc); sc.connect(trim); trim.connect(lim); // trim: the compressor's own make-up gain
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = noise;
    this.band = new Music(ctx, this.musicBus, noise); this.band.use(this.bossSong || this.songId);
    this.nextStep = ctx.currentTime + 0.1;
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 60);
  }
  setVolumes(music, sfx) {
    this.music = music; this.sfx = sfx;
    try { localStorage.setItem('deriva:audio', JSON.stringify({ music, sfx })); } catch {}
    if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime(music * 0.5, this.ctx.currentTime, 0.1);
    this.sfxBus.gain.setTargetAtTime(sfx * 0.6, this.ctx.currentTime, 0.1);
  }
  // Everything fades to k of its volume (time stopped, the Silence); 1 brings it back.
  hush(k) { if (this.ctx) this.master.gain.setTargetAtTime(0.9 * k, this.ctx.currentTime, k < 1 ? 0.12 : 0.4); }
  suspend(off) { if (!this.ctx) return; if (off) this.ctx.suspend?.(); else this.ctx.resume?.(); }
  // 0: preparing. Over 0.15: fighting, and the more, the hotter (the engine raises it with what is going on).
  setTension(v) { this.tension = Math.max(0, Math.min(1, v)); }
  // Each wave plays a song of its era's list; «otra canción» in the pause menu skips to the next one.
  setWave(n) { this.wave = n; this.pickSong(); }
  skipSong() { this.skips++; if (this.bossSong) { const l = ['coloso', 'juicio', 'depredador', 'peregrino']; this.bossSong = l[(l.indexOf(this.bossSong) + 1) % l.length]; this.band?.queue(this.bossSong); } else this.pickSong(); return this.songName(); }
  pickSong() { const l = songsFor(this.wave), id = l[(Math.max(0, (this.wave || 1) - 1) + this.skips) % l.length]; if (id === this.songId && !this.band) return; this.songId = id; if (!this.bossSong) this.band?.queue(id); }
  songName() { return SONGS[this.bossSong || this.songId].name; }
  // A boss on the field: its theme takes over at the next bar until the wave ends; the engine turns it off then.
  setBoss(on, { wave = this.wave, solo = false } = {}) {
    const id = on ? bossSongFor(wave, solo) : null; if (Boolean(id) === Boolean(this.bossSong) && !solo) return; if (id === this.bossSong) return;
    this.bossSong = id; this.band?.queue(id || this.songId); if (on) this.stinger('hito');
  }
  tick() {
    const now = this.ctx.currentTime; if (this.ctx.state !== 'running') return;
    if (this.helmet) {
      if (this.nextStep <= now + 0.1) {
        const breath=Math.sin(now*0.143);
        for (const freq of [44,44.38+breath*0.21,65.41,87.7+breath*0.37,breath>0?130.81:123.47]) {
          const o = this.ctx.createOscillator(), gain = this.ctx.createGain();
          o.frequency.value = freq;
          gain.gain.setValueAtTime(0,now);
          gain.gain.linearRampToValueAtTime(freq>120?0.014:0.046,now+1.5);
          gain.gain.linearRampToValueAtTime(0,now+5);
          o.connect(gain); gain.connect(this.musicBus);
          o.start(now); o.stop(now+5);
        }
        this.nextStep = now + 3.6;
      }
      this.inHelmet = true;
      return;
    }
    if (this.inHelmet) { this.nextStep = now+0.05; this.inHelmet = false; }
    // How far ahead the notes are written: at least 0.35 s, and more when the game is stalling (a full station at x5), so a slow
    // frame never leaves a hole. What is already late is skipped, not played: late notes used to come out all at once.
    const gap = this.lastTick ? now - this.lastTick : 0; this.lastTick = now;
    this.ahead = Math.min(1.6, Math.max(0.35, gap * 2.2, (this.ahead || 0.35) - 0.01));
    if (this.nextStep < now - 4) this.nextStep = now + 0.05;
    while (this.nextStep < now + 0.01) this.nextStep += this.band.skip();
    while (this.nextStep < now + this.ahead) this.nextStep += this.band.step(this.nextStep, this.tension);
  }
  // At most one of each effect every few milliseconds: hundreds of kills a second piled up into noise.
  every(id, secs) { if (!this.ctx) return false; const t = this.ctx.currentTime, l = (this.lastFx ||= {}); if (t - (l[id] ?? -9) < secs) return false; l[id] = t; return true; }
  bell(freq, vol) { if (this.band) this.band.bell(this.ctx.currentTime + 0.01, freq, vol * 2); }
  riser() { if (this.band) this.band.rise(this.ctx.currentTime + 0.02, 1.8); }
  // Big moments: a boss arrives, a milestone falls, a new era starts.
  stinger(kind) {
    const b = this.band; if (!b) return; const t = this.ctx.currentTime + 0.02, root = b.chord();
    if (kind === 'hito') { b.crash(t, 1); b.stab(t, root, 1, true); b.stab(t + 0.42, root, 0.9, true); for (let i = 0; i < 4; i++) b.tom(t + 0.42 + i * 0.09, 0.7 + i * 0.08, i); }
    else if (kind === 'victory') { [0, 2, 4, 7, 9, 11, 14].forEach((d, i) => b.lead(t + i * 0.085, hz(b.note(root + d, 1)), 0.5, i === 6 ? 0.9 : 0.12, 'super', i === 6)); b.crash(t + 0.5, 0.8); b.stab(t + 0.5, root, 0.8, true); }
    else if (kind === 'era') { b.crash(t, 0.7); b.stab(t, root, 0.8, true); }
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
  knock(pan) {
    const ctx=this.ctx;
    if (!ctx || !ctx.createStereoPanner) return;
    const o=ctx.createOscillator(), gain=ctx.createGain(), side=ctx.createStereoPanner(), t=ctx.currentTime;
    o.frequency.setValueAtTime(175,t);
    o.frequency.exponentialRampToValueAtTime(51,t+0.23);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(0.11,t+0.009);
    gain.gain.exponentialRampToValueAtTime(0.001,t+0.39);
    side.pan.value=pan;
    o.connect(gain).connect(side).connect(this.sfxBus);
    o.start(t); o.stop(t+0.4);
  }
  shot() { if (!this.ctx || this.ctx.currentTime - this.lastShot < 0.05) return; this.lastShot = this.ctx.currentTime; this.blip(880 + Math.random() * 80, 0.06, 0.05, 'square', 0.5); }
  kill() { if (this.helmet) return; if (!this.every('kill', 0.06)) return; this.noise(0.12, 0.08, 2200, 1.5); this.blip(300, 0.1, 0.03, 'triangle', 0.4); }
  hit() { if (this.helmet) return; if (!this.every('hit', 0.07)) return; this.noise(0.05, 0.03, 3000, 2); }
  build() { this.blip(330, 0.12, 0.06, 'triangle', 2); setTimeout(() => this.blip(660, 0.12, 0.05, 'triangle', 1.5), 90); }
  boom() { if (this.helmet) { if (this.every('boom',1.2)) this.noise(0.65,0.065,95); return; } if (!this.every('boom', 0.12)) return; this.noise(0.8, 0.25, 180, 0.6); this.blip(90, 0.6, 0.15, 'sine', 0.4); }
  alarm() { this.blip(520, 0.35, 0.06, 'sawtooth', 0.7); setTimeout(() => this.blip(520, 0.35, 0.06, 'sawtooth', 0.7), 450); }
  hurt() { if (!this.every('hurt', 0.15)) return; this.blip(180, 0.15, 0.08, 'sawtooth', 0.5); }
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
  drill() { if (this.helmet) return; this.blip(140 + Math.random() * 40, 0.12, 0.03, 'sawtooth', 1.2); }
}
