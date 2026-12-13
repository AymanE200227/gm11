import {TABLE,POCKETS,createPool,remaining,blackReady,placeCue,shoot,advancePool,nextFrame,botShot,drainEvents} from './pool-engine.js';
import {paintTable,drawBalls,drawCue,targetLine,sinkBall} from './pool-art.js';
import {drills,drillTable,passedDrill} from './pool-lessons.js';
const $=id=>document.getElementById(id);
const canvas=$('table'),ctx=canvas.getContext('2d');
const {w:W,h:H,r:R,pocket:P,baulk:BAULK,hz:HZ}=TABLE;
const dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));
const width=1100,height=600,pad=50;
let angled=matchMedia('(orientation:landscape) and (min-width:1000px)').matches;
$('view').setAttribute('aria-pressed',String(angled));
if(angled)$('view').textContent='منظور علوي';
// CSS projects both layers together. The hit test inverts the same transform.
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const frameBox=canvas.parentElement;
function project(){
  const k=.26/Math.max(1,canvas.clientHeight);
  for(const layer of [canvas,backdrop])layer.style.transform=angled?
    'matrix3d(.86,0,0,0,0,.79,0,'+(-k)+',0,0,1,0,0,0,0,1)':'none';
}
canvas.width=width*dpr;canvas.height=height*dpr;
ctx.setTransform(dpr,0,0,dpr,0,0);
const backdrop=document.createElement('canvas');backdrop.width=canvas.width;backdrop.height=canvas.height;
const bg=backdrop.getContext('2d');bg.setTransform(dpr,0,0,dpr,0,0);
let game,mode='bot',angle=0,power=.75,placing=true,frame=0,botTimer=0,lastTime=0,acc=0,session=0,audio=null,sound=false;
const recent={};
let volume=.45;
try{volume=Math.max(0,Math.min(1,Number(localStorage.getItem('game11-volume')??volume)))}catch{}
let impact=null;
const sinking=[];
const botsAllowed=new URLSearchParams(location.search).get('bots')!=='0';
if(!botsAllowed){$('mode').value='local';$('mode').options[0].disabled=true;}
const online=parent!==window&&new URLSearchParams(location.search).has('online');
let snapshot=null,pending=false;
const names=()=>snapshot?snapshot.names:mode==='bot'?['نتا','الروبو']:['اللاعب 1','اللاعب 2'];
const labels={break:'الكاسة',pot:'دخلتي كورة · كمل',pass:'تبدلات النوبة',foul:'فوط · تبدلات النوبة',scratch:'البيضا دخلات · من ورا الخط','second-visit':'باقي نوبة وحدة','black-break':'الكحلة فالكاسة · نعاودو','black-win':'الكحلة دخلات بالقانون','black-loss':'الكحلة دخلات بالفوط'};
const colorNames={red:'الحمر',yellow:'الصفر'};
let retry=null,pull=0,drag=null,lesson=null,practice=null;
const cueChannel=$('pull'),tip=$('tip');
const ruleNames={direct:'ديريكت',indirect:'أندريكت','7-8':'7-8'};
Object.assign(labels,{timeout:'سالا الوقت · فوط',choose:'اختار اللون ديالك'});
const isHuman=()=>game.phase==='aim'&&(lesson?game.strokes===0:online?(!pending&&snapshot?.seat===game.turn):(mode==='local'||game.turn===0));
function setText(el,value){if(el.textContent!==value)el.textContent=value;}
function circle(c,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);}
function tableBackdrop(){
  paintTable(bg);
  backdrop.id='rails';
  backdrop.setAttribute('aria-hidden','true');
  frameBox.prepend(backdrop);
  new ResizeObserver(project).observe(canvas);
  project();
}
function guide(c){
  const x=c.x,y=c.y,ux=Math.cos(angle),uy=Math.sin(angle);
  let distance=Math.min(ux>0?(W-R-x)/ux:ux<0?(R-x)/ux:Infinity,uy>0?(H-R-y)/uy:uy<0?(R-y)/uy:Infinity),hit=null;
  for(const b of game.balls){
    if(!b.active||b.id==='cue')continue;
    const dx=b.x-x,dy=b.y-y,t=dx*ux+dy*uy;
    const perp=dx*dx+dy*dy-t*t;if(t<=0||perp>4*R*R)continue;
    const d=t-Math.sqrt(Math.max(0,4*R*R-perp));if(d>=0&&d<distance){distance=d;hit=b;}
  }
  if(!Number.isFinite(distance))return;
  ctx.save();ctx.strokeStyle='#fff5ceaa';ctx.lineWidth=2;ctx.setLineDash([7,7]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+ux*distance,y+uy*distance);ctx.stroke();ctx.setLineDash([]);
  if(hit){circle(ctx,x+ux*distance,y+uy*distance,R);ctx.strokeStyle='#fff9dd';ctx.lineWidth=1.5;ctx.stroke();}
  if(hit)targetLine(ctx,hit,x+ux*distance,y+uy*distance);
  drawCue(ctx,x,y,angle,pull*95);
  ctx.restore();
}
function draw(){
  ctx.clearRect(0,0,width,height);
  ctx.save();ctx.translate(pad,pad);
  const cue=game.balls[0];
  if(isHuman()&&game.ballInHand&&placing){
    ctx.save();ctx.fillStyle='#f6e3a01b';ctx.fillRect(0,0,BAULK,H);ctx.restore();
  }
  if(isHuman()&&cue.active&&!placing)guide(cue);
  if(game.ballInHand){
    ctx.strokeStyle='#ffe9a875';ctx.lineWidth=1.5;ctx.setLineDash([8,8]);
    ctx.beginPath();ctx.moveTo(BAULK,0);ctx.lineTo(BAULK,H);ctx.stroke();ctx.setLineDash([]);
  }
  if(lesson||(blackReady(game)&&game.rule==='7-8')){
    const target=POCKETS[lesson?.pocket??game.lastPocket[game.turn]];
    if(target){circle(ctx,target.x,target.y,P+4);ctx.strokeStyle='#ffef65';ctx.lineWidth=4;ctx.stroke()}
  }
  drawBalls(ctx,game.balls,angled);
  const now=performance.now();
  if(impact){
    const t=(now-impact.start)/130;
    if(t>=1)impact=null;
    else{
      ctx.globalAlpha=1-t*t;
      drawCue(ctx,impact.x,impact.y,impact.angle,t<.24?impact.pull*(1-t/.24):-10+40*t);
      ctx.globalAlpha=1;
    }
  }
  for(let i=sinking.length-1;i>=0;i--){
    const e=sinking[i],t=(now-e.start)/205;
    if(t>=1)sinking.splice(i,1);else sinkBall(ctx,e,POCKETS[e.pocket],t);
  }
  ctx.restore();
}
function refresh(){
  const players=names(),human=isHuman(),rolling=game.phase==='rolling';
  for(let i=0;i<2;i++){
    const p=$('player'+i),group=game.groups[i],count=group?remaining(game,group):null;
    p.classList.toggle('active',game.turn===i&&!['frame-end','match-end'].includes(game.phase));
    p.dataset.color=group?(count===0?'black':group):'open';
    let strip=p.querySelector('.rack');
    if(!strip){
      strip=document.createElement('div');strip.className='rack';
      strip.setAttribute('aria-hidden','true');
      for(let j=0;j<7;j++)strip.append(document.createElement('i'));
      $('group'+i).after(strip);
    }
    const hue=group||(i?'yellow':'red');
    for(let j=0;j<7;j++)strip.children[j].className=j<remaining(game,hue)?hue:count===0&&!j?'black':'';
    setText($('name'+i),players[i]);setText($('score'+i),String(game.scores[i]));
    setText($('group'+i),group?count===0?'على الكحلة':colorNames[group]+' · '+count:'الطبلة مفتوحة');
  }
  setText($('match'),ruleNames[game.rule]);
  setText($('pull-value'),Math.round(power*100)+'%');
  cueChannel.disabled=!human||placing;
  $('retry').disabled=!retry||rolling;
  for(const id of ['side','follow','centre'])$(id).disabled=!human;
  let status=labels[game.notice]||'الطبلة مفتوحة',instruction='';
  if(rolling){status='الكرات كيتحركو';instruction='تسنى حتى يوقفو كاملين.';}
  else if(game.phase==='match-end'){status=players[game.matchWinner]+' ربح الماتش!';instruction=labels[game.notice]+' · تقدر تبدا ماتش جديد.';}
  else if(game.phase==='frame-end'){status=players[game.frameWinner]+' ربح الجولة';instruction=labels[game.notice]+' · الرابح كيبدا الكاسة الجاية.';}
  else if(online&&!human){status=pending?'كنسجلو الضربة…':'النوبة ديال '+players[game.turn];instruction=ruleNames[game.rule];}
  else if(!human){status='النوبة ديال الروبو';instruction='الروبو كيقلب على الضربة.';}
  else {
    status=players[game.turn]+' · '+status;
    if(game.choice)instruction='أول لون كتمسّو هو ديالك. '+colorNames[game.choice]+' كوب، واللون الآخر جوج.';
    else if(game.ballInHand&&placing)instruction='حط البيضا باللمس ورا الخط، ومن بعد ضغط على نيشان.';
    else if(game.freeShot)instruction='عندك جوج نوبات · الضربة الأولى حرة.';
    else if(blackReady(game))instruction=game.rule==='direct'?'بقات الكحلة · أي جيب.':game.rule==='indirect'?'البيضا تضرب الباندة قبل الكحلة، ولا الكحلة تضرب الباندة.':'الكحلة فنفس جيب آخر كورة من لونك.';
    else instruction='نيشن باللمس ولا السلايدر، اختار القوة وضرب.';
  }
  if(online&&human)status='نوبتك · '+(labels[game.notice]||'نيشن');
  if(lesson){
    const n=drills.indexOf(lesson);
    setText($('name0'),'بلال · '+lesson.title);
    setText($('group0'),'النيشان المقترح '+lesson.angle+'° · القوة 80%');
    setText($('match'),(n+1)+' / '+drills.length);
    if(!rolling){
      status=human?'جرّب بيدك':passedDrill(game,lesson)?'برافو عليك!':'قريبة! عاود جرّب';
      instruction=human?lesson.hint:passedDrill(game,lesson)?'دخلتي الكورة فالجيب المضوّي.':lesson.hint;
    }
  }
  const changed=$('status').textContent!==status;
  setText($('status'),status);setText($('instruction'),instruction);
  if(changed){
    const coach=$('status').closest('.coach');
    coach.dataset.mood=rolling?'watch':game.phase==='match-end'||game.phase==='frame-end'?'celebrate':game.notice==='foul'||game.notice==='scratch'?'warn':'guide';
  }
  $('aim').disabled=!human||placing;$('power').disabled=!human;$('shoot').disabled=!human||placing||!game.balls[0].active;
  $('placement').disabled=!human||!game.ballInHand;$('placement').setAttribute('aria-pressed',String(placing&&human));
  setText($('placement'),placing?'نأكد البيضا · نيشان':'نحط البيضا');
  $('next').hidden=!lesson&&game.phase!=='frame-end';
  if(lesson)setText($('next'),passedDrill(game,lesson)&&lesson!==drills.at(-1)?'الدرس الموالي':'نرجع للماتش');
  $('shoot').hidden=!!lesson&&!human;
  $('placement').hidden=!!lesson;
  $('level').disabled=$('mode').value!=='bot';
  setText($('angle-value'),Number((angle*180/Math.PI).toFixed(2))+'°');setText($('power-value'),Math.round(power*100)+'%');
}
function updateAngle(a){angle=Math.atan2(Math.sin(a),Math.cos(a));$('aim').value=String(angle*180/Math.PI);refresh();draw();}
function feedback(){
  const events=drainEvents(game);
  if(!reduce.matches){
    for(const e of events){
      const start=performance.now();
      if(e.type==='pocket')sinking.push({...e,start});
      if(e.type==='strike'){
        const {x,y,vx,vy}=game.balls[0];
        impact={x,y,angle:Math.atan2(vy,vx),pull:e.force*55,start};
      }
    }
  }
  if(!sound||!audio||!volume||audio.state!=='running'||document.hidden)return;
  const strongest={};for(const e of events)if(!strongest[e.type]||strongest[e.type].force<e.force)strongest[e.type]=e;
  for(const e of Object.values(strongest)){
    const t=audio.currentTime;if(t-(recent[e.type]??-1)<.045)continue;recent[e.type]=t;
    const osc=audio.createOscillator(),gain=audio.createGain();
    const freq={strike:160,contact:520,rail:210,pocket:95,frame:660}[e.type]||220;
    osc.type=e.type==='contact'?'triangle':'sine';osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*.55,t+.09);
    const amplitude=volume*Math.max(.008,Math.min(.18,e.force*.16));
    gain.gain.setValueAtTime(amplitude,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.11);
    osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.12);
    const click=audio.createOscillator(),envelope=audio.createGain();
    click.frequency.value=({contact:2350,strike:1210,rail:680,pocket:390,frame:990})[e.type]||880;
    const at=e.type==='pocket'?t+.05:t;
    envelope.gain.setValueAtTime(amplitude*.52,at);envelope.gain.exponentialRampToValueAtTime(.0001,at+.022);
    click.connect(envelope);envelope.connect(audio.destination);click.start(at);click.stop(at+.03);
  }
}
let evaluator;
function cancelBot(){
  clearTimeout(botTimer);
  evaluator?.terminate();
  evaluator=null;
}
function scheduleBot(){
  cancelBot();
  if(lesson||document.hidden||mode!=='bot'||game.turn!==1||game.phase!=='aim')return;
  const current=session;
  botTimer=setTimeout(()=>{
    if(current!==session||document.hidden||game.phase!=='aim'||game.turn!==1)return;
    const play=move=>{
      cancelBot();
      if(current!==session||document.hidden||game.phase!=='aim'||game.turn!==1)return;
      if(move&&shoot(game,move.angle,move.power)){placing=false;startRoll();}
      else setText($('instruction'),'ما قدر الروبو يضرب · بدا جولة جديدة.');
    };
    const level=$('level').value;
    if(level!=='strong')return play(botShot(game,level));
    const fallback=()=>play(botShot(game,'normal'));
    try{
      evaluator=new Worker(new URL('./pool-bot.js',import.meta.url),{type:'module'});
      evaluator.onmessage=e=>play(e.data);
      evaluator.onerror=fallback;
      evaluator.postMessage(game);
      botTimer=setTimeout(fallback,3500);
    }catch{fallback()}
  },650);
}
function finishRoll(){
  if(snapshot)game=structuredClone(snapshot.pool);
  placing=game.ballInHand&&isHuman();refresh();draw();scheduleBot();
  if(frame)cancelAnimationFrame(frame);
  // The last ball may sink on the final physics tick.
  function settle(){
    frame=0;
    if(document.hidden||game.phase==='rolling')return;
    draw();
    if(sinking.length||impact)frame=requestAnimationFrame(settle);
  }
  if(sinking.length||impact)frame=requestAnimationFrame(settle);
}
function tick(now){
  frame=0;
  if(document.hidden||game.phase!=='rolling')return;
  if(!lastTime)lastTime=now;
  acc+=Math.min(100,now-lastTime)*HZ/1000;lastTime=now;
  const ticks=Math.floor(acc);if(ticks){acc-=ticks;advancePool(game,ticks);}
  feedback();draw();
  if(game.phase==='rolling')frame=requestAnimationFrame(tick);else finishRoll();
}
function startRoll(){lastTime=0;acc=0;refresh();feedback();draw();cancelAnimationFrame(frame);if(!document.hidden)frame=requestAnimationFrame(tick);}
function centre(){ $('side').value=$('follow').value='0';paintTip(); }
$('centre').onclick=centre;
function fire(){
  if(!isHuman()||placing)return;
  const side=Number($('side').value)/100,follow=Number($('follow').value)/100;
  if(online){
    const {x,y}=game.balls[0],{id,version}=snapshot;
    pending=true;refresh();
    parent.postMessage({type:'pool-shot',id,version,x,y,angle,power,side,follow},location.origin);
  }else{
    const before=structuredClone(game);
    if(shoot(game,angle,power,side,follow)){retry={before,angle,power,side,follow};startRoll()}
  }
  centre();
}
if(online){
  document.querySelector('.pool').classList.add('online');
  $('learn').hidden=$('retry').hidden=$('settings').hidden=true;
  const clock=()=>setText($('time'),snapshot?.deadline?Math.max(0,Math.ceil((snapshot.deadline-Date.now())/1000))+'s':'');
  setInterval(clock,500);
  document.querySelector('.pool-heading small').textContent='GAME11 · أونلاين';
  document.querySelector('.pool-settings').hidden=true;
  addEventListener('message',e=>{
    const m=e.data;
    if(e.origin!==location.origin||e.source!==parent||m?.type!=='pool-state')return;
    if(snapshot&&(snapshot.id!==m.id||m.version<snapshot.version||(!m.retry&&m.version===snapshot.version)))return;
    const previous=snapshot;
    pending=false;snapshot=m;clock();
    cancelAnimationFrame(frame);
    if(previous&&previous.version+1===m.version&&m.stroke){
      game=structuredClone(previous.pool);
      const {x,y,angle:a,power:p,side,follow}=m.stroke;
      if(game.ballInHand)placeCue(game,x,y);
      if(shoot(game,a,p,side,follow)){startRoll();return;}
    }
    finishRoll();
  });
}
function reset(){
  lesson=practice=null;document.querySelector('.pool').classList.remove('learning');
  setText($('next'),'الجولة الموالية');
  sinking.length=0;impact=null;
  retry=null;session++;cancelBot();cancelAnimationFrame(frame);frame=0;
  document.querySelector('.pool-settings').classList.remove('open');
  $('settings').setAttribute('aria-expanded','false');centre();
  mode=online?'online':botsAllowed?$('mode').value:'local';
  game=createPool({rule:$('rule').value,bestOf:Number($('best').value)});
  angle=0;power=.75;$('aim').value='0';$('power').value='75';placing=true;
  refresh();draw();scheduleBot();
}
function tablePoint(e){
  const box=frameBox.getBoundingClientRect();
  const x=(e.clientX-box.left-box.width/2)/canvas.clientWidth;
  const y=(e.clientY-box.top-box.height/2)/canvas.clientHeight;
  const v=angled?y/(.79+.26*y):y;
  return {x:W/2+width*(angled?x*(1-.26*v)/.86:x),y:H/2+height*v};
}
canvas.addEventListener('pointermove',e=>{
  if(!isHuman()||!canvas.hasPointerCapture(e.pointerId))return;
  if(placing){const p=tablePoint(e);if(placeCue(game,p.x,p.y))draw();return;}
  const p=tablePoint(e),c=game.balls[0];
  updateAngle(Math.atan2(p.y-c.y,p.x-c.x));
});
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return;
  if(isHuman())canvas.setPointerCapture(e.pointerId);
  if(!isHuman())return;e.preventDefault();const p=tablePoint(e);
  if(game.ballInHand&&placing){
    if(placeCue(game,p.x,p.y)){draw();return;}
    if(p.x<=BAULK){setText($('instruction'),'اختار بلاصة خاوية ورا الخط.');return;}
    placing=false;
  }
  const c=game.balls[0];if(!c.active)return;updateAngle(Math.atan2(p.y-c.y,p.x-c.x));
});
canvas.addEventListener('keydown',e=>{
  if(!isHuman())return;
  if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(placing){placing=false;refresh();draw();}else fire();}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
    e.preventDefault();
    if(placing){const c=game.balls[0],d=e.shiftKey?12:3;placeCue(game,c.x+(e.code==='ArrowRight'?d:e.code==='ArrowLeft'?-d:0),c.y+(e.code==='ArrowDown'?d:e.code==='ArrowUp'?-d:0));draw();}
    else updateAngle(angle+(e.code==='ArrowLeft'||e.code==='ArrowUp'?-1:1)*(e.shiftKey?2:.25)*Math.PI/180);
  }
});
$('placement').addEventListener('click',()=>{if(isHuman()&&game.ballInHand){placing=!placing;refresh();draw();}});
$('aim').addEventListener('input',()=>updateAngle(Number($('aim').value)*Math.PI/180));
$('power').addEventListener('input',()=>{power=Number($('power').value)/100;refresh();});
$('shoot').addEventListener('click',fire);$('reset').addEventListener('click',reset);
function runLesson(next){
  cancelBot();cancelAnimationFrame(frame);session++;
  sinking.length=0;impact=null;
  lesson=next;
  document.querySelector('.pool').classList.toggle('learning',!!next);
  if(next){
    game=drillTable(next);retry=null;placing=false;power=.8;
    angle=next.angle*Math.PI/180;centre();
  }else{
    ({game,angle,power,retry,placing}=practice);
    $('side').value=practice.side;$('follow').value=practice.follow;paintTip();
    practice=null;scheduleBot();
  }
  $('power').value=power*100;updateAngle(angle);
}
$('learn').onclick=()=>{
  if(online||lesson||game.phase==='rolling')return;
  $('rules').close();
  practice={game,angle,power,placing,retry,side:$('side').value,follow:$('follow').value};
  runLesson(drills[0]);
};
$('next').addEventListener('click',()=>{
  if(lesson)return runLesson(passedDrill(game,lesson)?drills[drills.indexOf(lesson)+1]||null:null);
  if(nextFrame(game)){retry=null;placing=isHuman();angle=0;$('aim').value='0';refresh();draw();scheduleBot();}
});
for(const id of ['mode','rule','best'])$(id).addEventListener('change',()=>{refresh();setText($('instruction'),'الإعداد الجديد كيتطبق ملي تضغط جولة جديدة.');});
$('view').addEventListener('click',()=>{angled=!angled;project();$('view').setAttribute('aria-pressed',String(angled));setText($('view'),angled?'منظور علوي':'منظور 2.5D');draw();});
$('help').onclick=()=>{$('learn').hidden=online||!!lesson||game.phase==='rolling';$('rules').showModal();$('help').setAttribute('aria-expanded','true')};
$('close-rules').onclick=()=>$('rules').close();
$('rules').onclose=()=>$('help').setAttribute('aria-expanded','false');
for(const [id,selector] of [['settings','.pool-settings'],['spin-open','.spin']]){
  $(id).onclick=()=>$(id).setAttribute('aria-expanded',String(document.querySelector(selector).classList.toggle('open')));
}
$('retry').onclick=()=>{
  if(!retry||online||game.phase==='rolling')return;
  sinking.length=0;impact=null;
  session++;cancelBot();
  game=retry.before;angle=retry.angle;power=retry.power;
  $('power').value=power*100;$('side').value=retry.side*100;$('follow').value=retry.follow*100;
  retry=null;placing=false;paintTip();updateAngle(angle);
};
canvas.addEventListener('wheel',e=>{
  if(!isHuman()||placing)return;
  e.preventDefault();updateAngle(angle+Math.sign(e.deltaY)*.002);
},{passive:false});
function paintTip(){
  const c=tip.getContext('2d');c.clearRect(0,0,144,144);
  const fill=c.createRadialGradient(49,29,4,72,72,68);
  fill.addColorStop(0,'white');fill.addColorStop(.68,'#f9eed9');fill.addColorStop(1,'#987052');
  circle(c,72,72,66);c.fillStyle=fill;c.fill();
  circle(c,72+Number($('side').value)*.51,72-Number($('follow').value)*.51,11);c.fillStyle='#c41915';c.fill();
}
function spinAt(e){
  if(!isHuman()||!e.isPrimary)return;
  const b=tip.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=.5-(e.clientY-b.top)/b.height;
  const d=Math.max(.355,Math.hypot(x,y));
  $('side').value=Math.round(x*100/d);$('follow').value=Math.round(y*100/d);paintTip();
}
tip.onpointerdown=e=>{tip.setPointerCapture(e.pointerId);spinAt(e)};
tip.onpointermove=e=>{if(tip.hasPointerCapture(e.pointerId))spinAt(e)};
$('side').oninput=$('follow').oninput=paintTip;
function pullAt(e){
  if(!drag||drag.id!==e.pointerId)return;
  const b=cueChannel.getBoundingClientRect(),horizontal=b.width>b.height;
  const distance=horizontal?e.clientX-drag.x:e.clientY-drag.y;
  const range=Math.max(1,(horizontal?b.width:b.height)-22);
  pull=Math.min(1,Math.max(0,distance/range));
  cueChannel.firstElementChild.style.transform='translate'+(horizontal?'X':'Y')+'('+range*pull+'px)';
  setText($('pull-value'),Math.round(pull*100)+'%');draw();
}
function releasePull(e){
  if(!drag||e&&drag.id!==e.pointerId)return;
  const force=pull;pull=0;drag=null;
  cueChannel.firstElementChild.style.transform='';
  if(e?.type==='pointerup'&&force>=.04&&isHuman()&&!placing){
    power=force;$('power').value=Math.round(power*100);fire();
  }
  refresh();draw();
}
cueChannel.onpointerdown=e=>{
  if(!isHuman()||placing||!e.isPrimary)return;
  cueChannel.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};pullAt(e);
};
cueChannel.onpointermove=pullAt;
cueChannel.onpointerup=cueChannel.onpointercancel=cueChannel.onlostpointercapture=releasePull;
cueChannel.onclick=e=>{if(e.detail===0)fire()};
addEventListener('blur',()=>releasePull());
$('sound').addEventListener('click',async()=>{
  try{
    if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('Audio unavailable');audio=new Audio();}
    if(!sound){await audio.resume();sound=true;}else sound=false;
    $('sound').setAttribute('aria-pressed',String(sound));setText($('sound'),sound?'الصوت شاعل':'الصوت طافي');
  }catch{sound=false;setText($('sound'),'الصوت غير متاح');}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelBot();cancelAnimationFrame(frame);frame=0;lastTime=0;}
  else if(game.phase==='rolling')startRoll();else scheduleBot();
});
addEventListener('pagehide',()=>{cancelBot();cancelAnimationFrame(frame);audio?.close().catch(()=>{});});
tableBackdrop();reset();
if(parent!==window)parent.postMessage({type:'game11-arcade-ready'},location.origin);
