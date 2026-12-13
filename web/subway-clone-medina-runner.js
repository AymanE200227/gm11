import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {SUBWAY_TUNING} from './subway-clone-simulation.js';
import {medinaAnimationSlots,medinaAnimations,medinaRunnerClips} from './medina-animation-catalog.js';

export const medinaRunnerAsset='assets/character/medina-runner.glb.gz';
export const medinaRunnerTextures=['runner-normal.png','runner-diffuse.png','runner-metal-rough.png']
  .map(name=>'assets/character/'+name);
export const medinaMobileRunnerTextures=medinaRunnerTextures.map(path=>path.replace('/character/','/character/mobile/').replace(/\.png$/,'.webp'));
const mobileTextureNames=new Set(medinaRunnerTextures.map(path=>path.split('/').pop()));
const actionsOnce=new Set(['HumanSpRunningJump','HumanSpBigJump','HumanSpRunningSlide','HumanSpDying','HumanSpZombieStumbling']);
const gameplayNames=new Set([...actionsOnce,...medinaAnimationSlots.flatMap(([, ,options])=>options)]);

// Horizontal travel comes from the lane simulation. For jumps the
// simulation also supplies the vertical arc, including roof landings.
function gameplayClip(source,hip,airborne){
  const clip=source.clone();
  const position=clip.tracks.find(track=>track.name===hip.name+'.position');
  if(!position)throw Error('Missing runner pelvis track in '+source.name);
  for(let i=0;i<position.values.length;i+=3){
    position.values[i]=hip.position.x;
    position.values[i+2]=hip.position.z;
    if(airborne)position.values[i+1]=hip.position.y-.12;
  }
  return clip;
}

function disposeMeshes(meshes){
  const resources=new Set();
  for(const mesh of meshes){
    resources.add(mesh.geometry).add(mesh.skeleton).add(mesh.material);
    for(const value of Object.values(mesh.material))if(value?.isTexture)resources.add(value);
  }
  for(const resource of resources)resource.dispose();
}

export async function loadMedinaRunner(signal,settings,{asset=medinaRunnerAsset,mobile=false}={}){
  const response=await fetch(asset,{signal});
  if(!response.ok||!response.body)throw Error('Runner asset HTTP '+response.status);
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const manager=new THREE.LoadingManager();
  if(mobile)manager.setURLModifier(url=>{
    const name=url.slice(url.lastIndexOf('/')+1);
    return mobileTextureNames.has(name)?url.slice(0,-4)+'.webp':url;
  });
  const {scene:model,animations}=await new GLTFLoader(manager).parseAsync(bytes,new URL(mobile?'mobile/':'.',response.url).href);
  const root=new THREE.Group();
  root.add(model);
  const meshes=[];
  model.traverse(node=>{if(node.isSkinnedMesh)meshes.push(node);});
  const source=new Map(animations.map(clip=>[clip.name,clip]));
  const hip=meshes[0]?.skeleton.getBoneByName('Hips');
  if(!hip||medinaRunnerClips.some(([name])=>!source.has(name))||
    meshes.some(({material})=>!material.map||!material.normalMap||!material.metalnessMap||!material.roughnessMap)){
    disposeMeshes(meshes);
    throw Error('Runner skin, clips or material maps missing');
  }
  meshes[0].geometry.computeBoundingBox();
  const bounds=meshes[0].geometry.boundingBox;
  model.scale.setScalar(10.5/(bounds.max.y-bounds.min.y));
  for(const mesh of meshes){
    mesh.frustumCulled=false;
    mesh.receiveShadow=true;
  }
  const mixer=new THREE.AnimationMixer(model);
  const config=medinaAnimations(settings);
  const actions=new Map();
  const blending=new Map();
  const baseX=hip.position.x,baseZ=hip.position.z;
  let active,current='',hasPreviewActions=false,stumble=0,recovery=0,grounded=true,landing=0;
  let blendTime=0,blendDuration=0;
  function discardPreviews(){
    if(!hasPreviewActions)return;
    hasPreviewActions=false;
    for(const [key,action]of actions){
      if(!key.startsWith('preview:'))continue;
      action.stop();
      blending.delete(action);
      if(active===action)active=null;
      mixer.uncacheAction(action.getClip(),model);
      actions.delete(key);
    }
    if(current.startsWith('preview:'))current='';
  }
  function getAction(key){
    if(actions.has(key))return actions.get(key);
    const preview=key.startsWith('preview:');
    const name=preview?key.slice(8):key;
    const clip=source.get(name);
    if(!clip||(!preview&&!gameplayNames.has(name)))throw Error('Unsupported runner action '+name);
    const action=mixer.clipAction(preview?clip:gameplayClip(clip,hip,name==='HumanSpBigJump'||name==='HumanSpRunningJump'));
    actions.set(key,action);
    if(preview)hasPreviewActions=true;
    return action;
  }
  function play(key,fade=.12){
    if(!key.startsWith('preview:'))discardPreviews();
    if(current===key)return active;
    const next=getAction(key);
    const once=actionsOnce.has(key);
    // Rebase an interrupted blend on its current visible weights. An action
    // already fading out can return without jumping back to its first pose.
    if(active&&fade){
      for(const action of blending.keys())blending.set(action,action.getEffectiveWeight());
      blending.set(active,active.getEffectiveWeight());
      if(!blending.has(next)){
        next.reset().setEffectiveWeight(0).setEffectiveTimeScale(1);
        blending.set(next,0);
      }else if(once){
        next.reset().setEffectiveWeight(blending.get(next)).setEffectiveTimeScale(1);
      }
      blendTime=0;
      blendDuration=fade;
    }else{
      active?.stop();
      for(const action of blending.keys())action.stop();
      blending.clear();
      next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    }
    next.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);
    next.clampWhenFinished=once;
    next.play();
    active=next;
    current=key;
    return next;
  }
  function stepMixer(dt){
    if(blending.size){
      blendTime=Math.min(blendTime+dt,blendDuration);
      const fraction=THREE.MathUtils.smoothstep(blendTime,0,blendDuration);
      for(const [action,weight] of blending){
        if(action!==active&&fraction===1)action.stop();
        else action.setEffectiveWeight(THREE.MathUtils.lerp(weight,action===active?1:0,fraction));
      }
      if(fraction===1)blending.clear();
    }
    mixer.update(dt);
  }
  function reset(){
    mixer.stopAllAction();
    blending.clear();
    discardPreviews();
    active=null;
    current='';
    stumble=recovery=landing=0;
    grounded=true;
    root.rotation.set(0,0,0);
    model.rotation.set(0,0,0);
  }
  function preview(name,dt){
    play('preview:'+name,.1);
    stepMixer(dt);
    // The gallery keeps the full pose and turns, with the subject centered.
    hip.position.x=baseX;
    hip.position.z=baseZ;
  }
  function update(dt,state){
    if(state.stumble)stumble=config.stumble==='procedural'?.3:.6;
    if(!grounded&&state.grounded)landing=.12;
    grounded=state.grounded;
    if(stumble>0){
      stumble=Math.max(0,stumble-dt);
      if(stumble===0)recovery=.2;
    }
    recovery=Math.max(0,recovery-dt);
    landing=Math.max(0,landing-dt);
    const jump=state.sneakers?'HumanSpBigJump':config.jump;
    const authoredStumble=stumble>0&&config.stumble!=='procedural';
    const key=state.crashed?'HumanSpDying':state.idle?config.idle:state.roll?'HumanSpRunningSlide':
      !state.grounded&&!state.flight?jump:authoredStumble?config.stumble:state.gait||config.gait;
    const action=play(key,state.crashed?.07:landing>0?.14:.10);
    let rate=1;
    if(key==='HumanSpRunningSlide')rate=action.getClip().duration/SUBWAY_TUNING.rollDuration;
    else if(key===jump)rate=action.getClip().duration/(state.sneakers?1.36:.9);
    else if(key==='HumanSpDying')rate=action.getClip().duration/1.08;
    else if(key==='HumanSpZombieStumbling')rate=1.7;
    else if(!state.idle)rate=THREE.MathUtils.clamp(state.speed/SUBWAY_TUNING.initialSpeed,.8,1.85);
    const proceduralStumble=stumble>0&&!authoredStumble;
    action.setEffectiveTimeScale(rate*(proceduralStumble?.55:recovery>0?.85:1));
    stepMixer(dt);
    hip.position.x=baseX;
    hip.position.z=baseZ;
    model.rotation.x=THREE.MathUtils.damp(model.rotation.x,proceduralStumble?.24:landing>0?.08:0,18,dt);
    model.rotation.z=THREE.MathUtils.damp(model.rotation.z,proceduralStumble?-.22:0,18,dt);
  }
  return {
    root,reset,preview,update,
    diagnostics:()=>({character:'medina-authored',pose:current,clipTime:active?.time??0,hip:[hip.position.x,hip.position.y,hip.position.z],
      bones:meshes[0].skeleton.bones.length,meshes:meshes.length,triangles:meshes.reduce((n,mesh)=>n+mesh.geometry.index.count/3,0),
      actionsCreated:actions.size,activeActions:[...actions].filter(([,action])=>action.isScheduled()).map(([key])=>key)}),
    dispose(){
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      disposeMeshes(meshes);
    },
  };
}
