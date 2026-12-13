import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('HTTP clients complete multiplayer games with private hands and durable payouts', { timeout: 60000 }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'game11-http-'));
  const child = process.env.GAME11_TEST_BASE ? null : spawn(process.execPath, ['--experimental-sqlite', 'server/index.js'], {
    env: { ...process.env, PORT: '0', DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    const base = process.env.GAME11_TEST_BASE || await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Server startup timeout')), 15000);
      child.stdout.on('data', chunk => { const match = chunk.toString().match(/http:\/\/localhost:(\d+)/); if (match) { clearTimeout(timer); resolve(`http://127.0.0.1:${match[1]}`); } });
      child.on('error', e => { clearTimeout(timer); reject(e); });
    });
    const api = async (route, token, body, status = 200) => {
      const res = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json(); assert.equal(res.status, status, JSON.stringify(data)); return data;
    };
    assert.equal((await api('/health')).ok, true);
    const cors = await fetch(base + '/api/home', { method: 'OPTIONS', headers: { Origin: 'https://app.game11.local' } });
    assert.equal(cors.headers.get('access-control-allow-origin'), 'https://app.game11.local');
    const tokens = [];
    const suffix = Date.now().toString().slice(-8);
    for (const prefix of ['HttpOne', 'HttpTwo', 'HttpThree']) tokens.push((await api('/api/register', null, { username: prefix + suffix, password: 'Game11-test-only' })).token);
    await api('/api/home', 'invalid', null, 401);
    for (const [kind, capacity] of [['carta', 3], ['ronda', 2], ['tictactoe', 2], ['dama', 2]]) {
      const { id } = await api('/api/rooms', tokens[0], { kind, capacity, private: true });
      for (let i = 1; i < capacity; i++) await api(`/api/rooms/${id}/join`, tokens[i], {});
      const before = (await api('/api/home', tokens[0])).user.coins;
      let current = await api(`/api/rooms/${id}`, tokens[0]);
      assert.equal(current.pot, capacity * 10); assert.equal(current.game.deck, undefined); assert.equal(current.game.hands, undefined);
      if (capacity === 2) await api(`/api/rooms/${id}`, tokens[2], null, 400);
      if (kind === 'tictactoe') {
        await api('/api/profile', tokens[0], {name:'لاعب تجريبي',bio:'مرحبا',avatarColor:'sky',avatarIcon:'Star'});
        assert.equal((await api('/api/home',tokens[0])).user.avatarColor,'sky');
        await api(`/api/chat/${id}`,tokens[0],{type:'typing',active:true});
        assert.deepEqual((await api(`/api/chat/${id}`,tokens[1])).typing,['لاعب تجريبي']);
        const audio = {mime:'audio/webm',duration:20,data:Buffer.concat([Buffer.from('1a45dfa3','hex'),Buffer.alloc(160000)]).toString('base64')};
        await api(`/api/chat/${id}`,tokens[0],{audio});
        const chat = await api(`/api/chat/${id}`,tokens[1]);
        const key = chat.messages.at(-1).id;
        assert.equal(chat.messages.at(-1).audio.data,undefined);
        assert.deepEqual(await api(`/api/chat/${id}/audio/${key}`,tokens[1]),audio);
        await api(`/api/chat/${id}/audio/${key}`,tokens[2],null,400);
        await api(`/api/chat/${id}/audio/${key}`,'invalid',null,401);
      }
      let turnCount = 0;
      while (current.status === 'playing' && turnCount++ < 5000) {
        const who = current.game.turn;
        current = await api(`/api/rooms/${id}`, tokens[who]);
        const card = current.game.legal?.[0];
        const action = current.game.legalMoves ? { type: 'play', ...current.game.legalMoves[0], version: current.version }
          : card ? { type: 'play', card, suit: 'oros', version: current.version } : { type: 'draw', version: current.version };
        if (turnCount === 1) {
          const responses = await Promise.all([1, 2].map(() => fetch(base + `/api/rooms/${id}/action`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[who]}` },
            body: JSON.stringify(action)
          })));
          assert.deepEqual(responses.map(r => r.status).sort(), [200, 400]);
          await Promise.all(responses.map(r => r.arrayBuffer()));
        } else await api(`/api/rooms/${id}/action`, tokens[who], action);
        current = await api(`/api/rooms/${id}`, tokens[0]);
      }
      assert.equal(current.status, 'finished');
      const users = await Promise.all(tokens.map(t => api('/api/home', t)));
      assert.equal(users.reduce((total, h) => total + h.user.coins, 0), 300);
      assert.equal(users[0].user.history[0].room, id);
      const delta = current.winner === null ? 10 : current.winner === users[0].user.id ? capacity * 10 : 0;
      assert.equal(users[0].user.coins, before + delta);
    }
  } finally {
    if (child) { const exited = once(child, 'exit'); child.kill(); await exited; }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
