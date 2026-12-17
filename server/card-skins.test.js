import test from 'node:test';
import assert from 'node:assert/strict';
import { antiqueCard, cardIds, cardRanks, cardSuits, suitEmblem } from '../web/card-skins.js';

test('Suit buttons clip the shared atlas to the selected emblem even in wide cells', () => {
  const positions = new Set();
  for (const suit of cardSuits) {
    const html = suitEmblem(suit);
    const [,w,h] = html.match(/viewBox="0 0 (\d+) (\d+)"/);
    assert.ok(html.includes(`<svg width="${w}" height="${h}" overflow="hidden">`));
    positions.add(html.match(/<image x="-(\d+)" y="-(\d+)"/)[0]);
  }
  assert.equal(positions.size, 4);
  assert.throws(() => suitEmblem('face'), /Unknown suit/);
});

test('Antique deck has forty unique identities with exact pip counts and rank labels', () => {
  assert.equal(cardIds.length, 40);
  assert.equal(new Set(cardIds).size, 40);
  for (const suit of cardSuits) for (const rank of cardRanks) {
    const html = antiqueCard(`${suit}_${rank}`);
    assert.equal((html.match(new RegExp(`<b>${rank}</b>`, 'g')) || []).length, 2);
    assert.equal((html.match(/class="antique-sprite antique-pip"/g) || []).length, rank < 10 ? rank : 0);
    assert.equal(html.includes('class="antique-court"'), rank >= 10);
    assert.ok(html.includes(`data-deck-card="${suit}_${rank}"`));
  }
  assert.throws(() => antiqueCard('oros_8'));
  assert.throws(() => antiqueCard('<script>'));
});
