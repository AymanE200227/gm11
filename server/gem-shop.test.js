import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';
import {gemPacks} from './gem-shop.js';

function setup(){
  let saved;const persistence={load:()=>saved,save:value=>{saved=value;}};
  const store=new StoreCore(persistence);
  for(const username of ['alice','bobby','carol'])store.auth({username,password:'test-password'},true);
  const call=(user,path,body)=>socialRoute(store,user,'/api/'+path,body?'POST':'GET',body || {});
  return {store,call,persistence};
}
test('Gem packs use exact server prices, preserve coins and persist idempotent exchange receipts',()=>{
  const {store,call,persistence}=setup();
  assert.deepEqual(gemPacks.map(p=>[p.gems,p.coins]),[[10,25],[20,40],[50,75],[100,160]]);
  store.state.users.alice.coins=500;
  for(const pack of gemPacks){
    const coins=store.state.users.alice.coins,gems=call('alice','gem-shop').gems;
    const body={pack:pack.id,requestId:randomUUID(),coins:0,gems:99999};
    const result=call('alice','gem-shop',body);
    assert.equal(result.coins,coins-pack.coins);assert.equal(result.gems,gems+pack.gems);
    assert.equal(call('alice','gem-shop',body).duplicate,true);
    assert.throws(()=>call('alice','gem-shop',{...body,pack:'changed'}));
  }
  assert.equal(store.state.users.alice.gemLedger.length,4);
  assert.equal(store.state.users.alice.wallet.at(-1).type,'gem-exchange');
  const reloaded=new StoreCore(persistence);
  assert.equal(reloaded.home('alice').user.progression.gems,180);
  assert.throws(()=>call('bobby','gem-shop',{pack:'g100',requestId:randomUUID()}));
  assert.equal(store.state.users.bobby.coins,100);
});
test('Gem transfers are atomic, bounded to 100 per rolling 24h across recipients and reloads',()=>{
  const {store,call,persistence}=setup();store.state.users.alice.gemCredits=300;
  const first={user:'bobby',amount:70,requestId:randomUUID()};
  assert.equal(call('alice','gems/transfer',first).remaining,30);
  assert.equal(call('alice','gems/transfer',first).duplicate,true);
  assert.equal(call('bobby','gem-shop').gems,70);
  assert.equal(store.state.chat.length,1);assert.equal(store.state.chat[0].gemGift.amount,70);
  assert.throws(()=>call('alice','gems/transfer',{user:'carol',amount:31,requestId:randomUUID()}));
  assert.equal(call('carol','gem-shop').gems,0);
  call('alice','gems/transfer',{user:'carol',amount:30,requestId:randomUUID()});
  const reloaded=new StoreCore(persistence);
  assert.equal(socialRoute(reloaded,'alice','/api/gem-shop','GET',{}).remaining,0);
  assert.throws(()=>socialRoute(reloaded,'alice','/api/gems/transfer','POST',{user:'bobby',amount:1,requestId:randomUUID()}));
  store.state.users.alice.gemTransfers[0].at=Date.now()-86400001;
  assert.equal(call('alice','gem-shop').remaining,70);
  assert.equal(store.state.users.bobby.gemLedger.at(-1).type,'received');
});
test('Gem transfers reject forged, fractional, self, blocked and muted requests without debiting',()=>{
  const {store,call}=setup();store.state.users.alice.gemCredits=100;
  for(const amount of [-1,0,1.5,'5',101,NaN,Infinity])assert.throws(()=>call('alice','gems/transfer',{user:'bobby',amount,requestId:randomUUID()}));
  for(const user of ['alice','__proto__','missing'])assert.throws(()=>call('alice','gems/transfer',{user,amount:1,requestId:randomUUID()}));
  store.state.users.bobby.blocked=['alice'];assert.throws(()=>call('alice','gems/transfer',{user:'bobby',amount:10,requestId:randomUUID()}));
  store.state.users.alice.mute={until:Date.now()+10000};assert.throws(()=>call('alice','gems/transfer',{user:'carol',amount:10,requestId:randomUUID()}));
  assert.equal(call('alice','gem-shop').gems,100);assert.equal(store.state.chat,undefined);
});
test('Friend requests require recipient consent and respect blocks, cancellation, and persistence',()=>{
  const {store,call,persistence}=setup();
  call('alice','friends',{user:'bobby'});call('alice','friends',{user:'bobby'});
  assert.equal(call('bobby','friends').profiles[0].relationship,'incoming');
  assert.throws(()=>call('alice','friends/respond',{user:'bobby',action:'accept'}));
  call('bobby','friends/respond',{user:'alice',action:'accept'});
  assert.equal(call('alice','profiles/bobby').profile.relationship,'friend');
  assert.equal(new StoreCore(persistence).state.users.bobby.friendLinks.alice.status,'friend');
  call('alice','friends/respond',{user:'bobby',action:'remove'});
  assert.throws(()=>call('alice','friends',{user:'bobby'}));
  call('alice','friends',{user:'carol'});call('alice','friends/respond',{user:'carol',action:'cancel'});
  assert.equal(call('carol','friends').profiles.length,0);
  store.state.users.carol.blocked=['alice'];assert.throws(()=>call('alice','profiles/carol'));assert.throws(()=>call('alice','friends',{user:'carol'}));
});
test('Personal activity notifications are scoped, block filtered and marked read without touching chats',()=>{
  const {store,call}=setup();
  call('alice','friends',{user:'bobby'});
  const status=call('bobby','direct-status');assert.equal(status.activityUnread,1);assert.equal(status.unread,0);
  assert.equal(call('carol','direct-status').activityUnread,0);
  call('bobby','news/read',{at:status.activityLatest});assert.equal(call('bobby','direct-status').activityUnread,0);
  assert.throws(()=>call('bobby','news/read',{at:'all'}));
  store.state.users.bobby.activityReadAt=0;store.state.users.bobby.blocked=['alice'];
  assert.equal(call('bobby','direct-status').activityUnread,0);
});
test('Table invitations only expose your waiting table to the recipient, and normal join rules apply',()=>{
  const {store,call}=setup();
  assert.throws(()=>call('alice','invitations/game',{user:'bobby'}));
  const {id}=store.create('alice',{kind:'carta',capacity:2,private:true});
  call('alice','invitations/game',{user:'bobby',room:'000000'});
  const invite=call('bobby','news').items.find(e=>e.kind==='invitations');
  assert.equal(invite.room,id);assert(invite.expires>Date.now());
  assert(!call('carol','news').items.some(e=>e.kind==='invitations'));
  assert.throws(()=>call('alice','invitations/game',{user:'bobby'}));
  store.state.users.bobby.coins=0;assert.throws(()=>store.join('bobby',id));
  store.state.users.bobby.coins=100;store.join('bobby',id);
  assert.throws(()=>call('alice','invitations/game',{user:'carol'}));
});
test('Blacian keeps independent portrait and frame, first-login and each-message effects are server controlled',()=>{
  const {store,call}=setup();
  store.state.users.alice.gifts=['avatar-blacian','frame-blacian'];
  call('alice','collection',{item:'avatar-blacian'});call('alice','collection',{item:'frame-blacian'});
  call('alice','chat/global',{text:'first'});
  const first=store.state.chat.at(-1).effectKey;assert(first);
  store.state.users.alice.lastChat=0;call('alice','chat/global',{text:'second'});assert.equal(store.state.chat.at(-1).effect,undefined);
  call('alice','profile',{blacianVoice:'each',avatarIcon:'UserRound',name:'Alice'});
  assert.equal(store.home('alice').user.progression.equipped.portrait,'avatar-blacian');
  store.state.users.alice.lastChat=0;call('alice','chat/global',{text:'third'});const repeated=store.state.chat.at(-1).effectKey;assert.notEqual(repeated,first);
  store.state.users.alice.lastChat=0;call('alice','chat/global',{text:'fourth'});assert.notEqual(store.state.chat.at(-1).effectKey,repeated);
  assert.throws(()=>call('bobby','profile',{blacianVoice:'each'}));
  call('alice','collection',{item:'frame-blacian',remove:true});assert.equal(store.home('alice').user.progression.equipped.portrait,'avatar-blacian');
  call('alice','profile',{blacianVoice:'first'});store.auth({username:'alice',password:'test-password'},false);
  store.state.users.alice.lastChat=0;call('alice','chat/global',{text:'fresh login'});assert.notEqual(store.state.chat.at(-1).effectKey,first);
});
