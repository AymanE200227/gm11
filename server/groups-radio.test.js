import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';
function setup() {
  let state;const persistence={load:()=>state,save:s=>state=s};const store=new StoreCore(persistence);
  for(const username of ['alice','bobby','carol'])store.auth({username,password:'test-password'},true);
  store.admins.add('alice');
  const call=(user,path,body)=>socialRoute(store,user,'/api/'+path,body?'POST':'GET',body || {});
  call('alice','friends',{user:'bobby'});call('bobby','friends/respond',{user:'alice',action:'accept'});
  return {store,call,persistence};
}
test('Groups require accepted friends, preserve membership and isolate messages, reads and deletion',()=>{
  const {store,call,persistence}=setup();
  assert.throws(()=>call('alice','groups',{name:'Room',members:['carol']}));
  assert.throws(()=>call('alice','groups',{name:'Room',members:['bobby','bobby']}));
  const {id}=call('alice','groups',{name:'Our group',members:['bobby']});
  assert.throws(()=>call('carol',`chat/${id}`));
  call('alice',`chat/${id}`,{text:'Hello friends'});
  assert.equal(call('bobby','direct-status').unread,1);
  assert.equal(call('carol','direct-status').unread,0);
  assert.equal(call('bobby',`chat/${id}`).group.name,'Our group');
  assert.throws(()=>call('bobby',`chat/${id}`,{type:'read',seq:900}));
  call('bobby',`chat/${id}`,{type:'read',seq:1});
  assert.equal(call('bobby','direct-status').unread,0);
  const message=call('alice',`chat/${id}`).messages[0];
  assert.throws(()=>call('bobby',`chat/${id}`,{type:'delete',messageId:message.id}));
  call('alice',`chat/${id}`,{type:'delete',messageId:message.id});
  assert.equal(new StoreCore(persistence).state.groups[id].chat[0].deleted,true);
  assert.throws(()=>call('bobby',`groups/${id}`,{action:'remove',user:'alice'}));
  call('alice',`groups/${id}`,{action:'leave'});
  assert.equal(call('bobby',`groups/${id}`).owner,'bobby');
  assert.throws(()=>call('alice',`chat/${id}`));
  call('bobby',`groups/${id}`,{action:'leave'});
  assert.equal(store.state.groups[id],undefined);
});
test('Private and group video signals require membership and current sessions; removal closes access',()=>{
  const {call}=setup();
  for(const kind of ['direct','groups']) {
    const {id}=call('alice',kind,kind==='direct'?{user:'bobby'}:{name:'Test video',members:['bobby']});
    assert.throws(()=>call('carol',`voice/${id}`,{type:'join'}));
    const alice=call('alice',`voice/${id}`,{type:'join'}),bob=call('bobby',`voice/${id}`,{type:'join'});
    call('alice',`voice/${id}`,{type:'signal',session:alice.session,to:'bobby',targetSession:bob.session,payload:{type:'offer',sdp:'test'}});
    assert.equal(call('bobby',`voice/${id}`,{type:'poll',session:bob.session}).signals.length,1);
    call('alice',`voice/${id}`,{type:'poll',session:alice.session,camera:true,muted:true});
    let peer=call('bobby',`voice/${id}`,{type:'poll',session:bob.session}).peers[0];
    assert.equal(peer.camera,true);assert.equal(peer.muted,true);
    call('alice',`voice/${id}`,{type:'poll',session:alice.session,camera:false,muted:false});
    peer=call('bobby',`voice/${id}`,{type:'poll',session:bob.session}).peers[0];
    assert.equal(peer.camera,false);assert.equal(peer.muted,false);
    call('alice',`voice/${id}`,{type:'poll',session:alice.session});
    assert.equal(call('bobby',`voice/${id}`,{type:'poll',session:bob.session}).peers[0].camera,null);
    assert.throws(()=>call('alice',`voice/${id}`,{type:'signal',session:alice.session,to:'bobby',targetSession:'old',payload:{type:'offer',sdp:'test'}}));
    if(kind==='groups') {
      call('alice',`groups/${id}`,{action:'remove',user:'bobby'});
      assert.throws(()=>call('bobby',`voice/${id}`,{type:'poll',session:bob.session}));
      assert.equal(call('alice',`voice/${id}`,{type:'poll',session:alice.session}).peers.length,0);
    }
  }
});
test('Group blocks hide content and radio defaults are admin-only, allowlisted, audited and durable',()=>{
  const {store,call,persistence}=setup();
  const {id}=call('alice','groups',{name:'Friends',members:['bobby']});
  call('alice',`chat/${id}`,{text:'private'});
  call('bobby','blocks',{user:'alice',block:true});
  assert.equal(call('bobby',`chat/${id}`).messages.length,0);
  assert.equal(call('bobby','direct-status').unread,0);
  assert.throws(()=>call('bobby','radio',{track:'tarot'}));
  assert.throws(()=>call('alice','radio',{track:'https://evil.test/audio.mp3'}));
  call('alice','radio',{track:'tarot'});
  assert.equal(call('bobby','radio').track,'tarot');
  assert.equal(store.state.audit.at(-1).action,'radio');
  assert.equal(new StoreCore(persistence).state.radio.track,'tarot');
});
