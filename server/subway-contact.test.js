import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {contactGeometry,normalizedQuaternionSamples} from '../web/subway-clone-geometry.js';
import {bridgeSubwayRoof,newSubwayRun,stepSubway,subwayInput,subwayFootSupport,SUBWAY_TUNING} from '../web/subway-clone-simulation.js';
const native=JSON.parse(fs.readFileSync(new URL('./fixtures/subway-roofs.json',import.meta.url))).trains;
const run=()=>({...newSubwayRun(),phase:'playing'});
const prepare=c=>({...c,surface:bridgeSubwayRoof(c.surface,c.maxY)});

test('contact bounds use drawn indices and exclude unused shadow-buffer vertices',()=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,2,0,0,0,2,0,900,900,900],3));g.setIndex([0,1,2]);
  const material=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(g,material),contact=contactGeometry(mesh);assert.deepEqual(contact.boundingBox.max.toArray(),[2,2,0]);contact.dispose();g.dispose();material.dispose();
});
test('contact geometry removes shadow material groups from otherwise solid meshes',()=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,2,0,0,0,2,0,500,0,0,501,0,0,500,1,0],3));g.setIndex([0,1,2,3,4,5]);g.addGroup(0,3,0);g.addGroup(3,3,1);
  const materials=[new THREE.MeshBasicMaterial({name:'train-body'}),new THREE.MeshBasicMaterial({name:'train-shadow'})],mesh=new THREE.Mesh(g,materials),contact=contactGeometry(mesh);assert.equal(contact.index.count,3);assert.equal(contact.boundingBox.max.x,2);contact.dispose();g.dispose();materials.forEach(m=>m.dispose());
});
test('native Hermite quaternion samples are unit rotations, including degenerate fallback',()=>{
  const input=[.2,.3,.4,.5,0,0,0,0],copy=[...input],q=normalizedQuaternionSamples(input);assert.deepEqual(input,copy);assert.ok(Math.abs(Math.hypot(...q.slice(0,4))-1)<1e-12);assert.deepEqual(q.slice(4),[0,0,0,1]);
});
test('runtime selects clips referenced by the recovered gameplay controller',()=>{
  const d=JSON.parse(fs.readFileSync(new URL('../web/games/subway-surfers-clone/assets/character/character.json',import.meta.url)));assert.deepEqual(Object.fromEntries(['run','jump','roll','fall','land'].map(k=>[k,d.runtimeClips[k]])),{run:'run_0',jump:'jump_1',roll:'roll_1',fall:'hangtime_1',land:'landing_0'});
  for(const name of Object.values(d.runtimeClips))assert.ok(d.clips.some(c=>c.name===name));
});
test('actual native multi-car roofs remain supported across speeds and sampling phases',()=>{
  for(const source of native)for(const time of [0,90,179])for(const phase of [0,.3,.6,.9,1.2,1.5]){
    const c=prepare(source),s=run();s.time=time;s.distance=c.z+20+phase;s.y=s.ground=subwayFootSupport(c,s.distance);s.supportId=c.id;
    while(s.distance<c.z+c.maxZ-8&&s.phase==='playing'){stepSubway(s,1/60,[c]);assert.equal(s.grounded,true,`${source.prefab} left its deck at ${s.distance-c.z}`);}
    assert.equal(s.phase,'playing',source.prefab);assert.equal(s.invulnerable,0);
  }
});
test('actual moving-train roofs use the same motion for visual and collision contacts',()=>{
  for(const source of native)for(const phase of [0,.5,1,1.5]){
    const c=prepare(source),s=run();s.distance=c.z+20+phase;s.y=s.ground=subwayFootSupport(c,s.distance);s.supportId=c.id;const start=s.distance;
    while(s.phase==='playing'){const advance=(110+110*(s.time+1/60)/179)/60,z=c.z-.6*(s.distance+advance-start);if(s.distance>=z+c.maxZ-8)break;stepSubway(s,1/60,[{...c,z}]);assert.equal(s.grounded,true,source.prefab);}
    assert.equal(s.phase,'playing',source.prefab);
  }
});
test('roof bridging preserves true wide gaps and the ends of train decks',()=>{
  const samples=Array.from({length:201},(_,z)=>[z,z<=60||z>=140?26:null]),surface=bridgeSubwayRoof(samples,26),c={id:'gap',x:0,z:100,minZ:0,maxZ:200,halfX:9,maxY:26,roof:true,kind:'train',surface};
  assert.equal(surface[100][1],null);assert.equal(subwayFootSupport(c,310),null);
  const s=run();s.distance=150;s.y=s.ground=26;for(let i=0;i<120&&s.phase==='playing';i++)stepSubway(s,1/60,[c]);assert.equal(s.phase,'over');assert.ok(s.y<25);
});
test('native train fronts remain fatal from the road and do not auto-lift the runner',()=>{
  for(const source of native){const c=prepare(source),s=run();s.distance=c.z+c.minZ-8;let peak=0;for(let i=0;i<90&&s.phase==='playing';i++){stepSubway(s,1/60,[c]);peak=Math.max(peak,s.y);}assert.equal(s.phase,'over',source.prefab);assert.ok(peak<c.maxY-5);}
});
test('jumping from a train takes off and lands on its roof without immunity',()=>{
  const c=prepare(native[1]),s=run();s.distance=c.z+30;s.y=s.ground=subwayFootSupport(c,s.distance);const base=s.y;assert.equal(subwayInput(s,'jump'),true);assert.equal(s.grounded,false);let peak=s.y;
  for(let i=0;i<65;i++){stepSubway(s,1/60,[c]);peak=Math.max(peak,s.y);}assert.equal(s.phase,'playing');assert.ok(peak-base>19);assert.equal(s.grounded,true);assert.equal(s.supportId,c.id);assert.equal(s.invulnerable,0);
});
test('native speed and footprint measures stay explicit and preserve authored model scale',()=>{
  const s=run();s.time=178.99;stepSubway(s,1/60);assert.equal(s.speed,220);assert.equal(SUBWAY_TUNING.colliderHeight,9);assert.equal(SUBWAY_TUNING.laneWidth,20);assert.equal(SUBWAY_TUNING.skipHolesLookahead,4);
});
test('small cargo deck changes keep support and obey the native vertical speed cap',()=>{
  const c={id:'deck',x:0,z:100,minZ:0,maxZ:200,halfX:9,maxY:26,roof:true,kind:'train',surface:Array.from({length:201},(_,z)=>[z,z>=30&&z<48?23:26])},s=run();s.distance=110;s.y=s.ground=26;s.supportId=c.id;
  for(let i=0;i<70;i++){const y=s.y;stepSubway(s,1/60,[c]);assert.equal(s.phase,'playing');assert.equal(s.grounded,true);assert.ok(Math.abs(s.y-y)<=75/60+1e-8);}
});
test('a tall obstruction inside a carrier is not hidden by deck adhesion',()=>{
  const c={id:'deck-obstacle',x:0,z:100,minZ:0,maxZ:150,halfX:9,maxY:34,roof:true,kind:'train',surface:Array.from({length:151},(_,z)=>[z,z<55?26:34])},s=run();s.distance=110;s.y=s.ground=26;s.supportId=c.id;
  for(let i=0;i<80&&s.phase==='playing';i++)stepSubway(s,1/60,[c]);assert.equal(s.phase,'over');assert.ok(s.y<30);
});
test('leaving a raised cargo roof detail stays grounded rather than restarting a fall animation',()=>{
  const c={id:'cargo-detail',x:0,z:100,minZ:0,maxZ:150,halfX:9,maxY:32.7,roof:true,kind:'train',surface:Array.from({length:151},(_,z)=>[z,z<35?32.7:28.5])},s=run();s.distance=110;s.y=s.ground=32.7;s.supportId=c.id;
  for(let i=0;i<45;i++){const y=s.y;stepSubway(s,1/60,[c]);assert.equal(s.grounded,true);assert.ok(Math.abs(s.y-y)<=75/60+1e-8);}assert.equal(s.phase,'playing');assert.ok(Math.abs(s.y-28.5)<.01);
});
test('a tall decorative vent does not invalidate the neighboring carriage coupling',()=>{
  const raw=Array.from({length:121},(_,z)=>[z,z>=53&&z<60?null:z===30?32.7:28.5]),surface=bridgeSubwayRoof(raw,32.7);assert.equal(surface[56][1],28.5);assert.equal(raw[56][1],null);
});
