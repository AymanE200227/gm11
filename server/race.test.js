import test from 'node:test';import assert from 'node:assert/strict';
import {createRace,createChase,advanceChase,chaseInput,courseRow,CHASE} from '../web/chase-simulation.js';
import {StoreCore} from './store-core.js';import {radioRoute} from './radio.js';
test('Score race players pass through each other and each receives the same untouched coins',()=>{
  const g=createRace(42,0);g.startedAt=0;advanceChase(g,0);const row=courseRow(42,0);g.distance=row.distance+7;
  for(const p of g.members){p.lane=row.safeLane;p.x=p.fromX=row.safeLane*CHASE.lane;}
  advanceChase(g,17);assert.deepEqual(g.members.map(p=>p.tokens),[1,1]);assert.deepEqual(g.members.map(p=>p.health),[3,3]);assert.equal(g.members[0].x,g.members[1].x);assert.equal(g.scores[0],Math.floor(g.distance)+25);
  const before=g.members[1].tokens;g.members[0].lastCoin+=10;advanceChase(g,180);assert.equal(g.members[1].tokens,before+1);
});
test('Race damage is independent and stops only eliminated players, then highest score wins',()=>{
  const g=createRace(42,0);g.startedAt=0;advanceChase(g,0);const row=courseRow(42,0);g.distance=row.distance;g.members[0].health=1;g.members[0].lane=row.lane;g.members[0].x=g.members[0].fromX=row.lane*CHASE.lane;g.members[1].lane=row.safeLane;g.members[1].x=g.members[1].fromX=row.safeLane*CHASE.lane;
  advanceChase(g,17);assert.equal(g.members[0].health,0);assert.equal(g.members[1].health,3);assert.equal(g.winner,null);const score=g.scores[0];advanceChase(g,1000);assert.equal(g.scores[0],score);assert(g.scores[1]>score);
  g.members[1].health=0;advanceChase(g,1017);assert.equal(g.winner,1);assert.equal(g.reason,'score-race');
});
test('Dark knight is always the catcher, cannot crouch, and can jump over the overhead bar',()=>{
  const g=createChase(42,0,0);g.startedAt=0;g.members[1].character='classic';advanceChase(g,0);chaseInput(g,1,'slide',1,0);assert.equal(g.members[1].slideUntil,0);chaseInput(g,1,'jump',2,40);advanceChase(g,450);assert(g.members[1].y>2.1);
});
test('New race rooms use the same atomic pot and runner music is admin-only, allowlisted and durable',()=>{
  let saved;const persistence={load:()=>saved,save:s=>saved=s},s=new StoreCore(persistence,{adminUsers:'owner'});for(const username of ['alice','bobby'])s.auth({username,password:'password123'},true);const {id}=s.create('alice',{kind:'race',capacity:2});s.join('bobby',id);assert.equal(s.state.rooms[id].game.mode,'race');assert.equal(s.state.rooms[id].pot,20);s.action('bobby',id,{type:'leave'});assert.equal(s.state.users.alice.coins,110);
  assert.throws(()=>radioRoute(s,'alice','/api/runner-radio','POST',{track:'sahara'}));assert.throws(()=>radioRoute(s,'owner','/api/runner-radio','POST',{track:'https://evil.test/song.mp3'}));radioRoute(s,'owner','/api/runner-radio','POST',{track:'sahara'});assert.equal(new StoreCore(persistence).home('alice').user.runnerTrack,'sahara');
});
