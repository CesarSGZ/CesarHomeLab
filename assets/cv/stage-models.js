// Builds the aircraft away from the page: this file runs as a module worker, and the
// stage imports it directly when a browser has no module workers.
import { eurodrone, tornado, ravenstorm, tanker } from './aircraft.js';
import { Builder, MAT } from './geometry.js';

export const HOSE = { segments: 40, length: 17.5, pod: [21.76, .11, 7.59], tip: [1.12, .86, -6.0] };

// The refuelling line: hose, basket and the probe that the Tornado extends.
function hose() {
  const b = new Builder({ q: .5, cg: 0, seed: 8 }), { sin, cos, PI } = Math, { segments: N, length: L } = HOSE, still = { pivot: [0, 0, 0] };
  for (let i = 0; i < N; i++) b.tube([[0, 0, -L / N * .56], [0, 0, L / N * .56]], .036, { mat: MAT.BLACK, meta: { hose: i }, seg: 8 });
  b.lathe([[-.34, .036], [-.3, .075], [-.1, .09], [0, .11], [.05, .11], [.05, .07]], { mat: [MAT.BLACK, MAT.STEEL, MAT.STEEL, MAT.ALU, MAT.ALU], meta: { drogue: 1 }, ...still });
  for (let i = 0; i < 24; i++) { const c = cos(i / 12 * PI), s = sin(i / 12 * PI); b.tube([[c * .1, s * .1, -.02], [c * .19, s * .19, .3], [c * .33, s * .33, .66]], .009, { mat: MAT.STEEL, meta: { drogue: 1 }, step: .12, ...still }); }
  b.lathe([[.5, .285], [.56, .335], [.68, .385], [.74, .36], [.7, .345], [.58, .305], [.5, .285]], { mat: MAT.WHITE, meta: { drogue: 1 }, seg: 40, ...still });
  b.lathe([[.6, .388], [.63, .395], [.66, .392]], { mat: MAT.ORANGE, meta: { drogue: 1 }, seg: 40, ...still });
  b.tube([[.72, .3, -4.1], [.98, .62, -4.5], [1.1, .82, -5.0], [1.12, .86, -5.9]], .042, { mat: MAT.PAINT, meta: { probe: 1 }, seg: 10, ...still });
  b.lathe([[-6.0, 0], [-5.98, .028], [-5.9, .034], [-5.82, .046], [-5.7, .046]], { o: [1.12, .86, 0], mat: MAT.STEEL, meta: { probe: 1 }, ...still });
  return b.finish({ name: 'Hose' });
}

const MAKE = { tornado: () => tornado({ q: .5 }), eurodrone: () => eurodrone({ q: .5 }), ravenstorm: () => ravenstorm({ q: .5 }), tanker: () => tanker({ q: .5 }), hose };
export function make(name) { const { parts, position, normal, uv, size, sa, mat, part, index } = MAKE[name](); return { name, parts, position, normal, uv, size, sa, mat, part, index }; }

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => { for (const name of data) { const m = make(name); self.postMessage(m, [...new Set(Object.values(m).filter(ArrayBuffer.isView).map(a => a.buffer))]); } };
}
