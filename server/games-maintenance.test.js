import test from 'node:test';
import assert from 'node:assert/strict';
import {StoreCore} from './store-core.js';
import {gameSettingsRoute} from './game-settings.js';

test('maintenance is admin-only and blocks new rooms and joins without charging players',()=>{
  let saved;
  const persistence={load:()=>saved,save:value=>{saved=value;}};
  const store=new StoreCore(persistence,{adminUsers:'owner'});
  for(const id of ['alice','bobby'])store.auth({username:id,password:'game-test-password'},true);
  const settings=(actor,method,body)=>gameSettingsRoute(store,actor,'/api/game-settings',method,body);
  const waiting=store.create('alice',{kind:'dama',capacity:2});
  assert.throws(()=>settings('bobby','POST',{gamesMaintenance:true}));
  assert.deepEqual(settings('owner','POST',{gamesMaintenance:true}),{gamesMaintenance:true});
  assert.throws(()=>store.create('bobby',{kind:'dama',capacity:2}),/للصيانة/);
  assert.throws(()=>store.join('bobby',waiting.id),/للصيانة/);
  assert.equal(store.state.users.bobby.coins,100);
  assert.equal(new StoreCore(persistence).state.gameSettings.gamesMaintenance,true);
  settings('owner','POST',{gamesMaintenance:false});
  assert.equal(store.join('bobby',waiting.id).id,waiting.id);
});
