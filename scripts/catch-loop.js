import * as T from 'three';
import {createStreetPool} from './catch-pool.js';
import {createContactFeedback} from './catch-events.js';

// Only the packaged four-player street uses this presenter. The fixed-tick
// simulation, input handling, character loading and collision rules are shared.
export function prepareRound(scene,camera,actors,coins,factory,environment,audio,effects,seat,visuals,controls){
 const pool=createStreetPool(scene,factory,actors,coins,camera);
 const feedback=createContactFeedback(audio,effects,seat,document.querySelector('#collision-feedback'));
 const anim={running:true,boosted:false,stumbling:false,throwWeight:0,y:0,sliding:false};
 const preview=actors.map(a=>a.root.visible);
 let round=null,lastStep=-1,lastToken=0,lastY=0,hudAt=-1;
 // Compile and actually draw the hidden variants before enabling Start.
 const hidden=[];
 scene.traverse(o=>{
  if(o.castShadow)o.castShadow=false;
  if(o.receiveShadow)o.receiveShadow=false;
  if(!o.visible){hidden.push(o);o.visible=true}
 });
 camera.position.set(0,2.5,5);camera.lookAt(0,1,-8);
 return {
  ready(){
   pool.hide();
   for(const o of hidden)o.visible=false;
   for(let i=0;i<actors.length;i++)actors[i].root.visible=preview[i];
  },
  update(g,dt){
   if(round!==g){round=g;lastToken=0;lastStep=-1;lastY=0;hudAt=-1}
   const own=g.members[seat],t=g.elapsed,lead=own.caught?0:(own.gap||0),distance=g.distance+lead;
   const blend=1-Math.exp(-35*dt);
   for(let i=0;i<actors.length;i++){
    const a=actors[i],p=g.members[i],z=lead-(p.gap||0),root=a.root;
    root.visible=!p.caught&&(i===seat||own.caught||z<3.9&&(z<-.7||Math.abs(p.x-own.x)>1.1));
    if(!root.visible&&i!==0)continue;
    root.position.x=T.MathUtils.lerp(root.position.x,p.x,blend);
    root.position.y=T.MathUtils.lerp(root.position.y,p.y+a.floor,blend);
    root.position.z=T.MathUtils.lerp(root.position.z,z,blend);
    root.rotation.z=T.MathUtils.damp(root.rotation.z,T.MathUtils.clamp((p.lane*2.25-p.x)*-.07,-.14,.14),14,dt);
    const phase=i?Infinity:t-Math.max(p.lastShoot,p.lastCatch);
    anim.throwWeight=phase<650?T.MathUtils.smoothstep(phase,0,140)*(1-T.MathUtils.smoothstep(phase,360,650)):0;
    anim.y=Math.max(0,p.y-(p.support||0));anim.sliding=t<p.slideUntil;
    anim.boosted=p.boost>t;anim.stumbling=p.stumbleUntil>t;anim.running=g.phase==='running';
    a.update(dt,anim);
   }
   feedback(g,lead);
   visuals(g,actors,lead,g);
   const portrait=camera.aspect<.8,y=own.caught?0:own.y;
   const fov=T.MathUtils.damp(camera.fov,(portrait?48:58)+(own.boost>t?7:0),8,dt);
   if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
   camera.position.x=T.MathUtils.damp(camera.position.x,own.x*.7+own.lane*.34-(portrait&&seat===1?.255:0),14,dt);
   camera.position.y=T.MathUtils.damp(camera.position.y,3+y*.8,12,dt);
   camera.position.z=T.MathUtils.damp(camera.position.z,(portrait?5.4:6.6)+y*.22,9,dt);
   camera.lookAt(camera.position.x,(portrait?.23:1.03)+y*.55,-7);
   scene.userData.catchCameraZ=camera.position.z;
   environment.update(distance,camera);
   pool.update(g,own,seat,distance);
   const step=Math.floor(g.distance/2.8);
   if(!own.caught&&own.y===0&&step!==lastStep&&t>=own.slideUntil&&t>=own.stumbleUntil){
    effects.emit(own.x,.06,.15,'dust',3);
    if(lastStep>=0)audio.play('step');
    lastStep=step;
   }
   if(lastY>.1&&own.y===0)effects.emit(own.x,.08,0,'dust',10);
   lastY=own.y;
   if(own.tokens>lastToken){effects.emit(own.x,1,0,'coin',9);audio.play('coin');lastToken=own.tokens}
   effects.update(dt,g.speed);
   if(t>=hudAt){controls(g,seat);hudAt=t+80}
  }
 };
}
