import { expect, test } from '@playwright/test';
import { groupFixture } from '../../src/demo/fixtures.ts';
import { publicConfig } from '../../src/data/config.ts';

test.use({ baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173' });

const groupId = publicConfig.groups[0].id;

test('loads one MiSans weight and lets the browser synthesize heavier text', async ({ page }) => {
  await page.goto('/');
  const stylesheets = await page
    .locator('link[rel="stylesheet"][href*="/misans/"]')
    .evaluateAll((links) =>
      links.map((link) => new URL((link as HTMLLinkElement).href).pathname.split('/').at(-1)),
    );
  expect(stylesheets).toEqual(['400.css']);
});

test('preconnects to the MiSans stylesheet and font origins', async ({ page }) => {
  await page.goto('/');
  const preconnects = await page
    .locator('link[rel="preconnect"]')
    .evaluateAll((links) => links.map((link) => new URL((link as HTMLLinkElement).href).origin));
  expect(preconnects).toEqual(['https://cdn.amoe.cc', 'https://cdn-file.hyperos.mi.com']);
  await expect(
    page.locator('link[rel="preconnect"][href="https://cdn-file.hyperos.mi.com"][crossorigin]'),
  ).toHaveCount(1);
});

test('a stalled font stylesheet does not block the app or data loading', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => (release = resolve));
  await page.route('https://cdn.amoe.cc/**/misans/**', async (route) => {
    await pending;
    await route.fulfill({
      contentType: 'text/css',
      body: ':root { --font-stylesheet-loaded: yes; }',
    });
  });
  await page.route(`**/api/v1/groups/${groupId}`, (route) =>
    route.fulfill({ json: groupFixture(groupId, 2) }),
  );
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.monitor').first()).toBeVisible();
    await expect(page.locator('.monitor-loading')).toHaveCount(0);
  } finally {
    release();
  }
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue('--font-stylesheet-loaded')
          .trim(),
      ),
    )
    .toBe('yes');
});
