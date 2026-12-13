import test from 'node:test';
import assert from 'node:assert/strict';
import { StoreCore } from './store-core.js';
import { moderationRoute } from './moderation.js';
import { socialRoute } from './social.js';

function setup() {
  let saved;const persistence={load:()=>saved,save:v=>{saved=v;},saveMedia:()=>{},loadMedia:()=>({data:'private'})};
  const store=new StoreCore(persistence),sessions={};
  for(const username of ['owner','alice','bob','eve'])sessions[username]=store.auth({username,password:'testing-private-44'},true);
  store.admins.add('owner');
  const call=(id,path,body)=>moderationRoute(store,id,new URL('http://local/api'+path),body?'POST':'GET',body);
  const chat=(id,path,body)=>socialRoute(store,id,'/api'+path,body?'POST':'GET',body||{});
  return {store,sessions,persistence,call,chat};
}
test('Admin endpoints deny ordinary users; immutable login IDs grant access, never profile names',()=>{
  const {store:s,call,chat}=setup();
  assert.throws(()=>call('alice','/admin/users'),/صلاحية/);
  assert.throws(()=>call('alice','/admin/users',{user:'bob',action:'ban',duration:0,reason:'test'}),/صلاحية/);
  chat('alice','/profile',{name:'owner',isAdmin:true});assert(!s.publicUser(s.state.users.alice).isAdmin);
  assert(s.publicUser(s.state.users.owner).isAdmin);
  const users=call('owner','/admin/users').items;assert(!('hash' in users[0]));assert(!('salt' in users[0]));assert(!('sessions' in users[0]));
  assert.throws(()=>call('owner','/admin/users',{user:'owner',action:'ban',duration:0,reason:'test'}));
  assert.throws(()=>call('owner','/admin/users',{user:'__proto__',action:'ban',duration:0,reason:'test'}));
  assert.equal({}.ban,undefined);
  const empty=new StoreCore({load:()=>null,save:()=>{}},{adminUsers:'reservedadmin'});
  assert.throws(()=>empty.auth({username:'reservedadmin',password:'test-password'},true),/محجوز/);
});
test('Ban revokes sessions, forfeits active matches once, unban requires new login',()=>{
  const {store:s,call,sessions,persistence}=setup();
  const code=s.create('alice',{kind:'tictactoe',capacity:2}).id;s.join('bob',code);
  call('owner','/admin/users',{user:'alice',action:'ban',duration:86400000,reason:'Repeated abuse'});
  assert.throws(()=>s.user(sessions.alice.token));
  assert.throws(()=>s.auth({username:'alice',password:'testing-private-44'},false),/محظور/);
  assert.equal(s.state.rooms[code].status,'finished');assert.equal(s.state.users.bob.coins,110);
  call('owner','/admin/users',{user:'alice',action:'ban',duration:0,reason:'Confirmed abuse'});assert.equal(s.state.users.bob.coins,110);
  call('owner','/admin/users',{user:'alice',action:'unban',reason:'Appeal accepted'});
  assert(s.auth({username:'alice',password:'testing-private-44'},false).token);
  assert.throws(()=>s.user(sessions.alice.token));
  const restored=new StoreCore(persistence,{adminUsers:'owner'});assert.equal(restored.state.audit.length,3);
});
test('Ban transfers waiting hosts; temporary restrictions expire; mute blocks text, typing, voice',()=>{
  const {store:s,call,chat}=setup();
  const code=s.create('alice',{kind:'among',capacity:10}).id;s.join('bob',code);
  call('owner','/admin/users',{user:'alice',action:'ban',duration:3600000,reason:'Test moderation'});
  assert.equal(s.state.rooms[code].players[0],'bob');assert.equal(s.state.users.alice.coins,100);
  s.state.users.alice.ban.until=Date.now()-1;assert.equal(s.restricted('alice','ban'),null);
  call('owner','/admin/users',{user:'bob',action:'mute',duration:3600000,reason:'Flooding chat'});
  assert.throws(()=>chat('bob','/chat/global',{text:'hello'}));
  assert.throws(()=>chat('bob','/chat/global',{type:'typing',active:true}));
  assert.throws(()=>chat('bob',`/voice/${code}`,{type:'join'}));
  assert(call('bob','/support',{subject:'Appeal mute',text:'Please review my mute'}).id);
  call('owner','/admin/users',{user:'bob',action:'unmute',reason:'Warning given'});chat('bob','/chat/global',{text:'hello'});
});
test('Reports snapshot real evidence, deduplicate, enforce private membership, and stay admin-only',()=>{
  const {store:s,call,chat}=setup();chat('alice','/chat/global',{text:'message evidence'});
  const m=chat('bob','/chat/global').messages[0];
  const report={scope:'global',messageId:m.id,user:'eve',reason:'abuse',detail:'please review'};
  const first=call('bob','/reports',report),second=call('bob','/reports',report);assert.equal(first.id,second.id);
  const saved=call('owner','/admin/reports').items[0];assert.equal(saved.user,'alice');assert.equal(saved.evidence.text,'message evidence');
  assert.throws(()=>call('eve','/admin/reports'));
  const code=s.create('alice',{kind:'among',capacity:10}).id;
  assert.throws(()=>call('eve','/reports',{scope:code,user:'alice',reason:'cheating'}));
  assert.throws(()=>call('owner',`/admin/chat?scope=${code}`));
  call('owner','/admin/reports',{id:first.id,status:'resolved',note:'Reviewed with warning'});
  assert.equal(call('owner','/admin/reports').total,0);assert.equal(call('owner','/admin/reports?status=all').total,1);
  assert.equal(s.state.audit.at(-1).action,'report-resolved');
});
test('Moderated audio loses retrieval permission; message deletion is idempotent',()=>{
  const {store:s,call,chat}=setup();
  const bytes=Buffer.alloc(64);bytes.write('1a45dfa3',0,'hex');
  chat('alice','/chat/global',{audio:{mime:'audio/webm',duration:1,data:bytes.toString('base64')}});
  const m=chat('bob','/chat/global').messages[0];
  call('owner','/admin/chat',{scope:'global',messageId:m.id,reason:'Reported audio'});
  const deleted=chat('bob','/chat/global').messages[0];assert(deleted.deleted);assert(!deleted.audio);
  assert.throws(()=>chat('bob',`/chat/global/audio/${m.id}`));
  const n=s.state.audit.length;call('owner','/admin/chat',{scope:'global',messageId:m.id,reason:'Reported audio'});assert.equal(s.state.audit.length,n);
});
test('Support tickets are private; owner/admin replies and closure persist',()=>{
  const {store:s,call,persistence}=setup();
  const ticket=call('alice','/support',{subject:'My account',text:'Please help with my account'});
  assert.equal(call('bob','/support').tickets.length,0);
  assert.throws(()=>call('bob','/support',{id:ticket.id,text:'Trying to read another ticket'}));
  assert.throws(()=>call('bob','/admin/tickets'));
  call('owner','/admin/tickets',{id:ticket.id,text:'We are checking your account',status:'answered'});
  const visible=call('alice','/support').tickets[0];assert.equal(visible.messages[1].admin,true);assert(!('by' in visible.messages[1]));
  s.state.users.alice.lastSupport=0;call('alice','/support',{id:ticket.id,text:'Thanks for the reply'});
  call('owner','/admin/tickets',{id:ticket.id,text:'Solved, thank you',status:'closed'});
  s.state.users.alice.lastSupport=0;assert.throws(()=>call('alice','/support',{id:ticket.id,text:'After closed'}),/تسد/);
  const restored=new StoreCore(persistence,{adminUsers:'owner'});assert.equal(restored.state.tickets[0].messages.length,4);
});
