import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmong, amongMove, amongTick, viewAmong } from './among.js';
import { STATIONS } from '../web/ship-map.js';

const start = 500000;
function round(size) {
  const g = createAmong(size, start);
  g.members.forEach((p, i) => { p.role = i ? 'crew' : 'impostor'; });
  return g;
}

for (let size = 4; size <= 10; size++) {
  test(`Delayed heartbeat processing preserves the first decisive loss at ${size} seats`, () => {
    const g = round(size);
    // All but one crew member time out at +120s. The impostor times out
    // five seconds later. One crew member is still connected throughout.
    g.members[0].lastSeen += 5000;
    g.members[1].lastSeen += 50000;
    const timely = structuredClone(g);
    amongTick(timely, start + 120000);
    assert.equal(timely.winner, 'impostor');
    amongTick(g, start + 130000);
    assert.deepEqual(g, timely);
  });
}

test('An earlier impostor disconnect cannot exclude later crew from settlement', () => {
  const g = round(5);
  for (const p of g.members.slice(1)) p.lastSeen += 5000;
  g.members[1].lastSeen += 10000;
  amongTick(g, start + 130000);
  assert.deepEqual(g.out, [0]);
  assert.equal(g.winner, 'crew');
});

test('Reactor repair identity and timing stay private across the map', () => {
  const g = round(5);
  amongMove(g, 0, { type: 'sabotage', kind: 'reactor' }, start + 20000);
  Object.assign(g.members[1], STATIONS[0]);
  amongMove(g, 1, { type: 'repair' }, start + 21000);
  const other = viewAmong(g, 2);
  assert.equal(other.members[1].x, undefined);
  assert.deepEqual(other.sabotage, { kind: 'reactor', until: start + 80000 });
  Object.assign(g.members[2], STATIONS[0]);
  amongMove(g, 2, { type: 'repair' }, start + 22000);
  assert.equal(g.sabotage, null);
});

test('A departed seat does not get the live map of a participating ghost', () => {
  const g = round(6);
  amongMove(g, 0, { type: 'kill', target: 1 }, start + 20000);
  amongMove(g, 2, { type: 'leave' }, start + 21000);
  assert.equal(viewAmong(g, 1).members[0].x, g.members[0].x);
  const departed = viewAmong(g, 2);
  assert.equal(departed.members[0].x, undefined);
  assert.deepEqual(departed.bodies, []);
  amongMove(g, 0, { type: 'leave' }, start + 22000);
  assert.equal(viewAmong(g, 2).members[0].role, 'impostor');
});
