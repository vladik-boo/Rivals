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

test('slide bursts forward and decays; jump tap jumps immediately', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => window.__game.start('range', { mode: 2, bots: 0 }));
  const r = await page.evaluate(() => {
    const g = window.__game, P = g.debug.P, K = g.debug.keys;
    g.step(300); // settle on the ground
    g.input.move(1, 0); g.step(500);
    const walk = Math.hypot(P.vel[0], P.vel[2]);
    K.KeyC = 1; g.step(50);
    const burst = Math.hypot(P.vel[0], P.vel[2]), low = P.h;
    g.step(500);
    const later = Math.hypot(P.vel[0], P.vel[2]);
    K.KeyC = 0; g.input.move(0, 0); g.step(1200);
    const y0 = P.pos[1];
    K.Space = 1; g.step(17); K.Space = 0; // a single-frame tap
    g.step(150);
    return { walk, burst, low, later, rose: P.pos[1] - y0 };
  });
  expect(r.burst).toBeGreaterThan(r.walk + 3);
  expect(r.low).toBeLessThan(1.5);
  expect(r.later).toBeLessThan(r.burst);
  expect(r.rose).toBeGreaterThan(0.4);
  expect(errors).toEqual([]);
});

test('custom team sizes and FFA player count', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const teams = await page.evaluate(() => {
    window.__game.start('docks', { mode: 1, teams: { a: 6, b: 4 } });
    window.__game.step(100);
    const s = window.__game.state();
    return { a: s.bots.filter((b) => b.team === 0).length + 1, b: s.bots.filter((b) => b.team === 1).length };
  });
  expect(teams).toEqual({ a: 6, b: 4 });
  const ffa = await page.evaluate(() => { window.__game.start('temple', { mode: 2, bots: 11 }); window.__game.step(500); return window.__game.state().bots.filter((b) => b.alive).length; });
  expect(ffa).toBe(11);
  expect(errors).toEqual([]);
});

test('no self-damage (rocket jump boosts but does not hurt) and no team damage', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug;
    g.start('range', { mode: 1, teams: { a: 2, b: 1 }, weapon: 'rl' });
    d.G.rs = 'live'; g.step(500);
    const P = d.P, mate = d.ents.find((e) => e.bot && e.team === 0);
    P.pitch = -1.5; d.tryFire(P); g.step(300);
    const selfHp = P.hp, rose = P.pos[1];
    d.damage(mate, 90, P, false, 'ar');
    return { selfHp, rose, mateHp: mate.hp };
  });
  expect(r.selfHp).toBe(100);
  expect(r.rose).toBeGreaterThan(0.3);
  expect(r.mateHp).toBe(100);
  expect(errors).toEqual([]);
});

test('team sizes picked in the menu are used in the match (2 vs 4, and 12-player FFA)', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const count = async (cfg) => {
    await page.evaluate((c) => localStorage.setItem('ui.match', JSON.stringify(c)), cfg);
    await page.reload();
    await waitReady(page);
    await page.locator('#ui [data-act=start]').click();
    return page.evaluate(() => { window.__game.step(100); const s = window.__game.state(); return { a: s.bots.filter((b) => b.team === 0).length + 1, b: s.bots.filter((b) => b.team === 1).length, n: s.bots.length + 1 }; });
  };
  const base = { map: 'plaza', difficulty: 'normal', loadout: { primary: 'ar', secondary: 'pi', melee: 'kn' } };
  const t = await count({ ...base, mode: 'teams', teams: { a: 2, b: 4 }, players: 8 });
  expect({ a: t.a, b: t.b }).toEqual({ a: 2, b: 4 });
  const f = await count({ ...base, mode: 'ffa', teams: { a: 3, b: 3 }, players: 12 });
  expect(f.n).toBe(12);
  expect(errors).toEqual([]);
});
