// What the optimal player's station looks like at a wave: pieces, levels, where the money goes and who does the damage.
//   node tools/deriva-sim/base.mjs [wave=300] [skill=1]
import * as S from './sim.mjs';
import * as M from '../../control/deriva-model.js';
const N = Number(process.argv[2]) || 300, sk = Number(process.argv[3]) || 1;
const p = { ...(sk >= 1 ? S.OPTIMAL : S.profile(sk)), snap: [N - 1, N] };
S.simulateRun(p, {}, { cap: N, noWall: true });
const s = p.snaps[N], r = s.res, name = id => (M.STRUCTURES[id] || M.ROBOTS[id])?.name || { hatch: 'Compuertas' }[id] || id, pct = v => `${(v * 100).toFixed(1)} %`;
const w = S.waveInfo(N);
console.log(`Oleada ${N} · habilidad ${sk} · invertido en defensa ${s.pool.toExponential(2)} · reactor ${s.reactor} · módulos ${JSON.stringify(s.modules)}`);
console.log(`Margen ${s.ratio.toFixed(2)} (0,60 = lo justo) · la oleada dura ${r.T.toFixed(0)} s · pérdidas ${pct(Math.min(1, r.loss))} de la defensa · vida de la oleada ${w.hp.toExponential(2)} · reparto enjambre/normal/pesados ${w.share.map(pct).join(' / ')}`);
console.log('\n| pieza | cuántas | nivel | dinero | daño |\n|---|---|---|---|---|');
const total = Object.values(r.byId).reduce((t, v) => t + v, 0) + r.rifle + r.squad, rows = Object.entries(r.units).sort((a, b) => b[1].share - a[1].share);
for (const [id, u] of rows) console.log(`| ${name(id)}${u.spec ? ` (${M.ROBOT_SPECS[id][u.spec].name})` : ''} | ${u.K} | ${u.L} | ${pct(u.share)} | ${r.byId[id] ? pct(r.byId[id] / total) : '—'} |`);
console.log(`| Tu rifle | | | | ${pct(r.rifle / total)} |\n| Escuadrones de la flota | | | | ${pct(r.squad / total)} |`);
console.log(`\nApoyo: frío ×${r.support.slow.toFixed(2)} · balizas ×${r.support.beacon.toFixed(2)} · amplificadores ×${r.support.amp.toFixed(2)} · parados en compuertas y barricadas ${pct(r.support.held)}`);
console.log('Investigación:', Object.entries(s.research).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([id, l]) => `${M.RESEARCH[id]?.name || id} ${l}`).join(', '));
