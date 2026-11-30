// Bot limb animation runs in the real game: gait state advances for moving bots, poses render without errors.
const { test, expect } = require('@playwright/test');
const { openGame, waitReady, canvasStats } = require('./helpers');

test('bots animate arms and legs while they play', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  test.skip(await page.evaluate(() => typeof window.ANIM === 'undefined'), 'animation module not in build');
  await page.evaluate(() => { const g = window.__game; g.start(g.maps()[0], { bots: 4 }); g.input.freezeRounds(); for (let i = 0; i < 180; i++) g.step(16); });
  const r = await page.evaluate(() => {
    const bots = window.__game.debug.ents.filter((e) => e.bot && e.alive && e.an);
    const before = bots.map((e) => e.an.ph);
    for (let i = 0; i < 60; i++) window.__game.step(16);
    const moved = bots.filter((e, i) => e.an.ph !== before[i]).length;
    const W = window.GAME.W, pose = bots.length ? window.ANIM.pose(bots[0], W[bots[0].ws[bots[0].wi]]) : null;
    return { n: bots.length, moved, parts: pose ? pose.parts.length : 0, finite: pose ? pose.parts.every(([m]) => m.every(Number.isFinite)) : false };
  });
  expect(r.n).toBeGreaterThan(0);
  expect(r.moved, JSON.stringify(r)).toBeGreaterThan(0);
  expect(r.parts).toBeGreaterThanOrEqual(18);
  expect(r.finite).toBe(true);
  await canvasStats(page, 'anim-bots');
  expect(errors.filter((e) => !/favicon/.test(e))).toEqual([]);
});
