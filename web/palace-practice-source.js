import {Chess} from 'chess.js';
import {SoundBank} from './sounds.js';
import {chess8,xo4,polygonStyle,pointStyle,palaceStage,parcheesiBases,parcheesiCell,imagePoint,cellAt} from './palace-layout.js';
import {chessPiece,xoPiece,parcheesiPiece} from './palace-pieces.js';
import {xoFourLines as lines4} from './palace-online-modes.js';
import {newParcheesi,validParcheesi,legalTokens,roll,moveToken,tokenCell} from './parcheesi-rules.js';
const modes={chess:'الشطرنج',parcheesi:'البارشيسي',xo:'إكس أو 4 × 4'};
const requested=new URLSearchParams(location.search).get('game'),mode=Object.hasOwn(modes,requested)?requested:'chess';
const key=`game11-palace-${mode}-v1`,app=document.querySelector('#practice');
const sounds=new SoundBank({preload:false});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// The destination cell is clipped to a measured polygon. Fly an inert copy
// across the board so the animation never moves or obstructs a tap target.
function showMove(selector,pitch,origin=null,won=false){
 render();
 if(won)sounds.play('win');else sounds.playClick(pitch);
 if(reduced.matches||document.hidden)return;
 queueMicrotask(()=>{
  const cell=app.querySelector(selector);
  if(!cell)return;
  if(cell.matches('[data-roll]')){
   cell.animate([{rotate:'-5deg'},{rotate:'5deg'},{rotate:'0deg'}],{duration:175,iterations:2});
   return;
  }
  const sprite=cell.querySelector('.palace-sprite');
  if(!sprite)return;
  const end=sprite.getBoundingClientRect();
  const dx=origin?origin.x+origin.width/2-end.x-end.width/2:0;
  const dy=origin?origin.y+origin.height/2-end.y-end.height/2:-end.height*.7;
  const copy=sprite.cloneNode();
  const stage=cell.closest('.palace-stage'),box=stage.getBoundingClientRect();
  Object.assign(copy.style,{position:'absolute',left:end.x-box.x+'px',top:end.y-box.y+'px',width:end.width+'px',height:end.height+'px',zIndex:10});
  stage.append(copy);
  const duration=origin?245:195;
  sprite.animate([{opacity:0},{opacity:0}],{duration});
  const flight=copy.animate([
   {translate:dx+'px '+dy+'px',scale:origin?1:.45,opacity:origin?1:0},
   {translate:dx*.5+'px '+(dy*.5-12)+'px',scale:1.14,opacity:1,offset:.44},
   {translate:'0px 2px',scale:.95,offset:.85},
   {translate:'0px 0px',scale:1}
  ],{duration,easing:'ease-out'});
  flight.onfinish=flight.oncancel=()=>copy.remove();
 });
}
function chessMove(move){
 const start=app.querySelector('[data-square="'+move.from+'"]').getBoundingClientRect();
 const played=chess.move(move);
 selected=null;promotion=null;
 message=chess.isGameOver()?'سالات الجولة':chess.isCheck()?'رد البال للملك!':played.captured?'شدّيتي قطعة':'تحركات القطعة';
 save();showMove('[data-square="'+move.to+'"]',played.captured?225:360,start,chess.isCheckmate());
}
const colors=['الحمر','الزرق','الصفر','الخضر'];
let chess=new Chess(),parcheesi=newParcheesi(),xo={board:Array(16).fill(null),turn:0,winner:null},selected=null,promotion=null,message='',saving=true;
try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(mode==='chess'&&typeof saved?.pgn==='string')chess.loadPgn(saved.pgn);if(mode==='parcheesi'&&validParcheesi(saved))parcheesi=saved;if(mode==='xo'&&Array.isArray(saved?.board)&&saved.board.length===16&&saved.board.every(v=>[null,0,1].includes(v))&&[0,1].includes(saved.turn)&&[null,0,1,'draw'].includes(saved.winner))xo=saved;}catch{message='ما قدرناش نرجعو الحفظ القديم؛ بدينا جولة جديدة';}
function save(){try{localStorage.setItem(key,JSON.stringify(mode==='chess'?{pgn:chess.pgn()}:mode==='parcheesi'?parcheesi:xo));}catch{saving=false;}}
const chessSquare=i=>'abcdefgh'[i%8]+(8-Math.floor(i/8));
function status(){
 if(mode==='chess')return chess.isCheckmate()?'كش مات! ربح '+(chess.turn()==='w'?'الخضر':'الذهبي'):chess.isDraw()?'تعادل':`النوبة ديال ${chess.turn()==='w'?'الذهبي (التحت)':'الخضر (الفوق)'}${chess.isCheck()?' · كش!':''}`;
 if(mode==='xo')return xo.winner==='draw'?'تعادل':xo.winner!==null?`ربح ${xo.winner===0?'X':'O'}!`:`النوبة ديال ${xo.turn===0?'X':'O'}`;
 return parcheesi.winner!==null?`ربح ${colors[parcheesi.winner]}!`:`النوبة ديال ${colors[parcheesi.turn]}${parcheesi.die!==null?' · النرد '+parcheesi.die:''}`;
}
function board(){
 if(mode==='chess'){
  const moves=selected?chess.moves({square:selected,verbose:true}):[];
  return palaceStage('palace-chess-corrected-v2.png',chess8.map((poly,i)=>{const square=chessSquare(i),piece=chess.get(square),target=moves.some(m=>m.to===square);return `<button class="palace-cell ${selected===square?'is-selected':''} ${target?'is-target':''}" data-position="${polygonStyle(poly)}" data-square="${square}" aria-label="${square}${piece?' '+({p:'بيدق',r:'رخ',n:'حصان',b:'فيل',q:'وزير',k:'ملك'}[piece.type])+' '+(piece.color==='w'?'ذهبي':'خضر'):''}" ${chess.isGameOver()?'disabled':''}>${piece?chessPiece(piece.type,piece.color):''}<small class="coordinate">${square}</small></button>`;}).join(''));
 }
 if(mode==='xo')return palaceStage('palace-xo-4x4.png',xo4.map((poly,i)=>`<button class="palace-cell" data-xo="${i}" data-position="${polygonStyle(poly)}" aria-label="الخانة ${i+1}${xo.board[i]===null?'':' '+(xo.board[i]===0?'X':'O')}" ${xo.board[i]!==null||xo.winner!==null?'disabled':''}>${xoPiece(xo.board[i])}</button>`).join(''));
 const legal=legalTokens(parcheesi),entries=[];
 parcheesi.tokens.forEach((tokens,p)=>tokens.forEach((position,t)=>{
  let point=position<0?parcheesiBases[p][t]:position===57?{x:445+p%2*36,y:852+Math.floor(p/2)*32}:parcheesiCell(tokenCell(p,position));
  // Spread stacks within the painted cell, retaining the shared cell center.
  const stack=tokens.map((v,i)=>v===position?i:-1).filter(i=>i>=0);
  if(position>=0&&position<57&&stack.length>1){const j=stack.indexOf(t);point={x:point.x+(j%2-.5)*19,y:point.y+(Math.floor(j/2)-.5)*17};}
  entries.push(`<button class="parcheesi-token token-${p} ${p===parcheesi.turn&&legal.includes(t)?'can-move':''}" data-position="${pointStyle(point,42,44)}" data-token="${t}" data-player="${p}" aria-label="${colors[p]} حجرة ${t+1}${position<0?' فالدار':position===57?' وصلات':''}" ${p!==parcheesi.turn||!legal.includes(t)?'disabled':''}>${parcheesiPiece(p)}</button>`);
 }));
 return palaceStage('palace-parcheesi.png',entries.join(''));
}
function render(){
 app.innerHTML=`<header class="practice-toolbar"><div><small>تدريب مجاني · فنفس الجهاز · بلا كوينز</small><h1>${modes[mode]}</h1></div><button data-audio aria-pressed="${sounds.enabled}">${sounds.enabled?'الصوت شاعل':'الصوت طافي'}</button><button data-rules aria-expanded="false">القواعد</button><button data-reset>جولة جديدة</button></header><section class="practice-status" aria-live="polite"><strong>${status()}</strong><span>${message||(mode==='xo'?(xo.winner!==null?'سالات الجولة':'حط علامتك فخانة خاوية وجمع 4 على خط واحد'):mode==='parcheesi'?parcheesi.last||'رمي النرد باش تبدا':'اختار القطعة ومن بعد الخانة')}</span>${mode==='parcheesi'?`<button class="palace-primary dice-button" data-roll ${parcheesi.die!==null||parcheesi.winner!==null?'disabled':''}>${parcheesi.die??'⚄'} · نرمي النرد</button>`:''}${mode==='chess'?`<button data-undo ${!chess.history().length?'disabled':''}>نرجع حركة</button>`:''}</section>
 <section class="practice-rules" hidden><h2>كيفاش نلعبو؟</h2><p>${mode==='chess'?'جوج فنفس الجهاز. الذهبي كيبدا من التحت، a1 فاليسار. اضغط على الحجرة ومن بعد الهدف، أو جرّها. التبييت والأخذ بالتجاوز والترقية مدعومين. المات والتعادل كيتحسبو تلقائياً.':mode==='xo'?'جوج فنفس الجهاز. جمع 4 ديال X ولا O فالصف، فالعمود ولا فالقطر باش تربح.':'4 ألوان فنفس الجهاز، نرد واحد. خاصك 6 باش تخرج من الدار. الـ6 كتزيدك نوبة؛ ثلاث 6 متتابعة كيدوزو النوبة. شدّ حجرة الخصم فالخانة المشتركة باش ترجعها للدار؛ خانات البداية والخانات الآمنة محمية. خاص العدد بالضبط باش توصل. أول لون يوصل بالحجرات الأربعة كيربح. هادي نسخة لودو للتدريب: بلا حواجز بجوج حجرات وبلا مكافآت 10/20 خطوة.'}</p><p>${saving?'الجولة كتتحفظ غير فهاد الجهاز.':'الحفظ ما متاحش فهاد المتصفح.'} ما كاين لا رهان لا تغيير فالمحفظة.</p></section>
 <div class="practice-art">${board()}</div><footer class="practice-footer">${mode==='parcheesi'?'الحمر ← الزرق ← الصفر ← الخضر':'تقدر تستعمل اللمس، الماوس أو Tab و Enter'}</footer>
 <dialog class="practice-confirm"><h2>نبداو جولة جديدة؟</h2><p>غادي يتمسح التقدم ديال هاد الجولة فقط.</p><button data-cancel>نلغي</button><button data-new class="palace-primary">نبداو</button></dialog>
 ${promotion?`<dialog open class="promotion-panel" aria-label="ترقية البيدق"><h2>شنو نختارو للبيدق؟</h2>${['q','r','b','n'].map(p=>`<button data-promote="${p}" aria-label="${{q:'وزير',r:'رخ',b:'فيل',n:'حصان'}[p]}">${chessPiece(p,chess.turn())}</button>`).join('')}<button data-cancel-promotion>نلغي</button></dialog>`:''}`;
 document.title=`${modes[mode]} · Lama marocaine`;
}
function playChess(square){
 if(promotion||chess.isGameOver())return;
 const moves=selected?chess.moves({square:selected,verbose:true}).filter(m=>m.to===square):[];
 if(moves.length){if(moves.some(m=>m.promotion)){promotion={from:selected,to:square};render();return;}return chessMove({from:selected,to:square});}
 else if(chess.get(square)?.color===chess.turn()){selected=square;message='اختار من الخانات المضوية';}
 else{selected=null;message='اختار حجرة من اللون اللي عندو النوبة';}
 render();
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(d.rules!==undefined){const panel=app.querySelector('.practice-rules');panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));return;}
 if(d.reset!==undefined){app.querySelector('.practice-confirm').showModal();return;}
 if(d.cancel!==undefined){app.querySelector('.practice-confirm').close();return;}
 if(d.new!==undefined){chess=new Chess();parcheesi=newParcheesi();xo={board:Array(16).fill(null),turn:0,winner:null};selected=null;promotion=null;message='بدات جولة جديدة';save();render();return;}
 if(d.undo!==undefined){chess.undo();selected=null;promotion=null;message='رجعنا حركة';save();render();return;}
 if(d.cancelPromotion!==undefined){promotion=null;render();return;}
 if(d.audio!==undefined){
  sounds.enabled=!sounds.enabled;
  if(!sounds.enabled)sounds.stop();else sounds.playClick(700);
  b.setAttribute('aria-pressed',String(sounds.enabled));b.textContent=sounds.enabled?'الصوت شاعل':'الصوت طافي';return;
 }
 if(d.promote){chessMove({...promotion,promotion:d.promote});return;}
 if(d.square){if(Date.now()<suppressClickUntil)return;playChess(d.square);return;}
 if(d.xo!==undefined){const i=Number(d.xo);if(xo.board[i]!==null||xo.winner!==null)return;xo.board[i]=xo.turn;if(lines4.some(line=>line.every(c=>xo.board[c]===xo.turn)))xo.winner=xo.turn;else if(xo.board.every(v=>v!==null))xo.winner='draw';xo.turn=1-xo.turn;message='';save();showMove('[data-xo="'+i+'"]',xo.turn?720:510,null,Number.isInteger(xo.winner));return;}
 if(d.roll!==undefined){const random=new Uint32Array(1);do{crypto.getRandomValues(random);}while(random[0]>=4294967292);roll(parcheesi,random[0]%6+1);message=parcheesi.die!==null?'اختار حجرة مضوية':parcheesi.last;save();showMove('[data-roll]',860);return;}
 if(d.token!==undefined&&Number(d.player)===parcheesi.turn){
  const start=b.getBoundingClientRect();
  moveToken(parcheesi,Number(d.token));message=parcheesi.last;save();
  showMove('[data-player="'+d.player+'"][data-token="'+d.token+'"]',530,start,parcheesi.winner!==null);
 }
});
// Drag coordinates come from the actual full image, including scrolling/resizes.
// Native taps remain available; cancelled/blurred drags never make a move.
let drag=null,suppressClickUntil=0;
app.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-square]');if(mode!=='chess'||!b||chess.get(b.dataset.square)?.color!==chess.turn()||promotion)return;drag={id:e.pointerId,square:b.dataset.square,x:e.clientX,y:e.clientY};});
app.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const start=drag;drag=null;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<9)return;const rect=app.querySelector('.palace-background').getBoundingClientRect(),index=cellAt(imagePoint({x:e.clientX,y:e.clientY},rect),chess8);suppressClickUntil=Date.now()+350;if(index>=0){selected=start.square;playChess(chessSquare(index));}});
app.addEventListener('pointercancel',()=>drag=null);addEventListener('blur',()=>drag=null);
render();
const image=app.querySelector('.palace-background');
image.decode().then(()=>parent.postMessage({type:'game11-arcade-ready'},location.origin)).catch(()=>{message='الصورة ما تحملاتش، راجع الاتصال';render();parent.postMessage({type:'game11-arcade-error',reason:'assets'},location.origin);});
