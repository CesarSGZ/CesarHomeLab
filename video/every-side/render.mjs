// Offline renderer: serves the repo, drives headless Edge on the GPU and pipes
// 16-bit frames into ffmpeg. Usage:
//   node render.mjs still --scene=hangar --t=1.2 --w=960 --h=540 --n=16 --out=x.jpg
//   node render.mjs sheet --scene=hangar --times=0,1,2,3 --tile=2x2 --out=x.jpg
//   node render.mjs clip  --scene=open --from=0 --to=5 --n=32 --w=1920 --h=1080 --out=x.mkv
import http from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const args = Object.fromEntries(process.argv.slice(3).map(a => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true])), mode = process.argv[2];
const W = +(args.w || 960), H = +(args.h || 540), N = +(args.n || 16), FPS = +(args.fps || 30), out = path.resolve(args.out || 'out.jpg');
mkdirSync(path.dirname(out), { recursive: true });

const PW = process.env.PLAYWRIGHT_DIR || path.resolve(root, '../../../video/showreel-21s/package.json');
const { chromium } = createRequire(existsSync(PW) ? PW : path.join(here, 'package.json'))('playwright');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
let sink = null;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/frame') {
    const parts = [];
    req.on('data', d => parts.push(d)).on('end', () => { const b = Buffer.concat(parts); if (sink.write(b)) res.end('ok'); else sink.once('drain', () => res.end('ok')); });
    return;
  }
  const f = path.join(root, decodeURIComponent(u.pathname)), file = existsSync(f) && statSync(f).isDirectory() ? path.join(f, 'index.html') : f;
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const raw = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-'];
const enc = mode === 'clip'
  ? [...raw, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p10le', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(args.crf || 8), '-profile:v', 'high10', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out]
  : [...raw, ...(mode === 'sheet' ? ['-vf', `tile=${args.tile || '2x2'}`] : []), '-frames:v', '1', '-q:v', '2', '-update', '1', out];
const ff = spawn('ffmpeg', enc, { stdio: ['pipe', 'inherit', 'inherit'] });
sink = ff.stdin;
sink.on('error', () => {});
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist', '--enable-gpu', '--force-high-performance-gpu', '--disable-gpu-watchdog'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text().slice(0, 1800)); });
page.on('pageerror', e => console.log('[error]', e.message));
page.setDefaultTimeout(0);
if (args.set) await page.addInitScript(`Object.assign(globalThis, ${args.set})`);
await page.goto(`${base}/video/every-side/index.html?w=${W}&h=${H}`);
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
const shot = (t, i) => page.evaluate(o => window.film.render(o), { scene: args.scene, t, i, N, fps: FPS, shutter: +(args.shutter || .5), url: '/frame' });
const t0 = Date.now();
if (mode === 'list') console.log(await page.evaluate(() => window.film.list()));
else if (mode === 'clip') {
  const a = Math.round(+(args.from || 0) * FPS), b = Math.round(+args.to * FPS);
  for (let i = a; i < b; i++) { await shot(i / FPS, i); if ((i - a) % 30 === 29) console.log(`${args.scene} ${i - a + 1}/${b - a}  ${((Date.now() - t0) / (i - a + 1)).toFixed(0)} ms/frame`); }
} else { let i = 0; for (const t of String(args.times ?? args.t ?? 0).split(',')) await shot(+t, i++); }
sink.end();
await new Promise(r => ff.once('close', r));
await browser.close(); server.close();
console.log(`${out}  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
