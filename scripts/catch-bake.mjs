// Build-time only. Project each static module into a small depth atlas from
// many directions, then count the visible hemisphere at its vertices.
// The LOD stream references original vertices, including UVs and skin data.
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Matrix3,MeshStandardMaterial,Vector3} from 'three';

function bakeVisibility(parts){
 const box=new Box3();
 for(const {points} of parts)for(const p of points)box.expandByPoint(p);
 const center=box.getCenter(new Vector3()),radius=box.getSize(new Vector3()).length()/2;
 const side=144,depth=new Float32Array(side*side),samples=32;
 for(const m of parts){
  m.light=new Float32Array(m.points.length);m.total=new Float32Array(m.points.length);
  m.projected=m.points.map(()=>new Vector3());
  for(const p of m.points)p.sub(center).multiplyScalar((side/2-2)/Math.max(radius,.00001));
 }
 for(let k=0;k<samples;k++){
  const y=(k+.5)*2/samples-1,r=Math.sqrt(1-y*y),phi=k*2.399963;
  const axis=new Vector3(r*Math.cos(phi),y,r*Math.sin(phi));
  const u=new Vector3(-axis.z,0,axis.x).normalize(),v=axis.clone().cross(u);
  depth.fill(-Infinity);
  for(const {points,projected,indices} of parts){
   points.forEach((p,i)=>projected[i].set(p.dot(u)+side/2,p.dot(v)+side/2,p.dot(axis)));
   for(let i=0;i<indices.length;i+=3){
    const a=projected[indices[i]],b=projected[indices[i+1]],c=projected[indices[i+2]];
    const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-by*cx;
    if(Math.abs(det)<1e-6)continue;
    const x0=Math.ceil(Math.min(a.x,b.x,c.x)),x1=Math.floor(Math.max(a.x,b.x,c.x));
    const y0=Math.ceil(Math.min(a.y,b.y,c.y)),y1=Math.floor(Math.max(a.y,b.y,c.y));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const s=((x-a.x)*cy-(y-a.y)*cx)/det,t=((y-a.y)*bx-(x-a.x)*by)/det;
     if(s<0||t<0||s+t>1)continue;
     const j=y*side+x;
     depth[j]=Math.max(depth[j],a.z+s*(b.z-a.z)+t*(c.z-a.z));
    }
   }
  }
  for(const {projected,normals,light,total} of parts)projected.forEach((p,i)=>{
   const w=Math.max(0,normals[i].dot(axis));
   total[i]+=w;
   if(depth[Math.round(p.y)*side+Math.round(p.x)]<=p.z+1.4)light[i]+=w;
  });
 }
 for(const m of parts)m.ao=Uint8Array.from(m.light,(sum,i)=>Math.round(255*(.58+.42*sum/Math.max(.001,m.total[i]))));
}

function reduce(part,ratio,error){
 const {geo,indices}=part;
 if(indices.length<180)return null;
 const {position,normal,uv}=geo.attributes;
 const pos=new Float32Array(position.count*3),attrs=new Float32Array(position.count*5);
 for(let i=0;i<position.count;i++){
  const j=i*3,k=i*5;
  pos[j]=position.getX(i);pos[j+1]=position.getY(i);pos[j+2]=position.getZ(i);
  attrs[k]=normal.getX(i);attrs[k+1]=normal.getY(i);attrs[k+2]=normal.getZ(i);
  attrs[k+3]=uv?.getX(i)||0;attrs[k+4]=uv?.getY(i)||0;
 }
 const [result]=MeshoptSimplifier.simplifyWithAttributes(indices,pos,3,attrs,5,
  [.02,.02,.02,.05,.05],null,3*Math.floor(indices.length*ratio/3),error);
 if(!result.length||result.length>indices.length*.92)return null;
 const bytes=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(result.buffer,result.byteOffset,result.byteLength),result.length,4);
 return {bytes,count:result.length};
}

export async function bakeCatchMeshes(inputs){
 await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 // Positions and UVs suffice for the bake. Never decode the embedded images.
 loader.register(()=>({name:'geometryOnly',loadMaterial:async()=>new MeshStandardMaterial()}));
 const chunks=[],entries={};
 let offset=0;
 function add(bytes,count){
  const info=[offset,bytes.byteLength,count];
  chunks.push(bytes);offset+=bytes.byteLength;return info;
 }
 for(const [key,data,actor] of inputs){
  const parts=[],glb=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  glb.scene.updateMatrixWorld(true);
  glb.scene.traverse(n=>{
   if(!n.isMesh)return;
   const geo=n.geometry,{position,normal}=geo.attributes;
   const part={geo,indices:Uint32Array.from(geo.index.array)};
   if(!actor){
    const nm=new Matrix3().getNormalMatrix(n.matrixWorld);
    part.points=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(n.matrixWorld));
    part.normals=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(normal,i).applyNormalMatrix(nm));
   }
   parts.push(part);
  });
  if(!actor)bakeVisibility(parts);
  entries[key]=parts.map(part=>{
   const prop=key==='tram-lod'||key==='carpet_barrier-lod';
   const near=prop||key==='zellige_pot'||key==='rug'?null:reduce(part,actor?.53:.56,.004);
   const far=actor||key==='date-palm'?reduce(part,actor?.23:.19,actor?.009:.022):null;
   // Stable mobile action detail. No per-distance topology switching for street modules.
   const street=!actor&&!prop&&['date-palm','teal-door-facade','bougainvillea-lod','medina-shopfront-lod','zellige_pot','lantern','shutter-window'].includes(key)
    ?reduce(part,key==='teal-door-facade'?.30:key==='date-palm'?.22:.42,key==='teal-door-facade'?.018:.025):null;
   return {vertices:part.geo.attributes.position.count,street:street?add(street.bytes,street.count):null,ao:part.ao?add(part.ao,part.ao.length):null,
    near:near?add(near.bytes,near.count):null,far:far?add(far.bytes,far.count):null};
  });
 }
 const header=Buffer.from(JSON.stringify(entries)),size=Buffer.alloc(4);
 size.writeUInt32LE(header.length);
 return Buffer.concat([size,header,...chunks]);
}
