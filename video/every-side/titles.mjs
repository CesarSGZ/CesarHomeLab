// Renders captions.html to a transparent video (or to one PNG with --t=).
//   node titles.mjs --out=renders/titles.mov        node titles.mjs --t=37 --out=x.png
import http from 'node:http';
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), a = Object.fromEntries(process.argv.slice(2).map(x => x.replace(/^--/, '').split('='))), out = path.resolve(a.out), FPS = 30, DUR = 60;
const PW = process.env.PLAYWRIGHT_DIR || path.resolve(root, '../../../video/showreel-21s/package.json'), { chromium } = createRequire(existsSync(PW) ? PW : path.join(here, 'package.json'))('playwright');
const server = http.createServer((q, r) => { const f = path.join(here, new URL(q.url, 'http://x').pathname); if (!f.startsWith(here) || !existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); createReadStream(f).pipe(r); }).listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true }), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('[error]', e.message)); await page.goto(`http://127.0.0.1:${server.address().port}/captions.html`); await page.waitForFunction(() => document.title === 'ready');
const shot = () => page.screenshot({ omitBackground: true, type: 'png' });
if (a.t !== undefined) for (const t of String(a.t).split(',')) { await page.evaluate(x => { window.at(x); }, +t); writeFileSync(a.t.includes(',') ? out.replace('.png', `_${t}.png`) : out, await shot()); }
else {
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-r', String(FPS), '-i', '-', '-c:v', 'copy', out], { stdio: ['pipe', 'inherit', 'inherit'] }); let last = '', buf = null, n = 0;
  for (let i = 0; i < DUR * FPS; i++) { const k = await page.evaluate(x => window.at(x), i / FPS); if (k !== last || !buf) { buf = await shot(); last = k; n++; } if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise(r => ff.once('close', r)); console.log(`${out}  ${n} different frames`);
}
await browser.close(); server.close();
