import {arenaPose as original} from './arena-animation.js';

export function arenaPose(p,t,w){
  const pose=original(p,t,w);
  // Use travel rather than elapsed time so armour weight changes step cadence.
  if(!pose.air&&!pose.dodge)pose.stride=Math.sin(p.travel*4.2)*Math.min(1,Math.abs(p.vx)/3.9);
  // Ease into contact on the attack clock, then follow through with the load.
  if(pose.attacking&&!p.blocking){
    const phase=(t-p.attackAt)/w.windup;
    const load=Math.sin(Math.min(1,phase)*Math.PI);
    const recovery=Math.max(0,(t-p.attackAt-w.windup)/w.recovery);
    const carry=Math.sin(Math.PI*recovery)*(1-recovery);
    const heavy=p.weapon==='axe', thrust=p.weapon==='spear';
    pose.shoulder=.22+load*(heavy?.76:.39)-pose.strike*(thrust?1.72:1.85)-carry*(heavy?.58:.21);
    pose.elbow=-.65-load*.48+pose.strike*(thrust?.6:.29)-carry*.2;
    pose.torso=-load*(heavy?.32:.2)+pose.strike*(thrust?.38:.25)+carry*.22-pose.recoil*.16;
  }
  if(p.downUntil>t){
    pose.recoil=1;
    pose.torso=-.38*Math.min(1,(p.downUntil-t)/180);
    pose.stride=0;
  }
  return pose;
}
