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
test.setTimeout(240_000);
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

const st = (p) => p.evaluate(() => { const g = window.__game.debug; const P = g.P;
  return { scene: window.__game.state().scene, rs: g.G.rs, n: g.ents.length, me: g.ents.indexOf(P),
    ents: g.ents.map((e) => ({ name: e.name, team: e.team, bot: !!e.bot, x: e.pos[0], z: e.pos[2], hp: e.hp, alive: e.alive, k: e.k, d: e.d })) }; });

test('online duel: host starts, guest movement and hits sync through the host', async ({ browser }) => {
  const hub = new Map();
  const { hc, gc, host, guest, he, ge } = await hostAndJoin(browser, hub);
  await host.locator('#net [data-k="mode"][data-v="duel"]').click();
  await host.locator('#net [data-k="bots"][data-v="off"]').click();
  await guest.locator('#net [data-test="ready"]').click();
  await expect(host.locator('#net [data-test="start"]')).toBeEnabled();
  await host.locator('#net [data-test="start"]').click();
  await expect.poll(async () => (await st(guest)).scene, { timeout: 20000 }).toBe('playing');
  expect((await st(host)).scene).toBe('playing');
  await expect(guest.locator('#net')).toBeHidden();
  let H = await st(host), Gs = await st(guest);
  expect(H.n).toBe(2); expect(Gs.n).toBe(2);
  expect(H.ents.filter((e) => e.bot).length).toBe(0);
  const hostIdx = H.me, guestIdx = Gs.me;
  expect(hostIdx).not.toBe(guestIdx);
  expect(H.ents[hostIdx].team).not.toBe(H.ents[guestIdx].team);
  // guest spawn position matches the host's view of the guest
  await expect.poll(async () => { const a = (await st(host)).ents[guestIdx], b = (await st(guest)).ents[guestIdx]; return Math.hypot(a.x - b.x, a.z - b.z); }, { timeout: 10000 }).toBeLessThan(1);
  // fight starts; guest walks forward -> host sees it move
  await host.evaluate(() => window.__game.input.freezeRounds());
  await expect.poll(async () => (await st(guest)).rs).toBe('live');
  const g0 = (await st(host)).ents[guestIdx];
  await guest.evaluate(() => window.__game.input.move(1, 0));
  await expect.poll(async () => { const a = (await st(host)).ents[guestIdx]; return Math.hypot(a.x - g0.x, a.z - g0.z); }, { timeout: 30000 }).toBeGreaterThan(1.5);
  await guest.evaluate(() => window.__game.input.move(0, 0));
  // host's position as seen by the guest follows the host
  const h0 = (await st(host)).ents[hostIdx];
  await host.evaluate(() => window.__game.input.move(1, 0));
  await expect.poll(async () => { const a = (await st(host)).ents[hostIdx]; return Math.hypot(a.x - h0.x, a.z - h0.z); }, { timeout: 30000 }).toBeGreaterThan(1);
  await host.evaluate(() => window.__game.input.move(0, 0));
  await expect.poll(async () => { const a = (await st(host)).ents[hostIdx], b = (await st(guest)).ents[hostIdx]; return Math.hypot(a.x - b.x, a.z - b.z); }, { timeout: 10000 }).toBeLessThan(0.5);
  await shot(guest, 'net-match-guest'); await shot(host, 'net-match-host');
  // guest's hit is reported to the host, which applies the damage
  await guest.evaluate((i) => { const g = window.__game.debug; g.damage(g.ents[i], 60, g.P, false, 'ar'); }, hostIdx);
  await expect.poll(async () => (await st(host)).ents[hostIdx].hp, { timeout: 10000 }).toBeLessThan(100);
  await expect.poll(async () => (await st(guest)).ents[hostIdx].hp, { timeout: 10000 }).toBeLessThan(100);
  // a kill shows up on both sides
  await guest.evaluate((i) => { const g = window.__game.debug; g.damage(g.ents[i], 900, g.P, true, 'ar'); }, hostIdx);
  await expect.poll(async () => (await st(host)).ents[guestIdx].k, { timeout: 10000 }).toBe(1);
  await expect.poll(async () => (await st(guest)).ents[guestIdx].k, { timeout: 10000 }).toBe(1);
  await expect.poll(async () => (await st(guest)).ents[hostIdx].alive).toBe(false);
  expect(he).toEqual([]); expect(ge).toEqual([]);
  await hc.close(); await gc.close();
});

test('online teams with bots: bots run on the host and move on the guest; guest leaving turns into a bot', async ({ browser }) => {
  const hub = new Map();
  const { hc, gc, host, guest } = await hostAndJoin(browser, hub);
  await host.locator('#net [data-k="mode"][data-v="teams"]').click();
  await host.locator('#net [data-k="bots"][data-v="easy"]').click();
  await guest.locator('#net [data-test="ready"]').click();
  await host.locator('#net [data-test="start"]').click();
  await expect.poll(async () => (await st(guest)).scene, { timeout: 20000 }).toBe('playing');
  const H = await st(host);
  expect(H.n).toBe(4); expect(H.ents.filter((e) => e.bot).length).toBe(2);
  expect((await st(guest)).n).toBe(4);
  await host.evaluate(() => window.__game.input.freezeRounds());
  const botIdx = H.ents.findIndex((e) => e.bot);
  const b0 = (await st(guest)).ents[botIdx];
  await expect.poll(async () => { const b = (await st(guest)).ents[botIdx]; return Math.hypot(b.x - b0.x, b.z - b0.z); }, { timeout: 20000 }).toBeGreaterThan(1);
  await shot(guest, 'net-teams-guest');
  const gi = (await st(guest)).me;
  await gc.close();
  await expect.poll(async () => (await st(host)).ents[gi].bot, { timeout: 30000 }).toBe(true);
  await hc.close();
});

test('host handoff with "Make host", then automatic migration when the host leaves', async ({ browser }) => {
  const hub = new Map();
  const { hc, gc, host, guest, code } = await hostAndJoin(browser, hub);
  await host.locator('#net [data-k="map"][data-v="docks"]').click();
  const gid = await guest.evaluate(() => NET.id);
  await host.locator(`#net [data-a="mkhost"][data-pid="${gid}"]`).click();
  // roles swap, same code, settings kept
  await expect.poll(() => guest.evaluate(() => NET.role), { timeout: 30000 }).toBe('host');
  await expect.poll(() => host.evaluate(() => NET.role === 'guest' && !!NET.room), { timeout: 60000 }).toBe(true);
  expect(await guest.evaluate(() => NET.code)).toBe(code);
  await expect(host.locator('#net .pl', { hasText: 'host' })).toHaveCount(1);
  await expect(guest.locator('#net [data-k="map"][data-v="docks"]')).toHaveClass(/on/);
  await expect(guest.locator('#net .pl')).toHaveCount(2);
  await shot(host, 'net-handoff-oldhost');
  // the new host leaves -> the remaining player takes over automatically
  await guest.locator('#net [data-a="leave"]').click();
  await expect.poll(() => host.evaluate(() => NET.role), { timeout: 30000 }).toBe('host');
  await expect(host.locator('#net .pl:not(.empty)')).toHaveCount(1);
  expect(await host.evaluate(() => NET.code)).toBe(code);
  await hc.close(); await gc.close();
});

test('online gadgets: guest throws and heals through the host, host smoke and trap reach the guest', async ({ browser }) => {
  const hub = new Map();
  const { hc, gc, host, guest, he, ge } = await hostAndJoin(browser, hub);
  await host.locator('#net [data-k="mode"][data-v="duel"]').click();
  await host.locator('#net [data-k="bots"][data-v="off"]').click();
  await guest.locator('#net [data-test="ready"]').click();
  await host.locator('#net [data-test="start"]').click();
  await expect.poll(async () => (await st(guest)).scene, { timeout: 20000 }).toBe('playing');
  await host.evaluate(() => { ECON.grant(5000); for (const id of ['smoke', 'trap']) ECON.buy(id); const D = window.__game.debug; D.gd.reset(D.P); window.__game.input.freezeRounds(); });
  await expect.poll(async () => (await st(guest)).rs).toBe('live');
  const gi = (await st(guest)).me;
  const gd = (p) => p.evaluate(() => window.__game.gadgets());
  // guest throws a frag: the host simulates it, the guest sees it from snapshots, both see the charge used
  expect(await guest.evaluate(() => window.__game.input.gadget('frag'))).toBe(true);
  await expect.poll(async () => (await gd(host)).nades.length, { timeout: 10000 }).toBe(1);
  await expect.poll(async () => (await gd(guest)).nades.length, { timeout: 10000 }).toBe(1);
  expect((await gd(guest)).charges.frag).toBe(1);
  await host.evaluate(() => window.__game.step(2600)); // software GL renders slowly in CI: advance the host's simulation
  await expect.poll(async () => (await gd(guest)).nades.length, { timeout: 10000 }).toBe(0); // exploded
  // guest heals: the host applies it
  await host.evaluate((i) => { const e = window.__game.debug.ents[i]; e.hp = 50; e.lastDmg = 0; }, gi);
  await expect.poll(async () => (await st(guest)).ents[gi].hp, { timeout: 10000 }).toBeLessThan(60);
  await expect.poll(() => guest.evaluate(() => window.__game.input.gadget('bandage')), { timeout: 10000 }).toBe(true);
  await expect.poll(async () => { await host.evaluate(() => window.__game.step(300)); return (await st(host)).ents[gi].hp; }, { timeout: 15000 }).toBeGreaterThanOrEqual(75);
  // host smoke shows up on the guest
  expect(await host.evaluate(() => window.__game.input.gadget('smoke'))).toBe(true);
  await host.evaluate(() => window.__game.step(2000));
  await expect.poll(async () => (await gd(guest)).clouds.length, { timeout: 15000 }).toBe(1);
  // a host trap under the guest roots the guest
  await host.evaluate((i) => { const D = window.__game.debug, e = D.ents[i]; D.gd.trap(e.pos, D.P); }, gi);
  await host.evaluate(() => window.__game.step(100));
  await expect.poll(async () => (await gd(guest)).root, { timeout: 10000 }).toBeGreaterThan(0.5);
  await expect.poll(async () => (await gd(guest)).traps.some((t) => t.snapped), { timeout: 10000 }).toBe(true);
  await shot(guest, 'net-gadgets-guest');
  expect(he).toEqual([]); expect(ge).toEqual([]);
  await hc.close(); await gc.close();
});

test('online Vault Raid: objective state syncs to the guest and the guest damages the enemy vault through the host', async ({ browser }) => {
  const hub = new Map();
  const { hc, gc, host, guest, he, ge } = await hostAndJoin(browser, hub);
  await host.locator('#net [data-k="mode"][data-v="heist"]').click();
  await host.locator('#net [data-k="bots"][data-v="off"]').click();
  await guest.locator('#net [data-test="ready"]').click();
  await host.locator('#net [data-test="start"]').click();
  await expect.poll(() => guest.evaluate(() => window.__game.state().scene), { timeout: 20000 }).toBe('playing');
  const obj = () => host.evaluate(() => window.__game.state().obj);
  expect((await guest.evaluate(() => window.__game.state().obj)).kind).toBe('heist');
  const H = await obj();
  const gt = await guest.evaluate(() => window.__game.debug.P.team), foe = H.vaults[1 - gt];
  // the guest walks up to the enemy vault and shoots it
  await expect.poll(async () => {
    await guest.evaluate((v) => { const g = window.__game, P = g.debug.P, k = window.__k = (window.__k || 0) + 1, a = k * 0.7, x = v.x + Math.cos(a) * 5, z = v.z + Math.sin(a) * 5;
      P.pos = [x, v.y + 0.02, z]; P.vel = [0, 0, 0]; const d = [v.x - x, 0.9 - 1.62, v.z - z]; P.yaw = Math.atan2(-d[0], -d[2]); P.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); P.cd = 0; P.rl = 0; P.ammo[P.wi] = 30; g.debug.tryFire(P); }, foe);
    return (await obj()).vaults[1 - gt].hp;
  }, { timeout: 20000 }).toBeLessThan(foe.max);
  // and the host's vault HP reaches the guest's HUD state
  await expect.poll(async () => (await guest.evaluate(() => window.__game.state().obj)).vaults[1 - gt].hp, { timeout: 10000 }).toBeLessThan(foe.max);
  await shot(guest, 'net-heist-guest');
  expect(he.concat(ge).filter((e) => !/favicon|WebGL|GPU stall/i.test(e))).toEqual([]);
  await hc.close(); await gc.close();
});
