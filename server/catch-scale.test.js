import test from 'node:test';
import assert from 'node:assert/strict';
import {createScale,outputRatio,canProject} from '../scripts/catch-scale.js';
import {catchQuality} from '../scripts/catch-quality.js';
import {streetRound} from '../web/kasbah-round.js';

test('Adaptive is explicit and leaves legacy presets available',()=>{
 for(const q of ['standard','high','adaptive'])assert.equal(catchQuality(q),q);
 assert.equal(catchQuality('unknown'),'high');
});
test('DPR honors the screen and output pixel limits',()=>{
 assert.equal(outputRatio(360,728,2),1.5);
 assert.equal(outputRatio(360,728,4),1.5);
 assert.ok(outputRatio(2048,1536,3)**2*2048*1536<=2100000.01);
});
test('Scale reacts to sustained misses, waits for recovery and stays bounded',()=>{
 const c=createScale();
 const run=(n,ms)=>{let v;for(let i=0;i<n;i++)v=c.sample(ms);return v};
 assert.equal(run(59,33),.84);
 assert.equal(run(1,33),.78);
 assert.equal(run(240,33),.72);
 assert.equal(run(179,16.7),.72);
 assert.equal(run(1,16.7),.78);
 assert.equal(run(720,16.7),.96);
 assert.equal(run(1,40),.96);
});
test('Pauses and long gaps discard the current sampling window',()=>{
 const c=createScale();
 for(let i=0;i<59;i++)c.sample(34);
 c.reset();
 assert.equal(c.sample(34),.84);
 for(let i=0;i<58;i++)c.sample(34);
 assert.equal(c.sample(1000),.84);
 assert.equal(c.sample(34),.84);
});
test('Road prediction rejects stale frames, camera changes and actions',()=>{
 const g=streetRound(23,1);
 g.elapsed=1000;
 const ok=()=>canProject(17,.19,0,0,g);
 assert.ok(ok());
 for(const args of [[40,.19,0,0],[17,-.2,0,0],[17,.19,.1,0],[17,.19,0,.5]])
  assert.equal(canProject(...args,g),false);
 for(const key of ['boost','shield','laneAt','slideUntil','stumbleUntil','y','lastShoot','lastCatch']){
  const p=g.members[0],old=p[key];
  p[key]=1100;
  assert.equal(ok(),false,key);
  p[key]=old;
 }
 g.lastCollision={at:999};
 assert.equal(ok(),false);
});
