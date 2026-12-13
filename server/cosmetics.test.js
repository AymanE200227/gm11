import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';

function fixture() {
  let saved;
  const persistence={load:()=>saved,save:value=>{saved=value;}};
  const store=new StoreCore(persistence);
  for(const username of ['alice','bobby'])store.auth({username,password:'test-password'},true);
  const call=(user,path,body)=>socialRoute(store,user,'/api/'+path,body?'POST':'GET',body || {});
  return {store,call,persistence};
}
test('Legacy decks and tables remain owned, independent equipment persists without changing a match',()=>{
  const {store,call,persistence}=fixture();
  const p=call('alice','collection');
  for(const id of ['deck-classic','deck-antique','deck-emerald','table-heritage','table-emerald'])assert(p.owned.includes(id));
  const {id}=store.create('alice',{kind:'ronda',capacity:2});store.join('bobby',id);
  const game=structuredClone(store.state.rooms[id].game),coins=store.state.users.alice.coins;
  for(const item of ['deck-classic','deck-antique','deck-emerald','table-heritage'])call('alice','collection',{item});
  call('alice','cosmetic-settings',{quality:'low',finish:'foil',motion:false});
  assert.deepEqual(store.state.rooms[id].game,game);assert.equal(store.state.users.alice.coins,coins);
  const restored=new StoreCore(persistence).home('alice').user;
  assert.equal(restored.progression.equipped.deck,'deck-emerald');assert.equal(restored.progression.equipped.table,'table-heritage');
  assert.deepEqual(restored.cosmeticSettings,{quality:'low',finish:'foil',motion:false});
});
test('Premium cosmetics require ownership, debit once, reject forged prices and survive reload',()=>{
  const {store,call,persistence}=fixture();store.state.users.alice.gemCredits=100;
  assert.throws(()=>call('alice','collection',{item:'deck-royal'}));
  call('alice','collection/buy',{item:'deck-royal',price:0});
  assert.equal(call('alice','collection').gems,75);
  assert.throws(()=>call('alice','collection/buy',{item:'deck-royal'}));
  assert.equal(call('alice','collection').gems,75);
  call('alice','collection/buy',{item:'table-amethyst'});
  call('alice','collection',{item:'deck-royal'});call('alice','collection',{item:'table-amethyst'});
  const restored=new StoreCore(persistence).home('alice').user;
  assert.equal(restored.progression.gems,45);assert.equal(restored.progression.equipped.deck,'deck-royal');
  assert.equal(restored.progression.equipped.table,'table-amethyst');
  assert.equal(store.state.users.alice.gemLedger.length,2);
  assert.throws(()=>call('bobby','collection/buy',{item:'table-amethyst'}));
  assert.throws(()=>call('bobby','collection',{item:'table-amethyst'}));
  assert.throws(()=>call('alice','collection',{item:'../../evil'}));
});
test('Cosmetic settings reject arbitrary rendering parameters and preserve defaults for old accounts',()=>{
  const {store,call}=fixture();
  assert.deepEqual(store.home('alice').user.cosmeticSettings,{quality:'auto',finish:'soft',motion:true});
  for(const body of [{quality:'ultra',finish:'soft',motion:true},{quality:'auto',finish:'url(evil)',motion:true},{quality:'auto',finish:'soft',motion:'true'}])assert.throws(()=>call('alice','cosmetic-settings',body));
  assert.equal(store.state.users.alice.cosmeticSettings,undefined);
});
