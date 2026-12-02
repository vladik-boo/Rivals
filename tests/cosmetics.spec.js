// Locker (avatar look, weapon skins, emotes), redeem codes and the hidden code on Range.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { openGame, waitReady } = require('./helpers');

const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');
const shot = async (page, name) => { fs.mkdirSync(SCREENS, { recursive: true }); await page.waitForTimeout(250); await page.screenshot({ path: path.join(SCREENS, `cosm-${name}.png`) }); };
const clean = (errors) => errors.filter((e) => !/favicon\.ico/i.test(e));
const fresh = (page) => page.evaluate(() => { ECON.reset(); COSM.reset(); });

const CODES = { RELEASE: 500, OVERRIDE: 1000, FREECOINS: 250, OVR2026: 750, '100LIKES': 300, '1KVISITS': 500, '10KVISITS': 1500 };
const ITEMS = { GLITCH404: 'skin:glitch', SECRET777: 'skin:mystery', OVRLEGEND: 'skin:legend', HIDDEN404: 'skin:hidden', ERROR999: 'emote:error' };

test('every code from the list works once, wrong codes are refused', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await fresh(page);
  const r = await page.evaluate(([coins, items]) => {
    const out = {};
    for (const c in coins) { const c0 = ECON.coins; const x = COSM.redeem(c.toLowerCase()); out[c] = { ok: x.ok, gain: ECON.coins - c0 }; }
    for (const c in items) { const x = COSM.redeem(' ' + c + ' '); out[c] = { ok: x.ok, owns: COSM.owns(items[c]) }; }
    out.again = COSM.redeem('RELEASE').reason;
    out.bad = COSM.redeem('NOTACODE').reason;
    out.count = COSM.redeemed();
    return out;
  }, [CODES, ITEMS]);
  for (const c in CODES) expect(r[c], c).toEqual({ ok: true, gain: CODES[c] });
  for (const c in ITEMS) expect(r[c], c).toEqual({ ok: true, owns: true });
  expect(r.again).toBe('used');
  expect(r.bad).toBe('invalid');
  expect(r.count).toBe(12);
  // persisted
  await page.reload();
  await waitReady(page);
  expect(await page.evaluate(() => [COSM.redeem('GLITCH404').reason, COSM.owns('skin:glitch')])).toEqual(['used', true]);
  expect(clean(errors)).toEqual([]);
});

test('Codes window redeems from the menu', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await fresh(page);
  await page.evaluate(() => UI.refresh());
  await page.click('#ui .codesbtn');
  await expect(page.locator('#codes.on')).toBeVisible();
  await page.fill('#codes input', 'nope');
  await page.click('#codes .go');
  await expect(page.locator('#codes .msg .bad')).toBeVisible();
  await page.fill('#codes input', 'release');
  await page.keyboard.press('Enter');
  await expect(page.locator('#codes .msg .ok')).toContainText('500');
  expect(await page.evaluate(() => ECON.coins)).toBe(600);
  await page.fill('#codes input', 'GLITCH404');
  await page.click('#codes .go');
  await expect(page.locator('#codes .msg .prev svg')).toBeVisible();
  await shot(page, 'codes');
  await page.click('#codes [data-rsee]');
  await expect(page.locator('#codes.on')).toHaveCount(0);
  await expect(page.locator('#ui .lk-sk')).toBeVisible();
  expect(await page.evaluate(() => COSM.skinOf('ar'))).toBe('glitch');
  expect(clean(errors)).toEqual([]);
});

test('Locker: change the avatar, try on and buy items, equip skins and emotes', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await fresh(page);
  await page.evaluate(() => { ECON.grant(5000); UI.setTab('locker'); });
  await expect(page.locator('#ui .lk-av .stage svg')).toBeVisible();
  await page.click('#ui [data-clook="shirt"][data-v="4"]');
  await page.click('#ui [data-clook="pants"][data-v="12"]');
  await page.click('#ui [data-citem="hair"][data-v="mohawk"]');
  // locked item: first click tries it on, the buy button buys and wears it
  await page.click('#ui [data-citem="hat"][data-v="crown"]');
  await expect(page.locator('#ui .tryon')).toBeVisible();
  expect(await page.evaluate(() => COSM.look.hat)).toBe('none');
  await page.click('#ui .tryon [data-cbuy="hat:crown"]');
  await page.click('#ui [data-citem="back"][data-v="wings"]');
  await page.click('#ui .tryon [data-cbuy="back:wings"]');
  await page.click('#ui [data-citem="face"][data-v="shades"]');
  const s = await page.evaluate(() => ({ look: COSM.look, coins: ECON.coins }));
  expect(s.look).toMatchObject({ shirt: 4, pants: 12, hair: 'mohawk', hat: 'crown', back: 'wings', face: 'shades' });
  expect(s.coins).toBe(5100 - 1200 - 1000);
  await shot(page, 'locker-avatar');
  // weapon skins
  await page.click('#ui [data-csub="skins"]');
  await page.click('#ui [data-cbuy="skin:gold"]');
  expect(await page.evaluate(() => COSM.skinOf('ar'))).toBe('gold');
  await expect(page.locator('#ui .card.sk.code').first()).toBeVisible();
  await shot(page, 'locker-skins');
  await page.click('#ui [data-call="gold"]');
  expect(await page.evaluate(() => COSM.skinOf('pi'))).toBe('gold');
  // emotes: the code one is locked until redeemed
  await page.click('#ui [data-csub="emotes"]');
  await expect(page.locator('#ui [data-cemote="error"]')).toHaveCount(0);
  await page.evaluate(() => { COSM.redeem('ERROR999'); UI.refresh(); });
  expect(await page.evaluate(() => COSM.emote)).toBe('error');
  // RU labels
  await page.evaluate(() => I18N.set('ru'));
  await expect(page.locator('#ui .tab.on')).toContainText('Гардероб');
  await page.evaluate(() => I18N.set('en'));
  // persists
  await page.reload();
  await waitReady(page);
  expect(await page.evaluate(() => [COSM.look.hat, COSM.skinOf('ar'), COSM.owns('back:wings')])).toEqual(['crown', 'gold', true]);
  expect(clean(errors)).toEqual([]);
});

test('look and skins show in a match, B plays an emote seen from outside', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await fresh(page);
  await page.evaluate(() => {
    ECON.grant(5000); COSM.redeem('ERROR999'); COSM.redeem('OVRLEGEND');
    COSM.buy('hat:crown'); COSM.buy('back:cape');
    COSM.setLook('shirt', 9); COSM.setLook('hat', 'crown'); COSM.setLook('back', 'cape'); COSM.setLook('acc', 1);
    COSM.equipSkin('ar', 'legend');
    window.__game.start('plaza', { mode: 2, bots: 3, weapon: 'ar' });
  });
  const st = await page.evaluate(() => {
    const d = window.__game.debug, P = d.P;
    return { hat: P.lk.l.hat, skin: P.wsk.ar, arm: P.cz.arm, boxes: P.cbx.length, bots: d.ents.filter((e) => e.bot).every((e) => e.lk && e.cz) };
  });
  expect(st).toMatchObject({ hat: 'crown', skin: 'legend', bots: true });
  expect(st.boxes).toBeGreaterThan(5);
  await page.evaluate(() => window.__game.step(300));
  await shot(page, 'fp-legend');
  await page.keyboard.press('KeyB');
  const em = await page.evaluate(() => { window.__game.step(900); const P = window.__game.debug.P; return { id: P.emo && P.emo.id, tp: P.tp }; });
  expect(em).toEqual({ id: 'error', tp: 1 });
  await page.waitForTimeout(150);
  await shot(page, 'emote');
  // moving cancels it
  await page.evaluate(() => { window.__game.input.move(1, 0); window.__game.step(600); window.__game.input.move(0, 0); });
  expect(await page.evaluate(() => window.__game.debug.P.emo)).toBeNull();
  expect(clean(errors)).toEqual([]);
});

test('a code is hidden behind the target boards on Range', async ({ page }) => {
  const errors = await openGame(page);
  await waitReady(page);
  await page.evaluate(() => window.__game.start('range', { mode: 2, bots: 1 }));
  const msg = await page.evaluate(() => {
    const d = window.__game.debug, P = d.P; d.G.rs = 'live';
    P.pos = [12, 0.02, 15.2]; P.vel = [0, 0, 0]; P.yaw = 0; P.pitch = -0.2;
    window.__game.step(200);
    return document.getElementById('sub').textContent;
  });
  expect(msg).toContain('HIDDEN404');
  await shot(page, 'secret');
  expect(clean(errors)).toEqual([]);
});

test('network looks are sanitised', async ({ page }) => {
  await openGame(page);
  await waitReady(page);
  const r = await page.evaluate(() => COSM.clean({ l: { hat: '<script>', shirt: 999, hair: 'spiky' }, w: { ar: 'gold', x: 'nope', '<b>': 'gold' }, em: 'zzz' }));
  expect(r.l.hat).toBe('none');
  expect(r.l.shirt).toBe(0);
  expect(r.l.hair).toBe('spiky');
  expect(r.w).toEqual({ ar: 'gold' });
  expect(r.em).toBe('groove');
});
