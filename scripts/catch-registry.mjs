import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root='web/games/catch-run/', read=file=>JSON.parse(readFileSync(file));
const data=read(root+'daylight.json'), index=read(root+'integrity.json');
const provenance=read('output/riad/runtime-manifest.json');
const ref=process.argv[2]||join(process.env.USERPROFILE,'Downloads/LAMA_Hyper3D_Reference_Pack');
const packRef=process.argv[3]||'output/catch/pack-ref';
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const assets={};
for(const id of [...Object.keys(data.assets),...Object.keys(data.people)]){
 const row=provenance[id]||data.assets[id], path=data.paths[id]||data.assets[id].path;
 if(index[path].hash!==row.hash||digest(root+path)!==row.hash)throw Error('Stale registry '+id);
 const {node,reference,generation,rig,dimensions,pivot,triangles,hash,license,clips,joints,maxWeightError,validation,errors,warnings}=row;
 const art=reference||(id==='emerald'?'characters/runner_emerald.png':null);
 const collider=node==='tram'?{train:[1.72,3.2,7],bus:[1.85,2.8,5.6]}:
  node==='carpet_barrier'?{crate:[1.75,.85,.7]}:data.people[id]?'shared Hunt seat': 'outside playable corridor';
 assets[id]={path,node,hash,reference:art,referenceHash:row.referenceHash||(art?digest(join(ref,art)):null),
  referenceSource:reference?'recorded':art?'visual target only':null,generation:generation??null,rig,
  dimensions,pivot,triangles,lod:id.endsWith('-lod')?'reduced':'base',collider,
  clips,joints,maxWeightError,validation,errors,warnings,license};
}
for(const [id,node,size,file] of [['building_facade','front',[4.8,7.3],'ENV_01_teal_door_facade.png'],
 ['hassan_tower','Hassan Tower • distant relief',[7,18.5],'ENV_06_hassan_tower.png'],['date_palm','skyline',[6,7.8],null],
 ['shield','shield button',null,'HUD_01_shield.png'],['boost','boost button',null,'HUD_02_boost.png']]){
 const path='assets/'+id+'.webp',reference=file||'environment/'+id+'.png';
 assets[size?id+'-plane':id]={path,node,hash:index[path].hash,reference,referenceHash:digest(file?join(packRef,file):join(ref,reference)),
  generation:null,dimensions:size?[...size,0]:null,triangles:size?2:0,collider:null,lod:size?'flat relief':null,license:'supplied reference, release review pending'};
}
assets.coin={path:'assets/coin-ten.glb',hash:index['assets/coin-ten.glb'].hash,source:'web/games/subway-runner/assets/coin-ten.glb',
 node:'coin-ten',triangles:read('output/catch/art/coin.json').triangles,collider:'shared simulation',lod:'reduced'};
writeFileSync('CATCH_ASSETS.json',JSON.stringify(assets,null,2)+'\n');
console.log(Object.keys(assets).length,'registry entries');
