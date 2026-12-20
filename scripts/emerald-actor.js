import {athlete as original} from '../web/kasbah-athlete.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {Group,AnimationMixer,LoopOnce} from 'three';
let source;
export async function athlete(id,low){
 if(id!=='kasbah-jade')return original(id,low);
 const glb=await(source??=new GLTFLoader().loadAsync('assets/emerald.glb').catch(e=>{source=null;throw e}));
 const root=new Group(),model=clone(glb.scene),hips=model.getObjectByName('Hips');
 root.add(model);model.position.y=.96;
 const ownedMaterials=new Set(), mixer=new AnimationMixer(model),actions={};
 model.traverse(n=>{
 if(!n.isSkinnedMesh)return;
 n.castShadow=!low;n.frustumCulled=false;
 n.material=n.material.clone();ownedMaterials.add(n.material);
 });
 for(const originalClip of glb.animations){
 const clip=originalClip.clone();
 const t=clip.tracks.find(t=>t.name==='Hips.position');
 if(!t)throw Error('Missing root '+clip.name);
 // Simulation owns lane position, forward travel and airborne height.
 for(let i=0;i<t.values.length;i+=3){
 t.values[i]=0;t.values[i+2]=0;
 if(clip.name==='Jump')t.values[i+1]=.04;
 }
 const act=actions[clip.name]=mixer.clipAction(clip);
 if(!['Run','Sprint'].includes(clip.name)){act.setLoop(LoopOnce,1);act.clampWhenFinished=true}
 }
 let last='',current;
 function update(dt,s){
 const key=!s.running?'Idle':s.sliding?'Slide':s.y>.04?'Jump':s.boosted?'Sprint':'Run';
 if(key!==last){
 const next=key==='Idle'?actions.Throw:actions[key];
 next.reset().setEffectiveWeight(1).play();next.paused=key==='Idle';
 if(current&&current!==next)next.crossFadeFrom(current,.105,false);
 current=next;last=key;
 }
 actions.Slide.timeScale=actions.Slide.getClip().duration/.70;
 mixer.update(dt);
 }
 update(0,{running:false});
 return {id,root,hips,floor:0,ownedMaterials,update,diagnostics:()=>({id,clip:last,rig:'Emerald review',bones:model.getObjectByName('model').skeleton.bones.length,root:[hips.position.x,hips.position.z]}),
 dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);model.traverse(n=>n.skeleton?.dispose());for(const mat of ownedMaterials)mat.dispose()}};
}
