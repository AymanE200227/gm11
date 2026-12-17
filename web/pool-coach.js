import {projectPoint,trace} from './pool-controls.js';
const $=id=>document.getElementById(id);
const coach=document.querySelector('.coach'),stage=$('stage');
let timer,hide,last='',lastAt=-Infinity,unread=0,roomUnread=0;
const shown=new Set();
export function badge(count=roomUnread){
  roomUnread=count;
  $('badge').textContent=String(unread+roomUnread);
  $('badge').hidden=unread+roomUnread===0;
  $('chat').textContent='دردشة الطبلة'+(count?' · '+count:'');
}
export function readTips(){unread=0;badge()}
export function dismiss(){
  clearTimeout(timer);clearTimeout(hide);coach.hidden=true;
}
export function advise(game,angle,tilt,text,key=text){
  const at=performance.now();
  if(!text||shown.has(key)||last===text&&at-lastAt<12000)return;
  shown.add(key);last=text;lastAt=at;
  const li=document.createElement('li');li.textContent=text;
  $('tips').prepend(li);unread++;badge();
  if(!$('veil').hidden||!$('result').hidden)return;
  dismiss();
  const c=game.balls[0],{end,hit}=trace(game.balls,c,angle);
  const box=document.querySelector('.table-frame');
  const screen=p=>{
    const q=projectPoint(p,tilt);
    return {x:box.offsetLeft+q.x*box.offsetWidth,y:box.offsetTop+q.y*box.offsetHeight};
  };
  const cue=screen(c),target=screen(hit||end);
  const extension=hit?screen({x:hit.x+(hit.x-end.x)*200/24,y:hit.y+(hit.y-end.y)*200/24}):target;
  const stick=screen({x:c.x-340*Math.cos(angle),y:c.y-340*Math.sin(angle)});
  const lines=[[stick,cue],[cue,target],[target,extension]];
  const focus=key==='pull'?screen({x:c.x-85*Math.cos(angle),y:c.y-85*Math.sin(angle)}):game.ballInHand?cue:target;
  $('bubble').textContent=text;coach.hidden=false;coach.classList.remove('out');
  const w=coach.offsetWidth,h=coach.offsetHeight,W=stage.clientWidth,H=stage.clientHeight;
  // Stay clear of the whole sight line, including the object-ball projection.
  const margin=Math.max(16,box.offsetWidth*.025);
  let best=null;
  for(const right of [false,true])for(const ratio of [0,.5,1]){
    const x=right?W-w:0,y=ratio*(H-h);
    if(w>W||h>H||lines.some(([a,b])=>{
      for(let i=0;i<=80;i++){
        const u=a.x+(b.x-a.x)*i/80,v=a.y+(b.y-a.y)*i/80;
        if(u>x-margin&&u<x+w+margin&&v>y-margin&&v<y+h+margin)return true;
      }
      return false;
    }))continue;
    const hand=coach.querySelector('img').offsetWidth;
    const dx=right?W-hand-focus.x:focus.x-hand,dy=focus.y-y-h*.33;
    const cost=Math.abs(dy)+Math.abs(dx)*.26+(dx<0?W:0);
    if(!best||cost<best.cost)best={x,y,right,cost,dy,dx};
  }
  if(!best){dismiss();return}
  coach.classList.toggle('right',best.right);
  coach.style.left=best.x+'px';coach.style.top=best.y+'px';
  coach.style.setProperty('--point',Math.max(-14,Math.min(14,Math.atan2(best.dy,Math.max(1,best.dx))*180/Math.PI))+'deg');
  timer=setTimeout(()=>{coach.classList.add('out');hide=setTimeout(dismiss,245)},2220);
}
addEventListener('resize',dismiss);
