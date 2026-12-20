import test from 'node:test';
import assert from 'node:assert/strict';
import {streetRound,advanceStreet,ability,streetInput} from '../web/kasbah-round.js';
const start=seat=>{const g=streetRound(23,seat);g.startedAt=0;advanceStreet(g,30);return g};
test('Kasbah practice roster, shield and cooldown, boost advances only its owner',()=>{
  const g=start(1),base=structuredClone(g);
  assert.equal(g.members.length,4);assert.ok(g.practice);
  assert.ok(ability(g,'shield'));assert.ok(!ability(g,'shield'));
  assert.ok(ability(g,'boost'));assert.ok(!ability(g,'boost'));
  advanceStreet(g,1000);advanceStreet(base,1000);
  assert.ok(g.members[1].gap>base.members[1].gap+4);
  assert.equal(g.members[2].gap,base.members[2].gap);
  assert.equal(g.members[0].dealt,0);
  assert.ok(!ability(start(0),'shield'));
});
test('Kasbah post-grab protection blocks immediate second strike',()=>{
  const g=start(0);advanceStreet(g,2660);
  const p=g.members[1];p.x=p.fromX=-2.25;p.lane=-1;p.gap=1.2;p.plan=6000;
  streetInput(g,0,'catch',1,2660);
  assert.equal(p.hp,65);
  streetInput(g,0,'shoot',2,2740);
  advanceStreet(g,3400);assert.equal(p.hp,65);
});
test('Kasbah fixed step is independent of render frequency and ends both roles',()=>{
  for(const i of [0,1]){
    const a=start(i),b=start(i);
    for(let t=50;t<90000;t+=73)advanceStreet(a,t);
    advanceStreet(a,90000);advanceStreet(b,90000);
    assert.equal(a.phase,'finished');assert.deepEqual(a.scores,b.scores);
    assert.deepEqual(a.winners,b.winners);assert.ok(!ability(a,'shield'));
  }
});
