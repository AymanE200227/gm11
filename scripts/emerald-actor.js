import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {Group,AnimationMixer,LoopOnce} from 'three';
const sources=new Map();
const clips={'003':'Stumble','047':'Jump','048':'Slide','064':'Throw','093':'Idle','118':'Sprint','200':'Run','218':'Recovery'};
const actors={'kasbah-jade':'emerald','kasbah-guard':'guard','kasbah-saffron':'yellow','kasbah-blue':'blue'};
async function load(key){
 const data=await (await fetch(window.daylightReport.paths?.[key]||'assets/'+key+'.glb')).arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
 if(window.daylightReport.people[key]!==hash)throw Error('Unexpected character '+key);
 window.daylightReport.loaded['assets/'+key+'.glb']=hash;
 return new GLTFLoader().parseAsync(data,'');
}
import {rivalDetail} from './catch-detail.js';
export async function athlete(id,low,read){
 let lod;
 const key=actors[id];
 if(!sources.has(id))sources.set(id,load(key).catch(e=>{sources.delete(id);window.daylightReport.missing.push(key);throw e}));
 const glb=await sources.get(id);
 const root=new Group(),model=clone(glb.scene),hips=model.getObjectByName('Hips');
 root.add(model);model.position.y=key==='emerald'?1.01:1;
 const ownedMaterials=new Set(), mixer=new AnimationMixer(model),actions={};
 model.traverse(n=>{
 if(!n.isSkinnedMesh)return;
 if(low&&read)lod=rivalDetail(n,key,read);
 n.castShadow=!low;n.frustumCulled=false;
 n.material=n.material.clone();ownedMaterials.add(n.material);
 if(key==='emerald'){
  if(n.material.emissiveMap){
   n.material.map=n.material.emissiveMap;n.material.emissiveMap=null;
   n.material.color.setHex(0xffffff);n.material.emissive.setHex(0);
   n.material.metalness=0;n.material.roughness=.78;
  }
  // Embroider the rest-space garment so the design follows skinning through each action.
  n.material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 garment;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngarment=position;');
   shader.fragmentShader='varying vec3 garment;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec3 base=diffuseColor.rgb;
     float cloth=smoothstep(.001,.008,base.g-base.r);
     vec2 v=garment.xy-vec2(0.,.365);
     float a=atan(v.y,v.x), radius=length(v);
     float petal=cos(mod(a+.392699,.785398)-.392699);
     float oct=radius*petal;
     float star=radius*(.86-.14*cos(8.*a));
     float line=min(abs(star-.099),min(abs(oct-.081),abs(star-.073)));
     float braid=1.-smoothstep(.002,.006,line);
     float waist=1.-smoothstep(.004,.01,abs(abs(garment.y-.053)-.017));
     float stripe=1.-smoothstep(.003,.009,abs(abs(abs(garment.x)-.181)-.012));
     float trim=max(braid,max(waist*step(abs(garment.x),.202),stripe*step(garment.y,.025)));
     diffuseColor.rgb=mix(base,base*vec3(.62,.91,1.25),cloth);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.58,.11),cloth*trim);`);
  };
 }
  const original=n.material.onBeforeCompile;
  n.material.customProgramCacheKey=()=>key==='emerald'?'catch-embroidered-rim':'catch-rim';
  n.material.onBeforeCompile=shader=>{
   original?.call(n.material,shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`float edgeGlow=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.);
    outgoingLight += edgeGlow*vec3(.12,.19,.24);
    #include <opaque_fragment>`);
  };
 });
 for(const originalClip of glb.animations){
 const clip=originalClip.clone();
 if(clip.name.startsWith('human_'))clip.name=clips[clip.name.slice(-3)];
 const t=clip.tracks.find(t=>t.name==='Hips.position');
 if(!t)throw Error('Missing root '+clip.name);
 // Simulation owns lane position, forward travel and airborne height.
 for(let i=0;i<t.values.length;i+=3){
 t.values[i]=0;t.values[i+2]=0;
 if(clip.name==='Jump')t.values[i+1]=.04;
 }
 const act=actions[clip.name]=mixer.clipAction(clip);
 if(!['Run','Sprint','Idle'].includes(clip.name)){act.setLoop(LoopOnce,1);act.clampWhenFinished=true}
 }
 let last='',current,recovery=0;
 function update(dt,s){
 lod?.select(root.position.z);
 if(last==='Stumble'&&!s.stumbling)recovery=.29;
 recovery-=dt;
 const key=!s.running?'Idle':s.sliding?'Slide':s.y>.04?'Jump':s.stumbling&&actions.Stumble?'Stumble':s.throwWeight>0?'Throw':recovery>0?'Recovery':s.boosted?'Sprint':'Run';
 if(key!==last){
 const next=actions[key]||actions.Throw;
 next.reset().setEffectiveWeight(1).play();next.paused=key==='Idle'&&!actions.Idle;
 if(key==='Recovery')next.setDuration(.29);
 if(key==='Throw')next.setDuration(.64);
 if(current&&current!==next)next.crossFadeFrom(current,.105,false);
 current=next;last=key;
 }
 actions.Slide.timeScale=actions.Slide.getClip().duration/.70;
 mixer.update(dt);
 }
 update(0,{running:false});
 return {id,root,hips,floor:0,ownedMaterials,update,diagnostics:()=>({id,model:key,clip:last,rig:'Emerald review',bones:model.getObjectByName('model').skeleton.bones.length,root:[hips.position.x,hips.position.z]}),
 dispose(){lod?.dispose();mixer.stopAllAction();mixer.uncacheRoot(model);model.traverse(n=>n.skeleton?.dispose());for(const mat of ownedMaterials)mat.dispose()}};
}
