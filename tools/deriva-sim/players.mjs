// Where each real player stands: the simulated skill whose economy at their wave matches theirs, and how far that skill gets.
//   node tools/deriva-sim/players.mjs <saves.json>
import fs from 'node:fs';
import * as S from './sim.mjs';
import * as M from '../../control/deriva-model.js';
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))[0].results;
const SK = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.85, 1];
export function worthOf(s) {
  let worth = s.scrap || 0;
  for (const st of s.structures || []) if (M.STRUCTURES[st.type]) worth += M.invested(st.type, st.lvl || 1);
  for (const rb of s.robots || []) worth += M.robotInvested(rb.type, rb.lvl || 1, rb.spec);
  for (const h of Object.values(s.hatches || {})) worth += M.hatchInvested(h.lvl || 1);
  return worth;
}
for (const row of rows) {
  const s = JSON.parse(row.state_json); if ((s.wave || 0) < 5) continue;
  const worth = worthOf(s); let best = null;
  for (const sk of SK) { const p = { ...(sk === 1 ? S.OPTIMAL : S.profile(sk)), snap: [s.wave] }; const r = S.simulateRun(p, {}, { cap: s.wave, noWall: true }); const sn = p.snaps[s.wave]; if (!sn) continue; const d = Math.abs(Math.log((sn.pool + 1) / (worth + 1))); if (!best || d < best.d) best = { sk, d, raw: sn.raw }; }
  // Never underestimate them: whoever got to wave N without losing and without legacy plays at least as well as the profile
  // that walls at N. Money alone says less (good placement turns the same money into a much stronger defence).
  const reach = !s.legacy && (s.best || 0) >= 10 ? S.skillFor(s.best) : 0, sk = Math.max(best?.sk || 0, reach);
  const wall = S.simulateRun(sk >= 1 ? S.OPTIMAL : S.profile(sk), {}, {}).wall;
  console.log(`${row.username}: oleada ${s.wave} · patrimonio ${worth.toExponential(2)} → por su dinero, perfil ${best?.sk} (margen ${best?.raw.toFixed(2)}); por dónde ha llegado, al menos ${reach.toFixed(2)} → habilidad ${sk.toFixed(2)}, que sin legado llega a la ${wall}`);
}
