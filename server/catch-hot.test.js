import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import * as T from 'three';
import {specialize} from '../scripts/catch-adapter.mjs';
import {createStreetPool} from '../scripts/catch-pool.js';
import {createContactFeedback} from '../scripts/catch-events.js';
import * as reference from '../web/kasbah-round.js';
import {HAZARDS,courseRow} from '../web/chase-simulation.js';

test('Packaged four-seat street agrees with original physics through each full match',async()=>{
 const b=await build({entryPoints:['web/kasbah-round.js'],bundle:true,format:'esm',write:false,
  plugins:[{name:'check-street',setup(plugin){
   plugin.onLoad({filter:/(kasbah-round|hunt-simulation)[.]js$/},({path})=>({
    contents:specialize(path.split(/[\\/]/).pop().slice(0,-3),readFileSync(path,'utf8').replaceAll('\r\n','\n')),loader:'js'
   }));
  }}]});
 const game=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'));
 for(const seat of [0,1])for(const seed of [1,23,61]){
  const a=reference.streetRound(seed,seat),b=game.streetRound(seed,seat);
  const track=b.track;
  a.startedAt=b.startedAt=0;
  for(let t=0;t<=90200;t+=100){
   reference.advanceStreet(a,t);game.advanceStreet(b,t);
   if(a.phase==='running'&&!a.members[seat].caught&&t%1700===0){
    const c=seat?'jump':t%3400?'catch':'shoot';
    const seq=a.members[seat].seq+1;
    assert.equal(reference.streetInput(a,seat,c,seq,t),game.streetInput(b,seat,c,seq,t));
   }
   if(t%1000===0||a.phase==='finished'){
    const {track:rows,gaps,...state}=b;
    assert.equal(rows,track);assert.deepEqual(state,a);
   }
   if(a.phase==='finished')break;
  }
  assert.equal(a.phase,'finished');
 }
});

test('Impacts are local, recent, once per event, debounced and reset between rounds',()=>{
 const sounds=[],fx=[],notice={classList:{remove(){},add(){}}};
 const feedback=createContactFeedback({play:k=>sounds.push(k)},{emit:(...a)=>fx.push(a)},1,notice);
 const g=reference.streetRound(23,1);
 function send(type,seat,at,source=0){
  g.elapsed=at;g.events.push({id:++g.eventId,type,seat,at,source});feedback(g,0);
 }
 send('hand-hit',2,400);send('collision',0,500);send('grab',3,600);
 assert.equal(sounds.length,0);
 send('hand-hit',1,1000);send('collision',1,1050);
 for(let i=0;i<300;i++){g.elapsed+=16;feedback(g,0)}
 assert.deepEqual(sounds,['hit']);
 send('collision',1,6300);assert.equal(sounds.length,2);
 const next=reference.streetRound(5,1);
 next.events=[{id:1,type:'collision',seat:1,at:0}];next.eventId=1;next.elapsed=500;
 feedback(next,0);assert.equal(sounds.length,2);
 const catcher=createContactFeedback({play:k=>sounds.push(k)},{emit(){}},0,notice);
 catcher(g,0);assert.equal(sounds.length,2);
 g.events.push({id:++g.eventId,type:'grab',seat:2,source:0,at:6300});catcher(g,0);
 assert.equal(sounds.length,3);
});

test('Fixed instanced hazards follow seeded rows without new objects over 3 km',()=>{
 const scene=new T.Scene(),actors=Array.from({length:4},()=>({root:new T.Group(),shadow:new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial())}));
 const camera=new T.PerspectiveCamera();camera.position.z=5.4;
 let calls=0;
 const pool=createStreetPool(scene,{create(kind){
  calls++;const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
  mesh.name=kind;return mesh;
 }},actors,{set(){},commit(){}},camera);
 pool.hide();
 const fixed=scene.children.slice(),g={elapsed:0,track:Array.from({length:140},(_,i)=>courseRow(23,i)),members:Array.from({length:4},()=>({y:0}))};
 for(let d=0;d<3000;d+=.5){
  pool.update(g,{lastCoin:-1},1,d);
  let expected=0,count=0;
  for(const row of g.track)for(const o of row.obstacles){
   const z=d-row.distance;
   if(z>=-57&&z-HAZARDS[o.kind].depth*.5<=5.65)expected++;
  }
  for(const mesh of scene.children){
   assert.ok(mesh.count<=mesh.instanceMatrix.count);
   if(mesh.name.startsWith('Pool '))count+=mesh.count;
  }
  assert.equal(count,expected);
 }
 assert.equal(calls,Object.keys(HAZARDS).length);
 assert.deepEqual(scene.children,fixed);
});
