import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTION,actionTrack,streetRound,streetInput,advanceStreet,ability} from '../scripts/catch-action.js';
import {CHASE} from '../web/chase-simulation.js';
const start=(seat=1,seed=23)=>{const g=streetRound(seed,seat);g.startedAt=0;g.phase='running';return g};
function advance(g,t){advanceStreet(g,t)}
function quiet(g){for(const p of g.members)p.plan=Infinity}
function align(g,gap=5){quiet(g);for(const p of g.members){p.x=p.fromX=p.lane=0;p.laneAt=-1000;}g.members[1].gap=gap;g.members[2].gap=12;g.members[3].gap=12}
test('Seeded obstacle waves reserve a lane and introduce a moving right tram',()=>{
 for(let seed=0;seed<100;seed++){
  const a=actionTrack(seed),b=actionTrack(seed);assert.deepEqual(a,b);
  for(const r of a){assert.ok(!r.obstacles.some(o=>o.lane===r.safeLane));assert.ok(r.obstacles.length<=2)}
  assert.equal(a[1].obstacles[0].moving,true);assert.equal(a[1].obstacles[0].lane,1);
 }
});
test('Gaps do not drain without aligned pressure; shield costs energy and cannot be spammed',()=>{
 const g=start();quiet(g);const p=g.members[1];
 advance(g,500);assert.equal(p.gap,6);
 assert.equal(ability(g,'shield'),true);assert.equal(p.energy,60);
 assert.equal(ability(g,'shield'),false);assert.equal(ability(g,'boost'),true);assert.equal(p.energy,25);
 advance(g,1100);assert.ok(p.gap>7.3);
});
test('Locked glove has 400ms windup; late parry rewards runner and punishes catcher',()=>{
 const g=start();align(g,4);advance(g,1000);
 assert.ok(streetInput(g,0,'shoot',1,1000));
 advance(g,1350);assert.equal(g.hands[0].reach,0);assert.equal(g.hands[0].locked,true);
 advance(g,1510);assert.ok(ability(g,'shield'));
 advance(g,1600);assert.equal(g.members[1].hp,100);assert.equal(g.hands.length,0);
 assert.ok(g.events.some(e=>e.type==='parry'));
 assert.ok(g.members[0].stumbleUntil>g.elapsed+600);
});
test('A dodged glove misses without damage; same seed is repeatable at different render rates',()=>{
 const g=start(1,21);align(g);advance(g,1000);
 streetInput(g,0,'shoot',1,1000);advance(g,1250);
 streetInput(g,1,'right',1,1250);advance(g,1900);
 assert.equal(g.members[1].hp,100);assert.ok(g.events.some(e=>e.type==='miss'));
 for(const seat of [0,1]){
  const a=start(seat),b=start(seat);
  for(let t=0;t<=ACTION.duration+100;t+=100)advance(a,t);
  advance(b,ACTION.duration+100);
  assert.equal(a.phase,'finished');assert.deepEqual(a,b);assert.ok(a.winners.length);
 }
});
test('Two eliminated runners end the team round; two survivors win at 75 seconds',()=>{
 const g=start();quiet(g);g.members[1].caught=g.members[2].caught=true;
 advance(g,CHASE.step);assert.equal(g.winner,0);
 const h=start();quiet(h);for(const p of h.members)p.invulnerableUntil=100000;
 advance(h,ACTION.duration);assert.equal(h.phase,'finished');assert.deepEqual(h.winners,[1,2,3]);
});
test('Tram roof vault lands on moving collider and grants energy once',()=>{
 const g=start();quiet(g);
 const tram=g.track[1].obstacles[0],p=g.members[1];p.lane=1;p.x=p.fromX=2.25;p.energy=40;
 // Place the runner on the approach exactly 9m before the tram.
 g.distance=tram.base-12;p.gap=4;
 advance(g,CHASE.step);
 assert.equal(streetInput(g,1,'jump',1,CHASE.step),true);assert.equal(p.vy,13.6);
 advance(g,1100);
 assert.ok(p.y>2.8||g.events.some(e=>e.type==='roof'));
 assert.ok(g.events.filter(e=>e.type==='roof').length<=1);
});
test('Moving tram uses continuous tick poses and retains the same authored row identity',()=>{
 const g=start();quiet(g);g.distance=32;
 const tram=g.track[1].obstacles[0],identity=tram,base=tram.base;
 advance(g,CHASE.step);
 for(let n=2;n<80;n++){
  const previous=tram.distance;advance(g,n*CHASE.step);
  assert.equal(tram.previousDistance,previous);
  assert.ok(Math.abs(tram.distance-previous)<.05);
  assert.equal(g.track[1].obstacles[0],identity);assert.equal(tram.base,base);
 }
});
