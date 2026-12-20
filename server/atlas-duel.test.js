import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArena,advanceArena,arenaInput} from '../web/atlas-duel.js';
import {createArena as original} from '../web/arena-simulation.js';

function duel(distance=1.2){
  const g=createArena(0);
  g.startedAt=0;g.members[0].x=0;g.members[1].x=distance;
  advanceArena(g,0);
  return g;
}
function cmd(g,i,c){return arenaInput(g,i,c,g.members[i].seq+1,g.updatedAt)}
test('New practice rules preserve the separate original and deterministic stepping',()=>{
  assert.equal(original().rulesVersion,1);
  const a=duel(),b=duel();
  for(const g of [a,b]){cmd(g,0,'attack');cmd(g,1,'block')}
  advanceArena(a,900);
  for(let t=10;t<=900;t+=10)advanceArena(b,t);
  assert.deepEqual(a,b);
  assert.equal(a.members[1].hp,98);
  assert.equal(a.events.filter(e=>e.type==='block').length,1);
});
test('Late guard parries, dodge evades and heavy gear reduces recoil',()=>{
  const g=duel();cmd(g,0,'attack');advanceArena(g,100);cmd(g,1,'block');advanceArena(g,200);
  assert.equal(g.members[1].hp,100);assert.equal(g.events.at(-1).parry,true);assert.ok(g.members[0].stunUntil>200);
  const d=duel();cmd(d,0,'attack');cmd(d,1,'dodge');advanceArena(d,400);assert.equal(d.members[1].hp,100);
  const launch=gear=>{const a=duel();a.members[1].gear=gear;cmd(a,0,'attack');advanceArena(a,180);return a.members[1].vx};
  assert.ok(launch('heavy')<launch('light'));
});
test('Windup interruptions, single contact, double KO and replay rejection',()=>{
  const a=duel();a.members[1].weapon='axe';cmd(a,1,'attack');cmd(a,0,'attack');
  assert.equal(arenaInput(a,0,'attack',1,0),false);
  advanceArena(a,600);assert.deepEqual(a.members.map(p=>p.hp),[100,84]);
  const b=duel();b.members.forEach(p=>p.hp=10);cmd(b,0,'attack');cmd(b,1,'attack');advanceArena(b,500);
  assert.equal(b.reason,'double-ko');assert.equal(b.draw,true);
});
test('Wall contact never penetrates, and a buffered swing fires once after cooldown',()=>{
  const g=duel();g.members[0].x=6;g.members[1].x=6.4;cmd(g,0,'right');advanceArena(g,600);
  assert.ok(g.members[1].x-g.members[0].x>=.71999);assert.ok(g.members[1].x<=6.4);
  const b=duel(4);cmd(b,0,'attack');advanceArena(b,610);cmd(b,0,'attack');advanceArena(b,900);
  assert.equal(b.members[0].attackId,2);
});
test('Swept reach detects an exiting target and missed reach expires',()=>{
  const g=duel(1.62);cmd(g,0,'attack');advanceArena(g,134);g.members[1].vx=7;
  advanceArena(g,150);assert.ok(g.members[1].x>1.65);
  // The blade was still extending when this target left its reach.
  assert.equal(g.members[1].hp,100);
  // After extension, a descending target crosses the active volume mid-tick.
  const c=duel(1.59);cmd(c,0,'attack');c.members[1].y=1.3;
  advanceArena(c,150);Object.assign(c.members[1],{vx:7,y:.97,vy:-5});
  advanceArena(c,167);assert.ok(c.members[1].x>1.65);assert.ok(c.members[1].hp<100);
  const b=duel(3);cmd(b,0,'attack');advanceArena(b,300);b.members[1].x=1;advanceArena(b,500);assert.equal(b.members[1].hp,100);
});
test('A tired fighter recovers after an axe knockdown',()=>{
  const g=duel();g.members[0].weapon='axe';g.members[1].stamina=8;
  cmd(g,0,'attack');advanceArena(g,400);assert.ok(g.members[1].downUntil>g.elapsed);
  advanceArena(g,1200);cmd(g,1,'jump');advanceArena(g,1300);assert.ok(g.members[1].y>0);
});
