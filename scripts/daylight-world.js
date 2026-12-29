import {atlasStreet} from './catch-street-atlas.js';
import {prepareModule,readDetail} from './catch-detail.js';
import {loadFronts} from './catch-scenery.js';
import {profile} from './catch-profile.js';
import {CanvasTexture,SRGBColorSpace} from 'three';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {assemble} from './riad-street.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export async function daylightStreet(scene,quality,renderer){
 const d=window.daylightReport={renderer:'riad-street',quality,loaded:{},textures:[],missing:[],fallback:false,frames:[]};
 const layout=await (await fetch('daylight.json')).json();
 Object.assign(d,{commit:layout.commit,bundle:layout.bundle,scene:layout.master,emerald:layout.emerald});
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),models={},low=quality==='low';
 d.memory={geometries:0,textures:0};d.people=layout.people;d.paths=layout.paths;
 const mobile=quality==='adaptive'||quality==='smooth';
 const detail=layout.detail?readDetail(layout.detail):null;
 if(detail)d.mobile={merged:0,distanceMeshes:0};
 const lighting=layout.paths?loadFronts(scene,models,layout,mobile):null;
 const ids=['tram','sidewalk',...layout.paths?[]:['hassan-tower'],'date-palm','flag','limewash-wall','arched-door','medina-shopfront','shutter-window','iron-balcony','striped-awning','souk-cart','zellige_pot','bougainvillea','rug','carpet_barrier','lantern'];
 if(!low&&layout.assets['teal-door-facade'])ids.push('teal-door-facade');
 async function load(id){
   const asset=['medina-shopfront','hassan-tower','bougainvillea'].includes(id)||(low||mobile)&&['tram','carpet_barrier'].includes(id)?id+'-lod':id;
   const path=layout.assets[asset].path||'modules/'+asset+'.glb';
   try{
    const bytes=await (await fetch(path)).arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(hash!==layout.assets[asset].hash)throw Error('hash mismatch');
    const model=(await loader.parseAsync(bytes,'')).scene;
    model.traverse(n=>{
      if(!n.isMesh)return;
      if(n.material.map)d.textures.push([id,n.material.map.uuid]);
      if(mobile&&n.material.map){
       n.material.map.anisotropy=['teal-door-facade','medina-shopfront','arched-door','sidewalk','rug'].includes(id)?4:2;
      }
      if(low){if(n.material.metalnessMap)n.material.metalness=.09;n.material.roughness=.78;n.material.normalMap=null;n.material.metalnessMap=null;n.material.roughnessMap=null}
    });
    // High and Standard keep full meshes and mapped PBR materials, but
    // paint-only trim can share draws on every preset.
    if(detail&&asset!=='tram'&&asset!=='carpet_barrier'&&asset!=='hassan-tower-lod')
     prepareModule(model,id,asset,await detail,d.mobile,mobile,scene.userData.actionStreet);
    models[id]=model;layout.assets[id]=layout.assets[asset];d.loaded[path]=hash;
   }catch(e){
    d.missing.push(id);
    const msg=document.createElement('pre');msg.style='position:fixed;inset:0;z-index:99999;background:#301;color:white;padding:24px';
    msg.textContent='Daylight asset failed: '+id+' '+e.message;document.body.append(msg);throw e;
   }
 }
 const queue=ids.slice();
 await Promise.all([lighting,detail,...Array.from({length:low?3:5},async()=>{while(queue.length)await load(queue.shift())})]);
 if(detail)scene.userData.readDetail=await detail;
 // Use the same four quadrants as the production vehicle shader.
 const atlas=new Image();atlas.src='assets/vehicle-materials-v1.webp';await atlas.decode();
 const propsMaterials={wood:null};
 for(const [i,key] of ['vehiclePaint','vehicleGlass','vehicleTyre','vehicleGrille'].entries()){
  const tile=document.createElement('canvas');tile.width=tile.height=low?256:512;
  const w=atlas.naturalWidth/2,h=atlas.naturalHeight/2;
  tile.getContext('2d').drawImage(atlas,i%2*w,Math.floor(i/2)*h,w,h,0,0,tile.width,tile.height);
  const texture=propsMaterials[key]=new CanvasTexture(tile);
  texture.colorSpace=SRGBColorSpace;texture.anisotropy=low?1:4;
 }
 const streetAtlas=scene.userData.actionStreet&&mobile?atlasStreet(models,d):null;
 const street=assemble(scene,models,layout,d,low,quality,renderer);
 let last=0,index=0;
 return {propsMaterials,props:street.props,profiler:new URLSearchParams(location.search).has("profile")?profile(renderer,d):null,details:{update(){},dispose(){
   street.dispose();streetAtlas?.dispose();scene.background?.dispose?.();
   for(const obj of Object.values(models))obj.traverse(n=>{if(n.material)for(const v of Object.values(n.material))if(v?.isTexture)v.dispose()});
   for(const tex of Object.values(propsMaterials))tex?.dispose();
  }},update(distance,camera){
   street.update(distance,Math.max(5,scene.userData.catchCameraZ||5),camera);
   const now=performance.now();
   if(last)d.frames[index++%600]=now-last;
   last=now;
   d.memory.geometries=renderer.info.memory.geometries;d.memory.textures=renderer.info.memory.textures;d.calls=renderer.info.render.calls;d.triangles=renderer.info.render.triangles;
 }};
}
