import { expect, test } from '@playwright/test';
import { groupFixture } from '../../src/demo/fixtures.ts';
import { publicConfig } from '../../src/data/config.ts';

test.use({ baseURL: process.env.UPTIMEPAGE_TEST_URL ?? 'http://127.0.0.1:4173' });

test('keeps monitor-row resize observers limited to rows that need an entrance height', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeResizeObserver = ResizeObserver;
    Object.assign(window, { observedMonitorRows: 0, observedTabItems: 0 });
    window.ResizeObserver = class extends NativeResizeObserver {
      observe(target: Element, options?: ResizeObserverOptions) {
        if (target instanceof HTMLElement && target.matches('.monitor .resize-content'))
          Object.assign(window, {
            observedMonitorRows:
              (window as typeof window & { observedMonitorRows: number }).observedMonitorRows + 1,
          });
        if (target instanceof HTMLElement && target.matches('[role=tab]'))
          Object.assign(window, {
            observedTabItems:
              (window as typeof window & { observedTabItems: number }).observedTabItems + 1,
          });
        super.observe(target, options);
      }
    };
    localStorage.setItem(
      'uptimepage.preferences',
      JSON.stringify({ language: 'en', refresh: 0, timeZone: 'UTC' }),
    );
  });
  const groupId = publicConfig.groups[0].id;
  await page.route(`**/api/v1/groups/${groupId}*`, (route) =>
    route.fulfill({ json: groupFixture(groupId, 50) }),
  );
  await page.goto('/');
  await expect(page.locator('.monitor:not(.monitor-loading)')).toHaveCount(50);
  expect(await page.locator('.monitor .bars .bar').count()).toBeLessThan(300);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as typeof window & { observedMonitorRows: number }).observedMonitorRows,
      ),
    )
    .toBeLessThanOrEqual(12);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as typeof window & { observedTabItems: number }).observedTabItems,
      ),
    )
    .toBe(0);
});
