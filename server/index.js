import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.js';
import { socialRoute, defaultIce } from './social.js';
import { moderationRoute } from './moderation.js';
import { coinPaymentRoute } from './coin-payments.js';
import { securityRoute } from './account-security.js';
import { serveStatic } from './static.js';
import { startLocalArcade } from './local-arcade.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = process.env.DATA_DIR || path.join(root, 'data');
fs.mkdirSync(data, { recursive: true });
const store = new Store(path.join(data, 'game11.sqlite'), {
  adminUsers: process.env.ADMIN_USERS, ownerSetup: process.env.OWNER_SETUP,
  coinTransferRecipients: process.env.COIN_TRANSFER_RECIPIENTS, coinTransfersEnabled: process.env.COIN_TRANSFERS_ENABLED
});
const attempts = new Map();
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const origin = req.headers.origin;
  if (origin && (origin === 'https://app.game11.local' || origin === process.env.ALLOWED_ORIGIN)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  const json = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (url.pathname === '/health') return json(200, { ok: true });
    if (!url.pathname.startsWith('/api/')) {
      return serveStatic(req, res, path.join(root, 'web'), url.pathname);
    }
    let body = {};
    if (req.method === 'POST') {
      req.setEncoding('utf8');
      let raw = ''; for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 340000) return json(413, { error: 'Request too large' }); }
      body = JSON.parse(raw || '{}');
      if (!body || Array.isArray(body) || typeof body !== 'object') throw Error('Invalid request');
    }
    store.tick();
    if (['/api/register', '/api/login', '/api/owner-setup', '/api/password-reset'].includes(url.pathname) && req.method === 'POST') {
      const ip = req.socket.remoteAddress;
      const entry = attempts.get(ip) || { time: Date.now(), count: 0 };
      if (Date.now() - entry.time > 60000) { entry.time = Date.now(); entry.count = 0; }
      attempts.set(ip, entry);
      if (++entry.count > 15) return json(429, { error: 'Trop de tentatives. Attendez une minute.' });
      return json(200, securityRoute(store,url.pathname,body) ?? store.auth(body, url.pathname === '/api/register'));
    }
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    let id; try { id = store.user(token); } catch { return json(401, { error: 'Connexion requise' }); }
    const payment = coinPaymentRoute(store, id, url, req.method, body);
    if (payment !== undefined) return json(200, payment);
    const moderation = moderationRoute(store, id, url, req.method, body);
    if (moderation !== undefined) return json(200, moderation);
    const social = socialRoute(store, id, url.pathname, req.method, body, process.env.ICE_SERVERS_JSON ? JSON.parse(process.env.ICE_SERVERS_JSON) : defaultIce);
    if (social !== undefined) return json(200, social);
    if (url.pathname === '/api/home' && req.method === 'GET') return json(200, store.home(id));
    if (url.pathname === '/api/rooms' && req.method === 'POST') return json(200, store.create(id, body));
    if (url.pathname === '/api/logout' && req.method === 'POST') { store.commit(() => { delete store.state.sessions[token]; }); return json(200, { ok: true }); }
    const match = url.pathname.match(/^\/api\/rooms\/(\d{6})(?:\/(join|action))?$/);
    if (match) {
      if (req.method === 'GET' && !match[2]) return json(200, store.room(id, match[1]));
      if (req.method === 'POST' && match[2] === 'join') return json(200, store.join(id, match[1]));
      if (req.method === 'POST' && match[2] === 'action') return json(200, store.action(id, match[1], body));
    }
    return json(404, { error: 'Not found' });
  } catch (e) { json(400, { error: e.message }); }
});
setInterval(() => {
  try { store.tick(); } catch (e) { console.error('Tick failed', e.message); }
  for (const [ip, value] of attempts) if (Date.now() - value.time > 120000) attempts.delete(ip);
}, 1000).unref();
const port = Number(process.env.PORT || 3111);
server.listen(port, process.env.HOST || '0.0.0.0', () => {
  console.log(`Game11: http://localhost:${server.address().port}`);
  if(port===3111){
    const arcade=startLocalArcade();
    server.once('close',()=>arcade.close());
  }
});
