import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Single diffuse atlas for the mobile street's opaque modules. Preserve
// original world-space vertices, UVs, normals, baked AO and material tints.
// This is real 3D geometry at EVERY distance, not camera-facing impostors.
export function atlasStreet(models,report){
 const ids=['sidewalk','limewash-wall','arched-door','medina-shopfront','shutter-window','iron-balcony','striped-awning','lantern','teal-door-facade'];
 // Single-material props already cost one draw. Keep their native UVs and
 // full-resolution maps instead of needlessly re-atlasing foliage or pottery.
 const native=['date-palm','bougainvillea','zellige_pot','flag','rug','souk-cart'];
 const textures=new Map();
 for(const id of ids)models[id]?.traverse(n=>{
  if(n.isMesh&&n.material.map&&!n.material.transparent)textures.set(n.material.map,textures.size+1);
 });
 // Map indices must stay stable even when repeated material textures are shared.
 let next=1;for(const key of textures.keys())textures.set(key,next++);
 const grid=Math.ceil(Math.sqrt(textures.size+1)),tile=512,pad=8,size=grid*tile;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
 const inset=tile-pad*2;
 for(const [map,index] of textures){
  const img=map.image,x=index%grid*tile,y=Math.floor(index/grid)*tile;
  if(!img?.width||!img.height)throw Error('Atlas texture missing');
  // Extend the border into the gutter to preserve mipmap filtering.
  ctx.drawImage(img,x+pad,y+pad,inset,inset);
  ctx.drawImage(img,0,0,1,img.height,x,y+pad,pad,inset);
  ctx.drawImage(img,img.width-1,0,1,img.height,x+tile-pad,y+pad,pad,inset);
  ctx.drawImage(canvas,x,y+pad,tile,1,x,y,tile,pad);
  ctx.drawImage(canvas,x,y+tile-pad-1,tile,1,x,y+tile-pad,tile,pad);
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4;
 const material=new T.MeshLambertMaterial({map,vertexColors:true,side:T.FrontSide});
 const foliage=material.clone();foliage.side=T.DoubleSide;
 const decor=foliage.clone();decor.transparent=true;decor.depthWrite=true;decor.forceSinglePass=true;
 // Smooth alpha fade to fog, not a swapped image. Far decoration
 // can become invisible smoothly before it is removed from the instance list.
 decor.onBeforeCompile=shader=>{
  shader.vertexShader='varying float streetDepth;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nstreetDepth=-mvPosition.z;');
  shader.fragmentShader='varying float streetDepth;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float coverage=1.-smoothstep(32.,47.,streetDepth);
   diffuseColor.a*=coverage;
   #include <opaque_fragment>`);
 };
 decor.customProgramCacheKey=()=> 'catch-decor-fade-v2';
 const solidDecor=decor.clone();solidDecor.side=T.FrontSide;solidDecor.onBeforeCompile=decor.onBeforeCompile;solidDecor.customProgramCacheKey=decor.customProgramCacheKey;
 for(const id of native)models[id]?.traverse(n=>{
  if(!n.isMesh)return;
  const m=n.material.clone();m.transparent=true;m.depthWrite=true;m.forceSinglePass=true;
  m.onBeforeCompile=decor.onBeforeCompile;m.customProgramCacheKey=decor.customProgramCacheKey;
  n.material=m;
 });
 const decorIds=new Set(['date-palm','bougainvillea','zellige_pot','flag','lantern','rug','souk-cart']);
 let modules=0,parts=0;
 const tint=new T.Color(),v=new T.Vector2();
 for(const id of ids){
  const model=models[id];if(!model)continue;
  model.updateMatrixWorld(true);const pieces=[];
  model.traverse(n=>{
   if(!n.isMesh)return;
   const source=n.geometry,geo=new T.BufferGeometry(),p=source.attributes.position,count=p.count;
   const positions=new Float32Array(count*3),normals=new Float32Array(count*3),normal=source.attributes.normal;
   const colors=new Float32Array(count*3),uvs=new Float32Array(count*2),uv=source.attributes.uv;
   const slot=textures.get(n.material.map)||0,tx=slot%grid*tile+pad,ty=Math.floor(slot/grid)*tile+pad;
   const c=source.attributes.color;
   if(slot)n.material.map.updateMatrix();
   for(let j=0;j<count;j++){
    positions[j*3]=p.getX(j);positions[j*3+1]=p.getY(j);positions[j*3+2]=p.getZ(j);
    normals[j*3]=normal.getX(j);normals[j*3+1]=normal.getY(j);normals[j*3+2]=normal.getZ(j);
    if(c)tint.fromBufferAttribute(c,j);else tint.copy(n.material.color);
    colors[j*3]=tint.r;colors[j*3+1]=tint.g;colors[j*3+2]=tint.b;
    if(uv&&slot){
     v.fromBufferAttribute(uv,j);
     v.applyMatrix3(n.material.map.matrix);
     // Source components use normalized GLTF UVs. Preserve clamp sampling.
     v.x=T.MathUtils.clamp(v.x,0,1);v.y=T.MathUtils.clamp(v.y,0,1);
     if(n.material.map.flipY)v.y=1-v.y;
    }else v.set(.5,.5);
    uvs[j*2]=(tx+v.x*inset)/size;uvs[j*2+1]=(ty+v.y*inset)/size;
   }
   geo.setAttribute('position',new T.BufferAttribute(positions,3));
   geo.setAttribute('normal',new T.BufferAttribute(normals,3));
   geo.setAttribute('color',new T.BufferAttribute(colors,3));
   geo.setAttribute('uv',new T.BufferAttribute(uvs,2));
   geo.setIndex(source.index.clone());
   geo.applyMatrix4(n.matrixWorld);
   pieces.push(geo);
  });
  const merged=mergeGeometries(pieces);
  for(const g of pieces)g.dispose();
  if(!merged)throw Error('Cannot batch street module '+id);
  const mesh=new T.Mesh(merged,decorIds.has(id)?(id==='date-palm'||id==='bougainvillea'?decor:solidDecor):id==='striped-awning'?foliage:material);
  mesh.name=id;models[id]=mesh;modules++;parts+=pieces.length;
 }
 report.atlas={size,modules,parts,realGeometry:true};
 return map;
}
