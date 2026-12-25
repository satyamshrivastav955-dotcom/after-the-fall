import { defineConfig, devices } from '@playwright/test';

// Tests run against the static export in out/ (run `npm run build` first).
// They never depend on WebGL: the 3D layer is progressive enhancement over semantic HTML.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Without a graphics card the film's sets hold the page for several seconds, so two browsers at once and a minute each.
  workers: 2,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    channel: 'chrome',
    trace: 'retain-on-failure',
    // WebGL is switched off so every run exercises the no-WebGL fallback deterministically
    // (software-rendered WebGL in headless Chrome is slow and would make timings flaky).
    launchOptions: { args: ['--disable-3d-apis'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  webServer: {
    command: 'npx serve out -l 3100',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
