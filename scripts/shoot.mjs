/**
 * Look at the page the way a visitor meets it: scrolls a section in steps on the hardware GPU, saves a frame at each
 * stop and reports the frame rate while scrolling.
 *
 *   node scripts/shoot.mjs <selector> <outDir> [stops=0,0.25,0.5,0.75,1] [WxH=1440x810] [query=quality=high]
 * `stops` are fractions of the element's own scroll track.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [selector, out, stopsArg = '0,0.25,0.5,0.75,1', sizeArg = '1440x810', query = 'quality=high'] = process.argv.slice(2);
const [width, height] = sizeArg.split('x').map(Number);
const base = process.env.SHOOT_BASE ?? 'http://localhost:3000';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 400)}`));
  await page.addInitScript(() => { sessionStorage.setItem('atf-intro-seen', '1'); });
  await page.goto(`${base}/?${query}`, { waitUntil: 'load', timeout: 120_000 });
  await page.waitForSelector(selector, { state: 'attached' });
  await page.waitForTimeout(1500);
  const track = () => page.evaluate((sel) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return { top: r.top + scrollY, travel: Math.max(0, r.height - innerHeight) };
  }, selector);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), (await track()).top);
  await page.waitForTimeout(3000);
  for (const [i, stop] of stopsArg.split(',').map(Number).entries()) {
    const { top, travel } = await track();
    const fps = await page.evaluate(async (y) => {
      const from = scrollY;
      const start = performance.now();
      let frames = 0;
      while (performance.now() - start < 1100) {
        const k = Math.min(1, (performance.now() - start) / 1000);
        window.scrollTo({ top: from + (y - from) * k, behavior: 'instant' });
        await new Promise(requestAnimationFrame);
        frames += 1;
      }
      return Math.round(frames / ((performance.now() - start) / 1000));
    }, top + travel * stop);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}.png` });
    console.log(`${stop} → ${fps} fps`);
  }
  console.log(errors.length ? [...new Set(errors)].slice(0, 12).join('\n') : 'console clean');
} finally {
  await browser.close();
}
