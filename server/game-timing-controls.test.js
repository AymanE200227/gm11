import test from 'node:test';
import assert from 'node:assert/strict';
import {GameClock} from '../web/game-clock.js';
import {HeldInput} from '../web/held-input.js';
import {StoreCore} from './store-core.js';
import {createChase,advanceChase,courseRow,CHASE} from '../web/chase-simulation.js';

test('Prediction clock advances across slow polls, remains monotonic and bounds offline prediction',()=>{
  const c=new GameClock();c.sample(10000,100,200);assert.equal(c.now(100),10100);assert.equal(c.now(800),10800);
  c.sample(10400,810,0);const a=c.now(810);assert(a>=10800);assert(c.now(1200)>a);
  assert.equal(c.stale(2400),true);assert.equal(c.now(10000),c.now(11000));
});
test('A stale loading snapshot cannot leave prediction seconds behind fresh authority',()=>{
  const c=new GameClock();c.sample(10000,5000);assert.equal(c.now(5000),10000);
  c.sample(16000,5100);assert.equal(c.now(5100),16000);assert.equal(c.now(5500),16400);
});
test('Held controls fall back to remaining direction and retain block across keyboard and multi-touch',()=>{
  const h=new HeldInput();h.press('keyD','right');h.press('touch1','left');assert.equal(h.active().move,'left');h.release('touch1');assert.equal(h.active().move,'right');
  h.press('keyK','block');h.press('touch2','block');h.release('keyK');assert.equal(h.active().block,'block');h.release('touch2');assert.equal(h.active().block,'block-off');h.clear();assert.equal(h.active().move,'move-stop');
});
test('Simultaneous pursuit crashes have no arbitrary role winner in either leg',()=>{
  for(const runner of [0,1]){const g=createChase(42,runner,0,false);g.startedAt=0;advanceChase(g,0);const row=courseRow(42,0);g.distance=row.distance;g.gap=.8;
    for(const p of g.members){p.lane=row.lane;p.x=p.fromX=row.lane*CHASE.lane;}
    advanceChase(g,17);assert.equal(g.phase,'intermission');assert.equal(g.legResults[0].reason,'double-crash');assert.equal(g.legResults[0].winner,null);assert(g.legResults[0].score<450);
  }
});
test('Authenticated input batches accept simultaneous gestures atomically and reject invalid floods',()=>{
  const store=new StoreCore({load:()=>null,save:()=>{}});for(const username of ['alice','bobby'])store.auth({username,password:'password123'},true);
  const {id}=store.create('alice',{kind:'race',capacity:2});store.join('bobby',id);store.action('alice',id,{type:'ready'});store.action('bobby',id,{type:'ready'});
  store.state.rooms[id].game.startedAt=Date.now()-100;
  store.action('alice',id,{type:'inputs',inputs:[{command:'right',seq:1},{command:'jump',seq:2}]});
  let g=store.state.rooms[id].game;assert.equal(g.members[0].seq,2);assert.equal(g.members[0].lane,1);assert(g.members[0].vy>0);
  assert.throws(()=>store.action('alice',id,{type:'inputs',inputs:Array(5).fill({command:'left',seq:3})}));
  assert.throws(()=>store.action('alice',id,{type:'inputs',inputs:[{command:'left',seq:3},{command:'teleport',seq:4}]}));
  g=store.state.rooms[id].game;assert.equal(g.members[0].seq,2);assert.equal(g.members[0].lane,1);assert.equal(store.state.users.alice.coins,90);
});
