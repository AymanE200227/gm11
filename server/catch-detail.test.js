import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readDetail,rivalDetail,warmObstacles,frameStats} from '../scripts/catch-detail.js';
import {catchQuality} from '../scripts/catch-quality.js';
import {Scene,Group,PerspectiveCamera,BufferGeometry,BufferAttribute} from 'three';
import {HAZARDS} from '../web/chase-simulation.js';

const file=path=>readFileSync(new URL('../web/games/catch-run/'+path,import.meta.url));
const layout=JSON.parse(file('daylight.json'));
const meta=layout.detail;
const buffer=file(meta.path);
const entries=JSON.parse(buffer.subarray(4,4+buffer.readUInt32LE(0)));
const uri='data:application/octet-stream;base64,'+buffer.toString('base64');

test('Catch package is reproducible from its integrity manifest',()=>{
 const manifest=JSON.parse(file('integrity.json'));
 for(const [path,{bytes,hash}] of Object.entries(manifest)){
  const data=file(path);
  assert.equal(data.length,bytes,path);
  assert.equal(createHash('sha256').update(data).digest('hex'),hash,path);
 }
 assert.equal(manifest[meta.path].hash,meta.hash);
 assert.equal(manifest['catch.'+layout.bundle.slice(0,16)+'.js'].hash,layout.bundle);
});

test('Decode the shipping AO and LOD streams against every source GLB',async()=>{
 const read=await readDetail({...meta,path:uri});
 await assert.rejects(readDetail({path:uri,hash:'wrong'}),/Stale detail/);
 for(const key of Object.keys(layout.people))assert.ok(entries[key]);
 for(const [key,parts] of Object.entries(entries)){
  const actor=!!layout.paths[key],data=file(layout.paths[key]??layout.assets[key].path);
  const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
  const primitives=gltf.meshes.flatMap(m=>m.primitives);
  assert.equal(parts.length,primitives.length);
  for(const [i,prim] of primitives.entries()){
   const vertices=gltf.accessors[prim.attributes.POSITION].count;
   const {ao,near,far}=read(key,i,vertices);
   assert.throws(()=>read(key,i,vertices+1),/Mesh changed/);
   if(!actor){
    assert.equal(ao.length,vertices);
    assert.ok(ao.every(x=>x>=147));
   }else{
    assert.equal(ao,null);
    assert.ok(far.count<near.count);
   }
   for(const lod of [near,far].filter(Boolean)){
    assert.ok(lod.count<gltf.accessors[prim.indices].count);
    assert.equal(lod.count%3,0);
    assert.ok(lod.array.every(x=>x<vertices));
   }
  }
 }
});

test('Rival switching keeps the original attributes and uses hysteresis',async()=>{
 const read=await readDetail({...meta,path:uri}),key='guard';
 const position=new BufferAttribute(new Float32Array(entries[key][0].vertices*3),3);
 const geometry=new BufferGeometry().setAttribute('position',position);
 const node={geometry},lod=rivalDetail(node,key,read),near=node.geometry;
 lod.select(-6);const far=node.geometry;
 assert.equal(far.attributes.position,position);
 assert.notEqual(near,far);
 lod.select(-5);assert.equal(node.geometry,far);
 lod.select(-4);assert.equal(node.geometry,near);
 assert.equal(geometry.index,null);
 lod.dispose();
});

test('Loading primes each hazard and restores preview visibility',()=>{
 const actors=[true,false,false,false].map(visible=>({root:{visible}}));
 const scene=new Scene(),pool=new Map();
 const finish=warmObstacles(scene,{create:()=>new Group()},pool,actors,new PerspectiveCamera());
 assert.ok(actors.every(a=>a.root.visible));
 finish();
 assert.deepEqual(actors.map(a=>a.root.visible),[true,false,false,false]);
 for(const key of Object.keys(HAZARDS)){
  const [model]=pool.get(key);assert.equal(model.userData.kind,key);
  assert.equal(model.visible,false);
 }
});

test('Touch default and FPS meter respect explicit choices, pause and projection',t=>{
 const label={style:{}},report={resolution:{projected:0}};
 const globals={matchMedia:()=>({matches:true}),document:{createElement:()=>label,body:{append(){}}},window:{daylightReport:report}};
 for(const [k,v] of Object.entries(globals)){
  const original=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,k,{value:v,configurable:true});
  t.after(()=>{if(original)Object.defineProperty(globalThis,k,original);else delete globalThis[k]});
 }
 assert.equal(catchQuality(null),'smooth');
 for(const q of ['smooth','adaptive','high','standard'])assert.equal(catchQuality(q),q);
 let ms=10;
 t.mock.method(performance,'now',()=>ms);
 const tick=frameStats({domElement:{width:720,height:1456}});
 tick('playing');
 for(let i=0;i<75;i++){
  ms+=20;if(i%3===0)report.resolution.projected++;tick('playing');
 }
 assert.deepEqual(report.timing,{fps:33,p95:20,width:720,height:1456});
 tick('paused');assert.equal(label.hidden,true);
});

test('Distant shops stay in one draw across the 22 m handover and the 90 m wrap',async()=>{
 const {bakeFronts}=await import('../scripts/catch-facades.js');
 let renders=0;
 const renderer={getRenderTarget(){},getClearColor(){},getClearAlpha(){},setRenderTarget(){},setClearColor(){},render(){renders++}};
 const scene=new Scene(),atlas=bakeFronts(renderer,scene,new Map());
 const wrap=z=>z-90*Math.ceil((z-15)/90);
 assert.equal(scene.children.length,1);
 const {geometry}=scene.children[0];
 for(const distance of [0,.49,.5,.51,10,65,89.99,90,90.5,450,1700]){
  atlas.update(distance,wrap);
  const {position}=geometry.attributes,indices=geometry.index.array;
  const shown=new Set();
  for(let j=0;j<geometry.drawRange.count;j+=6){
   const index=indices[j];
   shown.add(index/4);
   const center=(position.getZ(index)+position.getZ(index+1))/2;
   assert.ok(Math.abs(center-wrap(-5*(index/4%18+.5)+distance))<.0001);
  }
  for(let i=0;i<36;i++){
   const z=wrap(-5*(i%18+.5)+distance);
   assert.equal(shown.has(i),z< -22&&z>=-62);
  }
 }
 assert.equal(renders,1);
 atlas.dispose();
});
