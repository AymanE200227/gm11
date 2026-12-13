import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {securityRoute} from './account-security.js';
import {moderationRoute} from './moderation.js';
import {randomUUID} from 'node:crypto';
test('Lab moves, seat selection and role changes survive GET and persistence reload',()=>{
  const {s,call,persistence}=setup();s.state.users.owner={id:'owner',name:'owner',coins:100,wins:0,losses:0,history:[]};
  const game=call('test-games',{kind:'tictactoe',mode:'one'}),path=`test-games/${game.id}`;
  call(path,{type:'play',action:{type:'play',cell:0}});
  assert.equal(call(path).game.board[0],0);
  call(path,{type:'seat',seat:1});
  assert.equal(call(path).selected,1);
  assert.equal(call(path).game.legalMoves.length,8);
  call(path,{type:'play',action:{type:'play',cell:1}});
  const restored=new StoreCore(persistence,{adminUsers:'owner'});
  assert.deepEqual(restored.state.testGames[0].game.board.slice(0,2),[0,1]);
  call(path,{type:'reset'});assert(call(path).game.board.every(c=>c===null));
  const ship=call('test-games',{kind:'among',mode:'many'}),shipPath=`test-games/${ship.id}`;
  call(shipPath,{type:'role',seat:4,role:'impostor'});
  assert.equal(call(shipPath).game.members[4].role,'impostor');
  assert.throws(()=>call(shipPath,{type:'role',seat:99,role:'crew'}));
  assert.equal(s.state.users.owner.coins,100);
});
const setup=()=>{let saved;const persistence={load:()=>saved,save:s=>saved=s};const s=new StoreCore(persistence,{adminUsers:'owner',ownerSetup:JSON.stringify({token:'private-owner-token',expires:Date.now()+60000})});const call=(path,body,id='owner')=>moderationRoute(s,id,new URL('http://local/api/admin/'+path),body?'POST':'GET',body);return {s,call,persistence};};
test('Owner activation is secret-protected, atomic, expiring, durable and single-use',()=>{
  const {s,persistence}=setup();assert.throws(()=>securityRoute(s,'/api/owner-setup',{key:'wrong',password:'a-long-test-password'}));
  assert.throws(()=>securityRoute(s,'/api/owner-setup',{key:'private-owner-token',password:'short'}));assert(!s.state.usedOwnerSetup);
  securityRoute(s,'/api/owner-setup',{key:'private-owner-token',password:'a-long-test-password'});
  assert(s.auth({username:'owner',password:'a-long-test-password'},false).user.isAdmin);
  const restored=new StoreCore(persistence,{adminUsers:'owner',ownerSetup:s.ownerSetup});assert.throws(()=>securityRoute(restored,'/api/owner-setup',{key:'private-owner-token',password:'another-long-password'}));
  restored.ownerSetup=JSON.stringify({token:'expired-token',expires:Date.now()-1});assert.throws(()=>securityRoute(restored,'/api/owner-setup',{key:'expired-token',password:'another-long-password'}));
});
function players(s){for(const username of ['alice','bob','carl','dave'])s.auth({username,password:'original-password'},true);}
test('Coin adjustments are bounded, optimistic, audited and not replayable',()=>{
  const {s,call}=setup();players(s);const body={user:'alice',action:'coins',delta:50,expectedCoins:100,reason:'Award prize'};
  assert.throws(()=>call('users',body,'bob'));call('users',body);assert.equal(s.state.users.alice.coins,150);assert.throws(()=>call('users',body));
  assert.throws(()=>call('users',{...body,expectedCoins:150,delta:-151}));assert.equal(s.state.users.alice.coins,150);assert.match(s.state.audit[0].reason,/100 -> 150/);
});
test('Password reset revokes sessions, never returns hashes, expires and can only be consumed once',()=>{
  const {s,call}=setup();players(s);const session=s.auth({username:'alice',password:'original-password'},false);
  const result=call('users',{user:'alice',action:'resetPassword',reason:'Verified support request'});assert(!result.user.hash);assert.throws(()=>s.user(session.token));
  assert(!JSON.stringify(s.state.audit).includes(result.reset.key));assert.throws(()=>securityRoute(s,'/api/password-reset',{username:'alice',key:'bad',password:'new-long-password'}));
  securityRoute(s,'/api/password-reset',{username:'alice',key:result.reset.key,password:'new-long-password'});
  assert.throws(()=>s.auth({username:'alice',password:'original-password'},false));assert(s.auth({username:'alice',password:'new-long-password'},false).token);
  assert.throws(()=>securityRoute(s,'/api/password-reset',{username:'alice',key:result.reset.key,password:'other-long-password'}));
});
test('Photo removal and avatar awards use validated presets',()=>{
  const {s,call}=setup();players(s);s.state.users.alice.avatar='photo';call('users',{user:'alice',action:'removePhoto',reason:'Inappropriate photo'});assert.equal(s.state.users.alice.avatar,'');
  s.state.users.alice.equipped={portrait:'avatar-fez'};
  call('users',{user:'alice',action:'avatar',avatarIcon:'Crown',avatarColor:'gold',reason:'Tournament award'});assert.equal(s.publicUser(s.state.users.alice).avatarIcon,'Crown');assert.equal(s.state.users.alice.equipped.portrait,undefined);
  assert.throws(()=>call('users',{user:'alice',action:'avatar',avatarIcon:'<script>',avatarColor:'gold',reason:'Invalid test'}));
});
test('Achievement badges use game thresholds and admin grants/removals are audited',()=>{
  const {s,call}=setup();players(s);
  Object.assign(s.state.users.alice,{wins:60,losses:40});
  Object.assign(s.state.users.bob,{wins:176,losses:74});
  Object.assign(s.state.users.carl,{wins:175,losses:75});
  assert.equal(s.publicUser(s.state.users.alice).badge,'silver');
  assert.equal(s.publicUser(s.state.users.bob).badge,'gold');
  assert.equal(s.publicUser(s.state.users.carl).badge,'silver');
  s.state.users.alice.equipped={frame:'frame-jade',portrait:'avatar-fez'};
  call('users',{user:'alice',action:'badge',badge:'gold',reason:'Tournament gift'});
  assert.equal(s.state.users.alice.equipped.frame,undefined);assert.equal(s.state.users.alice.equipped.portrait,'avatar-fez');
  assert.equal(s.publicUser(s.state.users.alice).badge,'gold');
  assert.equal(s.publicUser(s.state.users.alice).badgeSource,'admin');
  call('users',{user:'alice',action:'badge',badge:'none',reason:'Badge removed by moderation'});
  assert.equal(s.publicUser(s.state.users.alice).badge,'');
  assert.throws(()=>call('users',{user:'alice',action:'badge',badge:'platinum',reason:'Invalid badge'}));
});
test('Spectator projection hides hands and roles, cannot act or watch while playing; kicks settle once',()=>{
  const {s,call}=setup();players(s);const code=s.create('alice',{kind:'carta',capacity:2}).id;s.join('bob',code);
  const view=call('spectate?room='+code);assert(!view.game.hands);assert(!view.game.deck);assert.equal(view.game.counts.length,2);
  assert.throws(()=>call('spectate?room='+code,undefined,'alice'));assert.throws(()=>s.action('owner',code,{type:'leave',version:0}));
  call('games',{action:'kick',room:code,user:'alice',reason:'Disruptive play'});assert.equal(s.state.users.bob.coins,110);call('games',{action:'kick',room:code,user:'alice',reason:'Repeat request'});assert.equal(s.state.users.bob.coins,110);assert.throws(()=>s.join('alice',code));
  const ship=s.create('carl',{kind:'among',capacity:4}).id;s.join('dave',ship);s.join('alice',ship);s.join('bob',ship);s.action('carl',ship,{type:'start'});
  const observed=call('spectate?room='+ship);assert(!JSON.stringify(observed).includes('impostor'));assert(!observed.game.members[0].tasks);
});
test('Game suspension forfeits play, blocks new rooms and still permits support and login',()=>{
  const {s,call}=setup();players(s);const code=s.create('alice',{kind:'tictactoe',capacity:2}).id;s.join('bob',code);
  call('users',{user:'alice',action:'gameBan',duration:3600000,reason:'Game cheating'});assert.equal(s.state.users.bob.coins,110);assert.throws(()=>s.create('alice',{kind:'tictactoe',capacity:2}));
  assert(s.auth({username:'alice',password:'original-password'},false).token);
  assert(moderationRoute(s,'alice',new URL('http://local/api/support'),'POST',{subject:'Appeal suspension',text:'Please review this decision'}).id);
  call('users',{user:'alice',action:'gameUnban',reason:'Appeal accepted'});assert(s.create('alice',{kind:'tictactoe',capacity:2}).id);
});
test('Admin audio route returns media for global and reported-table messages, not deleted audio',()=>{
  const key=randomUUID();let saved;const persistence={load:()=>saved,save:v=>{saved=v;},loadMedia:id=>id===key?{data:'T2dnUw',mime:'audio/ogg',duration:1}:null};const s=new StoreCore(persistence,{adminUsers:'owner'});s.state.users.owner={id:'owner',name:'owner',coins:100,wins:0,losses:0,points:0,history:[]};s.state.users.alice={id:'alice',name:'alice',coins:100,wins:0,losses:0,points:0,history:[]};
  s.state.chat=[{id:key,user:'alice',audio:{mime:'audio/ogg',duration:1},at:Date.now()}];
  const global=moderationRoute(s,'owner',new URL(`http://local/api/admin/audio/global/${key}`),'GET',{});assert.equal(global.mime,'audio/ogg');assert.equal(global.data,'T2dnUw');
  const room=s.create('alice',{kind:'among',capacity:4}).id;s.state.rooms[room].chat=[{id:key,user:'alice',audio:{mime:'audio/ogg',duration:1},at:Date.now()}];assert.throws(()=>moderationRoute(s,'owner',new URL(`http://local/api/admin/audio/${room}/${key}`),'GET',{}));s.state.reports=[{id:randomUUID(),scope:room,status:'open'}];assert.equal(moderationRoute(s,'owner',new URL(`http://local/api/admin/audio/${room}/${key}`),'GET',{}).data,'T2dnUw');s.state.rooms[room].chat[0].deleted=true;assert.throws(()=>moderationRoute(s,'owner',new URL(`http://local/api/admin/audio/${room}/${key}`),'GET',{}));
});
test('Admin test lab creates bot seats without fees, supports 1v1/2v2/many and switches Among roles',()=>{
  const {s,call}=setup();s.state.users.owner={id:'owner',name:'owner',coins:100,wins:0,losses:0,points:0,history:[]};const one=call('test-games',{kind:'tictactoe',mode:'one'});assert.equal(one.players.length,2);assert.equal(s.state.users.owner.coins,100);
  const two=call('test-games',{kind:'carta',mode:'two'});assert.equal(two.players.length,4);assert.equal(two.mode,'two');
  const many=call('test-games',{kind:'among',mode:'many'});assert.equal(many.players.length,8);const changed=call(`test-games/${many.id}`,{type:'role',seat:4,role:'impostor'});assert.equal(changed.game.members[4].role,'impostor');const selected=call(`test-games/${many.id}`,{type:'seat',seat:4});assert.equal(selected.selected,4);call(`test-games/${many.id}`,{type:'reset'});assert.equal(s.state.users.owner.coins,100);assert.throws(()=>call('test-games',{kind:'dama',mode:'two'}));
});
