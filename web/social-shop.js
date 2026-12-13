import {avatar} from './social.js';

export class SocialShop {
  constructor(lounge){this.lounge=lounge;}
  async act(button) {
    const l=this.lounge,b=button.dataset;
    if(b.cosmeticStore){l.collectionSlot=b.cosmeticStore;l.rarity='';await l.open('collection');return true;}
    if(b.visitProfile){l.profileId=b.visitProfile;await l.open('player');return true;}
    if(b.pack){this.confirmTrigger=button;const pack=this.shop.packs.find(p=>p.id===b.pack);this.pending={pack:pack.id,requestId:crypto.randomUUID()};this.confirm(`${pack.gems} جوهرة مقابل ${pack.coins} كوينز`,'exchange');return true;}
    if(b.transferPreview!==undefined){
      this.confirmTrigger=button;
      const amount=Number(l.dialog.querySelector('#gem-transfer-amount').value);
      if(!Number.isInteger(amount) || amount<1 || amount>Math.min(this.shop.remaining,this.shop.gems))throw Error('دخل عدد صحيح فحد الرصيد والسقف اليومي');
      this.pending={user:l.giftTarget.id,amount,requestId:crypto.randomUUID()};this.confirm(`${amount} جوهرة لـ ${l.giftTarget.name}`,'transfer');return true;
    }
    if(b.cancelTransaction!==undefined){this.pending=null;l.dialog.querySelector('.shop-confirm').hidden=true;this.confirmTrigger?.focus({preventScroll:true});return true;}
    if(b.confirmTransaction && this.pending){
      button.disabled=true;
      try {await l.api(b.confirmTransaction==='exchange'?'/gem-shop':'/gems/transfer',this.pending);this.pending=null;await l.refresh(true);await l.open(l.view);l.dialog.querySelector('[role=status]').textContent='دازت العملية';}
      finally{button.disabled=false;}
      return true;
    }
    if(b.giveGems){l.giftTarget={id:b.giveGems,name:b.giftName};await l.open('gem-gift');return true;}
    if(b.friendAction){
      button.disabled=true;
      try {await l.api(b.friendAction==='request'?'/friends':'/friends/respond',{user:b.user,action:b.friendAction});await l.open(l.view);}
      finally{button.disabled=false;}
      return true;
    }
    if(b.inviteUser){button.disabled=true;try{await l.api('/invitations/game',{user:b.inviteUser});l.dialog.querySelector('[role=status]').textContent='تصيفطات دعوة اللعب';}finally{button.disabled=false;}return true;}
    if(b.inviteJoin){button.disabled=true;try{await l.onJoin?.(b.inviteJoin);l.dialog.close();}finally{button.disabled=false;}return true;}
    return false;
  }
  confirm(text,type){
    const panel=this.lounge.dialog.querySelector('.shop-confirm');panel.hidden=false;panel.querySelector('p').textContent=text;panel.querySelector('[data-confirm-transaction]').dataset.confirmTransaction=type;panel.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});panel.focus({preventScroll:true});
  }
  actions(user){
    const {icon:i,esc:e}=this.lounge,id=e(user.id);
    const command=(action,label,icon)=>`<button class="secondary" data-friend-action="${action}" data-user="${id}">${i(icon)} ${label}</button>`;
    return user.relationship==='friend'?`<span class="friend-status">${i('UserCheck')} من الصحاب</span>${command('remove','نحيد الصداقة','UserMinus')}`:user.relationship==='incoming'?command('accept','نقبل الطلب','UserCheck')+command('decline','نرفض','X'):user.relationship==='outgoing'?command('cancel','نلغي الطلب','UserMinus'):command('request','طلب صداقة','UserPlus');
  }
  render(view,data,content){
    const l=this.lounge,{icon:i,esc:e}=l,n=value=>l.number(value);
    if(['shop','gem-gift'].includes(view)) {
      this.shop=data;this.pending=null;
      const transfer=view==='gem-gift',limit=Math.min(data.remaining,data.gems);
      const bestRate=Math.min(...data.packs.filter(pack=>pack.gems>0).map(pack=>pack.coins/pack.gems));
      content.innerHTML=`<section class="account-intro" aria-labelledby="shop-heading"><div><span class="account-eyebrow">${transfer?'هدية للصحاب':'متجر اللمة'}</span><h3 id="shop-heading">${transfer?'فرّح صاحبك بالجواهر':'الجواهر والمقتنيات'}</h3><p>${transfer?'راجع اسم اللاعب والكمية قبل ما تأكد.':'باقات بكوينز اللعب ومظاهر من مجموعتك الأصلية.'}</p></div></section>
        <section class="shop-balance" aria-label="الرصيد المتوفر"><div>${i('Coins')}<span>كوينز اللعب<strong><bdi>${n(data.coins)}</bdi></strong></span></div><div>${i('Gem')}<span>الجواهر<strong><bdi>${n(data.gems)}</bdi></strong></span></div></section>
        ${transfer?`<section class="transfer-panel" aria-labelledby="recipient-heading"><div class="transfer-recipient"><span>${i('Gift')}</span><div><small>الهدية لـ</small><h3 id="recipient-heading"><bdi>${e(l.giftTarget?.name || '')}</bdi></h3><p>باقي تقدر تهدي <bdi>${n(data.remaining)}</bdi> جوهرة فـ24 ساعة</p></div></div><label for="gem-transfer-amount">شحال من جوهرة؟</label><input id="gem-transfer-amount" type="number" min="1" max="${limit}" step="1" value="${Math.min(10,limit)}" inputmode="numeric" aria-describedby="transfer-limit transfer-notice" ${limit<1?'disabled':''}><p id="transfer-limit" class="transfer-limit">${limit>0?`تقدر تهدي حتى ${n(limit)} جوهرة حسب الرصيد والسقف اليومي.`:'الرصيد أو السقف اليومي ما كيسمحش بهدية دابا.'}</p><p id="transfer-notice" class="transfer-notice">${i('Globe')} غادي تبان تهنئة باسمك واسم صاحبك فالدردشة العامة.</p><button class="primary full" data-transfer-preview ${limit<1?'disabled':''}>${i('Gift')} نراجع الهدية</button></section>`:`<section class="palace-shop-hero"><img src="/images/palace/palace-gem-chest.png" width="1279" height="1230" alt="صندوق مغربي مرصّع بالجواهر"><h3>كنز الجواهر</h3><p>بدّل كوينز اللعب، واختار الستايل ديالك</p></section><button class="cosmetic-shop-banner" data-cosmetic-store="deck"><img src="/images/shop-collection-banner.png" alt="" loading="lazy"><span><small>مظهر اللعب</small><strong>مجموعة اللمة</strong><span>كارطات · بساط · إطارات</span><b>نكتشف المجموعة ${i('ArrowLeft')}</b></span></button><section class="shop-packs" aria-labelledby="gem-packs-heading"><div class="account-section-heading"><h3 id="gem-packs-heading">باقات الجواهر</h3><span>بكوينز اللعب</span></div><div class="gem-pack-grid">${data.packs.map(p=>{
          const best=p.gems>0 && p.coins/p.gems===bestRate;
          return `<article class="gem-pack ${best?'best-value':''}" aria-labelledby="pack-${e(p.id)}">${best?'<small class="pack-value">أحسن ثمن للجوهرة</small>':''}<div class="gem-cluster" aria-hidden="true">${i('Gem')}${i('Gem')}${i('Gem')}</div><h3 id="pack-${e(p.id)}"><bdi>${n(p.gems)}</bdi><small>جوهرة</small></h3><p class="pack-price">${i('Coins')}<bdi>${n(p.coins)}</bdi> كوينز</p><button class="primary" data-pack="${e(p.id)}" aria-label="نبدّل ${n(p.coins)} كوينز بـ ${n(p.gems)} جوهرة" ${data.coins<p.coins?'disabled':''}>${i(data.coins<p.coins?'LockKeyhole':'ArrowLeftRight')} ${data.coins<p.coins?'الرصيد ما كافيش':'نبدّل الكوينز'}</button></article>`;
        }).join('')}</div><p class="transfer-notice">${i('ShieldCheck')} تبادل بعملة اللعبة فقط. بلا بطاقة بنكية وبلا سحب نقدي.</p></section>`}
        <section class="shop-confirm" aria-labelledby="transaction-heading" tabindex="-1" hidden><h3 id="transaction-heading">نراجع العملية</h3><p dir="auto"></p><small>العملية كتتنفذ غير ملي تضغط على «نأكد».</small><div class="actions"><button class="secondary" data-cancel-transaction>نلغي</button><button class="primary" data-confirm-transaction="${transfer?'transfer':'exchange'}">${i('Check')} نأكد</button></div></section>
        <button class="menu-row shop-history-link" data-view="wallet">${i('History')}<span>سجل المحفظة<small>شوف التبادلات وحركة الجواهر</small></span>${i('ChevronLeft')}</button>`;
    }
    if(view==='shop') {
      content.insertAdjacentHTML('beforeend',`<section class="shop-customize" aria-labelledby="shop-customize-heading"><div class="account-section-heading"><h3 id="shop-customize-heading">خصص مظهر اللعب</h3>${i('Sparkles')}</div><div class="cosmetic-store-links"><button class="secondary" data-cosmetic-store="deck">${i('Layers')} باكات الكارطات</button><button class="secondary" data-cosmetic-store="table">${i('Grid3X3')} البساط والطابلات</button></div><button class="menu-row" data-view="collection">${i('Crown')}<span>الأفاتارات والإطارات والمؤثرات</span>${i('ChevronLeft')}</button></section>`);
    }
    if(view==='player') {
      const u=data.profile,self=u.id===l.getUser()?.id,total=(u.wins || 0)+(u.losses || 0),rate=total?Math.round(u.wins*100/total):0;
      content.innerHTML=`<section class="visitor-profile" aria-labelledby="visitor-name"><span class="account-eyebrow">بطاقة اللاعب</span><div class="visitor-avatar">${avatar(u,e,i)}</div><h3 id="visitor-name"><bdi>${e(u.name)}</bdi></h3><p class="peer-presence ${u.online?'is-online':''}">${u.online?'متاصل دابا':'ما متاصلش'}</p>${u.bio?`<p class="visitor-bio" dir="auto">${e(u.bio)}</p>`:''}<div class="profile-xp"><small>المستوى ${u.progression.level} · ${u.progression.xp} XP</small><progress max="100" value="${u.progression.xp%100}" aria-label="تقدم المستوى"></progress></div><div class="visitor-stats"><span>${i('Heart')}<b>${u.likes}</b> إعجاب</span><span>${i('Gift')}<b>${u.giftsReceived}</b> هدية</span><span>${i('Trophy')}<b>${rate}%</b> ربح</span><span>${i('Gamepad2')}<b>${total}</b> مباراة</span></div></section>${self?`<button class="primary full" data-route="profile">${i('Pencil')} نخصص حسابي</button>`:`<section class="visitor-actions" aria-label="التواصل والهدايا"><button class="primary" data-message-user="${e(u.id)}">${i('MessageCircle')} رسالة</button><button class="secondary" data-like="${e(u.id)}" aria-pressed="${u.liked}" title="إعجاب">${i('Heart')} ${u.likes}</button><button class="secondary" data-give-gems="${e(u.id)}" data-gift-name="${e(u.name)}">${i('Gem')} نهدي جواهر</button><button class="secondary" data-gift-user="${e(u.id)}" data-gift-name="${e(u.name)}">${i('Gift')} نهدي شارة</button></section><section class="friend-controls" aria-label="الصداقة">${this.actions(u)}</section><button class="menu-row" data-invite-user="${e(u.id)}" ${u.canInvite?'':'disabled'}>${i('Gamepad2')} دعوة للطابلة ${i('Send')}</button>${u.canInvite?'':'<p class="muted">دعوة اللعب كتكون متاحة ملي تكون عندك طابلة كتسنى اللعابة واللاعب ماشي فجولة.</p>'}`}`;
    }
    if (view === 'friends') {
      const requests = data.profiles.filter(user => user.relationship !== 'friend');
      const friends = data.profiles.filter(user => user.relationship === 'friend');
      const tab = this.friendTab || (requests.some(user => user.relationship === 'incoming') ? 'requests' : 'friends');
      const list = users => users.map(user => `
        <article class="friend-row">
          <button class="friend-identity" data-visit-profile="${e(user.id)}">
            <span class="avatar">${avatar(user,e,i)}</span>
            <span><bdi>${e(user.name)}</bdi><small class="peer-presence ${user.online ? 'is-online' : ''}">${user.online ? 'متاصل دابا' : 'ما متاصلش'}</small></span>
          </button>
          <div class="friend-controls">${user.relationship === 'friend'
            ? `<button class="secondary" data-message-user="${e(user.id)}">${i('MessageCircle')} رسالة</button>${user.canInvite ? `<button class="primary" data-invite-user="${e(user.id)}">${i('Gamepad2')} دعوة</button>` : ''}`
            : this.actions(user)}</div>
        </article>`).join('') || '<p class="social-empty">ما كاين حتى لاعب هنا دابا</p>';
      content.innerHTML = `<div class="friend-tabs" role="group" aria-label="الأصدقاء والطلبات">
        <button data-friend-tab="friends" aria-pressed="${tab === 'friends'}">صحابي · ${n(friends.length)}</button>
        <button data-friend-tab="requests" aria-pressed="${tab === 'requests'}">طلبات الصحاب · ${n(requests.length)}</button>
      </div>
      <section data-friend-section="friends" ${tab !== 'friends' ? 'hidden' : ''}>
        <h3 class="sr-only">صحابي</h3>${list(friends)}
        <button class="secondary full friend-find" data-view="search">${i('UserPlus')} نقلب على صحاب</button>
      </section>
      <section data-friend-section="requests" ${tab !== 'requests' ? 'hidden' : ''}>
        <div class="friend-group"><h3>طلبات وصلاتني</h3>${list(requests.filter(user => user.relationship === 'incoming'))}</div>
        <div class="friend-group"><h3>طلبات صيفطتها</h3>${list(requests.filter(user => user.relationship === 'outgoing'))}</div>
      </section>`;
    }
  }
}
