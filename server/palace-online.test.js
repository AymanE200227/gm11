import test from 'node:test';
import assert from 'node:assert/strict';
import { StoreCore } from './store-core.js';

function table(kind, capacity) {
  let saved;
  const persistence={load:()=>saved,save:value=>{saved=value;}};
  const store=new StoreCore(persistence);
  for (const id of ['p0','p1','p2','p3','outsider']) store.state.users[id]={id,name:id,coins:0,wins:0,losses:0,points:0,history:[]};
  const {id}=store.create('p0',{kind,capacity,private:true});
  for(let i=1;i<capacity;i++)store.join('p'+i,id);
  const act=(seat,body)=>store.action('p'+seat,id,{...body,version:store.state.rooms[id].version});
  const view=seat=>store.room('p'+seat,id);
  return {store,id,act,view,persistence};
}
test('Pool validates a single authoritative shot, persists it and keeps balances',()=>{
  const {store,id,act,view,persistence}=table('pool',2);
  const shot={type:'strike',x:190,y:250,angle:0,power:.85,side:.5,follow:-.5};
  const before=view(0);
  assert.throws(()=>act(1,shot));
  for(const invalid of [{side:2},{follow:'1'},{x:500},{power:9},{angle:null}])
    assert.throws(()=>act(0,{...shot,...invalid}));
  act(0,{...shot,winner:0});
  assert.throws(()=>store.action('p0',id,{...shot,version:before.version}));
  const {game}=view(1);
  assert.equal(game.pool.strokes,1);
  assert.equal(game.pool.phase,'aim');
  assert.equal(game.winner,null);
  assert.deepEqual(new StoreCore(persistence).room('p0',id).game.pool,game.pool);
  act(1,{type:'leave'});
  assert.equal(view(0).winner,'p0');
  assert.equal(store.state.users.p0.coins,0);
});
test('Palace XO uses sixteen room cells, version checks and wallet-neutral settlement',()=>{
  const {id,store,view,act,persistence}=table('xo4',2);
  assert.equal(view(0).game.board.length,16);
  assert.equal(view(0).free,true);
  assert.throws(()=>store.room('outsider',id));
  assert.throws(()=>store.action('p0',id,{type:'play',cell:0,version:0}));
  assert.throws(()=>act(1,{type:'play',cell:0}));
  for(const [i,cell] of [0,4,1,5,2,6,3].entries()) act(i%2,{type:'play',cell});
  assert.equal(view(1).winner,'p0');
  assert.equal(view(1).pot,0);
  assert.equal(new StoreCore(persistence).room('p1',id).game.board[3],0);
  for (const user of Object.values(store.state.users)) assert.deepEqual([user.coins,user.wins,user.points],[0,0,0]);
});
test('Online Chess rejects illegal moves and detects checkmate and threefold repetition',()=>{
  const first=table('chess',2);
  const play=(game,seat,from,to)=>game.act(seat,{type:'play',from,to});
  assert.equal(first.view(0).game.legalMoves.length,20);
  assert.throws(()=>play(first,0,'a2','a5'));
  for(const [i,[from,to]] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']].entries())play(first,i%2,from,to);
  assert.equal(first.view(0).winner,'p1');
  const again=table('chess',2);
  for(let cycle=0;cycle<2;cycle++)for(const [i,[from,to]] of [['g1','f3'],['g8','f6'],['f3','g1'],['f6','g8']].entries())play(again,i%2,from,to);
  assert.equal(again.view(0).game.draw,true);
  assert.equal(again.view(0).winner,null);
});
test('Parcheesi rolls on the server, skips departed seats, and never pays coins',()=>{
  const {id,store,view,act}=table('parcheesi',4);
  assert.equal(view(0).count,4);
  assert.throws(()=>act(1,{type:'roll'}));
  assert.throws(()=>act(0,{type:'token',token:3}));
  act(0,{type:'roll',die:99});
  const post=view(0).game.parcheesi;
  assert.ok(post.die===null||post.die>=1&&post.die<=6);
  act(2,{type:'leave'});
  const g=store.state.rooms[id].game;
  g.turn=g.parcheesi.turn=1;
  g.parcheesi.die=2;
  g.parcheesi.tokens[1][0]=0;
  act(1,{type:'token',token:0});
  assert.equal(view(3).game.turn,3);
  act(0,{type:'leave'});act(1,{type:'leave'});
  assert.equal(view(3).winner,'p3');
  assert.deepEqual(Object.values(store.state.users).map(u=>u.coins),[0,0,0,0,0]);
});

test('pool: legal black through the physics engine settles once without stakes',()=>{
  const {store,id,view,act}=table('pool',2);
  const pool=store.state.rooms[id].game.pool;
  Object.assign(pool,{breakShot:false,ballInHand:false,groups:['red','yellow']});
  for(const ball of pool.balls)ball.active=['cue','black'].includes(ball.id);
  Object.assign(pool.balls[0],{x:500,y:350});
  Object.assign(pool.balls.find(b=>b.color==='black'),{x:500,y:90});
  const shot={type:'strike',angle:-Math.PI/2,power:.5};
  act(0,shot);
  assert.equal(view(1).game.pool.notice,'black-win');
  assert.equal(view(1).winner,'p0');
  assert.equal(view(1).status,'finished');
  assert.throws(()=>act(0,shot));
  assert.equal(store.state.users.p0.coins,0);
});

test('pool shot clock awards a foul then closes an abandoned table without awarding a win',()=>{
  const {store,id,view}=table('pool',2);
  const s=store.state.rooms[id].game.pool;
  s.groups=['red','yellow'];s.breakShot=false;
  store.tick(view(0).deadline+1);
  const {game,status}=view(1);
  assert.equal(status,'playing');assert.equal(game.turn,1);assert.equal(game.pool.visits,2);
  assert.equal(game.pool.notice,'timeout');assert.equal(game.stroke,null);
  store.tick(view(1).deadline+1);
  assert.equal(view(0).status,'finished');assert.equal(view(0).winner,null);
});
