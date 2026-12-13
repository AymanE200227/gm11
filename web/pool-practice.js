import {TABLE,POCKETS,createPool,remaining,blackReady,placeCue,shoot,advancePool,nextFrame,botShot,drainEvents} from './pool-engine.js';
const $=id=>document.getElementById(id);
const canvas=$('table'),ctx=canvas.getContext('2d');
const {w:W,h:H,r:R,pocket:P,baulk:BAULK,hz:HZ}=TABLE;
const dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));
const width=1100,height=600,pad=50;
let angled=false;
// Affine 2.5D projection, shared by drawing and inverse pointer mapping.
const projection=()=>angled?{scale:.88,vertical:.76,shear:-.12,x:96,y:72}:{scale:1,vertical:1,shear:0,x:0,y:0};
canvas.width=width*dpr;canvas.height=height*dpr;
ctx.setTransform(dpr,0,0,dpr,0,0);
const backdrop=document.createElement('canvas');backdrop.width=canvas.width;backdrop.height=canvas.height;
const bg=backdrop.getContext('2d');bg.setTransform(dpr,0,0,dpr,0,0);
let game,mode='bot',angle=0,power=.75,placing=true,frame=0,botTimer=0,lastTime=0,acc=0,session=0,audio=null,sound=false;
const recent={};
const botsAllowed=new URLSearchParams(location.search).get('bots')!=='0';
if(!botsAllowed){$('mode').value='local';$('mode').options[0].disabled=true;}
const online=parent!==window&&new URLSearchParams(location.search).has('online');
let snapshot=null,pending=false;
const names=()=>snapshot?snapshot.names:mode==='bot'?['نتا','الروبو']:['اللاعب 1','اللاعب 2'];
const labels={break:'الكاسة',pot:'دخلتي كورة · كمل',pass:'تبدلات النوبة',foul:'فوط · تبدلات النوبة',scratch:'البيضا دخلات · من ورا الخط','second-visit':'باقي نوبة وحدة','black-break':'الكحلة فالكاسة · نعاودو','black-win':'الكحلة دخلات بالقانون','black-loss':'الكحلة دخلات بالفوط'};
const colorNames={red:'الحمر',yellow:'الصفر'};
const ballPalettes={white:['#fff','#f2f0e5','#9eada0'],red:['#ffd3bb','#d84a3c','#671a20'],yellow:['#fff8c2','#f6ce50','#907016'],black:['#9a9a94','#292b29','#080b09']};
const isHuman=()=>game.phase==='aim'&&(online?(!pending&&snapshot?.seat===game.turn):(mode==='local'||game.turn===0));
function setText(el,value){if(el.textContent!==value)el.textContent=value;}
function rounded(c,x,y,w,h,r){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);}
function circle(c,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);}
function tableBackdrop(){
  bg.clearRect(0,0,width,height);
  bg.fillStyle='#06140f';bg.fillRect(0,0,width,height);
  bg.save();bg.translate(pad,pad);
  const wood=bg.createLinearGradient(-35,-35,W+35,H+35);wood.addColorStop(0,'#e0ba79');wood.addColorStop(.18,'#83502c');wood.addColorStop(.55,'#4f2c1b');wood.addColorStop(1,'#c38c4c');
  rounded(bg,-37,-37,W+74,H+74,27);bg.fillStyle=wood;bg.fill();bg.strokeStyle='#d7b16e';bg.lineWidth=3;bg.stroke();
  rounded(bg,-24,-24,W+48,H+48,15);bg.fillStyle='#143e2d';bg.fill();bg.strokeStyle='#d1ae6d';bg.lineWidth=1.6;bg.stroke();
  const felt=bg.createLinearGradient(0,0,W,H);felt.addColorStop(0,'#38845b');felt.addColorStop(.55,'#226646');felt.addColorStop(1,'#164b35');bg.fillStyle=felt;bg.fillRect(0,0,W,H);
  bg.strokeStyle='#aac1a36b';bg.lineWidth=1.5;bg.setLineDash([7,9]);bg.beginPath();bg.moveTo(BAULK,0);bg.lineTo(BAULK,H);bg.stroke();bg.setLineDash([]);
  for(const p of POCKETS){circle(bg,p.x,p.y,P+5);bg.fillStyle='#c29b60';bg.fill();circle(bg,p.x,p.y,P);bg.fillStyle='#070e0a';bg.fill();}
  bg.fillStyle='#d8bb80';
  for(let i=1;i<8;i++){if(i!==4)for(const y of [-29,H+29]){bg.save();bg.translate(i*W/8,y);bg.rotate(Math.PI/4);bg.fillRect(-3,-3,6,6);bg.restore();}}
  for(let i=1;i<4;i++)for(const x of [-29,W+29]){bg.save();bg.translate(x,i*H/4);bg.rotate(Math.PI/4);bg.fillRect(-3,-3,6,6);bg.restore();}
  bg.restore();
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
  ctx.lineCap='round';const start=R+10;
  ctx.beginPath();ctx.moveTo(x-ux*start,y-uy*start);ctx.lineTo(x-ux*(start+195),y-uy*(start+195));ctx.lineWidth=7;ctx.strokeStyle='#efdcb0';ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-ux*(start+125),y-uy*(start+125));ctx.lineTo(x-ux*(start+195),y-uy*(start+195));ctx.lineWidth=10;ctx.strokeStyle='#784328';ctx.stroke();
  ctx.restore();
}
function draw(){
  ctx.clearRect(0,0,width,height);
  const p=projection();
  ctx.save();ctx.transform(p.scale,0,p.shear,p.vertical,p.x,p.y);
  if(angled){
    ctx.fillStyle='#422819';rounded(ctx,13,27,1074,567,27);ctx.fill();
    ctx.strokeStyle='#b18950';ctx.lineWidth=3;ctx.stroke();
  }
  ctx.drawImage(backdrop,0,0,width,height);
  ctx.save();ctx.translate(pad,pad);
  const cue=game.balls[0];
  if(isHuman()&&game.ballInHand&&placing){
    ctx.save();ctx.fillStyle='#f6e3a01b';ctx.fillRect(0,0,BAULK,H);ctx.restore();
  }
  if(isHuman()&&cue.active&&!placing)guide(cue);
  for(const b of game.balls){
    if(!b.active)continue;
    circle(ctx,b.x+2,b.y+3,R+.6);ctx.fillStyle='#03150d65';ctx.fill();
    const pal=ballPalettes[b.color],grad=ctx.createRadialGradient(b.x-R*.32,b.y-R*.38,1,b.x,b.y,R*1.15);
    grad.addColorStop(0,pal[0]);grad.addColorStop(.35,pal[1]);grad.addColorStop(1,pal[2]);
    circle(ctx,b.x,b.y,R);ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle='#05181188';ctx.lineWidth=.8;ctx.stroke();
    if(b.color==='black'){circle(ctx,b.x,b.y,5);ctx.fillStyle='#e6e7df';ctx.fill();ctx.fillStyle='#151815';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('8',b.x,b.y+.5);}
  }
  ctx.restore();ctx.restore();
}
function refresh(){
  const players=names(),human=isHuman(),rolling=game.phase==='rolling';
  for(let i=0;i<2;i++){
    const p=$('player'+i),group=game.groups[i],count=group?remaining(game,group):null;
    p.classList.toggle('active',game.turn===i&&!['frame-end','match-end'].includes(game.phase));
    p.dataset.color=group?(count===0?'black':group):'open';
    setText($('name'+i),players[i]);setText($('score'+i),String(game.scores[i]));
    setText($('group'+i),group?count===0?'على الكحلة':colorNames[group]+' · '+count:'الطبلة مفتوحة');
  }
  setText($('match'),online?game.rule:'BO'+game.bestOf);
  for(const id of ['side','follow','centre'])$(id).disabled=!human;
  let status=labels[game.notice]||'الطبلة مفتوحة',instruction='';
  if(rolling){status='الكرات كيتحركو';instruction='تسنى حتى يوقفو كاملين.';}
  else if(game.phase==='match-end'){status=players[game.matchWinner]+' ربح الماتش!';instruction=labels[game.notice]+' · تقدر تبدا ماتش جديد.';}
  else if(game.phase==='frame-end'){status=players[game.frameWinner]+' ربح الجولة';instruction=labels[game.notice]+' · الرابح كيبدا الكاسة الجاية.';}
  else if(online&&!human){status=pending?'كنسجلو الضربة…':'النوبة ديال '+players[game.turn];instruction=game.rule;}
  else if(!human){status='النوبة ديال الروبو';instruction='الروبو كيقلب على الضربة.';}
  else {
    status=players[game.turn]+' · '+status;
    if(game.ballInHand&&placing)instruction='حط البيضا باللمس ورا الخط، ومن بعد ضغط على نيشان.';
    else if(game.freeShot)instruction='عندك جوج نوبات · الضربة الأولى حرة.';
    else if(blackReady(game))instruction=game.rule==='direct'?'بقات الكحلة · أي جيب.':game.rule==='indirect'?'الكحلة خاصها تضرب الباندة قبل الجيب.':'الكحلة فنفس جيب آخر كورة من لونك.';
    else instruction='نيشن باللمس ولا السلايدر، اختار القوة وضرب.';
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
  $('next').hidden=game.phase!=='frame-end';
  $('level').disabled=$('mode').value!=='bot';
  setText($('angle-value'),Math.round(angle*180/Math.PI)+'°');setText($('power-value'),Math.round(power*100)+'%');
}
function updateAngle(a){angle=Math.atan2(Math.sin(a),Math.cos(a));$('aim').value=String(angle*180/Math.PI);refresh();draw();}
function playSound(events){
  if(!sound||!audio||audio.state!=='running'||document.hidden)return;
  const strongest={};for(const e of events)if(!strongest[e.type]||strongest[e.type].force<e.force)strongest[e.type]=e;
  for(const e of Object.values(strongest)){
    const t=audio.currentTime;if(t-(recent[e.type]??-1)<.045)continue;recent[e.type]=t;
    const osc=audio.createOscillator(),gain=audio.createGain();
    const freq={strike:160,contact:520,rail:210,pocket:95,frame:660}[e.type]||220;
    osc.type=e.type==='contact'?'triangle':'sine';osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*.55,t+.09);
    gain.gain.setValueAtTime(Math.max(.003,Math.min(.08,e.force*.07)),t);gain.gain.exponentialRampToValueAtTime(.001,t+.11);
    osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.12);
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
  if(document.hidden||mode!=='bot'||game.turn!==1||game.phase!=='aim')return;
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
function finishRoll(){if(snapshot)game=structuredClone(snapshot.pool);placing=game.ballInHand&&isHuman();refresh();draw();scheduleBot();}
function tick(now){
  frame=0;
  if(document.hidden||game.phase!=='rolling')return;
  if(!lastTime)lastTime=now;
  acc+=Math.min(100,now-lastTime)*HZ/1000;lastTime=now;
  const ticks=Math.floor(acc);if(ticks){acc-=ticks;advancePool(game,ticks);}
  playSound(drainEvents(game));draw();
  if(game.phase==='rolling')frame=requestAnimationFrame(tick);else finishRoll();
}
function startRoll(){lastTime=0;acc=0;refresh();draw();playSound(drainEvents(game));cancelAnimationFrame(frame);if(!document.hidden)frame=requestAnimationFrame(tick);}
function centre(){ $('side').value=$('follow').value='0'; }
$('centre').onclick=centre;
function fire(){
  if(!isHuman()||placing)return;
  const side=Number($('side').value)/100,follow=Number($('follow').value)/100;
  if(online){
    const {x,y}=game.balls[0],{id,version}=snapshot;
    pending=true;refresh();
    parent.postMessage({type:'pool-shot',id,version,x,y,angle,power,side,follow},location.origin);
  }else if(shoot(game,angle,power,side,follow))startRoll();
  centre();
}
if(online){
  document.querySelector('.pool-heading small').textContent='GAME11 · أونلاين';
  document.querySelector('.pool-settings').hidden=true;
  addEventListener('message',e=>{
    const m=e.data;
    if(e.origin!==location.origin||e.source!==parent||m?.type!=='pool-state')return;
    if(snapshot&&(snapshot.id!==m.id||m.version<snapshot.version||(!m.retry&&m.version===snapshot.version)))return;
    const previous=snapshot;
    pending=false;snapshot=m;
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
  session++;cancelBot();cancelAnimationFrame(frame);frame=0;
  centre();
  mode=online?'online':botsAllowed?$('mode').value:'local';
  game=createPool({rule:$('rule').value,bestOf:Number($('best').value)});
  angle=0;power=.75;$('aim').value='0';$('power').value='75';placing=true;
  refresh();draw();scheduleBot();
}
function tablePoint(e){
  const b=canvas.getBoundingClientRect();
  const p=projection(),sy=(e.clientY-b.top)*height/b.height;
  const y=(sy-p.y)/p.vertical;
  return {x:((e.clientX-b.left)*width/b.width-p.x-p.shear*y)/p.scale-pad,y:y-pad};
}
canvas.addEventListener('pointermove',e=>{
  if(!isHuman()||placing||!canvas.hasPointerCapture(e.pointerId))return;
  const p=tablePoint(e),c=game.balls[0];
  updateAngle(Math.atan2(p.y-c.y,p.x-c.x));
});
canvas.addEventListener('pointerdown',e=>{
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
$('next').addEventListener('click',()=>{if(nextFrame(game)){placing=isHuman();angle=0;$('aim').value='0';refresh();draw();scheduleBot();}});
for(const id of ['mode','rule','best'])$(id).addEventListener('change',()=>{refresh();setText($('instruction'),'الإعداد الجديد كيتطبق ملي تضغط جولة جديدة.');});
$('view').addEventListener('click',()=>{angled=!angled;$('view').setAttribute('aria-pressed',String(angled));setText($('view'),angled?'منظور علوي':'منظور 2.5D');draw();});
$('help').addEventListener('click',()=>{$('rules').hidden=!$('rules').hidden;$('help').setAttribute('aria-expanded',String(!$('rules').hidden));});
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
