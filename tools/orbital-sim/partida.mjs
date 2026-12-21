// GUERRA ORBITAL: bots against bots, without a screen. node tools/orbital-sim/partida.mjs [map] [levels, e.g. 2,2] [games] [max minutes]
import * as O from '../../control/deriva-orbital.js';
const [, , map = 'tantalo', lv = '1,1', games = '1', mins = '40'] = process.argv, levels = lv.split(',').map(Number);
for (let g = 0; g < Number(games); g++) {
  const S = O.newGame({ map, seed: 100 + g * 37, wild: 1, sides: levels.map((bot, i) => ({ name: `B${i}(${O.LEVELS[bot].name})`, bot, team: i })) }), t0 = performance.now(), log = []; let slow = 0;
  while (!S.over && S.t < Number(mins) * 600) { const a = performance.now(); S.ev = []; O.step(S); slow = Math.max(slow, performance.now() - a); if (S.t % 3000 === 0) log.push(`${S.t / 600}': ` + S.sides.filter(s => !s.wild).map(s => `${s.alive ? '' : 'X'}u${s.n} ed${S.ents.filter(e => e.s === s.i && O.isB(e.k)).length} m+${Math.round(s.mi)} e+${Math.round(s.ei)} k${s.kills}`).join(' | ')); }
  console.log(`${map} ${g}: ${S.over ? 'gana ' + (S.sides.find(s => s.team === S.over.team)?.name || 'nadie') : 'sin acabar'} en ${(S.t / 600).toFixed(1)} min · ${((performance.now() - t0) / S.t).toFixed(2)} ms/tic, peor ${slow.toFixed(0)}`); if (Number(games) < 3) console.log('  ' + log.join('\n  '));
}
