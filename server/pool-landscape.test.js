import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE,createPool,shoot,advancePool,drainEvents,botShot} from '../web/pool-engine.js';
import {trace,gesture,unproject,projectPoint} from '../web/pool-controls.js';

test('cue, placement and edge pull have separate pick regions',()=>{
  const c=createPool().balls[0];
  assert.equal(gesture(c,c,0,true,28),'place');
  assert.equal(gesture({x:70,y:c.y},c,0,true,28),'pull');
  assert.equal(gesture({x:80,y:130},c,0,true,28),'aim');
  assert.equal(gesture({x:95,y:c.y},{...c,x:12},0,false,28),'extension');
  assert.equal(gesture({x:200,y:320},c,-Math.PI/2,false,28),'pull');
});

test('table projection is reversible at rails, centre and corners',()=>{
  for(const tilt of [true,false])for(const x of [0,12,234,500,988,1000])for(const y of [0,12,87,250,488,500]){
    const p=unproject(projectPoint({x,y},tilt),tilt);
    assert.ok(Math.hypot(x-p.x,y-p.y)<1e-9);
  }
});

test('ghost centre hits the first ball and object guide stops at the next blocker',()=>{
  const {balls}=createPool();
  const {hit,end}=trace(balls,balls[0],0);
  assert.equal(hit,balls[1]);assert.equal(end.x,705-2*TABLE.r);
  const next=trace(balls,hit,0);
  assert.ok(next.end.x-hit.x<2);
  const p=trace([], {x:500,y:250},-Math.PI/2);
  assert.equal(p.end.y,TABLE.pocket);
});

for(const [rule,angle,power,notice] of [['direct',.012,.78,'black-win'],['indirect',.012,.78,'black-win'],['7-8',.012,.78,'black-loss'],['7-8',0,1,'black-win']]){
  test('full café rack '+rule+' settles once with '+notice,()=>{
    const s=createPool({rule}),events=new Set();
    while(s.phase==='aim'&&s.strokes<40){
      const m=s.strokes===0?{angle,power}:botShot(s,'strong');
      assert.ok(shoot(s,m.angle,m.power));
      advancePool(s,20*TABLE.hz);
      for(const e of drainEvents(s)){
        events.add(e.type);
        if(['rail','contact','pocket'].includes(e.type))assert.ok(Number.isFinite(e.x)&&Number.isFinite(e.y));
      }
    }
    assert.equal(s.phase,'match-end');assert.equal(s.notice,notice);
    assert.equal(s.scores[s.matchWinner],1);assert.equal(s.scores[1-s.matchWinner],0);
    assert.deepEqual(events,new Set(['strike','contact','rail','pocket','frame']));
    assert.equal(shoot(s,0,1),false);
  });
}
