// Coins, shop unlocks, armor and the new weapons.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { openGame, waitReady } = require('./helpers');

const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');
const shot = async (page, name) => { fs.mkdirSync(SCREENS, { recursive: true }); await page.waitForTimeout(250); await page.screenshot({ path: path.join(SCREENS, `econ-${name}.png`) }); };
const clean = (errors) => errors.filter((e) => !/favicon\.ico/i.test(e));

test('kills earn coins, headshots and streaks earn more, coins persist', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => { ECON.reset(); window.__game.start('plaza', { mode: 2, bots: 3 }); });
  const r = await page.evaluate(() => {
    const d = window.__game.debug, bots = d.ents.filter((e) => e.bot);
    d.G.rs = 'live';
    const c0 = ECON.coins;
    d.damage(bots[0], 999, d.P, false, 'ar');
    const c1 = ECON.coins;
    d.damage(bots[1], 999, d.P, true, 'ar');
    const c2 = ECON.coins;
    d.damage(bots[2], 999, d.P, false, 'ar'); // third kill in a row: streak bonus
    const c3 = ECON.coins;
    return { kill: c1 - c0, head: c2 - c1, streak: c3 - c2, hud: document.querySelector('#ui .cn b').textContent, total: c3 };
  });
  expect(r.kill).toBe(10);
  expect(r.head).toBe(20);
  expect(r.streak).toBe(25);
  expect(+r.hud).toBe(r.total);
  await page.reload();
  await waitReady(page);
  expect(await page.evaluate(() => ECON.coins)).toBe(r.total);
  expect(clean(errors)).toEqual([]);
});

test('starter weapons are free, others are locked until bought', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => {
    ECON.reset();
    const all = window.__game.weapons();
    const locked = all.filter((id) => !ECON.owns(id));
    const poor = ECON.buy('gl');
    ECON.grant(2000);
    const ok = ECON.buy('gl');
    return { all, locked, poor, ok, owns: ECON.owns('gl'), coins: ECON.coins };
  });
  expect(r.all.length).toBeGreaterThanOrEqual(14);
  for (const id of ['ar', 'smg', 'pi', 'kn']) expect(r.locked).not.toContain(id);
  for (const id of ['sg', 'sr', 'rl', 'dm', 'lmg', 'as', 'gl', 'rv', 'mp', 'ax']) expect(r.locked).toContain(id);
  expect(r.poor.ok).toBe(false);
  expect(r.ok.ok).toBe(true);
  expect(r.owns).toBe(true);
  expect(r.coins).toBe(100 + 2000 - 1300);
  expect(clean(errors)).toEqual([]);
});

test('armor shield soaks damage before health and shows in the HUD', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => window.__game.start('range', { mode: 2, bots: 1, armor: 40 }));
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug, bot = d.ents.find((e) => e.bot);
    d.G.rs = 'live';
    const s0 = d.P.sh;
    d.damage(d.P, 90, bot, false, 'ar'); // 90 base -> 30 after the 1/3 rule, all into the shield
    const a = { sh: d.P.sh, hp: d.P.hp };
    d.damage(d.P, 60, bot, false, 'ar'); // 20: 10 shield + 10 health
    g.step(50);
    return { s0, a, b: { sh: d.P.sh, hp: d.P.hp }, hudArm: document.querySelector('#ui .hp').classList.contains('arm') };
  });
  expect(r.s0).toBe(40);
  expect(r.a).toEqual({ sh: 10, hp: 100 });
  expect(r.b).toEqual({ sh: 0, hp: 90 });
  expect(r.hudArm).toBe(true);
  expect(clean(errors)).toEqual([]);
});

test('every new weapon fires', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => window.__game.start('range', { mode: 2, bots: 0 }));
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug, P = d.P, out = {};
    g.step(300);
    for (const id of ['dm', 'lmg', 'as', 'gl', 'sg', 'sr', 'rl']) {
      P.ws[0] = id; P.wi = 0; P.ammo[0] = 99; P.cd = 0; P.rl = 0;
      out[id] = d.tryFire(P);
    }
    for (const id of ['rv', 'mp']) { P.ws[1] = id; P.wi = 1; P.ammo[1] = 9; P.cd = 0; out[id] = d.tryFire(P); }
    P.ws[2] = 'ax'; P.wi = 2; P.cd = 0; out.ax = d.tryFire(P);
    return { out };
  });
  for (const [id, fired] of Object.entries(r.out)) expect(fired, id).toBe(true);
  expect(clean(errors)).toEqual([]);
});

test('bots carry unlockable weapons too', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const seen = await page.evaluate(() => {
    const s = new Set();
    for (let i = 0; i < 6; i++) { window.__game.start('plaza', { mode: 2, bots: 11 }); for (const e of window.__game.debug.ents) if (e.bot) e.ws.forEach((w) => s.add(w)); }
    return [...s];
  });
  expect(seen.filter((w) => ['dm', 'lmg', 'as', 'gl', 'sg', 'sr', 'rl'].includes(w)).length).toBeGreaterThanOrEqual(4);
  expect(clean(errors)).toEqual([]);
});

test('shop: buy a weapon and armor, equip, play with them, coins shown at match end', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => { localStorage.clear(); ECON.reset(); ECON.grant(1400); });
  await page.click('[data-tab="loadout"]');
  await expect(page.locator('#ui .wpn.lock')).toHaveCount(18);
  await shot(page, 'loadout');
  await page.click('#ui .wpn[data-wpn="lmg"]'); // locked: opens the shop on it
  await expect(page.locator('#ui .shop')).toBeVisible();
  await shot(page, 'shop');
  await page.click('[data-buy="lmg"]');
  await expect(page.locator('#ui .coins b')).toHaveText('700');
  await page.click('[data-buy="light"]');
  await expect(page.locator('#ui .coins b')).toHaveText('350');
  await expect(page.locator('#ui [data-buy="heavy"]')).toBeDisabled();
  await shot(page, 'shop-bought');
  await page.click('[data-act="start"]');
  const st = await page.evaluate(() => { const P = window.__game.debug.P; return { ws: P.ws, sh: P.sh }; });
  expect(st.ws[0]).toBe('lmg');
  expect(st.sh).toBe(20);
  await page.evaluate(() => { const d = window.__game.debug; d.G.rs = 'live'; const b = d.ents.find((e) => e.bot); d.damage(b, 999, d.P, true, 'lmg'); window.__game.step(100); });
  await shot(page, 'hud');
  expect(clean(errors)).toEqual([]);
});
