// What the players actually do, wave by wave (table deriva_waves, one row per wave played, written by the game).
//   npx wrangler d1 execute cesar-mission-control --remote --json --command "SELECT username, wave, won, created_at, record_json FROM deriva_waves" > Datos/deriva/waves-AAAAMMDD.json
//   node tools/deriva-sim/telemetry.mjs Datos/deriva/waves-AAAAMMDD.json
// Per player: pace (waves a day), how hard each stretch of 50 waves was (defeats, reactor at the end, pieces lost, time), the
// milestones (attempts and result), what kills the reactor, and what the defence is made of. Use it with balance.mjs: the
// simulator says what should happen, this says what did.
import fs from 'node:fs';

const file = process.argv[2];
if (!file) { console.log('Uso: node tools/deriva-sim/telemetry.mjs <waves.json>'); process.exit(1); }
const rows = JSON.parse(fs.readFileSync(file, 'utf8'))[0].results.map(r => ({ ...r, rec: JSON.parse(r.record_json) }));
const by = new Map(); for (const r of rows) { if (!by.has(r.username)) by.set(r.username, []); by.get(r.username).push(r); }
const pct = v => `${Math.round(v * 100)} %`, avg = a => (a.length ? a.reduce((t, v) => t + v, 0) / a.length : 0);
const out = [`# DERIVA · lo que han jugado · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`];
for (const [name, list] of by) {
  list.sort((a, b) => a.created_at - b.created_at);
  const real = list.filter(r => !r.rec.god), days = Math.max(1 / 24, (list.at(-1).created_at - list[0].created_at) / 864e5);
  out.push(`\n## ${name}\n${real.length} oleadas registradas (${list.length - real.length} con God mode, fuera del análisis), de la ${list[0].wave} a la ${list.at(-1).wave}; ritmo ≈ ${Math.round(real.length / days)} oleadas al día.`);
  out.push('| tramo | jugadas | derrotas | reactor al acabar | piezas perdidas | robots caídos | duración |\n|---|---|---|---|---|---|---|');
  const bands = new Map(); for (const r of real) { const k = Math.floor((r.wave - 1) / 50) * 50 + 1; if (!bands.has(k)) bands.set(k, []); bands.get(k).push(r.rec); }
  for (const [k, recs] of [...bands].sort((a, b) => a[0] - b[0])) {
    out.push(`| ${k}–${k + 49} | ${recs.length} | ${pct(recs.filter(x => !x.won).length / recs.length)} | ${pct(avg(recs.map(x => x.core)))} | ${Math.round(avg(recs.map(x => x.lost)))} | ${Math.round(avg(recs.map(x => x.robots)))} | ${Math.round(avg(recs.map(x => x.secs)))} s |`);
  }
  const hitos = real.filter(r => r.rec.sp);
  if (hitos.length) out.push(`Hitos: ${hitos.map(r => `${r.wave} ${r.rec.sp} ${r.rec.won ? 'superado' : 'perdido'} (intento ${r.rec.attempt}, reactor ${pct(r.rec.core)})`).join(' · ')}`);
  const losses = real.filter(r => !r.rec.won);
  if (losses.length) { const killers = {}; for (const r of losses) for (const [t, v] of r.rec.coreBy) killers[t] = (killers[t] || 0) + v; out.push(`Derrotas en: ${losses.map(r => r.wave).join(', ')}. Lo que más daño hizo al reactor: ${Object.entries(killers).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t).join(', ')}.`); }
  const last = real.at(-1)?.rec; if (last) {
    const t = Object.entries(last.build.turrets).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '), ro = Object.entries(last.build.robots).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
    out.push(`Defensa en la ${last.n}: torretas ${t || 'ninguna'} (nivel medio ${last.build.lvl}), ${last.build.walls} barricadas, compuertas nivel ${last.build.hatchLvl}, reactor ${last.build.reactor}; robots ${ro || 'ninguno'}.`);
    out.push(`Daño en la última: torretas ${pct(last.dmg.turret)}, robots ${pct(last.dmg.robot)}, él ${pct(last.dmg.player)}, aliados ${pct(last.dmg.ally)}. Ahorros: ${last.eco.scrap.toExponential(2)} de chatarra, ${last.eco.shards.toExponential(2)} esquirlas.`);
  }
  // Unit by unit (rows written since the units were added): who does the work, where, and what dies.
  const lu = [...real].reverse().find(r => r.rec.units?.turrets?.length || r.rec.units?.robots?.length)?.rec;
  if (lu) {
    const U = lu.units, e = v => Number(v).toExponential(1);
    const total = U.turrets.reduce((t, x) => t + x[4], 0) + U.robots.reduce((t, x) => t + x[4], 0) + (U.allies?.dmg || 0) + (U.player?.dmg || 0) || 1;
    const per = {}; for (const [type, , , lvl, dmg, kills, alive] of U.turrets) { const p = per[type] ||= { n: 0, lvl: 0, dmg: 0, kills: 0, dead: 0 }; p.n++; p.lvl += lvl; p.dmg += dmg; p.kills += kills; p.dead += alive ? 0 : 1; }
    out.push(`\nUnidad a unidad en la ${lu.n} (${U.turrets.length} torretas, ${U.walls.length} barricadas, ${U.robots.length} robots, ${U.fallen.length} caídos):`);
    out.push('| torreta | cuántas | nivel medio | daño (% del total) | daño por unidad | bajas | destruidas |\n|---|---|---|---|---|---|---|');
    for (const [t, p] of Object.entries(per).sort((a, b) => b[1].dmg - a[1].dmg)) out.push(`| ${t} | ${p.n} | ${Math.round(p.lvl / p.n)} | ${pct(p.dmg / total)} | ${e(p.dmg / p.n)} | ${p.kills} | ${p.dead} |`);
    const zones = {}; for (const t of U.turrets) { const z = zones[t[7] || '?'] ||= { n: 0, dmg: 0 }; z.n++; z.dmg += t[4]; }
    out.push(`Por zona: ${Object.entries(zones).sort((a, b) => b[1].dmg - a[1].dmg).map(([z, v]) => `${z} ${v.n} torretas, ${pct(v.dmg / total)}`).join(' · ')}.`);
    const idle = U.turrets.filter(t => t[6] && !t[4]).length; if (idle) out.push(`${idle} torretas vivas no dispararon nada.`);
    if (U.robots.length) out.push(`Robots: ${U.robots.slice().sort((a, b) => b[4] - a[4]).slice(0, 8).map(r => `${r[0]} nv ${r[1]}${r[2] ? ` ${r[2]}` : ''} (${r[3] || 'libre'}): ${pct(r[4] / total)}${r[6] ? `, reparó ${e(r[6])}` : ''}`).join(' · ')}.`);
    out.push(`Marines aliados: ${U.allies.landed} (${U.allies.squads} escuadrones), ${pct(U.allies.dmg / total)}. Él: ${pct(U.player.dmg / total)}${U.player.dead ? ', cayó' : ''}. Compuertas: ${U.hatches.map(h => `${h[0]} ${h[1]}${h[2] ? '' : ' rota'}`).join(', ')}.`);
  }
}
const text = out.join('\n'); console.log(text);
const dir = 'C:/Users/cesar/Desktop/Claude/Datos/deriva';
try { fs.mkdirSync(dir, { recursive: true }); const f = `${dir}/jugado-${new Date().toISOString().slice(0, 10)}.md`; fs.writeFileSync(f, text); console.log(`\nInforme: ${f}`); } catch {}
