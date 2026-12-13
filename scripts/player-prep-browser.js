import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const status=document.querySelector('#status');
const names={pelvis:'Hips',spine_01:'Spine',spine_02:'Spine',spine_03:'Spine1',spine_04:'Spine1',spine_05:'Spine2',neck_01:'Neck',neck_02:'Neck',head:'Head'};
for(const [suffix,side] of [['_l','Left'],['_r','Right']]) {
  for(const [target,source] of Object.entries({clavicle:'Shoulder',upperarm:'Arm',lowerarm:'ForeArm',hand:'Hand',thigh:'UpLeg',calf:'Leg',foot:'Foot',ball:'ToeBase'}))names[target+suffix]=side+source;
  for(const finger of ['thumb','index','middle','ring','pinky'])for(let n=1;n<=3;n++)names[finger+'_0'+n+suffix]=side+'Hand'+finger[0].toUpperCase()+finger.slice(1)+n;
}
for(const name of Object.keys(names))names[name]='mixamorig'+names[name];
function worldRotate(bone,axis,angle) {
  bone.updateWorldMatrix(true,false);const q=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,angle));bone.quaternion.copy(parent.invert().multiply(q));bone.updateMatrixWorld(true);
}
function orient(bone,child,desired){
  bone.updateWorldMatrix(true,true);const a=bone.getWorldPosition(new THREE.Vector3()),b=child.getWorldPosition(new THREE.Vector3());
  const delta=new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(),desired.clone().normalize());
  const q=bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(delta),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(q));bone.updateMatrixWorld(true);
}
window.preparePlayer=async()=>{
  status.textContent='Loading original rig and motion capture';
  let texturesDone;const textureReady=new Promise(resolve=>{texturesDone=resolve;});
  const manager=new THREE.LoadingManager(texturesDone),loader=new FBXLoader(manager);
  const model=await loader.loadAsync('/player.fbx');
  await textureReady;
  const [diffuse,normal]=await Promise.all(['Diffuse','Normal'].map(n=>new THREE.TextureLoader().loadAsync('/player.fbm/initialShadingGroup_'+n+'.jpg')));
  diffuse.colorSpace=THREE.SRGBColorSpace;
  const root=new THREE.Group();root.name='Game11_Pete';root.add(model);root.rotation.x=-Math.PI/2;
  const pose=new THREE.AnimationMixer(model),t=model.animations.find(a=>a.name==='0_T-Pose');
  if(t){pose.clipAction(t).setLoop(THREE.LoopOnce,1).play();pose.update(0);}pose.stopAllAction();
  model.animations=[];
  let mesh,originalVertices=0,originalMorphs=0;
  model.traverse(n=>{
    if(!n.isMesh)return;mesh=n;originalVertices+=n.geometry.attributes.position.count;originalMorphs+=n.geometry.morphAttributes.position?.length||0;
    n.geometry.morphAttributes={};n.morphTargetInfluences=[];n.morphTargetDictionary={};
    const previous=n.geometry;n.geometry=mergeVertices(previous,1e-5);previous.dispose();n.normalizeSkinWeights();
    n.material=new THREE.MeshStandardMaterial({map:diffuse,normalMap:normal,normalScale:new THREE.Vector2(.65,.65),roughness:.85,metalness:0,side:THREE.FrontSide});
  });
  root.updateMatrixWorld(true);let bounds=new THREE.Box3().setFromObject(root);const factor=1.8/(bounds.max.y-bounds.min.y);root.scale.setScalar(factor);root.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(root);root.position.y=-bounds.min.y;root.updateMatrixWorld(true);
  const bind=mesh.skeleton.bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
  const restore=()=>{mesh.skeleton.bones.forEach((b,i)=>{b.position.copy(bind[i].p);b.quaternion.copy(bind[i].q);b.scale.copy(bind[i].s);});root.updateMatrixWorld(true);};
  const animations=[];
  for(const [file,label] of [['running','Run'],['jumping','Jump']]) {
    status.textContent='Retargeting '+label;
    const source=await loader.loadAsync('/'+file+'.fbx'),bones=[];source.traverse(n=>{if(n.isBone)bones.push(n);});source.skeleton=new THREE.Skeleton(bones);
    const wrap=new THREE.Group();wrap.add(source);wrap.scale.setScalar(.009);wrap.updateMatrixWorld(true);
    // Transfer world-space deltas from each bind pose, not absolute rotations between incompatible rigs.
    const mappings=mesh.skeleton.bones.filter(b=>names[b.name]&&source.getObjectByName(names[b.name])).map(b=>({target:b,source:source.getObjectByName(names[b.name]),rest:b.getWorldQuaternion(new THREE.Quaternion()),values:[]}));
    for(const m of mappings)m.sourceRest=m.source.getWorldQuaternion(new THREE.Quaternion()).invert();
    const motion=source.animations.find(c=>c.tracks.length),mixer=new THREE.AnimationMixer(source);mixer.clipAction(motion).play();
    const frames=Math.ceil(motion.duration*30),times=[];
    for(let frame=0;frame<=frames;frame++){
      const time=Math.min(motion.duration,frame/30);times.push(time);mixer.setTime(time);wrap.updateMatrixWorld(true);
      for(const m of mappings){
        const desired=m.source.getWorldQuaternion(new THREE.Quaternion()).multiply(m.sourceRest).multiply(m.rest);
        m.target.quaternion.copy(m.target.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(desired));m.target.updateMatrixWorld(true);m.values.push(...m.target.quaternion.toArray());
      }
    }
    const clip=new THREE.AnimationClip(label,motion.duration,mappings.map(m=>new THREE.QuaternionKeyframeTrack(m.target.name+'.quaternion',times,m.values)));
    animations.push(clip);restore();
  }
  // Relaxed bind-based idle and a true crouch retain the supplied skin weights.
  const x=new THREE.Vector3(1,0,0),z=new THREE.Vector3(0,0,1);
  for(const side of ['l','r']){
    const upper=root.getObjectByName('upperarm_'+side),fore=root.getObjectByName('lowerarm_'+side),hand=root.getObjectByName('hand_'+side),sign=Math.sign(upper.getWorldPosition(new THREE.Vector3()).x);
    orient(upper,fore,new THREE.Vector3(sign*.18,-.97,.05));orient(fore,hand,new THREE.Vector3(sign*.08,-.96,.2));
    for(const finger of ['index','middle','ring','pinky'])for(let n=1;n<=3;n++){
      const bone=root.getObjectByName(finger+'_0'+n+'_'+side);if(bone)bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(z,side==='l'?-.2:.2));
    }
  }
  const idlePose=mesh.skeleton.bones.map(b=>b.quaternion.clone());
  const idleTracks=mesh.skeleton.bones.map((b,i)=>{
    const mid=idlePose[i].clone();if(b.name==='spine_05')mid.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.012));
    return new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',[0,1.5,3],[...idlePose[i].toArray(),...mid.toArray(),...idlePose[i].toArray()]);
  });animations.push(new THREE.AnimationClip('Idle',3,idleTracks));
  for(const side of ['l','r']){worldRotate(root.getObjectByName('thigh_'+side),x,-1.0);worldRotate(root.getObjectByName('calf_'+side),x,1.9);}
  worldRotate(root.getObjectByName('spine_03'),x,.35);
  const hip=root.getObjectByName('pelvis'),world=hip.getWorldPosition(new THREE.Vector3());world.y-=.38;hip.position.copy(hip.parent.worldToLocal(world));root.updateMatrixWorld(true);
  const slideTracks=mesh.skeleton.bones.map(b=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',[0,.7],[...b.quaternion.toArray(),...b.quaternion.toArray()]));
  slideTracks.push(new THREE.VectorKeyframeTrack('pelvis.position',[0,.7],[...hip.position.toArray(),...hip.position.toArray()]));
  animations.push(new THREE.AnimationClip('Slide',.7,slideTracks));restore();
  status.textContent='Exporting mobile GLB';
  const glb=await new GLTFExporter().parseAsync(root,{binary:true,animations,maxTextureSize:1024,onlyVisible:true,trs:true});
  const response=await fetch('/export',{method:'POST',body:glb});if(!response.ok)throw Error('Export save failed');
  const result={...await response.json(),originalVertices,vertices:mesh.geometry.attributes.position.count,originalMorphs,bones:mesh.skeleton.bones.length,clips:animations.map(c=>({name:c.name,duration:c.duration,tracks:c.tracks.length}))};
  status.textContent=JSON.stringify(result);return result;
};
