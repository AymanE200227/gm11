import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingRound,think} from '../web/hunt-training.js';
import {advanceHunt,huntInput,duelCover,HUNT,createHunt} from '../web/hunt-simulation.js';
import {courseRow,CHASE} from '../web/chase-simulation.js';

function start(human=0){
  const g=trainingRound(1,human,'rabat-courier');
  g.startedAt=0;
  advanceHunt(g,2600);
  return g;
}
test('Duel checks depth, lane and elevation for cover on seeded streets',()=>{
  const g=start(),row=courseRow(g.seed,0),x=row.lane*CHASE.lane;
  g.distance=row.distance-5;
  assert.equal(duelCover(g,x,6),'bus');
  assert.equal(duelCover(g,x,6,10),null);
  assert.equal(duelCover(g,x+CHASE.lane,6),null);
  assert.equal(duelCover(g,x,.1),null);
  assert.equal(createHunt().members.length,3);
});
test('A tag blocks a chain grab and triggers recovery without a second hit',()=>{
  const g=start(),r=g.members[1];
  r.gap=2.5;
  huntInput(g,0,'shoot',1,2600);
  advanceHunt(g,3000);
  assert.equal(r.hp,78);
  assert.ok(r.gripGuardUntil>g.elapsed);
  huntInput(g,0,'catch',2,3000);
  assert.equal(r.hp,78);
  assert.equal(g.events.at(-1).type,'escape');
  assert.equal(g.members[0].stumbleUntil,g.elapsed+HUNT.duelRecovery);
});
test('A jump on the grab tick escapes without spending health',()=>{
  const g=start(1);
  g.members[1].gap=1;
  huntInput(g,1,'jump',1,2600);
  huntInput(g,0,'catch',1,2600);
  assert.equal(g.members[1].hp,100);
  assert.equal(g.events.at(-1).type,'escape');
});
for(const seat of [0,1])test('Free training uses normal inputs and finishes for human seat '+seat,()=>{
  const g=start(seat);
  for(let t=2650;t<=HUNT.duration+50 && g.phase!=='finished';t+=50){
    advanceHunt(g,t);think(g,t);
  }
  assert.equal(g.phase,'finished');
  assert.ok(g.members[1-seat].seq>0);
  assert.equal(g.members[seat].seq,0);
  assert.ok(['survived','caught-all'].includes(g.reason));
  assert.equal(g.winners.length,1);
});
