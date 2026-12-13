import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';
test('Profile discovery returns only public fields, honors blocks/bans, and validates search',()=>{
 const s=new StoreCore({load:()=>null,save:()=>{}});for(const username of ['alice','bobby','carol'])s.auth({username,password:'testing-password'},true);
 const call=(path,body)=>socialRoute(s,'alice','/api/'+path,body?'POST':'GET',body || {});
 assert.throws(()=>call('profiles/search',{query:'a'}));const u=call('profiles/search',{query:'BO'}).profiles[0];assert.equal(u.id,'bobby');for(const key of ['coins','hash','salt','history','wallet','blocked'])assert.equal(u[key],undefined);
 s.state.users.bobby.blocked=['alice'];assert.equal(call('profiles/search',{query:'bo'}).profiles.length,0);
 s.state.users.carol.ban={until:0};assert.equal(call('profiles/search',{query:'car'}).profiles.length,0);
});
test('Rankings are deterministic from real points then wins and exclude unplayed accounts',()=>{
 const s=new StoreCore({load:()=>null,save:()=>{}});for(const username of ['alice','bobby','carol'])s.auth({username,password:'testing-password'},true);
 Object.assign(s.state.users.alice,{points:30,wins:2});Object.assign(s.state.users.bobby,{points:30,wins:3});
 const rows=socialRoute(s,'alice','/api/rankings','GET',{}).profiles;assert.deepEqual(rows.map(u=>u.id),['bobby','alice']);assert.deepEqual(rows.map(u=>u.rank),[1,2]);
});
