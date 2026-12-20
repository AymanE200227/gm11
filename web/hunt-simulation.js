// Server-authoritative 1-catcher vs 1-4 runners ("hunt") mode.
// Pure fixed-step 60 Hz simulation: no randomness, no wall-clock inside the step,
// so the same inputs at any snapshot rate produce identical state.
import {CHASE,HAZARDS,courseRow,courseIndex} from './chase-simulation.js';
import {runnerContact,confineRunner} from './runner-surfaces.js';
export const HUNT=Object.freeze({
  step:1000/60,duration:90000,minCapacity:2,maxCapacity:5,catcherSeat:0,initialGap:5.8,gapStep:.8,grace:20000,
  crashDamage:18,grabDamage:35,grabRange:1.45,grabCooldown:1600,grabLunge:.65,grabKnockback:2.6,catchAfter:2000,
  shootDamage:22,shootCooldown:2200,shootAfter:2500,handWindup:180,handSpeed:22,handRange:11.5,handClear:.65,handLane:.72,handPush:.9,
  maxGap:11,minGap:.8,catcherBoost:1.4,runnerTrip:.9,
  duelGuard:1350,duelRecovery:380
});
export const huntCommands=['left','right','jump','slide','catch','shoot'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const highJump=p=>['classic','atlas-knight'].includes(p.character);
const isRunner=p=>p.role==='runner';
function catcherMember(){return {role:'catcher',lane:0,x:0,fromX:0,laneAt:-1000,y:0,vy:0,slideUntil:0,seq:0,lastInput:-1000,lastCatch:-5000,lastShoot:-5000,seen:0,tokens:0,lastCoin:-1,hp:100,invulnerableUntil:0,evadeUntil:0,lastEvade:-1000,jumpBufferUntil:0,stumbleUntil:0,dealt:0,caught:false,left:false};}
function runnerMember(slot){return {role:'runner',slot,lane:0,x:0,fromX:0,laneAt:-1000,y:0,vy:0,slideUntil:0,seq:0,lastInput:-1000,seen:0,tokens:0,lastCoin:-1,hp:100,invulnerableUntil:0,evadeUntil:0,lastEvade:-1000,jumpBufferUntil:0,stumbleUntil:0,gap:HUNT.initialGap+(slot-1)*HUNT.gapStep,caught:false,left:false};}
export function createHunt(seed=1,now=Date.now(),practice=false,size=3,humanSeat=0){
  const n=clamp(Math.trunc(Number(size))||3,HUNT.minCapacity,HUNT.maxCapacity),members=[catcherMember()];
  for(let i=1;i<n;i++)members.push(runnerMember(i));
  return {kind:'hunt',rulesVersion:2,seed:seed>>>0,members,ready:Array(n).fill(false),startedAt:null,updatedAt:now,totalTicks:0,phase:'loading',scores:Array(n).fill(0),elapsed:0,distance:0,level:1,speed:9.5,winner:null,winners:[],draw:false,reason:'',practice,humanSeat:practice?clamp(Math.trunc(Number(humanSeat))||0,0,n-1):0,hands:[],handId:0,events:[],eventId:0,lastCollision:null,coins:0};
}
function emit(g,type,seat,extra={}){g.eventId=(g.eventId||0)+1;g.events=[...(g.events||[]),{id:g.eventId,type,seat,at:g.elapsed,...extra}].slice(-32);}
function finish(g,winners,reason){
  g.winners=winners.filter(i=>Number.isInteger(i)&&i>=0&&i<g.members.length);
  g.winner=g.winners[0]??null;g.draw=!g.winners.length;g.reason=reason;g.phase='finished';g.hands=[];
  g.members.forEach(p=>{p.move=0;});
  emit(g,'end',g.winner??0,{winners:g.winners.slice(),reason});
}
const aliveRunners=g=>g.members.filter(isRunner).filter(r=>!r.caught).length;
// Only the new duel and its bot practice use these extensions. Older party
// snapshots keep the exact rules they started with, including tag timing.
export function duelCover(g,x,reach,height=.85){
  const first=courseIndex(g.distance),last=courseIndex(g.distance+reach+4);
  for(let i=first;i<=last;i++){
    const row=courseRow(g.seed,i);
    for(const obstacle of row.obstacles){
      const spec=HAZARDS[obstacle.kind],z=row.distance-g.distance;
      if(z+spec.depth/2<=0||z-spec.depth/2>reach)continue;
      if(height<(spec.bottom||0)||height>spec.height)continue;
      if(Math.abs(x-obstacle.lane*CHASE.lane)<=spec.width/2)return obstacle.kind;
    }
  }
  return null;
}
function evadeDuel(g,r){
  return r.evadeUntil>g.elapsed||r.gripGuardUntil>g.elapsed;
}
function duelMiss(g,p,reason){
  p.stumbleUntil=Math.max(p.stumbleUntil,g.elapsed+HUNT.duelRecovery);
  emit(g,reason,0);
}
export function startHuntIfReady(g,now){
  if(g.startedAt===null&&g.winner===null&&!g.draw&&g.ready.every((ready,i)=>ready||g.members[i].left)){
    g.startedAt=now+3500;
    g.phase='countdown';
  }
}
export function huntLeave(g,seat,now=Date.now()){
  if(g.phase==='finished'||g.winner!==null||g.draw)return;
  const runners=g.members.slice(1);
  if(!Number.isInteger(seat)||!g.members[seat])throw Error('Invalid hunt seat');
  g.members[seat].left=true;
  if(seat===0){finish(g,runners.map((r,i)=>r.caught?null:i+1).filter(v=>v!==null),'abandon');return;}
  const r=g.members[seat];
  if(r&&!r.caught){r.caught=true;r.left=true;r.hp=0;emit(g,'caught',seat,{left:true});}
  if(runners.every(r=>r.caught))finish(g,[0],'abandon');
  else startHuntIfReady(g,now);
}
export function huntInput(g,seat,command,seq,now=Date.now()){
  if(!g||g.kind!=='hunt')throw Error('Invalid hunt');
  const n=g.members.length;
  if(!Number.isInteger(seat)||seat<0||seat>=n||!huntCommands.includes(command)||!Number.isSafeInteger(seq)||seq<1)throw Error('Invalid hunt input');
  const p=g.members[seat];
  if(g.winner!==null||g.draw||g.phase==='finished'||g.startedAt===null||now<g.startedAt||g.phase!=='running')throw Error('Hunt not running');
  if(p.caught||p.left)return false;
  if(seat!==HUNT.catcherSeat&&(command==='shoot'||command==='catch'))throw Error('Invalid hunt role');
  if(seq<=p.seq)return false;
  if(now-p.lastInput<35&&command===p.lastCommand)throw Error('Input too fast');
  if(now-(p.inputWindowAt??-1000)>=100){p.inputWindowAt=now;p.inputWindowCount=0;}
  if((p.inputWindowCount||0)>=4)throw Error('Input too fast');
  p.inputWindowCount=(p.inputWindowCount||0)+1;p.seq=seq;p.lastInput=now;p.lastCommand=command;p.seen=now;
  const evade=()=>{if(g.elapsed-p.lastEvade>=700){p.evadeUntil=g.elapsed+320;p.lastEvade=g.elapsed;}};
  if(command==='left'||command==='right'){
    const lane=clamp(p.lane+(command==='left'?-1:1),-1,1);
    if(lane!==p.lane){p.fromX=p.x;p.lane=lane;p.laneAt=g.elapsed;evade();}
  }else if(command==='jump'){
    if(p.y<=(p.support||0)+.02){p.slideUntil=0;p.vy=highJump(p)?11.5:CHASE.jump;evade();}else p.jumpBufferUntil=g.elapsed+120;
  }else if(command==='slide'){
    if(highJump(p))return true;p.slideUntil=g.elapsed+700;if(p.y>0)p.vy=Math.min(p.vy,-15);
  }else if(command==='catch'&&p.role==='catcher'&&g.elapsed>=HUNT.catchAfter&&g.elapsed>=p.stumbleUntil&&g.elapsed-p.lastCatch>=HUNT.grabCooldown){
    p.lastCatch=g.elapsed;
    if(n===2){
      const r=g.members[1];
      if(g.hands.length||evadeDuel(g,r)||r.invulnerableUntil>g.elapsed){
        duelMiss(g,p,'escape');return true;
      }
      if(duelCover(g,p.x,Math.min(r.gap,HUNT.grabRange+HUNT.grabLunge),p.y+.85)){
        duelMiss(g,p,'cover');return true;
      }
    }
    for(let i=1;i<n;i++){const r=g.members[i];if(!r.caught)r.gap=Math.max(HUNT.minGap,r.gap-HUNT.grabLunge);}
    emit(g,'lunge',seat);
    let target=-1,best=Infinity;
    for(let i=1;i<n;i++){const r=g.members[i];if(r.caught||r.invulnerableUntil>g.elapsed)continue;if(r.gap<=HUNT.grabRange&&Math.abs(p.x-r.x)<.7&&Math.abs(p.y-r.y)<.6&&r.gap<best){best=r.gap;target=i;}}
    if(target>=0){
      const r=g.members[target];r.gap=Math.min(HUNT.maxGap,r.gap+HUNT.grabKnockback);r.stumbleUntil=g.elapsed+450;p.dealt+=Math.min(r.hp,HUNT.grabDamage);
      r.hp=Math.max(0,r.hp-HUNT.grabDamage);emit(g,'grab',target,{source:seat,damage:HUNT.grabDamage});
      if(n===2)r.gripGuardUntil=g.elapsed+HUNT.duelGuard;
      g.scores[0]=p.dealt;
      if(r.hp<=0){
        r.caught=true;emit(g,'caught',target,{source:seat});
        if(!aliveRunners(g))finish(g,[0],'caught-all');
      }
    }else if(n===2)duelMiss(g,p,'miss');
  }else if(command==='shoot'&&p.role==='catcher'&&g.elapsed>=HUNT.shootAfter&&g.elapsed>=p.stumbleUntil&&g.elapsed-p.lastShoot>=HUNT.shootCooldown){
    p.lastShoot=g.elapsed;
    g.handId=(g.handId||0)+1;g.hands=[...(g.hands||[]),{id:g.handId,seat,x:p.x,bornAt:g.elapsed,reach:0,hit:null}];
    emit(g,'shoot',seat);
  }
  return true;
}
function contact(g,p,position,row){
  let support=0,hit=null;
  for(const obstacle of row.obstacles){
    const spec=HAZARDS[obstacle.kind];
    const c=runnerContact(p,p.previousY,position,obstacle,spec,g.elapsed,CHASE.lane);
    if(c?.support!==undefined)support=Math.max(support,c.support);
    if(c?.collision)hit=c.collision;
  }
  p.support=support;
  if(p.y<=support&&p.vy<=0){p.y=support;p.vy=0;if(p.jumpBufferUntil>=g.elapsed){p.vy=highJump(p)?11.5:CHASE.jump;p.jumpBufferUntil=0;}}
  return hit;
}
function collect(g,seat,meters,row){
  const p=g.members[seat];
  for(let n=0;n<5;n++){
    const id=row.id*5+n,delta=meters-(row.distance+7+n*1.4);
    if(id<=p.lastCoin||delta<-.4)continue;
    if(delta>.4){p.lastCoin=id;continue;}
    p.lastCoin=id;
    if(Math.abs(p.x-row.safeLane*CHASE.lane)<.7&&p.y<1.35){p.tokens++;emit(g,'token',seat);}
  }
}
// Apply grace at its actual simulation tick even when the next request arrives
// after the finish line. Eliminated spectators cannot swing a disconnect draw.
function expireAbsent(g){
  const tickTime=g.startedAt+g.elapsed;
  for(let i=1;i<g.members.length;i++){
    const p=g.members[i];
    if(!p.caught&&tickTime-Math.max(p.seen,g.startedAt)>HUNT.grace){
      p.caught=true;p.left=true;p.hp=0;emit(g,'caught',i,{disconnect:true});
    }
  }
  const catcher=g.members[0];
  if(tickTime-Math.max(catcher.seen,g.startedAt)>HUNT.grace){
    catcher.left=true;
    finish(g,g.members.flatMap((p,i)=>i&&!p.caught?[i]:[]),'disconnect');
  }else if(!aliveRunners(g))finish(g,[0],'disconnect');
}
export function advanceHunt(g,now=Date.now()){
  if(!g||g.kind!=='hunt')return;
  if(g.startedAt===null||g.winner!==null||g.draw||g.phase==='finished')return;
  if(now<g.startedAt){g.phase='countdown';return;}
  if(g.phase==='loading'||g.phase==='countdown')g.phase='running';
  const target=Math.floor(Math.max(0,now-g.startedAt)/HUNT.step+.0001),n=g.members.length,catcher=g.members[0],duration=HUNT.duration;
  // Share seeded rows between seats and ticks without storing geometry in each snapshot.
  const rows=new Map();
  function rowAt(meters){
    const index=courseIndex(meters);
    if(!rows.has(index)){
      const row=courseRow(g.seed,index);
      for(const obstacle of row.obstacles){obstacle.id=index;obstacle.distance=row.distance;}
      rows.set(index,row);
    }
    return rows.get(index);
  }
  const previousGaps=Array(n);
  while(g.totalTicks<target&&g.phase==='running'){
    g.totalTicks++;
    g.elapsed=g.totalTicks*HUNT.step;
    if(!g.practice&&g.elapsed>HUNT.grace){
      expireAbsent(g);
      if(g.phase==='finished')break;
    }
    g.level=1+Math.floor(g.distance/500);g.speed=9.5*Math.pow(1.2,Math.min(8,g.level-1));g.distance+=g.speed/60;
    for(const p of g.members){
      if(p.caught)continue;
      if(p.role==='runner')previousGaps[p.slot]=p.gap;
      p.previousY=p.y;confineRunner(p,CHASE.lane);
      const t=clamp((g.elapsed-p.laneAt)/CHASE.laneTime,0,1),s=t*t*(3-2*t);p.x=p.fromX+(p.lane*CHASE.lane-p.fromX)*s;
      confineRunner(p,CHASE.lane);
      if(p.y>0||p.vy>0){p.y=Math.max(0,p.y+p.vy/60-CHASE.gravity/7200);p.vy-=CHASE.gravity/60;if(p.y===0){p.vy=0;if(p.jumpBufferUntil>=g.elapsed){p.vy=highJump(p)?11.5:CHASE.jump;p.jumpBufferUntil=0;}}}
    }
    for(let i=1;i<n;i++){
      const r=g.members[i];if(r.caught)continue;
      const mismatch=Math.abs(catcher.x-r.x)>.8||Math.abs(catcher.y-r.y)>.65;
      const dir=(r.evadeUntil>g.elapsed&&mismatch)?2.3:-1.25-(r.stumbleUntil>g.elapsed?1.2:0);
      r.gap=clamp(r.gap+dir/60,HUNT.minGap,HUNT.maxGap);
    }
    // Stretching hand (ranged grab): fixed lane of the catcher at firing time, pure
    // function of elapsed time. Runners dodge by switching lane or jumping.
    if(g.hands?.length){
      for(const h of g.hands){
        const age=g.elapsed-h.bornAt,prev=h.reach||0;
        if(age<HUNT.handWindup){h.reach=0;continue;}
        const reach=Math.min(HUNT.handRange,(age-HUNT.handWindup)*HUNT.handSpeed/1000);h.reach=reach;
        if(h.hit!==null||reach<=prev)continue;
        let best=-1,bestGap=Infinity;
        for(let i=1;i<n;i++){
          const r=g.members[i];if(r.caught||r.invulnerableUntil>g.elapsed)continue;
          if(r.gap<=reach&&previousGaps[i]>prev&&Math.abs(r.x-h.x)<HUNT.handLane&&r.y<HUNT.handClear&&r.gap<bestGap){best=i;bestGap=r.gap;}
        }
        if(n===2){
          const stopped=duelCover(g,h.x,Math.min(reach,g.members[1].gap));
          const escaped=best>=0&&evadeDuel(g,g.members[best]);
          if(stopped||escaped||best<0&&reach>=HUNT.handRange){
            h.hit=-1;
            duelMiss(g,catcher,stopped?'cover':escaped?'escape':'miss');
            continue;
          }
        }
        if(best>=0){
          const r=g.members[best];h.hit=best;
          if(n===2)r.gripGuardUntil=g.elapsed+HUNT.duelGuard;
          catcher.dealt+=Math.min(r.hp,HUNT.shootDamage);r.hp=Math.max(0,r.hp-HUNT.shootDamage);
          r.gap=Math.max(HUNT.minGap,r.gap-HUNT.handPush);r.stumbleUntil=g.elapsed+500;
          emit(g,'hand-hit',best,{source:0,damage:HUNT.shootDamage,hand:h.id});
          if(r.hp<=0){r.caught=true;emit(g,'caught',best,{source:0});}
        }
      }
      g.hands=g.hands.filter(h=>h.hit===null&&h.reach<HUNT.handRange);
    }
    for(let i=0;i<n;i++){
      const p=g.members[i];
      if(i>0&&p.caught)continue;
      const position=i===0?g.distance:g.distance+p.gap;
      if(i>0)collect(g,i,position,rowAt(position));
      // Rows are at least 24 m apart. A 4 m lookahead includes the entire
      // longest leading half (train plus collision margin) on either side.
      const c=contact(g,p,position,rowAt(position+4));
      if(!c||p.invulnerableUntil>g.elapsed)continue;
      p.invulnerableUntil=g.elapsed+1400;
      if(i===0){
        p.stumbleUntil=g.elapsed+1200;g.lastCollision={seat:0,at:g.elapsed,...c};emit(g,'collision',0,{kind:c.kind});
        for(let k=1;k<n;k++){const r=g.members[k];if(!r.caught)r.gap=Math.min(HUNT.maxGap,r.gap+HUNT.catcherBoost);}
      }else{
        p.hp=Math.max(0,p.hp-HUNT.crashDamage);p.gap=Math.max(HUNT.minGap,p.gap-HUNT.runnerTrip);
        g.lastCollision={seat:i,at:g.elapsed,...c};emit(g,'collision',i,{kind:c.kind,damage:HUNT.crashDamage});
        if(p.hp<=0){p.caught=true;emit(g,'caught',i,{source:0,crash:true});}
      }
    }
    g.scores[0]=catcher.dealt;
    for(let i=1;i<n;i++){const r=g.members[i];g.scores[i]=Math.floor(g.distance+r.gap)+(r.caught?0:r.tokens*25)+(r.caught?0:300);}
    if(g.members.every((p,i)=>i===0||p.caught))finish(g,[0],'caught-all');
    else if(g.elapsed>=duration)finish(g,g.members.map((p,i)=>i>0&&!p.caught?i:-1).filter(i=>i>=0),'survived');
  }
  g.coins=Math.max(0,...g.members.map((p,i)=>i>0?(p.caught?0:p.tokens):0));g.updatedAt=now;
}
export function huntView(g,now=Date.now()){const copy=structuredClone(g);advanceHunt(copy,now);return {...copy,serverNow:now};}
export const huntAlive=aliveRunners;
