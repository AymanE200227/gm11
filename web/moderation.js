import {renderObservation,drawObservation,renderTestGame} from './admin-games.js';
import { renderCoinReview, renderSelfCredit } from './coin-checkout.js';
const states={open:'محلول',reviewing:'قيد المراجعة',resolved:'تعالج',dismissed:'ما ثبتش',answered:'تجاوب',closed:'مسدود'};
const reasons={spam:'سبام وإشهار',abuse:'سبان ولا مضايقة',cheating:'غش فاللعب',other:'سبب آخر'};
const actions={ban:'نحظر الحساب',unban:'نحيد الحظر',mute:'نكتم الدردشة',unmute:'نحيد الكتم',gameBan:'نوقف اللعب',gameUnban:'نرجع اللعب'};
const extraActions={blacian:'نهدي Blacian و10 مستويات مرة وحدة',removeBlacian:'نحيد Blacian',coins:'نبدل الكوينز',resetPassword:'نجدد كلمة السر',removePhoto:'نحيد الصورة',avatar:'نعطي أفاتار',badge:'نبدل شارة اللاعب'};
export class CommunityPanel {
  constructor(api,icon,esc,notify,getUser,getEndpoint=()=>location.origin) {
    Object.assign(this,{api,icon,esc,notify,getUser,getEndpoint});
    this.dialog=document.createElement('dialog');this.dialog.id='community-panel';document.body.append(this.dialog);
    this.dialog.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(b)this.click(b).catch(e=>this.error(e.message));});
    this.dialog.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();this.submit(e.target,e.submitter).catch(e=>this.error(e.message));});
    this.dialog.addEventListener('close',()=>{this.generation++;this.pending=null;this.stopWatching();});
    this.generation=0;
  }
  shell(title,tabs='') {
    this.stopWatching();
    this.generation++;this.pending=null;
    this.dialog.innerHTML=`<div class="community-heading"><div><small>${this.icon('ShieldCheck')} لمة مغربية</small><h2>${title}</h2></div><button type="button" class="icon-button" data-community="refresh" title="نحدث" aria-label="نحدث">${this.icon('RefreshCw')}</button><button type="button" class="icon-button" data-community="close" title="نسد" aria-label="نسد">${this.icon('X')}</button></div>${tabs}<p class="community-error" role="alert"></p><div class="community-body"></div>`;
    if(!this.dialog.open)this.dialog.showModal();
  }
  error(message){const el=this.dialog.querySelector('.community-error');if(el)el.textContent=message;}
  close(){this.adminAudio?.pause();this.dialog.close();this.dialog.innerHTML='';}
  async support() {this.mode='support';this.ticket=null;this.shell('الدعم الخاص');await this.loadSupport();}
  async loadSupport() {
    const generation=this.generation,data=await this.api('/support');if(generation!==this.generation)return;
    this.tickets=data.tickets;const ticket=data.tickets.find(t=>t.id===this.ticket);
    const reply=ticket?`<div class="support-thread"><div class="section-head"><h3>${this.esc(ticket.subject)}</h3><span class="status">${states[ticket.status]}</span></div>${ticket.messages.map(m=>`<div class="support-message ${m.admin?'staff':''}"><small>${m.admin?'الإدارة':'نتا'} · ${this.date(m.at)}</small><p dir="auto">${this.esc(m.text)}</p></div>`).join('')}</div>`:'';
    this.body(`<div class="support-intro">${this.icon('LockKeyhole')} <span>رسائلك خاصة بينك وبين الإدارة</span></div><div class="support-layout"><section class="support-list"><button class="secondary full" data-community="new-ticket">${this.icon('Plus')} طلب جديد</button>${data.tickets.map(t=>`<button class="support-ticket ${t.id===this.ticket?'selected':''}" data-ticket="${t.id}"><strong>${this.esc(t.subject)}</strong><span>${states[t.status]} · ${this.date(t.updated)}</span></button>`).join('')||'<p class="empty">ما عندك حتى طلب</p>'}</section><section class="support-detail">${reply}${ticket?.status==='closed'?'<p class="muted">هاد الطلب تسد. تقدر تفتح طلب جديد.</p>':`<form data-form="support"><input type="hidden" name="id" value="${ticket?.id||''}">${ticket?'':'<label for="support-subject">الموضوع</label><input id="support-subject" name="subject" minlength="3" maxlength="100" required>'}<label for="support-text">${ticket?'الجواب ديالك':'كيفاش نعاونوك؟'}</label><textarea id="support-text" name="text" minlength="3" maxlength="2000" rows="4" required></textarea><button class="primary">${this.icon('Send')} نصيفط للدعم</button></form>`}</section></div>`);
  }
  async admin(tab='users') {
    if(!this.getUser()?.isAdmin)return;
    this.mode='admin';this.tab=tab;this.page=1;this.q='';this.scope='global';this.filter='open';
    this.adminShell();await this.loadAdmin();
  }
  adminShell() {
    const tabs=[['users','Users','الحسابات'],['coin-payments','Coins','الأداء والرصيد'],['games','Eye','الألعاب'],['test','FlaskConical','المختبر'],['reports','Flag','البلاغات'],['chat','MessagesSquare','الدردشة'],['tickets','Headset','الدعم'],['audit','ScrollText','السجل']];
    this.shell('الإدارة',`<div class="admin-summary"></div><div class="admin-tabs" role="tablist">${tabs.map(([id,icon,title])=>`<button role="tab" aria-selected="${id===this.tab}" data-tab="${id}">${this.icon(icon)}${title}</button>`).join('')}</div>`);
  }
  body(html){this.dialog.querySelector('.community-body').innerHTML=html;}
  date(at){return new Date(at).toLocaleString('ar-MA',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});}
  pagination(data){return `<div class="admin-pagination"><button class="icon-button" data-next="${data.page-1}" ${data.page<=1?'disabled':''} title="السابق" aria-label="السابق">${this.icon('ChevronRight')}</button><span>${data.page} / ${data.pages} · ${data.total}</span><button class="icon-button" data-next="${data.page+1}" ${data.page>=data.pages?'disabled':''} title="التالي" aria-label="التالي">${this.icon('ChevronLeft')}</button></div>`;}
  async loadAdmin() {
    const generation=this.generation;
    const stats=await this.api('/admin/overview');if(generation!==this.generation)return;
    this.dialog.querySelector('.admin-summary').innerHTML=`<span>${this.icon('Users')} ${stats.accounts} حساب</span><span>${this.icon('Ban')} ${stats.banned} محظور</span><span>${this.icon('Flag')} ${stats.reports} بلاغ</span><span>${this.icon('Headset')} ${stats.tickets} طلب</span>`;
    const data=this.tab==='test'?{items:[]} : await this.api(`/admin/${this.tab}?page=${this.page}&q=${encodeURIComponent(this.q)}&status=${this.filter}&scope=${encodeURIComponent(this.scope)}`);if(generation!==this.generation)return;
    this.data=data;
    let html='';
    if(this.tab==='test') {
      const sessions=(await this.api('/admin/test-games')).items;
      html=`<form class="test-create" data-form="test-create"><label>اللعبة<select name="kind"><option value="tictactoe">إكس أو</option><option value="dama">الضامة</option><option value="ronda">الرونضة</option><option value="carta">هز جوج</option><option value="among">Among-style</option></select></label><label>التركيبة<select name="mode"><option value="one">1 ضد 1</option><option value="two">4 بلايص</option><option value="many">كثار ضد كثار / 8 بلايص</option></select></label><button class="primary">${this.icon('Play')} نفتح اختبار</button></form><p class="muted">4 بلايص فهز جوج كل واحد كيلعب بوحدو، ماشي فرق. Among-style كيدعم 8 بلايص فالمختبر.</p><div class="test-list">${sessions.map(s=>`<button class="support-ticket" data-test-id="${s.id}"><strong>${this.esc(s.kind)} · ${this.esc(s.mode)}</strong><span>${s.count} بلايص · ${this.date(s.created)}</span></button>`).join('')||'<p class="empty">ما كاين حتى اختبار</p>'}</div>`;
      if(this.testId){const test=await this.api(`/admin/test-games/${this.testId}`);this.testState=test;html=`<button class="text-button" data-community="test-list">${this.icon('ArrowRight')} نرجع للائحة</button><div class="test-panel">${renderTestGame(test,this.esc,this.icon)}</div>`;}
      this.body(html);
      if(this.testState?.kind==='among')drawObservation(this.dialog.querySelector('#test-ship'),this.testState);
    } else if(this.tab==='coin-payments') {
      const balance=await this.api('/admin/self-credit');
      if(generation!==this.generation)return;
      html=renderSelfCredit(balance)+this.filterControl()+renderCoinReview(data,this.esc,this.getUser().id)+this.pagination(data);
    } else if(this.tab==='users') {
      html=`<form class="admin-search" data-form="search"><input name="q" aria-label="نقلب على حساب" placeholder="السميّة ولا اسم الدخول" value="${this.esc(this.q)}" maxlength="100"><button class="secondary" title="نقلب" aria-label="نقلب">${this.icon('Search')}</button></form><div class="admin-rows">${data.items.map(u=>`<div class="admin-row"><div><strong><bdi>${this.esc(u.name)}</bdi></strong><small dir="ltr">@${this.esc(u.id)}</small><span class="account-state ${u.ban?'negative':''}">${u.isAdmin?'إدارة':u.ban?'محظور':u.mute?'الدردشة مكتومة':'عادي'}</span></div><div class="account-score">${u.coins} كوينز<br><small>${u.wins} ربح · ${u.losses} خسارة</small></div><button class="icon-button" data-account="${this.esc(u.id)}" ${u.isAdmin?'disabled':''} title="ندبر الحساب" aria-label="ندبر ${this.esc(u.id)}">${this.icon('UserCog')}</button></div>`).join('')||'<p class="empty">ما لقينا حتى حساب</p>'}</div>${this.pagination(data)}`;
    } else if(this.tab==='games') {
      html=data.items.map(r=>`<div class="admin-row"><div><strong>${this.esc(r.kind)} · ${r.id}</strong><small>${r.count}/${r.capacity} · ${r.status==='playing'?'كتلعب':'كتسنى'}${r.private?' · خاصة':''}</small><p>${r.players.map(p=>this.esc(p.name)).join(' · ')}</p></div><button class="icon-button" data-watch="${r.id}" title="نراقب" aria-label="نراقب">${this.icon('Eye')}</button></div>`).join('')+this.pagination(data);
    } else if(this.tab==='reports') {
      html=this.filterControl()+data.items.map(r=>`<article class="admin-case"><div class="section-head"><strong>${reasons[r.reason]} · <bdi>${this.esc(r.user)}</bdi></strong><span class="status">${states[r.status]}</span></div><p class="muted">من <bdi>${this.esc(r.by)}</bdi> · ${this.date(r.at)} · ${r.scope==='global'?'الدردشة العامة':this.esc(r.scope)}</p>${r.evidence?`<blockquote dir="auto">${this.esc(r.evidence.text||'رسالة صوتية')}</blockquote>`:''}<p dir="auto">${this.esc(r.detail)}</p><div class="case-actions"><button class="secondary" data-account="${this.esc(r.user)}">${this.icon('UserCog')} الحساب</button><button class="secondary" data-scope="${this.esc(r.scope)}">${this.icon('MessagesSquare')} السياق</button></div><form data-form="report-review"><input type="hidden" name="id" value="${r.id}"><label>الحالة<select name="status"><option value="reviewing">قيد المراجعة</option><option value="resolved">تعالج</option><option value="dismissed">ما ثبتش</option></select></label><label>ملاحظة المراجعة<textarea name="note" minlength="3" maxlength="1000" required rows="2">${this.esc(r.note)}</textarea></label><button class="secondary">${this.icon('Check')} نحفظ القرار</button></form></article>`).join('')+this.pagination(data);
      if(!data.total)html=this.filterControl()+'<p class="empty">ما كاين حتى بلاغ</p>';
    } else if(this.tab==='chat') {
      html=`<div class="section-head"><h3>${this.scope==='global'?'الدردشة العامة':`الطابلة ${this.esc(this.scope)}`}</h3>${this.scope!=='global'?'<button class="secondary" data-scope="global">العامة</button>':''}</div><div class="admin-rows">${data.messages.map(m=>`<article class="admin-row"><div><strong><bdi>${this.esc(m.user)}</bdi></strong><small>${this.date(m.at)}</small><p dir="auto">${this.esc(m.text||'رسالة صوتية')}</p>${m.audio&&!m.deleted?`<button class="secondary audio-review" data-community="audio" data-audio="${m.id}">${this.icon('Play')} نسمع الصوت · ${m.audio.duration}s</button>`:''}</div><button class="icon-button" data-delete="${m.id}" ${m.deleted?'disabled':''} title="نحيد الرسالة" aria-label="نحيد الرسالة">${this.icon('Trash2')}</button></article>`).join('')||'<p class="empty">ما كايناش رسائل</p>'}</div>`;
    } else if(this.tab==='tickets') {
      html=this.filterControl()+data.items.map(t=>`<article class="admin-case"><div class="section-head"><h3>${this.esc(t.subject)}</h3><span class="status">${states[t.status]}</span></div><small><bdi>${this.esc(t.user)}</bdi> · ${this.date(t.updated)}</small><details><summary>المحادثة · ${t.messages.length} رسائل</summary>${t.messages.map(m=>`<div class="support-message ${m.admin?'staff':''}"><small>${m.admin?'الإدارة':this.esc(t.user)} · ${this.date(m.at)}</small><p dir="auto">${this.esc(m.text)}</p></div>`).join('')}</details><form data-form="ticket-reply"><input type="hidden" name="id" value="${t.id}"><label>جواب الإدارة<textarea name="text" minlength="3" maxlength="2000" rows="3"></textarea></label><label>الحالة<select name="status"><option value="answered">تجاوب</option><option value="open">يبقى محلول</option><option value="closed">نسد الطلب</option></select></label><button class="primary">${this.icon('Send')} نحفظ ونصيفط</button></form></article>`).join('')+this.pagination(data);
      if(!data.total)html=this.filterControl()+'<p class="empty">ما كاين حتى طلب</p>';
    } else html=`<div class="admin-rows">${data.items.map(a=>`<div class="admin-row"><div><strong>${this.esc(actions[a.action]||a.action)}</strong><small><bdi>${this.esc(a.actor)}</bdi> · ${this.date(a.at)}</small><p><bdi>${this.esc(a.target)}</bdi></p><p dir="auto">${this.esc(a.reason)}</p></div></div>`).join('')||'<p class="empty">السجل باقي خاوي</p>'}</div>${this.pagination(data)}`;
    this.body(html);
  }
  filterControl(){return `<button class="text-button" data-community="filter">${this.icon('ListFilter')}${this.filter==='all'?'غير المحلولين':'نشوف الكل حتى المسدودين'}</button>`;}
  async account(id) {
    const data=await this.api(`/admin/users?q=${encodeURIComponent(id)}`),user=data.items.find(u=>u.id===id);if(!user)throw Error('الحساب ما كاينش');
    this.body(`<button class="text-button" data-community="back">${this.icon('ArrowRight')}نرجع</button><h3><bdi>${this.esc(user.name)} · @${this.esc(user.id)}</bdi></h3>${user.ban?`<p class="negative">محظور: ${this.esc(user.ban.reason)}</p>`:''}${user.mute?`<p>مكتوم: ${this.esc(user.mute.reason)}</p>`:''}<form data-form="moderate"><input type="hidden" name="user" value="${this.esc(id)}"><label>الإجراء<select name="action">${Object.entries(actions).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label><label>المدة<select name="duration"><option value="3600000">ساعة</option><option value="86400000">نهار</option><option value="604800000">سيمانة</option><option value="0">بلا مدة</option></select></label><label>السبب<textarea name="reason" minlength="3" maxlength="300" required rows="3"></textarea></label><button class="primary" ${user.isAdmin?'disabled':''}>${this.icon('ShieldAlert')} نراجع الإجراء</button></form>`);
    if(!user.isAdmin)this.accountTools(user);
  }
  accountTools(user) {
    this.dialog.querySelector('.community-body').insertAdjacentHTML('beforeend', `<form data-form="account-tool"><input type="hidden" name="user" value="${this.esc(user.id)}"><h3>Blacian</h3><label>الهدية<select name="action"><option value="blacian">نهدي الأفاتار والإطار +10 مستويات</option><option value="removeBlacian">نحيد الأفاتار والإطار</option></select></label><p>زيادة المستويات مرة وحدة، ما كتعاودش مع إعادة الهدية.</p><label>السبب<textarea name="reason" minlength="3" maxlength="300" required></textarea></label><button class="secondary">${this.icon('Gift')} نراجع الهدية</button></form>`);
    const hidden=`<input type="hidden" name="user" value="${this.esc(user.id)}">`;
    const reason='<label>السبب<textarea name="reason" minlength="3" maxlength="300" required rows="2"></textarea></label>';
    this.dialog.querySelector('.community-body').insertAdjacentHTML('beforeend',`<section class="admin-account-tools"><h3>الكيس · ${user.coins} كوينز</h3><form data-form="account-tool">${hidden}<input type="hidden" name="action" value="coins"><input type="hidden" name="expectedCoins" value="${user.coins}"><label>نزيد (+) ولا ننقص (-)<input type="number" name="delta" min="-1000000" max="1000000" step="1" required></label>${reason}<button class="secondary">${this.icon('Coins')} نراجع الرصيد</button></form><h3>كلمة السر والصورة</h3><form data-form="account-tool">${hidden}<label>الإجراء<select name="action"><option value="resetPassword">رابط جديد لكلمة السر</option><option value="removePhoto">نحيد الصورة</option></select></label>${reason}<button class="secondary">${this.icon('ShieldCheck')} نراجع</button></form><h3>أفاتار مميز</h3><form data-form="account-tool">${hidden}<input type="hidden" name="action" value="avatar"><fieldset class="avatar-options"><legend>الرمز</legend>${['Crown','Flame','Star','Sparkles','Shield'].map((name,i)=>`<label title="${name}"><input type="radio" name="avatarIcon" value="${name}" ${i===0?'checked':''}><span>${this.icon(name)}</span></label>`).join('')}</fieldset><fieldset class="avatar-options"><legend>اللون</legend>${['gold','rose','sky','violet','mint','teal'].map((color,i)=>`<label title="${color}"><input type="radio" name="avatarColor" value="${color}" ${i===0?'checked':''}><span class="color-swatch avatar-${color}"></span></label>`).join('')}</fieldset>${reason}<button class="secondary">${this.icon('Sparkles')} نراجع الأفاتار</button></form><h3>شارة اللاعب</h3><p class="muted">${user.badge==='gold'?'شارة ذهبية':user.badge==='silver'?'شارة فضية':'ما كايناش'} · ${user.gamesPlayed||0} جولة · ${user.winRate||0}% ربح</p><form data-form="account-tool">${hidden}<input type="hidden" name="action" value="badge"><label>القرار<select name="badge"><option value="gold">نهدي الشارة الذهبية</option><option value="silver">نهدي الشارة الفضية</option><option value="none">نحيد الشارة ونوقف التلقائية</option></select></label>${reason}<button class="secondary">${this.icon('Award')} نحفظ الشارة</button></form>${user.gameBan?`<p class="negative">اللعب موقوف: ${this.esc(user.gameBan.reason)}</p>`:''}</section>`);
  }
  stopWatching(){clearTimeout(this.watchTimer);this.watchRoom=null;this.watchGeneration=(this.watchGeneration||0)+1;}
  async watch(id) {
    this.stopWatching();await this.api('/admin/games',{action:'watch',room:id});this.watchRoom=id;
    const generation=this.watchGeneration;
    const poll=async()=>{try{const room=await this.api('/admin/spectate?room='+id);if(generation!==this.watchGeneration||!this.dialog.open)return;this.body(`<button class="text-button" data-community="back">${this.icon('ArrowRight')} نرجع</button>`+renderObservation(room,this.esc,this.icon));drawObservation(this.dialog.querySelector('#observer-ship'),room);this.watchTimer=setTimeout(poll,2000);}catch(e){this.error(e.message);this.stopWatching();}};
    await poll();
  }
  report(scope,user,messageId) {
    this.mode='report';this.shell('نبلغ الإدارة');
    this.body(`<p class="muted">البلاغ خاص. صاحب الرسالة ما كيشوفش شكون بلغ.</p><form data-form="report"><input type="hidden" name="scope" value="${this.esc(scope)}"><input type="hidden" name="user" value="${this.esc(user)}"><input type="hidden" name="messageId" value="${this.esc(messageId||'')}"><label>السبب<select name="reason">${Object.entries(reasons).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label><label>تفاصيل إضافية<textarea name="detail" maxlength="1000" rows="4"></textarea></label><button class="primary">${this.icon('Flag')} نصيفط البلاغ</button></form>`);
  }
  async click(b) {
    if(b.disabled)return;
    if(b.dataset.paymentProof){
      const box=b.nextElementSibling;
      b.disabled=true;
      try {
        const proof=await this.api(`/admin/coin-payments/${b.dataset.paymentProof}/proof`);
        if(!box.isConnected)return;
        if(proof.version!==Number(b.dataset.version))throw Error('الطلب تبدل. حدّث الصفحة وعاود');
        const img=document.createElement('img');
        img.alt='صورة وصل الأداء';
        img.src='data:image/jpeg;base64,'+proof.data;
        try {await img.decode();} catch {throw Error('صورة الوصل ما تقراتش');}
        box.replaceChildren(img);
        const approve=box.parentElement.querySelector('button[value="approved"]');
        if(approve)approve.disabled=false;
      } finally {b.disabled=false;}
      return;
    }
    if(b.dataset.community==='close')return this.close();
    if(b.dataset.tab){this.tab=b.dataset.tab;this.page=1;this.adminShell();return this.loadAdmin();}
    if(b.dataset.next){this.page=Number(b.dataset.next);return this.loadAdmin();}
    if(b.dataset.ticket){this.ticket=b.dataset.ticket;return this.loadSupport();}
    if(b.dataset.account)return this.account(b.dataset.account);
    if(b.dataset.watch)return this.watch(b.dataset.watch);
    if(b.dataset.testId){this.testId=b.dataset.testId;return this.loadAdmin();}
    if(b.dataset.testSeat!==undefined)return this.testAction({type:'seat',seat:Number(b.dataset.testSeat)});
    if(b.dataset.testRole){return this.testAction({type:'role',seat:Number(b.dataset.testRoleSeat),role:b.dataset.testRole});}
    if(b.dataset.testTick!==undefined)return this.testAction({type:'tick'});
    if(b.dataset.testAction)return this.testAction({type:'play',action:JSON.parse(b.dataset.testAction)});
    if(b.dataset.testCard)return this.testAction({type:'play',action:{type:'play',card:b.dataset.testCard,suit:this.dialog.querySelector('[data-test-suit]')?.value}});
    if(b.dataset.testCell!==undefined)return this.testAction({type:'play',action:{type:'play',cell:Number(b.dataset.testCell)}});
    if(b.dataset.testFrom!==undefined)return this.testAction({type:'play',action:{type:'play',from:Number(b.dataset.testFrom),to:Number(b.dataset.testTo)}});
    if(b.dataset.testSquare!==undefined) {
      const targets=JSON.parse(b.dataset.testTargets || '[]');
      this.dialog.querySelectorAll('[data-test-square]').forEach(cell=>{
        delete cell.dataset.testFrom;delete cell.dataset.testTo;
        const destination=targets.includes(Number(cell.dataset.testSquare));
        cell.disabled=!destination && !JSON.parse(cell.dataset.testTargets).length;
        cell.classList.toggle('destination',destination);
        if(destination){cell.dataset.testFrom=b.dataset.testSquare;cell.dataset.testTo=cell.dataset.testSquare;}
      });
      return;
    }
    if(b.dataset.testX!==undefined)return this.testAction({type:'play',action:{type:'move',x:Number(b.dataset.testX),y:Number(b.dataset.testY)}});
    if(b.dataset.kickUser){this.stopWatching();this.body(`<h3>نخرج اللاعب من الطابلة؟</h3><p>${this.esc(b.dataset.kickUser)}</p><form data-form="kick"><input type="hidden" name="room" value="${b.dataset.kickRoom}"><input type="hidden" name="user" value="${this.esc(b.dataset.kickUser)}"><label>السبب<textarea name="reason" minlength="3" maxlength="300" required></textarea></label><button class="danger secondary">${this.icon('UserX')} نأكد الإخراج</button></form><button class="text-button" data-community="back">نلغي</button>`);return;}
    if(b.dataset.scope){this.scope=b.dataset.scope;this.tab='chat';this.adminShell();return this.loadAdmin();}
    if(b.dataset.delete){
      this.body(`<button class="text-button" data-community="back">${this.icon('ArrowRight')} نرجع</button><h3>نحيد الرسالة؟</h3><form data-form="delete-message"><input type="hidden" name="messageId" value="${b.dataset.delete}"><label>سبب الحذف<textarea name="reason" minlength="3" maxlength="300" rows="2" required></textarea></label><button class="danger secondary">${this.icon('Trash2')} نأكد الحذف</button></form>`);return;
    }
    switch(b.dataset.community){
      case 'new-ticket':this.ticket=null;return this.loadSupport();
      case 'refresh':case 'back':this.stopWatching();return this.mode==='support'?this.loadSupport():this.mode==='admin'?this.loadAdmin():null;
      case 'filter':this.filter=this.filter==='all'?'open':'all';this.page=1;return this.loadAdmin();
      case 'test-list':this.testId=null;return this.loadAdmin();
      case 'test-reset':return this.testAction({type:'reset'});
      case 'test-delete':return this.testAction({type:'delete'});
      case 'audio':{const result=await this.api(`/admin/audio/${this.scope}/${b.dataset.audio}`);this.adminAudio?.pause();this.adminAudio=new Audio(`data:${result.mime};base64,${result.data}`);await this.adminAudio.play();break;}
      case 'confirm':if(this.pending){const pending=this.pending;this.pending=null;b.disabled=true;const result=await this.api('/admin/users',pending);this.notify('تسجل الإجراء');if(result.reset){const link=new URL('/account-setup.html',this.getEndpoint());link.hash=new URLSearchParams({reset:result.reset.key,user:pending.user}).toString();this.body(`<h3>رابط كلمة السر</h3><p>صالح ساعة ولمرة وحدة. صيفطو غير لصاحب الحساب فمحادثة خاصة.</p><textarea readonly rows="4" aria-label="رابط كلمة السر">${this.esc(link.href)}</textarea><button class="secondary" data-community="copy-reset">${this.icon('Copy')} ننسخ الرابط</button><button class="text-button" data-community="back">نرجع</button>`);}else await this.loadAdmin();}break;
      case 'copy-reset':await navigator.clipboard.writeText(this.dialog.querySelector('textarea[readonly]').value);this.notify('تنسخ الرابط');break;
    }
  }
  async submit(form, submitter) {
    const button=submitter || form.querySelector('button[type="submit"],button:not([type])');if(button?.disabled)return;
    if(form.dataset.busy)return;
    form.dataset.busy='true';
    if(button)button.disabled=true;
    try{
      const data=Object.fromEntries(new FormData(form));
      switch(form.dataset.form){
        case 'self-credit': {
          const amount=Number(data.amount),signature=JSON.stringify(data);
          if(!confirm(`نزيد ${amount} ${data.currency==='gems'?'جوهرة':'كوينز'} للحساب ديالي؟`))break;
          if(form.dataset.requestSignature!==signature){
            form.dataset.requestId=crypto.randomUUID();
            form.dataset.requestSignature=signature;
          }
          await this.api('/admin/self-credit',{...data,amount,requestId:form.dataset.requestId});
          this.notify('تزاد الرصيد');
          if(form.isConnected)await this.loadAdmin();
          break;
        }
        case 'coin-review': {
          const status=submitter?.value;
          if(!status)break;
          if(status==='approved'&&!confirm('تأكدتي من التوصل بالمبلغ فحساب الأداء؟'))break;
          await this.api(`/admin/coin-payments/${form.dataset.order}`,{...data,status,version:Number(data.version)});
          this.notify('تسجل القرار');
          if(form.isConnected)await this.loadAdmin();
          break;
        }
        case 'test-create':{const result=await this.api('/admin/test-games',data);this.testId=result.id;await this.loadAdmin();break;}
        case 'support':{const result=await this.api('/support',data);this.ticket=result.id;await this.loadSupport();break;}
        case 'search':this.q=data.q;this.page=1;await this.loadAdmin();break;
        case 'kick':await this.api('/admin/games',{...data,action:'kick'});await this.loadAdmin();break;
        case 'account-tool':this.pending={...data,...(data.action==='coins'?{delta:Number(data.delta),expectedCoins:Number(data.expectedCoins)}:{})};this.body(`<h3>نأكد الإجراء؟</h3><p>${extraActions[data.action]} · <bdi>${this.esc(data.user)}</bdi></p>${data.action==='coins'?`<p>${this.esc(data.expectedCoins)} → ${Number(data.expectedCoins)+Number(data.delta)}</p>`:''}<p>${this.esc(data.reason)}</p><button class="danger secondary" data-community="confirm">${this.icon('Check')} نأكد</button><button class="text-button" data-community="back">نلغي</button>`);break;
        case 'moderate':this.pending={...data,duration:Number(data.duration)};this.body(`<h3>نأكد الإجراء؟</h3><p><strong>${actions[data.action]}</strong> · <bdi>${this.esc(data.user)}</bdi></p><p dir="auto">${this.esc(data.reason)}</p><p>${['ban','mute'].includes(data.action)?`المدة: ${data.duration==='0'?'بلا مدة':Number(data.duration)/3600000+' ساعة'}`:''}</p><div class="actions"><button class="secondary" data-community="back">نلغي</button><button class="danger secondary" data-community="confirm">${this.icon('Check')} نأكد</button></div>`);break;
        case 'report-review':await this.api('/admin/reports',data);await this.loadAdmin();break;
        case 'ticket-reply':await this.api('/admin/tickets',data);await this.loadAdmin();break;
        case 'delete-message':await this.api('/admin/chat',{...data,scope:this.scope});await this.loadAdmin();break;
        case 'report':await this.api('/reports',data);this.notify('توصلات الإدارة بالبلاغ ديالك');this.close();break;
      }
    }finally{delete form.dataset.busy;if(button)button.disabled=false;}
  }
  async testAction(action){
    if(this.testBusy)return;
    this.testBusy=true;
    try {
    const result=await this.api(`/admin/test-games/${this.testId}`,action);
    if(action.type==='delete'){this.testId=null;return this.loadAdmin();}
    this.body(`<button class="text-button" data-community="test-list">${this.icon('ArrowRight')} نرجع للائحة</button><div class="test-panel">${renderTestGame(result,this.esc,this.icon)}</div>`);
    this.error('');
    if(result.kind==='among')drawObservation(this.dialog.querySelector('#test-ship'),result);
    }finally{this.testBusy=false;}
  }
}
