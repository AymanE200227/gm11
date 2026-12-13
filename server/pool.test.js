import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE,POCKETS,rack,createPool,remaining,blackReady,legalCuePosition,placeCue,shoot,advancePool,resolveShot,nextFrame,botShot} from '../web/pool-engine.js';
const {r,h,w,hz}=TABLE;
function setGroup(s){s.groups=['red','yellow'];s.breakShot=false;return s;}
function evidence(s,{first='red',pots=[],free=s.freeShot,eligible=blackReady(s),rail=false}={}){
  const potted=pots.map(([color,pocket])=>{
    const b=s.balls.find(b=>b.active&&b.color===color);assert(b,'active ball needed');b.active=false;return {id:b.id,color,pocket};
  });
  s.shot={actor:s.turn,breakShot:s.breakShot,free,eligibleBlack:eligible,first,potted,blackRail:rail,ticks:0};
  s.phase='rolling';s.ballInHand=false;return resolveShot(s);
}
function clear(s,color){s.balls.filter(b=>b.color===color).forEach(b=>b.active=false);}
test('rack has exact 7 red, 7 yellow, black and cue, black center and no overlap',()=>{
  const b=rack();assert.equal(b.length,16);
  for(const color of ['red','yellow'])assert.equal(b.filter(x=>x.color===color).length,7);
  assert.equal(b.filter(x=>x.color==='black').length,1);assert.equal(b[5].color,'black');assert.equal(b[5].y,h/2);
  assert.notEqual(b.at(-1).color,b.at(-5).color);
  for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++)assert(Math.hypot(b[i].x-b[j].x,b[i].y-b[j].y)>=2*r);
  assert.equal(new Set(b.map(x=>x.id)).size,16);
});
test('valid baulk placement, shot validation and fixed-step determinism',()=>{
  const a=createPool(),b=createPool();
  assert(!placeCue(a,500,250));assert(!placeCue(a,0,0));assert(placeCue(a,180,250));assert(placeCue(b,180,250));
  assert(!shoot(a,0,NaN));assert(!shoot(a,0,1.5));assert(!shoot(a,Infinity,1));
  assert(shoot(a,0,1));assert(shoot(b,0,1));assert(!shoot(a,0,.5));assert(!placeCue(a,200,250));
  advancePool(a,hz*16);for(let i=0;i<16;i++)advancePool(b,hz);
  assert.deepEqual(a,b);assert.notEqual(a.phase,'rolling');
  assert(a.balls.some(x=>x.id!=='cue'&&x.x!==rack().find(y=>y.id===x.id).x));
  assert(a.balls.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)&&x.vx===0&&x.vy===0));
});
test('open table majority assigns colors, ties leave table open',()=>{
  let s=createPool();evidence(s,{pots:[['red',0],['yellow',1]]});assert.deepEqual(s.groups,[null,null]);assert.equal(s.turn,0);
  evidence(s,{pots:[['yellow',2],['yellow',3],['red',4]],first:'yellow'});assert.deepEqual(s.groups,['yellow','red']);assert.equal(s.turn,0);
  assert.equal(s.lastPocket[0],3);assert.equal(s.lastPocket[1],4);
});
test('black on the break reracks with same breaker and no score',()=>{
  const s=createPool({breaker:1,bestOf:3});evidence(s,{pots:[['black',1]]});
  assert.equal(s.turn,1);assert.deepEqual(s.scores,[0,0]);assert.equal(s.notice,'black-break');assert.equal(s.balls.filter(b=>b.active).length,16);assert(s.ballInHand);
});
test('assigned foul gives two visits; first stroke free and second visit consumed correctly',()=>{
  const s=setGroup(createPool());
  evidence(s,{first:'yellow',pots:[['yellow',0]]});assert.equal(s.turn,1);assert.equal(s.visits,2);assert(s.freeShot);
  evidence(s,{first:'red',pots:[['red',1]]});assert.equal(s.turn,1);assert.equal(s.visits,1);assert(!s.freeShot);
  evidence(s,{first:'yellow',pots:[['yellow',2]]});assert.equal(s.turn,1);assert.equal(s.visits,1);
  evidence(s,{first:'yellow'});assert.equal(s.turn,0);assert.equal(s.visits,1);
});
test('scratch gives cue placement and no-contact open foul gives one visit',()=>{
  const s=createPool();evidence(s,{first:null,pots:[['white',0]]});assert.equal(s.turn,1);assert.equal(s.visits,1);assert(!s.freeShot);assert(s.ballInHand);
  assert(legalCuePosition(s,s.balls[0].x,s.balls[0].y));assert(!placeCue(s,600,200));assert(placeCue(s,150,220));
});
test('actual pocket collision and scratch transition through physics',()=>{
  const s=setGroup(createPool());s.ballInHand=false;
  Object.assign(s.balls[0],{x:w/2,y:80});assert(shoot(s,-Math.PI/2,.5));advancePool(s,hz*16);
  assert.equal(s.notice,'scratch');assert.equal(s.turn,1);assert.equal(s.visits,2);assert(s.ballInHand);
  const p=setGroup(createPool());p.ballInHand=false;
  const red=p.balls.find(b=>b.color==='red');p.balls.forEach(b=>{if(b.id!=='cue'&&b!==red)b.active=false;});
  Object.assign(p.balls[0],{x:w/2,y:160});Object.assign(red,{x:w/2,y:80});
  assert(shoot(p,-Math.PI/2,.4));advancePool(p,hz*16);assert(!red.active);assert.equal(p.notice,'pot');
});
test('black eligibility, scratch and wrong first contact never award false victory',()=>{
  for(const mode of ['early','scratch','wrong']){
    const s=setGroup(createPool());
    if(mode!=='early')clear(s,'red');
    evidence(s,{first:mode==='wrong'?'yellow':'black',pots:mode==='scratch'?[['black',2],['white',3]]:[['black',2]]});
    assert.equal(s.matchWinner,1);assert.equal(s.notice,'black-loss');
  }
});
test('direct, indirect and 7-8 presets honor actual black pocket evidence',()=>{
  for(const [rule,rail,pocket,win] of [['direct',false,2,0],['indirect',false,2,1],['indirect',true,2,0],['7-8',false,2,0],['7-8',false,3,1]]){
    const s=setGroup(createPool({rule}));clear(s,'red');s.lastPocket[0]=2;
    evidence(s,{first:'black',pots:[['black',pocket]],rail});assert.equal(s.matchWinner,win);
  }
});
test('best-of-3 ends only at two wins, winner breaks next and results immutable',()=>{
  const s=setGroup(createPool({bestOf:3}));clear(s,'red');evidence(s,{first:'black',pots:[['black',2]]});
  assert.equal(s.phase,'frame-end');assert.deepEqual(s.scores,[1,0]);assert(nextFrame(s));assert.equal(s.turn,0);assert.equal(remaining(s,'red'),7);
  setGroup(s);clear(s,'red');evidence(s,{first:'black',pots:[['black',1]]});assert.equal(s.phase,'match-end');assert.equal(s.matchWinner,0);assert(!nextFrame(s));assert(!shoot(s,0,1));assert(!resolveShot(s));
});
test('bot can break and choose finite bounded strokes on all presets',()=>{
  for(const rule of ['direct','indirect','7-8']){
    const s=createPool({rule});const breakMove=botShot(s);assert(shoot(s,breakMove.angle,breakMove.power));advancePool(s,hz*16);
    for(let i=0;i<8&&s.phase==='aim';i++){
      const pick=botShot(s,'strong');assert(pick);assert(Number.isFinite(pick.angle));assert(pick.power>=.04&&pick.power<=1);assert(shoot(s,pick.angle,pick.power));advancePool(s,hz*16);
    }
  }
});

test('cue spin changes rail tangent and post-contact direction without changing first contact',()=>{
  function strike(angle,side,follow,ticks){
    const s=createPool();
    assert.ok(shoot(s,angle,.8,side,follow));
    advancePool(s,ticks);
    return s;
  }
  const left=strike(Math.PI/2,-1,0,55),right=strike(Math.PI/2,1,0,55);
  assert.ok(left.balls[0].vx*right.balls[0].vx<0);
  const draw=strike(0,0,-1,120),follow=strike(0,0,1,120);
  assert.ok(draw.shot.first);
  assert.equal(draw.shot.first,follow.shot.first);
  assert.ok(draw.balls[0].x<follow.balls[0].x);
});
test('strong AI selection leaves the live state untouched and repeatable',()=>{
  const s=setGroup(createPool());
  for(const b of s.balls)if(b.color!=='white')b.active=false;
  const red=s.balls.find(b=>b.color==='red');
  Object.assign(red,{active:true,x:440,y:200});
  const before=structuredClone(s);
  const move=botShot(s,'strong');
  assert.deepEqual(s,before);
  assert.deepEqual(botShot(s,'strong'),move);
  assert.ok(shoot(s,move.angle,move.power));
  advancePool(s,20*hz);
  assert.equal(s.notice,'pot');
});
