/** One shot in isolation while it is being built: node scripts/film-shot.mjs out.png WxH cols module function argsExpr T … */
import { filmPage } from './lib/film-page.mjs';
const [out, size, cols, mod, fn, args, ...times] = process.argv.slice(2); const [w, h] = size.split('x').map(Number);
const { browser, page } = await filmPage(+cols * (w + 6), Math.ceil(times.length / +cols) * (h + 6));
await page.evaluate(async ({ w, h, mod, fn, args, times }) => {
  const st = await import('/components/film/stage.js'); const city = await import('/components/film/city.js'); const brush = await import('/components/film/brush.js'); const m = await import(`/components/film/${mod}.js`);
  const scope = { ...st, ...city, ...brush, ...m }; const extra = new Function(...Object.keys(scope), `return ${args}`)(...Object.values(scope));
  for (const T of times.map(Number)) {
    const canvas = document.createElement('canvas'); document.body.append(canvas); const stage = new st.Stage(canvas, canvas.getContext('2d', { alpha: false })); stage.size(w, h, 1);
    let a = 0; for (let k = 14; k >= 0; k -= 1) { a = performance.now(); m[fn](stage.begin(T - k / 30, 1 / 30, 0, 0), T - k / 30, ...extra); }
    stage.bloom(1); stage.grain(); canvas.getContext('2d').getImageData(0, 0, 1, 1); console.log(`${T}: ${(performance.now() - a).toFixed(1)} ms`);
  }
}, { w, h, mod, fn, args, times });
await page.screenshot({ path: out }); await browser.close();
