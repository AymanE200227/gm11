import * as THREE from 'three';
import {limbIK} from './character-ik-source.js';

// Local, reproducible rig for the supplied static meshes. This is an analytic
// animation, not an imported mocap clip. Bind geometry and source GLBs stay intact.
export function rigStaticRunner(geometry,material){
  geometry.computeBoundingBox();const tPose=geometry.boundingBox.max.x>.62;
  const bones=[],ids={},add=(name,parent,x,y,z=0)=>{const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);if(parent)bones[ids[parent]].add(b);ids[name]=bones.length;bones.push(b);};
  add('root',null,0,0);add('pelvis','root',0,.86);add('spine','pelvis',0,.22);add('chest','spine',0,.22);add('neck','chest',0,.18);add('head','neck',0,.09);
  for(const [side,s]of [['l',-1],['r',1]]){
    add('clavicle_'+side,'chest',s*.13,.04);
    add('upperarm_'+side,'clavicle_'+side,s*.13,0);
    add('lowerarm_'+side,'upperarm_'+side,s*(tPose?.27:.095),tPose?0:-.245);
    add('hand_'+side,'lowerarm_'+side,s*(tPose?.22:.065),tPose?0:-.23);
    add('thigh_'+side,'pelvis',s*.125,-.015);
    add('calf_'+side,'thigh_'+side,0,-.37);
    add('foot_'+side,'calf_'+side,0,-.365,.02);
    add('toe_'+side,'foot_'+side,0,-.045,.12);
  }
  const vertices=geometry.attributes.position,indices=new Uint16Array(vertices.count*4),weights=new Float32Array(vertices.count*4);
  const smooth=(a,b,v)=>{const t=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),ax=Math.abs(x),side=x<0?'l':'r';
    let pair=['pelvis','spine'],blend=smooth(.91,1.15,y);
    if(y>1.18){pair=['spine','chest'];blend=smooth(1.18,1.34,y);}
    if(y>1.43){pair=['neck','head'];blend=smooth(1.43,1.57,y);}
    if(y<.86){
      pair=['thigh_'+side,'pelvis'];blend=smooth(.72,.88,y);
      // Keep the outer long tunic attached to the thigh, rather than stretching
      // its hem around a bending knee. Narrow trouser/boot vertices follow legs.
      if(y<.61&&ax<.205){pair=['calf_'+side,'thigh_'+side];blend=smooth(.35,.55,y);}
      if(y<.23){pair=['foot_'+side,'calf_'+side];blend=smooth(.13,.25,y);}
    }
    const boundary=tPose?.285:.25+Math.max(0,1.34-y)*.29;
    if(y>.68&&y<1.43&&ax>boundary){
      const along=tPose?ax:1.34-y;
      pair=['upperarm_'+side,'lowerarm_'+side];blend=smooth(tPose?.46:.17,tPose?.60:.32,along);
      if(along>(tPose?.65:.40)){pair=['lowerarm_'+side,'hand_'+side];blend=smooth(tPose?.65:.40,tPose?.77:.49,along);}
    }
    indices[i*4]=ids[pair[0]];indices[i*4+1]=ids[pair[1]];weights[i*4]=1-blend;weights[i*4+1]=blend;
  }
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const mesh=new THREE.SkinnedMesh(geometry,material);mesh.add(bones[0]);mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.frustumCulled=false;mesh.userData.tPose=tPose;return mesh;
}

export function staticRunnerMotion(root){
  const rigs=[];root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;
    const by=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name,b]));
    const limbs=['l','r'].map((side,i)=>({side:i?1:-1,foot:by['foot_'+side],hand:by['hand_'+side],leg:limbIK(by['thigh_'+side],by['calf_'+side],by['foot_'+side]),arm:limbIK(by['upperarm_'+side],by['lowerarm_'+side],by['hand_'+side])}));
    rigs.push({mesh,by,limbs,bind:mesh.skeleton.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()}))});
  });
  const goal=new THREE.Vector3(),pole=new THREE.Vector3(),world=new THREE.Quaternion(),parent=new THREE.Quaternion();let phase=0,runBlend=0,air=0,crouch=0,ride=0,flight=0;
  return {update(dt,{running,y,sliding,riding=false,flying=false,speed}){
    phase+=dt*Math.PI*2/.64*THREE.MathUtils.clamp(speed/10,.7,1.85);
    runBlend=THREE.MathUtils.damp(runBlend,running?1:0,14,dt);air=THREE.MathUtils.damp(air,y>.08?1:0,22,dt);crouch=THREE.MathUtils.damp(crouch,sliding?1:0,22,dt);
    ride=THREE.MathUtils.damp(ride,riding?1:0,18,dt);flight=THREE.MathUtils.damp(flight,flying?1:0,18,dt);
    for(const {mesh,by,limbs,bind}of rigs){
      mesh.skeleton.bones.forEach((b,i)=>{b.position.copy(bind[i].position);b.quaternion.copy(bind[i].quaternion);});
      by.pelvis.position.y=.86+.025*Math.cos(phase*2)*runBlend*(1-air)*(1-crouch)-.32*crouch-.14*ride;
      by.pelvis.rotation.y=Math.sin(phase)*.065*runBlend*(1-crouch);by.chest.rotation.y=-Math.sin(phase)*.09*runBlend;
      by.spine.rotation.x=-.08*runBlend-.95*crouch;by.head.rotation.x=.08*runBlend+.50*crouch;
      root.updateWorldMatrix(true,true);
      for(const limb of limbs){
        const cycle=((phase/(2*Math.PI)+(limb.side>0?.5:0))%1+1)%1,stance=cycle<.44;
        const t=stance?cycle/.44:(cycle-.44)/.56;
        let z=stance?.28-.56*t:-.28+.56*(t*t*(3-2*t)),lift=stance?0:Math.sin(t*Math.PI)*.35;
        z*=runBlend;lift*=runBlend;z=THREE.MathUtils.lerp(z,limb.side*.13,air);lift=THREE.MathUtils.lerp(lift,.20,air);
        goal.set(limb.side*(.125+.05*ride),.10+lift*(1-crouch)*(1-ride)*(1-flight)+.13*flight,z*(1-crouch)*(1-ride)+limb.side*.19*(crouch+ride));
        pole.set(limb.side*.14,.48,.8);mesh.localToWorld(goal);mesh.localToWorld(pole);limb.leg(goal,pole);
        // Restore a level sole after the two-bone solution (no limb scaling).
        mesh.getWorldQuaternion(world);limb.foot.parent.getWorldQuaternion(parent).invert();limb.foot.quaternion.copy(parent.multiply(world));
        goal.set(limb.side*.31,1.09-.30*crouch,.10-Math.sin(phase)*limb.side*.27*runBlend*(1-air)*(1-crouch)+.12*air);
        goal.x+=limb.side*.16*ride;goal.y+=.10*ride+.12*flight;goal.z+=.10*ride+.08*flight;
        pole.set(limb.side*.46,1.02-.27*crouch,-.46);mesh.localToWorld(goal);mesh.localToWorld(pole);limb.arm(goal,pole);
        limb.hand.rotation.x=-.12;limb.hand.rotation.z=limb.side*.08;
      }
    }
  },joints:rigs.flatMap(r=>r.limbs.map(l=>({hand:l.hand,foot:l.foot}))) };
}
