import { test, expect, type Page } from '@playwright/test';
import { projects } from '../src/content/projects';
import { campLog, gate } from '../src/content/world';

// K-7's camp: the joke at the gate, the lamps that remember which projects were opened, the folded phone
// buttons, the gliding wheel and the link picture.

async function enter(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('atf-intro-seen', '1'));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
}

test('a visitor passes the robot check, and it never blocks the way in', async ({ page }) => {
  await page.goto('/');
  const region = page.getByRole('region', { name: gate.title });
  const box = region.getByRole('button', { name: gate.check.spoken });
  await expect(box).toHaveAttribute('aria-pressed', 'false');
  await box.click();
  await expect(box).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toContainText(gate.check.human);
  await region.getByRole('button', { name: gate.silent }).click();
  await expect(region).toBeHidden();
});

test('reading a project lights its lamp, and the lamp stays on after a reload', async ({ page }) => {
  await enter(page);
  const note = page.locator('.camp__note');
  await expect(note).toContainText(`0 / ${projects.length}`);
  await expect(page.locator('.works')).toHaveAttribute('data-live', 'true');
  // The end of the card's own stretch: its facts are up and the next card has not covered it yet.
  await page.locator(`#system-${projects[0].id}`).evaluate((card) => {
    const { top, height } = card.getBoundingClientRect();
    window.scrollTo({ top: top + scrollY + Math.max(innerHeight, height - 2.2 * innerHeight), behavior: 'instant' });
  });
  // A second of reading counts drawn frames only, and the film may still be holding the page on a slow computer.
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('atf-camp')), { timeout: 20_000 }).toContain(projects[0].id);
  await expect(note).toContainText(`1 / ${projects.length}`);
  await page.reload();
  await expect(note).toContainText(`1 / ${projects.length}`);
});

test('every project has its own line in the camp log', () => {
  for (const project of projects) expect(campLog[project.id], project.id).toBeTruthy();
  expect(new Set(Object.values(campLog)).size).toBe(projects.length);
});

test('on a phone the sound and effects buttons fold behind one', async ({ page, isMobile }) => {
  await enter(page);
  const toggle = page.getByRole('button', { name: 'Sound and effects' });
  const sound = page.getByRole('group', { name: 'Sound and visual effects' }).getByRole('button', { name: /^Sound (On|Off)$/ });
  if (!isMobile) {
    await expect(toggle).toBeHidden();
    await expect(sound).toBeVisible();
    return;
  }
  await expect(sound).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(sound).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(sound).toBeHidden();
});

test('a shared link has a picture', async ({ page, request }) => {
  await page.goto('/');
  const image = page.locator('meta[property="og:image"]');
  await expect(image).toHaveCount(1);
  const url = new URL((await image.getAttribute('content'))!);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /Satyam Shrivastav/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  const file = await request.get(url.pathname + url.search);
  expect(file.headers()['content-type']).toContain('image/jpeg');
  expect((await file.body()).length).toBeLessThan(300_000);
});

test.describe('the wheel', () => {
  test.skip(({ isMobile }) => isMobile, 'Touch screens glide on their own.');

  test('glides, stops where it should, and gives way to a link', async ({ page }) => {
    await enter(page);
    await expect(page.locator('html')).toHaveClass(/lenis/);
    await page.mouse.move(700, 450);
    await page.evaluate(() => { const w = window as unknown as { seen: number[] }; w.seen = []; addEventListener('scroll', () => w.seen.push(Math.round(scrollY))); });
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(590);
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
    expect(new Set(seen).size).toBeGreaterThan(5);
    expect(await page.evaluate(() => scrollY)).toBeLessThanOrEqual(601);
    // Still gliding when the link is pressed: the link wins.
    await page.mouse.wheel(0, 900);
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Contact' }).click();
    await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('#horizon')!.getBoundingClientRect().top)), { timeout: 10_000 }).toBeLessThan(120);
  });

  test('is left alone for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
    await page.waitForTimeout(500);
    await expect(page.locator('html')).not.toHaveClass(/lenis/);
  });
});
