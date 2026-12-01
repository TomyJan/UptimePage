import { expect, test, type Page } from '@playwright/test';
import { groupFixture, detailFixture } from '../../src/demo/fixtures.ts';

test.use({ baseURL: process.env.UPTIMEPAGE_TEST_URL ?? 'http://127.0.0.1:4173' });
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="red"/></svg>';

async function mockGroupApi(page: Page, count: number) {
  await page.route('**/api/v1/groups/**', (route) => {
    const parts = new URL(route.request().url()).pathname.split('/');
    const groupId = parts[4];
    if (parts[5] === 'monitors') {
      const detail = detailFixture(groupId, parts[6], '24h');
      if (!detail) return route.fulfill({ status: 404 });
      detail.monitor.logo = `/api/v1/icons/core/${detail.monitor.id}`;
      return route.fulfill({ json: detail });
    }
    const data = groupFixture(groupId, count);
    for (const monitor of data.monitors) monitor.logo = `/api/v1/icons/core/${monitor.id}`;
    return route.fulfill({ json: data });
  });
}

test('keeps initials and dimensions until a lazy icon loads, then fades in on home and details', async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/v1/icons/**', async (route) => {
    await pending;
    await route.fulfill({ contentType: 'image/svg+xml', body: svg });
  });
  await mockGroupApi(page, 1);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const logo = page.locator('.monitor .service-logo').first();
  await expect(logo.locator('.logo-initials')).toHaveCSS('opacity', '1');
  await expect(logo.locator('img')).toHaveCSS('opacity', '0');
  const before = await logo.boundingBox();
  release();
  await expect(logo.locator('img')).toHaveCSS('opacity', '1');
  await expect(logo.locator('.logo-initials')).toHaveCSS('opacity', '0');
  const after = await logo.boundingBox();
  expect(after?.height).toBe(before?.height);
  expect(after?.width).toBe(before?.width);
  await page.locator('.monitor').click();
  await expect(page.locator('.detail-title .service-logo img')).toHaveCSS('opacity', '1');
});

test('failed automatic icons retain visible text without changing the card layout', async ({
  page,
}) => {
  await page.route('**/api/v1/icons/**', (route) => route.fulfill({ status: 404, body: '' }));
  await mockGroupApi(page, 1);
  await page.goto('/');
  const logo = page.locator('.monitor .service-logo').first();
  await expect
    .poll(() =>
      logo
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 0),
    )
    .toBe(true);
  await expect(logo.locator('img')).toHaveCSS('opacity', '0');
  await expect(logo.locator('.logo-initials')).toHaveCSS('opacity', '1');
  await expect(logo.locator('.logo-initials')).not.toBeEmpty();
});

test('automatic icons keep narrow layout and respect reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/v1/icons/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: svg }),
  );
  await mockGroupApi(page, 1);
  await page.goto('/');
  const logo = page.locator('.monitor .service-logo').first();
  await expect(logo.locator('img')).toHaveCSS('opacity', '1');
  await expect(logo.locator('img')).toHaveCSS('transition-duration', '0s');
  expect((await logo.boundingBox())?.width).toBe(31);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('defers icons well below the viewport until the list approaches them', async ({ page }) => {
  const requested: string[] = [];
  await page.route('**/api/v1/icons/**', async (route) => {
    requested.push(route.request().url());
    await route.fulfill({ contentType: 'image/svg+xml', body: svg });
  });
  await mockGroupApi(page, 30);
  await page.goto('/');
  const cards = page.locator('.monitor');
  const first = cards.nth(0).locator('.service-logo img');
  const farBelow = cards.nth(25).locator('.service-logo img');
  await expect(first).toHaveAttribute('src', /\/api\/v1\/icons\//);
  await expect(farBelow).not.toHaveAttribute('src', /.+/);
  expect(requested.length).toBeLessThan(20);
  await cards.nth(25).scrollIntoViewIfNeeded();
  await expect(farBelow).toHaveAttribute('src', /\/api\/v1\/icons\//);
  await expect.poll(() => requested.length).toBeGreaterThan(10);
});
