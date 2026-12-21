// Offline derivative pass. All original sources remain untouched.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import sharp from 'sharp';
const require=createRequire(resolve('output/riad/package.json'));
const {NodeIO}=require('@gltf-transform/core');
const {ALL_EXTENSIONS}=require('@gltf-transform/extensions');
const {dedup,prune,weld,simplify,textureCompress}=require('@gltf-transform/functions');
const {MeshoptSimplifier}=require('meshoptimizer');
const validator=require('gltf-validator');
const dir='output/catch/art/';
mkdirSync(dir,{recursive:true});
const ref=resolve(process.argv[2]||process.env.USERPROFILE+'/Downloads/LAMA_Hyper3D_Reference_Pack','environment');
for(const [name,region] of Object.entries({building_facade:[49,70,219,225],turquoise_door:[62,44,182,250],hassan_tower:null,date_palm:null})){
 const pic=sharp(resolve(ref,name+'.png'));
 if(region){
  const [left,top,width,height]=region;
  await pic.extract({left,top,width,height}).webp({quality:96}).toFile(dir+name+'.webp');
 }else{
  // Coverage mask for distant impostors, preserving the original color detail.
  const {data,info}=await pic.ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let i=0;i<data.length;i+=4){
   const [r,g,b]=[data[i],data[i+1],data[i+2]];
   const sat=Math.max(r,g,b)-Math.min(r,g,b);
   data[i+3]=Math.round(255*Math.min(1,Math.max(0,(sat-8)/19,(176-Math.max(r,g,b))/32)));
  }
  await sharp(data,{raw:info}).webp({quality:96,alphaQuality:95}).toFile(dir+name+'.webp');
 }
}
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const coin=await io.read('web/games/subway-runner/assets/coin-ten.glb');
await MeshoptSimplifier.ready;
await coin.transform(dedup(),prune(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.065,error:.015}),
 textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:91}));
const bytes=await io.writeBinary(coin);
const check=await validator.validateBytes(bytes);
if(check.issues.numErrors)throw Error(JSON.stringify(check.issues.messages.slice(0,3)));
const triangles=coin.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((s,p)=>s+p.getIndices().getCount()/3,0);
writeFileSync(dir+'coin-ten.glb',bytes);
writeFileSync(dir+'coin.json',JSON.stringify({triangles,bytes:bytes.length,errors:check.issues.numErrors}));
console.log('Coin',triangles,bytes.length);
await sharp(resolve(ref,'../../Image ChatGPT 20 déc. 2026, 16_19_30.png')).resize(528).webp({quality:89}).toFile(dir+'cover.webp');
