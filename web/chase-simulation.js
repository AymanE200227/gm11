import * as legacy from './chase-v1.js';
import {runnerSkin} from './runner-character-catalog.js';
import {runnerContact,confineRunner} from './runner-surfaces.js';
export const CHASE=Object.freeze({step:1000/60,lane:2.25,laneTime:160,gravity:25,jump:9.5,duration:45000,initialGap:5.8,catchAfter:2000,intermission:3500});
export const HAZARDS=Object.freeze({train:{width:1.72,height:3.2,depth:7},bus:{width:1.85,height:2.8,depth:5.6},car:{width:1.65,height:1.05,depth:3.4},crate:{width:1.75,height:.85,depth:.7},bar:{width:1.9,height:2.1,bottom:1.4,depth:.6}});
export const chaseCommands=['left','right','jump','slide','catch'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function hash(seed,index){let n=(seed^Math.imul(index+1,0x9e3779b9))>>>0;n=Math.imul(n^(n>>>16),0x21f0aaad)>>>0;n=Math.imul(n^(n>>>15),0x735a2d97)>>>0;return(n^(n>>>15))>>>0;}
export function courseDistance(i){return i<8?45+i*34:i<20?317+(i-8)*28:653+(i-20)*24;}
export function courseIndex(d){return Math.max(0,d<317?Math.floor((d-45)/34):d<653?8+Math.floor((d-317)/28):20+Math.floor((d-653)/24));}
export function courseRow(seed,index,version=2){
  if(version===1)return legacy.courseRow(seed,index);
  const n=hash(seed,index),lane=n%3-1,kinds=['bus','crate','bar','car','train'],kind=kinds[(n>>>5)%kinds.length];
  const obstacles=[{lane,kind}];
  const density=courseDistance(index)>=2000?2:courseDistance(index)>=1000?3:4;
  if(index>=7&&index%density===density-1){const other=[-1,0,1].filter(l=>l!==lane)[(n>>>12)%2];obstacles.push({lane:other,kind:index%2?'crate':'bar'});}
  return {id:index,lane,kind,distance:courseDistance(index),obstacles,safeLane:[-1,0,1].find(l=>!obstacles.some(o=>o.lane===l))};
}
function member(role){return {role,lane:0,x:0,fromX:0,laneAt:-1000,y:0,vy:0,slideUntil:0,seq:0,lastInput:-1000,lastCatch:-5000,seen:0,tokens:0,lastCoin:-1,health:3,invulnerableUntil:0,evadeUntil:0,lastEvade:-1000,jumpBufferUntil:0};}
export function createChase(seed=1,runner=0,now=Date.now(),practice=false){
  return {kind:'chase',rulesVersion:2,out:[],seed:seed>>>0,runner,initialRunner:runner,members:[member(runner===0?'runner':'police'),member(runner===1?'runner':'police')],ready:[false,false],startedAt:null,updatedAt:now,totalTicks:0,legTick:0,leg:1,phase:'loading',legResults:[],scores:[0,0],elapsed:0,distance:0,gap:CHASE.initialGap,winner:null,draw:false,reason:'',practice,coins:0,lastCollision:null,events:[]};
}
export function createRace(seed=1,now=Date.now()){const g=createChase(seed,0,now);g.kind='race';g.mode='race';g.gap=0;g.members.forEach(p=>{p.role='runner';p.distance=0;});return g;}
function event(g,type,seat,extra={}){g.events=[...(g.events||[]),{id:g.totalTicks*4+seat,type,seat,at:g.elapsed,...extra}].slice(-8);}
function endLeg(g,reason,legWinner){
  if(g.phase!=='running')return;
  const runner=g.members[g.runner],duration=g.practice?180000:CHASE.duration;
  const score=Math.floor((legWinner===g.runner?duration:g.elapsed)/100)+runner.tokens*3;
  g.scores[g.runner]=score;g.legResults.push({leg:g.leg,runner:g.runner,winner:legWinner,reason,elapsed:g.elapsed,tokens:runner.tokens,score});
  event(g,'leg-end',g.runner,{reason});g.legReason=reason;
  if(g.practice){g.winner=legWinner;g.reason=reason;g.phase='finished';return;}
  if(g.leg===1){g.phase='intermission';g.nextLegTick=g.totalTicks+Math.round(CHASE.intermission/CHASE.step);return;}
  g.phase='finished';g.draw=g.scores[0]===g.scores[1];g.winner=g.draw?null:g.scores[0]>g.scores[1]?0:1;g.reason='two-legs';
}
function startSecondLeg(g){
  g.leg=2;g.runner=1-g.initialRunner;g.phase='running';g.legTick=g.totalTicks;g.elapsed=0;g.distance=0;g.gap=CHASE.initialGap;g.lastCollision=null;
  g.members=g.members.map((p,i)=>({...member(i===g.runner?'runner':'police'),runnerCharacter:p.runnerCharacter||p.character,character:i===g.runner?runnerSkin(p.runnerCharacter||p.character):'classic',seq:p.seq,lastInput:p.lastInput,seen:p.seen}));
}
export function chaseInput(g,seat,command,seq,now=Date.now()){
  if(g.rulesVersion!==2)return legacy.chaseInput(g,seat,command,seq,now);
  if(!Number.isInteger(seat)||seat<0||seat>1||!chaseCommands.includes(command)||!Number.isSafeInteger(seq)||seq<1)throw Error('Invalid chase input');
  const p=g.members[seat];
  if(g.mode==='race'&&p.health===0)return false;
  if(g.winner!==null||g.draw||g.startedAt===null||now<g.startedAt||g.phase!=='running')throw Error('Chase not running');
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
    if(p.y<=(p.support||0)+.02){p.slideUntil=0;p.vy=['classic','atlas-knight'].includes(p.character)?11.5:CHASE.jump;evade();}else p.jumpBufferUntil=g.elapsed+120;
  }else if(command==='slide'){
    if(['classic','atlas-knight'].includes(p.character))return true;p.slideUntil=g.elapsed+700;if(p.y>0)p.vy=Math.min(p.vy,-15);
  }else if(command==='catch'&&p.role==='police'&&g.elapsed>=CHASE.catchAfter&&g.elapsed-p.lastCatch>=1600){
    p.lastCatch=g.elapsed;
    const nextGap=Math.max(.8,g.gap-.65);
    if(hit(g,p,g.distance-nextGap,false))return true;
    g.gap=nextGap;event(g,'lunge',seat);
    const runner=g.members[g.runner];
    if(g.gap<=1.45&&Math.abs(p.x-runner.x)<.7&&Math.abs(p.y-runner.y)<.6)endLeg(g,'caught',seat);
  }
  return true;
}
function hit(g,p,position,resolve=true){
  const near=courseIndex(position);
  let support=0,collision=null;
  for(let i=Math.max(0,near-1);i<=near+1;i++)for(const obstacle of courseRow(g.seed,i).obstacles){
    const spec=HAZARDS[obstacle.kind],z=courseDistance(i);
    const contact=runnerContact(p,p.previousY??p.y,position,{id:i,...obstacle,distance:z},spec,g.elapsed,CHASE.lane);
    if(contact?.support!==undefined)support=Math.max(support,contact.support);
    if(contact?.collision)collision=contact.collision;
  }
  if(resolve){p.support=support;
    if(p.y<=support&&p.vy<=0){p.y=support;p.vy=0;if(p.jumpBufferUntil>=g.elapsed){p.vy=['classic','atlas-knight'].includes(p.character)?11.5:CHASE.jump;p.jumpBufferUntil=0;}}
  }
  return collision;
}
function coins(g,p,meters){
  const row=courseRow(g.seed,courseIndex(meters));
  for(let n=0;n<5;n++){
    const id=row.id*5+n,delta=meters-(row.distance+7+n*1.4);
    if(id<=p.lastCoin||delta<-.4)continue;
    if(delta>.4){p.lastCoin=id;continue;}
    p.lastCoin=id;
    if(Math.abs(p.x-row.safeLane*CHASE.lane)<.7&&p.y<1.35){p.tokens++;event(g,'token',g.members.indexOf(p));}
  }
}
export function advanceChase(g,now=Date.now()){
  if(g.rulesVersion!==2)return legacy.advanceChase(g,now);
  if(g.startedAt===null||g.winner!==null||g.draw)return;
  if(now<g.startedAt){g.phase='countdown';return;}
  if(g.phase==='loading'||g.phase==='countdown')g.phase='running';
  const target=Math.floor(Math.max(0,now-g.startedAt)/CHASE.step+.0001),duration=g.mode==='race'?90000:g.practice?180000:CHASE.duration;
  while(g.totalTicks<target&&g.phase!=='finished'){
    g.totalTicks++;
    if(g.phase==='intermission'){if(g.totalTicks>=g.nextLegTick)startSecondLeg(g);else continue;}
    g.elapsed=(g.totalTicks-g.legTick)*CHASE.step;
    for(const p of g.members){
      p.previousY=p.y;confineRunner(p,CHASE.lane);
      const t=clamp((g.elapsed-p.laneAt)/CHASE.laneTime,0,1),smooth=t*t*(3-2*t);p.x=p.fromX+(p.lane*CHASE.lane-p.fromX)*smooth;
      confineRunner(p,CHASE.lane);
      if(p.y>0||p.vy>0){p.y=Math.max(0,p.y+p.vy/60-CHASE.gravity/7200);p.vy-=CHASE.gravity/60;if(p.y===0){p.vy=0;if(p.jumpBufferUntil>=g.elapsed){p.vy=['classic','atlas-knight'].includes(p.character)?11.5:CHASE.jump;p.jumpBufferUntil=0;}}}
    }
    g.level=1+Math.floor(g.distance/500);g.speed=9.5*Math.pow(1.2,Math.min(8,g.level-1));g.distance+=g.speed/60;
    if(g.mode==='race'){
      for(const [i,p] of g.members.entries())if(p.health>0){
        p.distance=g.distance;coins(g,p,p.distance);
        const contact=hit(g,p,p.distance),collision=p.invulnerableUntil>g.elapsed?null:contact;
        if(collision){p.health--;p.invulnerableUntil=g.elapsed+1400;g.lastCollision={seat:i,at:g.elapsed,...collision};event(g,'collision',i);}
        g.scores[i]=Math.floor(p.distance)+p.tokens*25;
      }
      if(g.members.every(p=>p.health===0)||g.elapsed>=duration){g.phase='finished';g.draw=g.scores[0]===g.scores[1];g.winner=g.draw?null:g.scores[0]>g.scores[1]?0:1;g.reason='score-race';}
      continue;
    }
    if(!g.practice){
      const a=g.members[g.runner],b=g.members[1-g.runner],mismatch=Math.abs(a.x-b.x)>.8||Math.abs(a.y-b.y)>.65;
      g.gap=clamp(g.gap+((a.evadeUntil>g.elapsed&&mismatch)?2.3:-1.25)/60,.8,11);
    }
    for(let i=0;i<2;i++)if(!g.practice||i===g.runner)coins(g,g.members[i],g.distance-(i===g.runner?0:g.gap));
    const crashes=g.members.map((p,i)=>{if(g.practice&&i!==g.runner)return null;const contact=hit(g,p,g.distance-(i===g.runner?0:g.gap));return p.invulnerableUntil>g.elapsed?null:contact;});
    if(g.practice&&crashes[g.runner]){
      const p=g.members[g.runner];p.health--;p.invulnerableUntil=g.elapsed+1400;g.lastCollision={seat:g.runner,at:g.elapsed,...crashes[g.runner]};event(g,'collision',g.runner);
      if(!p.health)endLeg(g,'crash',1-g.runner);
    }else if(crashes.some(Boolean)){
      const loser=crashes[0]?0:1;g.lastCollision={seat:loser,at:g.elapsed,...crashes[loser]};endLeg(g,crashes.every(Boolean)?'double-crash':'crash',crashes.every(Boolean)?null:1-loser);
    }
    if(g.elapsed>=duration&&g.phase==='running')endLeg(g,'escaped',g.runner);
  }
  g.coins=g.members[g.runner].tokens;g.updatedAt=now;
}
export function chaseView(g,now=Date.now()){const copy=structuredClone(g);advanceChase(copy,now);return {...copy,serverNow:now};}
