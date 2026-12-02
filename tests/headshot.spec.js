// Headshots: more damage than body shots, a gold hit marker + "HEADSHOT" label, and a bigger coin reward for a headshot kill.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { openGame, waitReady } = require('./helpers');

const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');
const clean = (errors) => errors.filter((e) => !/favicon\.ico/i.test(e));

test('headshots deal more damage, show a headshot marker and pay more coins', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => {
    ECON.reset();
    const g = window.__game, d = g.debug;
    g.start('range', { mode: 2, bots: 1, difficulty: 1 });
    g.step(100);
    d.G.rs = 'live';
    const P = d.P, b = d.ents.find((e) => e.bot), out = {};
    const setup = () => {
      for (const e of [P, b]) { e.alive = true; e.hp = 100; e.sh = 0; e.vel = [0, 0, 0]; e.swap = 0; e.cd = 0; e.rl = 0; e.bq = 0; e.sm = 0; }
      P.pos = [0, 0.01, 0]; P.yaw = 0; P.h = 1.8; P.ads = true; P.vel = [0, 0, 0]; P.ground = true;
      b.pos = [0, 0.01, -8]; b.yaw = Math.PI; b.pitch = 0; b.h = 1.8; b.bot = false;
    };
    const eyeY = 0.01 + 1.8 - 0.18;
    const shoot = (wk, slot, y) => { setup(); P.pitch = Math.atan2(y - eyeY, 8); P.ws[slot] = wk; P.wi = slot; P.ammo[slot] = 99; d.tryFire(P); return 100 - b.hp; };
    for (const [wk, slot] of [['pi', 1], ['ar', 0], ['sr', 0]]) { out[wk] = { body: shoot(wk, slot, 1.0), head: shoot(wk, slot, 1.72) }; }
    // marker classes after a non-lethal headshot
    shoot('pi', 1, 1.72);
    const hm = document.querySelector('#ui .hm'), hsx = document.querySelector('#ui .hsx');
    out.marker = { head: hm.classList.contains('head'), label: hsx.textContent };
    // coins: body kill vs headshot kill (fresh streak each time)
    const c0 = ECON.coins; setup(); P.streak = 0; d.damage(b, 999, P, false, 'ar'); const c1 = ECON.coins;
    setup(); P.streak = 0; d.damage(b, 999, P, true, 'ar'); const c2 = ECON.coins;
    out.body = c1 - c0; out.headKill = c2 - c1;
    out.popup = document.querySelector('#ui .cn em').textContent;
    return out;
  });
  for (const wk of ['pi', 'ar', 'sr']) {
    expect(r[wk].body, `${wk} body hit`).toBeGreaterThan(0);
    expect(r[wk].head, `${wk} headshot`).toBeGreaterThanOrEqual(Math.min(100, r[wk].body * 1.75));
  }
  expect(r.marker.head).toBe(true);
  expect(r.marker.label).toBe('HEADSHOT');
  expect(r.body).toBe(10);
  expect(r.headKill).toBe(25);
  expect(r.popup).toContain('+25');
  fs.mkdirSync(SCREENS, { recursive: true });
  await page.screenshot({ path: path.join(SCREENS, 'headshot.png') });
  expect(clean(errors)).toEqual([]);
});
