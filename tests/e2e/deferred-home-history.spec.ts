import { expect, test } from '@playwright/test';

test.use({ baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL ?? 'http://127.0.0.1:5173' });

test('defers offscreen homepage history bars until the monitor approaches the viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?demoCount=200');
  await expect(page.locator('.monitor:not(.monitor-loading)')).toHaveCount(200);

  const initialBars = await page.locator('.monitor .bars .bar').count();
  expect(initialBars).toBeLessThan(200 * 40);

  const lastMonitor = page.locator('.monitor').last();
  await lastMonitor.scrollIntoViewIfNeeded();
  await expect(lastMonitor.locator('.bars .bar')).toHaveCount(48);
});
