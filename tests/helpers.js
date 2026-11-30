const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, '..', 'test-results', 'screens');

/** Opens the game in test mode and records console errors / page errors. */
async function openGame(page, query = '?test=1') {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto('/' + query);
  return errors;
}

async function hasHook(page) {
  return page.evaluate(() => typeof window.__game === 'object' && window.__game !== null);
}

async function waitReady(page) {
  await page.waitForFunction(() => window.__game && window.__game.ready === true, null, { timeout: 30_000 });
}

/** Waits for a few rendered frames. */
async function frames(page, n = 10) {
  await page.evaluate((n) => new Promise((r) => {
    let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f);
  }), n);
}

/**
 * Screenshots the largest canvas and measures it in the browser (no PNG deps).
 * Returns { buf, stats: { distinctColors, stdev, mean } }.
 */
async function canvasStats(page, name) {
  const canvas = page.locator('canvas').first();
  const buf = await canvas.screenshot();
  if (name) {
    fs.mkdirSync(SCREENS, { recursive: true });
    fs.writeFileSync(path.join(SCREENS, `${name}.png`), buf);
  }
  const stats = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const w = 160, h = Math.max(1, Math.round(160 * img.height / img.width));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const set = new Set(); let sum = 0, sq = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      set.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | (d[i + 2] >> 3));
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      sum += l; sq += l * l; n++;
    }
    const mean = sum / n;
    return { distinctColors: set.size, mean, stdev: Math.sqrt(sq / n - mean * mean) };
  }, buf.toString('base64'));
  return { buf, stats };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
}

module.exports = { openGame, hasHook, waitReady, frames, canvasStats, dist, SCREENS };
