// E2E: versioning, update banner, release notes, "what's new" after an update, RU/EN, offline file://.
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const { openGame, waitReady, frames } = require('./helpers');

const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');
const shot = async (page, name) => { fs.mkdirSync(SCREENS, { recursive: true }); await page.screenshot({ path: path.join(SCREENS, name + '.png') }); };
// favicon.ico 404s on the plain test server (same filter as smoke.spec.js)
const real = (errs) => errs.filter((e) => !/favicon|status of 404/.test(e));
const local = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8'));
const NEWER = {
  version: '9.9.0', build: 'feedbeef00', date: '2026-12-31',
  releases: [{ version: '9.9.0', date: '2026-12-31', notes: { en: ['Brand new arena', 'Faster bots'], ru: ['Новая арена', 'Быстрее боты'] } }, ...local.releases],
};
const serveNewer = (page) => page.route(/version\.json/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(NEWER) }));

test('build exposes its version and no banner when up to date', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const v = await page.evaluate(() => ({ g: window.__game.version, u: UPDATER.version, b: UPDATER.build }));
  expect(v.g).toBe(local.version);
  expect(v.u).toBe(local.version);
  expect(v.b).toBe(local.build);
  expect(v.g).toMatch(/^\d+\.\d+\.\d+/);
  const r = await page.evaluate(() => UPDATER.check());
  expect(r && r.build).toBe(local.build);
  await expect(page.locator('#upd .u-bar')).not.toHaveClass(/on/);
  expect(real(errors)).toEqual([]);
});

test('newer version: banner, release notes, Update reloads, then offers what\'s new', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('versus.lang', 'en'); } catch (e) {} });
  await serveNewer(page);
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => UPDATER.check());
  const bar = page.locator('#upd .u-bar');
  await expect(bar).toHaveClass(/on/);
  await expect(bar).toContainText('Update available · v9.9.0');
  await frames(page, 20);
  await shot(page, 'update-1-banner');

  await bar.locator('b').click();
  const modal = page.locator('#upd .u-modal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('section.new')).toHaveCount(1);
  await expect(modal).toContainText('Brand new arena');
  await expect(modal).toContainText(`v${local.version}`);
  await shot(page, 'update-2-notes');

  // Update: reload with a cache-busting ?v=<build>; the newly loaded build remembers the old one it replaced.
  await page.evaluate(() => localStorage.setItem('versus.seen', JSON.stringify({ version: '0.1.0', build: 'oldbuild' })));
  await Promise.all([page.waitForURL(/[?&]v=feedbeef00/), modal.locator('.u-go').click()]);
  await waitReady(page);
  await expect(page).not.toHaveURL(/[?&]v=/); // cleaned up after load
  expect(page.url()).toContain('test=1');
  const toast = page.locator('#upd .u-toast');
  await expect(toast).toHaveClass(/on/);
  await expect(toast).toContainText(`Updated to v${local.version}`);
  await shot(page, 'update-3-updated');
  await toast.locator('.u-go').click();
  await expect(modal).toBeVisible();
  await expect(modal.locator('section.new h3').first()).toContainText(`v${local.version}`);
  await shot(page, 'update-4-whats-new');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  expect(real(errors)).toEqual([]);
});

test('release notes follow the language (Russian)', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('versus.lang', 'ru'); } catch (e) {} });
  await serveNewer(page);
  await openGame(page);
  await waitReady(page);
  await page.evaluate(() => UPDATER.check());
  await expect(page.locator('#upd .u-bar')).toContainText('Доступно обновление · v9.9.0');
  await page.locator('#upd .u-bar .u-ghost').click();
  await expect(page.locator('#upd .u-modal')).toContainText('Новая арена');
  await expect(page.locator('#upd .u-modal')).toContainText('Список изменений');
  await shot(page, 'update-5-notes-ru');
  // Live switch (I18N when present, else the shared storage key + render)
  await page.evaluate(() => { if (window.I18N && I18N.set) I18N.set('en'); else { localStorage.setItem('versus.lang', 'en'); UPDATER.render(); } });
  await expect(page.locator('#upd .u-modal')).toContainText('Brand new arena');
});

test('dismissed banner stays hidden; same version on server never shows a downgrade', async ({ page }) => {
  await page.route(/version\.json/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...local, version: '0.0.1', build: 'old' }) }));
  await openGame(page);
  await waitReady(page);
  expect(await page.evaluate(() => UPDATER.check())).toBeNull();
  await expect(page.locator('#upd .u-bar')).not.toHaveClass(/on/);
  await page.unroute(/version\.json/);
  await serveNewer(page);
  await page.evaluate(() => UPDATER.check());
  await page.locator('#upd .u-bar .u-x').click();
  await expect(page.locator('#upd .u-bar')).not.toHaveClass(/on/);
  await page.evaluate(() => UPDATER.check());
  await expect(page.locator('#upd .u-bar')).not.toHaveClass(/on/);
});

test('opened offline from a local file: no update check, no errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  let fetched = false;
  page.on('request', (r) => { if (/version\.json/.test(r.url())) fetched = true; });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test=1');
  await waitReady(page);
  await page.waitForTimeout(3500);
  expect(fetched).toBe(false);
  expect(await page.evaluate(() => UPDATER.check())).toBeNull();
  expect(real(errors)).toEqual([]);
});
