// ÚLTIMA SEÑAL: the game as a page sees it. Solo runs the rules right here; Host and Guest (net.js) give the same shape when there are more people.
import { DAY } from '../marea-model.js';
import { Sim, DT } from './sim.js';

export class Solo {
  constructor(S, uid, name) { if (S instanceof Solo) { Object.assign(this, S); return; } this.sim = new Sim(S); this.uid = uid; this.sim.join(uid, name); this.acc = 0; this.fresh = true; this.span = DT; this.others = []; }
  get S() { return this.sim.S; } get base() { return this.sim.base; } get isle() { return this.sim.isle; } get me() { return this.S.ps[this.uid]; } get drops() { return this.sim.drops; }
  get host() { return true; } get dayLen() { return this.sim.dayLen(); }
  get left() { const N = this.sim.night; return N ? N.left ?? N.total : 0; } get total() { return this.sim.night?.total || 0; }
  send(c) { this.sim.apply(this.uid, c); }
  step(dt) { this.acc = Math.min(0.3, this.acc + dt); let n = 0; while (this.acc >= DT) { this.acc -= DT; this.sim.step(DT); n++; } if (n) this.snap = this.sim.snap(true); const ev = this.sim.ev; this.sim.ev = []; this.fresh = n > 0; return ev; }
  people() { return []; }
  // What is kept: nothing that only lives while it happens.
  save() { const S = this.S; for (const p of Object.values(S.ps)) { delete p.b; delete p.warp; delete p.hitT; delete p.dodge; delete p.dashT; delete p.inm; } const t = JSON.stringify(S, (k, v) => (k === 'cd' || k === 'tg' || k === 'ramp' || k === 'pop' || k === 'jam' || k === 'jamT' || k === 'shT' ? undefined : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v)); this.sim.sum(); return t; }
  close() {}
}
export { DAY };
