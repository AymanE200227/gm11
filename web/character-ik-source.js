import * as THREE from 'three';

// Analytic two-bone IK. Works in world space across imported bind-axis conventions.
// Solves rotations only: bone lengths, skin weights and simulation coordinates stay intact.
export function limbIK(upper,lower,end){
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),direction=new THREE.Vector3(),bend=new THREE.Vector3(),elbow=new THREE.Vector3(),target=new THREE.Vector3(),from=new THREE.Vector3(),to=new THREE.Vector3();
  const delta=new THREE.Quaternion(),world=new THREE.Quaternion(),parent=new THREE.Quaternion();
  const rotate=(bone,child,point,weight)=>{
    bone.getWorldPosition(a);child.getWorldPosition(b);from.subVectors(b,a).normalize();to.subVectors(point,a).normalize();
    delta.setFromUnitVectors(from,to);world.copy(bone.getWorldQuaternion(world)).premultiply(delta);
    parent.copy(bone.parent.getWorldQuaternion(parent)).invert().multiply(world);
    bone.quaternion.slerp(parent,weight);bone.updateWorldMatrix(false,true);
  };
  return (goal,pole,weight=1)=>{
    upper.updateWorldMatrix(true,true);upper.getWorldPosition(a);lower.getWorldPosition(b);end.getWorldPosition(c);
    const l1=a.distanceTo(b),l2=b.distanceTo(c);direction.subVectors(goal,a);
    const distance=THREE.MathUtils.clamp(direction.length(),Math.abs(l1-l2)+.001,(l1+l2)*.96);direction.normalize();
    target.copy(a).addScaledVector(direction,distance);
    bend.subVectors(pole,a).addScaledVector(direction,-bend.dot(direction));
    if(bend.lengthSq()<1e-8)bend.set(0,0,1).addScaledVector(direction,-direction.z);
    bend.normalize();const along=(l1*l1-l2*l2+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,l1*l1-along*along));
    elbow.copy(a).addScaledVector(direction,along).addScaledVector(bend,height);
    rotate(upper,lower,elbow,weight);rotate(lower,end,target,weight);
  };
}

export function runnerMotionLayer(root){
  const named=(a,b)=>root.getObjectByName(a)||root.getObjectByName(b);
  const arms=['l','r'].map(side=>{
    const prefix=side==='l'?'Left':'Right',upper=named('upperarm_'+side,prefix+'Arm'),fore=named('lowerarm_'+side,prefix+'ForeArm'),hand=named('hand_'+side,prefix+'Hand');
    return upper&&fore&&hand?{upper,fore,hand,solve:limbIK(upper,fore,hand),side:side==='l'?-1:1}:null;
  }).filter(Boolean);
  const shoulder=new THREE.Vector3(),goal=new THREE.Vector3(),pole=new THREE.Vector3();
  const legs=['l','r'].map(side=>{const prefix=side==='l'?'Left':'Right',upper=named('thigh_'+side,prefix+'UpLeg'),lower=named('calf_'+side,prefix+'Leg'),foot=named('foot_'+side,prefix+'Foot');return upper&&lower&&foot?{upper,foot,side:side==='l'?-1:1,solve:limbIK(upper,lower,foot)}:null;}).filter(Boolean);
  const hip=named('pelvis','Hips'),spine=named('spine_03','Spine1'),chest=named('spine_05','Spine2'),origin=new THREE.Vector3(),direction=new THREE.Vector3(),wanted=new THREE.Vector3(),q=new THREE.Quaternion(),parentQ=new THREE.Quaternion();
  return {update(phase,{running,air,crouch,riding=0,flying=0},weight){
    if(!weight)return;
    root.updateWorldMatrix(true,true);
    if(crouch>.001&&hip&&spine&&chest){
      hip.getWorldPosition(origin);origin.y-=.14*crouch;hip.position.copy(hip.parent.worldToLocal(origin));root.updateWorldMatrix(true,true);
      spine.getWorldPosition(origin);chest.getWorldPosition(direction);direction.sub(origin).normalize();wanted.set(0,.83,.55).transformDirection(root.matrixWorld);
      q.setFromUnitVectors(direction,wanted).multiply(spine.getWorldQuaternion(parentQ));parentQ.copy(spine.parent.getWorldQuaternion(parentQ)).invert().multiply(q);spine.quaternion.slerp(parentQ,crouch*.8);root.updateWorldMatrix(true,true);
      for(const leg of legs){root.worldToLocal(leg.upper.getWorldPosition(origin));const side=Math.sign(origin.x)||leg.side;goal.set(side*.14,.23,side<0?.28:-.22);pole.set(side*.16,.5,.8);root.localToWorld(goal);root.localToWorld(pole);leg.solve(goal,pole,crouch);}
    }
    if(riding>.001&&hip){
      hip.getWorldPosition(origin);origin.y-=.15*riding;hip.position.copy(hip.parent.worldToLocal(origin));root.updateWorldMatrix(true,true);
    }
    if(riding>.001||flying>.001)for(const leg of legs){
      root.worldToLocal(leg.upper.getWorldPosition(origin));const side=Math.sign(origin.x)||leg.side;
      const sole=hip?.name==='pelvis'?.23:.10;
      goal.set(side*(.13+.06*riding),sole+.14*flying,side*.19*riding+.08*flying);
      pole.set(side*.16,.5,.8);root.localToWorld(goal);root.localToWorld(pole);leg.solve(goal,pole,Math.max(riding,flying)*weight);
    }
    for(const arm of arms){
      root.worldToLocal(arm.upper.getWorldPosition(shoulder));
      const side=Math.sign(shoulder.x)||arm.side,swing=Math.sin(phase)*side*(running?.22:.015),drop=THREE.MathUtils.lerp(.29,.23,air);
      goal.set(shoulder.x+side*.035,shoulder.y-drop+crouch*.04,shoulder.z+.13+swing*(1-crouch));
      goal.x+=side*.18*riding;goal.y+=.10*riding+.13*flying;goal.z+=.10*riding+.08*flying;
      pole.set(shoulder.x+side*.18,shoulder.y-.24,shoulder.z-.38);
      root.localToWorld(goal);root.localToWorld(pole);arm.solve(goal,pole,weight);
    }
  },joints:arms};
}
