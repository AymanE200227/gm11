import test from 'node:test';
import assert from 'node:assert/strict';
import { antiqueCard, cardIds, cardRanks, cardSuits } from '../web/card-skins.js';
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
