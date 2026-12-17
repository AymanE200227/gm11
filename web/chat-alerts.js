import { ChatRecorder } from './chat-recorder.js';

export class ChatAlerts {
  constructor(api, chat, esc, ping, icon) {
    Object.assign(this, { api, chat, esc, ping, icon });
    this.drafts = new Map();
    this.data = new Map();
    this.read = {};
    this.latest = new Map();
    this.timer = setInterval(() => this.poll(), 2200);
    chat.onRead = (scope, data) => this.markRead(scope, data);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.poll();
    });
  }
  watch(user, scope, endpoint) {
    const key = user ? `game11-chat-read-v2:${endpoint}:${user.id}` : "";
    if (key !== this.key) {
      this.key = key;
      this.data.clear();
      this.latest.clear();
      this.drafts.clear();
      this.directUnread = 0;
      this.directLatest = null;
      this.activityUnread=0;this.activityLatest=null;
      try {
        this.read = JSON.parse(localStorage.getItem(key) || "{}");
      } catch {
        this.read = {};
      }
    }
    const changed = this.scope !== scope || this.user?.id !== user?.id;
    this.user = user;
    this.scope = scope;
    if(changed)this.lastPresence=0;
    this.paint();
    if (changed) this.poll();
  }
  markRead(scope, data) {
    if (!this.user || document.hidden) return;
    this.data.set(scope, data);
    this.read[scope] = Math.max(
      this.read[scope] || 0,
      ...data.messages.map((m) => m.seq),
    );
    try {
      localStorage.setItem(this.key, JSON.stringify(this.read));
    } catch {}
    this.paint();
  }
  unread(scope) {
    return (this.data.get(scope)?.messages || []).filter(
      (m) => !m.deleted && m.user !== this.user?.id && m.seq > (this.read[scope] || 0),
    );
  }
  announce(privateMessage = false, preview = {}) {
    if(localStorage.getItem('game11-chat-notifications')!=='off')this.ping(privateMessage);
    if (localStorage.getItem('game11-phone-notifications') === 'on') {
      const native=window.Game11Native;
      const content=localStorage.getItem('game11-notification-preview')!=='off';
      if(native?.notifyContent)native.notifyContent(content?String(preview.title || 'Lama marocaine').slice(0,60):'Lama marocaine',content?String(preview.text || 'عندك إشعار جديد فاللمة').slice(0,180):'عندك رسالة جديدة فاللمة');
      else native?.notifyMessage?.();
    }
  }
  async poll() {
    if (!this.user || this.loading || document.hidden) return;
    this.loading = true;
    const key = this.key;
    try {
      if(!this.lastPresence || Date.now()-this.lastPresence>15000) {
        await this.api('/presence',{});this.lastPresence=Date.now();
      }
      for (const scope of new Set(["global", this.scope].filter(Boolean))) {
        const data = await this.api(`/chat/${scope}`);
        if (key !== this.key) return;
        const newest = Math.max(0, ...data.messages.map((m) => m.seq));
        const previous = this.latest.get(scope);
        this.data.set(scope, data);
        window.dispatchEvent(new CustomEvent('game11-chat-effects', {detail:data.messages}));
        this.latest.set(scope, newest);
        if (this.chat.scope === scope && this.chat.dialog.open)
          this.markRead(scope, data);
        else if (
          previous !== undefined &&
          data.messages.some((m) => m.seq > previous && m.user !== this.user.id)
        )
          {const message=data.messages.at(-1);this.announce(false,{title:data.profiles[message?.user]?.name,text:message?.audio?'رسالة صوتية':message?.text});}
      }
      const inbox = await this.api('/direct-status');
      if(key !== this.key) return;
      const count = inbox.unread;
      const latest = inbox.latest;
      if(this.directLatest !== null && latest > this.directLatest && count && this.chat.scope!==inbox.scope) this.announce(true,inbox.preview || {});
      this.directLatest=latest; this.directUnread=count;
      if(this.activityLatest!==null && inbox.activityLatest>this.activityLatest && inbox.activityUnread)this.announce();
      this.activityLatest=inbox.activityLatest || 0;this.activityUnread=inbox.activityUnread || 0;
      this.paint();
    } catch {
      /* Existing connection indicator handles temporary offline state. */
    } finally {
      this.loading = false;
    }
  }
  openNotifications() {
    if(!this.notifications) {
      this.notifications=document.createElement('dialog');this.notifications.className='notification-panel';
      document.body.append(this.notifications);
      this.notifications.onclick=e=>{
        e.stopPropagation();const b=e.target.closest('button');if(!b)return;
        this.notifications.close();
        if(b.dataset.notificationSettings!==undefined)this.onSettings?.();
        if(b.dataset.scope)this.chat.open(b.dataset.scope);
        if(b.dataset.direct!==undefined)document.querySelector('#app > nav [data-page="chat"]')?.click();
        if(b.dataset.activity!==undefined)this.onActivity?.();
      };
    }
    const rows=[...this.data.keys()].flatMap(scope=>this.unread(scope).slice(-3).reverse().map(m=>
      `<button class="notification-row" data-scope="${scope}"><strong>${this.esc(this.data.get(scope).profiles[m.user]?.name || m.user)}</strong><span>${this.esc(m.audio?'رسالة صوتية':m.text)}</span><small>${scope==='global'?'العامة':'الطابلة'}</small></button>`));
    if(this.directUnread)rows.unshift(`<button class="notification-row" data-direct><strong>الرسائل الخاصة</strong><span>${this.directUnread} رسائل ما تقراوش</span></button>`);
    if(this.activityUnread)rows.unshift(`<button class="notification-row" data-activity><strong>جديدك فاللمة</strong><span>${this.activityUnread} إشعارات · هدايا، طلبات ودعوات</span></button>`);
    this.notifications.innerHTML=`<header><h2>الإشعارات</h2><button class="icon-button" data-notification-settings aria-label="إعدادات الإشعارات" title="إعدادات الإشعارات">${this.icon('Settings')}</button><button class="icon-button" aria-label="نسد">${this.icon('X')}</button></header>${rows.join('') || '<p class="empty">قريتي جميع الرسائل</p>'}`;
    this.notifications.showModal();
  }
  paint() {
    this.onPaint?.();
    for (const [selector, scope] of [
      ['.notification-bell', 'all'],
      ['[data-page="chat"]', "direct"],
      ['[data-page="global"]', "global"],
      ['.table-tools [data-do="table-chat"]', this.scope],
    ]) {
      const count = scope === 'all' ? (this.activityUnread || 0) + (this.directUnread || 0) + [...this.data.keys()].reduce((n,s)=>n+this.unread(s).length,0) : scope === 'direct' ? this.directUnread || 0 : this.unread(scope).length;
      for (const button of document.querySelectorAll(selector)) {
        button.classList.toggle("has-unread", count > 0);
        let badge = button.querySelector(".unread-badge");
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "unread-badge";
          button.append(badge);
        }
        badge.hidden = !count;
        badge.textContent = count > 49 ? "50+" : String(count);
        badge.setAttribute("aria-label", `${count} رسائل ما تقراوش`);
      }
    }
    const host = document.querySelector("#table-chat-preview");
    if (!host) { this.quickRecorder?.cancel(); this.quickRecorder = null; return; }
    const scope = this.scope,
      data = this.data.get(scope),
      messages = (data?.messages || []).slice(this.expanded ? -3 : -1),
      unread = this.unread(scope);
    const typing = data?.typing || [];
    host.hidden = false;
    if (host.dataset.scope !== scope) {
      host.dataset.scope = scope;
      host.innerHTML = `<form class="table-quick-reply"><button type="button" class="quick-open">${this.icon("MessagesSquare")}<span>الدردشة</span><span class="preview-count"></span></button><input maxlength="300" aria-label="رسالة للطابلة" placeholder="اكتب رسالتك…" required><button type="button" class="icon-button quick-mic" title="نسجل رسالة صوتية" aria-label="نسجل رسالة صوتية">${this.icon("Mic")}</button><button type="submit" class="icon-button quick-send" title="نصيفط" aria-label="نصيفط">${this.icon("Send")}</button><div class="chat-recorder" hidden></div></form><div class="preview-strip"><div class="preview-messages"></div><button type="button" class="icon-button preview-expand" aria-label="نوسع الرسائل" aria-expanded="${!!this.expanded}">${this.icon("ChevronDown")}</button><button type="button" class="icon-button mark-chat-read" title="قريت الرسائل" aria-label="قريت الرسائل">${this.icon("CheckCheck")}</button></div><small class="preview-error" role="status"></small>`;
      host.querySelector('.quick-open').onclick = () => this.chat.open(scope);
      host.querySelector('.preview-expand').onclick = e => {
        e.stopPropagation(); this.expanded = !this.expanded;
        e.currentTarget.setAttribute('aria-expanded', String(this.expanded)); this.paint();
      };
      const syncRecording = (active, message = '') => {
        const current = document.querySelector('#table-chat-preview');
        if (!current || current.dataset.scope !== scope) return;
        for (const control of current.querySelectorAll('input, .quick-mic, .quick-send')) control.hidden = active;
        current.querySelector('.chat-recorder').hidden = !active;
        current.querySelector('.preview-error').textContent = message;
      };
      const recorderHost = host.querySelector('.chat-recorder');
      if (this.quickRecorder?.scope === scope) {
        recorderHost.replaceWith(this.quickRecorder.host);
        this.quickRecorder.changed = syncRecording;
        syncRecording(this.quickRecorder.active);
      } else {
        this.quickRecorder?.cancel();
        this.quickRecorder = new ChatRecorder(recorderHost, this.api, scope, this.icon,
          () => this.poll(), async () => { this.chat.recorder?.cancel(); await this.chat.beforeRecord?.(); }, syncRecording);
      }
      host.querySelector('.quick-mic').onclick = () => this.quickRecorder.start();
      host.querySelector(".mark-chat-read").onclick = (e) => {
        e.stopPropagation();
        if (this.data.has(scope)) this.markRead(scope, this.data.get(scope));
      };
      const form = host.querySelector("form"),
        input = form.querySelector("input");
      input.value = this.drafts.get(scope) || "";
      let lastTyping = 0;
      input.oninput = () => {
        this.drafts.set(scope, input.value);
        if (!input.value.trim() || Date.now() - lastTyping > 1800) {
          lastTyping = Date.now();
          this.api(`/chat/${scope}`, {
            type: "typing",
            active: !!input.value.trim(),
          }).catch(() => {});
        }
      };
      form.onclick = (e) => e.stopPropagation();
      form.onsubmit = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!input.value.trim() || this.quickRecorder?.active || form.querySelector(".quick-send").disabled)
          return;
        form.querySelector(".quick-send").disabled = true;
        try {
          await this.api(`/chat/${scope}`, { text: input.value });
          input.value = "";
          this.drafts.delete(scope);
          host.querySelector(".preview-error").textContent = "";
          await this.poll();
        } catch (error) {
          host.querySelector(".preview-error").textContent = error.message;
        } finally {
          form.querySelector(".quick-send").disabled = false;
        }
      };
    }
    host.querySelector(".preview-count").textContent = unread.length
      ? `${unread.length} جداد`
      : "";
    host.querySelector(".mark-chat-read").disabled = !unread.length;
    const html =
      messages
        .map(
          (m) =>
            `<button type="button" class="inline-message ${unread.some((u) => u.id === m.id) ? "message-unread" : ""}" data-do="table-chat"><bdi>${this.esc(data.profiles[m.user]?.name || m.user)}</bdi><span dir="auto">${m.audio ? `رسالة صوتية · ${Math.ceil(m.audio.duration)} ث` : this.esc(m.text)}</span></button>`,
        )
        .join("") +
      (!messages.length
        ? '<p class="preview-empty">بدا الهضرة مع صحاب الطابلة</p>'
        : "") +
      (typing.length
        ? `<p class="typing-indicator">${this.esc(typing.join("، "))} كيكتب…</p>`
        : "");
    const list = host.querySelector(".preview-messages");
    if (list.innerHTML !== html) {
      list.innerHTML = html;
      list.scrollTop = list.scrollHeight;
    }
  }
}
