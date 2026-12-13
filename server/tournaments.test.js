import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';
import {moderationRoute} from './moderation.js';

function setup(kind='tictactoe',capacity=4) {
  let state;const persistence={load:()=>state,save:value=>{state=value;}};
  const store=new StoreCore(persistence,{adminUsers:'admin'});
  for(const id of ['admin','alice','bobby','carol','david','outsider']) {
    store.state.users[id]={id,name:id,coins:100,wins:0,losses:0,points:0,history:[]};
  }
  const call=(id,tail='',body)=>socialRoute(store,id,'/api/tournaments'+tail,body?'POST':'GET',body||{});
  const t=call('admin','',{name:'بطولة اللمة',kind,capacity});
  const post=(id,body)=>call(id,'/'+t.id,body);
  const get=(id='alice')=>call(id,'/'+t.id).tournament;
  const join=()=>['alice','bobby','carol','david'].forEach(id=>post(id,{action:'join'}));
  const start=()=>{join();post('admin',{action:'start'});};
  const ready=m=>{post(m.players[0].id,{action:'ready',match:m.id,ready:true});return post(m.players[1].id,{action:'ready',match:m.id,ready:true}).room;};
  return {store,persistence,call,post,get,join,start,ready,t};
}
test('Tournament registration, admin-only controls, capacity and schedules are enforced',()=>{
  const {store,call,post,get,join}=setup();
  assert.throws(()=>call('alice','',{name:'No',kind:'ronda',capacity:4}));
  for(const input of [{kind:'chess',capacity:4},{kind:'ronda',capacity:3},{kind:'ronda',capacity:4,startsAt:Infinity}])
    assert.throws(()=>call('admin','',{name:'Invalid tournament',...input}));
  assert.throws(()=>post('alice',{action:'start'}));
  assert.throws(()=>post('admin',{action:'start'}));
  join();post('alice',{action:'join'});assert.equal(get().count,4);
  assert.throws(()=>post('outsider',{action:'join'}));
  post('alice',{action:'leave'});assert.equal(get().count,3);post('alice',{action:'join'});
  const second=call('admin','',{name:'Another tournament',kind:'ronda',capacity:4});
  assert.throws(()=>call('alice','/'+second.id,{action:'join'}));
  store.state.tournaments[get().id].startsAt=Date.now()+60000;
  assert.throws(()=>post('admin',{action:'start'}));
  post('admin',{action:'cancel'});assert.equal(get().status,'cancelled');
  assert.equal(store.state.users.alice.coins,100);
});
test('Readiness uses real private matches, no double charge, private hands and persisted state',()=>{
  const {store,persistence,start,get,post,ready}=setup('ronda');start();
  const m=get().rounds[0][0],ids=m.players.map(p=>p.id);
  assert.throws(()=>post('outsider',{action:'ready',match:m.id,ready:true}));
  post(ids[0],{action:'ready',match:m.id,ready:true});assert.equal(store.state.users[ids[0]].coins,100);
  post(ids[0],{action:'ready',match:m.id,ready:false});assert.equal(get().rounds[0][0].ready.length,0);
  const room=ready(m);assert.equal(store.state.rooms[room].kind,'ronda');assert.equal(store.state.rooms[room].pot,20);
  assert.equal(store.state.users[ids[0]].coins,90);assert.equal(store.state.users[ids[1]].coins,90);
  assert.equal(post(ids[0],{action:'ready',match:m.id,ready:true}).room,room);assert.equal(store.state.users[ids[0]].coins,90);
  assert.throws(()=>store.room('outsider',room));assert.equal(get('outsider').rounds[0][0].room,undefined);
  assert.throws(()=>post('admin',{action:'cancel'}));
  const restored=new StoreCore(persistence,{adminUsers:'admin'});
  assert.equal(restored.state.tournaments[get().id].rounds[0][0].room,room);
  assert.equal(restored.room(ids[0],room).game.hand.length,3);
});
test('Tournament progresses through actual XO results to champion, with conserved coins and idempotent completion',()=>{
  const {store,start,get,ready}=setup();start();
  const playWin=code=>{
    for(const cell of [0,3,1,4,2]) {
      const r=store.state.rooms[code];store.action(r.players[r.game.turn],code,{type:'play',cell,version:r.version});
    }
  };
  for(const m of get().rounds[0])playWin(ready(m));
  assert.equal(get().rounds.length,2);assert.equal(get().status,'live');
  playWin(ready(get().rounds[1][0]));const champion=get().winner.id;
  assert.equal(get().status,'completed');assert.equal(store.state.users[champion].coins,120);
  assert.equal(Object.values(store.state.users).reduce((n,u)=>n+u.coins,0),600);
  const history=JSON.stringify(store.state.users[champion].history);
  store.tick(Date.now()+10000000);store.commit(()=>{});
  assert.equal(JSON.stringify(store.state.users[champion].history),history);
  assert.equal(store.state.users[champion].activity.filter(x=>x.id.endsWith(':completed')).length,1);
});
test('Draw replay refunds the stake and requires renewed consent; timeout and moderation advance winners',()=>{
  const {store,start,get,ready}=setup();start();
  const m=get().rounds[0][0],code=ready(m);
  for(const cell of [0,1,2,4,3,5,7,6,8]) {
    const r=store.state.rooms[code];store.action(r.players[r.game.turn],code,{type:'play',cell,version:r.version});
  }
  assert.equal(get().rounds[0][0].status,'ready');assert.equal(get().rounds[0][0].draws,1);
  assert.equal(get().rounds[0][0].ready.length,0);
  for(const p of m.players)assert.equal(store.state.users[p.id].coins,100);
  const replay=ready(get().rounds[0][0]);assert.notEqual(code,replay);
  store.tick(store.state.rooms[replay].deadline+1);
  assert.equal(get().rounds[0][0].status,'finished');
  const second=get().rounds[0][1],other=ready(second),banned=second.players[0].id;
  moderationRoute(store,'admin',new URL('https://test/api/admin/users'),'POST',{user:banned,action:'gameBan',duration:3600000,reason:'QA tournament ban'});
  assert.equal(store.state.rooms[other].status,'finished');assert.equal(get().rounds.length,2);
});
test('Ready validation is atomic for balances, active rooms, bans and expired consent',()=>{
  const {store,start,get,post}=setup();start();const m=get().rounds[0][0],a=m.players[0].id,b=m.players[1].id;
  post(a,{action:'ready',match:m.id,ready:true});
  store.state.tournaments[get().id].rounds[0][0].ready[a]=Date.now()-1;
  post(b,{action:'ready',match:m.id,ready:true});assert.equal(get().rounds[0][0].status,'ready');
  store.state.users[b].coins=0;
  assert.throws(()=>post(a,{action:'ready',match:m.id,ready:true}));assert.equal(store.state.users[a].coins,100);
  store.state.users[b].coins=100;store.create(b,{kind:'ronda',capacity:2});
  assert.throws(()=>post(a,{action:'ready',match:m.id,ready:true}));assert.equal(store.state.users[a].coins,100);
  store.state.users[a].gameBan={until:0};assert.throws(()=>post(a,{action:'ready',match:m.id,ready:true}));
});

test('Maintenance blocks a new tournament match but permits reopening an active match',()=>{
  const {store,start,get,post,ready}=setup();
  start();
  const [first,second]=get().rounds[0];
  const code=ready(first);
  store.state.gameSettings={gamesMaintenance:true};
  assert.equal(post(first.players[0].id,{action:'ready',match:first.id,ready:true}).room,code);
  assert.throws(()=>post(second.players[0].id,{action:'ready',match:second.id,ready:true}),/للصيانة/);
  assert.equal(store.state.users[second.players[0].id].coins,100);
});
