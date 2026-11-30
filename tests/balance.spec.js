// Balance rules that the user asked for explicitly.
const { test, expect } = require('@playwright/test');
const { openGame, waitReady } = require('./helpers');

test('weapons deal one third of their base damage', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => window.__game.start('plaza', { mode: 2, bots: 1 }));
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug, bot = d.ents.find((e) => e.bot);
    d.G.rs = 'live';
    const hp0 = bot.hp;
    d.damage(bot, 30, d.P, false, 'ar'); // 30 base -> 10
    const afterHit = bot.hp;
    return { lost: hp0 - afterHit, alive: bot.alive };
  });
  expect(r.lost).toBe(10);
  expect(r.alive).toBe(true);
  expect(errors).toEqual([]);
});
