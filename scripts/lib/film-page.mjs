/** A browser page that can import the film's modules straight from src (nothing is written to disk). */
import { chromium } from 'playwright';
import ts from 'typescript';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** For scripts/film-cost.mjs: lets the page turn one kind of drawing off, to see what it costs. */
const withSwitches = (code) => {
  let out = code.replace('const marks = ', 'const marks = !globalThis.__off?.brush && ');
  for (const name of ['figure', 'cels', 'glow', 'drift', 'emit']) out = out.replace(new RegExp(`(export function ${name}\\([^{]*\\{)`), `$1 if (globalThis.__off?.${name}) return;`);
  return out.replace('export const put = (f, pic, x, y, w, h) =>', 'export const put = (f, pic, x, y, w, h) => globalThis.__off?.put ? undefined :');
};

export async function filmPage(width, height, switches = false) {
  const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 500)));
  page.on('console', (m) => { if (m.type() !== 'debug') console.log(m.text().slice(0, 500)); });
  await page.route('http://film.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#333;display:flex;flex-wrap:wrap;gap:6px;align-content:start"></body>' });
    const file = ['.ts', '.tsx'].map((x) => resolve('src', `.${path.replace(/\.js$/, '')}${x}`)).find(existsSync);
    if (!file) return route.fulfill({ status: 404, body: '' });
    const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
      .replace(/from '@\/([^']+)'/g, "from '/$1.js'").replace(/from '(\.[^']+)'/g, "from '$1.js'").replace(/from 'react'/g, "from '/react.js'");
    return route.fulfill({ contentType: 'text/javascript', body: switches && path.endsWith('/stage.js') ? withSwitches(code) : code });
  });
  // The store imports React for its hook; the film only reads plain values from it.
  await page.route('http://film.test/react.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const useSyncExternalStore = () => {};' }));
  await page.goto('http://film.test/');
  return { browser, page };
}
