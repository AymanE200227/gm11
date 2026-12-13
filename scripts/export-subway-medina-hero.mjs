import fs from 'node:fs/promises';
import path from 'node:path';
import {AnimationClip,Quaternion,QuaternionKeyframeTrack,VectorKeyframeTrack} from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {createMedinaHero} from '../web/subway-clone-medina-hero.js';

// The exporter uses FileReader for GLB buffers even when there are no textures.
globalThis.FileReader=class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(result=>{
      this.result=result;
      this.onloadend?.();
    }).catch(error=>this.onerror?.(error));
  }
};

const hero=createMedinaHero();
const bones=[];
hero.root.traverse(node=>{if(node.isBone)bones.push(node);});
const actions=[
  ['Idle',1,()=>({idle:true})],
  ['Run',1/1.98,()=>({})],
  ['Jump',.7,t=>({grounded:false,vy:t<.35?30:-30})],
  ['Landing',.25,()=>({})],
  ['Slide',.6,()=>({roll:true})],
  ['LaneLeft',.35,()=>({lean:.6})],
  ['LaneRight',.35,()=>({lean:-.6})],
  ['Stumble',.4,t=>({stumble:t<.05})],
  ['Fall',.75,()=>({crashed:true})],
];
const clips=[];
for(const [name,duration,pose] of actions){
  hero.reset();
  if(name==='Landing')hero.update(.04,{grounded:false,vy:-20,speed:110});
  // Settle repeating actions before sampling their first export key.
  if(name==='Run'||name==='Slide')for(let i=0;i<60;i++)hero.update(1/60,{grounded:true,speed:110,...pose(0)});
  const times=[], positions=bones.map(()=>[]),rotations=bones.map(()=>[]);
  const frames=Math.round(duration*60);
  for(let frame=0;frame<=frames;frame++){
    const t=duration*frame/frames;
    times.push(t);
    if(frame)hero.update(duration/frames,{grounded:true,speed:110,...pose(t)});
    for(const [i,bone] of bones.entries()){
      positions[i].push(...bone.position);
      rotations[i].push(...bone.quaternion);
    }
  }
  const tracks=[];
  for(const [i,bone] of bones.entries()){
    if(name==='Run'||name==='Idle'){
      const p=positions[i],q=rotations[i],last=times.length-1;
      const delta=p.slice(last*3).map((value,axis)=>p[axis]-value);
      const correction=new Quaternion().fromArray(q).multiply(new Quaternion().fromArray(q,last*4).invert());
      for(let frame=0;frame<=last;frame++){
        const t=frame/last,blend=t*t*(3-2*t);
        for(let axis=0;axis<3;axis++)p[frame*3+axis]+=delta[axis]*blend;
        const rotation=new Quaternion().slerp(correction,blend).multiply(new Quaternion().fromArray(q,frame*4));
        rotation.normalize().toArray(q,frame*4);
      }
    }
    tracks.push(new VectorKeyframeTrack(bone.uuid+'.position',times,positions[i]));
    tracks.push(new QuaternionKeyframeTrack(bone.uuid+'.quaternion',times,rotations[i]));
  }
  clips.push(new AnimationClip(name,duration,tracks));
}
hero.reset();
const bytes=await new GLTFExporter().parseAsync(hero.root,{
  binary:true,onlyVisible:true,animations:clips,includeCustomExtensions:false,
});
const restored=await new GLTFLoader().parseAsync(bytes,'');
let skins=0, joints=0;
restored.scene.traverse(node=>{
  if(node.isSkinnedMesh){skins++;joints=Math.max(joints,node.skeleton.bones.length);}
});
const expectedSkins=hero.root.children.filter(node=>node.isSkinnedMesh).length;
if(skins!==expectedSkins||joints!==20||restored.animations.length!==actions.length)throw Error('Courier export lost rig or clips');
const target=path.resolve('web/games/subway-surfers-clone/assets/medina/courier.glb');
await fs.mkdir(path.dirname(target),{recursive:true});
await fs.writeFile(target,Buffer.from(bytes));
console.log(JSON.stringify({target,bytes:bytes.byteLength,skins,joints,clips:restored.animations.map(clip=>clip.name)}));
hero.dispose();

