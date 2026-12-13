import {avatar} from './social.js';

const labels={registration:'التسجيل مفتوح',live:'خدامة دابا',completed:'مكتملة',cancelled:'ملغاة'};
const gameNames={ronda:'الرونضة',carta:'هز جوج',dama:'الضامة',tictactoe:'إكس أو'};
const roundName=size=>size===1?'النهائي':size===2?'نصف النهائي':size===4?'ربع النهائي':`دور ${size*2}`;
export class Tournaments {
  constructor({api,icon,esc,getUser,enter,refresh}) {
    Object.assign(this,{api,icon,esc,getUser,enter,refresh});
    this.filter='live';this.kind='all';this.query='';this.generation=0;
    this.dialog=document.createElement('dialog');this.dialog.className='tournaments-dialog';
    this.dialog.dir='rtl';this.dialog.setAttribute('aria-labelledby','tournaments-title');
    this.dialog.game11Back=()=>this.id?this.open():this.dialog.close();
    document.body.append(this.dialog);
    this.dialog.addEventListener('close',()=>{if(!this.dialog.open){clearInterval(this.timer);this.generation++;this.setFullView(false);}});
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.dialog.game11Back();});
    this.resize=new ResizeObserver(()=>this.fitBracket());this.resize.observe(this.dialog);
    this.dialog.addEventListener('click',e=>{
      e.stopPropagation();const b=e.target.closest('button');if(!b || b.disabled)return;
      this.act(b).catch(error=>this.error(error));
    });
    this.dialog.addEventListener('submit',e=>{
      e.preventDefault();e.stopPropagation();this.create(e.target).catch(error=>this.error(error));
    });
    this.dialog.addEventListener('change',e=>{if(e.target.name==='filter-kind'){this.kind=e.target.value;this.paint();}});
    this.dialog.addEventListener('input',e=>{
      if(e.target.name!=='tournament-search')return;
      this.query=e.target.value;
      this.dialog.querySelector('.tournament-list').innerHTML=this.cards();
      this.updateResults();
    });
    this.dialog.addEventListener('keydown',e=>{
      const tab=e.target.closest('[data-filter]');
      if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const tabs=[...this.dialog.querySelectorAll('[role=tab]')],index=tabs.indexOf(tab);
      const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowLeft'?1:-1)+tabs.length)%tabs.length;
      this.filter=tabs[next].dataset.filter;this.paint();
      this.dialog.querySelector(`[role=tab][data-filter="${this.filter}"]`)?.focus();
    });
  }
  error(error) {const box=this.dialog.querySelector('[role=status]');if(box){box.textContent=error.message;box.classList.add('error');}}
  async open(id=null) {
    clearInterval(this.timer);if(this.id!==id){this.zoom=null;this.autoView=true;}this.id=id;const generation=++this.generation;
    if(!id)this.setFullView(false);
    this.dialog.innerHTML=`<header><button class="icon-button" data-back aria-label="نرجع" title="نرجع">${this.icon('ArrowRight')}</button><div><small>لمة مغربية · المنافسة</small><h2 id="tournaments-title">بطولات الإقصاء</h2></div><button class="icon-button" data-reload aria-label="نحدث" title="نحدث">${this.icon('RefreshCw')}</button></header><p role="status" aria-live="polite"></p><div class="tournament-body" aria-busy="true"><div class="tournament-empty" role="status">${this.icon('Trophy')}<h3>كنحمّلو البطولات…</h3><p>المسابقات والمشاركين غادي يبانو هنا.</p></div></div>`;
    if(!this.dialog.open)this.dialog.showModal();
    await this.load(generation);
    if(generation===this.generation && this.dialog.open)this.timer=setInterval(()=>{
      if(!document.hidden && !this.busy && !this.dialog.querySelector('form'))this.load(generation,true);
    },6000);
  }
  async load(generation=this.generation,quiet=false) {
    try {
      const data=await this.api('/tournaments'+(this.id?'/'+this.id:''));
      if(generation!==this.generation || !this.dialog.open)return;
      const changed=JSON.stringify(data)!==JSON.stringify(this.data);this.data=data;
      if(!quiet || changed)this.paint();
      this.dialog.querySelector('[role=status]').textContent='';
    } catch(error) {
      if(generation!==this.generation || !this.dialog.open)return;
      this.error(error);
      if(!quiet)this.dialog.querySelector('.tournament-body').innerHTML=`<button class="secondary" data-reload>${this.icon('RefreshCw')} نعاود المحاولة</button>`;
    } finally {if(generation===this.generation)this.dialog.querySelector('.tournament-body')?.setAttribute('aria-busy','false');}
  }
  paint() {
    const content=this.dialog.querySelector('.tournament-body'),scroll=content.scrollTop;
    const active=document.activeElement,focusName=content.contains(active)?active.name:null,focusFilter=active?.getAttribute('data-filter');
    const selection=focusName==='tournament-search'?[active.selectionStart,active.selectionEnd]:null;
    const viewport=content.querySelector('.bracket-viewport'),pan=viewport?{x:viewport.scrollLeft,y:viewport.scrollTop}:null;
    content.innerHTML=this.id?this.detail(this.data.tournament):this.list();content.scrollTop=scroll;
    if(focusName){const next=content.querySelector(`[name="${focusName}"]`);next?.focus({preventScroll:true});if(selection)next?.setSelectionRange(...selection);}
    else if(focusFilter)content.querySelector(`[role=tab][data-filter="${focusFilter}"]`)?.focus({preventScroll:true});
    if(this.id&&this.data.tournament.rounds.length&&this.autoView){this.autoView=false;this.setFullView(true);}
    this.fitBracket();
    if(pan){const next=content.querySelector('.bracket-viewport');if(next){next.scrollLeft=pan.x;next.scrollTop=pan.y;}}
  }
  setFullView(enabled) {
    this.fullView=enabled;this.dialog.classList.toggle('bracket-fullview',enabled);
    window.Game11Native?.setLandscape(enabled||document.body.classList.contains('ship-mode'));
    if(!enabled){
      if(this.lockedOrientation){screen.orientation?.unlock?.();this.lockedOrientation=false;}
      if(this.ownsFullscreen&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.().catch(()=>{});
      this.ownsFullscreen=false;
    }
    requestAnimationFrame(()=>this.fitBracket());
  }
  async fullscreen() {
    this.zoom=null;this.setFullView(true);
    if(!window.Game11Native){
      try {if(!document.fullscreenElement){await document.documentElement.requestFullscreen();this.ownsFullscreen=true;}}
      catch {/* Full viewport remains available when fullscreen is unsupported. */}
      if(!this.dialog.open||!this.fullView){this.setFullView(false);return;}
      try {await screen.orientation?.lock?.('landscape');this.lockedOrientation=true;}catch {}
      if(!this.dialog.open||!this.fullView){this.setFullView(false);return;}
    }
    this.fitBracket();
  }
  fitBracket() {
    const viewport=this.dialog.querySelector('.bracket-viewport'),canvas=this.dialog.querySelector('.bracket-canvas');
    if(!viewport||!canvas)return;
    const width=Number(canvas.dataset.width),height=Number(canvas.dataset.height);
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    for(const node of canvas.querySelectorAll('[data-x]')){
      node.style.left=node.dataset.x+'px';node.style.width=node.dataset.w+'px';
      if(node.dataset.y)node.style.top=node.dataset.y+'px';
    }
    const padding=getComputedStyle(viewport);
    const fit=Math.min(1,(viewport.clientWidth-24)/width,(viewport.clientHeight-parseFloat(padding.paddingTop)-parseFloat(padding.paddingBottom))/height);
    this.fitScale=Math.max(.1,fit);const scale=this.zoom??this.fitScale;
    canvas.style.transform=`scale(${scale})`;
    const extent=canvas.parentElement;extent.style.width=`${width*scale}px`;extent.style.height=`${height*scale}px`;
    const label=this.dialog.querySelector('[data-zoom-label]');if(label)label.textContent=Math.round(scale*100)+'%';
  }
  bracket(t) {
    const stages=Math.log2(t.capacity),column=210,gap=30,center=240;
    const width=(stages-1)*2*(column+gap)+center,height=Math.max(360,t.capacity/4*132),nodes=[],lines=[];
    const match=(m,n)=>`<article class="bracket-match ${m?.status||'pending'}"><small>مباراة ${n+1}${m?' · '+({ready:'بانتظار الاستعداد',playing:'جارية',finished:'مكتملة'}[m.status]):''}</small>${this.player(m?.players[0],!!m?.winner&&m.winner===m.players[0]?.id)}${this.player(m?.players[1],!!m?.winner&&m.winner===m.players[1]?.id)}</article>`;
    for(let side=0;side<2;side++)for(let round=0;round<stages-1;round++){
      const count=t.capacity/2**(round+2),x=side?width-column-round*(column+gap):round*(column+gap);
      nodes.push(`<h3 class="bracket-stage" data-x="${x}" data-w="${column}">${roundName(count*2)}</h3>`);
      for(let n=0;n<count;n++){
        const y=40+(n+.5)*(height-40)/count,index=n+side*count;
        nodes.push(`<div class="bracket-node" data-x="${x}" data-y="${y-54}" data-w="${column}">${match(t.rounds[round]?.[index],index)}</div>`);
        const endY=round===stages-2?height/2:40+(Math.floor(n/2)+.5)*(height-40)/(count/2);
        const startX=side?x:x+column,endX=side?x-gap:x+column+gap,mid=(startX+endX)/2;
        lines.push(`<path d="M ${startX} ${y} H ${mid} V ${endY} H ${endX}"/>`);
      }
    }
    const finalX=(stages-1)*(column+gap);
    return `<section class="bracket-shell"><div class="bracket-toolbar"><h2>مسار الإقصاء</h2><div><button class="icon-button" data-zoom="out" title="تصغير" aria-label="تصغير">${this.icon('Minus')}</button><output data-zoom-label></output><button class="icon-button" data-zoom="in" title="تكبير" aria-label="تكبير">${this.icon('Plus')}</button><button class="icon-button" data-zoom="fit" title="عرض المسار كاملا" aria-label="عرض المسار كاملا">${this.icon('Scan')}</button><button class="icon-button" data-fullscreen title="ملء الشاشة" aria-label="ملء الشاشة">${this.icon('Maximize')}</button><button class="icon-button" data-details title="تفاصيل البطولة" aria-label="تفاصيل البطولة">${this.icon('List')}</button></div></div><div class="bracket-viewport" tabindex="0" aria-label="مسار مباريات البطولة"><div class="bracket-extent"><div class="tournament-bracket bracket-canvas" data-width="${width}" data-height="${height}"><svg class="bracket-connectors" width="${width}" height="${height}" aria-hidden="true">${lines.join('')}</svg>${nodes.join('')}<section class="bracket-final" data-x="${finalX}" data-w="${center}"><h3>النهائي</h3>${match(t.rounds[stages-1]?.[0],0)}<img src="/images/tournament-trophy.png" alt="كأس البطولة">${t.winner?`<div class="bracket-champion"><small>بطل البطولة</small>${this.player(t.winner,true)}</div>`:'<p>من يتوج باللقب؟</p>'}</section></div></div></div></section>`;
  }
  player(p,winner=false) {
    return `<div class="bracket-player ${winner?'is-winner':''}">${p?avatar(p,this.esc,this.icon):this.icon('UserRound')}<bdi>${p?this.esc(p.name):'بانتظار المتأهل'}</bdi>${winner?this.icon('Crown'):''}</div>`;
  }
  list() {
    const {icon:i,esc:e}=this;
    return `<section class="tournament-heading"><div><small>التحدي كيبدا من هنا</small><h1>شكون غادي يدي اللقب؟</h1><p>الرونضة · هز جوج · الضامة · إكس أو</p><button class="primary" data-discover>${i('Trophy')} نكتشف البطولات اللي جاية</button></div></section>
      <div class="tournament-section-heading"><h2>شوف البطولات</h2><span>التسجيل فابور</span></div>
      <div class="tournament-tools"><label class="tournament-search">اسم البطولة<div>${i('Search')}<input name="tournament-search" type="search" dir="auto" maxlength="80" placeholder="نقلب على بطولة…" value="${e(this.query)}" aria-label="نقلب على بطولة"></div></label><label>اللعبة<select name="filter-kind">${[['all','جميع الألعاب'],...Object.entries(gameNames)].map(([k,n])=>`<option value="${k}" ${k===this.kind?'selected':''}>${n}</option>`).join('')}</select></label>${this.data.isAdmin?`<button class="secondary" data-create-tournament>${i('Plus')} بطولة جديدة</button>`:''}</div>
      <div class="tournament-tabs" role="tablist" aria-label="حالة البطولات">${[['live','خدامة دابا'],['registration','اللي جاية'],['history','اللي دازت']].map(([k,n])=>`<button id="tournament-tab-${k}" role="tab" aria-controls="tournament-results" aria-selected="${this.filter===k}" tabindex="${this.filter===k?'0':'-1'}" data-filter="${k}">${n}<span>${this.data.tournaments.filter(t=>(this.kind==='all'||t.kind===this.kind)&&(k==='history'?['completed','cancelled'].includes(t.status):t.status===(k==='registration'?'registration':'live'))).length}</span></button>`).join('')}</div>
      <p class="tournament-result-count" aria-live="polite">${this.filtered().length.toLocaleString('ar-MA-u-nu-latn')} بطولة</p><section id="tournament-results" class="tournament-list" role="tabpanel" aria-labelledby="tournament-tab-${this.filter}">${this.cards()}</section>`;
  }
  filtered() {
    const query=this.query.trim().toLocaleLowerCase();
    return this.data.tournaments.filter(t=>(this.filter==='history'?['completed','cancelled'].includes(t.status):t.status===(this.filter==='registration'?'registration':'live'))&&(this.kind==='all'||t.kind===this.kind)&&(!query||t.name.toLocaleLowerCase().includes(query)));
  }
  updateResults() {this.dialog.querySelector('.tournament-result-count').textContent=`${this.filtered().length.toLocaleString('ar-MA-u-nu-latn')} بطولة`;}
  cards() {
    const {icon:i,esc:e}=this,list=this.filtered();
    return list.length?list.map(t=>`<article class="tournament-card"><div class="tournament-medal"><img src="/images/tournament-trophy.png" alt="" loading="lazy"></div><div><span class="tournament-status ${t.status}">${labels[t.status]}</span><h3 dir="auto">${e(t.name)}</h3><p>${gameNames[t.kind]} · <bdi>${t.count}/${t.capacity}</bdi> مشارك${t.joined?' · مسجل':''}</p>${t.status==='registration'?`<progress max="${t.capacity}" value="${t.count}" aria-label="المشاركون المسجلون"></progress>`:''}${t.winner?`<p>البطل: <bdi>${e(t.winner.name)}</bdi></p>`:''}${t.status==='registration'&&t.startsAt?`<time datetime="${new Date(t.startsAt).toISOString()}">${new Date(t.startsAt).toLocaleString('ar-MA-u-nu-latn')}</time>`:''}</div><button class="secondary" data-tournament="${e(t.id)}" aria-label="${e(t.name)} · ${t.status==='live'?'مسار البطولة':'تفاصيل البطولة'}">${i(t.status==='live'?'GitBranch':'ArrowLeft')} ${t.status==='live'?'المسار':'التفاصيل'}</button></article>`).join(''):`<div class="tournament-empty">${i(this.query.trim()?'Search':'Trophy')}<h3>${this.query.trim()?'ما لقينا حتى بطولة بهاد الاسم':this.filter==='live'?'ما كاينة بطولة جارية دابا':this.filter==='registration'?'ما كاينة بطولة مفتوحة للتسجيل':'مازال ما كاين سجل بطولات'}</h3><p>${this.query.trim()?'بدل الاسم ولا رجع لجميع البطولات.':'تقدر تبدل اللعبة أو تشوف حالة أخرى.'}</p>${this.query.trim()||this.kind!=='all'?`<button class="secondary" data-clear-search>${i('RotateCcw')} نمسح البحث والتصفية</button>`:this.filter==='live'?'<button class="secondary" data-discover>نشوف البطولات اللي جاية</button>':''}</div>`;
  }
  detail(t) {
    const {esc:e,icon:i}=this,me=this.getUser().id;
    const myMatch=t.rounds.flat().find(m=>m.players.some(p=>p.id===me)&&['ready','playing'].includes(m.status));
    const myReady=myMatch?.ready.includes(me);
    return `<section class="tournament-detail-title"><span class="tournament-status ${t.status}">${labels[t.status]}</span><h1>${e(t.name)}</h1><p>${gameNames[t.kind]} · ${t.count}/${t.capacity} مشارك</p></section>
      <p class="tournament-rules">التسجيل فابور. كل مباراة: 10 كوينز افتراضية لكل لاعب، والكيس 20 للفائز. التعادل كيرجع الرصيد وكتعاود المباراة. ما كايناش جائزة إضافية للبطولة.</p>
      ${t.winner?`<section class="tournament-champion">${i('Trophy')}<h2>بطل البطولة</h2>${this.player(t.winner,true)}</section>`:''}
      ${t.status==='registration'?`<div class="tournament-actions"><button class="${t.joined?'secondary':'primary'}" data-action="${t.joined?'leave':'join'}" ${!t.joined&&t.count===t.capacity?'disabled':''}>${i(t.joined?'UserMinus':'UserPlus')}${t.joined?'نلغي تسجيلي':'نسجل فالـبطولة'}</button>${this.data.isAdmin?`<button class="primary" data-action="start" ${t.count!==t.capacity||t.startsAt>Date.now()?'disabled':''}>${i('Play')}نبدا البطولة</button>`:''}</div><h2>المشاركون</h2><div class="tournament-entrants">${t.entrants.length?t.entrants.map(p=>this.player(p)).join(''):'<p class="empty">مازال ما تسجل حتى لاعب</p>'}</div>`:''}
      ${myMatch?`<section class="tournament-next"><h2>مباراتك</h2><p>${myMatch.players.map(p=>e(p.name)).join(' / ')}</p>${myMatch.status==='playing'?`<button class="primary" data-enter="${myMatch.room}">${i('Play')}ندخل للمباراة</button>`:`<p>${myMatch.ready.length}/2 مستعدين${myMatch.draws?' · إعادة بعد التعادل':''}</p><button class="${myReady?'secondary':'primary'}" data-ready="${myMatch.id}" data-value="${!myReady}">${i(myReady?'X':'Check')}${myReady?'نلغي الاستعداد':'مستعد · نوافق على 10 كوينز'}</button>`}</section>`:''}
      ${t.rounds.length?this.bracket(t):''}
      ${this.data.isAdmin&&['registration','live'].includes(t.status)?`<details class="tournament-admin"><summary>إدارة البطولة</summary><p>الإلغاء ما كيمسحش نتائج الجولات، وما متاحش أثناء مباراة جارية.</p><button class="secondary danger" data-cancel-confirm>نلغي البطولة</button></details>`:''}`;
  }
  async act(b) {
    if(this.busy)return;
    if(b.hasAttribute('data-back'))return this.dialog.game11Back();
    if(b.hasAttribute('data-reload'))return this.open(this.id);
    if(b.hasAttribute('data-discover')){this.filter='registration';this.query='';this.paint();this.dialog.querySelector('[role=tab][data-filter=registration]')?.focus();return;}
    if(b.hasAttribute('data-clear-search')){this.query='';this.kind='all';this.paint();this.dialog.querySelector('[name=tournament-search]')?.focus();return;}
    if(b.hasAttribute('data-fullscreen'))return this.fullscreen();
    if(b.hasAttribute('data-details')){this.setFullView(false);return;}
    if(b.dataset.zoom){const current=this.zoom??this.fitScale;this.zoom=b.dataset.zoom==='fit'?null:Math.min(1.5,Math.max(this.fitScale,current*(b.dataset.zoom==='in'?1.3:1/1.3)));this.fitBracket();return;}
    if(b.dataset.filter){this.filter=b.dataset.filter;return this.paint();}
    if(b.dataset.tournament)return this.open(b.dataset.tournament);
    if(b.dataset.enter){this.dialog.close();return this.enter(b.dataset.enter);}
    if(b.hasAttribute('data-create-tournament')) {
      this.dialog.querySelector('.tournament-body').innerHTML=`<form class="tournament-create"><h2>بطولة جديدة</h2><label>الاسم<input name="name" required minlength="3" maxlength="60"></label><label>اللعبة<select name="kind">${Object.entries(gameNames).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label><label>عدد المشاركين<select name="capacity">${[4,8,16,32].map(n=>`<option>${n}</option>`).join('')}</select></label><label>موعد البداية (اختياري)<input type="datetime-local" name="startsAt"></label><button class="primary">${this.icon('Plus')}نفتح التسجيل</button><button type="button" class="secondary" data-reload>نلغي</button></form>`;return;
    }
    if(b.hasAttribute('data-cancel-confirm')){b.outerHTML='<button class="secondary danger" data-action="cancel">نأكد إلغاء البطولة</button>';return;}
    if(b.dataset.action||b.dataset.ready) {
      this.busy=true;b.disabled=true;
      try {
        const data=await this.api('/tournaments/'+this.id,b.dataset.ready?{action:'ready',match:b.dataset.ready,ready:b.dataset.value==='true'}:{action:b.dataset.action});
        await this.refresh(true);
        if(data.room){this.dialog.close();await this.enter(data.room);}else await this.load();
      } finally {this.busy=false;b.disabled=false;}
    }
  }
  async create(form) {
    if(this.busy)return;this.busy=true;const b=form.querySelector('button');b.disabled=true;
    try {const f=new FormData(form),r=await this.api('/tournaments',{name:f.get('name'),kind:f.get('kind'),capacity:Number(f.get('capacity')),startsAt:f.get('startsAt')?new Date(f.get('startsAt')).getTime():0});await this.open(r.id);}
    finally {this.busy=false;b.disabled=false;}
  }
}
