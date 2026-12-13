import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';

function setup() {
  let saved;const persistence={load:()=>saved,save:v=>{saved=v;}};
  const store=new StoreCore(persistence);
  for(const username of ['alice','bobby','carol'])store.auth({username,password:'test-password'},true);
  const call=(user,path,body)=>socialRoute(store,user,'/api/'+path,body?'POST':'GET',body || {});
  return {store,call,persistence};
}
test('Profile likes are unique, reversible, private and block-aware',()=>{
  const {store,call,persistence}=setup();
  const like={user:'bobby',liked:true};
  assert.equal(call('alice','profiles/like',like).likes,1);
  assert.equal(call('alice','profiles/like',like).likes,1);
  assert.equal(store.state.users.bobby.activity.length,1);
  assert.equal(call('bobby','news').items.filter(n=>n.kind==='likes').length,1);
  const found=call('alice','profiles/search',{query:'bo'}).profiles[0];
  assert.equal(found.likes,1);assert.equal(found.liked,true);assert.equal(found.likedBy,undefined);
  assert.equal(new StoreCore(persistence).home('bobby').user.likes,1);
  assert.equal(call('alice','profiles/like',{...like,liked:false}).likes,0);
  assert.throws(()=>call('alice','profiles/like',{user:'alice',liked:true}));
  assert.throws(()=>call('alice','profiles/like',{user:'__proto__',liked:true}));
  store.state.users.bobby.blocked=['alice'];
  assert.throws(()=>call('alice','profiles/like',like));
});
test('Gem gifts debit once, never transfer cash, and record private real activity',()=>{
  const {store,call,persistence}=setup();
  store.state.users.alice.wins=10;
  const body={user:'bobby',gift:'crown',requestId:randomUUID()};
  assert.equal(call('alice','gifts',body).gems,25);
  assert.equal(call('alice','gifts',body).duplicate,true);
  assert.equal(call('alice','gifts').gems,25);
  assert.equal(store.state.users.bobby.giftCount,1);
  assert.equal(store.state.users.alice.coins,100);assert.equal(store.state.users.bobby.coins,100);
  assert.equal(call('bobby','gifts').gems,0);
  assert.throws(()=>call('alice','gifts',{...body,user:'carol'}));
  assert.throws(()=>call('alice','gifts',{...body,gift:'royal',requestId:randomUUID()}));
  assert.throws(()=>call('alice','gifts',{...body,gift:'avatar-blacian',requestId:randomUUID()}));
  assert.equal(call('bobby','news').items.filter(n=>n.kind==='gifts').length,1);
  assert.equal(call('carol','news').items.filter(n=>n.kind==='gifts').length,0);
  assert.equal(new StoreCore(persistence).home('bobby').user.giftsReceived,1);
});
test('Gifts enforce bans, mutes and blocks without spending gems',()=>{
  const {store,call}=setup();store.state.users.alice.wins=20;
  const body=()=>({user:'bobby',gift:'spark',requestId:randomUUID()});
  store.state.users.bobby.blocked=['alice'];assert.throws(()=>call('alice','gifts',body()));
  store.state.users.bobby.blocked=[];store.state.users.alice.mute={until:0};assert.throws(()=>call('alice','gifts',body()));
  delete store.state.users.alice.mute;store.state.users.bobby.ban={until:0};assert.throws(()=>call('alice','gifts',body()));
  assert.equal(call('alice','gifts').gems,100);
});
