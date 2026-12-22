/**
 * The opening and the walk as a visitor sees them, text and all.
 *   node scripts/shoot-film.mjs <outDir> <WxH> <stop> …      stop: `t12.5` opening second, `s0.4` street, `d0.5` stairs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [out, size, ...stops] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const base = process.env.SHOOT_BASE ?? 'http://localhost:3000';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 });
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 400)}`));
  await page.goto(`${base}/?debug${process.env.REDUCED ? '&motion=reduce' : ''}`, { waitUntil: 'load', timeout: 120_000 });
  await page.waitForFunction(() => document.documentElement.dataset.world === 'ready' && window.__atfSeek, null, { timeout: 60_000 });
  await page.waitForTimeout(3500);
  const film = stops.filter((s) => s[0] === 't'); const walk = stops.filter((s) => s[0] !== 't');
  for (const stop of film) {
    await page.evaluate((t) => window.__atfSeek(t), Number(stop.slice(1)));
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${out}/${stop}.png` });
  }
  if (walk.length) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    for (const stop of walk) {
      const v = Number(stop.slice(1));
      await page.evaluate(async ({ kind, v }) => {
        const city = document.querySelector('[data-scene="dead-city"]').getBoundingClientRect(); const down = document.querySelector('[data-scene="underground"]').getBoundingClientRect();
        const [a, b] = kind === 's' ? [city.top + scrollY - innerHeight, city.bottom + scrollY - innerHeight] : [down.top + scrollY - innerHeight, down.top + scrollY];
        const [from, to] = [scrollY, a + (b - a) * v];
        for (let i = 1; i <= 70; i += 1) { window.scrollTo({ top: from + (to - from) * (i / 70), behavior: 'instant' }); await new Promise(requestAnimationFrame); }
      }, { kind: stop[0], v });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/${stop}.png` });
    }
  }
  console.log(errors.length ? [...new Set(errors)].slice(0, 12).join('\n') : 'console clean');
} finally { await browser.close(); }
