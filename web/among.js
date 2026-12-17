import { SHIP, ROOMS, STATIONS, EMERGENCY, VENTS, COLORS, distance, pathTo, visible } from './ship-map.js';

export function amongShell(icon) {
  return `<main class="among-page"><div id="among-stage"><div class="ship-hud"><button class="icon-button" data-page="home" title="الدار" aria-label="الدار">${icon('ArrowRight')}</button><strong>المخرب <small>AMONG US · Lama marocaine</small></strong><div id="ship-progress"></div><span id="ship-role"></span><button class="icon-button" data-ship="rotate" title="الشاشة بالعرض" aria-label="الشاشة بالعرض">${icon('Expand')}</button><button class="icon-button" data-do="leave" title="ننسحب" aria-label="ننسحب">${icon('LogOut')}</button></div><div class="ship-world"><canvas id="ship-canvas" aria-label="خريطة السفينة" tabindex="0"></canvas><div id="ship-notice" role="status"></div><section id="ship-overlay" hidden></section><div class="rotate-hint">${icon('Smartphone')}<strong>دور التيليفون بالعرض</strong><button class="secondary" data-ship="rotate">${icon('Expand')} نوسع الشاشة</button></div></div><div class="ship-bottom"><div class="ship-dpad" dir="ltr"><button data-step="0,-1" title="لفوق" aria-label="لفوق">${icon('ArrowUp')}</button><button data-step="-1,0" title="ليسار" aria-label="ليسار">${icon('ArrowLeft')}</button><button data-step="0,1" title="لتحت" aria-label="لتحت">${icon('ArrowDown')}</button><button data-step="1,0" title="ليمين" aria-label="ليمين">${icon('ArrowRight')}</button></div><div id="ship-actions"></div></div></div></main>`;
}

export class AmongView {
  constructor({ send, icon, esc, notify, sound }) {
    Object.assign(this, { send, icon, esc, notify, sound });
    this.path = []; this.positions = new Map();
    this.deckTexture=new Image();this.deckTexture.src='/images/ship-deck.png';this.deckTexture.onload=()=>{this.mapCache=null;};
    this.key = e => {
      if (!this.canvas?.isConnected || e.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return;
      const dirs = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
      if (dirs[e.key]) { e.preventDefault();if(!e.repeat)this.hold(...dirs[e.key],e.code); }
    };
    document.addEventListener('keydown', this.key);
    document.addEventListener('keyup',e=>{if(this.held?.source===e.code)this.release(false);});
    addEventListener('blur',()=>this.release());
    document.addEventListener('visibilitychange',()=>{this.release();if(document.hidden)cancelAnimationFrame(this.frame);else this.animate?.();});
  }
  mount(room) {
    this.stop();
    this.canvas = document.querySelector('#ship-canvas');
    this.ctx = this.canvas.getContext('2d'); this.room = room;
    const stage = document.querySelector('#among-stage');
    stage.addEventListener('pointerdown',e=>{
      const b=e.target.closest('button');if(!b || b.disabled)return;
      if(b.dataset.step){e.preventDefault();b.setPointerCapture(e.pointerId);this.hold(...b.dataset.step.split(',').map(Number),e.pointerId);}
      else if(b.dataset.ship){e.preventDefault();this.command(b.dataset.ship,b.dataset.target);}
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{if(this.held?.source===e.pointerId)this.release(event!=='pointerup');});
    stage.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled || e.detail>0) return;
      if (b.dataset.step) this.step(...b.dataset.step.split(',').map(Number));
      if (b.dataset.ship) this.command(b.dataset.ship, b.dataset.target);
    });
    this.canvas.addEventListener('pointerdown', e => {
      if (this.overview || this.room.game.phase !== 'round' || this.room.game.me.left || (this.room.game.me.task && this.taskDismissed !== this.room.game.me.task.started)) return;
      this.release();
      const box = this.canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - box.left - this.ox) / this.scale), y = Math.floor((e.clientY - box.top - this.oy) / this.scale);
      this.path = pathTo(this.room.game.me, { x, y });
      this.walk();
    });
    this.update(room);
    this.animate=()=>{cancelAnimationFrame(this.frame);if(this.canvas?.isConnected&&!document.hidden){this.draw();this.frame=requestAnimationFrame(this.animate);}};
    this.animate();
    this.timer = setInterval(() => { this.walk();if(Date.now()-(this.controlsAt || 0)>240){this.controlsAt=Date.now();this.paintControls();} }, 40);
  }
  stop() {
    cancelAnimationFrame(this.frame); clearInterval(this.timer); this.release();this.predicted=null;this.positions.clear(); this.overlayKey = ''; this.mapCache = null;this.animate=null;this.canvas=null;
  }
  update(room) {
    if (this.room?.id === room.id && this.room.version > room.version) return;
    const previous = this.room?.game;
    this.room = room;
    if (previous) {
      const current = room.game;
      if (previous.phase !== current.phase) {
        this.release();this.predicted=null;this.positions.clear();
        if (current.phase === 'meeting') this.sound('hit');
        else if (current.phase === 'ended') {
          const won = room.winners?.includes(room.players[room.seat].id);
          this.sound(won ? 'win' : 'hit');
        } else this.sound('card');
      } else if (previous.me.alive && !current.me.alive) {
        this.path = []; this.sound('hit');
      } else if (previous.bodies.length < current.bodies.length) {
        this.sound('hit');
      } else if (previous.progress.done < current.progress.done) {
        this.sound('card');
      } else if (!previous.sabotage && current.sabotage) {
        this.sound('sweep');
      } else if (previous.sabotage && !current.sabotage) {
        this.sound('card');
      }
    }
    if (room.game.phase !== 'round') this.release();
    this.paintControls();
  }
  async request(body) {
    if (this.sending) return;
    this.sending = true;
    try { const room = await this.send(body); if (room && this.canvas?.isConnected) this.update(room); }
    catch (error) { this.release();this.predicted=null;this.notify(error.message); }
    finally { this.sending = false; }
  }
  step(dx, dy) {
    if (this.room.game.phase !== 'round' || this.room.game.me.left || (this.room.game.me.task && this.taskDismissed !== this.room.game.me.task.started)) return;
    const p = this.room.game.me;
    this.path = pathTo(p, { x: p.x + dx, y: p.y + dy }).slice(0, 1); this.walk();
  }
  hold(dx,dy,source){this.path=[];this.held={dx,dy,source};this.walk();}
  release(cancel=true){
    const held=this.held,p=this.room?.game?.me;this.held=null;this.path=[];
    if(!cancel && held && !held.sent && p)this.path=pathTo(p,{x:p.x+held.dx,y:p.y+held.dy}).slice(0,1);
  }
  async walk() {
    if (this.sending || document.hidden || Date.now() - (this.lastStep || 0) < 260) return;
    const g=this.room?.game,p=g?.me;
    if(!p || g.phase!=='round' || p.left || (p.task && this.taskDismissed!==p.task.started))return;
    if(this.held)this.path=pathTo(p,{x:p.x+this.held.dx,y:p.y+this.held.dy}).slice(0,1);
    if(!this.path.length)return;
    if (document.querySelector('dialog[open]')) { this.path = []; return; }
    const next = this.path.shift(); this.lastStep = Date.now();
    if(this.held)this.held.sent=true;
    this.predicted=next;
    await this.request({ type: 'move', ...next });
    this.lastStep=Date.now();
    this.predicted=null;
  }
  async command(type, target) {
    if (type === 'map') { this.release();this.overview = !this.overview;this.paintControls();return; }
    if (type === 'rotate') {
      try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); }
      catch { this.notify('دور التيليفون بالعرض'); }
      return;
    }
    if (type === 'symbol') {
      this.answer ||= [];
      if (this.answer.length < 4) this.answer.push(Number(target));
      this.overlayKey = ''; this.paintControls(); return;
    }
    if (type === 'clear') { this.answer = []; this.overlayKey = ''; this.paintControls(); return; }
    if (type === 'task-cancel') {
      this.taskDismissed = this.room.game.me.task?.started; this.overlayKey = ''; this.paintControls(); return;
    }
    this.release();
    if (type === 'task-start') { this.answer = []; this.taskDismissed = null; await this.request({ type, station: Number(target) }); }
    else if (type === 'task-finish') await this.request({ type, code: this.answer || [] });
    else if (type === 'lights' || type === 'reactor') await this.request({ type: 'sabotage', kind: type });
    else await this.request({ type, ...(target !== undefined ? { target: Number(target) } : {}) });
  }
  paintControls() {
    if (!this.canvas?.isConnected) return;
    const r = this.room, g = r.game, p = g.me, now = Date.now(), $ = s => document.querySelector(s);
    const progress=`<span>المهام ${g.progress.done}/${g.progress.total}</span><progress max="${g.progress.total || 1}" value="${g.progress.done}"></progress>`;
    if($('#ship-progress').innerHTML!==progress)$('#ship-progress').innerHTML=progress;
    $('#ship-role').textContent = p.left ? 'خرجتي' : !p.alive ? 'شبح' : p.role === 'impostor' ? 'نتا المخرب' : 'نتا من الطاقم';
    $('#ship-role').className = p.role === 'impostor' ? 'impostor-label' : '';
    const notice = g.sabotage ? g.sabotage.kind === 'lights' ? 'تقطع الضو! صلحو الكهرباء' : `خطر! المفاعل · خاص جوج يصلحوه · ${Math.max(0, Math.ceil((g.sabotage.until - now) / 1000))} ث` : g.notice && now - g.notice.at < 7000 ? g.notice.ejected === null ? 'تعادل ولا تخطي: ما خرج حتى واحد' : `تقصى ${r.players[g.notice.ejected].name}` : '';
    $('#ship-notice').textContent = notice;
    const button = (type, glyph, label, enabled = true, target) => `<button class="ship-action" data-ship="${type}" ${target !== undefined ? `data-target="${target}"` : ''} ${enabled ? '' : 'disabled'} title="${label}">${this.icon(glyph)}<span>${label}</span></button>`;
    const station = STATIONS.findIndex((s, i) => distance(p, s) <= 1.1 && p.tasks.includes(i) && !p.completed.includes(i));
    let controls = button('map', this.overview?'X':'Map', this.overview?'نسد المخطط':'المخطط');
    if (g.phase === 'round' && !p.left) {
      if (p.role === 'crew') controls += button('task-start', 'Hand', station < 0 ? 'المهمة' : STATIONS[station].name, station >= 0, station);
      if (p.alive) {
        if (p.role === 'impostor') {
          const victim = g.members.find(m => m.seat !== r.seat && m.alive && !m.left && m.x !== undefined && distance(p, m) <= 1.5);
          const left = Math.max(0, Math.ceil((p.killReady - now) / 1000));
          controls += button('kill', 'Crosshair', left ? `${left} ث` : 'إقصاء', !!victim && !left, victim?.seat);
          controls += button('vent', 'ArrowDownToLine', 'تهوية', now >= p.ventReady && VENTS.some(v => distance(p, v) <= 1.1));
          controls += button('lights', 'LightbulbOff', 'الضو', !g.sabotage && now >= g.sabotageReady);
          controls += button('reactor', 'Radiation', 'المفاعل', !g.sabotage && now >= g.sabotageReady);
        }
        const body = g.bodies.find(b => distance(p, b) <= 2);
        controls += button('report', 'Megaphone', 'بلاغ', !!body, body?.seat);
        if (g.sabotage) controls += button('repair', 'Wrench', 'نصلح', distance(p, STATIONS[g.sabotage.kind === 'lights' ? 2 : 0]) <= 1.1);
        else {
          const wait=Math.max(0,Math.ceil((g.meetingReady-now)/1000));
          controls += button('emergency', 'BellRing', !p.emergencies?'استعملتي الاجتماع':wait?`اجتماع · ${wait} ث`:distance(p,EMERGENCY)>1.1?'قرب لزر الاجتماع':'اجتماع', p.emergencies > 0 && !wait && distance(p, EMERGENCY) <= 1.1);
        }
      }
    }
    if ($('#ship-actions').innerHTML !== controls) $('#ship-actions').innerHTML = controls;
    document.querySelectorAll('[data-step]').forEach(b => { b.disabled = g.phase !== 'round' || p.left || (!!p.task && this.taskDismissed !== p.task.started); });
    const overlay = $('#ship-overlay');
    let key, html = '';
    if (g.phase === 'meeting') {
      const m = g.meeting, discussion = now < m.discussUntil;
      key = JSON.stringify([g.phase, m, Math.ceil((discussion ? m.discussUntil : m.until) / 1000 - now / 1000), p.alive]);
      html = `<h2>${this.icon('Megaphone')}${m.body === null ? 'اجتماع طارئ' : 'تلقى شي واحد مقصي'}</h2><p>${discussion ? 'وقت النقاش' : 'وقت التصويت'} · ${Math.max(0, Math.ceil(((discussion ? m.discussUntil : m.until) - now) / 1000))} ث</p><div class="ship-votes">${g.members.map((mbr, i) => `<button class="vote-player color-${i}" data-ship="vote" data-target="${i}" ${discussion || !p.alive || m.myVote !== undefined || !mbr.alive || mbr.left ? 'disabled' : ''}><span class="crew-chip"></span><bdi>${this.esc(r.players[i].name)}</bdi><small>${mbr.left ? 'خرج' : !mbr.alive ? 'مقصي' : m.voted.includes(i) ? 'صوت' : 'حي'}</small></button>`).join('')}</div>${button('vote', 'SkipForward', m.myVote !== undefined ? 'تسجل التصويت ديالك' : 'نتخطى', !discussion && p.alive && m.myVote === undefined, -1)}<p class="muted">${p.alive ? 'هضرو فدردشة الطابلة قبل التصويت' : 'الشبح ما كيصوتش وما كيهضرش مع الأحياء'}</p>`;
    } else if (g.phase === 'ended') {
      key = 'ended';
      const won = r.winners?.includes(r.players[r.seat].id), net = (r.payouts?.[r.players[r.seat].id] || 0) - 10;
      html = `<h1>${this.icon(won ? 'Crown' : 'Flag')}${g.draw ? 'تعادل' : won ? 'ربحتو!' : 'الجولة الجاية ديالكم'}</h1><p>${this.esc(g.reason || '')}</p><strong>${net > 0 ? '+' : ''}${net} كوينز</strong><div class="ship-votes">${g.members.map((m, i) => `<div class="vote-player color-${i}"><span class="crew-chip"></span><bdi>${this.esc(r.players[i].name)}</bdi><small>${m.role === 'impostor' ? 'المخرب' : 'الطاقم'}</small></div>`).join('')}</div><button class="primary" data-game="among">${this.icon('RotateCcw')}جولة جديدة</button><button class="secondary" data-page="home">الدار</button>`;
    } else if (p.task && this.taskDismissed !== p.task.started) {
      const ready = now - p.task.started >= 3000;
      key = JSON.stringify([p.task, this.answer, ready]);
      const symbols = ['Zap', 'Circle', 'Triangle', 'Square'];
      html = `<h2>${this.esc(STATIONS[p.task.station].name)}</h2><div class="task-sequence" aria-label="ترتيب الرموز">${p.task.code.map(i => this.icon(symbols[i])).join('')}</div><div class="task-keys">${symbols.map((s, i) => button('symbol', s, String(i + 1), (this.answer?.length || 0) < 4, i)).join('')}</div><div class="task-answer">${(this.answer || []).map(i => this.icon(symbols[i])).join('') || '••••'}</div>${button('task-finish', 'Check', ready ? 'نأكد' : 'كنربطو…', ready && this.answer?.length === 4)}${button('clear', 'RotateCcw', 'نعاود')}${button('task-cancel', 'X', 'نسد')}`;
    } else { key = 'none'; }
    if (key !== this.overlayKey) { overlay.innerHTML = html; overlay.hidden = !html; this.overlayKey = key; }
  }
  draw() {
    const canvas = this.canvas, ctx = this.ctx, box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = Math.min(devicePixelRatio || 1, navigator.hardwareConcurrency<=4?1:1.5);
    if (canvas.width !== Math.round(box.width * dpr) || canvas.height !== Math.round(box.height * dpr)) { canvas.width = Math.round(box.width * dpr); canvas.height = Math.round(box.height * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = box.width, h = box.height, g = this.room.game, p = g.me;
    if(this.overview){this.drawOverview(ctx,w,h,g,p);return;}
    const now=performance.now(),dt=Math.min((now-(this.drawAt || now))/1000,.05);this.drawAt=now;
    const s = this.scale = Math.max(w/10,h/6.2);
    const focus = this.positions.get(this.room.seat) || p;
    const ox = this.ox = w >= 21 * s ? (w - 21 * s) / 2 : Math.min(0, Math.max(w - 21 * s, w / 2 - (focus.x + .5) * s));
    const oy = this.oy = h >= 12 * s ? (h - 12 * s) / 2 : Math.min(0, Math.max(h - 12 * s, h / 2 - (focus.y + .5) * s));
    const space = ctx.createLinearGradient(0, 0, w, h);
    space.addColorStop(0, '#07121d'); space.addColorStop(0.55, '#102332'); space.addColorStop(1, '#08131d');
    ctx.fillStyle = space; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = (i * 127 + 33) % w, y = (i * 67 + 19) % h;
      ctx.fillStyle = `rgba(164,211,230,${0.18 + ((i * 13) % 7) / 14})`;
      ctx.fillRect(x, y, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
    }
    ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);
    const mapScale = Math.min(112, Math.max(64, Math.ceil(s * dpr)));
    const mapKey = JSON.stringify([p.role, p.tasks, p.completed, mapScale]);
    if (!this.mapCache || this.mapCache.key !== mapKey) {
      const map = document.createElement('canvas');
      map.width = 21 * mapScale; map.height = 12 * mapScale;
      const mapCtx = map.getContext('2d');
      mapCtx.setTransform(mapScale, 0, 0, mapScale, 0, 0);
      this.drawShip(mapCtx, g, p);
      this.mapCache = { key: mapKey, canvas: map };
    }
    ctx.drawImage(this.mapCache.canvas, 0, 0, 21, 12);
    for(let y=0;y<SHIP.length;y++)for(let x=0;x<SHIP[y].length;x++)if(SHIP[y][x]==='.' && !visible(p,{x,y},g.radius)){
      ctx.fillStyle='#030a10aa';ctx.fillRect(x,y,1,1);
    }
    if (this.path.length) {
      const dest = this.path.at(-1), pulse = 0.18 + (Math.sin(Date.now() / 180) + 1) * 0.08;
      ctx.fillStyle = `rgba(157,245,207,${pulse})`; ctx.beginPath();
      ctx.arc(dest.x + 0.5, dest.y + 0.5, 0.29, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a5f0c9'; ctx.lineWidth = 0.045; ctx.stroke();
    }
    for (const b of g.bodies) this.drawBody(ctx, b);
    if (g.sabotage?.kind === 'lights' && p.role !== 'impostor' && p.alive) {
      const lamp = ctx.createRadialGradient(focus.x + 0.5, focus.y + 0.5, 0.7, focus.x + 0.5, focus.y + 0.5, 5.2);
      lamp.addColorStop(0, 'rgba(3,8,16,0)'); lamp.addColorStop(0.42, 'rgba(3,8,16,0.2)'); lamp.addColorStop(1, 'rgba(3,8,16,0.84)');
      ctx.fillStyle = lamp; ctx.fillRect(0, 0, 21, 12);
    } else if (g.sabotage?.kind === 'reactor') {
      ctx.fillStyle = 'rgba(255,49,53,0.075)'; ctx.fillRect(0, 0, 21, 12);
    }
    for (const m of g.members) {
      if (m.x === undefined || m.left || (!m.alive && m.seat !== this.room.seat)){this.positions.delete(m.seat);continue;}
      const target=m.seat===this.room.seat && this.predicted?this.predicted:m;
      const previous = this.positions.get(m.seat) || { x: m.x, y: m.y };
      if(distance(previous,target)>2){previous.x=target.x;previous.y=target.y;}
      const moving = Math.abs(target.x - previous.x) + Math.abs(target.y - previous.y) > 0.035;
      const facing = target.x === previous.x ? 0 : Math.sign(target.x - previous.x);
      const blend=1-Math.exp(-14*dt);
      previous.x += (target.x - previous.x) * blend; previous.y += (target.y - previous.y) * blend; this.positions.set(m.seat, previous);
      this.drawCrew(ctx, previous.x + 0.5, previous.y + 0.5, COLORS[m.seat], !m.alive, m.seat === this.room.seat, moving, facing);
      ctx.font = 'bold 0.16px Tahoma'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const label = m.seat === this.room.seat ? 'نتا' : this.room.players[m.seat].name.slice(0,9);
      const width = Math.min(.94,ctx.measureText(label).width + 0.12);
      ctx.fillStyle = '#07111bd9'; ctx.beginPath(); ctx.roundRect(previous.x + 0.5 - width / 2, previous.y - 0.24, width, 0.25, 0.08); ctx.fill();
      ctx.fillStyle = '#f3f8fa'; ctx.fillText(label, previous.x + 0.5, previous.y - 0.115,.82);
    }
    ctx.restore();
  }
  drawShip(ctx, g, p) {
    ctx.fillStyle = '#050b13'; ctx.beginPath(); ctx.roundRect(-0.18, -0.18, 21.36, 12.36, 0.48); ctx.fill();
    const hull = ctx.createLinearGradient(0, 0, 21, 12);
    hull.addColorStop(0, '#071219'); hull.addColorStop(0.5, '#03090f'); hull.addColorStop(1, '#0a1620');
    ctx.fillStyle = hull; ctx.beginPath(); ctx.roundRect(0, 0, 21, 12, 0.36); ctx.fill();
    for (let y = 0; y < SHIP.length; y++) for (let x = 0; x < SHIP[y].length; x++) {
      if (SHIP[y][x] !== '.') continue;
      const room = ROOMS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      const floor = ctx.createLinearGradient(x, y, x + 0.8, y + 1);
      floor.addColorStop(0, room ? '#244b43' : '#355c54'); floor.addColorStop(1, room ? '#102d29' : '#1d3c35');
      ctx.fillStyle = floor; ctx.fillRect(x, y, 1, 1);
      if(this.deckTexture.complete && this.deckTexture.naturalWidth){ctx.save();ctx.globalAlpha=.64;ctx.drawImage(this.deckTexture,x,y,1,1);ctx.restore();}
      ctx.strokeStyle = 'rgba(219,192,119,0.16)'; ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.moveTo(x + 0.09, y + 0.8); ctx.lineTo(x + 0.09, y + 0.09); ctx.lineTo(x + 0.8, y + 0.09); ctx.stroke();
      ctx.strokeStyle = 'rgba(157,194,205,0.12)'; ctx.lineWidth = 0.018; ctx.strokeRect(x + 0.04, y + 0.04, 0.92, 0.92);
      ctx.fillStyle = 'rgba(157,194,205,0.08)'; ctx.fillRect(x + 0.1, y + 0.1, 0.035, 0.035);
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) if (SHIP[y + dy]?.[x + dx] !== '.') {
        ctx.strokeStyle = room?.color || '#a2bbc5'; ctx.lineWidth = 0.11; ctx.beginPath();
        if (dx) { const edge = x + (dx > 0 ? 1 : 0); ctx.moveTo(edge, y + 0.08); ctx.lineTo(edge, y + 0.92); }
        else { const edge = y + (dy > 0 ? 1 : 0); ctx.moveTo(x + 0.08, edge); ctx.lineTo(x + 0.92, edge); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(225,245,248,0.45)'; ctx.lineWidth = 0.025; ctx.stroke();
      }
    }
    for (const r of ROOMS) {
      ctx.fillStyle = `${r.color}22`; ctx.beginPath(); ctx.roundRect(r.x + 0.12, r.y + 0.65, r.w - 0.24, 2.98, 0.18); ctx.fill();
      ctx.fillStyle = r.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 0.22px Tahoma';
      ctx.fillText(r.name, r.x + r.w / 2, r.y + r.h - .25);
      ctx.fillStyle = `${r.color}bb`; ctx.fillRect(r.x + 0.63, r.y + 0.72, r.w - 1.26, 0.025);
    }
    this.drawRoomProps(ctx);
    for (const v of VENTS) this.drawVent(ctx, v);
    STATIONS.forEach((station, i) => {
      const active = p.role === 'crew' && p.tasks.includes(i) && !p.completed.includes(i);
      this.drawConsole(ctx, station, active, i);
    });
    this.drawEmergencyButton(ctx);
  }
  drawOverview(ctx,w,h,g,p) {
    ctx.fillStyle='#06131d';ctx.fillRect(0,0,w,h);
    const s=Math.min((w-36)/21,(h-36)/12),ox=(w-21*s)/2,oy=(h-12*s)/2;
    ctx.save();ctx.translate(ox,oy);ctx.scale(s,s);
    for(let y=0;y<SHIP.length;y++)for(let x=0;x<SHIP[y].length;x++)if(SHIP[y][x]==='.'){
      ctx.fillStyle='#193c45';ctx.fillRect(x,y,1,1);ctx.strokeStyle='#49777e';ctx.lineWidth=.02;ctx.strokeRect(x,y,1,1);
    }
    ctx.font='bold .28px Tahoma';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const r of ROOMS){ctx.fillStyle=r.color;ctx.fillText(r.name,r.x+r.w/2,r.y+1);}
    for(const station of p.tasks.filter(i=>!p.completed.includes(i)).map(i=>STATIONS[i])){ctx.fillStyle='#f8d37f';ctx.beginPath();ctx.arc(station.x+.5,station.y+.5,.2,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(p.x+.5,p.y+.5,.22,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  drawRoomProps(ctx) {
    ctx.save();
    ctx.fillStyle = '#101e2b'; ctx.strokeStyle = '#59717e'; ctx.lineWidth = 0.045;
    ctx.beginPath(); ctx.roundRect(9.3, 2.3, 1.4, 0.48, 0.13); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9a4449'; ctx.beginPath(); ctx.arc(10, 2.53, 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#192e3a'; ctx.beginPath(); ctx.roundRect(8.25, 3.45, 0.85, 0.5, 0.1); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(11.9, 3.45, 0.85, 0.5, 0.1); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#59d6b4', '#e7b760', '#77b9db'][i];
      ctx.beginPath(); ctx.arc(8.48 + i * 0.2, 3.65, 0.055, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#192c38'; ctx.strokeStyle = '#52717d';
    for (const [x, y, color] of [[1.2, 2.3, '#e78b72'], [15.4, 2.35, '#77b8e8'], [16.5, 2.35, '#9bdbce'], [1.2, 8.3, '#e5c06b'], [4.4, 8.3, '#87d3b1'], [15.35, 8.3, '#b8a2df']]) {
      ctx.beginPath(); ctx.roundRect(x, y, 0.52, 1.1, 0.12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x + 0.1, y + 0.13, 0.32, 0.44, 0.06); ctx.fill();
      ctx.fillStyle = '#192c38';
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i === 1 ? '#a5e4c1' : '#62808c'; ctx.fillRect(x + 0.13 + i * 0.1, y + 0.72, 0.045, 0.12); }
    }
    for (let i = 0; i < 3; i++) {
      const x = 15.7 + i * 0.95;
      ctx.fillStyle = '#16323c'; ctx.beginPath(); ctx.roundRect(x, 8.8, 0.58, 1.45, 0.18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ['#7dd4cf', '#e2bc72', '#a9a6e7'][i]; ctx.beginPath(); ctx.roundRect(x + 0.15, 9.05, 0.28, 0.56, 0.12); ctx.fill();
      ctx.fillStyle = '#a6d7de'; ctx.fillRect(x + 0.12, 9.7, 0.34, 0.04);
    }
    ctx.strokeStyle = '#53707b'; ctx.lineWidth = 0.07;
    for (const [x, y] of [[8.25, 8.25], [11.9, 8.25], [3.1, 3.3], [18, 3.3]]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.62, y); ctx.lineTo(x + 0.62, y + 0.55); ctx.stroke();
    }
    ctx.restore();
  }
  drawConsole(ctx, station, active, index) {
    const { x, y } = station, glow = active ? '#f4c66c' : '#5faebc';
    ctx.save();
    if (active) { ctx.shadowColor = glow; ctx.shadowBlur = 0.22; }
    ctx.fillStyle = '#0a1720'; ctx.strokeStyle = '#526d79'; ctx.lineWidth = 0.045;
    ctx.beginPath(); ctx.roundRect(x + 0.03, y + 0.04, 0.94, 0.82, 0.13); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = '#203a47';
    ctx.beginPath(); ctx.roundRect(x + 0.12, y + 0.12, 0.76, 0.55, 0.09); ctx.fill();
    const screen = ctx.createLinearGradient(0, y + 0.15, 0, y + 0.62);
    screen.addColorStop(0, active ? '#477a71' : '#276274'); screen.addColorStop(1, '#142b3a');
    ctx.fillStyle = screen; ctx.beginPath(); ctx.roundRect(x + 0.18, y + 0.17, 0.64, 0.38, 0.055); ctx.fill();
    ctx.strokeStyle = `${glow}bb`; ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.moveTo(x + 0.24, y + 0.43); ctx.lineTo(x + 0.35, y + 0.31 + (index % 2) * 0.08); ctx.lineTo(x + 0.47, y + 0.4); ctx.lineTo(x + 0.62, y + 0.25); ctx.lineTo(x + 0.75, y + 0.33); ctx.stroke();
    ctx.fillStyle = active ? '#ffe29a' : '#74dbbb'; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.75, 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#718995'; ctx.fillRect(x + 0.25, y + 0.78, 0.5, 0.06);
    if (active) {
      const bob = Math.sin(Date.now() / 220) * 0.045;
      ctx.fillStyle = '#ffe4a0'; ctx.font = 'bold 0.46px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', x + 0.5, y - 0.12 + bob);
    }
    ctx.restore();
  }
  drawVent(ctx, v) {
    ctx.save(); ctx.fillStyle = '#09151f'; ctx.strokeStyle = '#8497a2'; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.roundRect(v.x + 0.06, v.y + 0.23, 0.88, 0.55, 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#182b37'; ctx.beginPath(); ctx.roundRect(v.x + 0.13, v.y + 0.29, 0.74, 0.4, 0.08); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i === 2 ? '#81939d' : '#526b77';
      ctx.fillRect(v.x + 0.22 + i * 0.14, v.y + 0.32, 0.055, 0.34);
    }
    ctx.restore();
  }
  drawEmergencyButton(ctx) {
    const { x, y } = EMERGENCY;
    ctx.save(); ctx.fillStyle = '#111e2a'; ctx.strokeStyle = '#82929a'; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.roundRect(x + 0.12, y + 0.24, 0.76, 0.64, 0.17); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e45158'; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.43, 0.24, 0.15, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c33f48'; ctx.beginPath(); ctx.roundRect(x + 0.26, y + 0.42, 0.48, 0.16, 0.07); ctx.fill();
    ctx.fillStyle = '#ffb0a2'; ctx.fillRect(x + 0.35, y + 0.39, 0.3, 0.035);
    ctx.restore();
  }
  drawBody(ctx, body) {
    ctx.save(); ctx.translate(body.x + 0.5, body.y + 0.5); ctx.rotate(-0.17);
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(0.03, 0.23, 0.46, 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS[body.seat]; ctx.strokeStyle = '#121820'; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.roundRect(-0.34, -0.19, 0.68, 0.38, 0.15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bce8ed'; ctx.beginPath(); ctx.roundRect(-0.2, -0.19, 0.4, 0.19, 0.07); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0d1821'; ctx.fillRect(-0.34, 0.15, 0.68, 0.08);
    ctx.strokeStyle = '#fff1d1'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-0.13, 0.17); ctx.lineTo(0.13, 0.17); ctx.stroke();
    ctx.restore();
  }
  drawCrew(ctx, x, y, color, ghost, self, moving = false, facing = 0) {
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = ghost ? 0.5 : 1;
    const stride = moving ? Math.sin(Date.now() / 75) * 0.07 : 0, bob = moving ? Math.abs(Math.sin(Date.now() / 75)) * 0.035 : Math.sin(Date.now() / 500) * 0.012;
    if (self) { ctx.strokeStyle = '#ffe19b'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.ellipse(0, 0.32, 0.43, 0.18, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#070e16'; ctx.beginPath(); ctx.ellipse(0, 0.37, 0.32, 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(facing * 0.018, -bob);
    ctx.fillStyle = '#172530'; ctx.strokeStyle = '#09131d'; ctx.lineWidth = 0.055;
    ctx.beginPath(); ctx.roundRect(0.19, -0.13, 0.2, 0.4, 0.08); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.strokeStyle = '#101a25'; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.roundRect(-0.26 - stride, 0.23, 0.2, 0.22, 0.08); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(0.06 + stride, 0.23, 0.2, 0.22, 0.08); ctx.fill(); ctx.stroke();
    const suit = ctx.createLinearGradient(-0.32, -0.31, 0.29, 0.3);
    suit.addColorStop(0, '#ffffff55'); suit.addColorStop(0.22, color); suit.addColorStop(1, '#07111d99');
    ctx.fillStyle = suit; ctx.strokeStyle = '#111c28'; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.roundRect(-0.32, -0.32, 0.64, 0.64, 0.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#132733'; ctx.beginPath(); ctx.roundRect(-0.25, -0.23, 0.5, 0.28, 0.12); ctx.fill(); ctx.stroke();
    const visor = ctx.createLinearGradient(-0.22, -0.22, 0.19, 0.04);
    visor.addColorStop(0, '#f4ffff'); visor.addColorStop(0.22, '#bcebf2'); visor.addColorStop(0.75, '#71afc1'); visor.addColorStop(1, '#3c778e');
    ctx.fillStyle = visor; ctx.strokeStyle = '#173a4c'; ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.roundRect(-0.23, -0.21, 0.46, 0.25, 0.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.roundRect(-0.15, -0.18, 0.11, 0.035, 0.02); ctx.fill();
    ctx.fillStyle = '#dff8fb'; ctx.fillRect(-0.03, 0.2, 0.07, 0.035);
    ctx.restore();
  }
}
