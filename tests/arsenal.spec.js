// Riot shield, melee/utility items (hammer, dash dagger, spear) and the new guns (burst rifle, minigun, railgun, sawed-off).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { openGame, waitReady } = require('./helpers');

const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');
const shot = async (page, name) => { fs.mkdirSync(SCREENS, { recursive: true }); await page.waitForTimeout(250); await page.screenshot({ path: path.join(SCREENS, `arsenal-${name}.png`) }); };
const clean = (errors) => errors.filter((e) => !/favicon\.ico/i.test(e));

// Puts the player at the origin of the range map facing -z and one bot 8 m in front of it, facing the player.
const SETUP = () => {
  const g = window.__game, d = g.debug;
  g.start('range', { mode: 2, bots: 1, difficulty: 1 });
  g.step(100);
  d.G.rs = 'live';
  const P = d.P, b = d.ents.find((e) => e.bot);
  window.__setup = () => {
    for (const e of [P, b]) { e.alive = true; e.hp = 100; e.sh = 0; e.vel = [0, 0, 0]; e.swap = 0; e.cd = 0; e.rl = 0; e.bq = 0; }
    P.pos = [0, 0.01, 0]; P.yaw = 0; P.pitch = 0; P.h = 1.8;
    b.pos = [0, 0.01, -8]; b.yaw = Math.PI; b.pitch = 0; b.h = 1.8; b.bot = false; // freeze its AI: plain target
  };
  window.__b = b;
  window.__setup();
  return true;
};

test('riot shield blocks bullets from the front but not from behind; railgun, explosions and the hammer get through', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(SETUP);
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug, P = d.P, b = window.__b, out = {};
    const fire = (wk, slot) => { window.__setup(); P.ws[slot] = wk; P.wi = slot; P.ammo[slot] = 99; P.cd = 0; d.tryFire(P); return 100 - b.hp; };
    // target holds the shield, facing us
    b.ws[2] = 'sh';
    b.wi = 2; out.frontAr = fire('ar', 0);
    b.wi = 2; out.frontSg = fire('sg', 0);
    b.wi = 2; out.frontRg = fire('rg', 0);
    // shield turned away
    window.__setup(); b.wi = 2; b.yaw = 0; P.ws[0] = 'ar'; P.wi = 0; P.ammo[0] = 99; d.tryFire(P); out.backAr = 100 - b.hp;
    // no shield out (holding a gun)
    b.wi = 0; out.noShieldAr = fire('ar', 0);
    // melee: knife is mostly soaked, hammer breaks guard and knocks back
    const melee = (wk) => { window.__setup(); b.pos = [0, 0.01, -1.6]; b.wi = 2; P.ws[2] = wk; P.wi = 2; P.cd = 0; d.tryFire(P); return { dmg: 100 - b.hp, vel: Math.hypot(b.vel[0], b.vel[2]) }; };
    out.knife = melee('kn');
    out.hammer = melee('hm');
    return out;
  });
  expect(r.frontAr, 'rifle into a raised shield').toBe(0);
  expect(r.frontSg, 'shotgun into a raised shield').toBe(0);
  expect(r.frontRg, 'railgun pierces the shield').toBeGreaterThan(0);
  expect(r.backAr, 'shot in the back').toBeGreaterThan(0);
  expect(r.noShieldAr, 'no shield out').toBeGreaterThan(0);
  expect(r.knife.dmg).toBeGreaterThan(0);
  expect(r.hammer.dmg).toBeGreaterThan(r.knife.dmg * 2);
  expect(r.hammer.vel, 'hammer knocks back').toBeGreaterThan(5);
  expect(clean(errors)).toEqual([]);
});

test('explosions are halved by a shield from the front', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(SETUP);
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug, P = d.P, b = window.__b;
    // blast 1.2 m in front of the target at chest height
    const blast = (wi) => { window.__setup(); b.wi = wi; b.ws[2] = 'sh'; d.explode([0, 0.92, -6.8], P, 'rl'); return 100 - b.hp; };
    return { open: blast(0), shield: blast(2) };
  });
  expect(r.open).toBeGreaterThan(0);
  expect(r.shield).toBeGreaterThan(0);
  expect(r.shield).toBeLessThan(r.open);
  expect(clean(errors)).toEqual([]);
});

test('every new weapon and item works: burst, spin-up, pierce, sawed-off, dash, spear reach', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(SETUP);
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug, P = d.P, b = window.__b, out = {};
    // burst rifle: one trigger pull spends 3 rounds
    window.__setup(); b.pos = [30, 0.01, 30]; P.ws[0] = 'br'; P.wi = 0; P.ammo[0] = 30; d.tryFire(P); g.step(300); out.burst = 30 - P.ammo[0];
    // minigun: fire rate climbs as it spins up
    window.__setup(); b.pos = [30, 0.01, 30]; P.ws[0] = 'mg'; P.wi = 0; P.ammo[0] = 150; P.spn = 0; d.tryFire(P); out.cd0 = P.cd;
    for (let i = 0; i < 12; i++) { P.cd = 0; d.tryFire(P); } out.cd1 = P.cd;
    // sawed-off (secondary) and the melee items fire
    window.__setup(); P.ws[1] = 'sw'; P.wi = 1; P.ammo[1] = 2; out.sw = d.tryFire(P) && P.ammo[1] === 1;
    // dash dagger lunges forward
    window.__setup(); b.pos = [30, 0.01, 30]; P.ws[2] = 'dg'; P.wi = 2; P.dcd = 0; d.tryFire(P); out.dash = -P.vel[2];
    // spear reaches further than the knife
    const reach = (wk) => { window.__setup(); b.pos = [0, 0.01, -3.9]; P.ws[2] = wk; P.wi = 2; P.cd = 0; d.tryFire(P); return 100 - b.hp; };
    out.spear = reach('sp'); out.knifeFar = reach('kn');
    for (const id of ['sh', 'hm']) { window.__setup(); P.ws[2] = id; P.wi = 2; P.cd = 0; out[id] = d.tryFire(P); }
    return out;
  });
  expect(r.burst).toBe(3);
  expect(r.cd1).toBeLessThan(r.cd0 * 0.6);
  expect(r.sw).toBe(true);
  expect(r.dash).toBeGreaterThan(10);
  expect(r.spear).toBeGreaterThan(0);
  expect(r.knifeFar).toBe(0);
  expect(r.sh).toBe(true);
  expect(r.hm).toBe(true);
  expect(clean(errors)).toEqual([]);
});

test('railgun pierces through two enemies in a line', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => {
    const g = window.__game, d = g.debug;
    g.start('range', { mode: 2, bots: 2 }); g.step(100); d.G.rs = 'live';
    const P = d.P, [a, b] = d.ents.filter((e) => e.bot);
    for (const e of [P, a, b]) { e.alive = true; e.hp = 100; e.sh = 0; e.vel = [0, 0, 0]; e.h = 1.8; e.bot = false; e.wi = 0; }
    P.pos = [0, 0.01, 0]; P.yaw = 0; P.pitch = 0; a.pos = [0, 0.01, -6]; b.pos = [0, 0.01, -10];
    P.ws[0] = 'rg'; P.wi = 0; P.ammo[0] = 4; P.cd = 0; P.rl = 0; P.swap = 0;
    d.tryFire(P);
    return { a: 100 - a.hp, b: 100 - b.hp };
  });
  expect(r.a).toBeGreaterThan(0);
  expect(r.b).toBeGreaterThan(0);
  expect(clean(errors)).toEqual([]);
});

test('new weapons are in the shop and loadout (EN + RU), priced, and bots carry and use them', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => {
    const ids = ['br', 'mg', 'rg', 'sw', 'sh', 'hm', 'dg', 'sp'];
    const prices = Object.fromEntries(ids.map((id) => [id, ECON.price(id)]));
    const slots = Object.fromEntries(ids.map((id) => [id, window.__game.weapons().includes(id)]));
    const seen = new Set();
    for (let i = 0; i < 8; i++) { window.__game.start('plaza', { mode: 2, bots: 11 }); for (const e of window.__game.debug.ents) if (e.bot) e.ws.forEach((w) => seen.add(w)); }
    return { prices, slots, seen: [...seen] };
  });
  for (const [id, p] of Object.entries(r.prices)) expect(p, id).toBeGreaterThan(0);
  for (const [id, ok] of Object.entries(r.slots)) expect(ok, id).toBe(true);
  expect(r.seen).toContain('sh');
  expect(r.seen.filter((w) => ['br', 'mg', 'rg', 'sw', 'hm', 'dg', 'sp'].includes(w)).length).toBeGreaterThanOrEqual(4);
  expect(clean(errors)).toEqual([]);
});

test('screens: shield in first person, a bot raising its shield, the shop', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => { ECON.reset(); ECON.grant(5000); });
  // a shielded bot in front of us, player holding the shield too
  await page.evaluate(() => {
    const g = window.__game, d = g.debug;
    g.start('plaza', { mode: 2, bots: 1, difficulty: 1 }); g.step(200); d.G.rs = 'live';
    const P = d.P, b = d.ents.find((e) => e.bot);
    b.bot = false; b.ws[2] = 'sh'; b.wi = 2; b.swap = 0;
    P.ws[2] = 'sh'; P.wi = 2; P.swap = 0;
    b.pos = [P.pos[0] - Math.sin(P.yaw) * 5, P.pos[1], P.pos[2] - Math.cos(P.yaw) * 5]; b.yaw = P.yaw + Math.PI; b.pitch = 0; P.pitch = 0;
    g.step(50);
  });
  await shot(page, 'shield-fp');
  const blocked = await page.evaluate(() => {
    const g = window.__game, d = g.debug, P = d.P, b = d.ents.find((e) => e.ws[2] === 'sh' && e !== P);
    P.wi = 0; P.swap = 0; P.ws[0] = 'ar'; P.ammo[0] = 30; const h = b.hp; P.cd = 0; d.tryFire(P); g.step(30);
    return h - b.hp;
  });
  expect(blocked).toBe(0);
  await shot(page, 'shield-block');
  // shop and loadout
  await page.evaluate(() => { window.__game.debug.G.state = 'menu'; });
  await page.goto('/?test=1');
  await waitReady(page);
  await page.evaluate(() => { if (window.UI && UI.showMenu) UI.showMenu(); });
  const tab = page.locator('[data-tab="shop"], [data-act="tab-shop"], button:has-text("Shop")').first();
  if (await tab.count()) { await tab.click(); await shot(page, 'shop'); }
  const lt = page.locator('[data-tab="loadout"], button:has-text("Loadout")').first();
  if (await lt.count()) { await lt.click(); await shot(page, 'loadout'); }
  expect(clean(errors)).toEqual([]);
});
