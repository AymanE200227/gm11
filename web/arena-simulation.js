export const ARENA=Object.freeze({step:1000/60,duration:90000,edge:6.4,gravity:23,jump:8.5});
export const arenaWeapons=Object.freeze({sword:{name:'سيف',damage:18,range:1.65,cooldown:700,windup:150,recovery:360},spear:{name:'رمح',damage:15,range:2.4,cooldown:950,windup:260,recovery:460},axe:{name:'فاس',damage:25,range:1.5,cooldown:1150,windup:330,recovery:530}});
export const arenaGear=Object.freeze({light:{name:'خفيف',speed:4.5,armor:0},balanced:{name:'متوازن',speed:3.9,armor:.12},heavy:{name:'مدرع',speed:3.3,armor:.23}});
export const arenaStyles=Object.freeze({atlas:{name:'حارس الأطلس',color:0x146f65},sahara:{name:'فارس الصحرا',color:0x964634},amethyst:{name:'حارس الليل',color:0x633c91}});
export const arenaCommands=['left','right','move-stop','jump','attack','block','block-off','dodge'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function fighter(i){return {x:i?2.4:-2.4,y:0,vx:0,vy:0,facing:i?-1:1,hp:100,stamina:100,move:0,blocking:false,weapon:'sword',gear:'balanced',attackAt:-5000,attackId:0,resolvedAttack:0,dodgeUntil:0,dodgeAt:-5000,stunUntil:0,seq:0,lastInput:0,seen:0};}
export function createArena(now=Date.now(),practice=false){return {kind:'arena',rulesVersion:1,out:[],ready:[false,false],members:[fighter(0),fighter(1)],startedAt:null,totalTicks:0,elapsed:0,phase:'loading',winner:null,draw:false,reason:'',events:[],eventId:0,practice,updatedAt:now};}
function emit(g,type,seat,extra={}){g.events=[...g.events,{id:++g.eventId,type,seat,at:g.elapsed,...extra}].slice(-12);}
function finish(g,winner,reason){g.winner=winner;g.draw=winner===null;g.reason=reason;g.phase='finished';g.members.forEach(p=>{p.move=0;p.blocking=false;});}
export function arenaInput(g,seat,command,seq,now=Date.now()){
  if(!Number.isInteger(seat)||seat<0||seat>1||!arenaCommands.includes(command)||!Number.isSafeInteger(seq)||seq<1)throw Error('Invalid arena input');
  if(g.startedAt===null||now<g.startedAt||g.phase!=='running'||g.winner!==null||g.draw)throw Error('Arena not running');
  const p=g.members[seat];if(seq<=p.seq)return false;p.seq=seq;p.lastInput=now;p.seen=now;
  if(command==='move-stop'){p.move=0;return true;}if(command==='block-off'){p.blocking=false;return true;}
  if(g.elapsed<p.stunUntil)return true;
  if(command==='left'||command==='right'){p.move=command==='left'?-1:1;}
  if(command==='jump'&&p.y===0&&p.stamina>=12){p.vy=ARENA.jump;p.stamina-=12;p.blocking=false;emit(g,'jump',seat);}
  if(command==='block'&&p.stamina>5&&p.y===0)p.blocking=true;
  if(command==='attack'&&!p.blocking&&p.stamina>=18&&g.elapsed-p.attackAt>=arenaWeapons[p.weapon].cooldown){p.attackAt=g.elapsed;p.attackId++;p.stamina-=18;emit(g,'attack',seat);}
  if(command==='dodge'&&p.stamina>=28&&g.elapsed-p.dodgeAt>=1100){p.dodgeAt=g.elapsed;p.dodgeUntil=g.elapsed+240;p.stamina-=28;p.blocking=false;emit(g,'dodge',seat);}
  return true;
}
export function advanceArena(g,now=Date.now()){
  if(g.startedAt===null||g.winner!==null||g.draw)return;
  if(now<g.startedAt){g.phase='countdown';return;}g.phase='running';
  const target=Math.floor(Math.max(0,now-g.startedAt)/ARENA.step+.0001);
  while(g.totalTicks<target&&g.phase==='running'){
    g.elapsed=++g.totalTicks*ARENA.step;
    for(const [i,p] of g.members.entries()){
      const other=g.members[1-i],spec=arenaWeapons[p.weapon];
      if(g.startedAt+g.elapsed-p.lastInput>1200){p.move=0;p.blocking=false;}
      const stunned=g.elapsed<p.stunUntil,attacking=g.elapsed-p.attackAt<spec.windup+spec.recovery;
      p.facing=other.x>=p.x?1:-1;
      const velocity=stunned?p.vx:p.dodgeUntil>g.elapsed?(p.move||-p.facing)*8.5:p.move*arenaGear[p.gear].speed*(p.blocking?.32:attacking?.48:1);
      p.x=clamp(p.x+velocity/60,-ARENA.edge,ARENA.edge);p.vx=stunned?p.vx*.9:velocity;
      if(p.y>0||p.vy>0){p.y=Math.max(0,p.y+p.vy/60-ARENA.gravity/7200);p.vy-=ARENA.gravity/60;if(p.y===0)p.vy=0;}
      p.stamina=clamp(p.stamina+(p.blocking?-7:attacking?4:17)/60,0,100);if(p.stamina===0)p.blocking=false;
    }
    const [a,b]=g.members,delta=b.x-a.x,overlap=.72-Math.abs(delta);
    if(overlap>0&&Math.abs(a.y-b.y)<1.2){const direction=delta>=0?1:-1;a.x=clamp(a.x-overlap/2*direction,-ARENA.edge,ARENA.edge);b.x=clamp(b.x+overlap/2*direction,-ARENA.edge,ARENA.edge);}
    const hits=[];
    for(const [i,p] of g.members.entries()){
      const spec=arenaWeapons[p.weapon],other=g.members[1-i];
      if(p.attackId<=p.resolvedAttack||g.elapsed-p.attackAt<spec.windup)continue;
      p.resolvedAttack=p.attackId;
      if(Math.abs(p.x-other.x)>spec.range||Math.abs(p.y-other.y)>.95||other.dodgeUntil>g.elapsed)continue;
      const blocked=other.blocking&&other.stamina>=12,damage=Math.round(spec.damage*(1-arenaGear[other.gear].armor)*(blocked?.15:1));
      hits.push({target:1-i,source:i,blocked,damage});
    }
    for(const h of hits){const target=g.members[h.target];target.hp=Math.max(0,target.hp-h.damage);if(h.blocked)target.stamina=Math.max(0,target.stamina-15);else{target.stunUntil=g.elapsed+180;target.vx=g.members[h.source].facing*3.3;}emit(g,h.blocked?'block':'hit',h.target,{damage:h.damage,source:h.source});}
    if(g.members.every(p=>p.hp===0))finish(g,null,'double-ko');else if(g.members.some(p=>p.hp===0))finish(g,g.members[0].hp?0:1,'knockout');
    else if(g.elapsed>=ARENA.duration)finish(g,a.hp===b.hp?null:a.hp>b.hp?0:1,'time');
  }
  g.updatedAt=now;
}
export function arenaBot(g,seat,now){
  if(g.phase!=='running'||g.elapsed-(g.botAt??-1000)<200)return;g.botAt=g.elapsed;
  const p=g.members[seat],other=g.members[1-seat],distance=Math.abs(p.x-other.x),weapon=arenaWeapons[p.weapon];
  const send=c=>arenaInput(g,seat,c,p.seq+1,now);
  if(g.elapsed-other.attackAt<arenaWeapons[other.weapon].windup&&distance<2.2&&p.stamina>25&&Math.floor(g.elapsed/200)%3===0){send('move-stop');send('block');}
  else {send('block-off');send(distance>weapon.range*.85?other.x>p.x?'right':'left':'move-stop');if(distance<weapon.range&&g.elapsed-p.attackAt>=weapon.cooldown+220)send('attack');}
}
export function arenaView(g,now=Date.now()){const copy=structuredClone(g);advanceArena(copy,now);return {...copy,serverNow:now};}
