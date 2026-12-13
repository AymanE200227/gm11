import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {inPlaceClip} from './runner-animation-source.js';
import {runnerMotionLayer} from './character-ik-source.js';
import {rigStaticRunner,staticRunnerMotion} from './runner-auto-rig-source.js';
import {runnerCharacters,validRunnerCharacter} from './runner-character-catalog.js';

const templates=new Map();
export async function loadRunnerCharacter(id,assetBase='assets') {
  if(!validRunnerCharacter(id))throw Error('Unknown runner character');
  const key=assetBase.replace(/\/$/,'')+':'+id;
  if(!templates.has(key))templates.set(key,loadTemplate(id,assetBase).catch(e=>{templates.delete(key);throw e;}));
  return templates.get(key);
}
async function loadTemplate(id,assetBase) {
  const assetUrl=file=>assetBase.replace(/\/$/,'')+'/'+file;
  if(id==='atlas-knight'){
    const base=await loadRunnerCharacter('classic',assetBase),root=clone(base.root);
    root.traverse(n=>{if(n.isMesh){n.material=Array.isArray(n.material)?n.material.map(m=>m.clone()):n.material.clone();for(const m of Array.isArray(n.material)?n.material:[n.material]){m.color.multiply(new THREE.Color(0x91c6b5));m.roughness=.65;}}});
    const gold=new THREE.MeshStandardMaterial({color:0xe9c473,metalness:.65,roughness:.35}),teal=new THREE.MeshStandardMaterial({color:0x124e50,roughness:.8}),unit=base.modelUnit||1/base.scale;
    for(const [name,x]of [['LeftArm',-.03],['RightArm',.03]]){const bone=root.getObjectByName(name);if(bone){const plate=new THREE.Mesh(new THREE.SphereGeometry(unit*.115,10,6,0,Math.PI*2,0,Math.PI*.7),gold);plate.position.set(x*unit,0,0);bone.add(plate);}}
    const chest=root.getObjectByName('Spine2');if(chest){const emblem=new THREE.Mesh(new THREE.OctahedronGeometry(unit*.065),gold);emblem.position.set(0,0,unit*.15);chest.add(emblem);const sash=new THREE.Mesh(new THREE.BoxGeometry(unit*.23,unit*.09,unit*.025),teal);sash.position.set(0,-unit*.08,unit*.15);sash.rotation.z=.4;chest.add(sash);}
    return {...base,id,root};
  }
  if(id==='rigged-pete'){
    const gltf=await new GLTFLoader().loadAsync(assetUrl('player-rigged.glb'),e=>{if(e.total)dispatchEvent(new CustomEvent('game11-model-progress',{detail:e.loaded/e.total}));});
    gltf.scene.traverse(n=>{if(n.isMesh){n.frustumCulled=false;n.castShadow=true;}});
    return {id,root:gltf.scene,scale:1,floor:0,clips:gltf.animations};
  }
  if(id==='classic') {
    const gltf=await new GLTFLoader().loadAsync(assetUrl('classic-runner.glb'),e=>{if(e.total)dispatchEvent(new CustomEvent('game11-model-progress',{detail:e.loaded/e.total}));});
    const root=gltf.scene;root.updateMatrixWorld(true);const modelUnit=1/root.getObjectByName('Hips').getWorldScale(new THREE.Vector3()).x;
    root.traverse(n=>{if(n.isMesh){n.frustumCulled=false;n.castShadow=true;}});
    return {id,root,scale:1,floor:0,modelUnit,running:gltf.animations.find(c=>c.name==='Run'),jumping:gltf.animations.find(c=>c.name==='Jump')};
  }
  const gltf=await new GLTFLoader().loadAsync(assetUrl(runnerCharacters.find(c=>c.id===id).file));
  gltf.scene.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(gltf.scene),height=box.max.y-box.min.y,center=box.getCenter(new THREE.Vector3());
  if(!Number.isFinite(height)||height<=0)throw Error('Invalid character bounds');
  const root=new THREE.Group(),scale=1.8/height;
  gltf.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry.clone();geometry.applyMatrix4(mesh.matrixWorld);
    geometry.translate(-center.x,-box.min.y,-center.z);geometry.scale(scale,scale,scale);
    const material=mesh.material.clone();material.side=THREE.FrontSide;material.roughness=Math.max(.65,material.roughness);
    // Supplied meshes are unrigged. Bone weights are derived once, never rebuilt per frame.
    const model=rigMesh(geometry,material);root.add(model);
    mesh.geometry.dispose();
  });
  return {id,root,scale:1,floor:0};
}
export const rigMesh=rigStaticRunner;
export function createRunnerActor(template,{police=false}={}) {
  const root=clone(template.root),rigs=[],ownedMaterials=new Set();root.scale.setScalar(template.scale);root.rotation.y=Math.PI;
  root.position.y=template.floor;
  let mixer,run,jump,idle,slide,hips;
  if(template.clips){
    mixer=new THREE.AnimationMixer(root);hips=root.getObjectByName('pelvis');
    const action=name=>{const clip=template.clips.find(c=>c.name===name);if(!clip)return null;const a=mixer.clipAction(clip);a.play();a.weight=0;return a;};
    run=action('Run');jump=action('Jump');idle=action('Idle');slide=action('Slide');idle.weight=1;
    if(jump){jump.paused=true;jump.setLoop(THREE.LoopOnce,1);jump.clampWhenFinished=true;}
    root.traverse(n=>{if(n.isSkinnedMesh)rigs.push(n);});
  }else if(template.running) {
    root.traverse(n=>{if(n.isSkinnedMesh)rigs.push(n);});
    hips=root.getObjectByName('Hips');mixer=new THREE.AnimationMixer(root);
    run=mixer.clipAction(inPlaceClip(template.running,hips.position));run.play();
    const clip=inPlaceClip(template.jumping,hips.position);clip.tracks=clip.tracks.filter(t=>!t.name.endsWith('.position'));
    jump=mixer.clipAction(clip);jump.play();jump.weight=0;
    if(police)root.traverse(n=>{if(n.isMesh){n.material=Array.isArray(n.material)?n.material.map(m=>m.clone()):n.material.clone();for(const m of Array.isArray(n.material)?n.material:[n.material]){ownedMaterials.add(m);m.color.multiply(new THREE.Color(0x7299c9));}}});
  } else root.traverse(n=>{if(n.isSkinnedMesh)rigs.push(n);});
  const motion=template.clips||template.running?runnerMotionLayer(root):null;
  const analytic=!template.clips&&!template.running?staticRunnerMotion(root):null;
  if(analytic)hips=root.getObjectByName('pelvis');
  const hipRest=hips?.position.clone();
  let phase=0,airBlend=0,crouchBlend=0,rideBlend=0,flightBlend=0,armWeight=0,animationState='idle';
  return {id:template.id,root,scale:template.scale,floor:template.floor,hips,ownedMaterials,
    reset() {
      phase=airBlend=crouchBlend=rideBlend=flightBlend=armWeight=0;
      animationState='idle';
      root.position.y=template.floor;
      root.rotation.set(0,Math.PI,0);
      if(mixer){
        mixer.stopAllAction();
        const actions=[run,jump,idle,slide];
        for(const action of actions)if(action){
          action.reset();action.enabled=true;action.weight=0;action.paused=action===jump;action.play();
        }
        if(idle)idle.weight=1;
        else if(run)run.weight=1;
      }
    },
    update(dt,{y=0,vy=0,sliding=false,riding=false,flying=false,running=true,speed=10,hit=0}={}) {
      const cadence=THREE.MathUtils.clamp(speed/10,.65,1.8);
      phase+=dt*(running?Math.PI*2/.7*cadence:2);
      airBlend=THREE.MathUtils.damp(airBlend,y>.1?1:0,18,dt);crouchBlend=THREE.MathUtils.damp(crouchBlend,sliding?1:0,20,dt);
      rideBlend=THREE.MathUtils.damp(rideBlend,riding?1:0,18,dt);flightBlend=THREE.MathUtils.damp(flightBlend,flying?1:0,18,dt);
      // IK changes the pelvis after animation. Restore its base translation
      // before sampling again, including clips that only key rotations (Idle).
      if(mixer&&hipRest)hips.position.copy(hipRest);
      if(template.clips){
        animationState=flying?'flight':riding?'board':y>=.08?'jump':sliding?'slide':running?'run':'idle';
        const baseState=flying?'jump':riding?'idle':animationState;
        const targets=['run','jump','idle','slide'].map(s=>s===baseState?1:0);
        for(const [i,a] of [run,jump,idle,slide].entries())if(a)a.weight=THREE.MathUtils.damp(a.weight,targets[i],20,dt);
        const sum=[run,jump,idle,slide].reduce((n,a)=>n+(a?.weight||0),0);
        for(const a of [run,jump,idle,slide])if(a)a.weight/=sum||1;
        run.timeScale=cadence;
        if(jump&&y>=.08){const phase=THREE.MathUtils.clamp((9.5-vy)/19,0,1);jump.time=jump.getClip().duration*(.1+phase*.8);}
        mixer.update(dt);
        armWeight=THREE.MathUtils.damp(armWeight,running||sliding||airBlend>.1?.9:.65,18,dt);
        motion.update(phase,{running,air:airBlend,crouch:crouchBlend,riding:rideBlend,flying:flightBlend},armWeight);
        if(hit>0){const chest=root.getObjectByName('spine_05');chest.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.sin(hit*25)*.1));}
        return;
      }
      if(mixer){animationState=flying?'flight':riding?'board':y>.08?'jump':running?'run':'idle';run.weight=1-airBlend;jump.weight=airBlend;run.timeScale=running?cadence:0;jump.paused=true;jump.time=jump.getClip().duration*THREE.MathUtils.clamp((11.5-vy)/23,.08,.95);mixer.update(dt);if(rideBlend>.001||flightBlend>.001)motion.update(phase,{running:false,air:airBlend,crouch:0,riding:rideBlend,flying:flightBlend},.95);return;}
      animationState=flying?'flight':riding?'board':y>.08?'jump':sliding?'slide':running?'run':'idle';
      analytic?.update(dt,{running,y,sliding,riding,flying,speed});
    },
    diagnostics(){return {id:template.id,state:animationState,rigged:rigs.length>0,bones:rigs[0]?.skeleton.bones.length||0,clips:template.clips?.map(c=>c.name),weights:[run,jump,idle,slide].map(a=>a?.weight||0),hip:hips?.position.toArray()||rigs[0]?.skeleton.bones[1].position.toArray(),leg:root.getObjectByName('thigh_l')?.quaternion.toArray()||rigs[0]?.skeleton.bones[8].rotation.x,hand:root.getObjectByName('hand_l')?.quaternion.toArray(),contacts:analytic?.joints.map(j=>({foot:root.worldToLocal(j.foot.getWorldPosition(new THREE.Vector3())).toArray(),hand:root.worldToLocal(j.hand.getWorldPosition(new THREE.Vector3())).toArray()})),arms:motion?.joints.map(a=>({upper:a.upper.getWorldPosition(new THREE.Vector3()).toArray(),elbow:a.fore.getWorldPosition(new THREE.Vector3()).toArray(),hand:a.hand.getWorldPosition(new THREE.Vector3()).toArray()}))};},
    dispose(){mixer?.stopAllAction();mixer?.uncacheRoot(root);root.traverse(n=>n.skeleton?.dispose());for(const m of ownedMaterials)m.dispose();ownedMaterials.clear();}
  };
}
export function disposeRunnerTemplates() {
  for(const promise of templates.values())promise.then(template=>{const geos=new Set(),mats=new Set(),textures=new Set();template.root.traverse(n=>{if(n.geometry)geos.add(n.geometry);for(const m of n.material?Array.isArray(n.material)?n.material:[n.material]:[]){mats.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});for(const r of [...geos,...mats,...textures])r.dispose();});
  templates.clear();
}
