import {createHunt,huntInput,advanceHunt,duelCover,HUNT} from './hunt-simulation.js';
import {courseRow,courseIndex} from './chase-simulation.js';

export const squad=['kasbah-guard','kasbah-jade','kasbah-saffron','kasbah-blue'];
export function streetRound(seed,seat){
  const g=createHunt(seed,0,true,4,seat);
  g.runner=1;
  g.members.forEach((p,i)=>{
    p.character=squad[i];p.lane=[-1,0,-1,1][i];p.x=p.fromX=p.lane*2.25;
    if(i)p.gap=[0,2.95,10.7,8.7][i];
    p.shield=p.boost=p.shieldReady=p.boostReady=0;
  });
  return g;
}
export function ability(g,kind){
  if(!g?.practice||g.phase!=='running'||!g.humanSeat||!['shield','boost'].includes(kind))return false;
  const p=g.members[g.humanSeat];
  if(p.caught||p[kind+'Ready']>g.elapsed)return false;
  p[kind]=g.elapsed+(kind==='shield'?2100:1550);
  p[kind+'Ready']=g.elapsed+(kind==='shield'?9700:7600);
  if(kind==='shield')p.invulnerableUntil=Math.max(p.invulnerableUntil,p.shield);
  return true;
}
function bot(g,i,now){
  const p=g.members[i];
  if(p.caught||i===g.humanSeat||g.elapsed<(p.plan||0))return;
  p.plan=g.elapsed+230+i*25;
  const pos=g.distance+(p.gap||0);
  let lane=p.lane,move;
  for(let n=courseIndex(pos);n<=courseIndex(pos)+1;n++){
    const row=courseRow(g.seed,n),d=row.distance-pos;
    if(d>g.speed*1.15||d<-.75)continue;
    if(row.obstacles.some(o=>o.lane===lane)){lane=row.safeLane;break}
  }
  if(lane===p.lane&&!i&&g.elapsed>2700){
    const target=g.members.slice(1).filter(r=>!r.caught).sort((a,b)=>a.gap-b.gap)[0];
    if(!target||target.invulnerableUntil>g.elapsed)return;
    lane=target.lane;
    if(lane===p.lane&&g.elapsed>3550){
      if(target.gap<2&&g.elapsed-p.lastCatch>=HUNT.grabCooldown)move='catch';
      else if(g.elapsed-p.lastShoot>=HUNT.shootCooldown)move='shoot';
    }
  }else if(i&&lane===p.lane&&g.hands.some(h=>Math.abs(p.x-h.x)<.7&&g.elapsed-h.bornAt>115&&h.id%3===i-1))move='jump';
  if(lane!==p.lane)move=lane<p.lane?'left':'right';
  if(move)streetInput(g,i,move,p.seq+1,now);
}
export function streetInput(g,i,c,seq,t){
  const p=g.members[i];
  if(c==='catch'&&i===0&&duelCover(g,p.x,HUNT.grabRange+HUNT.grabLunge,p.y+.85))return false;
  const previous=g.eventId;
  const ok=huntInput(g,i,c,seq,t);
  if(c==='catch'&&g.eventId>previous){
    for(const e of g.events)if(e.id>previous&&e.type==='grab')
      g.members[e.seat].invulnerableUntil=g.elapsed+HUNT.duelGuard;
  }
  return ok;
}
export function advanceStreet(g,t){
  if(g.startedAt==null||g.phase==='finished')return;
  const target=Math.floor((t-g.startedAt)/HUNT.step+.0001);
  if(!g.totalTicks)advanceHunt(g,g.startedAt);
  while(g.totalTicks<target&&g.phase==='running'){
    const now=g.startedAt+(g.totalTicks+1)*HUNT.step;
    for(let i=0;i<4;i++)bot(g,i,now);
    for(const p of g.members.slice(1)){
      if(p.caught)continue;
      if(p.stumbleUntil<=g.elapsed&&p.gap<10.8)p.gap+=(p.slot===1?.94:1.17)/60;
      if(p.boost>g.elapsed)p.gap=Math.min(HUNT.maxGap,p.gap+5*HUNT.step/1000);
      if(p.evadeUntil>g.elapsed)p.invulnerableUntil=Math.max(p.invulnerableUntil,p.evadeUntil);
    }
    if(g.hands.length)g.hands=g.hands.filter(h=>!duelCover(g,h.x,h.reach+(h.reach||g.elapsed-h.bornAt>=HUNT.handWindup?HUNT.handSpeed/60:0)));
    const prev=g.eventId;
    advanceHunt(g,now);
    if(g.eventId!==prev)for(const e of g.events)if(e.id>prev&&['grab','hand-hit'].includes(e.type))
      g.members[e.seat].invulnerableUntil=g.elapsed+HUNT.duelGuard;
  }
}
