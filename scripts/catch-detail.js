import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export async function readDetail(meta){
 const [response]=await Promise.all([fetch(meta.path),MeshoptDecoder.ready]);
 if(!response.ok)throw Error('Missing detail stream');
 const buffer=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==meta.hash)throw Error('Stale detail stream');
 const size=new DataView(buffer).getUint32(0,true);
 const entries=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
 const bytes=([at,length])=>new Uint8Array(buffer,4+size+at,length);
 return (id,index,count)=>{
  const data=entries[id]?.[index];
  if(!data||data.vertices!==count)throw Error('Mesh changed: '+id+' '+index);
  function indices(info){
   if(!info)return null;
   const array=count<65535?new Uint16Array(info[2]):new Uint32Array(info[2]);
   MeshoptDecoder.decodeIndexBuffer(new Uint8Array(array.buffer),array.length,array.BYTES_PER_ELEMENT,bytes(info));
   return new T.BufferAttribute(array,1);
  }
  return {ao:data.ao&&bytes(data.ao),near:indices(data.near),far:indices(data.far)};
 };
}

// Retain normals, UVs, weights, bind poses and all four skin influences.
// Only the triangle list changes between levels.
function withIndex(source,index){
 if(!index||index===source.index)return source;
 const g=new T.BufferGeometry();
 for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,attr);
 g.setIndex(index);
 g.boundingBox=source.boundingBox;g.boundingSphere=source.boundingSphere;
 return g;
}
export function rivalDetail(node,key,read){
 const original=node.geometry;
 const {near,far}=read(key,0,original.attributes.position.count);
 const close=withIndex(original,near),distant=withIndex(close,far);
 node.geometry=close;
 let reduced=false;
 return {
  select(z){
   if(z< -5.5)reduced=true;
   else if(z> -4.5)reduced=false;
   node.geometry=reduced?distant:close;
  },
  dispose(){
   if(distant!==close)distant.dispose();
   if(close!==original)close.dispose();
  }
 };
}

// Combine the paint-only submeshes of each module. Keep UV-mapped pieces
// separate, so door tiles and textiles retain the original texture resolution.
export function prepareModule(model,id,streamKey,read,report){
 const solid=[],nodes=[];
 model.traverse(n=>{if(n.isMesh)nodes.push(n)});
 for(const [i,n] of nodes.entries()){
  const g=n.geometry,m=n.material,p=g.attributes.position;
  const {ao,near,far}=read(streamKey,i,p.count);
  const colors=new Uint8Array(p.count*3),tint=new T.Color();
  for(let j=0;j<p.count;j++){
   if(g.attributes.color)tint.fromBufferAttribute(g.attributes.color,j);
   else tint.setRGB(1,1,1);
   tint.multiply(m.color).multiplyScalar(ao[j]/255);
   colors[j*3]=Math.min(255,Math.round(255*tint.r));
   colors[j*3+1]=Math.min(255,Math.round(255*tint.g));
   colors[j*3+2]=Math.min(255,Math.round(255*tint.b));
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3,true));
  const plain=!m.map&&!m.transparent&&!m.emissiveMap&&!m.emissive?.getHex();
  const prop=id==='tram'||id==='carpet_barrier';
  if(prop){
   n.material=m.clone();n.material.color.setHex(0xffffff);n.material.vertexColors=true;
   continue;
  }
  n.material=new T.MeshLambertMaterial({vertexColors:true,map:m.map,side:m.side,alphaTest:m.alphaTest,
   emissive:m.emissive,emissiveMap:m.emissiveMap,transparent:m.transparent,opacity:m.opacity});
  if(near&&!['zellige_pot','rug'].includes(id))g.setIndex(near);
  // Long-range trees stay three-dimensional above the distant shop layer.
  if(far&&id==='date-palm'){
   n.farGeometry=withIndex(g,far);
   report.distanceMeshes++;
  }
  if(plain&&!n.farGeometry)solid.push(n);
 }
 const first=solid[0];
 if(solid.length<2||!solid.every(n=>n.parent===first.parent&&n.matrix.equals(first.matrix)&&n.material.side===first.material.side))return;
 const pieces=solid.map(n=>{
  const part=new T.BufferGeometry();
  for(const key of ['position','normal','color']){
   const a=n.geometry.attributes[key],v=new Float32Array(a.count*3);
   for(let i=0;i<a.count;i++){
    v[3*i]=a.getX(i);v[3*i+1]=a.getY(i);v[3*i+2]=a.getZ(i);
   }
   part.setAttribute(key,new T.BufferAttribute(v,3));
  }
  part.setIndex(n.geometry.index);return part;
 });
 const merged=mergeGeometries(pieces);
 if(!merged)return;
 first.geometry=merged;
 for(const n of solid.slice(1)){n.removeFromParent();n.material.dispose()}
 report.merged+=solid.length-1;
}

export function warmObstacles(scene,factory,pool,actors,camera){
 const prior=actors.map(a=>a.root.visible);
 for(const actor of actors)actor.root.visible=true;
 camera.position.set(0,2.5,5);camera.lookAt(0,1,-8);
 const primed=[];
 for(const [i,kind] of ['bus','train','car','crate','bar'].entries()){
  const model=factory.create(kind);
  model.userData.kind=kind;
  model.position.set(0,0,-6-i*4);
  scene.add(model);
  primed.push(model);
  pool.set(kind,[model]);
 }
 return ()=>{
  for(const model of primed)model.visible=false;
  actors.forEach((a,i)=>a.root.visible=prior[i]);
 };
}

// Count submitted frames separately from optional camera projections.
export function frameStats(renderer){
 const label=document.createElement('output');
 label.style.cssText='position:fixed;top:22%;left:4px;background:#071b24df;color:white;border-radius:6px;padding:4px 6px;z-index:10;font:11px monospace;pointer-events:none;direction:ltr';
 label.hidden=true;document.body.append(label);
 const samples=[],report=window.daylightReport;
 let last=0,start=0,base=0;
 return state=>{
  if(state!=='playing'||document.hidden){
   start=last=0;samples.length=0;label.hidden=true;return;
  }
  const now=performance.now(),projected=report.resolution?.projected||0;
  if(!last){start=last=now;base=projected;return}
  samples.push(now-last);last=now;
  const elapsed=now-start;
  if(elapsed<1500)return;
  samples.sort((a,b)=>a-b);
  const fps=Math.round((samples.length-(projected-base))*1000/elapsed);
  const p95=Math.round(samples[Math.ceil(samples.length*.95)-1]);
  const {width,height}=renderer.domElement;
  report.timing={fps,p95,width,height};
  label.hidden=false;label.textContent=fps+' FPS · p95 '+p95+' ms · '+width+'×'+height;
  start=now;base=projected;samples.length=0;
 };
}
