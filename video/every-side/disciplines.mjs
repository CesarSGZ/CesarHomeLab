// The picture that opens the three disciplines of the page: one Eurodrone in three bands.
// Systems sees through the skin, the programme sees the whole aircraft, and data sees every
// part with its value. The floors come out in the three colours of cv.css (--systems,
// --programme and --data).
//   node disciplines.mjs            writes assets/cv/disciplines.webp
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), tmp = path.join(here, 'renders/disciplines'), out = path.join(root, 'assets/cv/disciplines.webp'); mkdirSync(tmp, { recursive: true });
const PW = process.env.PLAYWRIGHT_DIR || path.resolve(root, '../../../video/showreel-21s/package.json'), { chromium } = createRequire(existsSync(PW) ? PW : path.join(here, 'package.json'))('playwright');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp' };
const server = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root) || !existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(s); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), files = [];
for (const mode of ['systems', 'programme', 'data']) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 400 }, deviceScaleFactor: 4 }); page.on('pageerror', e => console.log('[error]', e.message)); page.on('console', m => { if (m.type() === 'error') console.log('[page]', m.text().slice(0, 600)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/video/every-side/disciplines.html?mode=${mode}`); await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const f = path.join(tmp, `${mode}.png`); await page.screenshot({ path: f }); files.push(f); await page.close();
}
await browser.close(); server.close();
const py = spawnSync('python', ['-c', `import sys
from PIL import Image
ims = [Image.open(f).convert('RGB') for f in sys.argv[2:]]; W, H = ims[0].size; t = W // 3; out = Image.new('RGB', (W, H))
for i, im in enumerate(ims): out.paste(im.crop((i * t, 0, (i + 1) * t, H)), (i * t, 0))
out.resize((2400, 800), Image.LANCZOS).save(sys.argv[1], quality=80, method=6)`, out, ...files], { stdio: 'inherit' }); if (py.status) throw new Error('webp failed');
console.log('disciplines.webp', (statSync(out).size / 1024).toFixed(0), 'KB');
