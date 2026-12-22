// Renders the /resume/ page of the static export to public/resume.pdf using the print stylesheet.
// Run `npm run build` first, then `npm run resume:pdf`, and set profile.resume to '/resume.pdf'.
import { createServer } from 'node:http';
import { copyFile, mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'out');
const target = join(root, 'public', 'resume.pdf');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain' };

async function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = join(out, clean);
  if (!candidate.startsWith(out)) return null;
  try {
    const info = await stat(candidate);
    return info.isDirectory() ? join(candidate, 'index.html') : candidate;
  } catch {
    return null;
  }
}

try { await stat(join(out, 'resume', 'index.html')); } catch {
  console.error('out/resume/index.html is missing. Run `npm run build` first.');
  process.exit(1);
}

const server = createServer(async (request, response) => {
  const file = await resolveFile(request.url ?? '/');
  if (!file) { response.writeHead(404).end('Not found'); return; }
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  response.end(await readFile(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const { port } = server.address();

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
  await page.goto(`http://127.0.0.1:${port}/resume/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  await mkdir(dirname(target), { recursive: true });
  await page.pdf({ path: target, format: 'A4', printBackground: true, preferCSSPageSize: true });
  console.log(`Wrote ${target}`);
  try { await copyFile(target, join(out, 'resume.pdf')); } catch { /* out/ is rebuilt by the next build */ }
} finally {
  await browser.close();
  server.close();
}
