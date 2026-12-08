// DERIVA balance engine: run it after ANY change to the game (content, numbers, events, monsters, turrets…).
//   node tools/deriva-sim/balance.mjs                  full report (≈ 5 min), written to Escritorio/Claude/Datos/deriva/
//   node tools/deriva-sim/balance.mjs --players FILE   also checks the real players' saves (JSON from `wrangler d1 execute … --json`)
// What it checks, and what it flags:
//   · the optimal player: wall without legacy (since the exponential climb after 300, December 2026, between 300 and 500);
//   · the skill ladder (worst → 25 … → 300) and the automatic legacy;
//   · every piece (turret, robot, support, hatches, walls): ROTO if playing only with it (plus basic pulse) keeps ≥ 70 % of the
//     full mix after wave 150, INÚTIL if the optimal player never gives it ≥ 3 % and removing it costs < 2 % of margin;
//   · one-thing strategies (only turrets, only robots, only one family): from wave 60 they must fall well behind the mix;
//   · real players: where each one is and the margin the simulator gives a player with their economy at their wave.
// The simulator itself is calibrated against the real engine with tools/deriva-sim/engine-bench.js (see CLAUDE.md).
import fs from 'node:fs';
import * as S from './sim.mjs';
import * as M from '../../control/deriva-model.js';

const out = [], log = s => { out.push(s); console.log(s); };
const pct = v => `${Math.round(v * 100)} %`;
const ALL_IDS = ['pulse', 'flame', 'arc', 'cryo', 'mortar', 'laser', 'rail', 'carrier', 'rocket', 'singularity', 'beacon', 'amplifier', 'shield', 'medbay', 'soldier', 'sniper', 'swarm', 'bastion', 'titan', 'halcon', 'mechanic', 'hatch', 'wall'];
const g = (r, x, key = 'ratio') => { const v = []; for (let n = x - 15; n < x + 15; n++) if (r[key][n]) v.push(r[key][n]); v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.1)] || 0; };
const flags = [];
// Repair is undervalued by the simulator (its optimal player kills so fast that it barely loses anything). Checked on the real
// engine instead (Temporal/deriva-dev/runner.js): what removing them does to a real defence.
const ENGINE_CHECKED = {
  mechanic: 'sin mecánicos ni torres de reparación, Sepress en la 262 pierde 357 piezas y 16 compuertas en vez de 217 y 8 (diciembre de 2026)',
  medbay: 'ídem: las torres de reparación son lo único que repara bajo un Interferidor y levantan lo destruido cerca',
};

log(`# DERIVA · informe de equilibrio · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`);
// 1. Optimal player
const opt = S.simulateRun(S.OPTIMAL, {}, {});
log(`\n## Jugador óptimo\nSin legado llega a la **oleada ${opt.wall}**.`);
if (opt.wall < 300 || opt.wall > 500) flags.push(`El óptimo sin legado debería quedarse entre la 300 y la 500 (llega a la ${opt.wall}).`);
const stage = (a, b) => { const t = {}; let k = 0; for (let n = a; n < b && opt.mixes[n]; n++) { const m = opt.mixes[n], s = Object.values(m).reduce((x, y) => x + y, 0); for (const [id, v] of Object.entries(m)) t[id] = (t[id] || 0) + v / s; k++; } return Object.entries(t).map(([id, v]) => [id, v / k]).filter(([, v]) => v > 0.03).sort((x, y) => y[1] - x[1]).map(([id, v]) => `${id} ${pct(v)}`).join(', '); };
for (const [a, b] of [[1, 30], [30, 80], [80, 200], [200, 400], [400, 700], [700, opt.wall]]) log(`- ${a}–${b}: ${stage(a, b)}`);
// What the optimal player ever uses: over the whole run past its wall (noWall, up to 1000), since with the rebirth players reach
// what unlocks after the optimal's own wall (350 since December 2026).
const reach = S.simulateRun(S.OPTIMAL, {}, { cap: 1000, noWall: true });
const usedMax = {}; for (const m of Object.values(reach.mixes)) { const s = Object.values(m).reduce((x, y) => x + y, 0); for (const [id, v] of Object.entries(m)) usedMax[id] = Math.max(usedMax[id] || 0, v / s); }

// 2. Ladder and legacy
log('\n## Escalera de perfiles (sin legado → con el legado automático, 4 partidas)');
for (const t of S.LADDER) { const s = S.skillFor(t), c = S.simulateCareer(S.profile(s), 4), gain = Math.max(...c.walls) - c.walls[0]; log(`- objetivo ${t}: habilidad ${s.toFixed(3)} → ${c.walls.join(' → ')} (legado +${gain})`); if (gain < 10) flags.push(`El legado apenas ayuda al perfil de la ${t} (+${gain}).`); if (gain > 400) flags.push(`El legado regala demasiado al perfil de la ${t} (+${gain}).`); }

// 3. Pieces: alone and removed
log('\n## Cada pieza: sola (con pulso básico) y quitándola, frente a la mezcla del óptimo');
const full = S.simulateRun(S.OPTIMAL, {}, { cap: 1000, noWall: true });
log('| pieza | uso máx. del óptimo | sola: margen 150 / 500 | sin ella: margen 150 / 500 | veredicto |\n|---|---|---|---|---|');
for (const id of ALL_IDS) {
  const alone = S.simulateRun({ ...S.OPTIMAL, only: [id, 'pulse'] }, {}, { cap: 600, noWall: true });
  const without = S.simulateRun({ ...S.OPTIMAL, only: ALL_IDS.filter(x => x !== id) }, {}, { cap: 600, noWall: true });
  const a150 = g(alone, 150) / g(full, 150), a500 = g(alone, 500) / g(full, 500), w150 = g(without, 150) / g(full, 150), w500 = g(without, 500) / g(full, 500);
  let verdict = 'bien';
  if (id !== 'pulse' && (a150 >= 0.7 || a500 >= 0.7)) { verdict = '**ROTO**: basta con eso'; flags.push(`${id}: jugando solo con eso se mantiene el ${pct(Math.max(a150, a500))} de la mezcla.`); }
  else if (ENGINE_CHECKED[id] && (usedMax[id] || 0) < 0.03) verdict = `bien en el motor: ${ENGINE_CHECKED[id]}`;
  else if ((usedMax[id] || 0) < 0.03 && Math.min(w150, w500) > 0.98) { verdict = '**INÚTIL**: nadie lo necesita'; flags.push(`${id}: el óptimo nunca lo usa y quitarlo no cuesta nada.`); }
  log(`| ${id} | ${pct(usedMax[id] || 0)} | ${a150.toFixed(2)} / ${a500.toFixed(2)} | ${w150.toFixed(2)} / ${w500.toFixed(2)} | ${verdict} |`);
}

// 4. One-thing strategies
log('\n## Estrategias de una sola cosa (margen frente a la mezcla)');
const SUP = ['beacon', 'amplifier', 'shield', 'medbay'], TUR = ['pulse', 'flame', 'arc', 'cryo', 'mortar', 'laser', 'rail', 'carrier', 'rocket', 'singularity'], ROB = ['soldier', 'sniper', 'swarm', 'bastion', 'titan', 'halcon', 'mechanic'];
const strategies = { 'solo torretas': [...TUR, ...SUP, 'hatch', 'wall'], 'solo robots': [...ROB, 'pulse'], 'sin apoyo ni reparación': [...TUR, ...ROB.filter(x => x !== 'mechanic')], 'sin compuertas ni barricadas': [...TUR, ...SUP, ...ROB] };
for (const [name, only] of Object.entries(strategies)) {
  const r = S.simulateRun({ ...S.OPTIMAL, only }, {}, { cap: 1000, noWall: true });
  const v = [60, 150, 300, 600].map(x => g(r, x) / g(full, x));
  log(`- ${name}: ${[60, 150, 300, 600].map((x, i) => `${x}: ${v[i].toFixed(2)}`).join(' · ')}`);
  if (name.startsWith('solo') && v.slice(1).some(x => x > 0.6)) flags.push(`«${name}» rinde demasiado (${v.map(x => x.toFixed(2)).join(' / ')}).`);
}

// 5. Real players
const pi = process.argv.indexOf('--players');
if (pi > 0 && process.argv[pi + 1]) {
  log('\n## Jugadores reales');
  const rows = JSON.parse(fs.readFileSync(process.argv[pi + 1], 'utf8'))[0].results;
  for (const row of rows) {
    const s = JSON.parse(row.state_json); let worth = s.scrap || 0;
    for (const st of s.structures || []) if (M.STRUCTURES[st.type]) worth += M.invested(st.type, st.lvl || 1);
    for (const rb of s.robots || []) worth += M.robotInvested(rb.type, rb.lvl || 1, rb.spec);
    for (const h of Object.values(s.hatches || {})) worth += M.hatchInvested(h.lvl || 1);
    // The profile whose economy at that wave matches theirs.
    let best = null; for (const sk of [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1]) { const p = { ...(sk === 1 ? S.OPTIMAL : S.profile(sk)), snap: [Math.max(1, s.wave)] }; S.simulateRun(p, {}, { cap: Math.max(1, s.wave), noWall: true }); const sn = p.snaps[Math.max(1, s.wave)]; if (sn) { const d = Math.abs(Math.log((sn.pool + 1) / (worth + 1))); if (!best || d < best.d) best = { sk, d, raw: sn.raw, pool: sn.pool }; } }
    // Money alone underestimates good players: reaching wave N without losing and without legacy needs at least skillFor(N).
    const reach = !s.legacy && (s.best || 0) >= 10 ? S.skillFor(s.best) : 0;
    log(`- ${row.username}: oleada ${s.wave} (récord ${s.best}), patrimonio ${Math.round(worth).toLocaleString('es-ES')} → por su dinero como el perfil ${best?.sk} (margen ${best ? best.raw.toFixed(2) : '?'}); por dónde ha llegado, habilidad ≥ ${reach.toFixed(2)}${s.stats?.god ? ' (usa God mode: tomar con pinzas)' : ''}`);
    if (best && reach > best.sk + 0.1) log(`  · juega mejor de lo que dice su dinero: tómalo como habilidad ${reach.toFixed(2)}.`);
  }
}

log('\n## Avisos');
if (!flags.length) log('Nada roto ni inútil.'); else for (const f of flags) log(`- ${f}`);
const dir = 'C:/Users/cesar/Desktop/Claude/Datos/deriva';
try { fs.mkdirSync(dir, { recursive: true }); const f = `${dir}/equilibrio-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.md`; fs.writeFileSync(f, out.join('\n')); console.log(`\nInforme: ${f}`); } catch {}
