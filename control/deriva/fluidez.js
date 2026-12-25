// DERIVA · Núcleo gráfico. The picture is a station too: five systems that eat power (sharpness, shadows, lights, sparks, crowd).
// On automatic, VERA watches how long each frame takes and moves power away from what you will miss least, one notch at a time, until
// the frames you asked for are there; when there is room again she gives it back. By hand, you share it out yourself.
// Only the picture changes: never the Vítreos, their number, the damage or the save. It is kept per device (deriva:nucleo).
// This file is pure logic (no three.js, no page): the engine applies `levels` and the tests drive it with made-up frames.

export const SYSTEMS = {
  nitidez: { name: 'Nitidez', levels: ['Suave', 'Media', 'Alta', 'Total'], text: 'Cuántos puntos se dibujan. Lo que más alivia a una gráfica justa.' },
  sombras: { name: 'Sombras', levels: ['Sin sombras', 'Ligeras', 'Medias', 'Completas'], text: 'Cada cuánto se calculan y con qué detalle.' },
  luces: { name: 'Luces', levels: ['Focos', 'Con disparos', 'Con paredes', 'Completas'], text: 'Si los disparos y las explosiones iluminan, y si las paredes paran la luz.' },
  efectos: { name: 'Chispas', levels: ['Mínimas', 'Pocas', 'Bastantes', 'Todas'], text: 'Chispas, escombros, brillos y números de daño.' },
  multitud: { name: 'Multitud', levels: ['Cristales', 'Cercanos', 'Muchos', 'Todos'], text: 'Cuántos Vítreos se ven enteros cuando hay cientos. Los demás se ven como cristales.' },
};
export const IDS = Object.keys(SYSTEMS);
export const VALUES = {
  nitidez: [0.5, 0.67, 0.84, 1], // share of the size of the screen
  sombras: [{ on: false, every: 0, size: 1024 }, { on: true, every: 4, size: 1024 }, { on: true, every: 2, size: 1024 }, { on: true, every: 1, size: 2048 }],
  luces: [{ size: 96, shots: false, walls: 0 }, { size: 160, shots: true, walls: 0 }, { size: 256, shots: true, walls: 5 }, { size: 384, shots: true, walls: 9 }], // the picture of light (luz.js): its size, whether shots light up, how well the walls stop it
  efectos: [0.25, 0.5, 0.8, 1], // share of the sparks
  multitud: [30, 65, 100, 140], // Vítreos in full detail at once
};
export const PRESETS = { bonito: { name: 'Bonito', levels: [3, 3, 3, 3, 3] }, equilibrado: { name: 'Equilibrado', levels: [2, 2, 2, 2, 2] }, veloz: { name: 'Veloz', levels: [1, 1, 1, 1, 1] }, patata: { name: 'Patata', levels: [0, 0, 0, 0, 0] } };
export const TARGETS = [60, 45, 30];
export const GUARDS = { nada: 'Me da igual', nitidez: 'Nitidez', sombras: 'Sombras', luces: 'Luces', efectos: 'Chispas', multitud: 'Multitud' };
// Which system to take from first: when the processor is the one that cannot keep up, what it works on; otherwise the graphics card.
const ORDER = { cpu: ['multitud', 'efectos', 'sombras', 'nitidez', 'luces'], gpu: ['nitidez', 'sombras', 'luces', 'efectos', 'multitud'] };
// These rebuild the shaders (a hitch): on automatic they only change between waves.
const heavy = (id, from, to) => id === 'luces' || (id === 'sombras' && (from === 0) !== (to === 0));

const full = () => Object.fromEntries(IDS.map(id => [id, 3]));
export function normaliseCore(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, lv = full();
  for (const id of IDS) { const v = Number(r.levels?.[id]); if (Number.isInteger(v) && v >= 0 && v <= 3) lv[id] = v; }
  return { auto: r.auto !== false, target: TARGETS.includes(r.target) ? r.target : 60, guard: Object.hasOwn(GUARDS, r.guard) ? r.guard : 'nada', meter: Boolean(r.meter), glow: r.glow !== false, levels: lv };
}

export class Nucleo {
  constructor(raw, { onChange = () => {} } = {}) { Object.assign(this, normaliseCore(raw)); this.onChange = onChange; this.fps = 60; this.work = 0; this.worst = 0; this.resetWindow(); this.restart(); }
  toJSON() { return { auto: this.auto, target: this.target, guard: this.guard, meter: this.meter, glow: this.glow, levels: { ...this.levels } }; }
  // The halo of what shines (brillo.js): only with everything full.
  get shines() { return this.glow && IDS.every(id => this.levels[id] === 3); }
  value(id) { return VALUES[id][this.levels[id]]; }
  resetWindow() { this.t = 0; this.n = 0; this.cpu = 0; this.slow = 0; }
  // Forget what was learnt (a setting changed). bad / good: how long it has gone wrong or had room; rest: let the last change settle;
  // wait: how long there must be room before giving power back; owe: a cut that waits for the end of the wave; cap: what this screen can show.
  restart() { this.bad = this.good = 0; this.rest = 2; this.wait = 8; this.tried = null; this.owe = null; this.cut = false; this.settled = false; this.base = null; this.cap = Infinity; this.note = ''; }
  waveStart() { this.cut = false; this.bad = 0; }
  // One frame: how long since the last one and how much of that was our own work (seconds). `calm`: between waves.
  frame(gap, work, calm = false) {
    if (!(gap > 0) || gap > 0.4) { this.resetWindow(); return; } // the tab was away
    this.t += gap; this.n++; this.cpu += work; this.slow = Math.max(this.slow, gap);
    if (this.t < 1) return;
    this.fps = this.n / this.t; this.work = this.cpu / this.n; this.worst = this.slow; const secs = this.t; this.resetWindow();
    if (this.auto) this.think(secs, calm);
  }
  think(secs, calm) {
    if (calm && this.owe) { const id = this.owe; this.owe = null; this.settled = true; this.change(id, -1); return; }
    if (this.rest > 0) { this.rest -= secs; return; }
    if (this.fps > this.cap * 1.1) this.cap = Infinity;
    const want = Math.min(this.target, this.cap), goal = want * 0.92;
    if (this.fps < goal) {
      this.good = 0; this.bad += this.fps < goal * 0.75 ? 2 : 1; if (this.bad < 2) return; this.bad = 0;
      // The halo goes first: nobody misses it as much as a notch of anything else.
      if (this.shines) { this.glow = false; this.cutGlow = true; this.bad = 1; this.note = 'Quita el brillo'; this.onChange('brillo', 0, 1); return; }
      // It broke right after giving power back: that notch does not fit on this computer, so it waits longer before trying again.
      if (this.tried > 0) { this.wait = Math.min(120, this.wait * 2); this.tried = null; }
      // Four cuts, nothing gained and we are idle most of the frame: the limit is the screen or the battery saver, not the game. Put it all back.
      if (!this.base) this.base = { fps: this.fps, levels: { ...this.levels }, cuts: 0 };
      else if (this.base.cuts >= 4 && this.fps < this.base.fps * 1.06 && this.work * this.fps < 0.45) { this.cap = this.fps; const l = this.base.levels; this.base = null; if (this.cutGlow) this.glow = true; for (const id of IDS) if (!heavy(id, this.levels[id], l[id])) this.set(id, l[id]); this.note = `Tu pantalla va a ${Math.round(this.fps)} imágenes`; this.rest = 2; return; }
      if (!calm) { this.cut = true; const h = this.pick(true, -1); if (h && heavy(h, this.levels[h], this.levels[h] - 1)) this.owe = h; }
      const id = this.pick(calm, -1); if (id) { this.base.cuts++; this.change(id, -1); } return;
    }
    this.bad = 0; this.base = null; if (this.tried > 0 && (this.tried -= secs) <= 0) { this.tried = null; this.wait = Math.max(8, this.wait / 2); }
    // Room to spare: every frame on time and our own work well under the time there is. Between waves it is always easy, so nothing is
    // given back then except what can only change then, and only if the last wave asked for nothing.
    if (this.fps >= want * 0.97 && this.work < (1 / this.target) * 0.6) this.good += secs; else this.good = 0;
    if (this.good < this.wait || (calm && (this.cut || this.settled))) return; this.good = 0;
    const id = this.pick(calm, 1); if (!id || (calm && !heavy(id, this.levels[id], this.levels[id] + 1))) return; this.change(id, 1); this.tried = 10;
  }
  change(id, way) { const n = SYSTEMS[id].name.toLowerCase(); this.set(id, this.levels[id] + way, way < 0 ? `Baja ${n}` : `Sube ${n}`); this.rest = 1.5; }
  // Down: the fullest system first, in the order of what is holding the frames back; the guarded one, last. Up: the other way round.
  pick(calm, way) {
    const bound = this.work * this.fps > 0.65 ? 'cpu' : 'gpu', can = ORDER[bound].filter(id => { const to = this.levels[id] + way; return to >= 0 && to <= 3 && (calm || !heavy(id, this.levels[id], to)); }), g = this.guard, lv = this.levels;
    if (!can.length) return null;
    if (way < 0) { const free = can.filter(id => id !== g); return (free.length ? free : can).reduce((a, b) => (lv[b] > lv[a] ? b : a)); }
    if (can.includes(g)) return g; return [...can].reverse().reduce((a, b) => (lv[b] < lv[a] ? b : a));
  }
  set(id, v, why = '') { v = Math.max(0, Math.min(3, v)); if (!(id in SYSTEMS) || this.levels[id] === v) return; const from = this.levels[id]; this.levels[id] = v; this.note = why; this.onChange(id, v, from); }
  preset(k) { const p = PRESETS[k]; if (!p) return; this.setAuto(false); if (k === 'bonito') this.glow = true; IDS.forEach((id, i) => this.set(id, p.levels[i])); }
  presetNow() { return Object.keys(PRESETS).find(k => IDS.every((id, i) => PRESETS[k].levels[i] === this.levels[id])) || null; }
  setAuto(on) { this.auto = on; this.restart(); }
}

// Only the distance at the detail limit matters. Partition the scratch array in place.
export function detailLimit(a,k) {
  let lo=0, hi=a.length-1;
  while (lo<hi) {
    const pivot=a[(lo+hi)>>>1];
    let i=lo, j=hi;
    while (i<=j) {
      while (a[i]<pivot) i++;
      while (a[j]>pivot) j--;
      if (i<=j) {
        const x=a[i]; a[i++]=a[j]; a[j--]=x;
      }
    }
    if (k<=j) hi=j;
    else if (k>=i) lo=i;
    else break;
  }
  return a[k];
}
