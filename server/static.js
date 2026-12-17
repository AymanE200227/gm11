import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';

const mime = { '.webm': 'video/webm', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.gif': 'image/gif', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.txt': 'text/plain', '.glb': 'model/gltf-binary', '.apk': 'application/vnd.android.package-archive' };

export function serveStatic(req, res, root, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return;
  }
  const requested = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).slice(1);
  const file = path.resolve(root, requested);
  if (!file.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
  let stat;
  try { stat = fs.statSync(file); } catch { res.writeHead(404); res.end(); return; }
  if (!stat.isFile() || !fs.realpathSync(file).startsWith(fs.realpathSync(root) + path.sep)) {
    res.writeHead(404); res.end(); return;
  }
  const headers = {
    'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes',
    'Last-Modified': stat.mtime.toUTCString(),
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self'; script-src 'self'; connect-src 'self' https: http:; frame-src 'self' http://127.0.0.1:3113 https://game11-downloads.game11.workers.dev; frame-ancestors 'none'; base-uri 'none'",
  };
  // Only these local practice documents are embeddable by the game shell.
  if(['/palace-practice.html','/pool-practice.html'].includes(pathname))headers['Content-Security-Policy']=headers['Content-Security-Policy'].replace("frame-ancestors 'none'", "frame-ancestors 'self' https://app.game11.local");
  if(pathname.startsWith('/games/')) {
    headers['Access-Control-Allow-Origin']='*';
    headers['Content-Security-Policy']="default-src 'self' blob: data:; script-src 'self' blob: 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; frame-ancestors 'self' https://app.game11.local https://broad-hall-8f9c.nomdutilisateur2q.workers.dev http://localhost:3111 http://localhost:3112 http://127.0.0.1:3111 http://127.0.0.1:3112; base-uri 'none'";
  }
  if (path.extname(file) === '.apk') headers['Content-Disposition'] = 'attachment; filename="game11.apk"';
  let start = 0, end = stat.size - 1, status = 200;
  // A changed file invalidates a resume request; send the complete current file.
  const range = req.method === 'GET' && (!req.headers['if-range'] || req.headers['if-range'] === headers['Last-Modified']) && req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      start = match[1] ? Number(match[1]) : Math.max(0, stat.size - Number(match[2]));
      end = match[1] && match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
    }
    if (!match || !(match[1] || match[2]) || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= stat.size) {
      res.writeHead(416, { ...headers, 'Content-Range': `bytes */${stat.size}` }); res.end(); return;
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers['Content-Length'] = Math.max(0, end - start + 1);
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || !stat.size) { res.end(); return; }
  pipeline(fs.createReadStream(file, { start, end }), res, () => {});
}
