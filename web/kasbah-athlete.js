import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
let source;
const dyes={'kasbah-guard':0x991336,'kasbah-saffron':0xf29521,'kasbah-blue':0x3166bd};
export async function athlete(id,low){
  source??=new GLTFLoader().loadAsync('assets/kasbah.glb').catch(e=>{source=null;throw e});
  const glb=await source;
  const root=new T.Group(),model=clone(glb.scene),ownedMaterials=new Set();
  model.position.y=.94;root.add(model);
  model.traverse(n=>{
    if(!n.isSkinnedMesh)return;
    n.frustumCulled=false;n.castShadow=!low;
    const m=n.material=n.material.clone();ownedMaterials.add(m);
    m.side=T.FrontSide;
    if(low){m.normalMap=m.roughnessMap=m.metalnessMap=null;m.metalness=0;m.roughness=.84}
    {
      const color=new T.Color(dyes[id]||0x087461);
      m.onBeforeCompile=s=>{
        s.uniforms.jersey={value:color};
        s.vertexShader='varying vec3 clothPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothPos=position;');
        s.fragmentShader='varying vec3 clothPos;uniform vec3 jersey;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          vec3 rgb=diffuseColor.rgb;
          float cloth=smoothstep(.002,.025,max(rgb.g,rgb.b)-rgb.r*1.3);
          diffuseColor.rgb=mix(rgb,jersey*max(.08,4.0*max(rgb.g,rgb.b )),cloth);
          vec2 uvStar=clothPos.xy-vec2(0.,.43);
          float r=length(uvStar);
          float a=atan(uvStar.y,uvStar.x);
          float edge=.106+.026*cos(8.*a);
          float band=min(abs(r-edge),min(abs(r-edge*.62),abs(r-.145)));
          float motif=1.-smoothstep(.003,.009,band);
          float piping=1.-smoothstep(.005,.012,abs(abs(clothPos.x)-.182));
          float trim=max(motif, piping*step(-.81,clothPos.y)*step(clothPos.y,.075));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.61,.135),trim*cloth);`);
      };
    }
  });
  const mixer=new T.AnimationMixer(model),hips=model.getObjectByName('Hips');
  const actions={};
  for(const [key,no] of Object.entries({run:'118',idle:'093',slide:'048',jump:'047'})){
    const clip=glb.animations.find(a=>a.name==='human_000'+no);
    const action=actions[key]=mixer.clipAction(clip);
    if(key==='slide'||key==='jump'){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true}
  }
  const aim=new T.Quaternion().setFromEuler(new T.Euler(0,1.25,-.15));
  let last='';
  function update(dt,s){
    const key=!s.running?'idle':s.sliding?'slide':s.y>.04?'jump':'run';
    if(key!==last){
      const next=actions[key].reset().setEffectiveWeight(1).play();
      if(last){actions[last].fadeOut(.115);next.fadeIn(.115)}
      last=key;
    }
    actions.slide.timeScale=1.533/.70;
    actions.run.timeScale=T.MathUtils.clamp((s.speed||9.5)/9.5,1,1.35);
    mixer.update(dt);
    if(key==='jump')hips.position.y=-.015;
    if(s.throwWeight){
      const arm=model.getObjectByName('RightArm');
      arm.quaternion.slerp(aim,s.throwWeight);
    }
  }
  update(0,{running:false});
  return {id,root,hips,floor:0,ownedMaterials,update,
    diagnostics:()=>({id,clip:last,bones:glb.scene.getObjectByName("model").skeleton.bones.length,rig:'Rodin'}),
    dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);model.traverse(n=>n.skeleton?.dispose());for(const m of ownedMaterials)m.dispose()}};
}
