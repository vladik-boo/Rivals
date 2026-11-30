// Tiny dependency-free static server for local play and for Playwright.
const http = require('http');
const fs = require('fs');
const path = require('path');

// Serves the built game: dist/ when the build produced dist/index.html, else the repo root.
const repo = path.resolve(__dirname, '..');
const root = process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR)
  : fs.existsSync(path.join(repo, 'dist', 'index.html')) ? path.join(repo, 'dist') : repo;
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  if (req.url === '/__health') { res.writeHead(200); return res.end('ok'); }
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, () => console.log(`Serving ${root} — Rivals at http://localhost:${port}/`));
