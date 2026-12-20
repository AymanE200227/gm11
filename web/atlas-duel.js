import {createArena as createBase,arenaCommands,arenaGear,arenaWeapons,ARENA} from './arena-simulation.js';
export {arenaGear,arenaWeapons,arenaStyles,ARENA} from './arena-simulation.js';

// Local duel only. No online room, wallet or V1 replay uses these rules.
const mass={light:.84,balanced:1,heavy:1.26};
const active={sword:105,spear:84,axe:132};
const impulse={sword:4.5,spear:4,axe:6.8};
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const locked=(g,p)=>g.elapsed<p.stunUntil||g.elapsed<p.dodgeUntil;
function emit(g,type,seat,details={}){
  g.events.push({id:++g.eventId,type,seat,at:g.elapsed,...details});
  if(g.events.length>16)g.events.shift();
}
export function createArena(now=0){
  const g=createBase(now,true);
  g.rulesVersion=2;
  g.freezeTicks=0;
  for(const p of g.members)Object.assign(p,{guardAt:-1000,downUntil:0,queue:null,travel:0});
  return g;
}
function winding(g,p){
  const w=arenaWeapons[p.weapon];
  return g.elapsed-p.attackAt<w.windup+w.recovery;
}
function act(g,p,i,c){
  if(locked(g,p)||winding(g,p)||g.freezeTicks)return false;
  if(c==='attack'&&!p.blocking&&p.stamina>=18&&g.elapsed-p.attackAt>=arenaWeapons[p.weapon].cooldown){
    p.attackAt=g.elapsed;p.attackId++;p.stamina-=18;p.attackFacing=p.facing;
  }else if(c==='jump'&&!p.y&&!p.vy&&p.stamina>=12){
    p.vy=ARENA.jump;p.stamina-=12;p.blocking=false;
  }else if(c==='dodge'&&!p.y&&p.stamina>=28&&g.elapsed-p.dodgeAt>=1100){
    p.dodgeAt=g.elapsed;p.dodgeUntil=g.elapsed+240;p.stamina-=28;p.blocking=false;
    p.dodgeDirection=p.move||-p.facing;
  }else return false;
  emit(g,c,i);return true;
}
export function arenaInput(g,i,c,seq,now){
  const p=g.members[i];
  if(!Number.isInteger(i)||!p||!arenaCommands.includes(c)||!Number.isSafeInteger(seq)||seq<1)throw Error('Invalid duel input');
  if(g.phase!=='running'||g.startedAt===null||now<g.startedAt||seq<=p.seq)return false;
  p.seq=seq;p.lastInput=now;p.seen=now;
  if(c==='left'||c==='right'||c==='move-stop')p.move=c==='left'?-1:c==='right'?1:0;
  else if(c==='block-off')p.blocking=false;
  else if(c==='block'){
    if(!locked(g,p)&&!winding(g,p)&&!p.y&&!p.blocking&&p.stamina>=12){
      p.blocking=true;p.guardAt=g.elapsed;
    }
  }else p.queue=act(g,p,i,c)?null:{c,until:g.elapsed+140};
  return true;
}
function stepFighter(g,i){
  const p=g.members[i],m=mass[p.gear],t=g.elapsed;
  if(g.startedAt+g.totalTicks*ARENA.step-p.lastInput>1200){p.move=0;p.blocking=false}
  if(p.queue&&(t>p.queue.until||act(g,p,i,p.queue.c)))p.queue=null;
  const stunned=t<p.stunUntil,attacking=winding(g,p);
  p.facing=attacking?p.attackFacing:(g.members[1-i].x>=p.x?1:-1);
  const desired=p.move*arenaGear[p.gear].speed*(p.blocking?.32:attacking?.45:1);
  if(stunned)p.vx*=.91;
  else if(t<p.dodgeUntil)p.vx=p.dodgeDirection*8.25;
  else{
    const acceleration=(p.y>0?12:(!p.move?42:33))/m/60;
    p.vx+=clamp(desired-p.vx,-acceleration,acceleration);
  }
  p.x=clamp(p.x+p.vx/60,-ARENA.edge,ARENA.edge);
  if(Math.abs(p.x)===ARENA.edge)p.vx=0;
  if(p.y>0||p.vy>0){
    p.y=Math.max(0,p.y+p.vy/60-ARENA.gravity/7200);
    p.vy=p.y?p.vy-ARENA.gravity/60:0;
  }
  p.stamina=clamp(p.stamina+(p.blocking?-8:attacking?3:17)/60,0,100);
  if(!p.stamina)p.blocking=false;
}
function separate(a,b){
  if(Math.abs(a.y-b.y)>=1.2)return;
  const [l,r]=a.x<=b.x?[a,b]:[b,a];
  const overlap=.72-(r.x-l.x);
  if(overlap<=0)return;
  const ratio=mass[r.gear]/(mass[l.gear]+mass[r.gear]);
  l.x=clamp(l.x-overlap*ratio,-ARENA.edge,ARENA.edge-.72);
  r.x=l.x+.72;
  if(l.vx>r.vx){
    const common=(1-ratio)*l.vx+ratio*r.vx;
    l.vx=r.vx=Math.abs(l.x+ARENA.edge)<1e-6||Math.abs(r.x-ARENA.edge)<1e-6?0:common;
  }
}
// Intersect horizontal and vertical intervals over the same step. The weapon
// sweeps from the guard to full reach on the first contact tick.
function sweep(from,to,oldY,y,reach,first){
  let enter=0,exit=1;
  for(const [v,d] of [[from,to-from],[first?.32-from:reach-from,(first?reach-.32:0)-(to-from)],[.95-oldY,oldY-y],[.95+oldY,y-oldY]]){
    if(d>0)enter=Math.max(enter,-v/d);
    else if(d<0)exit=Math.min(exit,-v/d);
    else if(v<0)return false;
  }
  return enter<=exit;
}
function contacts(g,old){
  const hits=[];
  for(const [i,p] of g.members.entries()){
    if(p.attackId<=p.resolvedAttack)continue;
    const w=arenaWeapons[p.weapon],age=g.elapsed-p.attackAt-w.windup;
    if(age<0)continue;
    if(age>active[p.weapon]){p.resolvedAttack=p.attackId;continue}
    const j=1-i,q=g.members[j],dir=p.attackFacing;
    if(q.dodgeUntil>g.elapsed||q.downUntil>g.elapsed)continue;
    if(!sweep((old[j].x-old[i].x)*dir,(q.x-p.x)*dir,old[j].y-old[i].y,q.y-p.y,w.range,age<ARENA.step))continue;
    p.resolvedAttack=p.attackId;
    const guard=q.blocking&&q.stamina>=12&&q.facing===-dir;
    const parry=guard&&g.elapsed-q.guardAt<=115;
    const damage=parry?0:Math.round(w.damage*(1-arenaGear[q.gear].armor)*(guard?.15:1));
    hits.push({i,j,dir,guard,parry,damage});
  }
  // Gather contacts first to allow simultaneous KOs without seat preference.
  for(const {i,j,dir,guard,parry,damage} of hits){
    const a=g.members[i],b=g.members[j];
    b.hp=Math.max(0,b.hp-damage);
    if(guard)b.stamina=Math.max(0,b.stamina-(parry?6:15));
    if(!b.stamina)b.blocking=false;
    if(parry){
      a.stunUntil=g.elapsed+320;a.vx=-dir*3/mass[a.gear];a.attackAt=-5000;
    }else{
      b.vx=dir*impulse[a.weapon]*(guard?.22:1)/mass[b.gear];
      if(!guard){
        b.resolvedAttack=b.attackId;b.attackAt=-5000;b.blocking=false;b.queue=null;
        const down=a.weapon==='axe'&&b.stamina<35;
        b.stunUntil=g.elapsed+(down?590:190);
        if(down)b.downUntil=b.stunUntil;
      }
    }
    emit(g,guard?'block':'hit',j,{source:i,damage,parry});
    g.freezeTicks=Math.max(g.freezeTicks,guard?1:a.weapon==='axe'?4:2);
  }
}
export function advanceArena(g,now){
  if(g.startedAt===null||g.phase==='finished')return;
  if(now<g.startedAt){g.phase='countdown';return}
  g.phase='running';
  const target=Math.floor((now-g.startedAt)/ARENA.step+1e-5);
  while(g.totalTicks<target&&g.phase==='running'){
    g.totalTicks++;
    if(g.freezeTicks){g.freezeTicks--;continue}
    g.elapsed=(g.playTicks=(g.playTicks||0)+1)*ARENA.step;
    if(g.botSeat!==undefined&&g.playTicks%12===0)botDecision(g,g.botSeat);
    const old=g.members.map(p=>({x:p.x,y:p.y}));
    stepFighter(g,0);stepFighter(g,1);
    const [a,b]=g.members;
    separate(a,b);
    for(const [i,p] of g.members.entries())if(!p.y&&!locked(g,p))p.travel+=Math.abs(p.x-old[i].x);
    contacts(g,old);
    if(!a.hp||!b.hp||g.elapsed>=ARENA.duration){
      g.phase='finished';g.draw=a.hp===b.hp;g.winner=g.draw?null:a.hp>b.hp?0:1;
      g.reason=!a.hp&&!b.hp?'double-ko':!a.hp||!b.hp?'knockout':'time';
      for(const p of g.members){p.move=p.vx=0;p.blocking=false;p.queue=null}
    }
  }
  g.updatedAt=now;
}
// The practice host opts in with its existing bot flag. Run decisions on ticks.
export function arenaBot(g,seat){g.botSeat=seat}
function botDecision(g,i){
  const p=g.members[i],q=g.members[1-i],range=arenaWeapons[p.weapon].range;
  const distance=Math.abs(q.x-p.x);
  const send=c=>arenaInput(g,i,c,p.seq+1,g.startedAt+g.totalTicks*ARENA.step);
  if(winding(g,q)&&g.elapsed-q.attackAt<arenaWeapons[q.weapon].windup&&distance<2.2&&p.stamina>25&&g.playTicks%36===0){
    send('move-stop');send('block');
  }else{
    send('block-off');send(distance>range*.85?q.x>p.x?'right':'left':'move-stop');
    if(distance<range&&g.elapsed-p.attackAt>=arenaWeapons[p.weapon].cooldown+220)send('attack');
  }
}
