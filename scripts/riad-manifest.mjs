import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir='output/riad';
const require=createRequire(new URL('../output/riad/package.json',import.meta.url));
const validator=require('gltf-validator');
const {NodeIO,getBounds}=require('@gltf-transform/core');
const io=new NodeIO();
const data=JSON.parse(readFileSync(join(dir,'manifest.json')));
for(const [key,item] of Object.entries(data)){
 item.file=join(dir,key+'-web.glb');
 item.node=key.replace(/-lod$/,'');
 item.reference??=null;item.generation??=null;
 item.lod??=0;
 const digest=createHash('sha256').update(readFileSync(item.file)).digest('hex');
 if(digest!==item.hash)throw Error('Changed local file '+key);
}
for(const [key,image,generation,rig] of [
 ['guard','catcher_burgundy','89d7866d-d080-4a89-9143-b67c816960b4','0b2c85a9-df4f-458b-a4a2-56b41f47fcc4'],
 ['yellow','runner_yellow','9c23f917-907e-4c8f-9f97-2619a4d6831d','e07efe97-98c7-4722-9e9f-93f9211b2e62'],
 ['blue','runner_blue','a44936f4-a259-4c15-b6d9-3b57b8f57859','cda42f87-ba26-4472-9ca7-5c5f14ff96bd'],
 ['emerald',null,'f7858ad1-a686-4c3f-8769-a2ef793c7750','a4f9351c-1fec-4461-8dc9-0d23dedb542c']
]){
 const file=key==='emerald'?'output/blend-fix/emerald.glb':join(dir,key+'-runtime.glb');
 const bytes=readFileSync(file);
 const check=await validator.validateBytes(bytes,{maxIssues:50});
 const doc=await io.readBinary(bytes),root=doc.getRoot(),{min,max}=getBounds(root.listScenes()[0]);
 const prim=root.listMeshes()[0].listPrimitives()[0],weights=prim.getAttribute('WEIGHTS_0');
 let maxWeightError=0;
 for(let i=0;i<weights.getCount();i++){
  const values=weights.getElement(i,[]);
  maxWeightError=Math.max(maxWeightError,Math.abs(1-values.reduce((a,b)=>a+b,0)));
 }
 const record=data[key]={file,reference:image?'characters/'+image+'.png':null,generation,rig,
  hash:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,triangles:prim.getIndices().getCount()/3,
  dimensions:max.map((x,i)=>x-min[i]),pivot:[0,0,0],node:key,materials:root.listMaterials().map(m=>m.getName()),
  clips:root.listAnimations().map(a=>a.getName()),joints:root.listSkins()[0].listJoints().length,maxWeightError,
  wrist:root.listSkins()[0].listJoints().some(j=>j.getName()==='RightHand'),
  errors:check.issues.numErrors,warnings:check.issues.numWarnings,issues:check.issues.messages.slice(0,3),status:'review',license:'pending release review'};
 console.log(key,record.errors,record.warnings,maxWeightError,record.wrist);
 if(record.errors||maxWeightError>.0001||!record.wrist)record.status='reject';
}
writeFileSync(join(dir,'runtime-manifest.json'),JSON.stringify(data,null,2));
