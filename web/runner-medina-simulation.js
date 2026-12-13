import {CHASE,HAZARDS,createChase,courseRow,courseIndex} from './chase-simulation.js';
import {runnerContact,confineRunner} from './runner-surfaces.js';

// Original, explicit tuning inspired by documented behavior, not recovered SYBO code.
// This free-run version never enters StoreCore's paid pursuit/race settlement.
export const MEDINA=Object.freeze({version:1,step:1000/60,boots:15000,magnet:15000,multiplier:15000,jetpack:6500,board:30000,boardCooldown:5000,guardRecovery:6500});
export const MEDINA_POWERUPS=Object.freeze(['boots','magnet','multiplier','jetpack','board','boost']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createMedinaRun(seed=1,now=0,{guard=true}={}){
  const g=createChase(seed,0,now,true);g.rulesVersion=3;g.mode='medina';g.medinaVersion=MEDINA.version;g.eventId=0;g.score=0;g.scoreExact=0;g.actions={jumps:0,rolls:0,boards:0,pickups:0};g.guard={enabled:guard,closeUntil:1800,stumbledAt:-10000,stumbles:0};g.gap=2.3;
  Object.assign(g.members[0],{effects:{},collected:[],collectedPowers:[],boardCharges:2,boardReadyAt:0,support:0,character:'rigged-pete'});g.members[1].character='classic';g.guardTrail=[];return g;
}
export function medinaEffects(p,elapsed){return Object.fromEntries(MEDINA_POWERUPS.map(k=>[k,k==='board'?p.effects.board>elapsed:k==='boost'?p.effects.boost>elapsed:p.effects[k]>elapsed]));}
export function medinaRow(seed,index){
  const row=courseRow(seed,index);const obstacles=row.obstacles.map(o=>({...o,offset:0}));
  if(index%5===2){obstacles.length=0;obstacles.push({lane:row.lane,kind:'train',offset:0},{lane:row.lane,kind:'ramp',offset:-7.1});}
  else for(const o of obstacles)if(o.kind==='train')o.moving=index%3===0;
  return {...row,obstacles};
}
export function medinaObstacles(g,index){const row=medinaRow(g.seed,index);return row.obstacles.map((o,n)=>({...o,id:index*3+n,row:index,distance:row.distance+(o.offset||0)-(o.moving?Math.max(0,g.distance-(row.distance-100))*.28:0)}));}
export function medinaPickups(seed,index){
  const distance=22+index*64,kind=MEDINA_POWERUPS[index%MEDINA_POWERUPS.length],row=medinaRow(seed,courseIndex(distance));
  return {id:index,kind,distance,lane:index===0?0:row.safeLane,y:1.05};
}
export function visibleMedinaPickups(g){const start=Math.max(0,Math.floor((g.distance-30-22)/64)),out=[];for(let i=start;i<start+4;i++){const p=medinaPickups(g.seed,i);if(!g.members[0].collectedPowers.includes(i))out.push(p);}return out;}
export function medinaCoins(seed,index){
  const row=medinaRow(seed,index),ramp=row.obstacles.some(o=>o.kind==='ramp'),out=[];
  for(let n=0;n<5;n++)out.push({id:index*16+n,lane:row.safeLane,distance:row.distance+7+n*1.4,y:1.05});
  if(ramp)for(let n=0;n<4;n++)out.push({id:index*16+5+n,lane:row.lane,distance:row.distance-2.5+n*1.4,y:4.05});
  for(let n=0;n<4;n++)out.push({id:index*16+10+n,lane:row.safeLane,distance:row.distance+4+n*1.8,y:7.05});
  return out;
}
function emit(g,type,extra={}){g.events.push({id:++g.eventId,type,seat:0,at:g.elapsed,...extra});if(g.events.length>24)g.events.shift();}
function end(g,reason){if(g.phase==='finished')return;g.phase='finished';g.winner=1;g.reason=reason;g.members[0].health=0;emit(g,'caught',{reason});}
export function collectMedinaPower(g,kind){
  const p=g.members[0];if(!MEDINA_POWERUPS.includes(kind))throw Error('Unknown power-up');g.actions.pickups++;
  if(kind==='board')p.boardCharges=Math.min(9,p.boardCharges+1);
  else if(kind==='boost'){p.vy=22;p.slideUntil=0;p.effects.boost=g.elapsed+1400;}
  else {p.effects[kind]=g.elapsed+MEDINA[kind];if(kind==='jetpack'){p.slideUntil=0;p.vy=0;}}
  emit(g,'powerup',{kind});
}
export function medinaInput(g,seat,command,seq,now=0){
  if(seat!==0||!['left','right','jump','slide','board'].includes(command)||!Number.isSafeInteger(seq)||seq<1)throw Error('Invalid medina input');
  if(g.phase!=='running'||g.startedAt===null||now<g.startedAt)throw Error('Run not started');const p=g.members[0];if(seq<=p.seq)return false;
  if(command===p.lastCommand&&now-p.lastInput<35)return false;p.seq=seq;p.lastInput=now;p.lastCommand=command;
  if(command==='left'||command==='right'){
    const next=clamp(p.lane+(command==='left'?-1:1),-1,1);
    if(next!==p.lane){p.fromX=p.x;p.lane=next;p.laneAt=g.elapsed;}else if(g.elapsed>1500)stumble(g,{kind:'wall',id:-1});
  }else if(command==='board'){
    if(p.boardCharges>0&&p.boardReadyAt<=g.elapsed&&!(p.effects.board>g.elapsed)){p.boardCharges--;p.effects.board=g.elapsed+MEDINA.board;g.actions.boards++;emit(g,'board');}
  }else if(!(p.effects.jetpack>g.elapsed)){
    if(command==='jump'){if(p.y<=p.support+.02){p.vy=p.effects.boots>g.elapsed?17:['classic','atlas-knight'].includes(p.character)?11.5:CHASE.jump;p.slideUntil=0;g.actions.jumps++;emit(g,'jump');}else p.jumpBufferUntil=g.elapsed+130;}
    if(command==='slide'){
      if(p.y>p.support+.1){p.vy=Math.min(-18,p.vy);emit(g,'dive');}
      if(!['classic','atlas-knight'].includes(p.character)){p.slideUntil=g.elapsed+700;g.actions.rolls++;emit(g,'slide');}
    }
  }
  return true;
}
function stumble(g,collision){
  const p=g.members[0];if(g.elapsed<p.invulnerableUntil)return;
  if(p.effects.board>g.elapsed){breakBoard(g,collision);return;}
  if(g.guard.enabled&&g.elapsed<g.guard.closeUntil&&g.guard.stumbles>0){end(g,'caught');return;}
  g.guard.stumbledAt=g.elapsed;g.guard.closeUntil=g.elapsed+MEDINA.guardRecovery;g.guard.stumbles++;p.invulnerableUntil=g.elapsed+1000;g.lastCollision={seat:0,at:g.elapsed,...collision};emit(g,'stumble',{kind:collision.kind});
}
function breakBoard(g,collision){const p=g.members[0];p.effects.board=0;p.boardReadyAt=g.elapsed+MEDINA.boardCooldown;p.invulnerableUntil=g.elapsed+1600;g.clearedUntil=g.distance+12;g.lastCollision={seat:0,at:g.elapsed,...collision};emit(g,'board-break');}
function terrain(g,p,previousY,position,previousPosition){
  let support=0,collision=null;const near=courseIndex(position);
  for(let row=Math.max(0,near-2);row<=near+2;row++)for(const o of medinaObstacles(g,row)){
    const spec=o.kind==='ramp'?{width:1.74,height:3.2,depth:6.6}:HAZARDS[o.kind];
    const contact=runnerContact(p,previousY,position,o,spec,g.elapsed,CHASE.lane,previousPosition);
    if(contact?.support!==undefined)support=Math.max(support,contact.support);
    if(contact?.collision)collision=contact.collision;
  }
  if(collision&&!HAZARDS[collision.kind]?.bottom&&support>=(HAZARDS[collision.kind]?.height??Infinity)-.04)collision=null;
  return {support,collision};
}
function collect(g,p,previousDistance){
  const first=Math.max(0,courseIndex(g.distance)-1),set=new Set(p.collected);
  for(let row=first;row<first+3;row++)for(const c of medinaCoins(g.seed,row)){
    const dz=c.distance-g.distance;if(set.has(c.id)||dz>0.40||c.distance<previousDistance-.40)continue;
    const magnet=p.effects.magnet>g.elapsed&&Math.abs(c.y-(p.y+.9))<3.5,boots=p.effects.boots>g.elapsed&&p.y>0&&Math.abs(p.x-c.lane*CHASE.lane)<.7&&c.y<p.y+1.8;
    if((magnet||Math.abs(p.x-c.lane*CHASE.lane)<.7)&&(boots||Math.abs(c.y-(p.y+.9))<1.05)){set.add(c.id);p.tokens++;emit(g,'token',{coin:c});}
  }
  p.collected=[...set].filter(id=>id>=(first-1)*16);
  for(const c of visibleMedinaPickups(g)){
    if(c.distance>g.distance+.50||c.distance<previousDistance-.50||Math.abs(p.x-c.lane*CHASE.lane)>.8)continue;
    if(Math.abs(c.y-(p.y+.9))<1.5||p.effects.boots>g.elapsed&&c.y<p.y+1.8){p.collectedPowers.push(c.id);collectMedinaPower(g,c.kind);}
  }
  p.collectedPowers=p.collectedPowers.filter(id=>id>=Math.floor((g.distance-150)/64));
}
function followGuardTrail(g,p,guard,flying){
  // Follow the route at the guard's actual distance, not the runner's current
  // height. This keeps feet on the same ramp/roof and delays jumps naturally.
  const trail=g.guardTrail;trail.push({distance:g.distance,x:p.x,y:flying?0:p.y,vy:flying?0:p.vy,support:flying?0:p.support});
  while(trail.length>2&&(trail[1].distance<g.distance-16||trail.length>256))trail.shift();
  const distance=g.distance-g.gap;let i=0;while(i<trail.length-2&&trail[i+1].distance<distance)i++;
  const a=trail[i],b=trail[i+1]||a,t=clamp((distance-a.distance)/(b.distance-a.distance||1),0,1);
  for(const key of ['x','y','vy','support'])guard[key]=a[key]+(b[key]-a[key])*t;
  guard.lane=p.lane;confineRunner(guard,CHASE.lane);
}
export function advanceMedinaRun(g,now=0){
  if(g.mode!=='medina'||g.medinaVersion!==MEDINA.version)throw Error('Unknown medina rules');
  if(g.startedAt===null||g.phase==='finished')return;
  if(now<g.startedAt){g.phase='countdown';return;}g.phase='running';g.eventId??=0;
  const target=Math.floor((now-g.startedAt)/MEDINA.step+.0001),p=g.members[0],guard=g.members[1];
  while(g.totalTicks<target&&g.phase==='running'){
    g.elapsed=++g.totalTicks*MEDINA.step;const dt=1/60,previousY=p.y,previousDistance=g.distance;
    confineRunner(p,CHASE.lane);const blend=clamp((g.elapsed-p.laneAt)/CHASE.laneTime,0,1);p.x=p.fromX+(p.lane*CHASE.lane-p.fromX)*blend*blend*(3-2*blend);confineRunner(p,CHASE.lane);
    const flying=p.effects.jetpack>g.elapsed;
    if(flying){p.y+=Math.min(6-p.y,dt*8);p.vy=0;for(const kind of ['boots','board'])if(p.effects[kind]>g.elapsed)p.effects[kind]+=MEDINA.step;}
    else {p.y=Math.max(0,p.y+p.vy*dt-CHASE.gravity/7200);p.vy-=CHASE.gravity*dt;}
    g.level=1+Math.floor(g.distance/500);g.speed=9.5*Math.pow(1.2,Math.min(8,g.level-1));if(g.elapsed-g.guard.stumbledAt<700)g.speed*=.72;g.distance+=g.speed*dt;
    const {support,collision}=terrain(g,p,previousY,g.distance,previousDistance);p.support=support;
    if(!flying&&p.y<=support&&p.vy<=0){p.y=support;p.vy=0;if(p.jumpBufferUntil>=g.elapsed){p.vy=p.effects.boots>g.elapsed?17:['classic','atlas-knight'].includes(p.character)?11.5:CHASE.jump;p.jumpBufferUntil=0;g.actions.jumps++;}}
    collect(g,p,previousDistance);
    if(collision&&!flying&&p.invulnerableUntil<=g.elapsed&&!(g.clearedUntil>g.distance)){
      if(p.effects.board>g.elapsed)breakBoard(g,collision);
      else if(collision.kind==='crate'||collision.glancing)stumble(g,collision);
      else {g.lastCollision={seat:0,at:g.elapsed,...collision};end(g,'crash');}
    }
    const close=g.guard.enabled&&g.elapsed<g.guard.closeUntil,targetGap=close?2.1:9;
    g.gap+=(targetGap-g.gap)*(1-Math.exp(-dt*(close?4:1.3)));
    followGuardTrail(g,p,guard,flying);
    g.scoreExact+=(g.distance-previousDistance)*(p.effects.multiplier>g.elapsed?2:1);g.score=Math.floor(g.scoreExact)+p.tokens*10;g.scores[0]=g.score;g.coins=p.tokens;
  }
  g.updatedAt=now;
}
export function medinaChallenges(g){return [{id:'distance',label:'وصل لـ500 متر',value:Math.floor(g.distance),target:500},{id:'coins',label:'جمع 25 كوين',value:g.members[0].tokens,target:25},{id:'jumps',label:'دير 10 قفزات',value:g.actions.jumps,target:10}];}
