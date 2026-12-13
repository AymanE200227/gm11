import test from 'node:test';
import assert from 'node:assert/strict';
import {CHASE,HAZARDS,createChase,createRace,advanceChase,chaseInput,courseRow} from '../web/chase-simulation.js';
import {runnerContact} from '../web/runner-surfaces.js';
import {MEDINA,createMedinaRun,advanceMedinaRun,medinaInput,collectMedinaPower,medinaEffects,medinaObstacles,medinaRow,medinaCoins,medinaPickups} from '../web/runner-medina-simulation.js';
import {readPracticeRecords,savePracticeRun} from '../web/runner-practice-records.js';

const free=(seed=5)=>{const g=createMedinaRun(seed,0);g.startedAt=0;g.phase='running';return g;};
const tick=(g,n=1)=>advanceMedinaRun(g,(g.totalTicks+n)*MEDINA.step);
function fixture(kind,create=createRace){
  for(let seed=1;seed<1000;seed++){const row=courseRow(seed,0);if(row.kind!==kind)continue;
    const g=create(seed,0);g.startedAt=0;g.phase='running';g.distance=row.distance;
    for(const p of g.members){p.character='rigged-pete';p.lane=row.lane;p.x=p.fromX=row.lane*CHASE.lane;}
    return {g,row};
  }throw Error('Fixture missing');
}

test('Every solid roof supports resting or swept descending feet; a front hit still collides',()=>{
  for(const kind of ['car','crate','bus','train']){
    const spec=HAZARDS[kind],obstacle={kind,lane:0,distance:45},p={x:0,y:spec.height,vy:-.4,lane:0,slideUntil:0};
    assert.equal(runnerContact(p,spec.height,45,obstacle,spec,0,CHASE.lane).support,spec.height);
    p.y=spec.height-.22;p.vy=-30;
    assert.equal(runnerContact(p,spec.height+.2,45,obstacle,spec,0,CHASE.lane).support,spec.height);
    p.y=0;p.vy=0;
    assert.equal(runnerContact(p,0,45,obstacle,spec,0,CHASE.lane).collision.kind,kind);
    p.y=spec.height+.5;p.vy=4;
    assert.equal(runnerContact(p,p.y,45,obstacle,spec,0,CHASE.lane),null);
  }
});
test('Real V2 race and pursuit ticks do not hit a vehicle roof, even while invulnerable',()=>{
  for(const create of [createRace,(seed,now)=>createChase(seed,0,now,true)])for(const kind of ['car','bus','train']){
    const {g}=fixture(kind,create);for(const p of g.members){p.y=HAZARDS[kind].height;p.support=p.y;p.invulnerableUntil=300;}
    advanceChase(g,CHASE.step*2);assert.equal(g.phase,'running');assert.equal(g.lastCollision,null);
    assert.equal(g.members[0].y,HAZARDS[kind].height);assert.equal(g.members[0].health,3);
    g.members[0].invulnerableUntil=0;advanceChase(g,CHASE.step*3);assert.equal(g.lastCollision,null);
    chaseInput(g,0,'jump',1,CHASE.step*3);assert(g.members[0].vy>0);
    advanceChase(g,CHASE.step*8);assert(g.members[0].y>HAZARDS[kind].height);
  }
});
test('Stepping off a car roof falls to the road without a phantom hit',()=>{
  const {g}=fixture('car');g.members.forEach(p=>{p.y=HAZARDS.car.height;p.support=p.y;});
  for(let n=1;n<=100;n++)advanceChase(g,n*CHASE.step);
  assert.equal(g.lastCollision,null);assert.equal(g.members[0].health,3);assert.equal(g.members[0].y,0);
});
test('Frontal vehicle hits remain real in race and reduce one life only during the cooldown',()=>{
  const {g}=fixture('car');advanceChase(g,CHASE.step*10);
  assert.equal(g.members[0].health,2);assert.equal(g.lastCollision.kind,'car');
});
test('Lane spam cannot leave the three-lane road in Medina, race or pursuit',()=>{
  for(const g of [free(),createRace(5,0),createChase(5,0,0,true)]){
    g.startedAt=0;g.phase='running';g.members.forEach(p=>p.invulnerableUntil=1e9);
    const input=g.mode==='medina'?medinaInput:chaseInput,advance=g.mode==='medina'?advanceMedinaRun:advanceChase;
    for(let n=1;n<=80;n++){const at=n*80;advance(g,at);input(g,0,n<=40?'left':'right',n,at);assert(Math.abs(g.members[0].x)<=CHASE.lane);assert(Math.abs(g.members[0].lane)<=1);assert(Math.abs(g.members[1].x)<=CHASE.lane);}
    assert.equal(g.members[0].lane,1);
  }
});
test('Fixed-step free runs are identical at 30, 60 and 144 presentation Hz',()=>{
  const run=hz=>{const g=free();g.members[0].invulnerableUntil=1e9;for(let t=0;t<12000;t+=1000/hz)advanceMedinaRun(g,t);advanceMedinaRun(g,12000);return g;};
  assert.deepEqual(run(30),run(60));assert.deepEqual(run(60),run(144));
});
test('Boots genuinely increase apex; midair lane switching and down input change the trajectory',()=>{
  const apex=boots=>{const g=free();if(boots)collectMedinaPower(g,'boots');medinaInput(g,0,'jump',1,0);let max=0;for(let n=0;n<100;n++){tick(g);max=Math.max(max,g.members[0].y);}return max;};
  assert(apex(true)>apex(false)*2);
  const g=free();medinaInput(g,0,'jump',1,0);tick(g,10);medinaInput(g,0,'right',2,g.elapsed);tick(g,10);
  assert.equal(g.members[0].x,CHASE.lane);assert(g.members[0].y>0);medinaInput(g,0,'slide',3,g.elapsed);assert(g.members[0].vy<=-18);tick(g,10);assert.equal(g.members[0].y,0);
});
test('First light stumble brings guard close, another after invulnerability catches; recovery permits a new stumble',()=>{
  const stumble=g=>{const p=g.members[0];p.lane=-1;p.x=p.fromX=-CHASE.lane;medinaInput(g,0,'left',p.seq+1,g.elapsed);};
  const a=free();tick(a,120);stumble(a);assert.equal(a.guard.stumbles,1);assert.equal(a.phase,'running');tick(a,70);stumble(a);assert.equal(a.phase,'finished');assert.equal(a.reason,'caught');
  const b=free();b.members[0].lane=-1;b.members[0].x=b.members[0].fromX=-CHASE.lane;tick(b,120);stumble(b);
  // A controlled empty-road interval isolates recovery from seeded obstacles.
  b.distance=-150;tick(b,400);stumble(b);assert.equal(b.phase,'running');assert.equal(b.guard.stumbles,2);
});
test('Carpet consumes a charge, absorbs a vehicle impact, clears nearby hazards and enforces cooldown',()=>{
  const {g}=fixture('car',seed=>free(seed));medinaInput(g,0,'board',1,0);assert.equal(g.members[0].boardCharges,1);tick(g);
  assert.equal(g.phase,'running');assert.equal(g.members[0].effects.board,0);assert(g.clearedUntil>g.distance);assert(g.events.some(e=>e.type==='board-break'));
  medinaInput(g,0,'board',2,40);assert.equal(g.members[0].boardCharges,1);assert.equal(medinaEffects(g.members[0],g.elapsed).board,false);
  g.distance=-100;tick(g,310);medinaInput(g,0,'board',3,g.elapsed);assert.equal(g.members[0].boardCharges,0);assert(medinaEffects(g.members[0],g.elapsed).board);
});
test('All powers have real effects and finite expiry; flight pauses shoes and carpet time',()=>{
  const g=free(),p=g.members[0];p.invulnerableUntil=1e9;
  collectMedinaPower(g,'boots');collectMedinaPower(g,'magnet');collectMedinaPower(g,'multiplier');collectMedinaPower(g,'boost');assert.equal(p.vy,22);
  collectMedinaPower(g,'board');assert.equal(p.boardCharges,3);medinaInput(g,0,'board',1,0);collectMedinaPower(g,'jetpack');tick(g,360);
  assert(p.y>=5.9);assert(p.effects.boots>MEDINA.boots+5000);assert(p.effects.board>MEDINA.board+5000);assert(g.scoreExact>g.distance*1.9);
  g.distance=-200;tick(g,1100);assert(!medinaEffects(p,g.elapsed).jetpack);assert(!medinaEffects(p,g.elapsed).magnet);assert(!medinaEffects(p,g.elapsed).multiplier);
});
test('A generated ramp reaches its train roof without inflicting a collision',()=>{
  const g=free(),row=medinaRow(g.seed,2),p=g.members[0];g.distance=row.distance-10.5;p.lane=row.lane;p.x=p.fromX=p.lane*CHASE.lane;
  let top=0;for(let n=0;n<100;n++){tick(g);top=Math.max(top,p.y);assert.equal(g.lastCollision,null);assert.equal(g.phase,'running');}
  assert(top>=3.19);assert(medinaObstacles(g,2).some(o=>o.kind==='ramp'));
});
test('Ramp contacts remain climbable across difficulty levels and seeds, including maximum speed',()=>{
  for(let seed=1;seed<=12;seed++)for(const index of [2,12,22,42,82,202]){
    const g=free(seed),row=medinaRow(seed,index),p=g.members[0];g.distance=row.distance-10.5;p.lane=row.lane;p.x=p.fromX=p.lane*CHASE.lane;p.collectedPowers=Array.from({length:200},(_,i)=>i);
    for(let n=0;g.distance<row.distance+.3&&n<200;n++){tick(g);assert.equal(g.lastCollision,null,`seed ${seed}, row ${index}, ${g.distance}`);assert.equal(g.phase,'running');}
    assert.equal(p.y,3.2);
  }
});
test('Overhead barriers allow a true roll underneath and a sufficiently high jump over them',()=>{
  const obstacle={kind:'bar',distance:45,lane:0},spec=HAZARDS.bar,p={x:0,lane:0,y:0,vy:0,slideUntil:1000,character:'rigged-pete'};
  assert.equal(runnerContact(p,0,45,obstacle,spec,100,CHASE.lane),null);
  p.slideUntil=0;assert.equal(runnerContact(p,0,45,obstacle,spec,100,CHASE.lane).collision.kind,'bar');
  p.y=2.5;assert.equal(runnerContact(p,2.6,45,obstacle,spec,100,CHASE.lane),null);
});
test('Real pickup crossing collects shoes once; magnet attracts other lanes while plain runs do not',()=>{
  const g=free();tick(g,145);assert(g.members[0].effects.boots>g.elapsed);assert.equal(g.actions.pickups,1);tick(g,10);assert.equal(g.actions.pickups,1);
  const check=magnet=>{const a=free(),p=a.members[0],coin=medinaCoins(a.seed,0)[0];a.distance=coin.distance-.2;p.lane=coin.lane===-1?1:-1;p.x=p.fromX=p.lane*CHASE.lane;if(magnet)collectMedinaPower(a,'magnet');tick(a,4);return p.tokens;};
  assert.equal(check(false),0);assert(check(true)>0);
});
test('Each of the six course pickup types is collected through its real lane crossing',()=>{
  for(let index=0;index<6;index++){
    const g=free(9),item=medinaPickups(g.seed,index),p=g.members[0];g.distance=item.distance-.2;p.lane=item.lane;p.x=p.fromX=item.lane*CHASE.lane;
    tick(g,3);assert.equal(g.actions.pickups,1,item.kind);assert.equal(g.phase,'running',item.kind);
    if(item.kind==='board')assert.equal(p.boardCharges,3);else assert(p.effects[item.kind]>g.elapsed,item.kind);
  }
});
test('Moving traffic is deterministic, approaches the player and keeps its lane',()=>{
  const g=free(5);let index=0;while(index<100&&!medinaObstacles(g,index).some(o=>o.moving))index++;
  assert(index<100);const row=medinaRow(g.seed,index);g.distance=row.distance-80;const a=medinaObstacles(g,index).find(o=>o.moving);g.distance+=10;const b=medinaObstacles(g,index).find(o=>o.moving);
  assert(Math.abs(a.distance-b.distance-2.8)<1e-8);assert.equal(a.lane,b.lane);assert.deepEqual(medinaObstacles(structuredClone(g),index),medinaObstacles(g,index));
});
test('Guard follows elevated route at its own distance instead of floating toward the runner height',()=>{
  const g=free(),row=medinaRow(g.seed,2),p=g.members[0];g.distance=row.distance-10.5;p.lane=row.lane;p.x=p.fromX=p.lane*CHASE.lane;
  while(g.distance<row.distance+.5)tick(g);
  assert.equal(p.y,3.2);assert.equal(g.members[1].y,3.2);assert.equal(g.members[1].support,3.2);assert(g.guardTrail.length<=256);
});
test('Practice records are local, idempotent and never create account wallet fields',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},g=free();g.phase='finished';g.score=600;g.distance=510;g.members[0].tokens=26;g.actions.jumps=11;
  const a=savePracticeRun(storage,g);assert.equal(a.runs,1);assert.deepEqual(a.completed,['distance','coins','jumps']);assert.deepEqual(savePracticeRun(storage,g),a);assert.equal(data.size,1);assert(!('wallet' in a));assert(!('xp' in a));assert.deepEqual(readPracticeRecords(storage),a);
});
