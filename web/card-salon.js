import {deckBack} from './card-skins.js';
import {formatNumber} from './royal-lobby.js';

// The server owns card order and legality. Sorting changes only the local fan.
export function salonTable(r, {user, icon, portrait, esc, suits, card, title, sorted, sound}) {
  const g = r.game, ronda = r.kind === 'ronda', n = r.players.length;
  const active = r.status === 'playing' && !g.out.includes(r.seat);
  const mine = active && g.turn === r.seat;
  const back = deckBack();
  const hand = sorted ? [...g.hand].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})) : g.hand;
  const button = (attr, symbol, label, show=false) =>
    `<button ${attr} title="${label}" aria-label="${label}">${icon(symbol)}${show?`<span>${label}</span>`:''}</button>`;
  const seats = n===2?['north']:n===3?['west','east']:['west','north','east'];
  const opponents=seats.map((position,offset)=>{
    const i=(r.seat+offset+1)%n, player=r.players[i], count=g.counts[i];
    const detail=g.out.includes(i)?'خرج':ronda?g.scores[i]+' نقطة':count+' كارطات';
    const backs=Array.from({length:Math.min(7,count)},()=>back).join('');
    return `<section class="seat original-opponent ${position} ${g.turn===i?'has-turn':''}">
      <div class="seat-id"><span class="salon-face">${portrait(player)}</span>
      <span class="original-name"><bdi>${esc(player.name)}</bdi><small>${detail}</small></span></div>
      <div class="original-backs" aria-hidden="true">${backs}</div></section>`;
  }).join('');
  const status=ronda?`الدورة ${g.round} · <bdi dir="ltr">${g.scores[r.seat]} / 41</bdi>`:
    `${suits[g.suit]}${g.rest?' · رد بـ1 ولا دوز':g.debt?' · هز '+g.debt+' ولا رد بـ2':''}`;
  const turn=!active?(r.status==='finished'?'سالات الجولة':'خرجتي من الجولة'):
    mine?'نوبتك':'نوبة '+esc(r.players[g.turn].name);
  return `<section class="original-table original-${r.kind} salon" aria-label="${title(r.kind)}">
    <div class="salon-bar table-tools">
      ${button('data-page="home"','ArrowLeft','الدار')}
      <div class="salon-brand"><img src="/images/lama.png" alt="Lama"><i>Lama<small>لمة مغربية</small></i></div>
      <strong class="salon-title">${title(r.kind)}</strong>
      <button class="purse" data-lounge="wallet" aria-label="المحفظة">${icon('Coins')}<bdi id="coin-balance">${formatNumber(user.coins)}</bdi></button>
      <button class="purse jewel" data-lounge="shop" aria-label="الجواهر">${icon('Gem')}<bdi>${formatNumber(user.progression?.gems)}</bdi></button>
      ${button('data-do="table-chat"','MessagesSquare','هضرة الطابلة')}
      <div id="voice-controls"></div>
      ${button('data-do="card-video"','Video','مكالمة بالفيديو')}
      ${button('data-do="settings"','Settings','الإعدادات')}
    </div>
    <div class="salon-scene">
      <div class="salon-wood" aria-hidden="true"><div class="salon-felt"><div class="salon-seal"></div></div>
        <i></i><i></i><i></i><i></i></div>
      <div class="salon-stat salon-pot">${icon('Trophy')}<div><bdi>#${esc(r.id)}</bdi><small>${r.free?'بلا كوينز':'الكيس · '+(r.pot??r.capacity*10)}</small></div></div>
      <div class="salon-stat salon-score">
        ${ronda?icon('Crown'):`<img alt="" src="/cards/s_${g.suit}_1.png">`}
        <div><div class="original-status">${status}</div><small>${ronda?g.captured[r.seat]+' مشدودين':'النوع المطلوب'}</small></div>
      </div>
      ${opponents}
      <div class="original-middle">
        <button class="original-stock" data-do="draw" ${ronda||!mine?'disabled':''} aria-label="${g.rest?'ندوز النوبة':'الرزمة · '+g.remaining}">
          ${back}<span>${!ronda&&mine?(g.rest?'ندوز':'نهز · '+g.remaining):g.remaining}</span>
        </button>
        <div class="table-cards" data-count="${g.table.length}">${g.table.map(c=>card(c)).join('')||'<span class="table-empty">الطابلة خاوية</span>'}</div>
      </div>
      <div class="original-own"><div class="hand" style="--spaces:${Math.max(1,hand.length-1)}" aria-label="وراقي">${hand.map(c=>card(c,active&&g.legal.includes(c))).join('')}</div>
        <button type="button" class="salon-self" aria-expanded="false" data-do="quick-chat" aria-controls="table-chat-preview" title="جواب سريع"><span class="salon-face">${portrait(user)}</span><span class="original-name"><bdi>${esc(user.name)}</bdi> · ${g.hand.length}</span>${icon("MessageCircle")}</button>
      </div>
      <div class="salon-foot">
        ${button('data-do="card-rules"','BookOpen','القواعد',true)}
        ${button('data-do="toggle-sound"',sound?'Volume2':'VolumeX','الصوت')}
        ${button('data-open-cosmetics','Palette','المظهر')}
        <div class="salon-turn" role="status"><strong>${turn}</strong><span id="clock" dir="rtl"></span></div>
        ${button('data-do="card-sort" aria-pressed="'+sorted+'"','ArrowUpDown',sorted?'الترتيب الأصلي':'رتّب وراقي',true)}
        ${r.tournament?button('data-tournaments="'+esc(r.tournament)+'"','Trophy','البطولة'):''}
        ${active?button('data-do="leave"','Flag','انسحاب',true):''}
      </div>
      <section id="table-chat-preview" aria-live="polite" aria-label="جواب سريع" hidden></section>
      <div id="voice-status" role="status"></div>
      <div id="game-announcement" aria-live="polite"></div>
    </div>
  </section>`;
}
