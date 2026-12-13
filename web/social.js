import { chatReactions, stickers } from './chat-catalog.js';
import { ChatRecorder } from "./chat-recorder.js";
export function avatar(user, esc, icon) {
  const portraitId=user?.progression?.equipped?.portrait;
  const color = ["teal", "gold", "rose", "sky", "violet", "mint"].includes(
    user?.avatarColor,
  )
    ? user.avatarColor
    : "teal";
  const glyph = [
    "UserRound",
    "Crown",
    "Flame",
    "Star",
    "Sparkles",
    "Shield",
  ].includes(user?.avatarIcon)
    ? user.avatarIcon
    : "UserRound";
  const badge = !user?.progression?.equipped?.frame && ["gold", "silver"].includes(user?.badge)
    ? user.badge
    : "";
  const frame = badge
    ? `<img class="avatar-frame" src="/images/badge-${badge}.png" alt="${badge === "gold" ? "إطار النخبة الذهبي" : "إطار النخبة الفضي"}">`
    : "";
  const cosmetic = user?.progression?.equipped?.frame;
  const levelFrame = ['frame-jade','frame-sapphire','frame-ruby','frame-vip','frame-blacian','frame-emerald-gem'].includes(cosmetic) ? cosmetic : '';
  return (
    `<span class="avatar-custom ${levelFrame} avatar-${color}${user?.progression?.equipped?.frame === 'frame-fire' ? ' fire-avatar' : ''}${badge ? ` has-frame frame-${badge}` : ""}">` +
    frame + (levelFrame === 'frame-blacian' ? '<img class="harlequin-frame" src="/images/blacian-frame.png" alt="إطار الجوكر">' : '') + (levelFrame === "frame-vip" ? '<img class="vip-ring" src="/images/vip-frame.gif" alt="VIP">' : "") +
    `<span class="avatar-core">${portraitId==='avatar-blacian' ? '<img class="blacian-portrait" src="/images/blacian-portrait.png" alt="Blacian">' : portraitId === 'avatar-silver-gem' ? '<span class="portrait-art portrait-Star" role="img" aria-label="رحالة اللمة"></span>' : portraitId === 'avatar-fez' ? '<span class="portrait-art portrait-Shield" role="img" aria-label="فارس اللمة"></span>' : user?.avatar
      ? `<img class="profile-photo" src="${esc(user.avatar)}" alt="">`
      : `<span class="portrait-art portrait-${glyph}" role="img" aria-label="أفاتار اللاعب"></span>`}</span>` +
    "</span>"
  );
}
export async function preparePhoto(file) {
  if (
    !file ||
    !/^image\/(jpeg|png|webp)$/.test(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error("اختار صورة JPG ولا PNG ولا WebP، أقل من 8MB");
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const size = Math.min(img.naturalWidth, img.naturalHeight),
      ctx = canvas.getContext("2d");
    ctx.fillStyle = "#064c42";
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(
      img,
      (img.naturalWidth - size) / 2,
      (img.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      256,
      256,
    );
    let quality=.85,photo=canvas.toDataURL('image/jpeg',quality);
    while(photo.length>24000&&quality>.4){quality-=.1;photo=canvas.toDataURL('image/jpeg',quality);}
    if(photo.length>24000){const small=document.createElement('canvas');small.width=192;small.height=192;small.getContext('2d').drawImage(canvas,0,0,192,192);photo=small.toDataURL('image/jpeg',.55);}
    if(photo.length>24000)throw Error('الصورة فيها تفاصيل بزاف. جرّب صورة أخرى.');
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export class ChatPanel {
  constructor(api, icon, esc, notify, getUser) {
    Object.assign(this, { api, icon, esc, notify, getUser });
    this.dialog = document.createElement("dialog");
    this.dialog.id = "chat-modal";
    this.dialog.dir = 'rtl';
    this.dialog.setAttribute('aria-labelledby', 'chat-title');
    this.generation = 0;
    this.audioUrls = new Set();
    document.body.append(this.dialog);
    this.dialog.addEventListener("click", (e) => e.stopPropagation());
    const stop = () => {
      this.recorder?.cancel();
      this.recorder?.render();
      this.dialog.querySelectorAll("audio").forEach((a) => a.pause());
    };
    addEventListener("pagehide", stop);
    addEventListener("game11-native-pause", stop);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
    });
    this.cleanup = () => {
      this.generation++;
      if (this.scope)
        this.api(`/chat/${this.scope}`, {
          type: "typing",
          active: false,
        }).catch(() => {});
      stop();
      for (const url of this.audioUrls) URL.revokeObjectURL(url);
      this.audioUrls.clear();
      clearInterval(this.timer);
      this.scope = null;
    };
    this.dialog.addEventListener("close", () => {
      if (!this.dialog.open) this.cleanup();
    });
  }
  open(scope) {
    this.close();
    clearInterval(this.timer);
    this.scope = scope;
    this.dialog.dataset.scopeKind = scope === 'global' ? 'global' : scope.startsWith('dm-') ? 'direct' : scope.startsWith('group-') ? 'group' : 'table';
    this.last = "";
    this.highSeq = undefined;
    const privateChat = /^(dm-|group-)/.test(scope);
    this.dialog.innerHTML = `<header class="chat-heading"><span class="chat-heading-symbol" aria-hidden="true">${this.icon(scope === 'global' ? 'MessagesSquare' : privateChat ? 'MessageCircle' : 'Gamepad2')}</span><div class="chat-heading-copy"><small>${scope === 'global' ? 'لمة مغربية · فضاء اللعابة' : privateChat ? 'الصحاب والمجموعات' : `طابلة ${this.esc(scope)}`}</small><h2 id="chat-title">${scope === 'global' ? 'الدردشة العامة' : privateChat ? 'المحادثة' : 'هضرة الطابلة'}</h2></div><button type="button" class="icon-button chat-close" title="نسد" aria-label="نسد">${this.icon('X')}</button></header><div class="chat-profile-card"><p class="chat-loading" role="status">كنحمّلو معلومات اللاعب…</p></div><div class="chat-messages" role="log" aria-label="الرسائل" aria-live="polite" aria-relevant="additions text" aria-busy="true"><div class="social-empty chat-loading" role="status">${this.icon('MessagesSquare')}<strong>كنحمّلو المحادثة…</strong><p>الرسائل ديالك غادي تبان هنا.</p></div></div><div class="chat-feedback"><p class="chat-error" role="status"></p><button type="button" class="text-button chat-retry" hidden>${this.icon('RefreshCw')} نعاود نجرب</button></div><form class="chat-compose"><textarea name="message" dir="auto" maxlength="300" rows="1" placeholder="كتب رسالتك…" aria-label="الرسالة" aria-describedby="chat-compose-hint" required></textarea><button class="primary" aria-label="نصيفط" title="نصيفط">${this.icon('Send')}</button></form><div class="chat-compose-footer"><small id="chat-compose-hint">رسالة، ستيكر ولا تسجيل صوتي</small><span class="chat-character-count" aria-label="عدد حروف الرسالة">0 / 300</span></div><details class="chat-blocks"><summary>اللعابة اللي كتمتي</summary><div></div></details>`;
    this.dialog.querySelector('.chat-retry').onclick = () => this.refresh();
    if (!scope.startsWith('dm-')) this.dialog.querySelector('.chat-profile-card').remove();
    if(/^(dm-|group-)/.test(scope)) {
      const strip=document.createElement('div');strip.className='chat-call-strip';
      strip.innerHTML=`<button type="button" class="icon-button" title="ندخل للفيديو" aria-label="ندخل للفيديو">${this.icon('Video')}</button>`;
      strip.querySelector('button').onclick=()=>this.onVideo?.(scope);
      this.dialog.querySelector('.chat-heading').append(strip);
    }
    if(scope === 'global' || /^(dm-|group-)/.test(scope)) {
      const back=document.createElement('button');back.type='button';back.className='chat-inbox-link icon-button';back.innerHTML=this.icon(scope==='global'?'Trophy':'ArrowRight');back.title=scope==='global'?'الترتيب':'الرسائل الخاصة';back.setAttribute('aria-label',back.title);back.onclick=()=>scope==='global'?this.onRankings?.():this.onInbox?.(scope);
      this.dialog.querySelector('.chat-heading').append(back);
    }
    this.dialog.querySelector(".chat-close").onclick = () =>
      this.dialog.close();
    this.dialog
      .querySelector(".chat-compose")
      .insertAdjacentHTML(
        "beforebegin",
        '<p class="chat-typing" role="status"></p>',
      );
    const form = this.dialog.querySelector(".chat-compose");
    const input = form.querySelector("textarea");
    const action = form.querySelector("button");
    const stickerButton = document.createElement('button');
    stickerButton.type='button';stickerButton.className='icon-button sticker-toggle';
    stickerButton.title='ستيكرات اللمة';stickerButton.setAttribute('aria-label',stickerButton.title);
    stickerButton.innerHTML=this.icon('Sticker');form.prepend(stickerButton);
    const tray=document.createElement('div');tray.className='sticker-tray';tray.hidden=true;
    tray.id='chat-stickers';tray.setAttribute('aria-label','ستيكرات اللمة');
    stickerButton.setAttribute('aria-controls',tray.id);stickerButton.setAttribute('aria-expanded','false');
    tray.innerHTML=stickers.map(s=>`<button type="button" data-sticker="${s.id}"><img src="${s.image}" alt=""><span>${s.label}</span></button>`).join('');
    form.before(tray);
    stickerButton.onclick=()=>{tray.hidden=!tray.hidden;stickerButton.setAttribute('aria-expanded',String(!tray.hidden));};
    tray.onclick=async e=>{const b=e.target.closest('[data-sticker]');if(!b || b.disabled)return;b.disabled=true;try{await this.api(`/chat/${scope}`,{sticker:b.dataset.sticker});tray.hidden=true;stickerButton.setAttribute('aria-expanded','false');this.last='';await this.refresh();}catch(error){this.notify(error.message);}finally{b.disabled=false;}};
    action.classList.add("compose-action");
    action.type = "button";
    form.insertAdjacentHTML(
      "beforeend",
      '<div class="chat-recorder" hidden></div>',
    );
    const syncComposer = (recording = false, message = "") => {
      form.classList.toggle("recording-mode", recording);
      input.hidden = action.hidden = stickerButton.hidden = recording;
      if(recording) {tray.hidden=true;stickerButton.setAttribute('aria-expanded','false');}
      form.querySelector(".chat-recorder").hidden = !recording;
      const label = input.value.trim() ? "نصيفط" : "نسجل رسالة صوتية";
      action.innerHTML = this.icon(input.value.trim() ? "Send" : "Mic");
      action.setAttribute("aria-label", label);
      action.title = label;
      action.classList.toggle("record-note", !input.value.trim());
      this.dialog.querySelector('.chat-character-count').textContent = `${input.value.length} / 300`;
      input.style.height = 'auto';
      if (!recording) input.style.height = `${Math.min(112, Math.max(48, input.scrollHeight))}px`;
      if (message)
        this.dialog.querySelector(".chat-error").textContent = message;
    };
    this.recorder = new ChatRecorder(
      this.dialog.querySelector(".chat-recorder"),
      this.api,
      scope,
      this.icon,
      async () => {
        this.last = "";
        await this.refresh();
      },
      () => this.beforeRecord?.(),
      syncComposer,
    );
    action.onclick = () => {
      if (input.value.trim()) form.requestSubmit();
      else this.recorder.start();
    };
    let lastTyping = 0;
    this.dialog.querySelector("textarea").oninput = (e) => {
      const active = !!e.target.value.trim();
      syncComposer(this.recorder.active);
      if (!active || Date.now() - lastTyping > 1800) {
        lastTyping = Date.now();
        this.api(`/chat/${scope}`, { type: "typing", active }).catch(() => {});
      }
    };
    this.dialog.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const form = e.currentTarget,
        button = form.querySelector(".compose-action");
      if (!form.message.value.trim() || this.recorder.active || button.disabled) return;
      const submitted = form.message.value;
      button.disabled = true;
      try {
        await this.api(`/chat/${scope}`, { text: submitted });
        if (scope !== this.scope || !form.isConnected) return;
        if (form.message.value === submitted) form.reset();
        this.dialog.querySelector('.chat-error').textContent = '';
        syncComposer();
        this.last = "";
        await this.refresh();
      } catch (e) {
        this.dialog.querySelector(".chat-error").textContent = e.message;
      } finally {
        button.disabled = false;
      }
    };
    if (!this.dialog.open) this.dialog.showModal();
    this.refresh();
    this.timer = setInterval(() => this.refresh(), 2200);
  }
  async refresh() {
    if (!this.scope || this.loading === this.generation) return;
    const generation = this.generation;
    this.loading = generation;
    const scope = this.scope;
    try {
      const data = await this.api(`/chat/${scope}`);
      if (scope !== this.scope || generation !== this.generation) return;
      this.dialog.querySelector('.chat-retry').hidden = true;
      if (this.refreshFailed) this.dialog.querySelector('.chat-error').textContent = '';
      this.refreshFailed = false;
      if(this.highSeq!==undefined && data.messages.some(m=>m.seq>this.highSeq && m.user!==this.getUser()?.id && !m.deleted))this.onIncoming?.(scope.startsWith('dm-'));
      this.highSeq=Math.max(0,...data.messages.map(m=>m.seq));
      this.onRead?.(scope, data);
      window.dispatchEvent(new CustomEvent('game11-chat-effects', {detail:data.messages}));
      const viewport=this.dialog.querySelector('.chat-messages');
      if(/^(dm-|group-)/.test(scope) && !document.hidden && this.dialog.open && viewport.scrollHeight-viewport.scrollTop-viewport.clientHeight<80) {
        const seq=Math.max(0,...data.messages.map(m=>m.seq));
        if(this.dmReadScope!==scope || this.dmReadSeq<seq) this.api(`/chat/${scope}`,{type:'read',seq}).then(()=>{this.dmReadScope=scope;this.dmReadSeq=seq;}).catch(()=>{});
      }
      this.dialog.querySelector(".chat-typing").textContent = data.typing
        ?.length
        ? `${data.typing.join("، ")} كيكتب…`
        : "";
      const key = JSON.stringify({
        messages: data.messages,
        profiles: data.profiles,
        peer: data.peer,
        group: data.group,
        readSeq: data.readSeq,
      });
      if (key === this.last) return;
      if(data.group) {
        this.dialog.querySelector('.chat-heading h2').textContent=data.group.name;
        this.dialog.querySelector('.chat-heading small').textContent=`مجموعة خاصة · ${data.group.count} لعابة`;
      }
      if(scope.startsWith('dm-')) {
        this.dialog.querySelector('.chat-heading h2').textContent='محادثة خاصة';
        this.dialog.querySelector('.chat-heading small').textContent=data.peer?.name || 'دردشة بين جوج';
        if(data.peer) this.dialog.querySelector('.chat-profile-card').innerHTML=`<span class="avatar chat-profile-avatar">${avatar(data.peer,this.esc,this.icon)}</span><div><strong><bdi>${this.esc(data.peer.name)}</bdi></strong><small class="peer-presence ${data.peer.online ? 'is-online' : ''}">${data.peer.online ? 'متاصل دابا' : 'ما متاصلش'} · المستوى ${data.peer.progression?.level || 1}</small><p dir="auto">${this.esc(data.peer.bio || '')}</p></div>`;
      }
      this.last = key;
      if (data.peer) {
        const gift=document.createElement('button');gift.type='button';gift.className='icon-button';gift.title='نصيفط هدية';gift.setAttribute('aria-label',gift.title);gift.innerHTML=this.icon('Gift');gift.onclick=()=>this.onGift?.(data.peer);
        this.dialog.querySelector('.chat-profile-card').append(gift);
        const portrait=this.dialog.querySelector('.chat-profile-avatar');portrait.tabIndex=0;portrait.setAttribute('role','button');portrait.setAttribute('aria-label','نشوف البروفايل');portrait.onclick=()=>this.onProfile?.(data.peer.id);portrait.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.onProfile?.(data.peer.id);}};
      }
      const list = this.dialog.querySelector(".chat-messages"),
        nearEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 70;
      const user = this.getUser();
      const old = new Map(
        [...list.querySelectorAll("[data-message]")].map((el) => [
          el.dataset.message,
          el,
        ]),
      );
      const markup = data.messages.length
        ? data.messages
            .map((m) => {
              const p = data.profiles[m.user],
                mine = m.user === user.id;
              return `<article data-message="${this.esc(m.id)}" class="chat-message ${p.progression?.equipped?.message === "message-fire" ? "fire-message" : ""} ${mine ? "mine" : ""} ${p.isAdmin ? "admin-message" : ""}"><span class="avatar">${avatar(p, this.esc, this.icon)}${p.online ? '<span class="presence-dot" title="متاصل دابا"></span>' : ""}</span><div><div class="message-meta"><bdi>${this.esc(p.name)}</bdi>${p.isAdmin ? '<span class="admin-label">الإدارة</span>' : ""}<time>${new Date(m.at).toLocaleTimeString("ar-MA-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}</time></div>${m.sticker && !m.deleted && stickers.some(s=>s.id===m.sticker) ? `<div class="app-sticker"><img src="${stickers.find(s=>s.id===m.sticker).image}" alt=""><strong>${this.esc(m.text)}</strong></div>` : m.audio ? `<div class="message-audio"><button type="button" class="secondary load-note" data-audio="${this.esc(m.id)}">${this.icon("Play")} ${Math.ceil(m.audio.duration)} ث</button></div>` : `<p dir="auto">${this.esc(m.text)}</p>`}</div>${mine && !m.deleted ? `<button type="button" class="icon-button delete-own" data-delete-own="${this.esc(m.id)}" title="نحيد رسالتي" aria-label="نحيد رسالتي">${this.icon("Trash2")}</button>` : mine ? "" : `<button type="button" class="icon-button block-user" data-user="${this.esc(m.user)}" title="نكتم هاد اللاعب" aria-label="نكتم ${this.esc(p.name)}">${this.icon("VolumeX")}</button>`}</article>`;
            })
            .join("")
        : `<div class="social-empty">${this.icon('MessagesSquare')}<strong>${scope === 'global' ? 'مرحبا بيك فاللمة' : 'بداية هضرة جديدة'}</strong><p>مازال ما كايناش رسائل هنا. صيفط سلام، ستيكر ولا رسالة صوتية.</p></div>`;
      const template = document.createElement("template");
      template.innerHTML = markup;
      const nodes = [...template.content.children].map((node) => {
        const previous = old.get(node.dataset.message);
        if (previous?.querySelector("audio") && !data.messages.find(m => m.id === node.dataset.message)?.deleted) {
          old.delete(node.dataset.message);
          return previous;
        }
        if(!previous)node.classList.add('new-message');
        return node;
      });
      for (const element of old.values())
        element.querySelectorAll("audio").forEach((a) => {
          a.pause();
          URL.revokeObjectURL(a.src);
          this.audioUrls.delete(a.src);
        });
      list.replaceChildren(...nodes);
      for (const m of data.messages) {
        const article = [...list.querySelectorAll('[data-message]')].find(el => el.dataset.message === m.id);
        if (!article) continue;
        article.dataset.deleted = String(!!m.deleted);
        const existingReactions=article.querySelector('.message-reactions');
        const reactionMarkup=!m.deleted ? `<details class="message-reactions"><summary aria-label="التفاعل مع الرسالة" title="التفاعل مع الرسالة">${this.icon('SmilePlus')}${chatReactions.filter(([key])=>m.reactions?.[key]).map(([key,emoji])=>`<span>${emoji} <bdi>${m.reactions[key]}</bdi></span>`).join('')}</summary><div class="reaction-choices">${chatReactions.map(([key,emoji,label])=>`<button type="button" data-chat-reaction="${key}" aria-label="${label}" title="${label}" aria-pressed="${m.myReaction===key}">${emoji}</button>`).join('')}</div></details>` : '';
        const bubble=article.querySelector('.message-meta')?.parentElement;
        if(existingReactions?.outerHTML!==reactionMarkup) {
          existingReactions?.remove();
          if(reactionMarkup)bubble?.insertAdjacentHTML('beforeend',reactionMarkup);
        }
        article.querySelectorAll('[data-chat-reaction]').forEach(button=>button.onclick=async()=>{
          if(this.reactBusy)return;
          this.reactBusy=true;
          button.disabled=true;
          const reaction=button.getAttribute('aria-pressed')==='true'?null:button.dataset.chatReaction;
          try{
            await this.api(`/chat/${scope}`,{type:'react',messageId:m.id,reaction});
            if(this.scope===scope && this.generation===generation){this.last='';await this.refresh();}
          }catch(error){this.notify(error.message);}
          finally{button.disabled=false;this.reactBusy=false;}
        });
        article.classList.toggle('gem-announcement',!!m.gemGift && !m.deleted);
        if(m.gemGift && !m.deleted)article.querySelector('p')?.insertAdjacentHTML('afterbegin',`${this.icon('Gem')} `);
        const portrait=article.querySelector('.avatar');
        if(portrait){portrait.tabIndex=0;portrait.setAttribute('role','button');portrait.setAttribute('aria-label','نشوف البروفايل');portrait.onclick=()=>this.onProfile?.(m.user);portrait.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.onProfile?.(m.user);}};}
        if(m.user === user.id && scope.startsWith('dm-') && !m.deleted) {
          let receipt=article.querySelector('.message-receipt');
          if(!receipt){receipt=document.createElement('small');receipt.className='message-receipt';article.querySelector('.message-meta').append(receipt);}
          const read=m.seq <= data.readSeq;
          receipt.innerHTML=this.icon(read?'CheckCheck':'Check');receipt.title=read?'تقراّت':'تسيفطات';receipt.setAttribute('aria-label',receipt.title);receipt.classList.toggle('is-read',read);
        }
        if (m.user === user.id || m.deleted) continue;
        const block = article.querySelector('.block-user');
        if (!block) continue;
        if (article.querySelector('.report-message')) continue;
        const menu = document.createElement('details'); menu.className = 'chat-message-tools';
        const summary = document.createElement('summary');summary.title='خيارات الرسالة';summary.setAttribute('aria-label','خيارات الرسالة');summary.innerHTML=this.icon('Ellipsis');
        const actions = document.createElement('div'); actions.className = 'chat-moderation';
        block.replaceWith(menu);menu.append(summary,actions);actions.append(block);
        block.insertAdjacentHTML('beforeend','<span>نكتم اللاعب</span>');
        const report = document.createElement('button'); report.type = 'button'; report.className = 'icon-button report-message';
        report.title = 'نبلغ الإدارة'; report.setAttribute('aria-label', 'نبلغ الإدارة'); report.innerHTML = this.icon('Flag') + '<span>نبلغ الإدارة</span>';
        report.onclick = () => this.onReport?.(scope, m.user, m.id); actions.append(report);
      }
      list.querySelectorAll('[data-delete-own]').forEach(button=>button.onclick=async()=>{
        if(!confirm('نحيد هاد الرسالة عند الجميع؟'))return;
        button.disabled=true;
        try { await this.api(`/chat/${scope}`,{type:'delete',messageId:button.dataset.deleteOwn});this.last='';await this.refresh(); }
        catch(error){this.notify(error.message);button.disabled=false;}
      });
      list.querySelectorAll("[data-audio]").forEach(
        (button) =>
          (button.onclick = async () => {
            button.disabled = true;
            try {
              const audio = await this.api(
                `/chat/${scope}/audio/${button.dataset.audio}`,
              );
              if (this.scope !== scope || !button.isConnected) return;
              const bytes = Uint8Array.from(atob(audio.data), (c) =>
                c.charCodeAt(0),
              );
              const url = URL.createObjectURL(
                new Blob([bytes], { type: audio.mime }),
              );
              this.audioUrls.add(url);
              const player = document.createElement("audio");
              player.controls = true;
              player.src = url;
              player.onplay = () =>
                this.dialog.querySelectorAll("audio").forEach((a) => {
                  if (a !== player) a.pause();
                });
              button.replaceWith(player);
              player.play().catch(() => {});
            } catch (e) {
              this.dialog.querySelector(".chat-error").textContent = e.message;
              button.disabled = false;
            }
          }),
      );
      if (nearEnd || !this.loadedScope || this.loadedScope !== scope)
        list.scrollTop = list.scrollHeight;
      this.loadedScope = scope;
      list
        .querySelectorAll(".block-user")
        .forEach((b) => (b.onclick = () => this.block(b.dataset.user, true)));
      const blocks = this.dialog.querySelector(".chat-blocks>div");
      blocks.innerHTML =
        (user.blocked || [])
          .map(
            (id) =>
              `<button type="button" class="secondary" data-unblock="${this.esc(id)}">${this.esc(id)} · نفك الكتم</button>`,
          )
          .join("") || '<p class="muted">حتى واحد</p>';
      blocks
        .querySelectorAll("[data-unblock]")
        .forEach(
          (b) => (b.onclick = () => this.block(b.dataset.unblock, false)),
        );
    } catch (e) {
      if (this.dialog.open && scope === this.scope && generation === this.generation) {
        this.refreshFailed = true;
        this.dialog.querySelector(".chat-error").textContent = e.message;
        this.dialog.querySelector('.chat-retry').hidden = false;
        const placeholder=this.dialog.querySelector('.chat-messages .chat-loading');
        if(placeholder)placeholder.innerHTML=`${this.icon('WifiOff')}<strong>تعذر تحميل الرسائل</strong><p>عاود جرّب ملي يرجع الاتصال.</p>`;
      }
    } finally {
      if (this.loading === generation) this.loading = null;
      if (generation === this.generation) this.dialog.querySelector('.chat-messages')?.setAttribute('aria-busy','false');
    }
  }
  async block(id, block) {
    try {
      const result = await this.api("/blocks", { user: id, block });
      this.getUser().blocked = result.blocked;
      this.last = "";
      await this.refresh();
    } catch (e) {
      this.notify(e.message);
    }
  }
  close() {
    this.cleanup();
    if (this.dialog.open) this.dialog.close();
  }
}
