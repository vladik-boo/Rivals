// Destruction E2E: bullets dent walls/floors and chip breakable cover, explosions leave craters and blow cover apart,
// big structure never breaks, cover comes back (next round / later in FFA), online state string round-trips, bots keep playing.
const { test, expect } = require('@playwright/test');
const { openGame, waitReady, canvasStats } = require('./helpers');

// stand a few metres from breakable box `b` (first spot with a clear shot), aim at its centre
const aimAt = () => {
  window.__aim = (b, dist = 5) => {
    const g = window.__game, P = g.debug.P;
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, x = b.c[0] + Math.cos(a) * dist, z = b.c[2] + Math.sin(a) * dist;
      P.pos = [x, 0.02, z]; P.vel = [0, 0, 0]; P.alive = true;
      const v = [b.c[0] - x, Math.min(b.c[1], b.top - 0.2) - 1.62, b.c[2] - z];
      P.yaw = Math.atan2(-v[0], -v[2]); P.pitch = Math.atan2(v[1], Math.hypot(v[0], v[2])); P.ads = true;
      const before = g.destruct().boxes.find((q) => q.i === b.i).hp;
      P.cd = 0; P.rl = 0; P.ammo[P.wi] = 30; g.debug.tryFire(P);
      if (g.destruct().boxes.find((q) => q.i === b.i).hp < before) return true;
    }
    return false;
  };
};

test.describe('destruction', () => {
  let errors;
  test.beforeEach(async ({ page }) => {
    errors = await openGame(page);
    await waitReady(page);
    await page.evaluate(aimAt);
  });
  test.afterEach(async () => {
    const real = errors.filter((e) => !/favicon\.ico/i.test(e));
    expect(real, real.join('\n')).toEqual([]);
  });

  test('every map has breakable cover, but no walls, stairs or buildings', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game, o = {};
      for (const m of g.maps()) { g.start(m, { bots: 0 }); const s = g.destruct(); o[m] = { n: s.breakable, big: s.boxes.filter((b) => b.top - (2 * b.c[1] - b.top) > 2.8).length, mats: [...new Set(s.boxes.map((b) => b.mat))] }; }
      return o;
    });
    for (const m of Object.keys(r)) {
      expect(r[m].n, m).toBeGreaterThanOrEqual(4);
      expect(r[m].big, m).toBe(0);
      for (const mat of r[m].mats) expect(['wood', 'sand', 'plastic', 'brick']).toContain(mat);
    }
  });

  test('bullets leave dents and chips, wear cover down a little, and enough of them break it', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('docks', { bots: 0, weapon: 'ar' }); g.input.freezeRounds(); g.step(50);
      const b = g.destruct().boxes.find((q) => q.mat === 'wood'), o = { max: b.hp };
      o.aimed = window.__aim(b);
      o.decals = g.destruct().decals; o.debris = g.destruct().debris;
      o.afterOne = g.destruct().boxes.find((q) => q.i === b.i).hp;
      for (let i = 0; i < 40 && !g.destruct().boxes.find((q) => q.i === b.i).dead; i++) { const P = g.debug.P; P.cd = 0; P.ammo[P.wi] = 30; g.debug.tryFire(P); g.step(20); }
      const s = g.destruct(); o.dead = s.boxes.find((q) => q.i === b.i).dead; o.broken = s.broken;
      // the floor takes dents too
      const P = g.debug.P; P.pitch = -1.2; P.cd = 0; const d0 = g.destruct().decals; g.debug.tryFire(P); o.floor = g.destruct().decals > d0 || g.destruct().decals >= 110;
      return o;
    });
    expect(r.aimed).toBe(true);
    expect(r.decals).toBeGreaterThan(0);
    expect(r.debris).toBeGreaterThan(0);
    expect(r.afterOne).toBeLessThan(r.max);
    expect(r.afterOne).toBeGreaterThan(r.max * 0.85); // one bullet only chips it
    expect(r.dead).toBe(true);
    expect(r.broken).toBeGreaterThanOrEqual(1);
    expect(r.floor).toBe(true);
  });

  test('a rocket blows cover apart, you can walk and shoot through the gap, it comes back next round', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('range', { mode: 0, bots: 1 }); g.input.freezeRounds(); g.step(50);
      const s0 = g.destruct(), b = s0.boxes.find((q) => q.mat === 'sand'), o = { n: s0.breakable };
      g.debug.explode([b.c[0] + 1.2, 0.3, b.c[2] + 1.2], g.debug.P, 'rl'); g.step(100);
      const s1 = g.destruct(); o.dead = s1.boxes.find((q) => q.i === b.i).dead; o.decals = s1.decals; o.debris = s1.debris;
      // a sandbag wall standing where it was is gone from collision: drop the player into its spot, they reach the ground
      const P = g.debug.P; P.pos = [b.c[0], 3, b.c[2]]; P.vel = [0, 0, 0]; g.step(1200); o.y = P.pos[1];
      // next round restores it
      g.debug.G.rs = 'post'; g.debug.G.rt = 0.01; g.step(200); o.round = g.state().round; o.back = g.destruct().boxes.find((q) => q.i === b.i).dead === false; o.brokenAfter = g.destruct().broken;
      return o;
    });
    expect(r.dead).toBe(true);
    expect(r.decals).toBeGreaterThan(2);
    expect(r.debris).toBeGreaterThan(10);
    expect(r.y).toBeLessThan(0.1);
    expect(r.round).toBe(2);
    expect(r.back).toBe(true);
    expect(r.brokenAfter).toBe(0);
  });

  test('frag grenades break cover too; in FFA broken cover grows back later', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('plaza', { bots: 0 }); g.input.freezeRounds(); g.step(50);
      const b = g.destruct().boxes.find((q) => q.mat === 'wood'), o = {};
      g.debug.ds.blast([b.c[0] + 0.8, 0.3, b.c[2]], 5.5, 120); g.step(50);
      o.dead = g.destruct().boxes.find((q) => q.i === b.i).dead;
      g.debug.P.pos = [40, 0, 40]; // stand away from it
      g.debug.ds.update(40); o.back = !g.destruct().boxes.find((q) => q.i === b.i).dead;
      return o;
    });
    expect(r.dead).toBe(true);
    expect(r.back).toBe(true);
  });

  test('online state string round-trips (guests copy the host)', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('docks', { bots: 0 }); g.step(50);
      const n = g.destruct().breakable, s = '3'.repeat(n);
      g.debug.ds.apply(s); g.step(20);
      const o = { broken: g.destruct().broken, n, snap: g.debug.ds.snap() };
      g.debug.ds.apply('0'.repeat(n)); g.step(20); o.after = g.destruct().broken;
      return o;
    });
    expect(r.broken).toBe(r.n);
    expect(r.snap).toBe('3'.repeat(r.n));
    expect(r.after).toBe(0);
  });

  test('bots keep fighting with all cover destroyed, and the scene still renders', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('range', { bots: 5 }); g.input.freezeRounds(); g.step(50);
      g.debug.ds.breakAll(); const start = g.state().bots.map((b) => [b.x, b.z]);
      g.step(15000);
      const st = g.state(), moved = st.bots.filter((b, i) => Math.hypot(b.x - start[i][0], b.z - start[i][1]) > 2).length;
      return { moved, broken: g.destruct().broken, n: g.destruct().breakable, debris: g.destruct().debris };
    });
    expect(r.moved).toBeGreaterThanOrEqual(3);
    expect(r.broken).toBeGreaterThan(0);
    const { stats } = await canvasStats(page, 'destruct-range');
    expect(stats.distinctColors).toBeGreaterThan(20);
  });
});
