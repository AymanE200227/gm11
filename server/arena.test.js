import test from 'node:test';
import assert from 'node:assert/strict';
import {createArena,advanceArena,arenaInput,arenaWeapons} from '../web/arena-simulation.js';
import {StoreCore} from './store-core.js';
import {gameSettingsRoute} from './game-settings.js';
import {medinaAnimations} from '../web/medina-animation-catalog.js';
function game(){const g=createArena(0);g.startedAt=0;advanceArena(g,0);g.members[0].x=-.5;g.members[1].x=.5;return g;}
test('Arena fixed-step motion and jump are invariant at 30/60/144 Hz',()=>{
  const results=[];for(const hz of [30,60,144]){const g=game();arenaInput(g,0,'left',1,0);arenaInput(g,0,'jump',2,0);for(let t=0;t<500;t+=1000/hz)advanceArena(g,t);advanceArena(g,500);results.push(g.members[0]);}assert.deepEqual(results[0],results[1]);assert.deepEqual(results[1],results[2]);
});

test('Medina animation defaults are role-validated and persisted by admins',()=>{
  let saved;
  const persistence={load:()=>saved,save:value=>saved=value};
  const store=new StoreCore(persistence,{adminUsers:'owner'});
  store.auth({username:'alice',password:'password123'},true);
  const path='/api/game-settings';
  assert.equal(store.home('alice').user.medinaAnimations.gait,'MedinaSprint');
  gameSettingsRoute(store,'owner',path,'POST',{practiceBots:false});
  const selection=medinaAnimations({idle:'HumanSpIdle4',jump:'HumanSpBigJump',gait:'HumanSpGoofyRunning',stumble:'procedural'});
  assert.throws(()=>gameSettingsRoute(store,'alice',path,'POST',{medinaAnimations:selection}));
  for(const invalid of [{...selection,gait:'HumanSpDying'},{...selection,idle:'constructor'},{...selection,extra:true},{}]){
    assert.throws(()=>gameSettingsRoute(store,'owner',path,'POST',{medinaAnimations:invalid}));
  }
  gameSettingsRoute(store,'owner',path,'POST',{medinaAnimations:selection});
  const reloaded=new StoreCore(persistence);
  assert.deepEqual(reloaded.home('alice').user.medinaAnimations,selection);
  assert.equal(reloaded.home('alice').user.practiceBots,false);
  assert.deepEqual(gameSettingsRoute(reloaded,'alice',path,'GET',{}).medinaAnimations,selection);
  assert.equal(reloaded.state.audit.at(-1).action,'medina-animations');
});
test('Arena validates inputs, attack windup/cooldown, block costs and dodge immunity',()=>{
  for(const mode of ['normal','block','dodge']){const g=game();if(mode!=='normal')arenaInput(g,1,mode,1,0);arenaInput(g,0,'attack',1,0);assert.equal(arenaInput(g,0,'attack',1,20),false);assert.throws(()=>arenaInput(g,0,'win',3,20));advanceArena(g,120);assert.equal(g.members[1].hp,100);advanceArena(g,180);assert.equal(g.members[1].hp,mode==='dodge'?100:mode==='block'?98:84);const attackId=g.members[0].attackId;arenaInput(g,0,'attack',2,200);assert.equal(g.members[0].attackId,attackId);}
});
test('Arena weapon range and armor are real tradeoffs, releases and stale input cannot stick',()=>{
  for(const weapon of Object.keys(arenaWeapons)){const g=game();g.members[0].weapon=weapon;g.members[1].x=1.6;arenaInput(g,0,'attack',1,0);advanceArena(g,400);assert.equal(g.members[1].hp<100,weapon==='spear');}
  const g=game();arenaInput(g,0,'left',1,0);advanceArena(g,200);arenaInput(g,0,'move-stop',2,200);const x=g.members[0].x;advanceArena(g,400);assert.equal(g.members[0].x,x);arenaInput(g,0,'left',3,400);advanceArena(g,1800);assert.equal(g.members[0].move,0);
});
test('Arena rooms are real 10+10 matches: validated loadouts, settle once, draw refunds, no forged rewards',()=>{
  let saved;const persistence={load:()=>saved,save:s=>saved=s},s=new StoreCore(persistence,{adminUsers:'owner'});for(const username of ['alice','bobby'])s.auth({username,password:'password123'},true);
  const {id}=s.create('alice',{kind:'arena',capacity:2});s.join('bobby',id);assert.equal(s.state.rooms[id].pot,20);assert.throws(()=>s.action('alice',id,{type:'ready',weapon:'supergun',gear:'god'}));
  assert.throws(()=>s.action('alice',id,{type:'ready',weapon:'spear',gear:'light',style:'forged'}));
  for(const field of ['weapon','gear','style'])assert.throws(()=>s.action('alice',id,{type:'ready',weapon:'sword',gear:'balanced',style:'atlas',[field]:'constructor'}));
  s.action('alice',id,{type:'ready',weapon:'spear',gear:'light',style:'amethyst'});assert.equal(s.state.rooms[id].game.startedAt,null);assert.equal(s.state.rooms[id].game.members[0].style,'amethyst');s.action('bobby',id,{type:'ready',weapon:'axe',gear:'heavy'});assert.equal(s.state.rooms[id].game.members[1].style,'atlas');assert(s.state.rooms[id].game.startedAt>Date.now());s.action('alice',id,{type:'ready',weapon:'axe',gear:'heavy',style:'sahara'});assert.equal(s.state.rooms[id].game.members[0].weapon,'spear');assert.equal(s.state.rooms[id].game.members[0].style,'amethyst');
  s.action('alice',id,{type:'leave'});assert.equal(s.state.users.bobby.coins,110);s.tick(Date.now()+200000);assert.equal(s.state.users.bobby.coins,110);assert.equal(new StoreCore(persistence).state.rooms[id].winner,'bobby');
  const second=s.create('alice',{kind:'arena',capacity:2});s.join('bobby',second.id);s.tick(Date.now()+130000);assert.equal(s.state.rooms[second.id].game.draw,true);assert.equal(s.state.users.alice.coins+s.state.users.bobby.coins,200);
  assert.throws(()=>gameSettingsRoute(s,'alice','/api/game-settings','POST',{practiceBots:false}));gameSettingsRoute(s,'owner','/api/game-settings','POST',{practiceBots:false});assert.equal(new StoreCore(persistence).home('alice').user.practiceBots,false);
});
