import { DurableObject } from 'cloudflare:workers';
import { StoreCore } from '../server/store-core.js';
import { socialRoute, defaultIce } from '../server/social.js';
import { moderationRoute } from '../server/moderation.js';
import { coinPaymentRoute } from '../server/coin-payments.js';
import { securityRoute } from '../server/account-security.js';
import { redirectApkDownload } from './apk-download.js';
import { trailerResponse } from './trailer.js';
import release from '../web/version.json';

const json = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export class Game11 extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.iceServers = env.ICE_SERVERS_JSON ? JSON.parse(env.ICE_SERVERS_JSON) : defaultIce;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS attempts (ip TEXT PRIMARY KEY, started INTEGER NOT NULL, count INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS chat_media (id TEXT PRIMARY KEY, value TEXT NOT NULL, created INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS payment_proofs (id TEXT PRIMARY KEY, image TEXT NOT NULL, created INTEGER NOT NULL)');
    this.store = new StoreCore({
      load: () => this.sql.exec('SELECT value FROM state WHERE id=1').toArray()[0]?.value,
      save: value => this.sql.exec('INSERT INTO state VALUES(1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value', value),
      loadPaymentProof: id => id ? this.sql.exec('SELECT image FROM payment_proofs WHERE id=? AND created>?', id, Date.now()-180*86400000).toArray()[0]?.image : undefined,
      savePaymentProof: (id, image) => {
        const now = Date.now();
        this.sql.exec('DELETE FROM payment_proofs WHERE created <= ?', now - 180*86400000);
        this.sql.exec('INSERT INTO payment_proofs VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET created=excluded.created', id, image, now);
      },
      loadMedia: id => { const row = this.sql.exec('SELECT value FROM chat_media WHERE id=? AND created>?', id, Date.now()-86400000).toArray()[0]; return row ? JSON.parse(row.value) : null; },
      saveMedia: (id, value) => {
        this.sql.exec('DELETE FROM chat_media WHERE created<?', Date.now()-86400000);
        this.sql.exec('INSERT INTO chat_media VALUES(?,?,?)', id, value, Date.now());
        this.sql.exec('DELETE FROM chat_media WHERE id NOT IN (SELECT id FROM chat_media ORDER BY created DESC LIMIT 200)');
      }
    }, { adminUsers: env.ADMIN_USERS, ownerSetup: env.OWNER_SETUP,
      coinTransferRecipients: env.COIN_TRANSFER_RECIPIENTS, coinTransfersEnabled: env.COIN_TRANSFERS_ENABLED });
  }

  async scheduleAlarm() {
    const deadlines = Object.values(this.store.state.rooms).flatMap(r =>
      r.status === 'playing' ? [r.deadline] : r.status === 'waiting' ? [r.created + 3600000] : []);
    const current = await this.ctx.storage.getAlarm();
    if (!deadlines.length) { if (current !== null) await this.ctx.storage.deleteAlarm(); return; }
    const deadline = Math.max(Date.now() + 100, Math.min(...deadlines));
    if (current !== deadline) await this.ctx.storage.setAlarm(deadline);
  }

  async alarm() {
    await this.ctx.blockConcurrencyWhile(async () => {
      this.store.tick();
      await this.scheduleAlarm();
    });
  }

  async fetch(request) {
    // Read the bounded body before locking the shared account/match state.
    let body = {};
    if (request.method === 'POST') {
      try {
        const reader = request.body?.getReader();
        const chunks = []; let length = 0;
        if (reader) while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > 340000) { await reader.cancel(); return json(413, { error: 'Request too large' }); }
          chunks.push(value);
        }
        const bytes = new Uint8Array(length); let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        body = JSON.parse(new TextDecoder().decode(bytes) || '{}');
        if (!body || Array.isArray(body) || typeof body !== 'object') throw Error('Invalid request');
      } catch { return json(400, { error: 'Invalid JSON request' }); }
    }
    return this.ctx.blockConcurrencyWhile(async () => {
      try {
        this.store.tick();
        const response = this.route(request, body);
        await this.scheduleAlarm();
        return response;
      } catch (e) {
        await this.scheduleAlarm();
        return json(400, { error: e.message });
      }
    });
  }

  route(request, body) {
    const url = new URL(request.url), method = request.method, store = this.store;
    if(url.pathname==='/api/game-availability'&&method==='GET'){
      return json(200,{maintenance:store.state.gameSettings?.gamesMaintenance===true});
    }
if (url.pathname === '/health') return json(200, { ok: true, runtime: 'cloudflare', storage: 'durable-object-sqlite', version: release.version, games: ['carta', 'ronda', 'dama', 'tictactoe', 'among','chase','race','arena','hunt'], features: ['chat', 'profiles', 'voice', 'sounds', 'voice-notes', 'typing', 'unread', 'host-start', 'lobby-music', 'moderation', 'private-support', 'owner-setup', 'admin-tools', 'spectator', 'admin-audio', 'test-lab', 'click-sound', 'motion-transitions', 'badges', 'premium-chat', 'blacian', 'gems', 'profile-likes', 'gem-gifts', 'activity-feed', 'read-receipts', 'gem-shop', 'friends', 'group-chat', 'video-chat', 'radio', 'tournaments', 'arcade','runner-radio','score-race'] });
    if (['/api/register', '/api/login', '/api/owner-setup', '/api/password-reset'].includes(url.pathname) && method === 'POST') {
      const now = Date.now(), ip = request.headers.get('CF-Connecting-IP') || 'local';
      this.sql.exec('DELETE FROM attempts WHERE started < ?', now - 60000);
      this.sql.exec('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET count=count+1', ip, now);
      if (this.sql.exec('SELECT count FROM attempts WHERE ip=?', ip).one().count > 15) {
        return json(429, { error: 'Trop de tentatives. Attendez une minute.' });
      }
      return json(200, securityRoute(store,url.pathname,body) ?? store.auth(body, url.pathname === '/api/register'));
    }
    const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
    let id;
    try { id = store.user(token); } catch { return json(401, { error: 'Connexion requise' }); }
    const payment = coinPaymentRoute(store, id, url, method, body);
    if (payment !== undefined) return json(200, payment);
    const moderation = moderationRoute(store, id, url, method, body);
    if (moderation !== undefined) return json(200, moderation);
    const social = socialRoute(store, id, url.pathname, method, body, this.iceServers);
    if (social !== undefined) return json(200, social);
    if (url.pathname === '/api/home' && method === 'GET') return json(200, store.home(id));
    if (url.pathname === '/api/rooms' && method === 'POST') return json(200, store.create(id, body));
    if (url.pathname === '/api/logout' && method === 'POST') {
      store.commit(() => { delete store.state.sessions[token]; });
      return json(200, { ok: true });
    }
    const match = url.pathname.match(/^\/api\/rooms\/(\d{6})(?:\/(join|action))?$/);
    if (match) {
      if (method === 'GET' && !match[2]) return json(200, store.room(id, match[1]));
      if (method === 'POST' && match[2] === 'join') return json(200, store.join(id, match[1]));
      if (method === 'POST' && match[2] === 'action') return json(200, store.action(id, match[1], body));
    }
    return json(404, { error: 'Not found' });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin');
    let response;
    if (request.method === 'OPTIONS') response = new Response(null, { status: 204 });
    else if (url.pathname === '/downloads/game11.apk') response = redirectApkDownload(request);
    else if (url.pathname === '/forty/seals.webm') response = await trailerResponse(request, env.ASSETS);
    else if (url.pathname === '/health' || url.pathname.startsWith('/api/')) {
      const id = env.GAME11.idFromName('game11-v1');
      response = await env.GAME11.get(id).fetch(request);
    } else response = await env.ASSETS.fetch(request);
    response = new Response(response.body, response);
    if (url.pathname === '/version.json') response.headers.set('Cache-Control', 'no-store');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Game11-Version', release.version);
    response.headers.set('Referrer-Policy', 'no-referrer');
    if (origin && (origin === 'https://app.game11.local' || origin === url.origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      response.headers.set('Vary', 'Origin');
    }
    return response;
  }
};
