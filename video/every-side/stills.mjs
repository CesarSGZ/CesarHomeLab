// The still pictures of the page, all taken from the film: one per chapter of the career (for browsers
// without 3D), the poster of the film and the picture that links to the page show when shared.
//   node stills.mjs                     node stills.mjs --only=share
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), only = (process.argv.find(x => x.startsWith('--only=')) || '').slice(7), want = k => !only || only.split(',').includes(k);
const run = (cmd, args) => { if (spawnSync(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'] }).status) throw new Error(`${cmd} failed`); };
const frame = (film, t, w, q, out) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(t), '-i', path.join(here, 'renders', film), '-frames:v', '1', '-vf', `scale=${w}:-2:flags=lanczos:in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj420p`, '-q:v', String(q), '-update', '1', path.join(root, out)]);

// Seconds of the film, without its titles.
const CHAPTERS = { avionics: [39.2, 3], programme: [30.6, 4], power: [22.4, 3], data: [16.4, 4] };
// The parts in order, on the floor of the chapter or project they stand for: steel for consulting, dark green for programmes.
const FLOORS = { consulting: '[.118,.154,.206]', parts: '[.115,.147,.020]' };
mkdirSync(path.join(root, 'assets/cv/stills'), { recursive: true });
if (want('chapters')) for (const [k, [t, q]] of Object.entries(CHAPTERS)) frame('final/picture.mkv', t, 1280, q, `assets/cv/stills/${k}.jpg`);
if (want('floors')) for (const [k, floor] of Object.entries(FLOORS)) {
  const big = path.join(here, `renders/${k}.png`); run('node', [path.join(here, 'render.mjs'), 'still', '--scene=data', '--t=2', '--w=1920', '--h=1080', '--n=96', `--set={FLOOR:${floor}}`, `--out=${big}`]);
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', big, '-vf', 'scale=1280:-2:flags=lanczos,format=yuvj420p', '-q:v', '4', '-update', '1', path.join(root, `assets/cv/stills/${k}.jpg`)]);
}
if (want('poster')) frame('final/picture.mkv', 50.4, 1280, 3, 'assets/brief/mission-brief-poster.jpg');

if (want('share')) {
  const big = path.join(here, 'renders/share.png'); run('node', [path.join(here, 'render.mjs'), 'still', '--scene=share', '--t=0', '--w=2400', '--h=1260', '--n=96', `--out=${big}`]);
  const PW = process.env.PLAYWRIGHT_DIR || path.resolve(root, '../../../video/showreel-21s/package.json'), { chromium } = createRequire(existsSync(PW) ? PW : path.join(here, 'package.json'))('playwright');
  const b = await chromium.launch({ channel: 'msedge', headless: true }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=B612:wght@700&display=block"><style>body{margin:0;height:630px;overflow:hidden;background:linear-gradient(0deg,rgb(24 16 12 / .5),transparent 42%),url(data:image/png;base64,${readFileSync(big).toString('base64')}) 0 0/1200px 630px;color:#fff;font:700 40px/1.15 B612}p{position:absolute;left:124px;bottom:66px;margin:0;text-shadow:0 1px 18px rgb(20 12 8 / .5)}</style><p>Aerospace Systems Engineer</p>`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(root, 'assets/cv/share.jpg'), type: 'jpeg', quality: 88 }); await b.close();
}
console.log('stills ready');
