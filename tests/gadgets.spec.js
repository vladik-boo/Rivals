// Gadgets E2E: heals, frag (no self / team damage), firecracker stun, smoke blocking sight, snare trap,
// charges + cooldowns, shop ownership, bots using gadgets, HUD and touch button.
const { test, expect } = require('@playwright/test');
const { openGame, waitReady, canvasStats } = require('./helpers');

// own every gadget (ECON is the coins/shop module; without it everything is owned)
const ownAll = () => { if (window.ECON) { ECON.reset(); ECON.grant(5000); for (const id of ['cracker', 'smoke', 'medkit', 'trap']) ECON.buy(id); } };

test.describe('gadgets', () => {
  let errors;
  test.beforeEach(async ({ page }) => {
    errors = await openGame(page);
    await waitReady(page);
    await page.evaluate(ownAll);
  });
  test.afterEach(async () => {
    const real = errors.filter((e) => !/favicon\.ico/i.test(e));
    expect(real, real.join('\n')).toEqual([]);
  });

  test('bandage heals a little, medkit heals to full, charges run out', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('range', { bots: 0 }); g.input.freezeRounds(); g.step(50);
      const p = g.debug.P, o = {};
      p.hp = 40; p.lastDmg = 0; o.b = g.input.gadget('bandage'); g.step(900); o.afterBandage = p.hp;
      p.hp = 20; p.lastDmg = 0; o.m = g.input.gadget('medkit'); g.step(300); o.using = g.gadgets().using; g.step(1500); o.afterMedkit = p.hp;
      p.hp = 50; o.again = g.input.gadget('medkit'); o.charges = g.gadgets().charges;
      return o;
    });
    expect(r.b).toBe(true);
    expect(r.afterBandage).toBeGreaterThanOrEqual(69);
    expect(r.afterBandage).toBeLessThan(75);
    expect(r.using).toBe('medkit');
    expect(r.afterMedkit).toBe(100);
    expect(r.again).toBe('empty');
    expect(r.charges.medkit).toBe(0);
  });

  test('frag: arc preview, cooldown, damages enemies but never yourself or teammates', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug; g.start('range', { mode: 1, teams: { a: 2, b: 2 } }); g.input.freezeRounds(); g.step(50);
      const P = D.P, foe = D.ents.find((e) => e.bot && e.team !== P.team), mate = D.ents.find((e) => e.bot && e.team === P.team), o = {};
      o.arc = D.gd.arc(P, 'frag').length;
      // park everyone next to each other and drop a live frag in the middle
      const c = [P.pos[0], P.pos[1], P.pos[2]];
      for (const [e, dx] of [[foe, 1.2], [mate, -1.2]]) { e.pos = [c[0] + dx, c[1], c[2]]; e.vel = [0, 0, 0]; e.cd = 5; }
      P.hp = foe.hp = mate.hp = 100; P.lastDmg = 0;
      D.gd.spawn('frag', [c[0], c[1] + .3, c[2] + .6], [0, 0, 0], P, 1.9);
      g.step(400);
      o.self = P.hp; o.mate = mate.hp; o.foe = foe.hp;
      D.gd.clear(); P.gcd.frag = 0; P.glock = 0;
      o.t1 = g.input.gadget('frag'); o.t2 = g.input.gadget('frag'); o.flying = g.gadgets().nades.length;
      return o;
    });
    expect(r.arc).toBeGreaterThan(10);
    expect(r.self).toBe(100);
    expect(r.mate).toBe(100);
    expect(r.foe).toBeLessThan(80);
    expect(r.t1).toBe(true);
    expect(r.t2).toBe('busy'); // cooldown
    expect(r.flying).toBe(1);
  });

  test('firecracker stuns enemies, snare trap roots them', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug; g.start('range', { mode: 1, teams: { a: 2, b: 2 } }); g.input.freezeRounds(); g.step(50);
      const P = D.P, foe = D.ents.find((e) => e.bot && e.team !== P.team), mate = D.ents.find((e) => e.bot && e.team === P.team), o = {};
      D.gd.trap(mate.pos, P); g.step(100); o.mateRoot = mate.root || 0;
      D.gd.trap(foe.pos, P); g.step(50); o.foeRoot = foe.root; const x0 = foe.pos.slice(); g.step(1200);
      o.moved = Math.hypot(foe.pos[0] - x0[0], foe.pos[2] - x0[2]); o.snapped = g.gadgets().traps.some((t) => t.snapped);
      mate.pos = [foe.pos[0] + 1, foe.pos[1], foe.pos[2]];
      D.gd.spawn('cracker', [foe.pos[0], foe.pos[1] + .6, foe.pos[2]], [0, 0, 0], P); g.step(1400);
      o.foeStun = foe.stun; o.mateStun = mate.stun || 0;
      return o;
    });
    expect(r.mateRoot).toBe(0);
    expect(r.foeRoot).toBeGreaterThan(2);
    expect(r.moved).toBeLessThan(0.3);
    expect(r.snapped).toBe(true);
    expect(r.foeStun).toBeGreaterThan(0.5);
    expect(r.mateStun).toBe(0);
  });

  test('smoke blocks line of sight, including for bots', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug; g.start('range', { bots: 0 }); g.input.freezeRounds(); g.step(50);
      const P = D.P, a = [P.pos[0], P.pos[1] + 1.6, P.pos[2]], b = [P.pos[0], P.pos[1] + 1.6, P.pos[2] - 12], o = {};
      o.before = D.gd.smokeBlocks(a, b);
      D.gd.smoke([P.pos[0], P.pos[1], P.pos[2] - 6], 2);
      o.blocked = D.gd.smokeBlocks(a, b); o.los = D.gd.los(a, b); o.side = D.gd.smokeBlocks(a, [P.pos[0] + 12, a[1], P.pos[2]]);
      o.cloud = g.gadgets().clouds.length; g.step(12000); o.gone = g.gadgets().clouds.length;
      return o;
    });
    expect(r.before).toBe(false);
    expect(r.blocked).toBe(true);
    expect(r.los).toBe(false);
    expect(r.side).toBe(false);
    expect(r.cloud).toBe(1);
    expect(r.gone).toBe(0);
  });

  test('locked gadgets need the shop; hold to aim, release to throw', async ({ page }) => {
    const r = await page.evaluate(() => {
      ECON.reset();
      const g = window.__game; g.start('range', { bots: 0 }); g.input.freezeRounds(); g.step(50);
      const o = { owned: g.gadgets().owned, smoke: g.input.gadget('smoke') };
      o.hold = g.input.gadget('frag', true); g.step(100); o.holding = g.gadgets().holding; g.input.gadget('frag', false); g.step(50);
      o.nades = g.gadgets().nades.length; o.charges = g.gadgets().charges.frag;
      return o;
    });
    expect(r.owned).toEqual(['bandage', 'frag']);
    expect(r.smoke).toBe('empty');
    expect(r.hold).toBe(true);
    expect(r.holding).toBe('frag');
    expect(r.nades).toBe(1);
    expect(r.charges).toBe(1);
  });

  test('bots use gadgets in a match', async ({ page }) => {
    test.setTimeout(180_000);
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('plaza', { mode: 1, teams: { a: 4, b: 4 } }); g.input.freezeRounds();
      for (let i = 0; i < 90 && g.gadgets().stats.botUses < 2; i++) g.step(1000);
      return g.gadgets().stats;
    });
    expect(r.botUses).toBeGreaterThan(0);
  });

  test('HUD shows gadget tiles, keys throw, scene renders with smoke', async ({ page }) => {
    await page.evaluate(() => { const g = window.__game; g.start('plaza', { bots: 0 }); g.input.freezeRounds(); g.step(100); });
    await expect(page.locator('#gdh .gt')).toHaveCount(6);
    await page.keyboard.down('Digit8'); await page.evaluate(() => window.__game.step(50));
    expect(await page.evaluate(() => window.__game.gadgets().holding)).toBe('smoke');
    await page.keyboard.up('Digit8'); await page.evaluate(() => window.__game.step(2500));
    expect(await page.evaluate(() => window.__game.gadgets().clouds.length)).toBe(1);
    const { stats } = await canvasStats(page, 'gadgets-smoke');
    expect(stats.distinctColors).toBeGreaterThan(16);
  });
});

test('touch: gadget button throws on release', async ({ page }) => {
  const errors = await openGame(page, '?test=1&touch=1');
  await waitReady(page);
  await page.evaluate(() => { const g = window.__game; g.start('range', { bots: 0 }); g.input.freezeRounds(); g.step(100); g.debug.P.gsel = 'frag'; g.step(200); });
  const btn = page.locator('#gtc .gb');
  await expect(btn).toBeVisible();
  const box = await btn.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const touch = (type) => page.evaluate(([type, x, y]) => {
    const el = document.elementFromPoint(x, y), t = new Touch({ identifier: 7, target: el, clientX: x, clientY: y });
    el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] }));
  }, [type, x, y]);
  await touch('touchstart'); await page.evaluate(() => window.__game.step(50));
  expect(await page.evaluate(() => window.__game.gadgets().holding)).toBe('frag');
  await touch('touchend'); await page.evaluate(() => window.__game.step(50));
  expect(await page.evaluate(() => window.__game.gadgets().nades.length)).toBe(1);
  expect(errors).toEqual([]);
});
