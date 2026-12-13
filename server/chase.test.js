import test from 'node:test';
import assert from 'node:assert/strict';
import {createChase,chaseInput,advanceChase,courseRow,CHASE} from '../web/chase-simulation.js';
import {StoreCore} from './store-core.js';
function running(practice=true){const g=createChase(42,0,0,practice);g.startedAt=0;advanceChase(g,0);return g;}
test('Simultaneous lane and jump gestures are accepted without accepting same-command floods',()=>{const g=running();chaseInput(g,0,'right',1,0);chaseInput(g,0,'jump',2,0);assert.throws(()=>chaseInput(g,0,'jump',3,5),/fast/);advanceChase(g,200);assert.equal(g.members[0].x,CHASE.lane);assert(g.members[0].y>1);});
test('Chase lane and jump trajectories are identical at 30, 60 and 144 Hz',()=>{
  const results=[];
  for(const hz of [30,60,144]) {
    const g=running();chaseInput(g,0,'right',1,0);chaseInput(g,0,'jump',2,100);
    for(let t=0;t<500;t+=1000/hz)advanceChase(g,t);advanceChase(g,500);
    assert.equal(g.members[0].x,CHASE.lane);results.push([g.distance,g.members[0].y,g.elapsed]);
  }
  assert.deepEqual(results[0],results[1]);assert.deepEqual(results[1],results[2]);
});
test('Chase rejects malformed/replayed/flooded input and cannot catch before two seconds',()=>{
  const g=running(false);g.gap=.9;
  chaseInput(g,1,'catch',1,0);assert.equal(g.winner,null);
  assert.throws(()=>chaseInput(g,1,'catch',2,5),/fast/);
  assert.equal(chaseInput(g,1,'left',1,90),false);
  assert.throws(()=>chaseInput(g,9,'left',2,100));assert.throws(()=>chaseInput(g,0,'teleport',2,100));
  advanceChase(g,2200);chaseInput(g,1,'catch',3,2200);assert.equal(g.phase,'intermission');assert.equal(g.legResults[0].winner,1);
});
test('Evading builds distance, obstacles affect both roles and course is deterministic',()=>{
  const g=running(false),baseline=running(false);chaseInput(g,0,'left',1,0);advanceChase(g,1500);advanceChase(baseline,1500);assert(g.gap>baseline.gap);
  assert.deepEqual(courseRow(42,2),courseRow(42,2));
  for(const seat of [0,1]) {
    const c=running(false),row=courseRow(42,0);c.distance=row.distance-(seat===0?0:-c.gap);
    c.members[seat].lane=row.lane;c.members[seat].x=c.members[seat].fromX=row.lane*CHASE.lane;
    c.members[1-seat].lane=row.lane===1?-1:1;c.members[1-seat].x=c.members[1-seat].fromX=c.members[1-seat].lane*CHASE.lane;
    advanceChase(c,20);assert.equal(c.legResults[0].winner,1-seat);
  }
});

test('Chase swaps roles on exactly the same seeded course and settles only after both legs',()=>{
  const g=running(false);g.gap=.8;advanceChase(g,2100);chaseInput(g,1,'catch',1,2100);
  assert.equal(g.winner,null);assert.equal(g.phase,'intermission');const seed=g.seed;
  advanceChase(g,5700);assert.equal(g.runner,1);assert.equal(g.leg,2);assert.equal(g.seed,seed);
  g.gap=.8;advanceChase(g,7900);chaseInput(g,0,'catch',1,7900);assert.equal(g.phase,'finished');assert.equal(g.legResults.length,2);assert(g.scores[1]>g.scores[0]);assert.equal(g.winner,1);
});

test('Practice speed is exactly 1.2x per 500m and obstacle rows always have an open lane',()=>{
  for(const [distance,speed] of [[499,9.5],[500,11.4],[1000,13.68]]){const g=running();g.distance=distance;advanceChase(g,17);assert(Math.abs(g.speed-speed)<1e-8);}
  for(let seed=0;seed<20;seed++)for(let i=0;i<150;i++){const row=courseRow(seed,i);assert(!row.obstacles.some(o=>o.lane===row.safeLane));assert(row.obstacles.length<=2);}
});

test('Practice collisions match actual hazard lane and never damage a clear lane',()=>{
  const row=courseRow(42,0);
  for(const lane of [-1,0,1]){const g=running();g.distance=row.distance;g.members[0].lane=lane;g.members[0].x=g.members[0].fromX=lane*CHASE.lane;advanceChase(g,17);assert.equal(g.members[0].health,lane===row.lane?2:3);}
});
test('Real chase rooms wait for both ready, settle once and conserve the 20 coin pot',()=>{
  let saved;const store=new StoreCore({load:()=>saved,save:s=>{saved=s;}});
  for(const username of ['alice','bobby'])store.auth({username,password:'password123'},true);
  const {id}=store.create('alice',{kind:'chase',capacity:2});store.join('bobby',id);
  assert.equal(store.state.users.alice.coins,90);assert.equal(store.state.rooms[id].game.startedAt,null);
  assert.throws(()=>store.action('alice',id,{type:'input',command:'left',seq:1}));
  store.action('alice',id,{type:'ready'});assert.equal(store.state.rooms[id].game.startedAt,null);
  store.action('bobby',id,{type:'ready'});assert(store.state.rooms[id].game.startedAt>Date.now());
  assert.throws(()=>store.action('intruder',id,{type:'ready'}));
  store.action('alice',id,{type:'leave'});assert.equal(store.state.rooms[id].winner,'bobby');
  assert.equal(store.state.users.bobby.coins,110);assert.equal(store.state.users.alice.coins+store.state.users.bobby.coins,200);
  store.tick(Date.now()+100000);assert.equal(store.state.users.bobby.coins,110);
  assert.equal(new StoreCore({load:()=>saved}).state.rooms[id].status,'finished');
});
