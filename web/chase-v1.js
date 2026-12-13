// Fixed-step, metre-based kinematics shared by the server and the renderer.
// Lanes are constrained movement, so rigid-body contact impulses are inappropriate here.
export const CHASE = Object.freeze({step:1000/60, lane:2.25, laneTime:180, gravity:24, jump:9.2, duration:60000, initialGap:6, catchAfter:2000});
export const chaseCommands = ['left','right','jump','slide','catch'];
export function courseRow(seed,index) {
  let n=(seed^Math.imul(index+1,0x9e3779b9))>>>0;
  n=Math.imul(n^(n>>>16),0x21f0aaad)>>>0;n=Math.imul(n^(n>>>15),0x735a2d97)>>>0;n=(n^(n>>>15))>>>0;
  return {id:index, lane:n%3-1, kind:['train','crate','bar'][(n>>>5)%3], distance:72+index*33};
}
function member(role) {return {role,lane:0,x:0,fromX:0,laneAt:-1000,y:0,vy:0,slideUntil:0,seq:0,lastInput:-1000,lastCatch:-1000,seen:0};}
export function createChase(seed=1,runner=0,now=Date.now(),practice=false) {
  return {kind:'chase',out:[],seed:seed>>>0,runner,members:[member(runner===0?'runner':'police'),member(runner===1?'runner':'police')],ready:[false,false],startedAt:null,updatedAt:now,elapsed:0,distance:0,gap:CHASE.initialGap,winner:null,draw:false,reason:'',practice,coins:0,collected:[],lastCollision:null};
}
export function chaseInput(g,seat,command,seq,now=Date.now()) {
  if(!Number.isInteger(seat)||seat<0||seat>1||!chaseCommands.includes(command)||!Number.isSafeInteger(seq)||seq<1)throw Error('Invalid chase input');
  const p=g.members[seat];
  if(g.winner!==null||g.draw||g.startedAt===null||now<g.startedAt)throw Error('Chase not running');
  if(seq<=p.seq)return false;
  if(now-p.lastInput<70)throw Error('Input too fast');
  p.seq=seq;p.lastInput=now;p.seen=now;
  if(command==='left'||command==='right') {
    const lane=Math.max(-1,Math.min(1,p.lane+(command==='left'?-1:1)));
    if(lane!==p.lane){p.fromX=p.x;p.lane=lane;p.laneAt=g.elapsed;}
  } else if(command==='jump'&&p.y===0&&g.elapsed>=p.slideUntil){p.vy=CHASE.jump;}
  else if(command==='slide'&&p.y===0)p.slideUntil=g.elapsed+650;
  else if(command==='catch'&&p.role==='police'&&g.elapsed-p.lastCatch>=800) {
    p.lastCatch=g.elapsed;
    const runner=g.members[g.runner];
    if(g.elapsed>=CHASE.catchAfter&&g.gap<=1.25&&Math.abs(p.x-runner.x)<.65&&Math.abs(p.y-runner.y)<.65){g.winner=seat;g.reason='caught';}
  }
  return true;
}
function hit(g,p,position) {
  const near=Math.max(0,Math.floor((position-72)/33));
  for(let i=Math.max(0,near-1);i<=near+1;i++) {
    const row=courseRow(g.seed,i),depth=row.kind==='train'?7:.65;
    const width=row.kind==='train'?1.72:row.kind==='crate'?1.75:1.9;
    if(Math.abs(position-row.distance)>depth/2+.28||Math.abs(p.x-row.lane*CHASE.lane)>width/2+.28)continue;
    if(row.kind==='crate'&&p.y>.85)continue;
    if(row.kind==='bar'&&(g.elapsed<p.slideUntil||p.y>2.25))continue;
    return row;
  }
  return null;
}
export function advanceChase(g,now=Date.now()) {
  if(g.startedAt===null||g.winner!==null||g.draw)return;
  const target=Math.max(0,Math.min(CHASE.duration,now-g.startedAt));
  // A fixed timeline prevents frame rate and request rate from changing jump/collision rules.
  while(g.elapsed+CHASE.step<=target+.0001&&g.winner===null&&!g.draw) {
    g.elapsed+=CHASE.step;
    for(const p of g.members) {
      const t=Math.min(1,Math.max(0,(g.elapsed-p.laneAt)/CHASE.laneTime)),smooth=t*t*(3-2*t);
      p.x=p.fromX+(p.lane*CHASE.lane-p.fromX)*smooth;
      if(p.y>0||p.vy>0){p.y=Math.max(0,p.y+p.vy/60-CHASE.gravity/7200);p.vy-=CHASE.gravity/60;if(p.y===0)p.vy=0;}
    }
    const speed=Math.min(23,15+g.elapsed/18000);g.distance+=speed/60;
    if(!g.practice) {
      const a=g.members[g.runner],b=g.members[1-g.runner];
      const evading=Math.abs(a.x-b.x)>.85||Math.abs(a.y-b.y)>.65;
      g.gap=Math.max(.9,Math.min(12,g.gap+(evading?3.2:-2.4)/60));
    }
    const crashes=g.members.map((p,i)=>g.practice&&i!==g.runner?null:hit(g,p,g.distance-(i===g.runner?0:g.gap)));
    if(crashes[0]&&crashes[1]){g.draw=true;g.reason='double-crash';}
    else for(let i=0;i<2;i++)if(crashes[i]){g.winner=1-i;g.reason='crash';g.lastCollision={seat:i,...crashes[i]};}
    if(g.elapsed>=CHASE.duration-CHASE.step&&g.winner===null&&!g.draw){g.winner=g.runner;g.reason='escaped';}
  }
  g.updatedAt=now;
}
export function chaseView(g,now=Date.now()) {
  const copy=structuredClone(g);advanceChase(copy,now);return {...copy,serverNow:now};
}
