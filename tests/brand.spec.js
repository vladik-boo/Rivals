// Icon and link preview: meta tags present and their files served.
const { test, expect } = require('@playwright/test');

test('icon, manifest and social preview are wired', async ({ page, request }) => {
  await page.goto('/?test=1');
  const icon = await page.getAttribute('link[rel="icon"]', 'href');
  expect(icon).toMatch(/^data:image\/svg\+xml,/);
  const og = await page.getAttribute('meta[property="og:image"]', 'content');
  expect(og).toMatch(/assets\/preview\.png$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  for (const f of ['assets/preview.png', 'assets/apple-touch-icon.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/manifest.webmanifest']) {
    const r = await request.get('/' + f);
    expect(r.status(), f).toBe(200);
  }
  // The inline SVG icon must decode as an image.
  const ok = await page.evaluate((src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i.width > 0); i.onerror = () => res(false); i.src = src; }), icon);
  expect(ok).toBe(true);
});
