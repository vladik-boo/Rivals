// Spectator mode: after dying you watch through a living fighter's eyes and can cycle between them.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { openGame, waitReady } = require('./helpers');

test('after death the camera follows another fighter, teammates first, and can be cycled', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug;
    g.start('plaza', { mode: 1, teams: { a: 3, b: 3 } });
    d.G.rs = 'live';
    g.step(200);
    d.damage(d.P, 999, null, false, '');
    g.step(500);
    const early = g.state().spectating; // short death cam first
    g.step(1500);
    const first = g.state().spectating;
    const firstTeam = d.ents.find((e) => e.name === first).team;
    g.input.spectate(1);
    const second = g.state().spectating;
    return { early, first, firstTeam, second, shown: getComputedStyle(document.getElementById('spec')).display };
  });
  expect(r.early).toBeNull();
  expect(r.first).toBeTruthy();
  expect(r.firstTeam).toBe(0);
  expect(r.second).toBeTruthy();
  expect(r.second).not.toBe(r.first);
  expect(r.shown).toBe('flex');
  const dir = path.join(__dirname, '..', 'test-results', 'screens');
  fs.mkdirSync(dir, { recursive: true });
  await page.evaluate(() => window.__game.step(200));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(dir, 'spectate.png') });
  expect(errors).toEqual([]);
});
