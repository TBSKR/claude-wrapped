#!/usr/bin/env node
// Step 6: serve the built story on this Mac only (127.0.0.1). No outside access.
// Usage: node serve.mjs --ws <workspace> [--port 4848] [--open]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { args, workspace } from './lib.mjs';

const a = args();
const W = workspace(a);
const ROOT = W.dist;
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('serve: dist/index.html is missing. Run build.mjs first.'); process.exit(1); }
const PORT = Number(a.port || process.env.PORT || 4848);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
  if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  console.log(`Claude Wrapped ${W.config.year}: ${url}  (this Mac only; stop with Ctrl-C)`);
  if (a.open) execFile('open', [url], () => {});
});
