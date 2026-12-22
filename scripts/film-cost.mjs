/** What each kind of drawing costs in a shot: hold the film at a second and switch one thing off at a time.   node scripts/film-cost.mjs 4.4 9 … */
import { filmPage } from './lib/film-page.mjs';
const times = process.argv.slice(2).map(Number);
const { browser, page } = await filmPage(1440, 900, true);
await page.evaluate(() => { globalThis.__off = {}; });
console.log(await page.evaluate(async ({ times }) => {
  const { Stage } = await import('/components/film/stage.js'); const { prologue, prologueSets } = await import('/components/film/prologue.js'); const { walk } = await import('/components/film/walk.js');
  prologueSets.prepare(); document.body.innerHTML = ''; const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100vw;height:100vh'; document.body.append(canvas);
  const stage = new Stage(canvas, canvas.getContext('2d', { alpha: false })); stage.size(1440, 900, 1); const lines = []; const off = globalThis.__off;
  const run = async (T, ms) => { let n = 0; let js = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { await new Promise(requestAnimationFrame); const a = performance.now(); const t = T + ((a - t0) / 1000) * 0.5; const f = stage.begin(t, 1 / 60, 0, 0); if (!prologue(f, t)) walk(f, { street: 0, shaft: 0, reveal: t }); stage.bloom(1); stage.grain(); js += performance.now() - a; n += 1; } return `${String(Math.round((n * 1000) / ms)).padStart(3)} fps ${(js / n).toFixed(1).padStart(5)} ms`; };
  for (const T of times) { await run(T, 500); const row = [`${T}s`.padEnd(6), `all ${await run(T, 900)}`]; for (const k of ['cels', 'glow', 'drift', 'put', 'emit']) { off[k] = true; await run(T, 150); row.push(`no ${k} ${await run(T, 700)}`); off[k] = false; } lines.push(row.join(' | ')); }
  return lines.join('\n');
}, { times }));
await browser.close();
