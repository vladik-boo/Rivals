// New maps (Station, Mesa, Skyline, Foundry): listed in the menu, playable with bots, objective points, big showdown map.
const { test, expect } = require('@playwright/test');
const { openGame, hasHook, waitReady, canvasStats } = require('./helpers');

const NEW = ['station', 'mesa', 'skyline', 'foundry'];

test.describe('maps', () => {
  let errors;
  test.beforeEach(async ({ page }) => {
    errors = await openGame(page);
    test.skip(!(await hasHook(page)), 'no test hook');
    await waitReady(page);
  });
  test.afterEach(async () => {
    const real = errors.filter((e) => !/favicon\.ico/i.test(e));
    expect(real, real.join('\n')).toEqual([]);
  });

  test('all 8 maps are offered, and every map has flag, vault and mid points', async ({ page }) => {
    const r = await page.evaluate(() => ({
      ids: window.__game.maps(),
      menu: [...document.querySelectorAll('[data-map]')].map((e) => e.dataset.map),
      obj: Object.fromEntries(MAPS.ids.map((id) => [id, MAPS.get(id).obj])),
    }));
    expect(r.ids).toEqual(['plaza', 'docks', 'temple', 'range', ...NEW]);
    for (const id of NEW) expect(r.menu).toContain(id);
    for (const id of r.ids) {
      const o = r.obj[id];
      expect(o.flag.a.length, id).toBe(3); expect(o.safe.b.length, id).toBe(3); expect(o.mid.length, id).toBe(3);
    }
    expect(r.obj.mesa.big).toBe(true);
  });

  test('bots roam and fight on each new map', async ({ page }) => {
    test.setTimeout(240_000);
    for (const id of NEW) {
      const r = await page.evaluate((id) => {
        const g = window.__game; g.start(id, { mode: 2, bots: 5 }); g.input.freezeRounds();
        const s0 = g.state().bots.map((b) => [b.x, b.z]);
        for (let i = 0; i < 25; i++) g.step(400);
        const s = g.state(), m = MAPS.get(id), W = m.size[0] / 2 + 0.5, D = m.size[1] / 2 + 0.5;
        return {
          map: s.map,
          moved: s.bots.filter((b, i) => Math.hypot(b.x - s0[i][0], b.z - s0[i][1]) > 3).length,
          inside: s.bots.every((b) => Math.abs(b.x) < W && Math.abs(b.z) < D && b.y > -1),
          kills: s.bots.reduce((a, b) => a + b.kills, 0) + s.kills,
          breakable: g.destruct().breakable,
        };
      }, id);
      expect(r.map).toBe(id);
      expect(r.moved, `${id}: bots that moved`).toBeGreaterThanOrEqual(3);
      expect(r.inside, `${id}: bots stay inside`).toBe(true);
      expect(r.kills, `${id}: fights happen`).toBeGreaterThan(0);
      expect(r.breakable, `${id}: breakable cover`).toBeGreaterThanOrEqual(6);
      await canvasStats(page, `map-new-${id}`);
    }
  });

  test('Mesa holds a 10-fighter free-for-all', async ({ page }) => {
    const r = await page.evaluate(() => {
      const g = window.__game; g.start('mesa', { mode: 2, bots: 9 }); g.input.freezeRounds(); g.step(200);
      const s = g.state(), pts = s.bots.map((b) => [b.x, b.z]).concat([[s.player.x, s.player.z]]);
      let minD = 1e9; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) minD = Math.min(minD, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
      return { n: s.bots.length + 1, alive: s.bots.filter((b) => b.alive).length, minD };
    });
    expect(r.n).toBe(10);
    expect(r.alive).toBe(9);
    expect(r.minD, 'spawns spread out').toBeGreaterThan(4);
  });
});
