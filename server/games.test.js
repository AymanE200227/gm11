import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, move, legalCards, viewGame } from './games.js';
import { Store } from './store.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('Carta enforces turns, stacking, suit selection and a final ten', () => {
  const g = createGame('carta', 3);
  g.hands = [['oros_2', 'oros_7'], ['bastos_2'], ['copas_10']];
  g.discard = ['oros_5']; g.suit = 'oros';
  assert.throws(() => move(g, 1, { type: 'play', card: 'bastos_2' }));
  move(g, 0, { type: 'play', card: 'oros_2' });
  assert.equal(g.debt, 2);
  move(g, 1, { type: 'play', card: 'bastos_2' });
  assert.equal(g.debt, 4);
  assert.equal(g.winner, null);
  move(g, 2, { type: 'draw' });
  assert.equal(g.hands[2].length, 5);
  assert.equal(g.winner, 1);

  const t = createGame('carta', 2);
  delete t.rulesVersion; // Persisted matches retain the original rules.
  t.hands[0] = ['oros_10']; t.discard = ['oros_4']; t.suit = 'oros';
  move(t, 0, { type: 'play', card: 'oros_10' });
  assert.equal(t.winner, null); assert.equal(t.turn, 0); assert.equal(t.hands[0].length, 1);
  t.hands[0] = ['oros_7'];
  assert.throws(() => move(t, 0, { type: 'play', card: 'oros_7', suit: 'fake' }));
  move(t, 0, { type: 'play', card: 'oros_7', suit: 'copas' });
  assert.equal(t.suit, 'copas'); assert.equal(t.winner, 0);
});

test('Recovered Carta rules: ace response, counter, ordinary ten and king', () => {
  const g = createGame('carta', 3);
  g.hands = [['oros_1', 'oros_10'], ['copas_1', 'copas_4'], ['bastos_3', 'bastos_5']];
  g.discard = ['oros_4']; g.suit = 'oros';
  move(g, 0, { type: 'play', card: 'oros_1' });
  assert.equal(g.rest, true);
  assert.deepEqual(legalCards(g, 1), ['copas_1']);
  assert.throws(() => move(g, 1, { type: 'play', card: 'copas_4' }));
  move(g, 1, { type: 'play', card: 'copas_1' });
  const remaining = g.deck.length;
  move(g, 2, { type: 'draw' });
  assert.equal(g.deck.length, remaining);
  assert.equal(g.rest, false);
  assert.equal(g.turn, 0);
  for (const value of [10, 12]) {
    const ordinary = createGame('carta', 3);
    ordinary.hands[0] = [`oros_${value}`, 'copas_4'];
    ordinary.discard = ['oros_5']; ordinary.suit = 'oros';
    move(ordinary, 0, { type: 'play', card: `oros_${value}` });
    assert.equal(ordinary.turn, 1);
    assert.equal(ordinary.hands[0].length, 1);
    const final = createGame('carta', 2);
    final.hands[0] = [`oros_${value}`];
    final.discard = ['oros_5']; final.suit = 'oros';
    move(final, 0, { type: 'play', card: `oros_${value}` });
    assert.equal(final.winner, 0);
  }
});

test('Ronda captures sequence through 7 to 10 and scores direct capture + sweep', () => {
  const g = createGame('ronda', 2);
  g.turn = 0; g.hands = [['oros_6', 'oros_1'], ['copas_2']];
  g.table = ['copas_6', 'copas_7', 'copas_10']; g.last = 'copas_6';
  move(g, 0, { type: 'play', card: 'oros_6' });
  assert.equal(g.table.length, 0); assert.equal(g.captured[0].length, 4); assert.equal(g.scores[0], 2);
  const hidden = viewGame(g, 1);
  assert.equal(hidden.hands, undefined); assert.equal(hidden.deck, undefined);
  assert.deepEqual(hidden.hand, ['copas_2']);
});

test('random full games terminate and conserve all forty cards', () => {
  for (const kind of ['carta', 'ronda']) for (let run = 0; run < 20; run++) {
    const g = createGame(kind, kind === 'ronda' ? 2 : 2 + run % 3);
    let turns = 0;
    while (g.winner === null && !g.draw && turns++ < 10000) {
      const cards = legalCards(g, g.turn);
      move(g, g.turn, cards.length ? { type: 'play', card: cards[0], suit: 'oros' } : { type: 'draw' });
      const all = [...g.deck, ...g.hands.flat(), ...(kind === 'carta' ? g.discard : [...g.table, ...g.captured.flat()])];
      assert.equal(all.length, 40); assert.equal(new Set(all).size, 40);
    }
    assert.ok(turns < 10000, `${kind} failed to finish`);
  }
});

test('wallet charges once, authorizes actions, settles once and survives restart', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'game11-test-'));
  let s;
  try {
    const file = path.join(dir, 'db.sqlite'); s = new Store(file);
    const a = s.auth({ username: 'Alice', password: 'password123' }, true);
    const b = s.auth({ username: 'Bob', password: 'password123' }, true);
    assert.equal(s.user(a.token), 'alice');
    assert.throws(() => s.auth({ username: 'Alice', password: 'password123' }, true));
    assert.throws(() => s.auth({ username: 'Alice', password: 'wrongpass' }, false));
    const { id } = s.create('alice', { kind: 'carta', capacity: 2 });
    assert.equal(s.home('alice').user.coins, 100);
    s.join('bob', id); s.join('bob', id);
    assert.equal(s.home('alice').user.coins, 90); assert.equal(s.home('bob').user.coins, 90);
    const r = s.room('bob', id);
    assert.throws(() => s.action('bob', id, { type: 'draw', version: r.version }));
    assert.equal(s.room('bob', id).version, r.version);
    assert.throws(() => s.room('outsider', id));
    assert.throws(() => s.action('alice', id, { type: 'leave', version: -1 }));
    s.action('alice', id, { type: 'leave', version: r.version });
    assert.equal(s.home('alice').user.coins, 90); assert.equal(s.home('bob').user.coins, 110);
    assert.equal(s.home('alice').user.losses, 1); assert.equal(s.home('bob').user.wins, 1);
    assert.throws(() => s.action('alice', id, { type: 'leave', version: r.version }));
    s.db.close(); s = new Store(file);
    assert.equal(s.home('bob').user.coins, 110); assert.equal(s.home('bob').user.history.length, 1);
  } finally { s?.db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('waiting cancellation is free; timeout eliminates player and pays remaining winner', () => {
  const s = new Store(':memory:');
  try {
    for (const username of ['One', 'Two', 'Three']) s.auth({ username, password: 'password123' }, true);
    const cancelled = s.create('one', { kind: 'ronda', capacity: 2 });
    s.action('one', cancelled.id, { type: 'leave', version: 0 });
    assert.equal(s.home('one').user.coins, 100);
    const r = s.create('one', { kind: 'carta', capacity: 3 });
    s.join('two', r.id); s.join('three', r.id);
    s.tick(Date.now() + 100000); s.tick(Date.now() + 200000);
    assert.equal(s.room('three', r.id).status, 'finished');
    assert.equal(s.home('three').user.coins, 120);
    assert.equal(['one', 'two', 'three'].reduce((n, id) => n + s.home(id).user.coins, 0), 300);
  } finally { s.db.close(); }
});
