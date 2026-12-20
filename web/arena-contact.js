import * as THREE from 'three';
import {arenaWeapons} from './arena-simulation.js';

// Overlay only. The base animation owns shoulder/elbow motion, body pitch and
// yaw. The wrist, body roll and shield tilt below are sampled independently.
const profiles={
  sword:{wind:-.6,follow:.82,weight:1,tint:0xffcf71},
  spear:{wind:-.92,follow:.4,weight:.74,tint:0x8fefe5},
  axe:{wind:-1.35,follow:1.12,weight:1.35,tint:0xff925d}
};
const smooth=THREE.MathUtils.smoothstep;

function makeRibbon(scene,samples){
  const geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(6*samples),3).setUsage(THREE.DynamicDrawUsage);
  const colors=[],indices=[];
  for(let i=0;i<samples;i++){
    const light=(1-i/samples)**2;
    colors.push(light*.09,light*.09,light*.09,light,light,light);
    const n=2*i;
    if(i>0)indices.push(n-2,n-1,n,n,n-1,n+1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,opacity:.68,depthWrite:false,side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending,forceSinglePass:true
  }));
  mesh.visible=false;
  mesh.frustumCulled=false;
  scene.add(mesh);
  const point=new THREE.Vector3();
  let count=0,previous=-Infinity,attack=-1;
  return (f,p,elapsed,visible)=>{
    // Never draw a bridge across jumps in the network clock or a rematch.
    if(!visible||p.attackId!==attack||elapsed<previous||elapsed-previous>90){
      count=0;
      mesh.visible=false;
    }
    if(!visible||elapsed===previous)return;
    if(elapsed>previous&&elapsed-previous<12)return;
    previous=elapsed;
    attack=p.attackId;
    f.weapon.updateWorldMatrix(true,false);
    const end=p.weapon==='axe'?-.79:f.sword.position.y-.45*f.sword.scale.y;
    position.array.copyWithin(6,0,position.array.length-6);
    for(let i=0;i<2;i++){
      point.set(p.weapon==='axe'?.1:0,i?end:end*.45,0).applyMatrix4(f.weapon.matrixWorld);
      position.setXYZ(i,point.x,point.y,point.z);
    }
    count=Math.min(samples,count+1);
    position.needsUpdate=true;
    geometry.setDrawRange(0,6*(count-1));
    mesh.material.color.setHex(profiles[p.weapon].tint);
    mesh.visible=count>1;
  };
}

function makeContact(scene,low){
  const trail=makeRibbon(scene,low?4:7);
  const flash=new THREE.Mesh(new THREE.RingGeometry(.77,1,8,1,Math.PI/8),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  flash.visible=false;
  scene.add(flash);
  return function pose(f,g,seat,confirmed,reduced){
    const p=g.members[seat],spec=arenaWeapons[p.weapon],profile=profiles[p.weapon];
    const age=g.elapsed-p.attackAt,after=age-spec.windup;
    const active=g.phase==='running'&&p.attackId>0&&age>=0&&after<spec.recovery;
    const windup=active?smooth(age,0,spec.windup*.58)*(1-smooth(age,spec.windup*.65,spec.windup+40)):0;
    const follow=active?smooth(after,-10,90)*(1-smooth(after,95,spec.recovery)):0;
    let contact;
    for(let i=confirmed.events.length-1;i>=0;i--){
      const e=confirmed.events[i];
      if(g.elapsed-e.at>440)break;
      if(e.seat===seat&&(e.type==='block'||e.type==='hit')){contact=e;break;}
    }
    // Signed damped response returns to rest without accumulating frame deltas.
    const since=contact?g.elapsed-contact.at:Infinity;
    const blocked=contact?.type==='block';
    const weight=contact?profiles[g.members[contact.source].weapon].weight:0;
    const impulse=since>=0&&since<440&&g.phase==='running'?
      weight*Math.sin(since*.031)*Math.exp(-since*.009)*(1-smooth(since,300,440)):0;
    const motion=reduced?.3:1;
    f.body.rotation.z=motion*(.055*profile.weight*(windup-follow)+impulse*(blocked?.045:.16));
    f.weapon.rotation.x=motion*(profile.wind*windup+profile.follow*follow);
    f.weapon.rotation.z=motion*impulse*.32;
    f.shield.rotation.y=blocked?motion*impulse*.52:0;
    trail(f,p,g.elapsed,!reduced&&active&&age>=spec.windup*.55&&after<spec.recovery*.52);
    flash.visible=!reduced&&since>=0&&since<210&&g.phase==='running';
    if(flash.visible){
      const progress=since/210;
      if(blocked)f.shield.getWorldPosition(flash.position);
      else flash.position.set(f.root.position.x+p.facing*.23,f.root.position.y+1.29,0);
      flash.position.z+=.37;
      flash.scale.setScalar(.1+.36*weight*(1-(1-progress)**3));
      flash.material.color.setHex(blocked?0x72f3d1:0xffae61);
      flash.material.opacity=(1-progress)**2;
    }
  };
}

export function createArenaContactLayer(low,motionPreference){
  let poses;
  return function update(scene,fighters,game,confirmed){
    if(!game)return;
    poses??=fighters.map(()=>makeContact(scene,low));
    for(let seat=0;seat<poses.length;seat++){
      poses[seat](fighters[seat],game,seat,confirmed??game,motionPreference.matches);
    }
  };
}
