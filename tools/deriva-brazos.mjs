// The marine's left glove and forearm of DERIVA's first person: sculpted by control/marea/arm.js, baked here into control/deriva/brazos.js so that the game
// loads a small file and never the sculptor (which guests cannot read). Run it again only if the arm changes: node tools/deriva-brazos.mjs
import { writeFileSync } from 'node:fs';
import { limb } from '../control/marea/arm.js';

const PLATE = 0xd8dde4, Q = 0, out = {};
for (const [name, id] of Object.entries({ hand: 'under,-1,hand', fore: ',-1,fore' })) {
  const o = limb(`brazo:${id},${PLATE},${Q}`), n = o.p.length / 3, seen = new Map(), map = new Uint32Array(n), P = [], N = [], C = [];
  let R = 0; for (const v of o.p) R = Math.max(R, Math.abs(v)); const s = 32767 / R;
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map(e => Math.round(o.p[i * 3 + e] * s)), m = [0, 1, 2].map(e => Math.round(Math.max(-1, Math.min(1, o.n[i * 3 + e])) * 15) * 8), c = [0, 1, 2, 3].map(e => Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, o.c[i * 4 + e]), e < 3 ? 1 / 2.2 : 1) * 255 / 4) * 4))), k = [...p.map(v => Math.round(v / 24)), ...m, ...c].join();
    if (!seen.has(k)) { seen.set(k, P.length / 3); P.push(...p); N.push(...m); C.push(...c); } map[i] = seen.get(k);
  }
  const X = []; for (let i = 0; i < o.ix.length; i += 3) { const [a, b, c] = [map[o.ix[i]], map[o.ix[i + 1]], map[o.ix[i + 2]]]; if (a !== b && b !== c && a !== c) X.push(a, b, c); }
  const b64 = a => Buffer.from(a.buffer).toString('base64'); out[name] = { r: R, p: b64(Int16Array.from(P)), n: b64(Int8Array.from(N)), c: b64(Uint8Array.from(C)), x: b64(Uint16Array.from(X)) }; console.log(name, P.length / 3, 'puntos', X.length / 3, 'triángulos'); if (P.length / 3 > 65535) throw new Error('too many');
}
writeFileSync(new URL('../control/deriva/brazos.js', import.meta.url), `// Made by tools/deriva-brazos.mjs. Do not edit by hand.\nexport const ARMS = ${JSON.stringify(out)};\n`);
