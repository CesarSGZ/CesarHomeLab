// Prints cv.html to the two PDFs of the site: the CV as it is before 1 February 2027 and after.
// The page offers the right one each day. Run it after `node scripts/build-cv.mjs`.
//   node scripts/build-cv-pdf.mjs
// Needs Playwright and Microsoft Edge; set PLAYWRIGHT_DIR to a package.json next to a Playwright install.
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDF_DATES, pdfSource } from './build-cv.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), near = [process.env.PLAYWRIGHT_DIR, path.join(root, 'video/showreel-21s/package.json'), path.resolve(root, '../../../video/showreel-21s/package.json')].find(p => p && existsSync(path.join(path.dirname(p), 'node_modules/playwright')));
if (!near) throw new Error('Playwright not found: set PLAYWRIGHT_DIR'); const { chromium } = createRequire(near)('playwright');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.svg': 'image/svg+xml', '.css': 'text/css' };
const server = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(s); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
for (const [name, date] of Object.entries(PDF_DATES)) {
  const page = await browser.newPage(); page.on('pageerror', e => { throw e; });
  await page.goto(`http://127.0.0.1:${server.address().port}/cv.html?date=${date}`, { waitUntil: 'networkidle' }); await page.waitForSelector('html[data-ready]', { state: 'attached' }); await page.evaluate(() => document.fonts.ready);
  if (!await page.evaluate(() => document.fonts.check('700 12px B612'))) throw new Error('the B612 font did not load');
  const file = path.join(root, 'assets/cv', name); await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true }); await page.close(); console.log(`${name}  ${(statSync(file).size / 1024).toFixed(0)} KB`);
}
writeFileSync(path.join(root, 'assets/cv/pdf-source.json'), JSON.stringify({ about: 'Fingerprint of the CV the PDFs were printed from. Written by scripts/build-cv-pdf.mjs.', source: pdfSource(readFileSync(path.join(root, 'cv.html'), 'utf8')) }, null, 2) + '\n');
await browser.close(); server.close();
