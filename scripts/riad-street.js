import * as T from 'three';
import {createSunShade} from './catch-sun-shade.js';
import {bakeFronts} from './catch-facades.js';
import {kasbahHorizon} from './catch-horizon.js';
import {sky} from './riad-road.js';
import {createStreetLighting} from './catch-lighting.js';
import {HAZARDS} from '../web/chase-simulation.js';

// The reference puts the first full facade at 2.5 m and repeats 5 m bays.
export function assemble(scene,models,layout,d,low,quality,renderer){
 const action=!!scene.userData.actionStreet;
 const adaptive=quality==='adaptive'||quality==='smooth';
 scene.userData.adaptiveStreet=adaptive;
 sky(scene);
 for(const light of [...scene.children])if(light.isPointLight&&!light.intensity)scene.remove(light);
 scene.fog.far=action?64:72;
 if(action){scene.fog.near=34;for(const l of scene.children){
  if(l.isHemisphereLight)l.intensity=1.32;
  if(l.isDirectionalLight)l.intensity=l.position.x<0?3.1:.68;
 }}
 const ground=new T.Mesh(new T.PlaneGeometry(90,180),new T.MeshBasicMaterial({color:0xb1917a}));
 ground.rotation.x=-Math.PI/2;ground.position.z=-70;ground.renderOrder=5;scene.add(ground);
 const batches=new Map(),matrix=new T.Matrix4(),cursor=new T.Object3D();
 const pi=Math.PI,bay=5,bayCount=18,span=bayCount*bay;
 const wrap=z=>z-span*Math.ceil((z-15)/span);
 const lanterns=[],palms=[];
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
 let current;
 const retained=new Set(['sidewalk','limewash-wall','date-palm']);
 function add(id,x,y,z,angle,height,tint=0xffffff,stretch=1,length=1){
  const model=models[id],meta=layout.assets[id];
  const scale=height/meta.dimensions[1];
  cursor.position.set(x,y,z);cursor.scale.set(scale*stretch,scale,scale*length);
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
   footprint.items.push({local,tint:0xffffff,z,near:.9,far:-.9});
  }
  d.placements.push({id,solid:[solid.min.toArray(),solid.max.toArray()],min:bounds.min.toArray(),max:bounds.max.toArray()});
  for(const [n,local] of parts){
   const key=n.uuid;
   if(!batches.has(key))batches.set(key,{id,n,items:[]});
   local.elements[12]+=shift;local.elements[13]+=translation.y;
   // Keep each architectural module together when it scrolls. A shopfront
   // may have one mesh origin for the entire building and many visible parts.
   batches.get(key).items.push({bay:!retained.has(id)?current:null,bounds,local,tint,z,anchorOffset:local.elements[14]-z,near:bounds.max.z-z,far:bounds.min.z-z});
  }
 }
 const paints=[0xffdbc5,0xfffaf1,0xe99677,0xfffaf5,0xffe5da,0xfebb8c];
 for(let side of [-1,1]){
  const yaw=-side*pi/2;
  for(let i=0;i<bayCount;i++){
   const z=-bay*(i+.5),style=(i+(action?(side>0?3:5):(side>0?2:0)))%6;
   const tint=paints[style],h=[7.3,6.8,7.5,7.4,5.5,7.4][style];
   current={i,z,side};
   const front=side*5.65;
   const [curbWidth,curbHeight,curbLength]=layout.assets.sidewalk.dimensions;
   add('sidewalk',side*4.275,0,z,side<0?pi:0,.16,0xffffff,
    1.35/curbWidth*curbHeight/.16,bay/curbLength*curbHeight/.16);
   const wall=layout.assets['limewash-wall'].dimensions;
   if(action){
    // One structural frontage per 5 m bay. The decorative footprints use
    // separate sockets: planter at bay edge, palm at alternate bay center.
    const paint=[0xffdfc3,0xfff3dc,0xffe4ce,0xfffaf0,0xffebd7,0xffdfc1][style];
    const relief=style===0&&models['teal-door-facade'];
    const shop=style===1||style===4;
    // Continuous recessed real wall closes the gaps between authored fronts.
    // It is behind the deepest shopfront, never coplanar with the display face.
    add('limewash-wall',side*7.55,0,z,yaw,7.6,paint,(bay+.034)/wall[0]*wall[1]/7.6);
    if(relief){
     const a=layout.assets['teal-door-facade'].dimensions;
     add('teal-door-facade',side*5.19,.16,z,yaw,7.3,0xffffff,bay/a[0]*a[1]/7.3);
    }else if(shop){
     const a=layout.assets['medina-shopfront'].dimensions;
     add('medina-shopfront',side*6.32,.16,z,yaw,6.8,paint,bay/a[0]*a[1]/6.8);
    }else{
     add('limewash-wall',side*5.28,0,z,yaw,7.1,paint,bay/wall[0]*wall[1]/7.1);
     add('arched-door',side*5.13,.16,z+.65,yaw,3.0,style===2?0x92d7ce:0xffe1b4);
     add('shutter-window',side*5.04,3.54,z+.65,yaw,1.58,0xfff6e1);
     if(style===3)add('striped-awning',side*4.96,2.84,z+.65,yaw,.76);
    }
    if(style===2||style===5){
     add('lantern',side*4.81,2.76,z-1.40,yaw,.62);
    }
    if(style===0||style===3){
     const pz=z-1.62;
     add('zellige_pot',side*4.38,.16,pz,0,.79);
     add('bougainvillea',side*4.38,.90,pz,side*.7,1.05);
    }else if(style===2||style===5){
     add('date-palm',side*4.78,.16,z-1.35,side*1.49,7.35);
     if(side<0)palms.push(z-1.35);
    }
    if(style===4&&i%6===4)add('flag',side*5.2,6.1,z+.6,yaw,1.7);
    continue;
   }
   const shop=style===1||style===4;
   const hasRelief=style===0&&models['teal-door-facade'];
   add('limewash-wall',shop?side*6.9:hasRelief?side*5.93:front,0,z,yaw,h,tint,(bay+.012)/wall[0]*wall[1]/h);
   // A masonry return behind each front closes the depth step between bays.
   // It shares the facade material and stays entirely outside the sidewalk.
   add('limewash-wall',side*6.49,0,z+bay/2,side>0?0:pi,h,0xc8ab93,2.19/wall[0]*wall[1]/h);

   if(shop){
    const shopSize=layout.assets['medina-shopfront'].dimensions;
    add('medina-shopfront',side*6.1,0,z,yaw,h,0xfff4e5,5/shopSize[0]*shopSize[1]/h);
   }else if(hasRelief){
    add('teal-door-facade',side*5.48,.16,z,yaw,7.3);
   }else if(models.front&&(style===0||style===3)){
    add('front',side*5.48,.16,z,yaw,h,0xffffff,7.3/h);
    if(style===3)add('rug',side*5.36,.53,z-1.7,yaw,1.83);
   }else{
    add('arched-door',side*5.43,0,z+.65,yaw,3.02,style%2?0xffbc86:0x8df8eb);
    for(const dz of [-1.7,1.65])add('shutter-window',side*5.33,3.38,z+dz,yaw,1.97,tint);
    if(style!==3)add('iron-balcony',side*5.14,2.9,z-1.65,yaw,1.12);
    if(style===2||style===5)add('striped-awning',side*4.97,2.62,z+.3,yaw,1);
    if(style!==0)add('rug',side*5.42,.53,z-1.68,yaw,2.08,style===2?0xff9c7b:0xffffff);
   }
   add('lantern',side*5.03,2.68,z+1.72,yaw,.75);
   lanterns.push({x:side*5.03,z:z+1.72,color:new T.Color([0xffc477,0xf8ad71,0xffd58c][i%3])});
   if(i%3===0)add('flag',side*5.29,h-.28,z+.8,yaw,2.1);
   if(!adaptive||style===0||style===2||style===4&&i%4===0){
    const pz=z-(adaptive&&style===2?1.9:2.8);
    add('zellige_pot',side*4.37,.151,pz,0,.80);
    add('bougainvillea',side*4.37,.76,pz,i*1.1,adaptive&&style===2?.93:1.16,style%2?0xffbdce:0xffffff);
   }
   if(style!==1&&style!==4)add('bougainvillea',side*5.22,2.54,z-1.65,i,2.54);
   if(style===1||style===5||style===3&&side>0)add('date-palm',side*5.23,.16,z+1.72,side*1.49+i*.013,7.55+style*.38);
   if(side<0&&style===5)add('souk-cart',-4.45,.15,z+.35,yaw,1.73);
  }
 }
 if(models['hassan-tower']){
 const tower=models['hassan-tower'].clone();
 tower.scale.setScalar(12.8/layout.assets['hassan-tower'].dimensions[1]);
 tower.position.set(3.85,0,-50);tower.rotation.y=-.18;scene.add(tower);
 }
 // Layer projecting rooflines beyond the playable view, behind the haze.
 if(adaptive)kasbahHorizon(scene);
 else for(let i=-1;i<=1;i++){
  const facade=(models.front||models['medina-shopfront']).clone();
  facade.scale.setScalar(.77);facade.position.set(i*5.58,-1.6-Math.abs(i%3)*.4,-59);
  scene.add(facade);
 }
 const fronts=action?null:bakeFronts(renderer,scene,batches);
 d.continuousGeometry=action;
 const groups=[];
 for(const {id,n,items} of batches.values()){
  const batch=new T.InstancedMesh(n.geometry,n.material,items.length);
  batch.name=id;batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.castShadow=false;
  batch.receiveShadow=false;scene.add(batch);
  for(const item of items)item.color=new T.Color(item.tint);
  let distant;
  if(!action&&!items[0].bay&&n.farGeometry){
   distant=new T.InstancedMesh(n.farGeometry,n.material,items.length);
   distant.name=id+'-far';distant.frustumCulled=false;
   distant.instanceMatrix.setUsage(T.DynamicDrawUsage);
   scene.add(distant);
  }
  groups.push({id,batch,items,distant});
 }
 const visible=low?40:56;
 const decorIds=new Set(['date-palm','bougainvillea','zellige_pot','flag','lantern','rug','souk-cart']);
 function finish(batch,count){
  batch.visible=count>0;batch.count=count;
  if(!count)return;
  batch.instanceMatrix.needsUpdate=true;
  batch.instanceColor.needsUpdate=true;
 }
 const shadeSun=action?createSunShade(scene,palms,wrap):null;
 const updateLights=createStreetLighting(scene,lanterns,wrap,quality==='high');
 // Cull entire architectural modules, never individual trim pieces.
 const view=new T.Frustum(),clip=new T.Matrix4(),moved=new T.Box3();
 function update(distance,cameraZ=5,camera){
  if(camera){
   camera.updateMatrixWorld();
   view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  fronts?.update(distance,wrap);
  for(const {batch,items,id,distant} of groups){
   let count=0,farCount=0;
   const limit=action?(adaptive&&decorIds.has(id)?47:60):id==='sidewalk'?56:id==='limewash-wall'?61:visible;
   for(const item of items){
    if(!action&&item.bay&&wrap(item.bay.z+distance)< -22)continue;
    const z=wrap(item.z+distance);
    // Center-based culling hid the nearest walls and curb while their forward
    // ends were still inside the camera view. Cull only beyond the whole bounds.
    if(z+item.near< -limit||z+item.far>cameraZ+.25)continue;
    if(camera&&item.bounds){
     moved.copy(item.bounds);
     moved.min.z+=z-item.z;moved.max.z+=z-item.z;
     if(!view.intersectsBox(moved))continue;
    }
    item.local.elements[14]=z+(item.anchorOffset||0);
    if(distant&&z< -22){
     distant.setMatrixAt(farCount,item.local);distant.setColorAt(farCount++,item.color);
    }else{
     batch.setMatrixAt(count,item.local);batch.setColorAt(count++,item.color);
    }
   }
   finish(batch,count);
   if(distant)finish(distant,farCount);
  }
  updateLights(distance,cameraZ);shadeSun?.(distance,cameraZ);
 }
 update(0);
 return {update,dispose(){fronts?.dispose()},props(base){
  return {create(kind){
   const key={bus:'tram',train:'tram',crate:'carpet_barrier'}[kind];
   if(!key)return base.create(kind);
   const group=new T.Group(),model=models[key].clone(),h=HAZARDS[kind],{pivot,dimensions}=layout.assets[key];
   model.position.fromArray(pivot).multiplyScalar(-1);
   group.add(model);
   group.scale.set(h.width/dimensions[0],h.height/dimensions[1],h.depth/dimensions[2]);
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
