import { avatar } from "./social.js";
import { SocialShop } from './social-shop.js';
import {Groups} from './groups.js';
import {renderCoinCheckout, submitCoinCheckout} from './coin-checkout.js';
import {cosmeticArt,cosmeticControls,previewCosmetic} from './cosmetics.js';
export class Lounge {
  constructor(api, icon, esc, chat, refresh, getUser) {
    Object.assign(this, { api, icon, esc, chat, refresh, getUser });
    this.socialShop=new SocialShop(this);
    this.groups=new Groups(this);
    this.dialog = document.createElement("dialog");
    this.dialog.className = "lounge-dialog";
    this.dialog.dir = 'rtl';
    this.dialog.setAttribute('aria-labelledby','lounge-title');
    this.trail=[];
    this.dialog.game11Back=()=>this.back();
    document.body.append(this.dialog);
    this.dialog.addEventListener('preview-limited',()=>{
      const button=this.dialog.querySelector('[data-preview-drop]');if(button){button.disabled=true;button.title='معاينة ثابتة لتخفيف الحركة';}
    });
    this.dialog.addEventListener("close", () => {
      clearInterval(this.timer);
      const preview=this.dialog.querySelector('.cosmetic-preview');if(preview){preview.innerHTML='';preview.hidden=true;}
      this.view = null;
      this.trail=[];
    });
    this.dialog.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest("button");
      if (!b) return;
      this.act(b).catch((error) => this.error(error));
    });
    this.dialog.addEventListener('input', e => {
      if(e.target.id==='inbox-search')this.inbox(this.inboxData);
      if(e.target.id==='collection-rarity') {this.rarity=e.target.value;this.filterCollection();}
    });
    this.dialog.addEventListener('keydown', e => {
      if(e.key==='Escape' && e.target.closest('.cosmetic-preview')) {
        e.preventDefault();e.stopPropagation();this.closePreview();
      }
    });
    this.dialog.addEventListener("submit", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const form = e.target;
      const button = form.querySelector("button");
      if(button.disabled)return;
      button.disabled = true;
      if(form.matches('[data-coin-create], [data-coin-order]')) {
        const content = form.closest('.lounge-content');
        submitCoinCheckout(this.api, form).then(async order => {
          if (!content.isConnected) return;
          this.coinPage=1;
          await this.open('coin-payments');
          if(this.view==='coin-payments') {
            this.dialog.querySelector('[role=status]').textContent=order.status==='draft'?'تحلّ الطلب. شوف تفاصيل التحويل فطلباتي.':'تسيفط الطلب للإدارة.';
            this.dialog.querySelector(`[data-coin-order="${order.id}"]`)?.scrollIntoView({block:'center'});
          }
        }).catch(error=>{if(content.isConnected)this.error(error);}).finally(()=>button.disabled=false);
        return;
      }
      if(form.classList.contains('cosmetic-preferences')) {
        const data=new FormData(form);
        this.api('/cosmetic-settings',{quality:data.get('quality'),finish:data.get('finish'),motion:data.has('motion')}).then(async()=>{await this.refresh(true);await this.open('collection');this.dialog.querySelector('[role=status]').textContent='تحفظ المظهر';}).catch(error=>this.error(error)).finally(()=>button.disabled=false);return;
      }
      if(form.classList.contains('group-create')) {
        const data=new FormData(form);
        this.api('/groups',{name:data.get('name'),members:data.getAll('members')}).then(r=>{this.dialog.close();this.chat.open(r.id);}).catch(error=>this.error(error)).finally(()=>button.disabled=false);return;
      }
      if(form.classList.contains('profile-search')) {
        this.api('/profiles/search',{query:new FormData(form).get('query')}).then(data=>this.profiles(data.profiles)).catch(error=>this.error(error)).finally(()=>button.disabled=false);return;
      }
      this.api("/direct", { user: new FormData(form).get("user") })
        .then((r) => {
          this.dialog.close();
          this.chat.open(r.id);
        })
        .catch((error) => this.error(error))
        .finally(() => (button.disabled = false));
    });
  }
  error(error) {
    const status=this.dialog.querySelector('[role=status]');status.dataset.error='true';status.textContent=error.message;
  }
  async act(b) {
    const status=this.dialog.querySelector('[role=status]');if(status){delete status.dataset.error;status.textContent='';}
    if(await this.socialShop.act(b))return;
    if(b.dataset.coinPage){this.coinPage=Number(b.dataset.coinPage);return this.open('coin-payments');}
    if(b.dataset.coinCancel){
      if(!confirm('تأكد أنك ما خلّصتيش قبل ما تلغي الطلب.'))return;
      b.disabled=true;
      try{
        await this.api(`/coin-payments/${b.dataset.coinCancel}`,{action:'cancel',version:Number(b.dataset.version)});
        if(b.isConnected)await this.open('coin-payments');
      }finally{b.disabled=false;}
      return;
    }
    if (b.dataset.friendTab) {
      for (const tab of this.dialog.querySelectorAll('[data-friend-tab]')) {
        tab.setAttribute('aria-pressed', String(tab === b));
      }
      for (const section of this.dialog.querySelectorAll('[data-friend-section]')) {
        section.hidden = section.dataset.friendSection !== b.dataset.friendTab;
      }
      this.socialShop.friendTab = b.dataset.friendTab;
      return;
    }
    if(b.dataset.cosmeticPreview){await previewCosmetic(this,b.dataset.cosmeticPreview);return;}
    if(b.hasAttribute('data-preview-drop')){this.dialog.querySelector('pack-preview')?.dispatchEvent(new Event('preview-drop'));return;}
    if(b.hasAttribute('data-preview-close')){this.closePreview();return;}
    if(await this.groups.act(b))return;
    if (b.dataset.like) {
      b.disabled=true;
      try {const result=await this.api('/profiles/like',{user:b.dataset.like,liked:b.getAttribute('aria-pressed')!=='true'});b.setAttribute('aria-pressed',String(result.liked));b.innerHTML=this.icon('Heart')+result.likes;const popularity=this.dialog.querySelector('.visitor-stats span:first-child b');if(popularity)popularity.textContent=result.likes;}
      finally {b.disabled=false;}
      return;
    }
    if(b.dataset.giftUser){this.giftTarget={id:b.dataset.giftUser,name:b.dataset.giftName};return this.open('gifts');}
    if(b.dataset.giftChoice) {
      const item=this.giftData.items.find(g=>g.id===b.dataset.giftChoice);
      this.pendingGift={user:this.giftTarget.id,gift:item.id,requestId:crypto.randomUUID()};
      const confirm=this.dialog.querySelector('.gift-confirm');confirm.hidden=false;
      confirm.querySelector('p').textContent=`${item.name} لـ ${this.giftTarget.name} · ${item.price} جوهرة`;
      return;
    }
    if(b.dataset.confirmGift!==undefined && this.pendingGift) {
      b.disabled=true;
      try {await this.api('/gifts',this.pendingGift);this.pendingGift=null;await this.refresh(true);await this.open('gifts');this.dialog.querySelector('[role=status]').textContent='وصلات الهدية';}
      finally {b.disabled=false;}
      return;
    }
    if(b.dataset.collectionSlot!==undefined){this.collectionSlot=b.dataset.collectionSlot;this.filterCollection();return;}
    if(b.dataset.feedFilter!==undefined){this.feedFilter=b.dataset.feedFilter;this.paintFeed();return;}
    if(b.dataset.openTournament){this.dialog.close();return this.onTournament?.(b.dataset.openTournament);}
    if (b.dataset.buy) {
      b.disabled = true;
      try { await this.api('/collection/buy', {item:b.dataset.buy}); await this.refresh(true); await this.open('collection'); }
      finally { b.disabled = false; }
      return;
    }
    if(b.dataset.route){this.dialog.close();document.querySelector(`#app > nav [data-page="${b.dataset.route}"]`)?.click();return;}
    if(b.dataset.messageUser){const r=await this.api('/direct',{user:b.dataset.messageUser});this.dialog.close();this.chat.open(r.id);return;}
    if (b.dataset.close !== undefined) {
      await this.back();
      return;
    }
    if(b.dataset.retryView){await this.open(b.dataset.retryView);return;}
    if (b.dataset.view) {
      await this.open(b.dataset.view);
      return;
    }
    if (b.dataset.scope) {
      this.dialog.close();
      this.chat.open(b.dataset.scope);
      return;
    }
    if (b.dataset.selfBadge) {
      b.disabled = true;
      try {
        await this.api("/admin/self-style", { badge: b.dataset.selfBadge });
        await this.refresh(true);
        await this.open("collection");
      } finally {
        b.disabled = false;
      }
      return;
    }
    if (b.dataset.equip) {
      b.disabled = true;
      try {
        await this.api("/collection", {
          item: b.dataset.equip,
          remove: b.dataset.remove === "true",
        });
        await this.refresh(true);
        await this.open("collection");
      } finally {
        b.disabled = false;
      }
    }
  }
  async back() {
    const previous=this.trail.pop();
    if(!previous){this.dialog.close();return;}
    await this.open(previous.view,true);
    const content=this.dialog.querySelector('.lounge-content');
    if(content)content.scrollTop=previous.scroll;
  }
  number(value) { return new Intl.NumberFormat('ar-MA-u-nu-latn').format(value); }
  closePreview() {
    const panel=this.dialog.querySelector('.cosmetic-preview');
    if(panel){panel.hidden=true;panel.innerHTML='';}
    this.previewTrigger?.focus({preventScroll:true});
    this.previewTrigger=null;
  }
  collectionArt(item) {
    if(item.preview)return cosmeticArt(item);
    if(['frame','portrait'].includes(item.slot)) {
      const user=this.getUser() || {};
      return avatar({...user,progression:{...user.progression,equipped:{...user.progression?.equipped,[item.slot]:item.id}}},this.esc,this.icon);
    }
    return item.slot==='message'?'<img src="/images/fire-message.gif" alt="حواف الشعلة" loading="lazy">':this.icon('Crown');
  }
  async open(view,back=false) {
    if(view==='global'){this.dialog.close();this.chat.open('global');return;}
    clearInterval(this.timer);
    if(this.dialog.open && this.view && this.view!==view && !back)
      this.trail.push({view:this.view,scroll:this.dialog.querySelector('.lounge-content')?.scrollTop || 0});
    this.view = view;
    if(['collection','wallet','news','shop','gem-gift','gifts','player','coin-payments'].includes(view))this.dialog.dataset.accountView=view;
    else delete this.dialog.dataset.accountView;
    const names = {
      news: "شنو جديد",
      direct: "الرسائل الخاصة",
      collection: "المقتنيات",
      wallet: "المحفظة",
      search: "نقلب على اللعابة",
      global: "العامة",
      rankings: "الترتيب",
      gifts: 'هدايا الصحاب',
      shop:'المتجر',
      'coin-payments':'شراء الكوينز',
      'gem-gift':'نهدي جواهر',
      player:'بروفايل اللاعب',
      friends:'الصحاب والطلبات',
      groups:'المجموعات',
    };
    const privateView=['direct','groups','search','friends','player'].includes(view),globalView=['global','rankings'].includes(view);
    const tabs=privateView ? [['direct','MessagesSquare','الخاصة'],['groups','UsersRound','المجموعات'],['search','Search','اللعابة'],['friends','Users','الصحاب']] : globalView ? [['global','Globe','العامة'],['rankings','Trophy','الترتيب']] : [['shop','Store','المتجر'],['collection','Gem','المقتنيات'],['wallet','Wallet','المحفظة'],['news','Newspaper','الجديد']];
    this.dialog.innerHTML = `<header><div class="lounge-heading"><small>لمة مغربية</small><h2 id="lounge-title">${names[view]}</h2></div><button class="icon-button" data-close title="نسد" aria-label="نسد">${this.icon('X')}</button></header><nav aria-label="${privateView?'التواصل':globalView?'المجتمع':'المتجر والحساب'}" class="lounge-tabs ${privateView || globalView ? 'chat-destinations' : 'utility-destinations'}">${tabs.map(([key,icon,label])=>`<button data-view="${key}" aria-current="${key===view?'page':'false'}">${this.icon(icon)}<span>${label}</span></button>`).join('')}</nav><p role="status" aria-live="polite" aria-atomic="true"></p><div class="lounge-content" aria-busy="true"><p class="lounge-loading">${this.icon('LoaderCircle')} كنحمّلو…</p></div>`;
    const navigation=document.querySelector('#app > nav')?.cloneNode(true);
    if (navigation) {
      navigation.className = 'section-bottom-nav';
      const currentRoute = privateView ? 'chat' : globalView ? 'global' : 'profile';
      for (const button of navigation.querySelectorAll('button')) {
        button.dataset.route = button.dataset.page;
        delete button.dataset.page;
        const current = button.dataset.route === currentRoute;
        button.classList.toggle('active', current);
        if (current) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
        button.querySelector('.unread-badge')?.remove();
      }
      this.dialog.append(navigation);
    }
    if (!this.dialog.open) this.dialog.showModal();
    const backButton=this.dialog.querySelector('[data-close]');
    if(this.trail.length){backButton.innerHTML=this.icon('ArrowRight');backButton.title='نرجع';backButton.setAttribute('aria-label','نرجع');}
    const route=view==='player'?`profiles/${encodeURIComponent(this.profileId)}`:['shop','gem-gift'].includes(view)?'gem-shop':view==='coin-payments'?`coin-payments?page=${this.coinPage || 1}`:view;
    let data;
    try {data=['search','global'].includes(view)?{}:await this.api('/'+route);}
    catch(error) {
      if(this.dialog.open && this.view===view){
        this.dialog.querySelector('.lounge-content').setAttribute('aria-busy','false');
        this.dialog.querySelector('.lounge-content').innerHTML=`<div class="load-failure">${this.icon('WifiOff')}<p>${this.esc(error.message)}</p><button class="secondary" data-retry-view="${view}">${this.icon('RefreshCw')} نعاود نجرب</button></div>`;
      }
      return;
    }
    if (!this.dialog.open || this.view !== view) return;
    const e = this.esc,
      i = this.icon,
      content = this.dialog.querySelector(".lounge-content");
    content.setAttribute('aria-busy','false');
    this.socialShop.render(view,data,content);
    if(view==='coin-payments')content.innerHTML=renderCoinCheckout(data,e);
    if(view==='shop')content.insertAdjacentHTML('afterbegin',`<button class="menu-row wallet-shop-link" data-view="coin-payments">${i('Coins')}<span>نشري كوينز<small>الباقات وطلبات التحويل</small></span>${i('ChevronLeft')}</button>`);
    if(view==='groups')this.groups.render(data,content);
    if(view==='gifts') {
      this.giftData=data;this.pendingGift=null;
      content.innerHTML=`<section class="gift-recipient"><span>${i('Gift')}</span><h3>${e(this.giftTarget?.name || '')}</h3><p>${i('Gem')} ${data.gems} جوهرة</p></section><div class="gift-grid">${data.items.map(g=>`<button data-gift-choice="${g.id}" ${data.gems<g.price?'disabled':''}>${i(g.icon)}<strong>${e(g.name)}</strong><span>${g.price} ${i('Gem')}</span></button>`).join('')}</div><section class="gift-confirm" hidden><p></p><button class="primary" data-confirm-gift>${i('Send')} نأكد الهدية</button></section>`;
    }
    if(view==='search')content.innerHTML=`<form class="direct-start profile-search"><label for="profile-query">اسم اللاعب</label><div><input id="profile-query" name="query" minlength="2" maxlength="24" required><button class="primary" aria-label="نقلب" title="نقلب">${i('Search')}</button></div></form><div class="profile-results"><p class="muted">قلب بالسمية ولا اسم الدخول</p></div>`;
    if(view==='global')content.innerHTML=`<button class="menu-row" data-scope="global">${i('MessagesSquare')}الدردشة العامة${i('ChevronLeft')}</button><button class="menu-row" data-view="rankings">${i('Trophy')}ترتيب اللعابة${i('ChevronLeft')}</button>`;
    if (view === 'rankings') {
      const leaders = data.profiles.slice(0, 3);
      content.innerHTML = `${leaders.length ? `<section class="rank-podium" aria-label="المتصدرون">${leaders.map(player => `
        <button class="rank-podium-place" data-visit-profile="${e(player.id)}" data-rank="${player.rank}">
          <span class="rank-podium-medal">${i(player.rank === 1 ? 'Crown' : 'Medal')} ${this.number(player.rank)}</span>
          <span class="avatar">${avatar(player,e,i)}</span>
          <strong><bdi>${e(player.name)}</bdi></strong>
          <small>${this.number(player.points)} نقطة</small>
        </button>`).join('')}</section>` : ''}
        <p class="ranking-label">حسب النقاط، ثم عدد الربحات · أفضل 50</p><div class="profile-results"></div>`;
      this.profiles(data.profiles,true);
    }
    if (view === 'news') {this.feed=data.items;this.paintFeed();this.api('/news/read',{at:Math.max(0,...data.items.map(e=>e.at || 0))}).catch(()=>{});}
    if (view === "direct") {
      content.innerHTML = `<label class="inbox-search">${i('Search')}<input id="inbox-search" type="search" placeholder="نقلب فالمحادثات" aria-label="نقلب فالمحادثات"></label><div class="inbox-list"></div>`;
      this.inbox(data);
      this.timer = setInterval(async () => {
        try {
          const d = await this.api("/direct");
          if (this.view === "direct") this.inbox(d);
        } catch {}
      }, 5000);
    }
    if (view === 'collection') this.renderCollection(data,content);
    if (view === 'wallet') this.renderWallet(data,content);
  }
  renderCollection(data,content) {
    const e=this.esc,i=this.icon,n=value=>this.number(value);
    this.collectionItems=data.items;
    this.collectionData=data;
    const ownedCount=data.items.filter(item=>data.owned.includes(item.id)).length;
    const equippedCount=data.items.filter(item=>data.equipped[item.slot]===item.id).length;
    const rarityNames={common:'عادي',uncommon:'مميز',rare:'نادر',epic:'ملحمي',legendary:'أسطوري'};
    const slots=[['','الكل'],['deck','باكات الكارطات'],['table','البساط'],['portrait','أفاتارات'],['frame','إطارات'],['title','ألقاب'],['message','رسائل']];
    content.innerHTML=`<section class="account-intro collection-intro" aria-labelledby="collection-heading"><div><span class="account-eyebrow">مجموعتك · هويتك</span><h3 id="collection-heading">لمستك الخاصة فاللمة</h3><p>عاين مقتنياتك واختار المظهر اللي كيشبه ليك.</p><div class="collection-totals"><span><bdi>${n(ownedCount)}</bdi> فالمجموعة</span><span><bdi>${n(equippedCount)}</bdi> مفعّلين</span></div></div><img src="/images/card-back-emerald-v2.png" alt="" class="collection-intro-art"></section>
      <div class="collection-overview"><section class="xp-summary" aria-label="المستوى والتجربة"><div>${i('Sparkles')}<strong>المستوى <bdi>${n(data.level)}</bdi></strong><span><bdi>${n(data.xp)} XP</bdi></span></div><progress max="100" value="${data.xp%100}" aria-label="التقدم للمستوى الجاي"></progress><small><bdi>${n(data.next-data.xp)} XP</bdi> للمستوى الجاي · الربح 30، الخسارة 10</small></section><button class="collection-gem-pocket" data-view="shop" aria-label="متجر الجواهر، رصيدك ${n(data.gems)} جوهرة">${i('Gem')}<span><strong><bdi>${n(data.gems)}</bdi></strong><small>جوهرة · المتجر</small></span>${i('ChevronLeft')}</button></div>
      ${data.admin?`<section class="admin-self-style" aria-labelledby="admin-style-heading"><h3 id="admin-style-heading">إطار حساب الإدارة</h3><div>${[['auto','تلقائي'],['gold','ذهبي'],['silver','فضي'],['none','بلا إطار']].map(([key,label])=>`<button class="secondary" data-self-badge="${key}" aria-pressed="${data.badge===key}">${i(key==='none'?'CircleOff':'Crown')}${label}</button>`).join('')}</div></section>`:''}
      <section class="collection-catalog" aria-labelledby="collection-catalog-heading"><div class="account-section-heading"><h3 id="collection-catalog-heading">خزانة المقتنيات</h3><span class="collection-result-count" aria-live="polite"></span></div><div class="collection-controls"><div class="collection-tabs" role="group" aria-label="نوع المقتنيات">${slots.map(([slot,label])=>`<button data-collection-slot="${slot}" aria-pressed="${(this.collectionSlot || '')===slot}">${label}</button>`).join('')}</div><div class="collection-rarity-control"><label for="collection-rarity">الندرة</label><select id="collection-rarity">${[['','كل الندرات'],...Object.entries(rarityNames)].map(([key,label])=>`<option value="${key}" ${this.rarity===key?'selected':''}>${label}</option>`).join('')}</select></div></div>
      <section id="collection-preview" class="cosmetic-preview" role="region" aria-labelledby="cosmetic-preview-title" tabindex="-1" hidden></section>
      <div class="collectible-grid">${data.items.map(c=>{
        const owned=data.owned.includes(c.id),active=data.equipped[c.slot]===c.id;
        const buyable=!owned && !!c.price && !c.giftOnly;
        const available=owned || (buyable && data.gems>=c.price);
        const state=active?'مفعّل':owned?'فمجموعتك':buyable?'متاح للشراء':'مقفول';
        const requirement=c.giftOnly?'هدية الإدارة فقط':c.price?`${n(c.price)} جوهرة`:c.level===1?'ضمن المجموعة الأساسية':`كيتحل فالمستوى ${n(c.level)}`;
        const action=active?'نحيد التفعيل':owned?'نفعّل':buyable?(available?'نشري':'الجواهر ما كافياش'):'مقفول';
        return `<article class="collectible rarity-${e(c.rarity)} ${active?'is-equipped':''}" data-ownership="${active?'equipped':owned?'owned':'locked'}" aria-labelledby="item-${e(c.id)}"><div class="collectible-art">${this.collectionArt(c)}</div><div class="collectible-labels"><small class="rarity-label">${e(rarityNames[c.rarity] || c.rarity)}</small><span class="collection-state">${i(active?'Check':owned?'CheckCheck':buyable?'Gem':'LockKeyhole')}${state}</span></div><h3 id="item-${e(c.id)}" dir="auto">${e(c.name)}</h3><span class="collectible-requirement">${requirement}</span><div class="collectible-actions"><button class="text-button" data-cosmetic-preview="${e(c.id)}" aria-controls="collection-preview" aria-label="معاينة ${e(c.name)}">${i('Eye')} معاينة</button><button class="secondary" ${buyable?`data-buy="${e(c.id)}"`:`data-equip="${e(c.id)}" data-remove="${active}" aria-pressed="${active}"`} ${available?'':'disabled'} aria-label="${action} · ${e(c.name)}">${i(active?'Check':owned?'Plus':buyable?'Gem':'LockKeyhole')}${action}</button></div></article>`;
      }).join('')}</div><div class="collection-empty account-empty" hidden>${i('Search')}<h3>ما كاين حتى مقتنى بهاد الاختيار</h3><p>بدّل النوع أو الندرة باش تشوف باقي المجموعة.</p></div></section>
      <section class="collection-appearance" aria-labelledby="appearance-heading"><div class="account-section-heading"><h3 id="appearance-heading">مظهر اللعب والحركة</h3>${i('SlidersHorizontal')}</div><p>اختار الجودة وحافة الكارطات والحركة اللي كتناسب جهازك.</p>${cosmeticControls(data.cosmeticSettings,i)}</section>`;
    this.filterCollection();
  }
  renderWallet(data,content) {
    const e=this.esc,i=this.icon,n=value=>this.number(value);
    const stamp=at=>`<time datetime="${e(new Date(at).toISOString())}">${e(new Date(at).toLocaleString('ar-MA-u-nu-latn',{dateStyle:'medium',timeStyle:'short'}))}</time>`;
    const amount=value=>`<b class="${value>=0?'credit':'debit'}"><bdi dir="ltr">${value>0?'+':''}${n(value)}</bdi></b>`;
    const empty=text=>`<p class="account-empty">${text}</p>`;
    const entries=data.entries,gifts=data.gifts || [],gems=data.gemLedger || [];
    const coinNames={welcome:'هدية البداية',opening:'الرصيد قبل السجل',adjustment:'تعديل الرصيد','gem-exchange':'تبديل كوينز بجواهر','game-entry':'دخول الجولة','game-result':'نتيجة الجولة','coin-payment':'شراء كوينز بالتحويل','admin-credit':'زيادة رصيد الإدارة'};
    const gemNames={exchange:'باقة جواهر',sent:'هدية مصيفطة',received:'هدية توصّلتي بها',collectible:'شراء مقتنى','admin-credit':'زيادة رصيد الإدارة'};
    const level=this.getUser()?.progression?.level;
    content.innerHTML=`<section class="account-intro wallet-intro" aria-labelledby="wallet-heading"><div><span class="account-eyebrow">رصيدك وحركاتك</span><h3 id="wallet-heading">فين مشاو الكوينز؟</h3><p>تابع كوينز اللعب والجواهر والهدايا من مكان واحد.</p></div>${level?`<span class="wallet-level">${i('Sparkles')}المستوى <bdi>${n(level)}</bdi></span>`:''}</section>
      <div class="wallet-balances"><section class="wallet-summary" aria-label="رصيد الكوينز">${i('Coins')}<div><span>كوينز ديال اللعب</span><strong><bdi>${n(data.balance)}</bdi></strong></div></section><section class="wallet-gems" aria-label="رصيد الجواهر">${i('Gem')}<div><span>الجواهر</span><strong><bdi>${n(data.gems)}</bdi></strong></div></section></div>
      <button class="wallet-shop-link menu-row" data-view="shop">${i('Store')}<span>متجر الجواهر<small>بدّل كوينز اللعب بباقات الجواهر</small></span>${i('ChevronLeft')}</button>
      <button class="wallet-shop-link menu-row" data-view="coin-payments">${i('Coins')}<span>نشري كوينز<small>شوف الباقات وتتبع طلبات التحويل</small></span>${i('ChevronLeft')}</button>
      <aside class="payment-status"><p>${i('ShieldCheck')}الكوينز عملة افتراضية ديال اللعب</p><small>السحب النقدي ما متاحش. ما تصيفطش معلومات البطاقة ولا كلمة السر.</small></aside>
      <div class="wallet-history"><section aria-labelledby="coin-history-heading"><div class="account-section-heading"><h3 id="coin-history-heading">سجل المحفظة</h3><span>${n(entries.length)} عملية</span></div>${data.legacy?'<p class="muted">الرصيد القديم محفوظ. العمليات الجاية غادي تبان هنا.</p>':''}<div class="wallet-entries">${entries.map(t=>`<article><span class="ledger-symbol">${i(t.amount>=0?'ArrowDownLeft':'ArrowUpRight')}</span><div class="ledger-copy"><strong>${e(coinNames[t.type] || t.type)}</strong>${stamp(t.at)}</div><div class="ledger-amount">${amount(t.amount)}<small>الرصيد <bdi>${n(t.balance)}</bdi></small></div></article>`).join('') || empty('ما كايناش عمليات جديدة')}</div></section>
      <section aria-labelledby="gem-history-heading"><div class="account-section-heading"><h3 id="gem-history-heading">حساب الجواهر</h3><span>${n(gems.length)} عملية</span></div><div class="wallet-entries">${gems.map(t=>`<article><span class="ledger-symbol">${i('Gem')}</span><div class="ledger-copy"><strong>${e(gemNames[t.type] || t.type)}</strong>${t.name?`<small><bdi>${e(t.name)}</bdi></small>`:''}${stamp(t.at)}</div><div class="ledger-amount">${amount(t.amount)}<small>جوهرة</small></div></article>`).join('') || empty('العمليات الجديدة ديال الجواهر غادي تبان هنا')}</div></section>
      <section aria-labelledby="gift-history-heading"><div class="account-section-heading"><h3 id="gift-history-heading">الهدايا بالجواهر</h3><span>${n(gifts.length)} هدية</span></div><div class="wallet-entries">${gifts.map(g=>`<article><span class="ledger-symbol">${i('Gift')}</span><div class="ledger-copy"><strong>${e({spark:'نجمة اللمة',crown:'تاج الصحاب',royal:'هدية ملكية'}[g.gift] || g.gift)}</strong>${stamp(g.at)}</div><div class="ledger-amount">${amount(-g.price)}<small>جوهرة</small></div></article>`).join('') || empty('ما صيفطتي حتى هدية دابا')}</div></section></div>`;
  }
  inbox(data) {
    this.inboxData=data;
    // Conversation rows remain separate from the searchable public profiles.
    const target = this.dialog.querySelector(".inbox-list");
    if (!target) return;
    const query = (this.dialog.querySelector('#inbox-search')?.value || '').trim().toLowerCase();
    target.innerHTML =
      data.conversations.filter(c=>c.name.toLowerCase().includes(query))
        .map(
          (c) =>
            `<button class="inbox-row" data-scope="${this.esc(c.id)}" ${c.blocked ? "disabled" : ""}><span class="avatar">${avatar(c, this.esc, this.icon)}${c.online ? '<span class="presence-dot" title="متاصل دابا"></span>' : ""}</span><span class="inbox-copy"><bdi>${this.esc(c.name)}</bdi><small dir="auto">${this.esc(c.preview)}</small></span><span class="inbox-meta"><time>${new Date(c.last).toLocaleTimeString("ar-MA-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}</time>${c.unread ? `<strong class="unread-count">${c.unread}</strong>` : ""}</span></button>`,
        )
        .join("") ||
      `<div class="social-empty">${this.icon(query ? 'Search' : 'MessagesSquare')}<p>${query ? 'ما لقينا حتى محادثة بهاد السمية' : 'المحادثات الخاصة ديالك غادي تبان هنا'}</p>${query ? '' : '<button class="secondary" data-view="search">نقلب على لاعب</button>'}</div>`;
    for(const row of target.querySelectorAll('[data-scope]')) {
      const c=data.conversations.find(c=>c.id===row.dataset.scope);
      const label=document.createElement('small');label.className=`inbox-presence ${c.online?'is-online':''}`;label.textContent=c.online?'متاصل دابا':'ما متاصلش';row.querySelector('.inbox-copy').append(label);
      if(c.receipt){const receipt=document.createElement('span');receipt.className=`message-receipt ${c.receipt==='read'?'is-read':''}`;receipt.innerHTML=this.icon(c.receipt==='read'?'CheckCheck':'Check');receipt.title=c.receipt==='read'?'تقراّت':'تسيفطات';row.querySelector('.inbox-meta').append(receipt);}
    }
  }
  filterCollection() {
    let visible=0;
    for(const [index,card] of [...this.dialog.querySelectorAll('.collectible-grid > article')].entries()) {
      const item=this.collectionItems[index];card.hidden=!!((this.collectionSlot && item.slot!==this.collectionSlot) || (this.rarity && item.rarity!==this.rarity));
      if(!card.hidden)visible++;
    }
    for(const button of this.dialog.querySelectorAll('[data-collection-slot]'))button.setAttribute('aria-pressed',String(button.dataset.collectionSlot===(this.collectionSlot || '')));
    const count=this.dialog.querySelector('.collection-result-count');if(count)count.textContent=`${this.number(visible)} من ${this.number(this.collectionItems.length)}`;
    const empty=this.dialog.querySelector('.collection-empty');if(empty)empty.hidden=visible>0;
  }
  paintFeed() {
    const e=this.esc,i=this.icon,n=value=>this.number(value);
    const filters=[['','الكل'],['news','الأخبار'],['collection','مقتنيات'],['gifts','هدايا'],['likes','إعجابات'],['friends','الصحاب'],['invitations','دعوات اللعب'],['tournament','البطولات']];
    const visible=this.feed.filter(entry=>!this.feedFilter || (entry.kind || 'news')===this.feedFilter);
    this.dialog.querySelector('.lounge-content').innerHTML=`<section class="account-intro news-intro" aria-labelledby="news-heading"><span class="news-seal">${i('Newspaper')}</span><div><span class="account-eyebrow">أخبار اللمة</span><h3 id="news-heading">كل جديد يهمّك</h3><p>مستجدات اللعب، مقتنياتك وهدايا الصحاب.</p></div></section><section class="news-stream" aria-labelledby="news-stream-heading"><div class="account-section-heading"><h3 id="news-stream-heading">${e(filters.find(([id])=>id===(this.feedFilter || ''))?.[1] || 'الأخبار')}</h3><span aria-live="polite">${n(visible.length)} تحديث</span></div><div class="feed-filters" role="group" aria-label="نوع الأخبار">${filters.map(([id,name])=>`<button data-feed-filter="${id}" aria-pressed="${(this.feedFilter || '')===id}">${name}<span>${n(this.feed.filter(entry=>!id || (entry.kind || 'news')===id).length)}</span></button>`).join('')}</div><div class="activity-feed">${visible.map(entry=>`<article class="news-entry" data-kind="${e(entry.kind || 'news')}"><span class="feed-symbol">${i(entry.icon || ({likes:'Heart',gifts:'Gift',collection:'Crown'}[entry.kind] || 'Megaphone'))}</span><div class="news-copy"><div class="news-meta"><span>${e(filters.find(([id])=>id===(entry.kind || 'news'))?.[1] || 'الأخبار')}</span><time ${entry.at?`datetime="${e(new Date(entry.at).toISOString())}"`:''}>${e(entry.date)}</time></div><h3 dir="auto">${e(entry.title)}</h3><p dir="auto">${e(entry.text)}</p></div></article>`).join('') || `<div class="account-empty">${i('Newspaper')}<h3>ما كاين حتى جديد هنا دابا</h3><p>اختار فئة أخرى باش تشوف باقي المستجدات.</p></div>`}</div></section>`;
    [...this.dialog.querySelectorAll('.news-entry')].forEach((node,index)=>{
      const entry=visible[index],copy=node.querySelector('.news-copy');
      if(entry.kind==='tournament' && entry.tournament)copy.insertAdjacentHTML('beforeend',`<button class="secondary" data-open-tournament="${e(entry.tournament)}">${i('Trophy')}مسار البطولة</button>`);
      if(entry.kind==='invitations' && entry.room)copy.insertAdjacentHTML('beforeend',`<button class="secondary" data-invite-join="${e(entry.room)}" ${entry.expires<Date.now()?'disabled':''}>${i('Gamepad2')} ${entry.expires<Date.now()?'سالات الدعوة':'ندخل للطابلة'}</button>`);
      else if(entry.actor)copy.insertAdjacentHTML('beforeend',`<button class="text-button" data-visit-profile="${e(entry.actor)}">${i('UserRound')} نشوف البروفايل</button>`);
    });
    // Keep keyboard focus on the chosen category after replacing the feed.
    if(this.feedFilter!==undefined)[...this.dialog.querySelectorAll('[data-feed-filter]')].find(button=>button.dataset.feedFilter===this.feedFilter)?.focus({preventScroll:true});
  }
  profiles(rows,ranked=false) {
    const target=this.dialog.querySelector('.profile-results');if(!target)return;
    target.innerHTML=rows.map(u=>`<article class="public-profile"><span class="avatar">${avatar(u,this.esc,this.icon)}</span><div><h3><bdi>${this.esc(u.name)}</bdi>${ranked?`<small>#${u.rank}</small>`:''}</h3><p>${u.points} نقطة · ${u.wins} ربحات · المستوى ${u.progression.level}</p>${u.bio?`<p dir="auto">${this.esc(u.bio)}</p>`:''}</div>${u.id!==this.getUser()?.id?`<button class="icon-button" data-message-user="${this.esc(u.id)}" title="رسالة خاصة" aria-label="نصيفط لـ ${this.esc(u.name)}">${this.icon('Send')}</button>`:''}</article>`).join('') || '<p class="muted">ما كاين حتى لاعب هنا دابا</p>';
    [...target.querySelectorAll('.public-profile')].forEach((card,index)=>{
      const u=rows[index];
      const preview=card.querySelector('.avatar');const button=document.createElement('button');button.className='profile-visit';button.dataset.visitProfile=u.id;button.title='نشوف البروفايل';button.setAttribute('aria-label',button.title);preview.replaceWith(button);button.append(preview);
      card.insertAdjacentHTML('beforeend',`<div class="profile-social-actions"><span class="peer-presence ${u.online?'is-online':''}">${u.online?'متاصل دابا':'ما متاصلش'}</span><button class="secondary" data-like="${this.esc(u.id)}" aria-pressed="${u.liked}" ${u.id===this.getUser()?.id?'disabled':''} title="إعجاب">${this.icon('Heart')}${u.likes || 0}</button>${u.id!==this.getUser()?.id?`<button class="secondary" data-gift-user="${this.esc(u.id)}" data-gift-name="${this.esc(u.name)}">${this.icon('Gift')} نهدي</button>`:''}<small>${u.giftsReceived || 0} هدايا</small></div>`);
    });
  }
}
