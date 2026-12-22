/**
 * Many places in one page load: node scripts/shoot-many.mjs <outDir> <WxH> <selector@vh> …   (vh = screens past the element's top)
 * Scrolls to each, lets its animation run, saves a frame and reports the frame rate there. PORT base via SHOOT_BASE.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [out, size, ...places] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, ...(process.env.REDUCED ? { reducedMotion: 'reduce' } : {}) });
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 400)}`));
  await page.addInitScript(() => { sessionStorage.setItem('atf-intro-seen', '1'); });
  await page.goto(`${process.env.SHOOT_BASE ?? 'http://localhost:3000'}/?quality=high`, { waitUntil: 'load', timeout: 120_000 });
  await page.waitForTimeout(2500);
  for (const [i, place] of places.entries()) {
    const [selector, at = '0'] = place.split('@');
    const fps = await page.evaluate(async ([sel, k]) => {
      const go = (e) => window.scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY + (k + e) * innerHeight, behavior: 'instant' });
      const start = performance.now();
      let frames = 0;
      while (performance.now() - start < 1300) { go(Math.min(0, (performance.now() - start) / 1000 - 1) * 0.35); await new Promise(requestAnimationFrame); frames += 1; }
      return Math.round(frames / 1.3);
    }, [selector, Number(at)]);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}.png` });
    console.log(`${place} → ${fps} fps`);
  }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(wide > 0 ? `OVERFLOW ${wide}px` : 'no sideways overflow');
  console.log(errors.length ? [...new Set(errors)].slice(0, 12).join('\n') : 'console clean');
} finally {
  await browser.close();
}
