#!/usr/bin/env sh
# Start SE Academy from the offline zip on macOS or Linux.
#   ./start.sh                 serve site/ on http://localhost:47321/ (or the next free port)
#   ./start.sh --port 8080     a specific port
#   ./start.sh --no-browser
# Uses Python 3 when available (start.py), otherwise Node.js 18+ (a built-in static server).
set -eu
cd "$(dirname "$0")"

for py in python3 python; do
  if command -v "$py" >/dev/null 2>&1 && "$py" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' 2>/dev/null; then
    exec "$py" start.py "$@"
  fi
done

if command -v node >/dev/null 2>&1; then
  exec node - "$@" <<'NODE'
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

const args = process.argv.slice(2);
const SITE = path.resolve('site');
const PREFERRED = 47321;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.zip': 'application/zip', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2' };

const free = (port) => new Promise((ok) => { const s = net.createServer(); s.once('error', () => ok(false)); s.listen(port, '127.0.0.1', () => s.close(() => ok(true))); });
async function pick() {
  const i = args.indexOf('--port');
  if (i >= 0) { const p = Number(args[i + 1]); if (!(await free(p))) { console.error(`Port ${p} is in use.`); process.exit(1); } return p; }
  for (let p = PREFERRED; p < PREFERRED + 20; p++) if (await free(p)) return p;
  return 0;
}

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(SITE, p);
  if (!file.startsWith(SITE)) { res.writeHead(403).end(); return; }
  try { if (fs.statSync(file).isDirectory()) { if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }).end(); return; } file = path.join(file, 'index.html'); } } catch {}
  fs.readFile(file, (err, body) => {
    if (err) { const nf = path.join(SITE, '404.html'); res.writeHead(404, { 'Content-Type': TYPES['.html'] }); res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : 'Not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
});

pick().then((port) => server.listen(port, '127.0.0.1', () => {
  const url = `http://localhost:${server.address().port}/`;
  console.log(`SE Academy is running at ${url}\nPress Ctrl+C to stop.`);
  if (!args.includes('--no-browser')) {
    const cmd = process.platform === 'darwin' ? 'open' : 'xdg-open';
    try { spawn(cmd, [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch {}
  }
}));
NODE
fi

echo "SE Academy needs Python 3.8+ or Node.js 18+ to start a local server." >&2
echo "Install Python from https://www.python.org/downloads/ and run ./start.sh again." >&2
exit 1
