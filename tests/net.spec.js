// Online play: two browser contexts (host + guest) connect over real WebRTC; the PeerJS relay is mocked in-test.
const { test, expect } = require('@playwright/test');
const { SCREENS } = require('./helpers');
const fs = require('fs'), path = require('path');

// Minimal PeerJS-compatible signaling server living in the test process.
async function mockRelay(ctx, hub) {
  await ctx.routeWebSocket(/peerjs\.com|emqx|hivemq|mosquitto/, (ws) => {
    const u = new URL(ws.url());
    if (!/peerjs/.test(u.host)) { ws.close(); return; }
    const id = u.searchParams.get('id');
    if (hub.has(id)) { ws.send(JSON.stringify({ type: 'ID-TAKEN' })); ws.close(); return; }
    hub.set(id, ws);
    ws.send(JSON.stringify({ type: 'OPEN' }));
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'HEARTBEAT') return;
      const d = hub.get(m.dst);
      if (d) d.send(JSON.stringify({ ...m, src: id }));
    });
    ws.onClose(() => { if (hub.get(id) === ws) hub.delete(id); });
  });
}
const Q = '?test=1&relays=peerjs&ice=none';
const shot = async (page, name) => { fs.mkdirSync(SCREENS, { recursive: true }); await page.screenshot({ path: path.join(SCREENS, name + '.png') }); };
function watch(page) { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); return errs; }

async function hostAndJoin(browser, hub, { guestViewport } = {}) {
  const hc = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const gc = await browser.newContext({ viewport: guestViewport || { width: 1280, height: 800 } });
  await mockRelay(hc, hub); await mockRelay(gc, hub);
  const host = await hc.newPage(), guest = await gc.newPage();
  const he = watch(host), ge = watch(guest);
  await host.goto('/' + Q);
  await host.waitForFunction(() => window.__game && window.__game.ready && window.NET);
  await host.locator('[data-act="online"]').click();
  await expect(host.locator('#net .code').first()).toHaveText(/^[A-Z0-9]{6}$/);
  await expect(host.locator('#net .st')).toHaveClass(/ok/);
  const code = await host.evaluate(() => NET.code);
  await guest.goto('/' + Q + '&join=' + code);
  await expect(guest.locator('#net .pl', { hasText: 'host' })).toBeVisible({ timeout: 30000 });
  await expect(host.locator('#net .pl')).toHaveCount(2);
  return { hc, gc, host, guest, code, he, ge };
}

test('host creates a room, guest joins by link, lobby syncs', async ({ browser }) => {
  const hub = new Map();
  const { hc, gc, host, guest, code, he, ge } = await hostAndJoin(browser, hub, { guestViewport: { width: 390, height: 844 } });
  // QR code + invite link with ?join=CODE
  await expect(host.locator('#net .qr svg')).toBeVisible();
  expect(await host.evaluate(() => NET.inviteUrl(NET.code))).toMatch(new RegExp('\\?join=' + code + '$'));
  // guest renames, picks a weapon, becomes ready; host sees it
  await guest.fill('#net-name', 'Guesty'); await guest.locator('#net-name').blur();
  await guest.locator('#net [data-a="gun"][data-v="sg"]').click();
  await expect(host.locator('#net [data-test="start"]')).toBeDisabled();
  await guest.locator('#net [data-test="ready"]').click();
  await expect(host.locator('#net .pl', { hasText: 'Guesty' })).toContainText(/Ready/);
  await expect(host.locator('#net [data-test="start"]')).toBeEnabled();
  // host changes the map; guest sees it (read-only)
  await host.locator('#net [data-k="map"][data-v="temple"]').click();
  await expect(guest.locator('#net [data-k="map"][data-v="temple"]')).toHaveClass(/on/);
  await expect(guest.locator('#net [data-k="map"][data-v="temple"]')).toBeDisabled();
  await shot(host, 'net-lobby-host'); await shot(guest, 'net-lobby-guest');
  // guest leaves -> host list shrinks
  await guest.locator('#net [data-a="leave"]').click();
  await expect(host.locator('#net .pl:not(.empty)')).toHaveCount(1, { timeout: 20000 });
  expect(he).toEqual([]); expect(ge).toEqual([]);
  await hc.close(); await gc.close();
});

test('manual pairing without relays (offer link + reply code)', async ({ browser }) => {
  const hc = await browser.newContext(), gc = await browser.newContext();
  const block = (ctx) => ctx.routeWebSocket(/./, (ws) => ws.close());
  await block(hc); await block(gc);
  const host = await hc.newPage(), guest = await gc.newPage();
  await host.goto('/?test=1&relays=peerjs&ice=none');
  await host.waitForFunction(() => window.NET && window.__game && window.__game.ready);
  await host.evaluate(() => NET.host());
  await expect(host.locator('#net .st')).toHaveClass(/warn/);
  await host.locator('#net [data-a="manual"]').click();
  await host.waitForFunction(() => !!NET.manualLink);
  const link = await host.evaluate(() => NET.manualLink);
  expect(link).toMatch(/\?join=[A-Z0-9]{6}#o=z/);
  await guest.goto(link.replace(/^https?:\/\/[^/]+\//, '/').replace('?', '?test=1&ice=none&'));
  await guest.waitForFunction(() => window.NET && !!NET.reply, null, { timeout: 20000 });
  const reply = await guest.evaluate(() => NET.reply);
  await host.fill('#net-reply', reply);
  await host.locator('#net [data-a="maccept"]').click();
  await expect(host.locator('#net .pl')).toHaveCount(2, { timeout: 20000 });
  await expect(guest.locator('#net .pl', { hasText: 'host' })).toBeVisible();
  await hc.close(); await gc.close();
});
