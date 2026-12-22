/** What each part of the walk costs: frames per second with one thing switched off at a time. node scripts/film-bench.mjs [street=0.3] */
import { chromium } from 'playwright';
import ts from 'typescript';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const street = Number(process.argv[2] ?? 0.3);
const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 500)));
await page.route('http://film.test/**', async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' });
  const file = ['.ts', '.tsx'].map((x) => resolve('src', `.${path.replace(/\.js$/, '')}${x}`)).find(existsSync);
  if (!file) return route.fulfill({ status: 404, body: '' });
  let code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText.replace(/from '@\/([^']+)'/g, "from '/$1.js'").replace(/from '(\.[^']+)'/g, "from '$1.js'").replace(/from 'react'/g, "from '/react.js'");
  return route.fulfill({ contentType: 'text/javascript', body: code });
});
await page.route('http://film.test/react.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const useSyncExternalStore = () => {};' }));
await page.goto('http://film.test/');
console.log(await page.evaluate(async (street) => {
  const { Stage } = await import('/components/film/stage.js');
  const { walk, walkSets } = await import('/components/film/walk.js');
  walkSets.prepare();
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100vw;height:100vh'; document.body.append(canvas);
  const c = canvas.getContext('2d', { alpha: false }); const stage = new Stage(canvas, c); stage.size(1440, 900, 1);
  const P = CanvasRenderingContext2D.prototype; const draw = P.drawImage; let blocked = () => false;
  P.drawImage = function (...a) { if (!blocked(this, a)) draw.apply(this, a); };
  let clock = 0; const off = { grain: false, bloom: false };
  const run = async (ms) => { let n = 0; const t0 = performance.now(); let js = 0; while (performance.now() - t0 < ms) { await new Promise(requestAnimationFrame); const a = performance.now(); clock += 1 / 60; const f = stage.begin(clock, 1 / 60, 0, 0); walk(f, { street, shaft: 0, reveal: 99 }); if (!off.bloom) stage.bloom(1); if (!off.grain) stage.grain(); js += performance.now() - a; n += 1; } return `${Math.round((n * 1000) / ms)} fps (js ${(js / n).toFixed(1)} ms)`; };
  await run(1500);
  const lines = [];
  const variant = async (name, on, undo) => { on(); await run(200); lines.push(`${name.padEnd(22)} ${await run(1300)}`); undo(); };
  const none = () => { blocked = () => false; };
  const list = [
    ['no pictures at all', () => { blocked = () => true; }, none],
    ['no fog', () => { blocked = (x, a) => a[0].width === 384; }, none],
    ['no scenery', () => { blocked = (x, a) => a[0].width > 1500; }, none],
    ['no bloom', () => { off.bloom = true; }, () => { off.bloom = false; }],
    ['no grain', () => { off.grain = true; }, () => { off.grain = false; }],
    ['no light buffer', () => { blocked = (x) => x.canvas === stage.light[0]; }, none],
  ];
  const plain = () => variant('everything', () => {}, () => {});
  await plain();
  for (const [i, v] of list.entries()) { await variant(...v); if (i % 2) await plain(); }
  return lines.join('\n');
}, street));
await browser.close();
