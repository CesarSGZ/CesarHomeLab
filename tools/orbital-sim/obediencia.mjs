// Do units do what they are told? node tools/orbital-sim/obediencia.mjs [rules file]: groups among buildings, after a fight, with enemies nobody can
// reach, to places on the other side of the sea (there, getting closer counts), and eighty at once. Counts who gets there, how late, and who never does.
import { pathToFileURL } from 'node:url';
const O = await import(process.argv[2] ? pathToFileURL(process.argv[2]) : '../../control/deriva-orbital.js');
const run = (S, n) => { for (let i = 0; i < n; i++) { S.ev = []; O.step(S); } }, KS = ['soldado', 'rodador', 'enjambre', 'ascua', 'obrero'];
const out = {}; const say = (k, ok, late) => { const o = out[k] ||= { n: 0, ok: 0, late: 0 }; o.n++; o.ok += ok ? 1 : 0; o.late += late; };
for (const seed of [3, 11, 29, 47, 83]) for (const kind of ['base', 'tras pelea', 'enemigo inalcanzable', 'otra isla', 'ochenta juntos']) {
  const S = O.newGame({ map: 'tantalo', seed, wild: 0, sides: [{ team: 0 }, { team: 1 }] }), c = S.ents[0], b = c.b, R = S.bodies[b].R, T = O.terrain(S.bodies[b]), rs = { rng: seed * 9 }, L = O.nearestPass;
  for (let i = 0; i < 26; i++) { const p = O.offset(c, O.rnd(rs) * 24 - 12, O.rnd(rs) * 24 - 12, R), k = ['generador', 'taller', 'pulso', 'almacen'][i % 4]; if (!O.placeProblem(S, 0, k, b, p)) O.add(S, 0, k, b, p); }
  const us = []; for (let i = 0; i < (kind === 'ochenta juntos' ? 80 : 30); i++) us.push(O.add(S, 0, KS[i % 5], b, L(T, O.offset(c, O.rnd(rs) * 14 - 7, O.rnd(rs) * 14 - 7, R), 'land')));
  if (kind === 'tras pelea') { const e = O.add(S, 1, 'rodador', b, L(T, O.offset(c, 17, 0, R), 'land')); e.hp = 1e5; e.cd = [1e9]; run(S, 60); e.hp = 0; run(S, 5); }
  if (kind === 'enemigo inalcanzable') { let n = 0; for (let k = 0; k < T.n && n < 6; k += 3) if (T.pass[k] === 2 && O.chord(T.at(k), c) * R < 34 && O.chord(T.at(k), c) * R > 14 && !T.pass.some((v, j) => v === 1 && O.chord(T.at(j), T.at(k)) * R < 7.6)) { const s = O.add(S, 1, 'delfin', b, T.at(k)); s.hp = 1e6; s.cd = [1e9]; n++; } }
  let goal = null; for (let i = 0; i < 3000 && !goal; i++) { const p = O.offset(c, O.rnd(rs) * 90 - 45, O.rnd(rs) * 90 - 45, R), q = T.cell(p); const far = O.chord(p, c) * R; if (T.pass[q] === 1 && (T.land[q] === T.land[T.cell(c)]) === (kind !== 'otra isla') && far > 18 && far < (kind === 'otra isla' ? 60 : 34)) goal = p; } if (!goal) continue;
  const from = new Map(us.map(u => [u.i, O.chord(u, goal) * R])), ids = us.filter(u => u.hp > 0).map(u => u.i), t0 = S.t, when = new Map(); O.order(S, 0, { k: kind === 'enemigo inalcanzable' ? 'am' : 'mv', u: ids, p: { b, ...goal } });
  while (S.t - t0 < 700) { run(S, 5); for (const i of ids) { const u = O.byId(S, i); if (u && !when.has(i) && O.chord(u, goal) * R < 7) when.set(i, S.t - t0); } } // seventy seconds
  if (process.env.VER) for (const i of ids) { const u = O.byId(S, i), d = u && O.chord(u, goal) * R; if (d > 9) console.log(seed, kind, u.k, d.toFixed(1), 'q', u.q[0]?.o, 'no', u.no, 'tg', u.tg && O.byId(S, u.tg)?.k, 'pass', T.pass[T.cell(u)], 'v', u.v?.toFixed(2)); }
  for (const i of ids) { const u = O.byId(S, i); if (!u) continue; const d = O.chord(u, goal) * R; say(kind, kind === 'otra isla' ? d < from.get(i) - 3 || d < 9 : d < (kind === 'ochenta juntos' ? 12 : 9), (when.get(i) || 700) / 10); }
}
for (const [k, o] of Object.entries(out)) console.log(`${k}: ${o.ok}/${o.n} están donde se les mandó (${Math.round(o.ok / o.n * 100)} %) · llegan en ${(o.late / o.n).toFixed(0)} s de media`);
