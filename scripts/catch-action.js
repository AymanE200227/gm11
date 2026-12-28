// Standalone local 1v3 rules. The paid room/server hunt is NOT changed.
// Fixed tick, seed-only track, presentation reads the same obstacle coordinates.
import {createHunt,huntInput} from '../web/hunt-simulation.js';
import {CHASE,HAZARDS,courseRow,courseIndex} from '../web/chase-simulation.js';
import {runnerContact} from '../web/runner-surfaces.js';

export const ACTION=Object.freeze({duration:75000,windup:400,range:8.8,grabRange:2.3,shotCooldown:3000,grabCooldown:1800,
 shieldCost:40,dashCost:35,shieldTime:550,parryTime:180,dashTime:650,dashCooldown:5000,guard:1250});
export const squad=['kasbah-guard','kasbah-jade','kasbah-saffron','kasbah-blue'];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),DT=1/60;
function event(g,type,seat,source=0,kind='',damage=0){
 if(g.events.length===32)g.events.shift();
 g.events.push({id:++g.eventId,type,seat,source,kind,damage,at:g.elapsed});
}
export function actionTrack(seed){
 return Array.from({length:64},(_,i)=>{
  const r=courseRow(seed,i);
  // Authored wave grammar. Fast encounters begin immediately, with a safe lane.
  if(i===0){r.obstacles=[{kind:'crate',lane:(seed%3)-1}];}
  else if(i%4===1){r.obstacles=[{kind:'train',lane:1,moving:true},{kind:'crate',lane:-1}];}
  else if(i%4===2){r.obstacles=[{kind:'bar',lane:0},{kind:'car',lane:1}];}
  else if(i%4===3){r.obstacles=[{kind:'crate',lane:0},{kind:'crate',lane:seed>>>i&1?1:-1}];}
  r.distance-=24;
  for(const o of r.obstacles){o.id=i;o.base=r.distance;o.distance=r.distance+(o.moving?5:0);o.previousDistance=o.distance}
  r.safeLane=[0,-1,1].find(l=>!r.obstacles.some(o=>o.lane===l));
  return r;
 });
}
export const actionIndex=d=>courseIndex(d+24);
export function streetRound(seed,seat){
 const g=createHunt(seed,0,true,4,seat);
 g.runner=1;g.action=true;g.previousDistance=0;g.track=actionTrack(seed);g.gaps=new Float64Array(4);
 g.members.forEach((p,i)=>{
  p.character=squad[i];p.lane=[-1,0,0,1][i];p.x=p.fromX=p.lane*CHASE.lane;
  p.prevX=p.x;p.prevY=p.y;p.gap=[0,6,11,13][i];g.gaps[i]=p.gap;p.shield=p.boost=p.shieldReady=p.boostReady=0;
  p.energy=100;p.guard=2;p.impulse=0;p.plan=0;p.roof=-1;p.aligned=0;p.combo=0;p.respondedHand=0;
 });
 return g;
}
function useAbility(g,i,kind){
 if(g.phase!=='running'||!i)return false;
 const p=g.members[i],t=g.elapsed;
 if(p.caught||p[kind+'Ready']>t||p.energy<(kind==='shield'?ACTION.shieldCost:ACTION.dashCost))return false;
 if(kind==='shield'){
  p.energy-=ACTION.shieldCost;p.shield=t+ACTION.shieldTime;p.shieldReady=t+2300;p.parryUntil=t+ACTION.parryTime;
 }else{
  p.energy-=ACTION.dashCost;p.boost=t+ACTION.dashTime;p.boostReady=t+ACTION.dashCooldown;
  p.impulse+=1.6;
 }
 event(g,kind,i,i);return true;
}
export function ability(g,kind){return !!g?.action&&(kind==='shield'||kind==='boost')&&useAbility(g,g.humanSeat,kind)}
function nearby(g,p){
 const pos=g.distance+p.gap,index=actionIndex(pos);
 for(let n=Math.max(0,index-1);n<=index+1;n++){
  for(const o of g.track[n].obstacles){
   if(o.lane===p.lane&&o.kind==='train'&&o.distance-pos>3.2&&o.distance-pos<10.5)return true;
  }
 }
 return false;
}
export function streetInput(g,i,c,seq,now){
 const p=g.members[i],t=g.elapsed;
 if(g.phase!=='running'||p.caught)return false;
 if(c==='shoot'||c==='catch'){
  if(i||seq<=p.seq||t<1000||t<p.stumbleUntil||g.hands.length)return false;
  const key=c==='shoot'?'lastShoot':'lastCatch',cooldown=c==='shoot'?ACTION.shotCooldown:ACTION.grabCooldown;
  if(t-p[key]<cooldown)return false;
  p.seq=seq;p.lastInput=now;p[key]=t;
  g.hands.push({id:++g.handId,seat:0,x:p.lane*CHASE.lane,bornAt:t,reach:0,hit:null,range:c==='shoot'?ACTION.range:ACTION.grabRange,locked:false,mode:c});
  event(g,'shoot',0);return true;
 }
 const ok=huntInput(g,i,c,seq,now);
 // A deliberate jump in the approach zone can reach the tram's roof.
 if(ok&&c==='jump'&&p.vy>0&&p.y<.03&&nearby(g,p))p.vy=13.6;
 return ok;
}
function bots(g,i,now){
 const p=g.members[i],t=g.elapsed;
 if(i===g.humanSeat||p.caught||t<p.plan)return;
 p.plan=t+150+i*19;
 const pos=g.distance+p.gap,index=actionIndex(pos);
 let lane=p.lane,command='',best=Infinity;
 for(let n=Math.max(0,index-1);n<=index+1;n++){
  const r=g.track[n];
  for(const o of r.obstacles){
   const d=o.distance-pos;
   if(o.lane!==p.lane||d< -1||d>g.speed*1.0||d>=best)continue;
   best=d;
   if(o.kind==='crate'&&d<g.speed*.58&&p.y<.03)command='jump';
   else if(o.kind==='bar'&&d<g.speed*.48)command='slide';
   else if(o.kind==='train'&&i&&((g.seed+i+n)%3===0)&&d<9&&d>5)command='jump';
   else lane=r.safeLane;
  }
 }
 const h=g.hands[0];
 if(i&&h&&h.locked&&Math.abs(h.x-p.lane*CHASE.lane)<.6&&h.range>=p.gap){
  const eta=ACTION.windup-(t-h.bornAt)+(p.gap/26)*1000;
  if(eta<280&&eta>=35&&p.respondedHand!==h.id){
   // Different opponents take different risks, not omniscient frame-perfect
   // dodges. Commit once to a reaction for this particular shot.
   const reaction=(Math.imul(h.id+11,17)^Math.imul(g.seed+5,29)^i*7)>>>0;
   const choice=reaction%10;
   if(choice<3&&eta>240){ /* wait for the parry window */ }
   else{
    p.respondedHand=h.id;
    if(choice<3&&useAbility(g,i,'shield'))return;
    if(choice>=3&&choice<9&&best===Infinity){lane=p.lane===1?0:p.lane===-1?0:((h.id+i)%2?1:-1);command=''}
   }
  }
 }
 if(!i&&best===Infinity){
  let target=null,rank=Infinity;
  for(let j=1;j<4;j++){
   const r=g.members[j],a=r.gap+Math.abs(r.lane-p.lane)*1.1+(r.invulnerableUntil>t?9:0);
   if(!r.caught&&a<rank){rank=a;target=r}
  }
  if(target){
   lane=target.lane;
   if(lane===p.lane&&Math.abs(p.x-target.x)<.55&&target.gap<=ACTION.range&&!h)
    command=target.gap<ACTION.grabRange?'catch':'shoot';
  }
 }else if(i&&best===Infinity&&p.gap<4&&t>4000&&(Math.floor(t/1000)+i+g.seed)%4===0)useAbility(g,i,'boost');
 if(lane!==p.lane)command=lane<p.lane?'left':'right';
 if(command)streetInput(g,i,command,p.seq+1,now);
}
function trackTick(g){
 const n=actionIndex(g.distance);
 for(let i=Math.max(0,n-1);i<=n+4;i++)for(const o of g.track[i].obstacles){
  // Tram travels toward the racers at up to ~2.5 m/s only in the
  // encounter window. Same continuous distance used for collider and mesh.
  if(o.moving){o.previousDistance=o.distance;o.distance=o.base+5-10*clamp((g.distance-(o.base-35))/40,0,1);}
 }
}
function cover(g,h,reach){
 const n=actionIndex(g.distance);
 for(let i=Math.max(0,n-1);i<=n+1;i++)for(const o of g.track[i].obstacles){
  const spec=HAZARDS[o.kind],z=o.distance-g.distance;
  if(spec.bottom||Math.abs(o.lane*CHASE.lane-h.x)>spec.width/2)continue;
  if(z+spec.depth/2>0&&z-spec.depth/2<=reach&&spec.height>=.85)return true;
 }
 return false;
}
function attack(g){
 const h=g.hands[0];if(!h)return;
 const t=g.elapsed,age=t-h.bornAt,c=g.members[0];
 if(age<220)h.x=c.lane*CHASE.lane;else h.locked=true;
 if(age<ACTION.windup)return;
 const prev=h.reach;h.reach=Math.min(h.range,(age-ACTION.windup)*.026);
 let victim=-1,nearest=Infinity;
 for(let i=1;i<4;i++){
  const p=g.members[i];
  if(p.caught||p.invulnerableUntil>t||p.gap>h.reach||g.gaps[i]<prev-.28||Math.abs(p.x-h.x)>.70||p.y>.67)continue;
  if(p.gap<nearest){victim=i;nearest=p.gap}
 }
 if(cover(g,h,victim<0?h.reach:nearest)){
  event(g,'cover',0);c.stumbleUntil=t+350;g.hands.length=0;return;
 }
 if(victim>=0){
  const p=g.members[victim];h.hit=victim;
  if(p.shield>t){
   const perfect=p.parryUntil>t;p.shield=0;p.impulse+=perfect?4.5:2.2;c.stumbleUntil=t+(perfect?950:450);
   p.energy=clamp(p.energy+(perfect?20:8),0,100);p.combo++;
   event(g,perfect?'parry':'block',victim,victim);
  }else{
   p.guard--;const damage=Math.min(p.hp,h.mode==='catch'?55:50);
   p.hp=p.guard<=0?0:Math.max(0,p.hp-damage);
   c.dealt+=damage;p.invulnerableUntil=t+ACTION.guard;p.stumbleUntil=t+450;
   p.impulse+=h.mode==='catch'?1.0:-1.2;
   event(g,h.mode==='catch'?'grab':'hand-hit',victim,0,'',damage);
   if(!p.hp){p.caught=true;event(g,'caught',victim)}
  }
  g.hands.length=0;
 }else if(h.reach>=h.range){
  c.stumbleUntil=t+400;event(g,'miss',0);g.hands.length=0;
 }
}
function physics(g,i){
 const p=g.members[i];if(p.caught)return;
 const t=g.elapsed,pos=g.distance+p.gap,index=actionIndex(pos);
 const u=clamp((t-p.laneAt)/CHASE.laneTime,0,1);
 p.x=p.fromX+(p.lane*CHASE.lane-p.fromX)*u*u*(3-2*u);
 const before=p.y;
 if(p.y>0||p.vy>0){p.y=Math.max(0,p.y+p.vy*DT-CHASE.gravity*DT*DT/2);p.vy-=CHASE.gravity*DT;}
 let support=0,hit=null,roof=-1;
 for(let n=Math.max(0,index-1);n<=index+1;n++){
  const row=g.track[n];
  for(const o of row.obstacles){
   const s=HAZARDS[o.kind],c=runnerContact(p,before,pos,o,s,t,CHASE.lane);
   if(c?.support!==undefined){support=Math.max(support,c.support);if(o.kind==='train')roof=o.id;}
   if(c?.collision)hit=c.collision;
  }
  if(i)for(let j=0;j<5;j++){
   const id=row.id*5+j,d=pos-(row.distance+7+j*1.4);
   if(id<=p.lastCoin||d<-.48)continue;
   if(d>.48){p.lastCoin=id;continue}
   if(Math.abs(p.x-row.safeLane*CHASE.lane)<.66&&p.y<1.35){
    p.lastCoin=id;p.tokens++;p.energy=Math.min(100,p.energy+7);event(g,'token',i,i);
   }
  }
 }
 p.support=support;
 if(p.y<=support&&p.vy<=0){
  p.y=support;p.vy=0;
  if(p.jumpBufferUntil>=t){p.vy=CHASE.jump;p.jumpBufferUntil=0}
 }
 if(i&&roof!==-1&&p.roof!==roof){p.roof=roof;p.energy=Math.min(100,p.energy+20);p.impulse+=1.6;event(g,'roof',i,i);}
 if(!hit||p.invulnerableUntil>t)return;
 p.invulnerableUntil=t+1400;p.stumbleUntil=t+(i?520:1150);
 if(i){p.hp=Math.max(0,p.hp-18);p.impulse-=2.2;p.combo=0}
 else for(let j=1;j<4;j++)g.members[j].impulse+=2.0;
 g.lastCollision={seat:i,at:t,kind:hit.kind};event(g,'collision',i,0,hit.kind,i?18:0);
 if(i&&!p.hp){p.caught=true;event(g,'caught',i)}
}
function end(g,catcher){
 g.phase='finished';g.winner=catcher?0:null;g.winners.length=0;
 if(catcher)g.winners.push(0);else for(let i=1;i<4;i++)if(!g.members[i].caught)g.winners.push(i);
 g.winner=g.winners[0];g.reason=catcher?'caught-two':'escaped-two';g.hands.length=0;event(g,'end',g.winner);
}
export function advanceStreet(g,now){
 if(g.startedAt===null||g.phase==='finished')return;
 if(now<g.startedAt)return;
 g.phase='running';
 const target=Math.floor((now-g.startedAt)/CHASE.step+.0001);
 while(g.totalTicks<target&&g.phase==='running'){
  g.elapsed=++g.totalTicks*CHASE.step;
  g.previousDistance=g.distance;
  for(const p of g.members){p.prevX=p.x;p.prevY=p.y}
  g.level=1+Math.floor(g.elapsed/25000);g.speed=9.5+.7*(g.level-1);g.distance+=g.speed*DT;
  trackTick(g);
  for(let i=0;i<4;i++)bots(g,i,g.startedAt+g.elapsed);
  for(let i=1;i<4;i++){
   const p=g.members[i],c=g.members[0];g.gaps[i]=p.gap;
   if(p.caught)continue;
   const aligned=Math.abs(p.x-c.x)<.6&&c.stumbleUntil<=g.elapsed&&p.boost<=g.elapsed;
   p.aligned=aligned?p.aligned+DT:0;
   const pressure=p.aligned>1.0?-1.0:0;
   p.gap=clamp(p.gap+(pressure+(p.boost>g.elapsed?g.speed*.25:0)+p.impulse)*DT,.9,13);
   p.impulse*=.94;p.energy=Math.min(100,p.energy+4*DT);
  }
  for(let i=0;i<4;i++)physics(g,i);
  attack(g);
  let count=0;g.scores[0]=g.members[0].dealt;
  for(let i=1;i<4;i++){
   const p=g.members[i];if(p.caught)count++;
   g.scores[i]=Math.floor(g.distance+p.gap)+25*p.tokens+100*p.combo;
  }
  if(count>=2)end(g,true);else if(g.elapsed>=ACTION.duration)end(g,false);
 }
 g.coins=g.members[g.humanSeat]?.tokens||0;g.updatedAt=g.startedAt+g.elapsed;
}
