// Exports the two skies of the live career (assets/cv/sky-*.webp and assets/cv/stage-sky.js).
//   node skies.mjs [--w=3072] [--n=48] [--only=night]
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const out = path.join(root, 'assets/cv'), tmp = path.join(here, 'renders/skies'); mkdirSync(tmp, { recursive: true });
// yaw turns the whole sky around the aircraft to put the light where the composition wants it.
// The night one borrows the clouds of the film but moves the moon aside, so that they stand out against the dawn.
const SKIES = { night: { scene: 'avionics', t: 2.2, yaw: 91, look: { moon: { az: -62, el: 17, c: [.036, .054, .094], disc: 0 }, sunEl: -1.6, con: 1.42, sat: 1.2 } }, gold: { scene: 'programme', t: 3.4, yaw: 167 } };

const PW = process.env.PLAYWRIGHT_DIR || path.resolve(root, '../../../video/showreel-21s/package.json'), { chromium } = createRequire(existsSync(PW) ? PW : path.join(here, 'package.json'))('playwright');
const server = http.createServer((req, res) => { const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(res); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist', '--enable-gpu', '--force-high-performance-gpu', '--disable-gpu-watchdog'] }), page = await browser.newPage();
page.on('pageerror', e => console.log('[error]', e.message)); page.setDefaultTimeout(0);
await page.goto(`http://127.0.0.1:${server.address().port}/video/every-side/skies.html`); await page.waitForFunction(() => document.title === 'ready');
const file = path.join(out, 'stage-sky.js'), old = existsSync(file) ? (await import(pathToFileURL(file))).SKY : {}, SKY = {};
for (const [k, s] of Object.entries(SKIES)) {
  if (args.only && args.only !== k) { SKY[k] = { ...old[k], yaw: s.yaw }; continue; }
  const r = await page.evaluate(o => window.sky(o), { ...s, w: +(args.w || 3072), n: +(args.n || 48) }), a = path.join(tmp, `${k}.png`), b = path.join(tmp, `${k}-light.png`);
  writeFileSync(a, Buffer.from(r.view, 'base64')); writeFileSync(b, Buffer.from(r.map, 'base64'));
  const py = spawnSync('python', ['-c', `import sys; from PIL import Image
Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=${+(args.q || 74)}, method=6); Image.open(sys.argv[3]).convert('RGB').save(sys.argv[4], lossless=True, method=6)`, a, path.join(out, `sky-${k}.webp`), b, path.join(out, `sky-${k}-light.webp`)], { stdio: 'inherit' }); if (py.status) throw new Error('webp failed');
  SKY[k] = { yaw: s.yaw, az: r.az, el: r.el, sun: r.sun, sh: r.sh }; console.log(k, 'ready', (readFileSync(path.join(out, `sky-${k}.webp`)).length / 1024).toFixed(0), 'KB');
}
writeFileSync(file, `// Made by video/every-side/skies.mjs. Light of each sky: sun or moon direction and colour, and nine\n// spherical harmonics of diffuse light, already multiplied by the exposure of the film.\nexport const SKY = ${JSON.stringify(SKY, null, 1).replace(/\[\s+([^\[\]]+?)\s+\]/g, (_, x) => `[${x.replace(/\s+/g, ' ')}]`)};\n`);
await browser.close(); server.close();
