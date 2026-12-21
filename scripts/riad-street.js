import * as T from 'three';
import {sky} from './riad-road.js';
import {HAZARDS} from '../web/chase-simulation.js';

// Build in street coordinates. Each segment is exactly four 7.25m facade bays.
export function assemble(scene,models,layout,d,low){
 sky(scene);
 const ground=new T.Mesh(new T.PlaneGeometry(90,180),new T.MeshStandardMaterial({color:0xb1917a}));
 ground.rotation.x=-Math.PI/2;ground.position.z=-70;ground.receiveShadow=true;scene.add(ground);
 const batches=new Map(),matrix=new T.Matrix4(),cursor=new T.Object3D();
 const pi=Math.PI,TILE=29,span=TILE*3;
 d.placements=[];
 // One shared radial texture for soft ground contact even without a dynamic shadow map.
 const tex=document.createElement('canvas');tex.width=tex.height=64;
 const ctx=tex.getContext('2d'),shade=ctx.createRadialGradient(32,32,1,32,32,32);
 shade.addColorStop(0,'#241424bd');shade.addColorStop(.42,'#29191e6e');shade.addColorStop(1,'#26162400');
 ctx.fillStyle=shade;ctx.fillRect(0,0,64,64);
 const shadow=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),new T.MeshBasicMaterial({
   transparent:true,depthWrite:false,map:new T.CanvasTexture(tex),toneMapped:false
 }));
 const footprint={id:'ground-contact',n:shadow,items:[]};
 batches.set(shadow.uuid,footprint);
 function add(id,x,y,z,angle,height,tint=0xffffff,stretch=1){
  const model=models[id],meta=layout.assets[id];
  const scale=height/meta.dimensions[1];
  cursor.position.set(x,y,z);cursor.scale.set(scale*stretch,scale,scale);
  cursor.rotation.set(0,angle,0);cursor.updateMatrix();
  const pivot=id==='date-palm'?[0,meta.pivot[1],0]:meta.pivot;
  const basis=cursor.matrix.clone().multiply(matrix.makeTranslation(-pivot[0],-pivot[1],-pivot[2]));
  const bounds=new T.Box3();
  const parts=[];
  model.updateMatrixWorld();
  model.traverse(n=>{
   if(!n.isMesh)return;
   const local=new T.Matrix4().multiplyMatrices(basis,n.matrixWorld);
   if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
   bounds.union(n.geometry.boundingBox.clone().applyMatrix4(local));
   parts.push([n,local]);
  });
  // Test the playable height, allowing palm crowns to overhang above headroom.
  let solid=bounds;
  if(id==='date-palm'){
   solid=new T.Box3();
   const pt=new T.Vector3();
   for(const [mesh,m] of parts){
    const a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      pt.fromBufferAttribute(a,i).applyMatrix4(m);
      if(pt.y-bounds.min.y<4)solid.expandByPoint(pt);
    }
   }
  }
  const shift=y>4?0:x<0?Math.min(0,-3.58-solid.max.x):Math.max(0,3.58-solid.min.x);
  const translation=new T.Vector3(shift,y-bounds.min.y,0);
  bounds.translate(translation);
  if(solid!==bounds)solid.translate(translation);
  if(solid.min.y<4&&solid.min.x<3.55&&solid.max.x> -3.55)throw Error('Lane conflict '+id);
  if(['zellige_pot','date-palm','souk-cart'].includes(id)){
   const width=id==='zellige_pot'?1.25:1.7;
   const local=new T.Matrix4().makeScale(width,1,width*.84).setPosition(x+shift,.158,z);
   footprint.items.push({local,tint:0xffffff,z});
  }
  d.placements.push({id,solid:[solid.min.toArray(),solid.max.toArray()],min:bounds.min.toArray(),max:bounds.max.toArray()});
  for(const [n,local] of parts){
   const key=n.uuid;
   if(!batches.has(key))batches.set(key,{id,n,items:[]});
   local.elements[12]+=shift;local.elements[13]+=translation.y;
   batches.get(key).items.push({local,tint,z:local.elements[14]});
  }
 }
 const paints=[0xffdbc5,0xfffaf1,0xe99677,0xfffaf5,0xffe5da,0xfebb8c];
 for(let side of [-1,1]){
  const yaw=-side*pi/2;
  for(let i=0;i<12;i++){
   const z=-7.25*i,style=(i+(side>0?2:0))%6;
   const tint=paints[style],h=[7.9,6.75,8.1,7.35,6.65,8.5][style];
   const front=side*5.65;
   add('sidewalk',side*4.56,0,z,side<0?pi:0,layout.assets.sidewalk.dimensions[1]);
   if(style===1||style===4)add('limewash-wall',side*7.24,0,z,yaw,h+.12,tint,6.88/(h+.12));
   if(style!==1&&style!==4)add('limewash-wall',front,0,z,yaw,h,tint,6.86/h);

   if(style===1||style===4){
    add('medina-shopfront',side*6.15,0,z,yaw,7.48,tint,.998);
   }else if(models.front&&(style===0||style===3)){
    add('front',side*5.48,.01,z,yaw,h,tint,7.3/h);
    add('doorway',side*5.42,.01,z,yaw,3.01);
    add('iron-balcony',side*5.08,3.75,z,yaw,1.08);
    add('rug',side*5.39,.4,z+2.25,yaw,2.12);
   }else{
    add('arched-door',side*5.43,0,z+.65,yaw,3.02,style%2?0xffbc86:0x8df8eb);
    for(const dz of [-1.7,1.65])add('shutter-window',side*5.33,3.38,z+dz,yaw,1.97,tint);
    if(style!==3)add('iron-balcony',side*5.14,2.9,z-1.65,yaw,1.12);
    if(style===2||style===5)add('striped-awning',side*4.97,2.62,z+.3,yaw,1);
    if(style!==0)add('rug',side*5.42,.53,z-1.68,yaw,2.08,style===2?0xff9c7b:0xffffff);
   }
   add('lantern',side*5.03,2.57,z+2.4,yaw,.73);
   if(i%3===0)add('flag',side*5.29,h-.28,z+.8,yaw,2.1);
   const pz=z-2.8;
   add('zellige_pot',side*4.37,.151,pz,0,.80);
   add('bougainvillea',side*4.37,.76,pz,i*1.1,1.16,style%2?0xffbdce:0xffffff);
   if(style!==1&&style!==4)add('bougainvillea',side*5.22,2.54,z-1.65,i,2.54);
   if(style===1||style===5||style===3&&side>0)add('date-palm',side*4.36,.15,z+1.72,side*1.49+i*.013,7.55+style*.38);
   if(side<0&&style===5)add('souk-cart',-4.45,.15,z+.35,yaw,1.73);
  }
 }
 if(models['hassan-tower']){
 const tower=models['hassan-tower'].clone();
 tower.scale.setScalar(12.8/layout.assets['hassan-tower'].dimensions[1]);
 tower.position.set(3.85,0,-50);tower.rotation.y=-.18;scene.add(tower);
 }
 // Layer projecting rooflines beyond the playable view, behind the haze.
 for(let i=-1;i<=1;i++){
  const facade=(models.front||models['medina-shopfront']).clone();
  facade.scale.setScalar(.77);facade.position.set(i*5.58,-1.6-Math.abs(i%3)*.4,-59);
  scene.add(facade);
 }
 const groups=[];
 for(const {id,n,items} of batches.values()){
  const batch=new T.InstancedMesh(n.geometry,n.material,items.length);
  batch.name=id;batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.castShadow=!low&&['date-palm','striped-awning','bougainvillea','iron-balcony'].includes(id);
  batch.receiveShadow=!low;scene.add(batch);
  for(const item of items)item.color=new T.Color(item.tint);
  groups.push({id,batch,items});
 }
 const visible=low?40:52;
 function update(distance){
  for(const {batch,items,id} of groups){
   let count=0;
   const limit=id==='sidewalk'?54:id==='limewash-wall'?61:id==='bougainvillea'?(low?19:28):['zellige_pot','lantern','rug','souk-cart','iron-balcony','shutter-window'].includes(id)?(low?15:26):visible;
   for(const item of items){
    let z=item.z+distance;z-=span*Math.ceil((z-11)/span);
    if(z< -limit||z>(id==='sidewalk'||id==='limewash-wall'||id==='front'?5:3.5))continue;
    item.local.elements[14]=z;
    batch.setMatrixAt(count,item.local);batch.setColorAt(count++,item.color);
   }
   batch.count=count;batch.instanceMatrix.needsUpdate=true;
   if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
  }
 }
 update(0);
 return {update,props(base){
  return {create(kind){
   const key={bus:'tram',train:'tram',crate:'carpet_barrier'}[kind];
   if(!key)return base.create(kind);
   const group=new T.Group(),model=models[key].clone(),h=HAZARDS[kind],{pivot,dimensions}=layout.assets[key];
   model.position.fromArray(pivot).multiplyScalar(-1);
   group.add(model);
   group.scale.set(h.width/dimensions[0],h.height/dimensions[1],h.depth/dimensions[2]);
   group.traverse(n=>{if(n.isMesh)n.castShadow=!low});
   const contact=shadow.clone();
   contact.position.y=.054/group.scale.y;contact.scale.set(dimensions[0]*1.65,1,dimensions[2]*1.42);
   group.name=key;
   const box=new T.Box3().setFromObject(group,true),extent=box.getSize(new T.Vector3());
   if(Math.abs(box.min.y)>.01||extent.distanceTo(new T.Vector3(h.width,h.height,h.depth))>.025)throw Error('Unexpected collider '+kind);
   group.add(contact);
   (d.colliders??={})[kind]={id:key,size:extent.toArray(),base:box.min.y};
   return group;
  }};
 }};
}
