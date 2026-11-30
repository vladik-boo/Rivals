// UI module tests: run against src/ui/demo.html directly, no engine needed.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const DEMO = pathToFileURL(path.join(__dirname, '..', 'src', 'ui', 'demo.html')).href;
const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');

async function open(page, scene) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${DEMO}?scene=${scene}`);
  await page.waitForFunction(() => window.UI && document.getElementById('ui'));
  return errors;
}
async function shot(page, name) {
  fs.mkdirSync(SCREENS, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SCREENS, `ui-${name}.png`) });
}

test('menu: pick mode, map, difficulty, loadout and start', async ({ page }) => {
  const errors = await open(page, 'menu');
  await page.evaluate(() => localStorage.clear());
  await expect(page.locator('#ui .menu')).toBeVisible();
  await expect(page.locator('#ui [data-mode]')).toHaveCount(3);
  await expect(page.locator('#ui [data-map]')).toHaveCount(4);
  await shot(page, 'menu');
  await page.click('[data-mode="duel"]');
  await page.click('[data-map="temple"]');
  await page.click('[data-diff="hard"]');
  await page.click('[data-tab="loadout"]');
  await expect(page.locator('#ui [data-wpn]')).toHaveCount(7);
  await shot(page, 'loadout');
  await page.click('[data-wpn="sr"]');
  await page.click('[data-wpn="rl"]');
  await page.click('[data-act="start"]');
  const cfg = await page.evaluate(() => window.lastStart);
  expect(cfg).toEqual({ mode: 'duel', map: 'temple', difficulty: 'hard', loadout: { primary: 'rl', secondary: 'pi', melee: 'kn' } });
  await expect(page.locator('#ui .menu')).toBeHidden();
  await expect(page.locator('#ui .hud')).toBeVisible();
  expect(errors).toEqual([]);
});

test('settings: sliders emit and persist', async ({ page }) => {
  const errors = await open(page, 'settings');
  await page.evaluate(() => { window.got = null; UI.on('settings', (s) => { window.got = s; }); });
  await page.locator('#ui-fov').fill('100');
  expect(await page.evaluate(() => window.got.fov)).toBe(100);
  await expect(page.locator('[data-out="fov"]')).toHaveText('100°');
  await page.reload();
  await page.waitForFunction(() => window.UI);
  expect(await page.evaluate(() => UI.getSettings().fov)).toBe(100);
  await shot(page, 'settings');
  expect(errors).toEqual([]);
});

test('hud: values render', async ({ page }) => {
  const errors = await open(page, 'hud');
  await page.evaluate(() => { const h = UI.hud; h.setHealth(25, 100); h.setAmmo(0, 60); h.setTimer(9.2); h.setScore(5, 3); });
  await expect(page.locator('#ui .hp .n')).toHaveText('25');
  await expect(page.locator('#ui .hp')).toHaveClass(/low/);
  await expect(page.locator('#ui .am .mag')).toHaveText('0');
  await expect(page.locator('#ui .sc .t')).toHaveText('0:10');
  await expect(page.locator('#ui .sc .a')).toHaveText('5');
  await expect(page.locator('#ui .kf > div')).toHaveCount(3);
  await shot(page, 'hud');
  expect(errors).toEqual([]);
});

test('pause and round end buttons emit events', async ({ page }) => {
  const errors = await open(page, 'pause');
  await page.evaluate(() => { window.ev = []; ['resume', 'quit', 'next-round'].forEach((e) => UI.on(e, () => window.ev.push(e))); });
  await expect(page.locator('#ui .pause')).toBeVisible();
  await shot(page, 'pause');
  await page.click('#ui .pause [data-act="resume"]');
  expect(await page.evaluate(() => UI.screen)).toBe('none');
  await page.evaluate(() => UI.showRoundEnd({ win: false, scores: { a: 1, b: 2 }, stats: [{ name: 'You', team: 'a', kills: 3, deaths: 4, me: true }] }));
  await expect(page.locator('#ui .roundend h2')).toHaveText('Defeat');
  await page.click('#ui .roundend [data-act="next-round"]');
  await page.evaluate(() => UI.showPause());
  await page.click('#ui .pause [data-act="quit"]');
  await expect(page.locator('#ui .menu')).toBeVisible();
  expect(await page.evaluate(() => window.ev)).toEqual(['resume', 'next-round', 'quit']);
  expect(errors).toEqual([]);
});

test('setCatalog keeps default visuals for known ids', async ({ page }) => {
  const errors = await open(page, 'menu');
  await page.evaluate(() => UI.setCatalog({ maps: [{ id: 'docks', name: 'Docks' }, { id: 'new', name: 'New Map' }], weapons: [{ id: 'ar', name: 'AR-7', slot: 'primary' }, { id: 'kn', name: 'Knife', slot: 'melee' }] }));
  await expect(page.locator('#ui [data-map]')).toHaveCount(2);
  expect(await page.locator('#ui [data-map="new"] i').getAttribute('style')).toContain('gradient');
  expect(await page.evaluate(() => UI.getConfig().map)).toMatch(/docks|new/);
  expect(errors).toEqual([]);
});

test('hideAll hides overlays without events', async ({ page }) => {
  await open(page, 'pause');
  await page.evaluate(() => { window.ev = 0; ['resume', 'quit'].forEach((e) => UI.on(e, () => window.ev++)); UI.hideAll(); });
  expect(await page.evaluate(() => [UI.screen, window.ev])).toEqual(['none', 0]);
  await expect(page.locator('#ui .pause')).toBeHidden();
});

test('language switches live and is remembered', async ({ page }) => {
  const errors = await open(page, 'menu');
  await page.evaluate(() => localStorage.removeItem('versus.lang'));
  await page.reload(); await page.waitForFunction(() => window.UI);
  expect(await page.evaluate(() => I18N.lang)).toBe('en');
  await expect(page.locator('#ui .play')).toHaveText('Play');
  await page.click('#ui .lsw [data-lang="ru"]');
  await expect(page.locator('#ui .play')).toHaveText('В бой');
  await expect(page.locator('#ui [data-map="docks"] b')).toHaveText('Доки');
  await shot(page, 'menu-ru');
  await page.click('[data-tab="loadout"]');
  await expect(page.locator('#ui [data-wpn="rl"] b')).toHaveText('Ракетомёт');
  await page.reload(); await page.waitForFunction(() => window.UI);
  expect(await page.evaluate(() => I18N.lang)).toBe('ru');
  // live in a match: pause menu and HUD follow the switch
  await page.click('[data-act="start"]');
  await page.evaluate(() => { UI.hud.setWeapon('sg'); UI.hud.setReloading(true); UI.showPause(); });
  await expect(page.locator('#ui .pause h2')).toHaveText('Пауза');
  await shot(page, 'pause-ru');
  await page.click('#ui .pause [data-lang="en"]');
  await expect(page.locator('#ui .pause h2')).toHaveText('Paused');
  await expect(page.locator('#ui .am .wn')).toHaveText('Shotgun');
  await expect(page.locator('#ui .rl')).toHaveText('Reloading');
  await expect(page.locator('#ui .sc .lb')).toHaveText('Round 4');
  expect(errors).toEqual([]);
});
