import {TABLE,POCKETS,createPool,remaining,blackReady,placeCue,shoot,advancePool,nextFrame,botShot,drainEvents} from './pool-engine.js';
import {paintTable,drawBalls,drawCue,targetLine,sinkBall} from './pool-art.js';
import {drills,drillTable,passedDrill} from './pool-lessons.js';
import {pointAt,unproject,trace,gesture} from './pool-controls.js';
import {TableSound} from './pool-sound.js';
import {advise,dismiss,badge,readTips} from './pool-coach.js';
const $=id=>document.getElementById(id);
const canvas=$('table'),ctx=canvas.getContext('2d');
const {w:W,h:H,r:R,pocket:P,baulk:BAULK,hz:HZ}=TABLE;
const dpr=Math.min(2,Math.max(1.5,window.devicePixelRatio||1));
const width=1100,height=600,pad=50;
let angled=false;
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
let game,mode='bot',angle=0,power=.75,frame=0,botTimer=0,lastTime=0,acc=0,session=0;
const audio=new TableSound(),sinking=[],flashes=[];
let impact=null,spin={side:0,follow:0},profile=null;
let screenPanel='',returnFocus;
const panelNames={history:'الميساجات · نصائح بلال',spin:'فين تضرب البيضا؟',options:'الطبلة والإعدادات',rules:'قواعد بيار القهوة'};
function panel(id=''){
  cancelDrag();dismiss();
  if(id&&!screenPanel)returnFocus=document.activeElement;
  screenPanel=id;$('veil').hidden=!id;
  $('stage').inert=document.querySelector('header').inert=!!id;
  for(const name of Object.keys(panelNames))$(name).hidden=name!==id;
  if(id==='history')readTips();
  if(id){
    setText($('title'),panelNames[id]);
    document.querySelector('.sheet').scrollTop=0;
    $('close').focus({preventScroll:true});
  }else returnFocus?.focus({preventScroll:true});
}
const botsAllowed=new URLSearchParams(location.search).get('bots')!=='0';
if(!botsAllowed){$('mode').value='local';$('mode').options[0].disabled=true;}
const online=parent!==window&&new URLSearchParams(location.search).has('online');
let snapshot=null,pending=false;
const names=()=>snapshot?snapshot.names:mode==='bot'?[profile?.name||'نتا','الروبو']:[profile?.name||'اللاعب 1','اللاعب 2'];
const labels={break:'الكاسة',pot:'دخلتي كورة · كمل',pass:'تبدلات النوبة',foul:'فوط · تبدلات النوبة',scratch:'البيضا دخلات · من ورا الخط','second-visit':'باقي نوبة وحدة','black-break':'الكحلة فالكاسة · نعاودو','black-win':'الكحلة دخلات بالقانون','black-loss':'الكحلة دخلات بالفوط'};
const colorNames={red:'الحمر',yellow:'الصفر'};
let retry=null,pull=0,drag=null,lesson=null,practice=null;
const tip=$('tip');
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
  new ResizeObserver(()=>{project();draw()}).observe(canvas);
  project();
}
// A small isolated layer lets the wooden handle extend past the rail.
const stick=document.createElement('canvas');
stick.id='wood';stick.width=720;stick.height=68;stick.setAttribute('aria-hidden','true');
const wood=stick.getContext('2d');wood.scale(2,2);drawCue(wood,350,17,0,0);
$('stage').prepend(stick);
function showStick(x,y,a,offset){
  if(angled){drawCue(ctx,x,y,a,offset);return}
  const scale=frameBox.clientWidth/width;
  stick.style.transform='translate('+(frameBox.offsetLeft+scale*(x+pad))+'px,'+(frameBox.offsetTop+scale*(y+pad))+'px) rotate('+a+'rad) scale('+scale+') translate('+(-350-offset)+'px,-17px)';
  stick.hidden=false;
}
function guide(c){
  const {end,hit}=trace(game.balls,c,angle);
  ctx.save();ctx.strokeStyle='#fffae7dc';ctx.lineWidth=2;ctx.setLineDash([8,7]);
  ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(end.x,end.y);ctx.stroke();ctx.setLineDash([]);
  circle(ctx,end.x,end.y,R);ctx.strokeStyle='#fff9dd';ctx.lineWidth=1.8;ctx.stroke();
  if(hit)targetLine(ctx,hit,end.x,end.y,game.balls);
  stick.style.opacity='1';showStick(c.x,c.y,angle,pull*95);
  ctx.restore();
}
function draw(){
  stick.hidden=true;ctx.clearRect(0,0,width,height);
  ctx.save();ctx.translate(pad,pad);
  const cue=game.balls[0];
  if(isHuman()&&game.ballInHand){
    ctx.save();ctx.fillStyle='#f6e3a01b';ctx.fillRect(0,0,BAULK,H);ctx.restore();
  }
  if(isHuman()&&cue.active&&drag?.kind!=='place')guide(cue);
  if(game.ballInHand){
    ctx.strokeStyle='#ffe9a875';ctx.lineWidth=1.5;ctx.setLineDash([8,8]);
    ctx.beginPath();ctx.moveTo(BAULK,0);ctx.lineTo(BAULK,H);ctx.stroke();ctx.setLineDash([]);
  }
  if(lesson||(blackReady(game)&&game.rule==='7-8')){
    const target=POCKETS[lesson?.pocket??game.lastPocket[game.turn]];
    if(target){circle(ctx,target.x,target.y,P+4);ctx.strokeStyle='#ffef65';ctx.lineWidth=4;ctx.stroke()}
  }
  drawBalls(ctx,game.balls,angled,!reduce.matches);
  const now=performance.now();
  for(let i=flashes.length-1;i>=0;i--){
    const e=flashes[i],t=(now-e.start)/110;
    if(t>=1){flashes.splice(i,1);continue}
    ctx.save();ctx.globalAlpha=e.force*(1-t);
    circle(ctx,e.x,e.y,3+12*t);ctx.strokeStyle=e.type==='rail'?'#74ffd7':'#fff1b3';ctx.lineWidth=2;ctx.stroke();ctx.restore();
  }
  if(impact){
    const t=(now-impact.start)/130;
    if(t>=1)impact=null;
    else{
      ctx.globalAlpha=1-t*t;
      stick.style.opacity=String(ctx.globalAlpha);
      showStick(impact.x,impact.y,impact.angle,t<.24?impact.pull*(1-t/.24):-10+40*t);
      ctx.globalAlpha=1;
    }
  }
  for(let i=sinking.length-1;i>=0;i--){
    const e=sinking[i],t=(now-e.start)/205;
    if(t>=1)sinking.splice(i,1);else sinkBall(ctx,e,POCKETS[e.pocket],t);
  }
  ctx.restore();
}
const portraits={Crown:'0 0',Shield:'100% 0',Sparkles:'50% 0',Flame:'0 100%',Star:'50% 100%',UserRound:'100% 100%'};
function avatar(i,user){
  const el=$('face'+i);
  const photo=user?.portrait==='avatar-blacian'?'/images/blacian-portrait.png':
    user?.portrait?null:/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(user?.photo)?user.photo:null;
  const icon=({'avatar-silver-gem':'Star','avatar-fez':'Shield'})[user?.portrait]||user?.icon;
  const bot=!online&&i===1&&mode==='bot';
  if(i===1)$('robot').toggleAttribute('hidden',!bot);
  const style=bot?'radial-gradient(ellipse at bottom,#6f44a0,#171535)':
    photo?'#092e29 url("'+photo+'") center/cover':'#102e2f url("/images/portraits.png") '+(portraits[icon]||(!i?'0 100%':'50% 0'))+'/300% 200%';
  el.style.background=style;
}
function celebrate(el){
  if(!reduce.matches)el.animate([{color:'#fff',transform:'scale(1.6)'},{transform:'scale(1)'}],{duration:490});
}
function refresh(){
  const players=names(),human=isHuman(),rolling=game.phase==='rolling';
  canvas.setAttribute('aria-label','طبلة البيار بستة جيوب · '+(human?'نيشن بالعصا وجرّها للور':'تسنى النوبة'));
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
    const hue=group||(i?'yellow':'red'),left=remaining(game,hue);
    for(let j=0;j<7;j++){
      const slot=strip.children[j],color=j<left?hue:count===0&&!j&&remaining(game,'black')?'black':'';
      if(slot.className!==color){slot.className=color;celebrate(slot)}
    }
    avatar(i,snapshot?.profiles?.[i]||(!i&&profile));
    if($('score'+i).textContent!==String(game.scores[i]))celebrate($('score'+i));
    setText($('name'+i),players[i]);setText($('score'+i),String(game.scores[i]));
    setText($('group'+i),group?count===0?'على الكحلة':colorNames[group]+' · '+count:'الطبلة مفتوحة');
  }
  const ended=game.phase==='frame-end'||game.phase==='match-end';
  const winner=game.matchWinner??game.frameWinner;
  const finishedDrill=lesson&&game.strokes>0&&!rolling;
  $('result').hidden=!finishedDrill&&(!ended||!!lesson);
  $('next').hidden=!finishedDrill&&!ended;
  $('retry').hidden=!finishedDrill;
  $('undo').disabled=!retry||rolling;
  $('undo').hidden=online||!!lesson;
  $('learn').hidden=online||rolling;
  setText($('learn'),lesson?'نرجع للماتش':'نتدرّب مع بلال · 3 ضربات');
  $('level').disabled=$('mode').value!=='bot';
  $('spin-open').disabled=!human;
  $('chat').hidden=!online;
  canvas.dataset.human=String(human);
  canvas.dataset.phase=game.phase;
  canvas.dataset.angle=String(angle*180/Math.PI);
  canvas.dataset.strokes=String(game.strokes);
  canvas.dataset.cue=game.balls[0].x+','+game.balls[0].y;
  const round=game.scores[0]+game.scores[1]+Number(!ended);
  setText($('match'),lesson?'بلال':ruleNames[game.rule]);
  setText($('round'),lesson?(drills.indexOf(lesson)+1)+'/'+drills.length:round+'/'+game.bestOf);
  const own=game.groups[game.turn];
  let status=human?(mode==='local'?players[game.turn]:'نوبتك'):'النوبة ديال '+players[game.turn];
  let instruction='نيشن فوق الطبلة، جر العصا للور وطلقها.';
  if(rolling)status='الكرات كيتحركو';
  else if(pending)status='كنسجلو الضربة…';
  else if(online&&!snapshot)status='كنفتحو الطبلة…';
  else if(ended){
    status=players[winner]+(game.phase==='match-end'?' ربح الماتش!':' ربح الجولة');
    setText($('outcome'),status);
    setText($('final-score'),game.scores.join('  –  '));
    setText($('reason'),labels[game.notice]);
    $('result').dataset.loss=String(mode!=='local'&&winner!==(snapshot?.seat??0));
    setText($('next'),game.phase==='frame-end'?'الجولة الموالية':online?'نرجع للمة':'ماتش جديد');
  }else if(human){
    let key='pull',tip='جر العصا للور وطلقها';
    if(lesson){
      key=lesson.title;tip=lesson.hint;
      status=lesson.title+' · \u2066'+lesson.angle+'° · 80%\u2069';
    }else if(game.choice){
      key='choice';tip='أول لون كتمسّو هو ديالك. '+colorNames[game.choice]+' كوب، والآخر جوج.';
      status+=' · اختار اللون';
    }else if(game.ballInHand&&!game.breakShot){
      key='scratch';tip='جر البيضا لشي بلاصة خاوية ورا الخط';
      status+=' · حط البيضا'+(game.visits===2?' · جوج نوبات':'');
    }else if(blackReady(game)){
      key=game.rule;tip=game.rule==='direct'?'دخل الكحلة فأي جيب':game.rule==='indirect'?'خاص البيضا تضرب الباندة قبل الكحلة ولا الكحلة تضرب الباندة':'دخل الكحلة فنفس جيب آخر كورة';
      status+=' · الكحلة · '+ruleNames[game.rule];
    }else if(game.visits===2){
      key='two';tip='عندك جوج نوبات';status+=' · جوج نوبات';
    }else if(game.notice==='pot'){
      key='pot';tip='برافو عليك!';status+=' · '+labels.pot;
    }else if(own){
      status+=' · '+colorNames[own]+(game.notice==='second-visit'?' · آخر نوبة':'');
      key='black';tip='خاصك تسالي اللون ديالك قبل الكحلة';
    }else if(!game.breakShot){
      key='aim';tip='نيشن مزيان قبل ما تضرب';status+=' · الطبلة مفتوحة';
    }else status+=' · الكاسة';
    instruction=tip;
    if(!drag)advise(game,angle,angled,tip,key);
  }
  if(finishedDrill){
    const ok=passedDrill(game,lesson);
    status=ok?'برافو عليك!':'قريبة! عاود جرّب';
    $('result').dataset.loss=String(!ok);
    setText($('outcome'),status);setText($('final-score'),'');setText($('reason'),lesson.hint);
    setText($('next'),ok&&lesson!==drills.at(-1)?'الدرس الموالي':'نرجع للماتش');
  }
  setText($('status'),status);setText($('instruction'),instruction);
}
function updateAngle(a){angle=Math.atan2(Math.sin(a),Math.cos(a));canvas.dataset.angle=String(angle*180/Math.PI);draw();}
function feedback(){
  const events=drainEvents(game);
  for(const e of events)if(!reduce.matches){
    const start=performance.now();
    if(e.type==='pocket')sinking.push({...e,start});
    if(e.type==='strike'){
      const {x,y,vx,vy}=game.balls[0];
      impact={x,y,angle:Math.atan2(vy,vx),pull:e.force*95,start};
    }
    if((e.type==='rail'||e.type==='contact')&&e.force>.16)flashes.push({...e,start});
  }
  audio.play(events,reduce.matches?0:.031);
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
      if(move&&shoot(game,move.angle,move.power)){startRoll();}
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
  refresh();draw();scheduleBot();
  if(frame)cancelAnimationFrame(frame);
  // The last ball may sink on the final physics tick.
  function settle(){
    frame=0;
    if(document.hidden||game.phase==='rolling')return;
    draw();
    if(sinking.length||flashes.length||impact)frame=requestAnimationFrame(settle);
  }
  if(sinking.length||flashes.length||impact)frame=requestAnimationFrame(settle);
}
function tick(now){
  frame=0;
  if(document.hidden||game.phase!=='rolling')return;
  // Hold the local replay only until cue contact. No simulation state is changed.
  if(impact&&now-impact.start<31){draw();frame=requestAnimationFrame(tick);return}
  if(!lastTime)lastTime=now;
  acc+=Math.min(100,now-lastTime)*HZ/1000;lastTime=now;
  const ticks=Math.floor(acc);if(ticks){acc-=ticks;advancePool(game,ticks);}
  feedback();draw();
  if(game.phase==='rolling')frame=requestAnimationFrame(tick);else finishRoll();
}
function startRoll(){dismiss();lastTime=0;acc=0;refresh();feedback();draw();cancelAnimationFrame(frame);if(!document.hidden)frame=requestAnimationFrame(tick);}
function centre(){spin={side:0,follow:0};paintTip()}
$('centre').onclick=centre;
function fire(){
  if(!isHuman()||!game.balls[0].active)return;
  const {side,follow}=spin;dismiss();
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

  const clock=()=>setText($('time'),snapshot?.deadline?Math.max(0,Math.ceil((snapshot.deadline-Date.now())/1000))+'s':'');
  setInterval(clock,500);

  document.querySelector('.pool-settings').hidden=true;
  addEventListener('message',e=>{
    const m=e.data;
    if(e.origin!==location.origin||e.source!==parent||m?.type!=='pool-state')return;
    if(snapshot&&(snapshot.id!==m.id||m.version<snapshot.version||(!m.retry&&m.version===snapshot.version)))return;
    cancelDrag();dismiss();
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
  dismiss();cancelDrag();centre();flashes.length=0;
  mode=online?'online':botsAllowed?$('mode').value:'local';
  game=createPool({rule:$('rule').value,bestOf:Number($('best').value)});
  angle=0;power=.75;
  refresh();draw();scheduleBot();
}
const post=type=>parent.postMessage({type,id:snapshot?.id},location.origin);
addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||parent===window)return;
  const m=e.data;
  if(m?.type==='pool-back'){
    if(screenPanel)panel();else if(drag)cancelDrag();else $('exit').click();
    return;
  }
  if(!online&&m?.type==='pool-profile'){profile=m.player;refresh()}
  if(online&&m?.type==='pool-comms'&&(!snapshot||m.id===snapshot.id)){
    badge(m.unread);
    $('voice').disabled=!m.canCall&&!m.connected;
    $('voice').classList.toggle('live',m.connected);
    $('voice').title=m.connected?'نسالي المكالمة':m.voiceStatus||'مكالمة بالصوت';
    $('voice').setAttribute('aria-label',$('voice').title);
    $('video').disabled=!m.canCall;
    $('listen').hidden=$('mute').hidden=!m.connected;setText($('mute'),m.muted?'نشعل الميكرو':'نكتم الميكرو');
    setText($('voice-status'),m.voiceStatus||(!m.canCall?'المكالمات ما متاحاش دابا':''));
  }
});
$('exit').onclick=()=>{if(parent!==window)post('pool-exit');else location.assign('/')};
for(const action of ['chat','voice','video','mute','listen']){
  $(action).onclick=()=>{if(online&&snapshot){if(action==='chat')panel();post('pool-'+action)}};
}
if(!online){
  $('voice').title=$('video').title='المكالمات غير فالطبلة أونلاين';
  setText($('voice-status'),'الدردشة والمكالمات غير فالطبلة أونلاين');
}
for(const [id,target] of Object.entries({settings:'options',help:'rules',messages:'history','spin-open':'spin',close:'','spin-done':''})){
  $(id).onclick=()=>panel(target);
}
$('veil').onclick=e=>{if(e.target===$('veil'))panel()};
$('reset').onclick=()=>{if(!online){panel();reset()}};
$('mode').onchange=()=>$('level').disabled=$('mode').value!=='bot';
$('view').onclick=()=>{
  angled=!angled;project();$('view').setAttribute('aria-pressed',String(angled));
  setText($('view'),angled?'منظور علوي':'منظور 2.5D');draw();
};
function tablePoint(e){return unproject(pointAt(e,frameBox),angled)}
function cancelDrag(){
  if(!drag)return;
  if(drag.kind==='place')Object.assign(game.balls[0],drag.before);
if(drag.kind==='aim')updateAngle(drag.angle); // A cancelled gesture cannot change the next shot.
  drag=null;pull=0;delete canvas.dataset.drag;$('meter').hidden=true;draw();
}
function motion(e){
  if(!drag||drag.id!==e.pointerId||!isHuman())return;
  const p=tablePoint(e),c=game.balls[0];
  if(drag.kind==='place'){
    if(placeCue(game,p.x,p.y))draw();
  }else if(drag.kind==='aim'){
    if(Math.hypot(p.y-c.y,p.x-c.x)>R)updateAngle(Math.atan2(p.y-c.y,p.x-c.x));
  }else{
    const dx=drag.x-p.x,dy=drag.y-p.y;
    const along=dx*Math.cos(angle)+dy*Math.sin(angle);
    pull=Math.max(0,Math.min(1,along/drag.range));
    const percent=Math.round(pull*100)+'%';
    $('meter').hidden=pull===0;
    $('meter').style.setProperty('--force',percent);setText($('pull-value'),percent);draw();
  }
}
$('stage').onpointerdown=e=>{
  if(e.target!==canvas&&e.target!==$('stage')&&e.target!==frameBox)return;
  if(game.phase!=='aim')return;
  if(!isHuman()||!e.isPrimary||e.button!==0||drag||screenPanel)return;
  e.preventDefault();dismiss();canvas.focus({preventScroll:true});
  const p=tablePoint(e),c=game.balls[0],tolerance=Math.max(22,16*width/canvas.clientWidth);
  const kind=gesture(p,c,angle,game.ballInHand,tolerance);
  // A short exposed handle still reaches full strength before the screen edge.
  const ux=Math.cos(angle),uy=Math.sin(angle);
  const extra=Math.max(0,($('stage').clientWidth/frameBox.clientWidth-1)*width/2);
  const space=Math.min(ux>0?(p.x+pad+extra)/ux:(W+pad+extra-p.x)/-ux,uy===0?Infinity:uy>0?(p.y+pad)/uy:(H+pad-p.y)/-uy);
  drag={id:e.pointerId,...p,kind,angle,before:{...c},range:Math.max(36,Math.min(130,space*.84))};
  canvas.dataset.drag=kind;canvas.setPointerCapture(e.pointerId);motion(e);
};
canvas.onpointermove=motion;
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  motion(e);
  const force=pull,kind=drag.kind;
  drag=null;delete canvas.dataset.drag;pull=0;$('meter').hidden=true;
  if(force>=.04){power=force;fire()}
  else if(kind==='place')advise(game,angle,angled,'نيشن مزيان قبل ما تضرب','aim');
  refresh();draw();
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)cancelDrag()};
addEventListener('blur',cancelDrag);addEventListener('resize',cancelDrag);
addEventListener('keydown',e=>{
  if(e.code==='Escape'){e.preventDefault();if(screenPanel)panel();else cancelDrag();return}
  if(!isHuman()||drag||screenPanel||e.target.closest('button,select'))return;
  if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!e.repeat)fire()}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
    e.preventDefault();
    if(e.altKey&&game.ballInHand){
      const c=game.balls[0],d=e.shiftKey?12:3;
      placeCue(game,c.x+(e.code==='ArrowRight'?d:e.code==='ArrowLeft'?-d:0),c.y+(e.code==='ArrowDown'?d:e.code==='ArrowUp'?-d:0));draw();
    }else{dismiss();updateAngle(angle+(e.code==='ArrowLeft'||e.code==='ArrowUp'?-1:1)*(e.shiftKey?2:.25)*Math.PI/180)}
  }
});
canvas.addEventListener('wheel',e=>{
  if(!isHuman()||drag||screenPanel)return;
  e.preventDefault();dismiss();updateAngle(angle+Math.sign(e.deltaY)*.002);
},{passive:false});
function runLesson(next){
  cancelBot();cancelAnimationFrame(frame);session++;dismiss();cancelDrag();
  sinking.length=flashes.length=0;impact=null;
  canvas.focus({preventScroll:true});
  lesson=next;
  document.querySelector('.pool-settings').hidden=!!lesson;
  $('undo').hidden=!!lesson;
  if(next){
    game=drillTable(next);retry=null;power=.8;angle=next.angle*Math.PI/180;centre();
  }else{
    ({game,angle,power,retry,spin}=practice);practice=null;paintTip();scheduleBot();
  }
  refresh();draw();
}
$('learn').onclick=()=>{
  if(online||game.phase==='rolling')return;
  panel();if(lesson)return runLesson(null);
  practice={game,angle,power,retry,spin};runLesson(drills[0]);
};
$('next').onclick=()=>{
  if(lesson)return runLesson(passedDrill(game,lesson)?drills[drills.indexOf(lesson)+1]||null:null);
  if(game.phase==='match-end')return online?post('pool-exit'):reset();
  if(nextFrame(game)){retry=null;angle=0;refresh();draw();scheduleBot()}
};
$('retry').onclick=$('undo').onclick=()=>{
  if(!retry||online||game.phase==='rolling')return;
  panel();sinking.length=flashes.length=0;impact=null;
  session++;cancelBot();game=retry.before;angle=retry.angle;power=retry.power;
  spin={side:retry.side,follow:retry.follow};retry=null;paintTip();refresh();draw();
};
function paintTip(){
  const c=tip.getContext('2d');c.clearRect(0,0,144,144);
  const fill=c.createRadialGradient(49,29,4,72,72,68);
  fill.addColorStop(0,'white');fill.addColorStop(.68,'#f9eed9');fill.addColorStop(1,'#987052');
  circle(c,72,72,66);c.fillStyle=fill;c.fill();
  circle(c,72+spin.side*51,72-spin.follow*51,11);c.fillStyle='#c41915';c.fill();
  $('spin-open').style.setProperty('--x',50+spin.side*34+'%');
  $('spin-open').style.setProperty('--y',50-spin.follow*34+'%');
}
function spinAt(e){
  if(!isHuman()||!e.isPrimary)return;
  const p=pointAt(e,tip),x=p.x-.5,y=.5-p.y,d=Math.max(.355,Math.hypot(x,y));
  spin={side:x/d,follow:y/d};paintTip();
}
tip.onpointerdown=e=>{tip.setPointerCapture(e.pointerId);spinAt(e)};
tip.onpointermove=e=>{if(tip.hasPointerCapture(e.pointerId))spinAt(e)};
function soundLabel(){
  $('sound').setAttribute('aria-pressed',String(audio.enabled));
  setText($('sound'),audio.unavailable?'الصوت غير متاح':audio.enabled?'الصوت شاعل':'الصوت طافي');
}
$('sound').onclick=()=>{audio.toggle();soundLabel()};
for(const type of ['pointerdown','keydown'])addEventListener(type,()=>audio.unlock(),true);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){dismiss();cancelDrag();cancelBot();cancelAnimationFrame(frame);frame=0;lastTime=0;audio.ctx?.suspend().catch(()=>{});}
  else {audio.unlock();if(game.phase==='rolling')startRoll();else scheduleBot()}
});
addEventListener('pagehide',e=>{
  cancelBot();cancelAnimationFrame(frame);if(!e.persisted)audio.ctx?.close().catch(()=>{});
  if(parent===window)screen.orientation?.unlock?.();
});
tableBackdrop();reset();soundLabel();
if(parent!==window)parent.postMessage({type:'game11-arcade-ready'},location.origin);
else screen.orientation?.lock?.('landscape-primary').catch(()=>{});
