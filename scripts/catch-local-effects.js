import * as Three from 'three';

export function createCatchAbilityEffects(scene){
  const ringMaterial=new Three.MeshBasicMaterial({color:0x58ebff,transparent:true,
    opacity:0,depthWrite:false,blending:Three.AdditiveBlending});
  const ring=new Three.Mesh(new Three.RingGeometry(.83,1,40).rotateX(-Math.PI/2),ringMaterial);
  ring.name='Shield activation ripple';
  scene.add(ring);
  const sparkMaterial=new Three.MeshBasicMaterial({color:0xffb443,transparent:true,
    opacity:0,depthWrite:false,blending:Three.AdditiveBlending});
  const trail=new Three.InstancedMesh(new Three.PlaneGeometry(1,1).rotateX(-Math.PI/2),sparkMaterial,8);
  trail.name='Boost trail';
  trail.frustumCulled=false;
  scene.add(trail);
  const matrix=new Three.Matrix4();
  let lastShield=false,shieldAt=-1000,game;
  return (state,player,actor,active)=>{
    if(state!==game){game=state;lastShield=false;shieldAt=-1000;}
    const shield=active&&player.shield>state.elapsed&&!player.caught;
    const boost=active&&player.boost>state.elapsed&&!player.caught;
    if(shield&&!lastShield){
      shieldAt=state.elapsed;
      ring.position.set(actor.position.x,.06,actor.position.z);
    }
    lastShield=shield;
    const age=(state.elapsed-shieldAt)/460;
    ring.visible=active&&age>=0&&age<1;
    if(ring.visible){ring.scale.setScalar(.65+age*1.4);ringMaterial.opacity=(1-age)*.74;}
    trail.visible=boost;
    if(!boost)return;
    sparkMaterial.opacity=.32;
    for(let i=0;i<8;i++){
      const t=((state.elapsed*.005+i*.125)%1);
      const x=actor.position.x+((i%4)-1.5)*.17;
      matrix.makeScale(.035+t*.035,1,.19+t*.26).setPosition(x,.063,actor.position.z+.25+t*2.2);
      trail.setMatrixAt(i,matrix);
    }
    trail.instanceMatrix.needsUpdate=true;
  };
}
