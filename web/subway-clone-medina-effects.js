import * as THREE from 'three';
import {sculptRunnerPowerups} from './runner-powerup-visuals-source.js';
import {createMedinaHero} from './subway-clone-medina-hero.js';

const powers={Magnet:'magnet',SuperSneakers:'boots','2xScore':'multiplier',Jetpack:'jetpack',board:'board'};

export function medinaPowerups(low) {
  const models=sculptRunnerPowerups(low);
  const materials=[
    new THREE.MeshStandardMaterial({vertexColors:true,metalness:.58,roughness:.32}),
    new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  ];
  const prefabs=new Map();
  for(const [name,kind] of Object.entries(powers)){
    const root=new THREE.Group();
    for(const [index,geometry] of models.get(kind).entries()){
      if(!geometry)continue;
      const mesh=new THREE.Mesh(geometry,materials[index]);
      mesh.scale.setScalar(name==='board'?5.8:4.3);
      root.add(mesh);
    }
    root.updateMatrixWorld(true);
    prefabs.set(name,{root});
  }
  return {
    prefab:name=>prefabs.get(name),
    dispose(){
      for(const pair of models.values())for(const geometry of pair)geometry?.dispose();
      for(const material of materials)material.dispose();
    },
  };
}

export function medinaGuard() {
  const rig=createMedinaHero({guard:true});
  rig.root.position.z=-18;
  rig.root.visible=false;
  const frameState={grounded:true,vy:0,speed:110,paused:false,idle:false};
  return {
    ...rig,
    update(dt,state){
      const caught=state.phase==='over';
      rig.root.visible=Boolean((state.guard||caught)&&!state.jetpack);
      if(!rig.root.visible){rig.root.position.z=-18;return;}
      rig.root.position.x=THREE.MathUtils.damp(rig.root.position.x,state.x,10,dt);
      rig.root.position.y=state.ground;
      rig.root.position.z=THREE.MathUtils.damp(rig.root.position.z,caught?-3:-13,5,dt);
      frameState.speed=state.speed;frameState.idle=caught;
      rig.update(dt,frameState);
    },
  };
}

const tones={
  coin:[930,1650,.14,'sine'], jump:[260,620,.15,'sine'], roll:[230,80,.18,'triangle'],
  guard:[170,125,.18,'triangle'], stumble:[260,125,.21,'triangle'], crash:[120,52,.3,'triangle'],
  board:[330,520,.24,'sine'], shield:[460,210,.25,'triangle'],
};
const powerTone=[460,920,.23,'sine'];

export function medinaSound(){
  let context;
  const active=new Set();
  return {
    unlock(){
      if(!window.AudioContext)return;
      context??=new AudioContext();
      if(context.state==='suspended')context.resume().catch(()=>{});
    },
    play(name){
      const note=Object.hasOwn(tones,name)?tones[name]:Object.hasOwn(powers,name)?powerTone:null;
      if(!note||context?.state!=='running'||active.size>=6)return;
      const [from,to,length,type]=note,now=context.currentTime;
      const oscillator=context.createOscillator(),envelope=context.createGain();
      oscillator.type=type;
      oscillator.frequency.setValueAtTime(from,now);
      oscillator.frequency.exponentialRampToValueAtTime(to,now+length);
      envelope.gain.setValueAtTime(.001,now);
      envelope.gain.exponentialRampToValueAtTime(.12,now+.018);
      envelope.gain.exponentialRampToValueAtTime(.001,now+length);
      oscillator.connect(envelope).connect(context.destination);
      active.add(oscillator);
      oscillator.onended=()=>{active.delete(oscillator);oscillator.disconnect();envelope.disconnect();};
      oscillator.start(now);oscillator.stop(now+length);
    },
    stop(){for(const voice of active)voice.stop();active.clear();},
    playing:()=>active.size,
    dispose(){context?.close().catch(()=>{});},
  };
}
