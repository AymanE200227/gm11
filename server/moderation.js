import { randomUUID } from 'node:crypto';
import { forfeit } from './games.js';
import { createAmong, amongMove, amongTick, amongDeadline, viewAmong } from './among.js';
import { createGame, move, viewGame } from './games.js';
import { issuePasswordReset } from './account-security.js';
import { badgeFor, badgeSource, gamesPlayed, winRate } from './badges.js';
import { extrasRoute } from './rewards.js';

const fail = message => { throw Error(message); };
const clean = (value, min, max) => {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max) fail(`النص خاصو يكون بين ${min} و${max} حرف`);
  return value.trim().replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
};
const pageOf = (rows, url) => {
  const page = Math.max(1, Math.min(10000, Number(url.searchParams.get('page')) || 1));
  return { items:rows.slice((page-1)*30,page*30), page, total:rows.length, pages:Math.max(1,Math.ceil(rows.length/30)) };
};
function audit(store, actor, action, target, reason) {
  store.state.audit = [...(store.state.audit || []), { id:randomUUID(), actor, action, target, reason, at:Date.now() }].slice(-500);
}
function publicAccount(store, user) {
  return { id:user.id, name:user.name, coins:user.coins, wins:user.wins, losses:user.losses, gamesPlayed:gamesPlayed(user), winRate:Math.round(winRate(user)*100), badge:badgeFor(user), badgeSource:badgeSource(user),
    isAdmin:store.isAdmin(user.id), ban:store.restricted(user.id,'ban'), mute:store.restricted(user.id,'mute'), gameBan:store.restricted(user.id,'gameBan'), avatar:user.avatar||'', avatarColor:user.avatarColor||'teal', avatarIcon:user.avatarIcon||'UserRound' };
}
function removeFromGame(store,room,id) {
  if(room.voice)delete room.voice[id];
  if(room.signals)room.signals=room.signals.filter(s=>s.from!==id&&s.to!==id);
  if(!room.players.includes(id))return;
  if(room.status==='waiting') {
    room.players=room.players.filter(p=>p!==id);room.version++;
    if(!room.players.length)room.status='cancelled';
  } else if(room.status==='playing') {
    const seat=room.players.indexOf(id);
    if(room.kind==='among') {if(room.game.members[seat].left)return;amongMove(room.game,seat,{type:'leave'});room.deadline=amongDeadline(room.game);}
    else if(room.kind==='hunt'){if(room.game.members[seat].left)return;forfeit(room.game,seat);room.deadline=Date.now()+500;}
    else {if(room.game.out.includes(seat))return;forfeit(room.game,seat);room.deadline=Date.now()+90000;}
    room.version++;store.settle(room,'moderation');
  }
}
function moderateUser(store, actor, body) {
  if (typeof body.user !== 'string' || !Object.hasOwn(store.state.users, body.user)) fail('الحساب ما كاينش');
  const user=store.state.users[body.user];
  if (!user || store.isAdmin(user.id)) fail('ما يمكنش تبدل هاد الحساب من هنا');
  if (!['ban','unban','mute','unmute','gameBan','gameUnban','coins','resetPassword','removePhoto','avatar','badge','blacian','removeBlacian'].includes(body.action)) fail('اختيار ما صالحش');
  const reason=clean(body.reason,3,300);
  let extra={};
  if (body.action==='blacian') {
    user.gifts = [...new Set([...(user.gifts || []), 'avatar-blacian', 'frame-blacian'])];
    user.blacianBoost = true;
    user.equipped = {...user.equipped, portrait:'avatar-blacian', frame:'frame-blacian'};
  }
  else if (body.action==='removeBlacian') {
    user.gifts = (user.gifts || []).filter(x => !['avatar-blacian','frame-blacian'].includes(x));
    for (const slot of ['portrait','frame']) if (user.equipped?.[slot]?.endsWith('-blacian')) delete user.equipped[slot];
  }
  else if (body.action==='unban') delete user.ban;
  else if(body.action==='unmute') delete user.mute;
  else if(body.action==='gameUnban')delete user.gameBan;
  else if(body.action==='coins') {
    if(!Number.isSafeInteger(body.delta)||body.delta===0||Math.abs(body.delta)>1000000||body.expectedCoins!==user.coins)fail('راجع الرصيد والمبلغ وعاود');
    const next=user.coins+body.delta;if(!Number.isSafeInteger(next)||next<0||next>10000000)fail('الرصيد خاصو يبقى بين 0 و10000000');
    extra={before:user.coins,after:next};user.coins=next;
  } else if(body.action==='resetPassword')extra={reset:issuePasswordReset(store,user)};
  else if(body.action==='removePhoto')user.avatar='';
  else if(body.action==='avatar') {
    if(!['Crown','Flame','Star','Sparkles','Shield','UserRound'].includes(body.avatarIcon)||!['gold','rose','sky','violet','mint','teal'].includes(body.avatarColor))fail('أفاتار ما صالحش');
    user.avatar='';user.avatarIcon=body.avatarIcon;user.avatarColor=body.avatarColor;
    if(user.equipped)delete user.equipped.portrait;
  }
  else if(body.action==='badge') {
    if (!['gold', 'silver', 'none'].includes(body.badge)) fail('شارة ما صالحةش');
    user.badgeOverride = body.badge;
    if(user.equipped)delete user.equipped.frame;
  }
  else {
    if (![3600000,86400000,604800000,0].includes(body.duration)) fail('مدة ما صالحةش');
    user[body.action] = { reason, at:Date.now(), until:body.duration ? Date.now()+body.duration : null, by:actor };
    for(const room of Object.values(store.state.rooms)) {
      if(room.voice)delete room.voice[user.id];
      if(room.signals)room.signals=room.signals.filter(s=>s.from!==user.id&&s.to!==user.id);
      if(body.action==='gameBan'||(body.action==='ban'&&room.kind==='hunt')){removeFromGame(store,room,user.id);continue;}
      if(body.action!=='ban'||!room.players.includes(user.id))continue;
      if(room.status==='waiting') {
        room.players=room.players.filter(id=>id!==user.id);room.version++;
        if(!room.players.length)room.status='cancelled';
      } else if(room.status==='playing') {
        const seat=room.players.indexOf(user.id);
        if(room.game.out.includes(seat))continue;
        if(room.kind==='among'){amongMove(room.game,seat,{type:'leave'});room.deadline=amongDeadline(room.game);}
        else {forfeit(room.game,seat);room.deadline=Date.now()+90000;}
        room.version++;store.settle(room,'moderation');
      }
    }
    if(body.action==='ban')for(const [token,session] of Object.entries(store.state.sessions))if(session.user===user.id)delete store.state.sessions[token];
  }
  audit(store,actor,body.action,user.id,reason+(body.action==='coins'?` (${extra.before} -> ${extra.after})`:''));
  return {ok:true,user:publicAccount(store,user),...extra};
}
function scopeTarget(store, scope) {
  if(scope==='global')return store.state;
  const room=store.state.rooms[scope] || store.state.direct?.[scope] || store.state.groups?.[scope];if(!room)fail('الطابلة ما كايناش');return room;
}
function testConfig(kind, mode) {
  const counts = { one: 2, two: 4, many: 8 };
  if (!['one', 'two', 'many'].includes(mode)) fail('اختار نوع الاختبار');
  if (kind === 'among') return { count: counts[mode === 'one' ? 'one' : mode === 'two' ? 'two' : 'many'] };
  if (mode === 'one' && ['carta', 'ronda', 'dama', 'tictactoe'].includes(kind)) return { count: 2 };
  if (mode === 'two' && kind === 'carta') return { count: 4 };
  fail('هاد اللعبة ما كتدعمش هاد العدد فالمختبر');
}
function testView(test, selected = 0) {
  const g = test.game;
  if (test.kind === 'among') {
    const visible = viewAmong(g, Math.min(selected, g.members.length - 1));
    return { id: test.id, kind: test.kind, mode: test.mode, selected, players: test.players,
      game: { ...visible, members: g.members.map((m, seat) => ({ seat, x: m.x, y: m.y, alive: m.alive, left: m.left, role: m.role, completed: m.completed.length, tasks: m.tasks })) } };
  }
  const visible = viewGame(g, Math.min(selected, test.players.length - 1));
  return { id: test.id, kind: test.kind, mode: test.mode, selected, players: test.players,
    game: { ...visible, hands: g.hands, board: g.board, legalMoves: visible.legalMoves || [] } };
}
function makeTest(store, actor, body) {
  const kind = body.kind;
  if (!['carta', 'ronda', 'dama', 'tictactoe', 'among'].includes(kind)) fail('لعبة ما معروفةش');
  const { count } = testConfig(kind, body.mode);
  store.state.testGames ||= [];
  if (store.state.testGames.filter(t => t.owner === actor).length >= 5) fail('عندك بزاف ديال الاختبارات محلولين');
  const id = randomUUID(), player = store.state.users[actor];
  const players = Array.from({ length: count }, (_, seat) => ({ id: seat === 0 ? actor : `test-bot-${id}-${seat}`, name: seat === 0 ? player.name : `لاعب ${seat + 1}`, team: null, bot: seat !== 0 }));
  const game = kind === 'among' ? createAmong(count) : createGame(kind, count);
  const test = { id, owner: actor, kind, mode: body.mode, created: Date.now(), selected: 0, players, game };
  store.state.testGames.push(test);
  return testView(test);
}
function testRoute(store, actor, path, method, body, url) {
  if (path === '/api/admin/test-games' && method === 'GET') {
    return { items: (store.state.testGames || []).filter(t => t.owner === actor).reverse().map(t => ({ id: t.id, kind: t.kind, mode: t.mode, created: t.created, count: t.players.length })) };
  }
  if (path === '/api/admin/test-games' && method === 'POST') return store.commit(() => makeTest(store, actor, body));
  const match = path.match(/^\/api\/admin\/test-games\/([a-f0-9-]{36})$/);
  if (!match) return undefined;
  const test = (store.state.testGames || []).find(t => t.id === match[1] && t.owner === actor);
  if (!test) fail('الاختبار ما كاينش');
  if (method === 'GET') return testView(test, test.selected);
  if (method !== 'POST') fail('طلب المختبر ما صالحش');
  return store.commit(() => {
    // commit clones state; mutations must target the transaction's copy.
    const test = store.state.testGames.find(t => t.id === match[1] && t.owner === actor);
    if (body.type === 'delete') {
      store.state.testGames = store.state.testGames.filter(t => t.id !== test.id);
      audit(store, actor, 'test-delete', test.id, 'Admin test cleanup');
      return { ok: true };
    }
    if (body.type === 'seat') {
      if (!Number.isInteger(body.seat) || body.seat < 0 || body.seat >= test.players.length) fail('بلاصة ما صالحةش');
      test.selected = body.seat; return testView(test, test.selected);
    }
    if (body.type === 'role') {
      if (test.kind !== 'among' || !Number.isInteger(body.seat) || body.seat < 0 || body.seat >= test.players.length || !['crew', 'impostor'].includes(body.role)) fail('تبديل الدور غير متاح');
      test.game.members[body.seat].role = body.role;
      audit(store, actor, 'test-role', `${test.id}:${body.seat}`, `role=${body.role}`);
      return testView(test, test.selected);
    }
    if (body.type === 'reset') {
      test.game = test.kind === 'among' ? createAmong(test.players.length) : createGame(test.kind, test.players.length);
      test.timeOffset = 0; test.selected = 0; return testView(test);
    }
    const seat = test.selected;
    const time = Date.now() + (test.timeOffset || 0);
    if(test.kind === 'among') test.game.members.forEach(p=>{if(!p.left)p.lastSeen=time;});
    if(body.type === 'tick' && test.kind === 'among') {
      test.timeOffset = (test.timeOffset || 0) + 15000;
      amongTick(test.game, time + 15000);
      return testView(test, seat);
    }
    if (body.type === 'play') {
      if (test.kind === 'among') amongMove(test.game, seat, body.action, time);
      else move(test.game, seat, body.action);
      return testView(test, seat);
    }
    fail('حركة المختبر ما معروفةش');
  });
}
export function moderationRoute(store,id,url,method,body={}) {
  const path=url.pathname;
  if(path==='/api/reports'&&method==='POST')return store.commit(()=>{
    const scope=body.scope || 'global', target=scopeTarget(store,scope);
    if(scope!=='global'&&!target.players.includes(id))fail('ما عندكش الحق لهاد الطابلة');
    const message=body.messageId ? target.chat?.find(m=>m.id===body.messageId&&!m.deleted) : null;
    if(body.messageId&&!message)fail('الرسالة ما بقاتش متوفرة');
    if(message?.ghost && target.status==='playing' && target.game.members[target.players.indexOf(id)]?.alive)fail('الرسالة ما بقاتش متوفرة');
    const accused=message?.user || body.user;
    if(typeof accused!=='string'||!Object.hasOwn(store.state.users,accused)||accused===id)fail('اختار حساب آخر');
    if(!['spam','abuse','cheating','other'].includes(body.reason))fail('اختار سبب البلاغ');
    const detail=body.detail ? clean(body.detail,1,1000) : '';
    store.state.reports ||= [];
    const duplicate=store.state.reports.find(r=>r.by===id&&r.user===accused&&r.scope===scope&&r.messageId===(message?.id||null)&&!['resolved','dismissed'].includes(r.status));
    if(duplicate)return {ok:true,id:duplicate.id};
    const user=store.state.users[id], recent=(user.reportTimes||[]).filter(t=>Date.now()-t<3600000);
    if(recent.length>=5)fail('وصلتي للحد ديال البلاغات، عاود من بعد ساعة');
    if(store.state.reports.length>=1000)fail('البلاغات عامرين دابا، عاود من بعد');
    const entry={id:randomUUID(),by:id,user:accused,scope,messageId:message?.id||null,reason:body.reason,detail,status:'open',at:Date.now(),
      evidence:message?{text:message.text,audio:!!message.audio,at:message.at}:null, note:''};
    store.state.reports.push(entry);user.reportTimes=[...recent,Date.now()];
    return {ok:true,id:entry.id};
  });
  if(path==='/api/support') {
    if(method==='GET')return {tickets:(store.state.tickets||[]).filter(t=>t.user===id).map(t=>({...t,messages:t.messages.map(m=>({text:m.text,at:m.at,admin:m.admin}))})).sort((a,b)=>b.updated-a.updated)};
    if(method==='POST')return store.commit(()=>{
      const text=clean(body.text,3,2000), user=store.state.users[id];
      if(Date.now()-(user.lastSupport||0)<3000)fail('تسنى شوية قبل الطلب الجاي');
      store.state.tickets ||= [];
      let ticket;
      if(body.id) {
        ticket=store.state.tickets.find(t=>t.id===body.id&&t.user===id);
        if(!ticket)fail('الطلب ما كاينش');
        if(ticket.status==='closed')fail('هاد الطلب تسد، فتح طلب جديد');
        if(ticket.messages.length>=50)fail('وصل هاد الطلب للحد، فتح طلب جديد');
      } else {
        if(store.state.tickets.filter(t=>t.user===id&&t.status!=='closed').length>=5)fail('عندك 5 طلبات محلولين، تسنى الجواب');
        if(store.state.tickets.length>=1000)fail('الدعم عامر دابا، عاود من بعد');
        ticket={id:randomUUID(),user:id,subject:clean(body.subject,3,100),status:'open',at:Date.now(),messages:[]};
        store.state.tickets.push(ticket);
      }
      ticket.messages.push({text,at:Date.now(),admin:false});ticket.updated=Date.now();ticket.status='open';user.lastSupport=Date.now();
      return {ok:true,id:ticket.id};
    });
  }
  if(!path.startsWith('/api/admin/'))return undefined;
  if(!store.isAdmin(id))fail('ما عندكش صلاحية الإدارة');
  if(path === '/api/admin/self-style' && method === 'POST') return extrasRoute(store,id,path,method,body);
  const tests = testRoute(store, id, path, method, body, url);
  if (tests !== undefined) return tests;
  const adminAudio = path.match(/^\/api\/admin\/audio\/(global|\d{6}|dm-[a-f0-9-]{36})\/([a-f0-9-]{36})$/);
  if (adminAudio && method === 'GET') {
    const [, scope, key] = adminAudio;
    if (scope !== 'global' && !(store.state.reports || []).some(r => r.scope === scope)) fail('راجع البلاغ ديال الطابلة أولا');
    const target = scopeTarget(store, scope), entry = target.chat?.find(m => m.id === key && m.audio && !m.deleted);
    if (!entry) fail('الرسالة الصوتية ما بقاتش متوفرة');
    const audio = store.persistence.loadMedia?.(key);
    if (!audio) fail('الرسالة الصوتية سالات المدة ديالها');
    return { data: audio.data, mime: audio.mime, duration: audio.duration };
  }
  if(path==='/api/admin/games') {
    if(method==='GET')return pageOf(Object.values(store.state.rooms).filter(r=>['waiting','playing'].includes(r.status)).map(r=>({...store.summary(r),players:r.players.map(id=>({id,name:store.state.users[id].name}))})),url);
    if(method==='POST')return store.commit(()=>{
      const room=scopeTarget(store,body.room);if(body.room==='global')fail('اختار طابلة');
      if(body.action==='watch') {
        if(store.active(id))fail('خرج من الجولة ديالك قبل المراقبة');
        audit(store,id,'spectate',room.id,'Read-only observation');return {ok:true};
      }
      if(body.action!=='kick'||typeof body.user!=='string'||!room.players.includes(body.user)||store.isAdmin(body.user))fail('اختيار ما صالحش');
      const reason=clean(body.reason,3,300);room.banned||=[];
      if(!room.banned.includes(body.user))room.banned.push(body.user);
      removeFromGame(store,room,body.user);audit(store,id,'kick',`${room.id}:${body.user}`,reason);return {ok:true};
    });
  }
  if(path==='/api/admin/spectate'&&method==='GET') {
    if(store.active(id))fail('خرج من الجولة ديالك قبل المراقبة');
    const r=scopeTarget(store,url.searchParams.get('room'));if(!r.id)fail('اختار طابلة');
    const g=r.game;
    // Explicit public-state projection: never return hands, deck order, roles or task secrets.
    const game=!g?null:g.kind==='among'?{kind:g.kind,phase:g.phase,members:g.members.map((m,seat)=>({seat,x:m.x,y:m.y,alive:m.alive,left:m.left})),winner:g.winner,draw:g.draw}:
      {kind:g.kind,board:g.board,turn:g.turn,scores:g.scores,out:g.out,winner:g.winner,draw:g.draw,
        table:g.kind==='carta'?[g.discard.at(-1)]:g.table,counts:g.hands?.map(h=>h.length),remaining:g.deck?.length};
    return {...store.summary(r),pot:r.pot||0,game,players:r.players.map(id=>({id,name:store.state.users[id].name}))};
  }
  if(path==='/api/admin/overview'&&method==='GET') {
    const users=Object.values(store.state.users);
    return {accounts:users.length,banned:users.filter(u=>store.restricted(u.id,'ban')).length,muted:users.filter(u=>store.restricted(u.id,'mute')).length,
      reports:(store.state.reports||[]).filter(r=>!['resolved','dismissed'].includes(r.status)).length,
      tickets:(store.state.tickets||[]).filter(t=>t.status!=='closed').length};
  }
  if(path==='/api/admin/users') {
    if(method==='GET') {
      const q=(url.searchParams.get('q')||'').toLowerCase().slice(0,100);
      return pageOf(Object.values(store.state.users).filter(u=>u.id.includes(q)||u.name.toLowerCase().includes(q)).map(u=>publicAccount(store,u)),url);
    }
    if(method==='POST')return store.commit(()=>moderateUser(store,id,body));
  }
  if(path==='/api/admin/reports') {
    if(method==='GET')return pageOf([...(store.state.reports||[])].filter(r=>url.searchParams.get('status')==='all'||!['resolved','dismissed'].includes(r.status)).reverse(),url);
    if(method==='POST')return store.commit(()=>{
      const report=store.state.reports?.find(r=>r.id===body.id);if(!report)fail('البلاغ ما كاينش');
      if(!['reviewing','resolved','dismissed'].includes(body.status))fail('حالة ما صالحةش');
      report.note=clean(body.note,3,1000);report.status=body.status;report.reviewedBy=id;report.reviewedAt=Date.now();
      audit(store,id,'report-'+body.status,report.id,report.note);return {ok:true};
    });
  }
  if(path==='/api/admin/chat') {
    const scope=method==='GET' ? url.searchParams.get('scope')||'global' : body.scope||'global';
    if(scope!=='global'&&!store.state.reports?.some(r=>r.scope===scope))fail('راجع البلاغ ديال الطابلة أولا');
    if(method==='GET')return {scope,messages:scopeTarget(store,scope).chat||[]};
    if(method==='POST')return store.commit(()=>{
      const entry=scopeTarget(store,scope).chat?.find(m=>m.id===body.messageId);if(!entry)fail('الرسالة ما كايناش');
      if(entry.deleted)return {ok:true};
      const reason=clean(body.reason,3,300);
      entry.text='تحيدات هاد الرسالة من طرف الإدارة';delete entry.audio;entry.deleted=true;
      entry.deletedAt=Date.now();audit(store,id,'delete-message',`${scope}:${entry.id}`,reason);
      return {ok:true};
    });
  }
  if(path==='/api/admin/tickets') {
    if(method==='GET')return pageOf([...(store.state.tickets||[])].filter(t=>url.searchParams.get('status')==='all'||t.status!=='closed').sort((a,b)=>b.updated-a.updated),url);
    if(method==='POST')return store.commit(()=>{
      const ticket=store.state.tickets?.find(t=>t.id===body.id);if(!ticket)fail('الطلب ما كاينش');
      if(!['open','answered','closed'].includes(body.status))fail('حالة ما صالحةش');
      const text=body.text ? clean(body.text,3,2000) : '';
      if(body.status==='answered'&&!text)fail('كتب جواب');
      if(text){if(ticket.messages.length>=50)fail('الطلب وصل للحد ديال الرسائل');ticket.messages.push({text,at:Date.now(),admin:true,by:id});}
      ticket.status=body.status;ticket.updated=Date.now();audit(store,id,'ticket-'+body.status,ticket.id,'Support status/reply');
      return {ok:true};
    });
  }
  if(path==='/api/admin/audit'&&method==='GET')return pageOf([...(store.state.audit||[])].reverse(),url);
  fail('طلب إداري ما معروفش');
}
