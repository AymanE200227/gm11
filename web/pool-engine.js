// Shared deterministic Moroccan cafe pool. No DOM, clock, randomness or economy.
export const TABLE=Object.freeze({w:1000,h:500,r:12,baulk:250,pocket:24,hz:240});
const {w:W,h:H,r:R,baulk:BAULK,pocket:P,hz:HZ}=TABLE;
export const POCKETS=Object.freeze([[0,0],[W/2,0],[W,0],[0,H],[W/2,H],[W,H]].map(([x,y],id)=>Object.freeze({x,y,id})));
export const BLACK_RULES=Object.freeze(['direct','indirect','7-8']);
const colors=['red','yellow'];
const validSeat=i=>i===0||i===1;
const other=c=>c==='red'?'yellow':'red';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const gap=2*R+0.7, dt=1/HZ, sleep=4, maxTicks=HZ*16;
const cue=s=>s.balls[0];
const ball=(id,color,x,y)=>({id,color,x,y,vx:0,vy:0,active:true});
export function rack() {
  const balls=[ball('cue','white',200,H/2)],count={red:0,yellow:0};
  const rows=[['red'],['yellow','red'],['red','black','yellow'],['yellow','red','yellow','red'],['red','yellow','yellow','red','yellow']];
  rows.forEach((row,i)=>row.forEach((color,j)=>balls.push(ball(color==='black'?'black':color+'-'+(++count[color]),color,705+i*gap*Math.sqrt(3)/2,H/2+(j-i/2)*gap))));
  return balls;
}
function freshFrame(s,breaker) {
  s.choice=null;
  s.pockets={red:null,yellow:null};
  Object.assign(s,{balls:rack(),turn:breaker,groups:[null,null],lastPocket:[null,null],visits:1,freeShot:false,ballInHand:true,breakShot:true,phase:'aim',shot:null,frameWinner:null,notice:'break',events:[]});
}
export function createPool({rule='direct',bestOf=1,breaker=0}={}) {
  if(!BLACK_RULES.includes(rule)||![1,3,5].includes(bestOf)||!validSeat(breaker))throw Error('Invalid pool configuration');
  const s={version:'cafe-v2',rule,bestOf,scores:[0,0],matchWinner:null,strokes:0};
  freshFrame(s,breaker);return s;
}
export const remaining=(s,color)=>s.balls.filter(b=>b.active&&b.color===color).length;
export const blackReady=(s,seat=s.turn)=>!!s.groups[seat]&&remaining(s,s.groups[seat])===0;
export function legalCuePosition(s,x,y) {
  return Number.isFinite(x)&&Number.isFinite(y)&&x>=R&&x<=BAULK&&y>=R&&y<=H-R
    &&POCKETS.every(p=>Math.hypot(x-p.x,y-p.y)>P+R)
    &&s.balls.every(b=>!b.active||b.id==='cue'||Math.hypot(x-b.x,y-b.y)>=2*R+.1);
}
export function placeCue(s,x,y) {
  if(s.phase!=='aim'||!s.ballInHand||!legalCuePosition(s,x,y))return false;
  Object.assign(cue(s),{x,y,vx:0,vy:0,active:true});return true;
}
function resetCue(s) {
  const c=cue(s);c.active=false;c.vx=c.vy=0;s.ballInHand=true;
  for(const x of [200,175,225,150,125,100,75,50,25,240]){
    for(let i=0;i<Math.floor(H/13);i++){
      const y=H/2+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*13);
      if(legalCuePosition(s,x,y)){Object.assign(c,{x,y,active:true});return;}
    }
  }
  // Extremely crowded baulk: the player must find a legal spot before shooting.
}
function event(s,type,force=1,detail){if(s.events.length<64)s.events.push({type,force,...detail});}
export function drainEvents(s){return s.events.splice(0);}
export function shoot(s,angle,power,side=0,follow=0) {
  if(!Number.isFinite(side)||!Number.isFinite(follow)||Math.abs(side)>1||Math.abs(follow)>1)return false;
  if(s.phase!=='aim'||!Number.isFinite(angle)||!Number.isFinite(power)||power<.04||power>1||!cue(s).active)return false;
  const c=cue(s);
  if(s.ballInHand&&!legalCuePosition(s,c.x,c.y))return false;
  s.shot={side,follow,actor:s.turn,breakShot:s.breakShot,free:s.freeShot,eligibleBlack:blackReady(s),first:null,potted:[],blackRail:false,ticks:0};
  s.phase='rolling';s.ballInHand=false;s.freeShot=false;s.strokes++;
  const speed=power*1550;
  c.vx=Math.cos(angle)*speed;c.vy=Math.sin(angle)*speed;
  event(s,'strike',power);return true;
}
function frameEnd(s,winner,reason) {
  s.frameWinner=winner;s.scores[winner]++;s.notice=reason;s.shot=null;
  if(s.scores[winner]>s.bestOf/2){s.phase='match-end';s.matchWinner=winner;}
  else s.phase='frame-end';
  event(s,'frame',1);
}
export function nextFrame(s) {
  if(s.phase!=='frame-end')return false;
  freshFrame(s,s.frameWinner);return true;
}
function nextTurn(s,visits=1,free=false) {s.turn=1-s.turn;s.visits=visits;s.freeShot=free;}
function assign(s,seat,color){
  s.groups[seat]=color;s.groups[1-seat]=other(color);
  s.lastPocket=s.groups.map(c=>s.pockets?.[c]??null);
}
function recordPockets(s,shot){
  for(const p of shot.potted)if(colors.includes(p.color)){
    s.pockets??={};s.pockets[p.color]=p.pocket;
    const owner=s.groups.indexOf(p.color);if(owner>=0)s.lastPocket[owner]=p.pocket;
  }
}
// The server owns the clock. An expired visit is a miss, never a client input.
export function expireVisit(s){
  if(s.phase!=='aim')return false;
  s.phase='rolling';
  s.shot={actor:s.turn,first:null,breakShot:s.breakShot,potted:[],timeout:true};
  return resolveShot(s);
}
// Adjudication uses the recorded shot, never an input claim from a network client.
export function resolveShot(s) {
  if(s.phase!=='rolling'||!s.shot)return false;
  const shot=s.shot,seat=shot.actor;
  const red=shot.potted.filter(p=>p.color==='red').length,yellow=shot.potted.filter(p=>p.color==='yellow').length;
  const black=shot.potted.find(p=>p.color==='black'),scratch=shot.potted.some(p=>p.color==='white');
  if(shot.breakShot&&black){freshFrame(s,seat);s.notice='black-break';return true;}
  const choosing=s.choice;
  if(choosing){
    s.choice=null;
    if(colors.includes(shot.first)){
      assign(s,seat,shot.first);
      s.visits=shot.first===choosing?1:2;
    }else assign(s,1-seat,choosing);
  }
  const own=s.groups[seat],assigned=own!==null;
  const wrongFirst=!shot.free&&(assigned?shot.first!==(shot.eligibleBlack?'black':own):!colors.includes(shot.first));
  const opponentPot=assigned&&!shot.free&&shot.potted.some(p=>p.color===other(own));
  const foul=shot.first===null||scratch||wrongFirst||opponentPot;
  if(black){
    const valid=shot.eligibleBlack&&!foul&&(s.rule==='direct'||s.rule==='indirect'&&(shot.blackRail||shot.cueBank)||s.rule==='7-8'&&s.lastPocket[seat]===black.pocket);
    frameEnd(s,valid?seat:1-seat,valid?'black-win':'black-loss');return true;
  }
  if(!foul&&!assigned&&red!==yellow)assign(s,seat,red>yellow?'red':'yellow');
  recordPockets(s,shot);
  const scored=s.groups[seat]?shot.potted.some(p=>p.color===s.groups[seat]):red+yellow>0;
  s.breakShot=false;s.shot=null;s.phase='aim';s.freeShot=false;
  if(foul){
    const late=s.rule==='indirect'&&(blackReady(s,0)||blackReady(s,1));
    const two=assigned&&!late;
    nextTurn(s,two?2:1,two);s.notice=shot.timeout?'timeout':scratch?'scratch':'foul';
    if(shot.breakShot&&scratch&&red!==yellow){
      s.choice=red>yellow?'red':'yellow';
      s.notice='choose';
    }
    if(scratch)resetCue(s);
  }else if(scored)s.notice='pot';
  else if(s.visits>1){s.visits--;s.notice='second-visit';}
  else{nextTurn(s);s.notice='pass';}
  return true;
}
function pocketBall(s,b,p) {
  b.active=false;b.vx=b.vy=0;
  s.shot.potted.push({id:b.id,color:b.color,pocket:p.id});
  event(s,'pocket',.8,{x:b.x,y:b.y,color:b.color,pocket:p.id});
}
function cushion(s,b) {
  let hit=false;
  if(b.x<R){b.x=R;if(b.vx<0){b.vx*=-.80;hit=true;}}
  if(b.x>W-R){b.x=W-R;if(b.vx>0){b.vx*=-.80;hit=true;}}
  if(b.y<R){b.y=R;if(b.vy<0){b.vy*=-.80;hit=true;}}
  if(b.y>H-R){b.y=H-R;if(b.vy>0){b.vy*=-.80;hit=true;}}
  if(hit&&b.id==='cue'&&s.shot.first===null)s.shot.cueBank=true;
  if(hit&&b.id==='cue'&&s.shot.side){
    const spin=s.shot.side*.22;
    if(b.x===R||b.x===W-R)b.vy=b.vy*.96+spin*b.vx;
    else b.vx=b.vx*.96-spin*b.vy;
    s.shot.side*=.48;
  }
  if(hit){if(b.color==='black'&&s.shot.first!==null)s.shot.blackRail=true;event(s,'rail',Math.min(1,Math.hypot(b.vx,b.vy)/600),{x:b.x,y:b.y});}
}
function step(s) {
  const bs=s.balls,shot=s.shot;
  for(const b of bs)if(b.active){
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    const p=POCKETS.find(p=>Math.hypot(b.x-p.x,b.y-p.y)<P);
    if(p){pocketBall(s,b,p);continue;}
    cushion(s,b);
  }
  // Two solver passes reduce overlap in a densely packed break.
  for(let pass=0;pass<2;pass++)for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){
    const a=bs[i],b=bs[j];if(!a.active||!b.active)continue;
    const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;if(d2>=4*R*R)continue;
    const d=Math.sqrt(d2),nx=d>1e-9?dx/d:1,ny=d>1e-9?dy/d:0;
    const overlap=(2*R-d)*.5;
    a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
    const approach=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(approach<=0)continue;
    const impulse=approach*.96;
    a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;
    if(shot.first===null&&(a.id==='cue'||b.id==='cue')){
      shot.first=a.id==='cue'?b.color:a.color;
      const cueBall=a.id==='cue'?a:b;
      const draw=(shot.follow||0)*approach*.33*(a===cueBall?1:-1);
      cueBall.vx+=draw*nx;cueBall.vy+=draw*ny;
    }
    if(approach>20)event(s,'contact',Math.min(1,approach/700),{x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  }
  let moving=false;
  for(const b of bs)if(b.active){
    const p=POCKETS.find(p=>Math.hypot(b.x-p.x,b.y-p.y)<P);
    if(p){pocketBall(s,b,p);continue;}
    cushion(s,b);
    const speed=Math.hypot(b.vx,b.vy),next=Math.max(0,speed-(25+speed*.82)*dt);
    if(next<sleep){b.vx=b.vy=0;}else{const scale=next/speed;b.vx*=scale;b.vy*=scale;moving=true;}
  }
  if(!moving||++shot.ticks>=maxTicks){
    bs.forEach(b=>{b.vx=b.vy=0;});resolveShot(s);
  }
}
export function advancePool(s,ticks=1) {
  if(!Number.isInteger(ticks)||ticks<0||ticks>HZ*20)throw Error('Invalid tick count');
  for(let i=0;i<ticks&&s.phase==='rolling';i++)step(s);
  return s.phase;
}
function pathClear(s,from,to,ignore,margin=2*R+.5){
  const dx=to.x-from.x,dy=to.y-from.y,l2=dx*dx+dy*dy;if(l2<1e-9)return true;
  return s.balls.every(b=>{
    if(!b.active||ignore.includes(b.id))return true;
    const t=clamp(((b.x-from.x)*dx+(b.y-from.y)*dy)/l2,0,1);
    return Math.hypot(b.x-(from.x+t*dx),b.y-(from.y+t*dy))>=margin;
  });
}
export function botShot(s,level='normal') {
  if(s.phase!=='aim'||!cue(s).active)return null;
  const c=cue(s);
  if(s.breakShot)return {angle:Math.atan2(H/2-c.y,705-c.x),power:1};
  const own=s.groups[s.turn],ready=blackReady(s);
  const targets=s.balls.filter(b=>b.active&&(ready?b.color==='black':own?b.color===own:colors.includes(b.color)));
  const candidates=[];
  for(const b of targets)for(const p of POCKETS){
    if(ready&&s.rule==='7-8'&&s.lastPocket[s.turn]!==p.id)continue;
    let aim=p,bank=false;
    // Simple one-cushion bank for the indirect-black practice preset.
    if(ready&&s.rule==='indirect'){
      const rail=p.y===0?H-R:R,reflectedY=2*rail-p.y;
      const t=(rail-b.y)/(reflectedY-b.y);
      if(t<=0||t>=1)continue;
      aim={x:b.x+(p.x-b.x)*t,y:rail};bank=true;
      if(aim.x<R*3||aim.x>W-R*3||POCKETS.some(q=>Math.hypot(q.x-aim.x,q.y-aim.y)<P+R))continue;
      if(!pathClear(s,aim,p,[c.id,b.id],R*2))continue;
    }
    const d=Math.hypot(aim.x-b.x,aim.y-b.y);if(d<1)continue;
    const ux=(aim.x-b.x)/d,uy=(aim.y-b.y)/d;
    const ghost={x:b.x-2*R*ux,y:b.y-2*R*uy};
    if(ghost.x<R||ghost.x>W-R||ghost.y<R||ghost.y>H-R)continue;
    const cueDist=Math.hypot(ghost.x-c.x,ghost.y-c.y);
    if(cueDist<1||!pathClear(s,c,ghost,[c.id,b.id])||!pathClear(s,b,aim,[c.id,b.id]))continue;
    const cut=((ghost.x-c.x)*ux+(ghost.y-c.y)*uy)/cueDist;if(cut<.32)continue;
    const score=cueDist+d+(1-cut)*550+(bank?250:0);
    candidates.push({angle:Math.atan2(ghost.y-c.y,ghost.x-c.x),power:clamp((cueDist+d/(cut*.94)+(bank?400:0))/1250+.18,.26,1),score});
  }
  candidates.sort((a,b)=>a.score-b.score);
  // Compare a bounded shortlist against the same scratch and black-ball rules.
  if(level==='strong'&&candidates.length){
    // At 240 Hz the impact may land just past the ideal ghost point.
    const shortlist=candidates.slice(0,3).flatMap(move=>[0,-.002,.002,-.004,.004].map(delta=>({...move,angle:move.angle+delta})));
    for(const move of shortlist){
      const trial=structuredClone(s);
      shoot(trial,move.angle,move.power);
      advancePool(trial,HZ*20);
      move.rank=trial.frameWinner===s.turn?0:trial.frameWinner!==null?5:
        trial.notice==='pot'?1:trial.notice==='scratch'?4:trial.notice==='foul'?3:2;
      if(move.rank<=1)return {angle:move.angle,power:move.power};
    }
    candidates[0]=shortlist.sort((a,b)=>a.rank-b.rank)[0];
  }
  const best=candidates[0]||targets.sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y)).map(b=>({angle:Math.atan2(b.y-c.y,b.x-c.x),power:.62}))[0];
  if(!best)return null;
  const noise=level==='beginner'?.055:level==='strong'?0:.018;
  const jitter=Math.sin((s.strokes+1)*17.23)*noise;
  return {angle:best.angle+jitter,power:best.power};
}
