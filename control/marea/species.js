// ÚLTIMA SEÑAL: every species in one place. raise() gives one back ready to be drawn: its bones and its skin at three distances.
import { FINE } from './zoo.js';
import { HIVE } from './hive.js';
import { FAUNA } from './fauna.js';
import { LORDS } from './lords.js';

export const ZOO = { __proto__: null, ...HIVE, ...FAUNA, ...LORDS };
export function raise(t, q = 2) {
  const [name, arg] = t.split(':'), lod = [], was = [FINE.k, FINE.edge, FINE.soft, FINE.tex]; let rig = null, size = 1, max = 40, tex = 2;
  for (const [k, cell, thin] of [[q > 2 ? 1.5 : q > 0 ? 1.3 : 0.95, [0.032, 0.026, 0.0205, 0.0165][q], 0.8], [0.95, [0.060, 0.050, 0.042, 0.036][q], 0.85], [0.55, 0.088, 0.9]]) { FINE.k = k; FINE.edge = k > 1 ? 0.03 : 0; FINE.soft = 0; FINE.tex = 0; const B = ZOO[name](arg); size = B.o.size || 1; if (!rig) { rig = B.bones(); max = B.o.max || (HIVE[name] ? 66 : 40); tex = B.o.tex ?? 2.7 / size ** 0.7; } lod.push(B.build(cell * size ** 0.82 * (B.o.cell || 1), thin)); } [FINE.k, FINE.edge, FINE.soft, FINE.tex] = was; return { name, q, rig, size, max, tex, lod };
}
