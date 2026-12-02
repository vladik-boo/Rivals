// Objective modes E2E: Capture the Flag, Vault Raid, Wipeout, Last Stand (battle royale with a shrinking storm).
// Rules are checked by driving the player through the test hook; bots are checked by letting a bots-only match run.
const { test, expect } = require('@playwright/test');
const { openGame, waitReady, canvasStats } = require('./helpers');

test.describe('game modes', () => {
  let errors;
  test.beforeEach(async ({ page }) => {
    errors = await openGame(page);
    await waitReady(page);
  });
  test.afterEach(async () => {
    const real = errors.filter((e) => !/favicon\.ico/i.test(e));
    expect(real, real.join('\n')).toEqual([]);
  });

  test('menu lists the new modes and starts Capture the Flag', async ({ page }) => {
    for (const id of ['ctf', 'heist', 'wipeout', 'showdown']) await expect(page.locator(`#ui [data-mode="${id}"]`)).toBeVisible();
    await page.click('#ui [data-mode="ctf"]');
    await page.click('#ui [data-act="start"]');
    await expect.poll(() => page.evaluate(() => window.__game.state().mode)).toBe('ctf');
    const s = await page.evaluate(() => window.__game.state());
    expect(s.obj.kind).toBe('ctf');
    expect(s.obj.flags.map((f) => f.state)).toEqual(['home', 'home']);
  });

  test('CTF: take the enemy flag, carry it home, score; dropped flag returns', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('plaza', { mode: 'ctf', teams: { a: 1, b: 1 } }); const P = D.P;
      const bot = D.ents.find((e) => e.bot); bot.alive = false; bot.resp = 999; // empty arena
      const o = () => g.state().obj, put = (p) => { P.pos = [p[0], p[1] + 0.02, p[2]]; P.vel = [0, 0, 0]; };
      put(o().flags[1].home); g.step(100);
      const took = o().flags[1].state, me = o().flags[1].carrierIsMe;
      put(o().flags[0].home); g.step(100);
      const after = { score: g.state().score, red: o().flags[1].state };
      // grab again and die on the way: the flag drops where the carrier fell, the owner's touch returns it
      put(o().flags[1].home); g.step(100); const mid = [5, 0, 5]; put(mid); g.step(50);
      D.damage(P, 999, null, false, ''); g.step(50);
      const dropped = o().flags[1].state;
      bot.alive = true; bot.pos = [o().flags[1].x, o().flags[1].y + 0.02, o().flags[1].z]; bot.resp = 999; g.step(100);
      return { took, me, after, dropped, returned: o().flags[1].state };
    });
    expect(r.took).toBe('car');
    expect(r.me).toBe(true);
    expect(r.after).toEqual({ score: [1, 0], red: 'home' });
    expect(r.dropped).toBe('drop');
    expect(r.returned).toBe('home');
  });

  test('CTF: three captures win the match', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('docks', { mode: 'ctf', teams: { a: 1, b: 1 } }); const P = D.P;
      const bot = D.ents.find((e) => e.bot); bot.alive = false; bot.resp = 999;
      const f = () => g.state().obj.flags, put = (p) => { P.pos = [p[0], p[1] + 0.02, p[2]]; P.vel = [0, 0, 0]; };
      for (let i = 0; i < 3; i++) { put(f()[1].home); g.step(60); put(f()[0].home); g.step(60); }
      return { scene: g.state().scene, score: g.state().score };
    });
    expect(r).toEqual({ scene: 'over', score: [3, 0] });
  });

  test('CTF bots carry flags and score on their own', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('plaza', { mode: 'ctf', teams: { a: 3, b: 3 }, difficulty: 1 }); const P = D.P;
      P.pos = [0, 30, 0]; let taken = 0;
      for (let s = 0; s < 200 && g.state().scene === 'playing'; s++) { P.alive = false; P.resp = 99; g.step(1000); if (g.state().obj && g.state().obj.flags.some((x) => x.state === 'car')) taken++; }
      const sc = g.state().score; return { taken, caps: sc[0] + sc[1] };
    });
    expect(r.taken).toBeGreaterThan(0);
    expect(r.caps).toBeGreaterThan(0);
  });

  test('Vault Raid: shooting the enemy vault damages it, own vault is immune, cracking it wins', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('range', { mode: 'heist', teams: { a: 1, b: 1 }, weapon: 'ar' }); const P = D.P;
      const bot = D.ents.find((e) => e.bot); bot.alive = false; bot.resp = 999;
      const v = () => g.state().obj.vaults;
      // fire from the first spot around the vault with a clear shot at it
      const shoot = (vt) => { const t = v()[vt]; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = t.x + Math.cos(a) * 5, z = t.z + Math.sin(a) * 5;
        P.pos = [x, t.y + 0.02, z]; P.vel = [0, 0, 0]; const d = [t.x - x, t.y + 0.9 - (t.y + 1.62), t.z - z]; P.yaw = Math.atan2(-d[0], -d[2]); P.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]));
        const before = v()[vt].hp; P.ads = true; P.cd = 0; P.rl = 0; P.ammo[P.wi] = 30; D.tryFire(P); if (v()[vt].hp < before) return; } };
      const max = v()[1].max;
      shoot(1); const red = v()[1].hp; shoot(0); const blue = v()[0].hp;
      // rockets hurt it too
      D.explode([v()[1].x, 1, v()[1].z + 1.6], P, 'rl'); const afterRocket = v()[1].hp;
      D.OB.vaults[1].hp = 5; shoot(1); g.step(50);
      return { max, red, blue, blueMax: v()[0].max, afterRocket, scene: g.state().scene, score: g.state().score };
    });
    expect(r.red).toBeLessThan(r.max);
    expect(r.blue).toBe(r.blueMax);
    expect(r.afterRocket).toBeLessThan(r.red);
    expect(r.scene).toBe('over');
    expect(r.score[0]).toBe(100);
  });

  test('Vault Raid bots attack the enemy vault', async ({ page }) => {
    const hp = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('docks', { mode: 'heist', teams: { a: 3, b: 3 }, difficulty: 1 }); const P = D.P;
      for (let s = 0; s < 60 && g.state().scene === 'playing'; s++) { P.alive = false; P.resp = 99; g.step(1000); }
      return g.state().obj ? g.state().obj.vaults.map((v) => v.hp / v.max) : [0, 0];
    });
    expect(Math.min(...hp)).toBeLessThan(1);
  });

  test('Wipeout: each takedown scores for the team, first to the goal wins', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('range', { mode: 'wipeout', teams: { a: 1, b: 2 } }); const P = D.P;
      const goal = g.state().obj.goal, foe = D.ents.find((e) => e.team === 1);
      D.damage(foe, 999, P, false, 'ar'); const one = g.state().score.slice();
      for (let i = 0; i < 60 && g.state().scene === 'playing'; i++) { const f = D.ents.find((e) => e.team === 1 && e.alive); if (f) D.damage(f, 9999, P, false, 'ar'); g.step(3500); }
      return { goal, one, scene: g.state().scene, score: g.state().score };
    });
    expect(r.goal).toBeGreaterThanOrEqual(8);
    expect(r.one).toEqual([1, 0]);
    expect(r.scene).toBe('over');
    expect(r.score[0]).toBe(r.goal);
  });

  test('Last Stand: one life, the storm shrinks and hurts outside, last fighter wins', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, D = g.debug;
      g.start('temple', { mode: 'showdown', bots: 9 }); const P = D.P;
      const n = D.ents.length, z0 = g.state().obj.zone.r;
      const foe = D.ents.find((e) => e.bot); D.damage(foe, 9999, P, false, 'ar'); for (let i = 0; i < 5; i++) { P.hp = 1e9; g.step(1000); }
      const stillDead = !foe.alive;
      for (let i = 0; i < 60; i++) { P.hp = 1e9; g.step(1000); } const z1 = g.state().obj.zone; const live = g.state().scene;
      // stand outside the storm: health drops
      P.hp = 100; P.sh = 0; P.pos = [z1.x + z1.r + 3, 0.02, z1.z]; if (Math.abs(P.pos[0]) > 30) P.pos[0] = z1.x - z1.r - 3; P.vel = [0, 0, 0];
      const hp0 = P.hp; for (let i = 0; i < 30; i++) { P.pos = [P.pos[0], Math.max(P.pos[1], 0.02), P.pos[2]]; g.step(33); }
      const hurt = hp0 - P.hp;
      for (const e of D.ents) if (e !== P) e.alive = false;
      P.hp = 100; P.pos = [z1.x, 5, z1.z]; g.step(200);
      return { n, z0, z1: z1.r, stillDead, hurt, live, scene: g.state().scene };
    });
    expect(r.n).toBe(10);
    expect(r.stillDead).toBe(true);
    expect(r.z1).toBeLessThan(r.z0);
    expect(r.live).toBe('playing');
    expect(r.hurt).toBeGreaterThan(0);
    expect(r.scene).toBe('over');
  });

  test('objectives render on every map in every mode', async ({ page }) => {
    const maps = await page.evaluate(() => window.__game.maps());
    for (const mode of ['ctf', 'heist', 'showdown']) for (const m of maps) {
      await page.evaluate(({ mode, m }) => { const g = window.__game; g.start(m, { mode, teams: mode === 'showdown' ? null : { a: 2, b: 2 }, bots: mode === 'showdown' ? 5 : undefined }); g.step(500); }, { mode, m });
      const o = await page.evaluate(() => window.__game.state().obj);
      expect(o.kind).toBe(mode === 'showdown' ? 'sd' : mode);
      if (o.flags) expect(Math.hypot(o.flags[0].x - o.flags[1].x, o.flags[0].z - o.flags[1].z)).toBeGreaterThan(15);
      if (o.vaults) expect(Math.hypot(o.vaults[0].x - o.vaults[1].x, o.vaults[0].z - o.vaults[1].z)).toBeGreaterThan(15);
    }
    await page.evaluate(() => { const g = window.__game; g.start('plaza', { mode: 'ctf', teams: { a: 2, b: 2 } }); const P = g.debug.P, f = g.state().obj.flags[1];
      P.pos = [f.x + 6, 0.02, f.z + 6]; P.yaw = Math.atan2(6, 6); P.pitch = -0.1; g.step(100); });
    const { stats } = await canvasStats(page, 'mode-ctf');
    expect(stats.distinctColors).toBeGreaterThan(30);
    await expect(page.locator('#mk i').first()).toBeVisible();
    await expect(page.locator('#mo')).toBeVisible();
  });
});
