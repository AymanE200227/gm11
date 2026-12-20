import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {moderationRoute} from './moderation.js';
import {createHunt,advanceHunt,huntInput,huntLeave,huntView,HUNT} from '../web/hunt-simulation.js';
import {CHASE,courseRow} from '../web/chase-simulation.js';

function running(at=0,capacity=3){
  const g=createHunt(42,0,false,capacity);
  g.startedAt=0;
  advanceHunt(g,at);
  return g;
}
function room(capacity=3){
  let data;
  const persistence={load:()=>data,save:s=>{data=s;}};
  const store=new StoreCore(persistence);
  const players=['alice','bilal','celia','dounia','elias'].slice(0,capacity);
  for(const username of players)store.auth({username,password:'password123'},true);
  store.state.users.bilal.runnerCharacter='moroccan-red';
  const {id}=store.create('alice',{kind:'hunt',capacity});
  for(const player of players.slice(1))store.join(player,id);
  return {store,id,players,persistence};
}

test('Hunt accepts 2–5 seats with three as the default, starts after all ready and assigns the classic catcher',()=>{
  const store=new StoreCore({load:()=>null,save:()=>{}});
  store.auth({username:'alice',password:'password123'},true);
  for(const capacity of [1,2.5,3.5,6,NaN])assert.throws(()=>store.create('alice',{kind:'hunt',capacity}),/invalide/);
  assert.equal(createHunt().members.length,3);
  for(const n of [2,3,4,5]){
    const {store,id,players}=room(n);
    const snapshot=store.room('alice',id);
    assert.equal(snapshot.pot,n*10);
    assert.equal(snapshot.game.members.length,n);
    assert.equal(snapshot.game.members[0].character,'classic');
    assert.equal(snapshot.game.members[1].character,'moroccan-red');
    assert.throws(()=>store.action('outsider',id,{type:'ready'}));
    for(const player of players){
      assert.equal(store.state.rooms[id].game.startedAt,null);
      store.action(player,id,{type:'ready'});
    }
    assert(store.state.rooms[id].game.startedAt>Date.now());
    assert.throws(()=>store.action('alice',id,{type:'input',command:'catch',seq:1}),/not running/);
  }
});

test('Hunt rejects illegal roles, invalid sequences, replays and floods without damaging opponents',()=>{
  const g=running(2500);
  for(const cmd of ['catch','shoot'])assert.throws(()=>huntInput(g,1,cmd,1,2500),/role/);
  for(const args of [[9,'jump',1],[1,'teleport',1],[2,'right',Infinity],[1,'left',0]]){
    assert.throws(()=>huntInput(g,...args,2500),/Invalid/);
  }
  assert(huntInput(g,0,'shoot',1,2500));
  assert.equal(huntInput(g,0,'shoot',1,2501),false);
  assert.throws(()=>huntInput(g,0,'shoot',2,2505),/fast/);
  huntInput(g,0,'shoot',2,2540);
  assert.equal(g.hands.length,1);
  assert(huntInput(g,1,'left',1,2500));
  assert(huntInput(g,1,'jump',2,2500));
  advanceHunt(g,3300);
  assert.equal(g.members[1].hp,100);
  assert.equal(g.members[2].hp,78);
});

test('Ranged hand travels at 22 m/s after windup, hits only the closest runner and can be jumped',()=>{
  for(const jump of [false,true]){
    const g=running(2500);
    huntInput(g,0,'shoot',1,2500);
    if(jump)huntInput(g,1,'jump',1,2500);
    advanceHunt(g,2667);
    assert.equal(g.hands[0].reach,0);
    advanceHunt(g,2700);
    assert(Math.abs(g.hands[0].reach-.44)<1e-6);
    advanceHunt(g,3000);
    assert.equal(g.hands.length,0);
    assert.equal(g.members[jump?2:1].hp,78);
    assert.equal(g.members[jump?1:2].hp,100);
    assert.equal(g.scores[0],22);
  }
});

test('Last grab ends Hunt immediately and a subsequent leave cannot reverse the result',()=>{
  const g=running(3200);
  huntLeave(g,2);
  Object.assign(g.members[1],{gap:1.2,hp:10});
  huntInput(g,0,'catch',1,3200);
  assert.equal(g.phase,'finished');
  assert.equal(g.scores[0],10);
  huntLeave(g,0);
  assert.deepEqual(g.winners,[0]);
  assert.equal(g.reason,'caught-all');
});

test('Hunt batches are atomic on invalid command and a trailing gesture cannot undo a winning grab',()=>{
  const {store,id}=room();
  const g=store.state.rooms[id].game;
  g.startedAt=Date.now()-3000;
  huntLeave(g,2);
  g.members[1].hp=20;
  assert.throws(()=>store.action('bilal',id,{type:'inputs',inputs:[{command:'left',seq:1},{command:'shoot',seq:2}]}),/role/);
  assert.equal(store.state.rooms[id].game.members[1].seq,0);
  store.action('alice',id,{type:'inputs',inputs:[{command:'catch',seq:1},{command:'jump',seq:2}]});
  assert.deepEqual(store.state.rooms[id].payouts,{alice:30});
  assert.equal(store.state.users.alice.coins,120);
});

test('One obstacle creates at most one hit per seat and each runner collects independent tokens',()=>{
  const g=running(),row=courseRow(g.seed,0);
  g.distance=row.distance-8;
  for(const p of g.members){p.lane=row.lane;p.x=p.fromX=p.lane*CHASE.lane;}
  advanceHunt(g,1400);
  assert.equal(g.events.filter(e=>e.type==='collision').length,3);
  assert.deepEqual(g.members.map(p=>p.hp),[100,82,82]);
  const tokens=running();
  tokens.distance=row.distance;
  for(const p of tokens.members){p.lane=row.safeLane;p.x=p.fromX=p.lane*CHASE.lane;}
  advanceHunt(tokens,1650);
  assert.deepEqual(tokens.members.map(p=>p.tokens),[0,5,5]);
});

test('Admin removal during Hunt can start the remaining seats, ban the catcher and settle only eligible runners',()=>{
  const {store,id}=room(4);
  const admin=new StoreCore(store.persistence,{adminUsers:'moderator'});
  const users=new URL('https://example.test/api/admin/users');
  const games=new URL('https://example.test/api/admin/games');
  const reason='isolated game test';
  assert.throws(()=>moderationRoute(admin,'bilal',games,'POST',{action:'kick',user:'alice',room:id,reason}));
  for(const p of ['alice','bilal','celia'])admin.action(p,id,{type:'ready'});
  moderationRoute(admin,'moderator',games,'POST',{action:'kick',user:'dounia',room:id,reason});
  assert.equal(admin.state.rooms[id].game.phase,'countdown');
  moderationRoute(admin,'moderator',users,'POST',{action:'gameBan',duration:3600000,user:'celia',reason});
  moderationRoute(admin,'moderator',users,'POST',{action:'ban',duration:3600000,user:'alice',reason});
  assert.deepEqual(admin.state.rooms[id].payouts,{bilal:40});
  assert.equal(admin.state.users.bilal.coins,130);
});

test('A complete 90s run through a seeded course awards only survivors under regular heartbeat',()=>{
  const g=running();
  huntLeave(g,2);
  let seq=0,index=0;
  for(let ms=0;ms<HUNT.duration;ms+=250){
    const runner=g.members[1];
    if(courseRow(g.seed,index).distance<g.distance+runner.gap-4)index++;
    const safe=courseRow(g.seed,index).safeLane;
    if(runner.lane!==safe)huntInput(g,1,runner.lane<safe?'right':'left',++seq,ms);
    g.members[0].seen=g.members[1].seen=ms;
    advanceHunt(g,ms+250);
  }
  assert.equal(g.reason,'survived');
  assert.deepEqual(g.winners,[1]);
  assert.equal(g.totalTicks,5400);
});

test('Hunt prediction is immutable, fixed step and identical at different snapshot rates',()=>{
  const g=running(2500,5);
  huntInput(g,0,'shoot',1,2500);huntInput(g,1,'left',1,2500);
  const before=structuredClone(g);
  const {serverNow,...expected}=huntView(g,15000);
  assert.deepEqual(g,before);
  for(const hz of [30,60,144]){
    const c=structuredClone(g);
    for(let t=2500;t<serverNow;t+=1000/hz)advanceHunt(c,t);
    advanceHunt(c,serverNow);
    assert.deepEqual(c,expected);
  }
});

test('An absent runner drops after grace, a caught spectator cannot decide a draw and delayed ticks respect grace',()=>{
  const g=running();
  g.members[0].seen=g.members[1].seen=14500;
  advanceHunt(g,HUNT.grace);
  assert.equal(g.members[2].caught,false);
  advanceHunt(g,HUNT.grace+20);
  assert.equal(g.members[2].left,true);
  assert.equal(g.winner,null);
  const draw=running();
  huntLeave(draw,2);
  draw.members[2].seen=19000;
  advanceHunt(draw,HUNT.duration+100);
  assert.equal(draw.draw,true);
  assert.equal(draw.reason,'disconnect');
  assert(draw.elapsed<HUNT.grace+20);
  const win=running();
  win.members[1].seen=19000;
  advanceHunt(win,HUNT.duration+100);
  assert.deepEqual(win.winners,[1]);
});

test('Hunt conserves odd pot shares once, including persistence, departure during loading and repeat callbacks',()=>{
  const {store,id,players,persistence}=room(5);
  for(const player of players.slice(0,4))store.action(player,id,{type:'ready'});
  store.action('elias',id,{type:'leave'});
  assert.equal(store.active('elias'),undefined);
  assert(store.state.rooms[id].game.startedAt>Date.now());
  store.action('alice',id,{type:'leave'});
  const r=store.state.rooms[id];
  assert.deepEqual(r.winners,['bilal','celia','dounia']);
  assert.deepEqual(r.payouts,{bilal:17,celia:17,dounia:16});
  store.settle(r,'repeat');store.tick(Date.now()+150000);
  assert.throws(()=>store.action('alice',id,{type:'leave'}));
  const saved=new StoreCore(persistence);
  assert.equal(players.reduce((sum,p)=>sum+saved.state.users[p].coins,0),500);
  for(const p of players)assert.equal(saved.state.users[p].history.length,1);
});

test('Loading timeout refunds everyone and a late poll cannot revive a disconnected runner',()=>{
  const {store,id,players}=room();
  store.tick(Date.now()+121000);
  assert.equal(store.state.rooms[id].game.phase,'finished');
  for(const id of players)assert.equal(store.state.users[id].coins,100);
  const next=room();
  const g=next.store.state.rooms[next.id].game;
  g.startedAt=Date.now()-HUNT.grace-500;
  g.members[1].seen=g.startedAt;
  const snapshot=next.store.room('bilal',next.id);
  assert.equal(snapshot.game.members[1].left,true);
  assert.equal(next.store.active('bilal'),undefined);
});

test('Late ready cannot extend a loading room past the refund deadline',()=>{
  const {store,id}=room();
  store.state.rooms[id].started=Date.now()-121000;
  store.action('alice',id,{type:'ready'});
  assert.equal(store.state.rooms[id].reason,'loading-timeout');
  assert.equal(store.state.users.alice.coins,100);
});
