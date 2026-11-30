// Smoke tests: the page loads cleanly and actually draws something.
const { test, expect } = require('@playwright/test');
const { openGame, hasHook, waitReady, frames, canvasStats } = require('./helpers');

const IGNORED = [/favicon\.ico/i];
const real = (errs) => errs.filter((e) => !IGNORED.some((r) => r.test(e)));

test('page loads without console errors', async ({ page }) => {
  const errors = await openGame(page);
  await expect(page).toHaveTitle(/.+/);
  await expect(page.locator('canvas').first()).toBeVisible();
  if (await hasHook(page)) await waitReady(page);
  await frames(page, 30);
  await page.waitForTimeout(1000);
  expect(real(errors), real(errors).join('\n')).toEqual([]);
});

test('WebGL is available and the canvas renders a non-blank frame', async ({ page }) => {
  await openGame(page);
  const gl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  expect(gl, 'WebGL2 context').toBe(true);
  if (await hasHook(page)) await waitReady(page);
  await frames(page, 30);
  const { stats } = await canvasStats(page, '00-menu');
  expect(stats.distinctColors, JSON.stringify(stats)).toBeGreaterThan(8);
  expect(stats.stdev, JSON.stringify(stats)).toBeGreaterThan(2);
});
