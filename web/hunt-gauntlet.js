import * as THREE from 'three';
import {HUNT} from './hunt-simulation.js';

// The authoritative projectile ends immediately. Only the brass fingers and
// tether return to the wrist. A return never acquires another target.
export function createReel(){
  let last=null,returnAt=null,seen=-Infinity;
  const state={x:0,reach:0,curl:0,returning:false};
  return (time,hand,running,lunging,reduced)=>{
    if(!running||time<seen||time-seen>300||lunging||reduced){
      last=null;returnAt=null;
    }
    seen=time;
    if(hand&&running){
      last=hand;returnAt=null;
      state.x=hand.x;state.reach=hand.reach;state.returning=false;
      state.curl=reduced?.45:1-THREE.MathUtils.smoothstep(time-hand.bornAt,0,HUNT.handWindup);
      return state;
    }
    if(!last)return null;
    returnAt??=time;
    const t=(time-returnAt)/230;
    if(t>=1||last.reach<=0){last=null;return null}
    state.reach=last.reach*(1-t*t*(3-2*t));
    state.returning=true;
    state.curl=THREE.MathUtils.smoothstep(t,0,.35);
    return state;
  };
}

// Two hinged phalanges per finger plus a thumb. All ten brass links share
// geometry and material and update in a single instanced draw.
export function addBrassFingers(tip,material){
  const links=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,10);
  links.name='hunt-brass-fingers';
  links.frustumCulled=false;
  links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tip.add(links);
  const joint=new THREE.Object3D(),center=new THREE.Object3D();
  joint.add(center);
  let previous=-1;
  return curl=>{
    if(previous===curl)return;
    previous=curl;
    for(let finger=0;finger<5;finger++){
      const thumb=finger===4,side=finger-1.5;
      joint.position.set(thumb?-.16:side*.094,thumb?.17:.31,.065);
      joint.rotation.set(.12+curl*.92,0,thumb?.82:-side*.17*(1-curl),'ZXY');
      for(let segment=0;segment<2;segment++){
        const length=(thumb?.13:.155-Math.abs(side)*.018)*(segment?.82:1);
        center.position.set(0,length*.5,0);
        center.scale.set(.079,length-.005,.082);
        joint.updateMatrixWorld(true);
        links.setMatrixAt(finger*2+segment,center.matrixWorld);
        joint.translateY(length);
        joint.rotateX(.32+curl*1.25);
      }
    }
    links.instanceMatrix.needsUpdate=true;
  };
}
