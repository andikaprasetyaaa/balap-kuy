// Server ASPAL LIAR: menyajikan game dan mempertemukan pemain dalam satu jaringan Wi-Fi/LAN.
// Jalankan: node server.js   (opsional: PORT=8080 node server.js)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import wsLib from './server/vendor/ws.cjs';
import qrcode from './public/vendor/qrcode.mjs';
import { Hub } from './server/hub.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MOUNT = [['/shared/', path.join(ROOT, 'shared')], ['/', path.join(ROOT, 'public')]];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8',
};
const ZIP = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.txt', '.bin']);
const cache = new Map();

function resolveFile(url) {
  let p;
  try { p = decodeURIComponent(url.split('?')[0]); } catch { return null; }
  if (p.includes('\0')) return null;
  if (p === '/') p = '/index.html';
  for (const [pre, dir] of MOUNT) {
    if (!p.startsWith(pre)) continue;
    const f = path.normalize(path.join(dir, p.slice(pre.length)));
    if (f !== dir && !f.startsWith(dir + path.sep)) return null; // cegah keluar folder
    return f;
  }
  return null;
}

function load(f) {
  const st = fs.statSync(f, { throwIfNoEntry: false });
  if (!st || !st.isFile()) return null;
  let c = cache.get(f);
  if (!c || c.m !== st.mtimeMs || c.size !== st.size) {
    const raw = fs.readFileSync(f);
    c = { m: st.mtimeMs, size: st.size, raw, tag: '"' + crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16) + '"' };
    cache.set(f, c);
  }
  return c;
}

const server = http.createServer((req, res) => {
  const head = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache' };
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, head); return res.end(); }
  const f = resolveFile(req.url), c = f && load(f);
  if (!c) { res.writeHead(404, { ...head, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Tidak ada apa-apa di sini. / Nothing here.'); }
  const ext = path.extname(f).toLowerCase();
  Object.assign(head, { 'Content-Type': MIME[ext] || 'application/octet-stream', ETag: c.tag });
  if (ext === '.html') head['Content-Security-Policy'] = "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'";
  if (req.headers['if-none-match'] === c.tag) { res.writeHead(304, head); return res.end(); }
  let body = c.raw;
  if (ZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    c.gz ??= zlib.gzipSync(c.raw, { level: 6 });
    body = c.gz; head['Content-Encoding'] = 'gzip'; head.Vary = 'Accept-Encoding';
  } else if (req.headers.range) { // dibutuhkan Safari untuk audio
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (m && (m[1] || m[2])) {
      const start = m[1] ? +m[1] : Math.max(0, c.size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], c.size - 1) : c.size - 1;
      if (start > end || start >= c.size) { res.writeHead(416, { ...head, 'Content-Range': `bytes */${c.size}` }); return res.end(); }
      Object.assign(head, { 'Content-Range': `bytes ${start}-${end}/${c.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
      res.writeHead(206, head);
      return res.end(req.method === 'HEAD' ? undefined : c.raw.subarray(start, end + 1));
    }
  }
  head['Content-Length'] = body.length;
  res.writeHead(200, head);
  res.end(req.method === 'HEAD' ? undefined : body);
});

// ---------- WebSocket ----------
const wss = new wsLib.WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
let port = +(process.env.PORT || 3000);
const lanIps = () => Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address)
  .sort((a, b) => (b.startsWith('192.168.') - a.startsWith('192.168.')) || (b.startsWith('10.') - a.startsWith('10.')));
const hub = new Hub(() => ({ ips: lanIps(), port }));

server.on('upgrade', (req, sock, head) => {
  const o = req.headers.origin;
  let same = false;
  try { same = !!o && new URL(o).host === req.headers.host; } catch { /* origin rusak */ }
  if (req.url.split('?')[0] !== '/ws' || (o && !same) || hub.size >= 80 || wss.clients.size >= 100) { sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
  wss.handleUpgrade(req, sock, head, (ws) => hub.connect(ws));
});

export function start(p = port, tries = 20) {
  return new Promise((ok, fail) => {
    const onErr = (e) => {
      if (e.code === 'EADDRINUSE' && tries > 0) { tries--; p++; server.listen(p, '0.0.0.0'); } else fail(e);
    };
    server.on('error', onErr);
    server.listen(p, '0.0.0.0', () => { port = server.address().port; ok(port); });
  });
}
export function stop() { hub.stop(); for (const c of wss.clients) c.terminate(); server.closeAllConnections?.(); return new Promise((r) => server.close(r)); }

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pt = await start();
  const ips = lanIps(), url = `http://${ips[0] || 'localhost'}:${pt}`;
  console.log('\n  ASPAL LIAR sudah menyala / is running\n');
  console.log(`  Komputer ini / This computer             : http://localhost:${pt}`);
  for (const ip of ips) console.log(`  Teman satu Wi-Fi / Friends on your Wi-Fi: http://${ip}:${pt}`);
  if (ips.length) {
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(), on = (r, c) => r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c);
    console.log('\n  Scan dengan HP / Scan with a phone:\n');
    for (let r = -2; r < n + 2; r += 2) {
      let line = '  ';
      for (let c = -2; c < n + 2; c++) line += on(r, c) ? (on(r + 1, c) ? ' ' : '▄') : on(r + 1, c) ? '▀' : '█';
      console.log(line);
    }
  }
  console.log('\n  Biarkan jendela ini terbuka selama main. Ctrl+C untuk berhenti.\n  Keep this window open while you play. Ctrl+C to stop.\n');
  if (process.argv.includes('--buka')) {
    const { spawn } = await import('node:child_process');
    const cmd = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open'];
    spawn(cmd[0], [...cmd.slice(1), `http://localhost:${pt}`], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  }
}
