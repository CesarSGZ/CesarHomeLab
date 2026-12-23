// Renders the four background loops of the web page (day or night, wide or tall).
//   node loops.mjs [--only=hero-day-wide] [--n=32]   render and export
//   node loops.mjs --web                            only export again to assets/cv
// Each clip starts 1.2 s early; its last 1.2 s dissolve into that lead-in, so
// the camera and the letters match and only the drifting clouds are blended.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), a = Object.fromEntries(process.argv.slice(2).map(x => x.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const dir = path.join(here, 'renders', 'loops'), LEAD = 1.2, DUR = 12, SEG = 1.2; mkdirSync(dir, { recursive: true });
const run = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) throw new Error(`${cmd} failed`); };
const t0 = Date.now(), all = ['hero-night-wide', 'hero-night-tall', 'hero-day-wide', 'hero-day-tall'];
// What the page loads: a small H.264 file and its first frame as the poster.
function web(k) {
  const from = path.join(dir, `${k}.mkv`), to = path.resolve(here, '../../assets/cv', k), size = k.endsWith('tall') ? 'scale=864:1536:flags=lanczos,' : '', bt = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', from, '-an', '-vf', `${size}format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '24', '-profile:v', 'high', '-level', '4.1', '-x264-params', 'aq-mode=3:aq-strength=0.9:keyint=180:deblock=-1,-1', ...bt, '-movflags', '+faststart', `${to}.mp4`]);
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', from, '-vf', `${size}scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj420p`, '-frames:v', '1', '-q:v', '4', `${to}.jpg`]);
  console.log(`${k} exported`);
}
for (const k of a.only ? String(a.only).split(',') : all) {
  if (a.web) { web(k); continue; }
  const [w, h] = k.endsWith('tall') ? [1080, 1920] : [1920, 1080], parts = [];
  for (let i = 0; i < Math.round((DUR + LEAD) / SEG); i++) {
    const f = path.join(dir, `${k}-${String(i).padStart(2, '0')}.mkv`), tmp = f.replace('.mkv', '.tmp.mkv'); parts.push(f); if (existsSync(f)) continue;
    run('node', [path.join(here, 'render.mjs'), 'clip', `--scene=${k}`, `--from=${(i * SEG - LEAD).toFixed(4)}`, `--to=${((i + 1) * SEG - LEAD).toFixed(4)}`, `--w=${w}`, `--h=${h}`, `--n=${a.n || 32}`, '--crf=9', `--out=${tmp}`]); renameSync(tmp, f);
  }
  const list = path.join(dir, `${k}.txt`); writeFileSync(list, parts.map(f => `file '${f.replaceAll('\\', '/')}'`).join('\n'));
  const fr = 30, L = LEAD * fr, D = DUR * fr;
  // Frames 0..L-1 are the lead-in, L..L+D-1 the loop.
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-filter_complex',
    `[0:v]split=3[x][y][z];[x]trim=start_frame=${L}:end_frame=${D},setpts=PTS-STARTPTS[body];[y]trim=start_frame=${D}:end_frame=${D + L},setpts=PTS-STARTPTS[tail];[z]trim=start_frame=0:end_frame=${L},setpts=PTS-STARTPTS[lead];[tail][lead]blend=all_expr='A*(1-(N+0.5)/${L})+B*((N+0.5)/${L})'[mix];[body][mix]concat=n=2:v=1[o]`,
    '-map', '[o]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '8', '-profile:v', 'high10', '-pix_fmt', 'yuv420p10le', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', path.join(dir, `${k}.mkv`)]);
  web(k); console.log(`${k} ready  total ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
