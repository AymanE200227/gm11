// Control only the 3D viewport. Keep the output canvas and HTML HUD stable.
export function outputRatio(width,height,dpr){
 return Math.min(Math.max(1,dpr||1),1.5,Math.sqrt(2_100_000/Math.max(1,width*height)));
}

export function createScale(){
 let percent=84, samples=0, slow=0, good=0;
 function reset(){samples=slow=good=0}
 return {
  reset,
  sample(ms){
   if(!Number.isFinite(ms)||ms<=0||ms>250)reset();
   else{
    if(ms>20)slow++;
    if(++samples===60){
     if(slow>=10){percent=Math.max(72,percent-6);good=0}
     else if(slow<=2){
      if(++good>=3){percent=Math.min(96,percent+6);good=0}
     }else good=0;
     samples=slow=0;
    }
   }
   return percent/100;
  }
 };
}

// This is a camera-only prediction. Never reuse a synthetic frame or step
// game time to generate one. Require a fresh draw on actions and camera cuts.
export function canProject(dt,travel,cameraShift,fovChange,game){
 if(!(dt>0&&dt<=35&&travel>0&&travel<.55&&cameraShift<.015&&fovChange<.05))return false;
 const t=game.elapsed;
 if(t-game.lastCollision?.at<500)return false;
 return !game.members.some(p=>p.y>.01||p.slideUntil>t||t-p.laneAt<240||p.shield>t||p.boost>t||p.stumbleUntil>t||
  t-p.lastShoot<650||t-p.lastCatch<650);
}
