import {createHunt,huntInput,HUNT} from './hunt-simulation.js';
import {courseIndex,courseRow} from './chase-simulation.js';

// Practice uses the shared fixed-step Hunt and its cooldowns, without a room.
export function trainingRound(seed,humanSeat,runnerId){
  const g=createHunt(seed,0,true,2,humanSeat);
  g.members[0].character='classic';g.members[1].character=runnerId;
  g.runner=1;
  return g;
}
export function think(g,now){
  if(!g.practice||g.phase!=='running'||g.elapsed<(g.thinkAt||0))return;
  g.thinkAt=g.elapsed+220;
  const i=1-g.humanSeat,p=g.members[i],q=g.members[1-i];
  const position=g.distance+(p.gap||0);
  const first=courseIndex(position);
  let cmd;
  for(let n=first;n<=first+1;n++){
    const row=courseRow(g.seed,n),ahead=row.distance-position;
    if(ahead<-.8||ahead>g.speed*1.1||!row.obstacles.some(o=>o.lane===p.lane))continue;
    cmd=row.safeLane<p.lane?'left':'right';break;
  }
  if(!cmd&&i===0){
    if(q.lane!==p.lane)cmd=q.lane<p.lane?'left':'right';
    else if(q.gap<=HUNT.grabRange+HUNT.grabLunge&&g.elapsed-p.lastCatch>=HUNT.grabCooldown)cmd='catch';
    else if(g.elapsed>=HUNT.shootAfter&&g.elapsed-p.lastShoot>=HUNT.shootCooldown)cmd='shoot';
  }else if(!cmd&&i===1){
    if(g.hands[0]&&g.elapsed-g.hands[0].bornAt>105&&g.hands[0].id%3===0)cmd='jump';
    else if(g.elapsed>=(g.dodgeAt||1500)){
      g.dodgeAt=g.elapsed+2100;
      cmd=p.lane===0?(Math.floor(g.elapsed/2100)%2?'left':'right'):p.lane<0?'right':'left';
    }
  }
  if(cmd)huntInput(g,i,cmd,p.seq+1,now);
}
