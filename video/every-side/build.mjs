// Builds the whole film out of short, resumable segments.
//   node build.mjs shots --tag=draft --w=640 --h=360 --n=8        render every missing segment
//   node build.mjs shots --tag=final --w=1920 --h=1080 --n=64     (add --only=open,title to pick scenes)
//   node build.mjs sheet --tag=draft --every=6                    contact sheets of the joined picture
//   node build.mjs mix --tag=final                                picture, titles and music: renders/film.mkv
//   node build.mjs web                                            film.mkv to assets/brief (AV1 and H.264) and a copy for sharing
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FPS = 30, CUT = [['open', 7.2], ['title', 4.8], ['data', 7.2], ['power', 7.2], ['programme', 9.6], ['avionics', 12], ['finale', 12]];
const here = path.dirname(fileURLToPath(import.meta.url)), [mode, ...rest] = process.argv.slice(2), a = Object.fromEntries(rest.map(x => x.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const tag = a.tag || 'draft', dir = path.join(here, 'renders', tag), SEG = +(a.seg || 1.2);
mkdirSync(dir, { recursive: true });
const run = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) throw new Error(`${cmd} failed`); };
export const segments = () => CUT.flatMap(([k, d]) => { const n = Math.round(d / SEG); return Array.from({ length: n }, (_, i) => ({ k, i, from: +(i * SEG).toFixed(4), to: +((i + 1) * SEG).toFixed(4), file: path.join(dir, `${k}-${String(i).padStart(2, '0')}.mkv`) })); });

if (mode === 'shots') {
  const only = a.only ? String(a.only).split(',') : null, t0 = Date.now();
  for (const s of segments()) {
    if (only && !only.includes(s.k)) continue; if (existsSync(s.file) && !a.force) continue;
    const tmp = s.file.replace('.mkv', '.tmp.mkv');
    run('node', [path.join(here, 'render.mjs'), 'clip', `--scene=${s.k}`, `--from=${s.from}`, `--to=${s.to}`, `--w=${a.w || 640}`, `--h=${a.h || 360}`, `--n=${a.n || 8}`, `--crf=${a.crf || 8}`, `--out=${tmp}`]);
    renameSync(tmp, s.file); console.log(`${s.k} ${s.i}  total ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }
}
if (mode === 'shots' || mode === 'join') {
  if (segments().every(s => existsSync(s.file))) {
    const list = path.join(dir, 'list.txt'); writeFileSync(list, segments().map(s => `file '${s.file.replaceAll('\\', '/')}'`).join('\n'));
    run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', path.join(dir, 'picture.mkv')]); rmSync(list); console.log('picture ready');
  }
}
if (mode === 'sheet') run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...(a.from ? ['-ss', String(a.from)] : []), ...(a.to ? ['-to', String(a.to)] : []), '-i', path.join(dir, a.file || 'picture.mkv'), '-vf', `select=not(mod(n\\,${a.every || 6})),scale=${a.w || 384}:-2,tile=${a.tile || '5x8'}`, '-vsync', '0', '-q:v', '3', a.out ? path.resolve(a.out) : path.join(dir, 'sheet-%02d.jpg')]);

// One master with everything in it. The files for the page and for sharing come out of it.
// The limiter works at four times the sample rate, so that no peak goes over -1 dB between samples either.
const LIMIT = '[2:a]aresample=192000,alimiter=limit=0.86:attack=1.5:release=70:level=disabled,aresample=48000';
const film = path.join(here, 'renders/film.mkv'), out = path.resolve(here, '../../assets/brief'), BT = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'], quiet = ['-hide_banner', '-loglevel', 'error', '-y'];
if (mode === 'mix') run('ffmpeg', [...quiet, '-i', path.join(dir, 'picture.mkv'), '-i', path.join(here, 'renders/titles.mov'), '-i', path.join(here, 'audio/score.wav'),
  '-filter_complex', '[1:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le[t];[0:v][t]overlay=format=yuv420p10[v];' + LIMIT + '[a]', '-map', '[v]', '-map', '[a]', '-t', '60', '-c:v', 'libx264', '-preset', 'faster', '-crf', '5', '-pix_fmt', 'yuv420p10le', ...BT, '-c:a', 'pcm_s24le', film]);
if (mode === 'web') {
  const only = a.only ? String(a.only).split(',') : ['av1', 'h264', 'share'], mp4 = ['-movflags', '+faststart', '-metadata', 'title=One aircraft. Seen from every side.', '-metadata', 'artist=César Solla González'], log = path.join(here, 'renders/pass');
  if (only.includes('av1')) run('ffmpeg', [...quiet, '-i', film, '-c:v', 'libsvtav1', '-preset', String(a.preset || 3), '-crf', String(a.crf || 30), '-g', '150', '-svtav1-params', 'tune=0:enable-overlays=1:scd=1', '-pix_fmt', 'yuv420p10le', ...BT, '-c:a', 'aac', '-b:a', '192k', ...mp4, path.join(out, 'mission-brief-av1.mp4')]);
  if (only.includes('h264')) for (const pass of [1, 2]) run('ffmpeg', [...quiet, '-i', film, '-c:v', 'libx264', '-preset', 'slower', '-tune', 'film', '-b:v', '3000k', '-maxrate', '9000k', '-bufsize', '12000k', '-profile:v', 'high', '-level', '4.1', '-aq-mode', '3', '-aq-strength', '0.9', '-vf', 'zscale=dither=error_diffusion,format=yuv420p', '-g', '150', ...BT, '-pass', String(pass), '-passlogfile', log, ...(pass === 1 ? ['-an', '-f', 'null', '-'] : ['-c:a', 'aac', '-b:a', '192k', ...mp4, path.join(out, 'mission-brief.mp4')])]);
  if (only.includes('share')) run('ffmpeg', [...quiet, '-i', film, '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-profile:v', 'high', '-pix_fmt', 'yuv420p', ...BT, '-c:a', 'aac', '-b:a', '320k', ...mp4, path.join(here, 'renders/one-aircraft-every-side.mp4')]);
}
