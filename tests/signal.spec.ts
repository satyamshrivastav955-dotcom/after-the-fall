import { test, expect } from '@playwright/test';
import { profile } from '../src/content/profile';
import { projects } from '../src/content/projects';
import { eras, gate, IN_UNIVERSE, machineView, reveal, subtitles } from '../src/content/world';

// The entry gate, the opening film, the character reveal card and the skills readout. Like the
// foundation checks these run with WebGL off; the gate and the opening are HTML and must work without 3D.

test.describe('entry gate', () => {
  test('a first visit holds at the gate; Enter silently starts the opening with sound off', async ({ page }) => {
    await page.goto('/');
    const region = page.getByRole('region', { name: gate.title });
    await expect(region).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'gate');
    await region.getByRole('button', { name: gate.silent }).click();
    await expect(region).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-intro', 'gate');
    expect(await page.evaluate(() => localStorage.getItem('atf-sound'))).toBe('off');
  });

  test('Escape skips the gate and the opening', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'gate');
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
    await expect(page.getByRole('region', { name: gate.title })).toBeHidden();
  });

  test('the nav and the résumé stay reachable while the gate is up', async ({ page, isMobile }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'gate');
    await expect(page.getByRole('region', { name: gate.title }).locator('a[href="/resume/"]')).toBeVisible();
    if (!isMobile) await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Contact' })).toBeVisible();
  });

  test('reduced motion never shows the gate', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
    await expect(page.locator('#atf-gate')).toBeHidden();
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('there is no gate', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#atf-gate')).toBeHidden();
      await expect(page.locator('h1')).toBeVisible();
    });
  });
});

test('the reveal card names the real person, marks the fiction and points to the plain record', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('[data-scene="opening"] [data-stage="02"]');
  await expect(card).toContainText(reveal.head);
  await expect(card.locator('.tag-iu')).toHaveText(IN_UNIVERSE);
  await expect(card.locator('dd').first()).toHaveText(profile.name.toUpperCase());
  await expect(card.locator('a[href="#dead-city"]')).toHaveCount(1);
});

test('the Underground readout is marked IN-UNIVERSE, lists every real skill group and links to Oculyx', async ({ page }) => {
  await page.goto('/');
  const readout = page.locator('#underground .terminal--vision');
  await expect(readout).toContainText(machineView.record);
  await expect(readout.locator('[data-in-universe]')).toHaveText(IN_UNIVERSE);
  for (const group of profile.skillGroups) {
    await expect(readout.locator(`#skills-${group.id}`)).toContainText(group.name);
  }
  const oculyx = projects.find((project) => project.id === 'oculyx');
  expect(oculyx).toBeTruthy();
  await expect(readout.locator(`a[href="#system-${oculyx!.id}"]`)).toContainText(oculyx!.name);
  await expect(page.locator(`#system-${oculyx!.id}`)).toHaveCount(1);
});

test('the film draws without WebGL and stays out of the accessibility tree', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-world', 'ready');
  const canvas = page.locator('[aria-hidden="true"] > canvas').first();
  await expect(canvas).toHaveCount(1);
  // Not a blank frame: a row through the picture has many different colours.
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    const { data } = el.getContext('2d')!.getImageData(0, Math.floor(el.height * 0.4), el.width, 1);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return seen.size;
  })).toBeGreaterThan(40);
});

test('the story of the film is also there as text, marked as fiction; its subtitles are not read twice', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const story = page.getByRole('list', { name: 'The story so far (fiction)' });
  for (const era of eras) await expect(story).toContainText(era.name);
  await expect(story.locator('.tag-iu')).toHaveText(IN_UNIVERSE);
  for (const line of await page.locator('[data-subtitle]').all()) await expect(line).toBeHidden();
  await expect(page.locator('[aria-hidden="true"] > [data-subtitle]')).toHaveCount(subtitles.length);
});
