// Does each level beat the one below? node tools/orbital-sim/niveles.mjs [a] [b] [map] [games]: half of them with the seats swapped.
import * as O from '../../control/deriva-orbital.js';
const [, , a = '0', b = '1', map = 'tantalo', games = '6'] = process.argv, won = [0, 0, 0], ev = {}; let T = 0;
for (let g = 0; g < Number(games); g++) { const lv = g % 2 ? [b, a] : [a, b], S = O.newGame({ map, seed: 500 + g * 71, wild: 1, sides: lv.map((x, i) => ({ name: x, bot: Number(x), team: i })) }); while (!S.over && S.t < 24000) { S.ev = []; O.step(S); for (const e of S.ev) if (['nova', 'saved', 'blast', 'smash', 'beam', 'shatter', 'launch', 'warp'].includes(e.k)) ev[e.k] = (ev[e.k] || 0) + 1; } T += S.t / 600; const w = S.over ? S.sides.find(s => s.team === S.over.team)?.name : null; won[w === a ? 0 : w === b ? 1 : 2]++; }
console.log(`${map} ${O.LEVELS[a].name} ${won[0]} – ${won[1]} ${O.LEVELS[b].name} (sin acabar ${won[2]}) · media ${(T / games).toFixed(0)} min · ${JSON.stringify(ev)}`);
