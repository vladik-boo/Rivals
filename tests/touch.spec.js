// Touch controls E2E: phone in landscape. Left half = joystick (move), right half = drag to look, FIRE button shoots.
const { test, expect, devices } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { openGame, waitReady } = require('./helpers');

const phone = devices['Pixel 7 landscape'];
test.use({ viewport: phone.viewport, deviceScaleFactor: phone.deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: phone.userAgent });

test('touch: joystick moves, right-side drag turns, FIRE shoots', async ({ page, context }) => {
  const errors = await openGame(page, '?test=1&touch=1');
  await waitReady(page);
  await page.evaluate(() => window.__game.start('plaza', { mode: 2, bots: 0 }));
  await expect(page.locator('#tc')).toHaveClass(/on/);

  const cdp = await context.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
  const st = () => page.evaluate(() => window.__game.state());
  const vp = page.viewportSize();
  const jx = vp.width * 0.18, jy = vp.height * 0.6, lx = vp.width * 0.6, ly = vp.height * 0.45;

  const s0 = (await st()).player;
  await touch('touchStart', [[1, jx, jy]]);
  await touch('touchMove', [[1, jx, jy - 60]]); // stick fully forward
  await page.evaluate(() => window.__game.step(1000));
  const s1 = (await st()).player;
  expect(Math.hypot(s1.x - s0.x, s1.z - s0.z)).toBeGreaterThan(1.5);

  await touch('touchStart', [[1, jx, jy - 60], [2, lx, ly]]);
  await touch('touchMove', [[1, jx, jy - 60], [2, lx - 80, ly]]); // drag left = turn left
  const s2 = (await st()).player;
  expect(s2.yaw - s1.yaw).toBeGreaterThan(0.1);

  const ammo0 = (await st()).ammo;
  const fb = await page.locator('#tc .f').boundingBox();
  await touch('touchStart', [[1, jx, jy - 60], [2, lx - 80, ly], [3, fb.x + fb.width / 2, fb.y + fb.height / 2]]);
  await page.evaluate(() => window.__game.step(400));
  expect((await st()).ammo).toBeLessThan(ammo0);

  const dir = path.join(__dirname, '..', 'test-results', 'screens');
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, 'touch-controls.png') });
  await touch('touchEnd', []);
  // two fingers close together on the right half: spreading them zooms in (smaller field of view)
  await touch('touchStart', [[4, lx, ly], [5, lx + 60, ly]]);
  await touch('touchMove', [[4, lx - 80, ly], [5, lx + 140, ly]]);
  expect(await page.evaluate(() => window.__game.debug.touch.fovK)).toBeLessThan(0.8);
  await touch('touchEnd', []);
  await page.evaluate(() => window.__game.step(100));
  expect((await st()).ammo).toBeGreaterThanOrEqual(0);
  const real = errors.filter((e) => !/favicon\.ico/i.test(e));
  expect(real, real.join('\n')).toEqual([]);
});

test('touch device with a mouse (iPad + mouse): touch UI hides, mouse click fires', async ({ page }) => {
  const errors = await openGame(page, '?test=1&touch=1');
  await waitReady(page);
  await page.evaluate(() => window.__game.start('plaza', { mode: 2, bots: 0 }));
  await page.evaluate(() => window.__game.step(200));
  await expect(page.locator('#tc')).toHaveClass(/on/);
  const vp = page.viewportSize();
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await page.mouse.move(vp.width / 2 + 30, vp.height / 2 + 5);
  await page.waitForTimeout(300);
  await expect(page.locator('#tc')).not.toHaveClass(/on/);
  const ammo0 = await page.evaluate(() => window.__game.state().ammo);
  await page.mouse.down();
  await page.evaluate(() => window.__game.step(400));
  await page.mouse.up();
  expect(await page.evaluate(() => window.__game.state().ammo)).toBeLessThan(ammo0);
  const real = errors.filter((e) => !/favicon\.ico/i.test(e));
  expect(real, real.join('\n')).toEqual([]);
});
