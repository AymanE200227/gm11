import {SHIP, STATIONS, walkable} from './ship-map.js';
import {antiqueCard,cardSkin} from './card-skins.js';
export function renderObservation(room,esc,icon) {
  const g=room.game;
  const players=room.players.map((p,i)=>`<div class="admin-row"><div><strong>${i+1}. ${esc(p.name)}</strong><small>${esc(p.id)}${g?.counts?' · '+g.counts[i]+' كارطات':''}${g?.turn===i?' · الدور ديالو':''}</small></div><button class="icon-button" data-kick-user="${esc(p.id)}" data-kick-room="${room.id}" title="نخرج من الطابلة" aria-label="نخرج من الطابلة">${icon('UserX')}</button></div>`).join('');
  let board='';
  if(g?.board)board=`<div class="observer-board ${g.kind==='dama'?'observer-dama':'observer-xo'}">${g.board.map((p,i)=>`<div class="observer-cell ${(Math.floor(i/8)+i%8)%2?'dark':''}">${g.kind==='dama'?(p?`<span class="observer-piece team-${p.player}">${p.king?icon('Crown'):''}</span>`:''):(p===null?'':icon(p===0?'X':'Circle'))}</div>`).join('')}</div>`;
  else if(g?.kind==='among')board='<canvas id="observer-ship" width="840" height="480" aria-label="مراقبة السفينة"></canvas>';
  else if(g)board=`<div class="observer-cards">${(g.table||[]).map(c=>`<img src="/cards/s_${esc(c)}.png" alt="${esc(c)}">`).join('')}</div><p>الكارطات اللي بقاو: ${g.remaining||0}</p>`;
  return `<div class="section-head"><h3>${esc(room.kind)} · ${room.id}</h3><span class="status">${room.status==='playing'?'كتلعب':room.status==='waiting'?'كتسنى':'سالات'}</span></div><p class="muted">مراقبة فقط · ${room.pot} كوينز</p>${board}${players}`;
}
export function drawObservation(canvas,room) {
  if(!canvas)return;const ctx=canvas.getContext('2d');ctx.fillStyle='#0b161e';ctx.fillRect(0,0,840,480);
  SHIP.forEach((row,y)=>[...row].forEach((c,x)=>{ctx.fillStyle=c==='#'?'#233b43':'#aac1bb';ctx.fillRect(x*40+1,y*40+1,38,38);}));
  const colors=['#c94155','#f4bd48','#327ac9','#38b995','#a35bd1','#e38942','#eff0ed','#333d52','#b76493','#71c4dc'];
  for(const m of room.game.members){if(m.left)continue;ctx.fillStyle=colors[m.seat];ctx.globalAlpha=m.alive?1:.4;ctx.beginPath();ctx.arc(m.x*40+20,m.y*40+20,15,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#080d11';ctx.font='bold 17px sans-serif';ctx.textAlign='center';ctx.fillText(String(m.seat+1),m.x*40+20,m.y*40+26);}
}
export function renderTestGame(test, esc, icon) {
  const g=test.game, selected=test.selected, player=test.players[selected];
  const face=card=>cardSkin()==='antique'?antiqueCard(card):`<img src="/cards/s_${esc(card)}.png" alt="${esc(card)}">`;
  const seats=test.players.map((p,seat)=>`<button class="test-seat ${seat===selected?'selected':''}" data-test-seat="${seat}"><strong>${seat+1}. ${esc(p.name)}</strong><small>${p.team===null?'':`الفريق ${p.team+1} · `}${p.bot?'بلاصة تجريبية':'نتا'}</small></button>`).join('');
  let controls='';
  if(test.kind==='among') {
    const m=g.members[selected];
    controls=`<canvas id="test-ship" width="840" height="480" aria-label="خريطة المختبر"></canvas><p class="muted">كتجرب دور: ${m.role==='impostor'?'المخرب':'الطاقم'} · المهمة ${m.completed}/${m.tasks?.length||0}</p><div class="test-role-actions">${test.players.map((p,seat)=>`<div class="test-role-row"><span>${seat+1}. ${esc(p.name)}</span><button class="secondary" data-test-role="crew" data-test-role-seat="${seat}">${icon('Shield')} طاقم</button><button class="secondary" data-test-role="impostor" data-test-role-seat="${seat}">${icon('Skull')} مخرب</button></div>`).join('')}</div><div class="test-move-actions"><span>حركة ${m.x},${m.y}</span>${[[m.x,m.y-1,'فوق'],[m.x,m.y+1,'لتحت'],[m.x-1,m.y,'ليسار'],[m.x+1,m.y,'ليمين']].map(([x,y,label])=>`<button class="icon-button" data-test-x="${x}" data-test-y="${y}" ${walkable(x,y)?'':'disabled'} title="${label}" aria-label="${label}">${icon(label==='فوق'?'ChevronUp':label==='لتحت'?'ChevronDown':label==='ليسار'?'ChevronLeft':'ChevronRight')}</button>`).join('')}</div>`;
    const action=(label,payload)=>`<button class="secondary" data-test-action="${esc(JSON.stringify(payload))}">${label}</button>`;
    controls += `<button class="secondary" data-test-tick>+15 ثانية</button><div class="test-legal-list">${g.phase==='meeting'?
      [...g.members.filter(p=>p.alive&&!p.left).map(p=>action('تصويت '+(p.seat+1),{type:'vote',target:p.seat})),action('تجاوز',{type:'vote',target:-1})].join(''):
      [action('اجتماع',{type:'emergency'}),...m.tasks.map(station=>action(STATIONS[station].name+' ('+STATIONS[station].x+','+STATIONS[station].y+')',{type:'task-start',station})),
      ...(g.me?.task?[action('نكمل المهمة',{type:'task-finish',code:g.me.task.code})]:[]),
      ...(m.role==='impostor'?[action('الضو',{type:'sabotage',kind:'lights'}),action('المفاعل',{type:'sabotage',kind:'reactor'}),action('تهوية',{type:'vent'}),...g.members.filter(p=>p.alive&&p.role==='crew').map(p=>action('إقصاء '+(p.seat+1),{type:'kill',target:p.seat}))]:[]),
      ...(g.bodies||[]).map(p=>action('بلاغ '+(p.seat+1),{type:'report',target:p.seat})),
      ...(g.sabotage?[action('إصلاح',{type:'repair'})]:[])].join('')}</div><p class="muted">${esc(g.phase)} · ${esc(g.reason || '')}</p>`;
  } else if(g.board) {
    const legal=new Set((g.legalMoves||[]).map(m=>g.kind==='tictactoe'?String(m.cell):`${m.from}-${m.to}`));
    controls=`<div class="test-board ${g.kind==='dama'?'test-dama':''}">${g.board.map((cell,i)=>`<button class="test-cell ${(Math.floor(i/8)+i%8)%2?'dark':'light'}" ${g.kind==='dama'?`data-test-square="${i}" data-test-targets="${esc(JSON.stringify((g.legalMoves||[]).filter(m=>m.from===i).map(m=>m.to)))}" ${g.legalMoves.some(m=>m.from===i)?'':'disabled'}`:`data-test-cell="${i}" ${legal.has(String(i))?'':'disabled'}`}>${g.kind==='tictactoe'?(cell===null?'':icon(cell===0?'X':'Circle')):(cell?`<span class="observer-piece team-${cell.player}">${cell.king?icon('Crown'):''}</span>`:'')}</button>`).join('')}</div><p class="muted">دور البلاصة ${g.turn+1} · ${g.winner===null&&!g.draw?'كتستنى الحركة':'سالات الجولة'}</p>`;

  } else {
    const ended=g.winner!==null || g.draw;
    controls=`<section class="test-table-scene"><div class="test-hand test-table">${(g.table||[]).map(card=>`<span class="lab-card" aria-label="${esc(card)}">${face(card)}</span>`).join('')}</div><small>باقي ${g.remaining || 0} كارطة · ${(g.counts || []).map((count,seat)=>`${seat+1}: ${count}`).join(' · ')}</small></section>${g.kind==='carta'?`<label>لون السبعة<select data-test-suit>${['bastos','copas','espadas','oros'].map(s=>`<option value="${s}">${s}</option>`).join('')}</select></label><button class="secondary" data-test-action='{"type":"draw"}' ${g.turn===selected&&!ended?'':'disabled'}>${icon('Plus')} نسحب ${g.debt||1}</button>`:''}<p class="muted">${ended?'سالات الجولة':`دور البلاصة ${g.turn+1}`} · الكارطات فهاد البلاصة: ${g.hand.length}</p><div class="test-hand">${g.hand.map(card=>`<button class="test-card" data-test-card="${esc(card)}" aria-label="${esc(card)}" ${g.legal.includes(card)&&!ended?'':'disabled'}>${face(card)}</button>`).join('')}</div>`;
  }
  return `<div class="test-heading"><div><h3>${esc(test.kind)} · ${test.mode}</h3><p>اختبار داخلي · ما كيتخصمش حتى كوينز وما كيتسجل حتى ربح</p></div><button class="icon-button" data-community="test-reset" title="نعادو" aria-label="نعادو">${icon('RotateCcw')}</button><button class="icon-button" data-community="test-delete" title="نحيد الاختبار" aria-label="نحيد الاختبار">${icon('Trash2')}</button></div><div class="test-seats">${seats}</div>${Number.isInteger(g.turn)&&g.turn!==selected?`<button class="secondary" data-test-seat="${g.turn}">${icon('ArrowRightLeft')} نمشي للاعب اللي عليه الدور</button>`:''}<div class="test-controls">${controls}</div><p class="muted">البلاصة المختارة: ${selected+1} · ${esc(player.name)}</p>`;
}
