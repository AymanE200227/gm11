// Install the isolated tool dependencies under output/riad before running.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const dir='output/riad/',require=createRequire(new URL('../output/riad/package.json',import.meta.url));
const {NodeIO,getBounds}=require('@gltf-transform/core');
const {ALL_EXTENSIONS}=require('@gltf-transform/extensions');
const {dedup,prune,weld,simplify,meshopt,textureCompress}=require('@gltf-transform/functions');
const {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier}=require('meshoptimizer');
const validator=require('gltf-validator');
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const manifest=existsSync(dir+'manifest.json')?JSON.parse(readFileSync(dir+'manifest.json')):{};
const refs={"tram":{"reference":"environment/tram.png","generation":"8855df55-4c90-4d9e-836d-6920700f406b"},"catcher_burgundy":{"reference":"characters/catcher_burgundy.png","generation":"89d7866d-d080-4a89-9143-b67c816960b4"},"zellige_pot":{"reference":"environment/zellige_pot.png","generation":"55fd22a3-c747-43b3-b5d2-0fec5693d3ef"},"bougainvillea":{"reference":"environment/bougainvillea.png","generation":"6d46cca6-9e53-42aa-9ec1-2e91a595948d"},"carpet_barrier":{"reference":"gameplay/carpet_barrier.png","generation":"3363a926-d210-42e1-8e69-3228cb3e38e9"}};
for(const id of process.argv.slice(2)){
 const lod=id.endsWith('-lod'),base=lod?id.slice(0,-4):id;
 const src=lod?manifest[base].src:existsSync(dir+id+'-clean.glb')?dir+id+'-clean.glb':'output/street/modules/'+id+'.glb';
 const doc=await io.read(src);
 if(id==='teal-door-facade'){
  const nodes=doc.getRoot().listNodes(),facade=nodes.find(node=>node.getName()==='Teal Door Facade');
  if(!facade?.getMesh())throw Error('Missing the approved Blender facade export node');
  for(const node of nodes)if(node!==facade)node.dispose();
  for(const scene of doc.getRoot().listScenes())if(!scene.listChildren().length)scene.dispose();
  refs[id]={reference:'01_HYPER3D_UPLOADS/ENV_01_teal_door_facade.png',
   generation:'c5088923-017a-4eaf-b85a-24c9c4ac70ef',referenceHash:'0d985f5856f0351c8273d94a5084e9a34b0ec9eadc36e7a770015b515ab9a791'};
 }
 const high=['tram','medina-shopfront','carpet_barrier','hassan-tower'].includes(id);
 await doc.transform(dedup(),prune(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:lod?.105:high?.65:.38,error:lod?.03:.003}),
 textureCompress({encoder:sharp,targetFormat:'webp',resize:lod?[256,256]:high?[1024,1024]:[512,512],quality:85}));
 const check=await validator.validateBytes(await io.writeBinary(doc),{maxIssues:15});
 if(check.issues.numErrors)throw Error(id+JSON.stringify(check.issues.messages.slice(0,3)));
 await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
 const bytes=await io.writeBinary(doc);
 const decoded=await io.readBinary(bytes),root=decoded.getRoot();
 const {min,max}=getBounds(root.listScenes()[0]);
 const triangles=root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((a,p)=>a+p.getIndices().getCount()/3,0);
 manifest[id]={...refs[base],src,id,node:id==='teal-door-facade'?'Teal Door Facade':base,lod:lod?1:0,triangles,bytes:bytes.length,hash:createHash('sha256').update(bytes).digest('hex'),
 dimensions:max.map((v,i)=>v-min[i]),pivot:min.map((v,i)=>i===1?v:(v+max[i])/2),materials:root.listMaterials().map(m=>m.getName()),
 validation:{preCompressionErrors:check.issues.numErrors,warnings:check.issues.numWarnings},status:'review',license:'pending release review'};
 writeFileSync(dir+id+'-web.glb',bytes);
 writeFileSync(dir+'manifest.json',JSON.stringify(manifest,null,2));
 console.log(id,triangles,bytes.length);
}
