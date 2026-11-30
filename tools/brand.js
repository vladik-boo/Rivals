// Generates the icon PNGs and the 1200x630 link preview into assets/ (committed, copied to Pages).
// Run after `npm run build`: node tools/brand.js
// The preview is a real in-game frame from index.html with the logo drawn on top.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const R = (...p) => path.join(__dirname, '..', ...p);
const OUT = R('assets');
const icon = fs.readFileSync(R('src/brand/icon.svg'), 'utf8');
const iconUri = 'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
  });

  // Icons: square PNGs. apple-touch-icon is full-bleed (iOS rounds it itself).
  for (const [name, size, bleed] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180, true], ['favicon-32.png', 32]]) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    const img = bleed ? icon.replace('rx="14"', 'rx="0"') : icon;
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${img}`);
    await p.screenshot({ path: path.join(OUT, name), omitBackground: true });
    await p.close();
  }

  // Preview: grab a gameplay frame, then lay the logo over it.
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + R('index.html') + '?test=1');
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 30000 });
  await page.evaluate(() => { const g = window.__game; g.start(g.maps()[0], { bots: 5, seed: 7 }); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { const g = window.__game; g.input.look(0.5, -0.04); });
  if (await page.evaluate(() => typeof window.__game.step === 'function')) await page.evaluate(() => window.__game.step(1500));
  else await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('body > :not(canvas)').forEach((e) => { e.style.visibility = 'hidden'; }));
  const frame = (await page.locator('canvas').first().screenshot()).toString('base64');
  await page.close();

  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .bg{position:absolute;inset:0;background:url(data:image/png;base64,${frame}) center/cover}
  .sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,12,22,.92) 0%,rgba(10,12,22,.7) 42%,rgba(10,12,22,0) 75%),linear-gradient(0deg,rgba(255,77,61,.25),transparent 40%)}
  .tx{position:absolute;left:72px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;color:#fff}
  img{width:120px;height:120px;filter:drop-shadow(0 10px 30px rgba(0,0,0,.5))}
  h1{margin:18px 0 0;font:900 italic 128px/1 system-ui;letter-spacing:.01em;background:linear-gradient(90deg,#ff4d3d,#ffb02e);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 6px 24px rgba(255,77,61,.45))}
  p{margin:14px 0 0;font:700 30px/1.3 system-ui;color:#e8ebf3;max-width:560px}
  .tags{display:flex;gap:10px;margin-top:26px}.tags span{padding:8px 16px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);font:800 17px system-ui;letter-spacing:.08em;text-transform:uppercase}
  .play{position:absolute;right:56px;bottom:48px;padding:16px 34px;border-radius:16px;background:linear-gradient(90deg,#ff4d3d,#ff7a2e);color:#fff;font:900 30px/1 system-ui;letter-spacing:.14em;box-shadow:0 12px 36px rgba(255,77,61,.5)}
  </style><div class="bg"></div><div class="sh"></div>
  <div class="tx"><img src="${iconUri}"><h1>VERSUS</h1><p>Arena shooter in your browser. Bots, 4 maps, 7 weapons.</p>
  <div class="tags"><span>Duel</span><span>Teams</span><span>Free for all</span></div></div><div class="play">PLAY FREE</div>`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, 'preview.png') });
  await browser.close();

  fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({
    name: 'VERSUS', short_name: 'VERSUS', description: 'Arena shooter in your browser.',
    start_url: '../', scope: '../', display: 'fullscreen', orientation: 'landscape',
    background_color: '#0a0c14', theme_color: '#ff4d3d',
    icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
  }, null, 1));
  console.log('brand assets:', fs.readdirSync(OUT).join(', '));
})();
