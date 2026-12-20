import * as T from 'three';
import {HAZARDS} from '../web/chase-simulation.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export async function daylightStreet(scene,quality,renderer){
 const d=window.daylightReport={renderer:'daylight.blend',quality,loaded:{},textures:[],missing:[],fallback:false,frames:[]};
 const layout=await (await fetch('daylight.json')).json();
 Object.assign(d,{commit:layout.commit,bundle:layout.bundle,scene:layout.master,emerald:layout.emerald});
 const loader=new GLTFLoader(),models={},low=quality==='low';
 const props=layout.objects.filter(o=>!['coin','crate'].includes(o.id));
 await Promise.all([...new Set(['crate',...props.map(o=>o.id)])].map(async id=>{
   const path='modules/'+id+'.glb';
   try{
    const bytes=await (await fetch(path)).arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(hash!==layout.assets[id].hash)throw Error('hash mismatch');
    const model=(await loader.parseAsync(bytes,'')).scene;
    model.traverse(n=>{
      if(!n.isMesh)return;
      if(n.material.map)d.textures.push([id,n.material.map.uuid]);
      if(low){n.material.normalMap=null;n.material.metalnessMap=null;n.material.roughnessMap=null}
    });
    models[id]=model;d.loaded[path]=hash;
   }catch(e){
    d.missing.push(id);
    const msg=document.createElement('pre');msg.style='position:fixed;inset:0;z-index:99999;background:#301;color:white;padding:24px';
    msg.textContent='Daylight asset failed: '+id+' '+e.message;document.body.append(msg);throw e;
   }
 }));
 scene.background=new T.Color(0x87cefa);
 scene.fog=new T.Fog(0xffebd3,18,86);
 scene.children.filter(o=>o.isDirectionalLight).forEach(o=>o.color.set(0xffe3bc));
 const ground=new T.Mesh(new T.PlaneGeometry(50,170),new T.MeshStandardMaterial({color:0xcba684}));
 ground.rotation.x=-Math.PI/2;ground.position.z=-65;scene.add(ground);
 const units=[];
 for(const {id,xyz:[x,y,z],yaw,scale} of props){
   const tower=id==='hassan-tower',tram=id==='rabat-tram';
   if(!tower&&y>=46)continue; // omit the two offline end caps
  for(let i=0;i<(tower?1:2);i++){
   const obj=models[id].clone();
   obj.scale.setScalar(scale[0]);obj.rotation.y=yaw;
   // Park the decorative tram outside the three authoritative lanes.
   obj.position.set(tower?7.5:tram?4.9:x,z,tower?-57:-y-i*46);
   if(id==='medina-corner'||id==='balcony-apartments')obj.rotation.y=0;
   if(!tower){
    const box=new T.Box3().setFromObject(obj,true);
    obj.position.x+=x<0?Math.min(0,-3.65-box.max.x):Math.max(0,3.65-box.min.x);
   }
   scene.add(obj);units.push({obj,base:obj.position.z,tower,tram});
  }
 }
 let last=performance.now(),index=0;
 return {props(base){
   return {create(kind){
    if(!['bus','train','crate'].includes(kind))return base.create(kind);
    const model=models[kind==='crate'?'crate':'rabat-tram'].clone();
    const size=new T.Box3().setFromObject(model,true).getSize(new T.Vector3());
    const h=HAZARDS[kind];
    model.scale.set(h.width/size.x,h.height/size.y,h.depth/size.z);
    return model;
   }};
 },details:{update(){}},update(distance){
   for(const u of units){
    if(u.tower)continue;
    const end=u.tram?21:10;
    const z=u.base+distance;
    u.obj.position.z=z-92*Math.ceil((z-end)/92);
    u.obj.visible=u.obj.position.z>-(low?45:62);
   }
   const now=performance.now();
   d.frames[index++%240]=now-last;last=now;
   d.calls=renderer.info.render.calls;d.triangles=renderer.info.render.triangles;
 }};
}
