import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { projects } from '../src/content/projects';
import { IN_UNIVERSE, locations } from '../src/content/world';

// Foundation checks for the static export. None of them depend on WebGL: the 3D layer is
// progressive enhancement, so everything asserted here must hold in plain HTML.

const pages = ['/', '/resume/'] as const;

async function externalLinks(page: Page) {
  return page.locator('a[href^="http"]').evaluateAll((links) =>
    links.map((link) => ({ href: link.getAttribute('href'), rel: link.getAttribute('rel') ?? '', target: link.getAttribute('target') })),
  );
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('home renders one h1 and every section heading', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(/satyam\s*shrivastav/i);
    for (const location of locations) {
      const section = page.locator(`section#${location.id}`);
      await expect(section).toHaveCount(1);
      await expect(section.locator('h2').first()).toContainText(location.name);
    }
  });

  test('résumé renders its heading', async ({ page }) => {
    await page.goto('/resume/');
    await expect(page.locator('h1')).toHaveCount(1);
  });
});

test('every nav anchor points at an existing target', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page.locator('nav a[href*="#"], a.skip-link').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  const ids = [...new Set(hrefs.map((href) => href.split('#')[1]).filter(Boolean))];
  expect(ids).toEqual(expect.arrayContaining([...locations.map((location) => location.id), 'main']));
  for (const id of ids) await expect(page.locator(`[id="${id}"]`), `#${id}`).toHaveCount(1);
});

test('nav exposes 01–05, résumé, GitHub and contact', async ({ page, isMobile }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Primary' });
  if (isMobile) {
    // Collapsed on small screens: the toggle must open it and Escape must close it again.
    const toggle = page.getByRole('button', { name: 'MENU' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(nav.getByRole('link', { name: 'Contact' })).toBeVisible();
  }
  for (const location of locations) {
    await expect(nav.getByRole('link', { name: `${location.number} ${location.name.replace(/^The /, '')}` })).toHaveAttribute('href', `/#${location.id}`);
  }
  await expect(nav.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/#horizon');
  await expect(nav.locator('a[href="/resume/"]')).toHaveCount(1);
  await expect(nav.locator('a[href^="https://github.com/"]')).toHaveCount(1);
  if (isMobile) {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'MENU' })).toHaveAttribute('aria-expanded', 'false');
  }
});

test('résumé page contains no images or canvas', async ({ page }) => {
  await page.goto('/resume/');
  await expect(page.locator('img, canvas, svg image, picture')).toHaveCount(0);
});

test('every Forge card shows the real name and a separate IN-UNIVERSE label', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('#forge article.system-card');
  await expect(cards).toHaveCount(projects.length);
  for (const project of projects) {
    const card = page.locator(`#system-${project.id}`);
    await expect(card.locator('h3')).toHaveText(project.name);
    await expect(card.locator('h3 [data-in-universe]')).toHaveCount(0);
    const tag = card.locator('[data-in-universe]');
    await expect(tag).toHaveCount(1);
    await expect(tag).toHaveText(IN_UNIVERSE);
    // A project without a public repository must not link to one that visitors cannot open.
    if (project.repository) await expect(card.locator(`a[href="${project.repository}"]`)).toHaveCount(1);
    else await expect(card.getByText('Repository')).toHaveCount(0);
  }
});

for (const path of pages) {
  test(`external links on ${path} open safely`, async ({ page }) => {
    await page.goto(path);
    const links = await externalLinks(page);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link.rel, link.href ?? '').toContain('noopener');
  });

  test(`axe reports no serious or critical violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('canvas').analyze();
    const blocking = results.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
    expect(blocking.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test.describe('layout', () => {
  test.skip(({ isMobile }) => isMobile, 'Viewport sweep runs once, in the desktop project.');

  for (const width of [320, 768, 1440, 1920]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of [...pages, '/credits/']) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }
});

test('unknown routes show the SIGNAL LOST page with a way home', async ({ page }) => {
  const response = await page.goto('/this-route-does-not-exist/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText(/signal lost/i);
  await expect(page.locator('main a[href="/"]')).toHaveCount(1);
});
