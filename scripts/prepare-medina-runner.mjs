import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {medinaImportedClips} from '../web/medina-animation-catalog.js';

const [input,materialInput,output='web/games/moroccan-rail-runner/assets/character/medina-runner.glb.gz',...donorPaths]=process.argv.slice(2);
if(!input||!materialInput)throw Error('Usage: node scripts/prepare-medina-runner.mjs <base.glb> <base_basic_pbr.glb> [output.glb.gz] [animation donor GLBs...]');
function readGlb(path){
  const source=readFileSync(path);
  const jsonEnd=20+source.readUInt32LE(12);
  assert.equal(source.readUInt32LE(0),0x46546c67);
  assert.equal(source.readUInt32LE(4),2);
  assert.equal(source.readUInt32LE(jsonEnd+4),0x004e4942);
  return {source,doc:JSON.parse(source.toString('utf8',20,jsonEnd)),data:source.subarray(jsonEnd+8)};
}
const {source,doc,data}=readGlb(input);
const painted=readGlb(materialInput);
const sourceSha256=createHash('sha256').update(source).digest('hex');
assert.equal(doc.meshes.length,1);
assert.equal(doc.meshes[0].primitives.length,1);
assert.equal(doc.buffers.length,1);
const primitive=doc.meshes[0].primitives[0];
const attributes=primitive.attributes;
const views=doc.bufferViews;
const sourceBind=attributeBytes({doc,data},doc.skins[0].inverseBindMatrices);
const count=doc.accessors[attributes.POSITION].count;
const droppedAccessors=new Set();
const droppedViews=new Set();
const paintedPrimitive=painted.doc.meshes[0].primitives[0];
function bytesAt(buffer,view){
  const start=view.byteOffset??0;
  return buffer.subarray(start,start+view.byteLength);
}
function attributeBytes(model,accessor){
  return bytesAt(model.data,model.doc.bufferViews[model.doc.accessors[accessor].bufferView]);
}
for(const key of ['POSITION','TEXCOORD_0']){
  assert.ok(attributeBytes({doc,data},attributes[key]).equals(attributeBytes(painted,paintedPrimitive.attributes[key])),key+' mismatch');
}
assert.ok(attributeBytes({doc,data},primitive.indices).equals(attributeBytes(painted,paintedPrimitive.indices)),'Topology mismatch');
assert.equal(doc.materials.length,1);
assert.equal(painted.doc.materials.length,1);
assert.ok(!doc.images?.length);

function skinOffset(key,set,componentType){
  const index=attributes[key+'_'+set];
  const accessor=doc.accessors[index],view=views[accessor.bufferView];
  assert.equal(accessor.count,count);
  assert.equal(accessor.type,'VEC4');
  assert.equal(accessor.componentType,componentType);
  assert.ok(!accessor.sparse&&!view.byteStride);
  if(set>0){
    delete attributes[key+'_'+set];
    droppedAccessors.add(index);
    droppedViews.add(accessor.bufferView);
  }
  return (view.byteOffset??0)+(accessor.byteOffset??0);
}

// r180 skinning consumes JOINTS_0 / WEIGHTS_0. Fold the source sets into
// the four strongest influences without changing the surface or bind pose.
const joints=[0,1,2].map(set=>skinOffset('JOINTS',set,5121));
const weights=[0,1,2].map(set=>skinOffset('WEIGHTS',set,5126));
let truncated=0,maxDropped=0;
for(let i=0;i<count;i++){
  const influences=new Map();
  for(let set=0;set<3;set++)for(let slot=0;slot<4;slot++){
    const joint=data[joints[set]+4*i+slot];
    const weight=data.readFloatLE(weights[set]+16*i+4*slot);
    assert.ok(Number.isFinite(weight)&&weight>=0);
    if(weight>0)influences.set(joint,(influences.get(joint)??0)+weight);
  }
  const ranked=[...influences].sort((a,b)=>b[1]-a[1]);
  const strongest=ranked.slice(0,4);
  const total=strongest.reduce((sum,[,weight])=>sum+weight,0);
  assert.ok(total>0);
  if(ranked.length>4){
    truncated++;
    maxDropped=Math.max(maxDropped,ranked.slice(4).reduce((sum,[,weight])=>sum+weight,0));
  }
  for(let slot=0;slot<4;slot++){
    const [joint,weight]=strongest[slot]??[0,0];
    data[joints[0]+4*i+slot]=joint;
    data.writeFloatLE(weight/total,weights[0]+16*i+4*slot);
  }
}

const newViews=new Map(),chunks=[];
let offset=0;
function packView(view,buffer){
  chunks.push(bytesAt(buffer,view));
  const packed={...view,byteOffset:offset};
  const padding=(4-view.byteLength%4)%4;
  if(padding)chunks.push(Buffer.alloc(padding));
  offset+=view.byteLength+padding;
  return packed;
}
doc.bufferViews=views.flatMap((view,index)=>{
  if(droppedViews.has(index))return [];
  newViews.set(index,newViews.size);
  return [packView(view,data)];
});
doc.materials=painted.doc.materials;
doc.textures=painted.doc.textures;
doc.samplers=painted.doc.samplers;
const textureNames=['runner-normal.png','runner-diffuse.png','runner-metal-rough.png'];
assert.equal(painted.doc.images.length,textureNames.length);
mkdirSync(dirname(output),{recursive:true});
doc.images=painted.doc.images.map(({name,mimeType,bufferView},i)=>{
  assert.equal(mimeType,'image/png');
  const uri=textureNames[i];
  writeFileSync(join(dirname(output),uri),bytesAt(painted.data,painted.doc.bufferViews[bufferView]));
  return {name,mimeType,uri};
});
const newAccessors=new Map();
doc.accessors=doc.accessors.filter((accessor,index)=>{
  if(droppedAccessors.has(index))return false;
  assert.ok(newViews.has(accessor.bufferView)&&!accessor.sparse);
  newAccessors.set(index,newAccessors.size);
  accessor.bufferView=newViews.get(accessor.bufferView);
  return true;
});
for(const name of Object.keys(attributes))attributes[name]=newAccessors.get(attributes[name]);
primitive.indices=newAccessors.get(primitive.indices);
for(const skin of doc.skins)skin.inverseBindMatrices=newAccessors.get(skin.inverseBindMatrices);
for(const animation of doc.animations)for(const sampler of animation.samplers){
  sampler.input=newAccessors.get(sampler.input);
  sampler.output=newAccessors.get(sampler.output);
}
const imported=[];
for(const path of donorPaths){
  const donor=readGlb(path);
  assert.deepEqual(donor.doc.nodes,doc.nodes,'Animation donor has a different bind hierarchy');
  assert.deepEqual(donor.doc.skins[0].joints,doc.skins[0].joints);
  assert.ok(attributeBytes(donor,donor.doc.skins[0].inverseBindMatrices).equals(sourceBind),'Inverse bind matrices differ');
  const accessors=new Map(),bufferViews=new Map();
  const copyAccessor=index=>{
    if(accessors.has(index))return accessors.get(index);
    const accessor=donor.doc.accessors[index],view=accessor.bufferView;
    if(!bufferViews.has(view)){
      bufferViews.set(view,doc.bufferViews.length);
      doc.bufferViews.push(packView(donor.doc.bufferViews[view],donor.data));
    }
    const id=doc.accessors.length;
    doc.accessors.push({...accessor,bufferView:bufferViews.get(view)});
    accessors.set(index,id);
    return id;
  };
  for(const clip of donor.doc.animations??[]){
    const name=medinaImportedClips[clip.name];
    if(!name)continue;
    assert.ok(!doc.animations.some(animation=>animation.name===name),'Duplicate clip '+name);
    doc.animations.push({...clip,name,samplers:clip.samplers.map(sampler=>({
      ...sampler,input:copyAccessor(sampler.input),output:copyAccessor(sampler.output),
    }))});
    imported.push({source:clip.name,name});
  }
}
doc.buffers[0].byteLength=offset;

const json=Buffer.from(JSON.stringify(doc));
const paddedJson=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.alloc(20);
source.copy(header,0,0,20);
header.writeUInt32LE(28+paddedJson.length+offset,8);
header.writeUInt32LE(paddedJson.length,12);
const binHeader=Buffer.alloc(8);
binHeader.writeUInt32LE(offset);
binHeader.writeUInt32LE(0x004e4942,4);
const compressed=gzipSync(Buffer.concat([header,paddedJson,binHeader,...chunks]),{level:6});
writeFileSync(output,compressed);
console.log(JSON.stringify({output,vertices:count,triangles:doc.accessors[primitive.indices].count/3,
  joints:doc.skins[0].joints.length,clips:doc.animations.map(clip=>clip.name),maps:doc.images.map(image=>image.name),truncated,maxDropped,
  sourceBytes:source.length,bytes:compressed.length,sourceSha256,imported,
  materialSha256:createHash('sha256').update(painted.source).digest('hex'),
  sha256:createHash('sha256').update(compressed).digest('hex')},null,2));
