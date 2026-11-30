// Gameplay E2E through the window.__game test hook (see TESTING.md).
const { test, expect } = require('@playwright/test');
const { openGame, hasHook, waitReady, frames, canvasStats, dist } = require('./helpers');

/** Advances the game by ms: deterministic step() if the game has it, else real time. */
async function advance(page, ms) {
  const stepped = await page.evaluate((ms) => {
    const g = window.__game;
    if (typeof g.step !== 'function') return false;
    for (let t = 0; t < ms; t += 16) g.step(16);
    return true;
  }, ms);
  if (!stepped) await page.waitForTimeout(ms);
  await frames(page, 2);
}

const state = (page) => page.evaluate(() => window.__game.state());

test.describe('gameplay', () => {
  let errors;

  test.beforeEach(async ({ page }) => {
    errors = await openGame(page);
    test.skip(!(await hasHook(page)), 'window.__game test hook not implemented yet');
    await waitReady(page);
  });

  test.afterEach(async () => {
    const real = errors.filter((e) => !/favicon\.ico/i.test(e));
    expect(real, real.join('\n')).toEqual([]);
  });

  test('exposes maps and weapons', async ({ page }) => {
    const { maps, weapons, version } = await page.evaluate(() => ({
      maps: window.__game.maps(), weapons: window.__game.weapons(), version: window.__game.version,
    }));
    expect(maps.length).toBeGreaterThanOrEqual(1);
    expect(weapons.length).toBeGreaterThanOrEqual(1);
    test.info().annotations.push({ type: 'content', description: `v${version}: ${maps.length} maps, ${weapons.length} weapons` });
  });

  test('every map starts, renders and spawns bots', async ({ page }) => {
    test.setTimeout(300_000); // software WebGL on CI renders big maps slowly
    const maps = await page.evaluate(() => window.__game.maps());
    for (const [i, map] of maps.entries()) {
      await page.evaluate((m) => window.__game.start(m, { bots: 4, seed: 1 }), map);
      await expect.poll(async () => (await state(page)).scene).toBe('playing');
      await advance(page, 500);
      const s = await state(page);
      expect(s.map).toBe(map);
      expect(s.hp).toBeGreaterThan(0);
      expect(s.bots.length, `bots on ${map}`).toBeGreaterThan(0);
      const { stats } = await canvasStats(page, `${String(i + 1).padStart(2, '0')}-map-${map}`);
      expect(stats.distinctColors, `${map}: ${JSON.stringify(stats)}`).toBeGreaterThan(16);
    }
  });

  test('player can move and look around', async ({ page }) => {
    const map = await page.evaluate(() => window.__game.maps()[0]);
    await page.evaluate((m) => window.__game.start(m, { bots: 0, seed: 1 }), map);
    await expect.poll(async () => (await state(page)).scene).toBe('playing');
    const before = (await state(page)).player;
    await page.evaluate(() => window.__game.input.move(1, 0));
    await advance(page, 1000);
    await page.evaluate(() => window.__game.input.move(0, 0));
    const after = (await state(page)).player;
    expect(dist(before, after), `moved from ${JSON.stringify(before)} to ${JSON.stringify(after)}`).toBeGreaterThan(0.5);

    await page.evaluate(() => window.__game.input.look(0.5, 0));
    await advance(page, 100);
    const turned = (await state(page)).player;
    expect(Math.abs(turned.yaw - after.yaw)).toBeGreaterThan(0.1);
  });

  test('firing uses ammo and weapons can be switched', async ({ page }) => {
    const map = await page.evaluate(() => window.__game.maps()[0]);
    await page.evaluate((m) => window.__game.start(m, { bots: 0, seed: 1 }), map);
    await expect.poll(async () => (await state(page)).scene).toBe('playing');
    const s0 = await state(page);
    await page.evaluate(() => window.__game.input.fire(true));
    await advance(page, 600);
    await page.evaluate(() => window.__game.input.fire(false));
    const s1 = await state(page);
    expect(s1.ammo, 'ammo after firing').toBeLessThan(s0.ammo);
    await canvasStats(page, 'zz-firing');

    const weapons = await page.evaluate(() => window.__game.weapons());
    if (weapons.length > 1) {
      await page.evaluate(() => window.__game.input.switchWeapon(1));
      await advance(page, 600);
      expect((await state(page)).weapon).not.toBe(s0.weapon);
    }
  });

  test('bots move on their own', async ({ page }) => {
    const map = await page.evaluate(() => window.__game.maps()[0]);
    await page.evaluate((m) => window.__game.start(m, { bots: 4, seed: 2 }), map);
    await expect.poll(async () => (await state(page)).scene).toBe('playing');
    const b0 = (await state(page)).bots;
    await advance(page, 3000);
    const b1 = (await state(page)).bots;
    const moved = b0.filter((b) => {
      const n = b1.find((x) => x.id === b.id);
      return n && dist(b, n) > 0.5;
    });
    expect(moved.length, 'bots that moved in 3s').toBeGreaterThan(0);
  });
});
