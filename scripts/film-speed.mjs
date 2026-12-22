/**
 * Plays the opening in real time (about 35 s) and prints, for every shot, frames per second, the time spent in our own
 * drawing code and the longest frame. Run it on its own.   node scripts/film-speed.mjs [WxH=1440x900] [from] [to]
 */
import { filmPage } from './lib/film-page.mjs';
const [w, h] = (process.argv[2] ?? '1440x900').split('x').map(Number); const from = Number(process.argv[3] ?? 0); const to = Number(process.argv[4] ?? 31.4);
const { browser, page } = await filmPage(w, h);
console.log(await page.evaluate(async ({ w, h, from, to }) => {
  const { Stage } = await import('/components/film/stage.js'); const { prologue, prologueSets } = await import('/components/film/prologue.js'); const { walk, walkSets } = await import('/components/film/walk.js');
  document.body.innerHTML = ''; const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100vw;height:100vh'; document.body.append(canvas);
  const stage = new Stage(canvas, canvas.getContext('2d', { alpha: false })); stage.size(w, h, 1);
  const lines = []; const step = (name, s) => s.forEach((fn, i) => { const a = performance.now(); fn(); lines.push(`${name} ${i}: ${Math.round(performance.now() - a)} ms`); }); step('film set', prologueSets.steps); step('walk set', walkSets.steps);
  const frame = (T, dt) => { const f = stage.begin(T, dt, 0, 0); if (!prologue(f, T)) walk(f, { street: 0, shaft: 0, reveal: T }); stage.bloom(1); stage.grain(); };
  for (const T of [1.2, 3.2, 4.4, 5.6, 6.9, 8.7, 10.2, 11.7, 12.6, 13.9, 14.9, 16.4, 17.7, 19.2, 21.5, 23.4, 25, 26.2, 27.8, 28.7]) { frame(T, 0); await new Promise((r) => setTimeout(r, 30)); }
  const slow = []; const cuts = [0, 2.65, 3.8, 4.85, 6.3, 7.96, 9.3, 10.61, 11.9, 13.27, 14.6, 15.92, 17.2, 18.57, 20.25, 22.85, 25.71, 28.57, 40]; const rows = cuts.map(() => ({ n: 0, ms: 0, js: 0, worst: 0 }));
  await new Promise((r) => setTimeout(r, 500)); let last = await new Promise(requestAnimationFrame); const t0 = last;
  for (;;) { const now = await new Promise(requestAnimationFrame); const T = from + (now - t0) / 1000; if (T > to) break; const dt = now - last; last = now; const a = performance.now(); frame(T, Math.min(0.05, dt / 1000)); const js = performance.now() - a; const r = rows[cuts.findIndex((c) => c > T) - 1]; r.n += 1; r.ms += dt; r.js += js; r.worst = Math.max(r.worst, dt); if (dt > 45) slow.push(`${T.toFixed(2)}s ${Math.round(dt)}ms`); }
  rows.forEach((r, i) => { if (r.n) lines.push(`${String(cuts[i]).padStart(6)}s  ${String(Math.round((r.n * 1000) / r.ms)).padStart(3)} fps   js ${(r.js / r.n).toFixed(1).padStart(5)} ms   longest ${Math.round(r.worst)} ms`); });
  lines.push(`frames over 45 ms: ${slow.join(', ') || 'none'}`); return lines.join('\n');
}, { w, h, from, to }));
await browser.close();
