import { expect, test } from '@playwright/test';

test('canonical metadata follows indexable routes and excludes SPA not-found routes', async ({
  page,
}) => {
  await page.goto('/?g=uptimerobot&s=tools&q=api');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://status.tomys.top/',
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'https://status.tomys.top/',
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /status/i);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index,follow');

  await page.goto('/privacy');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://status.tomys.top/privacy',
  );
  await expect(page).toHaveTitle(/Privacy policy/);

  await page.goto('/not-a-public-route');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

  await page.locator('a.brand').click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index,follow');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://status.tomys.top/',
  );
});

test('editor query is not a duplicate indexable homepage', async ({ page }) => {
  await page.goto('/?configeditor=on');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://status.tomys.top/',
  );
});
