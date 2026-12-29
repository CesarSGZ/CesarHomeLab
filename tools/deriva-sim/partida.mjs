// DERIVA: whole games played by themselves on the REAL engine, without a browser (tests/helpers/sin-pantalla.mjs), several at the same time.
//   node tools/deriva-sim/partida.mjs nueva --hasta 60                          a new game from wave 1
//   node tools/deriva-sim/partida.mjs save.json --oleadas 9 --manos 0.7         nine waves from where that save stands
//   node tools/deriva-sim/partida.mjs a.json b.json c.json --oleadas 5 --a 6    one process each, six at a time
// Options: --hasta N, --oleadas N, --manos 0..1 (how good the player is), --ahorro 0..1, --fusion 1 (joins equal turrets in fours), --semilla N, --desde N (start at that wave with what the save has),
// --motor DIR (the control/ folder of another copy of the game, to compare two versions), --minutos N (real minutes at most), --json file (rows, falls and saves). The table says what matters: does it win, how low the reactor got, how much of
// the wave is spent waiting for the last ones (cola), what was lost and what a step costs (ms).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const args = process.argv.slice(2), files = [], o = { hasta: 3000, oleadas: 1e9, manos: 0.7, ahorro: 1, fusion: 0, semilla: 1, desde: 0, minutos: 20, json: '', motor: '', a: Math.max(2, Math.floor(os.cpus().length / 2) - 1) };
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) { const k = args[i].slice(2); o[k] = k === 'json' || k === 'motor' ? args[++i] : +args[++i]; } else files.push(args[i]);
try { os.setPriority(os.constants.priority.PRIORITY_LOW); } catch {}
const head = f => path.basename(f).replace(/\.json$/, '');
export const line = r => `${String(r.n).padStart(5)} ${r.won ? 'gana  ' : r.stuck ? 'ATASCO' : 'PIERDE'} ${String(r.secs).padStart(4)}s cola ${String(r.tail).padStart(3)} reactor ${r.core.toFixed(2)} pico ${String(r.peak).padStart(3)} pierde ${String(r.lost).padStart(4)}/${r.of} robots ${r.rob}/${r.robs} daño tú ${r.you} rob ${r.rb} ali ${r.ally} ${(r.ms / (r.secs / 0.05)).toFixed(1)} ms/paso${r.sp ? ' · ' + r.sp : ''}`;
if (files.length > 1) {
  const me = fileURLToPath(import.meta.url), queue = [...files], rest = Object.entries(o).filter(([k, v]) => k !== 'a' && k !== 'json' && v !== '').flatMap(([k, v]) => [`--${k}`, String(v)]);
  const next = () => new Promise(done => { const f = queue.shift(); if (!f) return done(); let out = ''; const c = spawn(process.execPath, [me, f, ...rest, ...(o.json ? ['--json', path.join(o.json, `${head(f)}.json`)] : [])], { stdio: ['ignore', 'pipe', 'pipe'] }); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', async () => { process.stdout.write(out); await next(); done(); }); });
  await Promise.all(Array.from({ length: Math.min(o.a, files.length) }, next));
} else {
  const { station } = await import('../../tests/helpers/sin-pantalla.mjs'), { start } = await import('./career.js'), { g, M, errors } = await station(null, o.motor ? `${pathToFileURL(path.resolve(o.motor)).href}/` : undefined);
  const save = !files[0] || files[0] === 'nueva' ? M.newSave() : JSON.parse(fs.readFileSync(files[0])); if (o.desde) { save.wave = o.desde - 1; save.best = Math.max(save.best || 0, save.wave); }
  const t0 = Date.now(), rows = []; const stop = () => { if (globalThis.__career && Date.now() - t0 > o.minutos * 6e4) globalThis.__career.stop = true; };
  const out = await start(g, M, save, { to: Math.min(o.hasta, o.oleadas < 1e8 ? 1e9 : o.hasta), hands: o.manos, thrift: o.ahorro, fuse: o.fusion, seed: o.semilla, stopAfter: o.oleadas, onWave: r => { rows.push(line(r)); stop(); } });
  console.log(`== ${head(files[0] || 'nueva')}: ${rows.length} combates, ${out.falls.length} caídas${out.falls.length ? ` (${out.falls.map(f => f.at).join(', ')})` : ''}, ${((Date.now() - t0) / 1000).toFixed(0)} s${out.error ? ` · ERROR ${out.error}` : ''}`); console.log(rows.join('\n')); for (const e of [...new Set(errors)].slice(0, 4)) console.log('  ! ', e.slice(0, 400));
  if (o.json) fs.writeFileSync(o.json, JSON.stringify({ rows: out.rows, falls: out.falls, saves: out.saves, end: out.end, errors: errors.slice(0, 20) }));
  process.exit(0);
}
