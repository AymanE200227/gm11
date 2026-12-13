import {randomInt, randomUUID} from 'node:crypto';
import {createGame} from './games.js';
import {addActivity} from './engagement.js';

const kinds = ['ronda', 'carta', 'dama', 'tictactoe'];
const fail = message => { throw Error(message); };
const ongoing = t => ['registration', 'live'].includes(t.status);
const matches = t => t.rounds.flat();
const eligible = (store, id) => {
  if (!store.state.users[id] || store.restricted(id, 'ban') || store.restricted(id, 'gameBan'))
    fail('هاد الحساب ما يقدرش يشارك دابا');
};
function audit(store, actor, action, tournament) {
  store.state.audit = [...(store.state.audit || []), {id:randomUUID(), at:Date.now(), actor, action, target:tournament, reason:'Tournament administration'}].slice(-500);
}
function announce(store, t, ids, title, text, suffix) {
  for (const id of ids) addActivity(store.state.users[id], {
    id:`tournament:${t.id}:${suffix}`, kind:'tournament', at:Date.now(), title, text, icon:'Trophy', tournament:t.id,
  });
}
function nextRound(store, t, players) {
  const round = players.reduce((list, id, index) => {
    if (index % 2 === 0) list.push({id:randomUUID(), players:[id, players[index+1]], status:'ready', ready:{}, attempts:[], winner:null});
    return list;
  }, []);
  t.rounds.push(round);
  announce(store, t, players, 'مباراة البطولة واجدة', t.name, `round-${t.rounds.length}`);
}

// Reconcile inside the existing atomic commit, including timeout and moderation forfeits.
export function reconcileTournaments(store) {
  for (const t of Object.values(store.state.tournaments || {})) {
    if (t.status !== 'live') continue;
    const round = t.rounds.at(-1);
    for (const m of round) {
      if (m.status !== 'playing') continue;
      const r = store.state.rooms[m.room];
      if (!r || !['finished', 'cancelled'].includes(r.status)) continue;
      if (r.status === 'finished' && m.players.includes(r.winner)) {
        m.status = 'finished'; m.winner = r.winner; m.finished = Date.now();
      } else {
        m.status = 'ready'; m.ready = {}; m.draws = (m.draws || 0) + 1; delete m.room;
      }
    }
    if (!round.every(m => m.status === 'finished')) continue;
    const winners = round.map(m => m.winner);
    if (winners.length === 1) {
      t.status = 'completed'; t.winner = winners[0]; t.finished = Date.now();
      announce(store, t, t.entrants, 'سالات البطولة', `${t.name} · البطل: ${store.state.users[t.winner].name}`, 'completed');
    } else nextRound(store, t, winners);
  }
}
function summary(store, t, viewer, detailed=false) {
  const player = id => {
    const u = store.state.users[id];
    const p = store.publicUser(u);
    return {id, name:u.name, avatar:p.avatar, avatarColor:p.avatarColor, avatarIcon:p.avatarIcon, badge:p.badge, progression:p.progression};
  };
  return {id:t.id, name:t.name, kind:t.kind, capacity:t.capacity, status:t.status, created:t.created,
    startsAt:t.startsAt, started:t.started, finished:t.finished, count:t.entrants.length,
    joined:t.entrants.includes(viewer), winner:t.winner ? player(t.winner) : null,
    ...(detailed ? {entrants:t.entrants.map(player), rounds:t.rounds.map(round => round.map(m => ({
      id:m.id, players:m.players.map(player), status:m.status, winner:m.winner, draws:m.draws || 0,
      ready:m.players.filter(id => m.ready[id] > Date.now()),
      ...(m.players.includes(viewer) && m.room ? {room:m.room} : {}),
    })))} : {})};
}
export function tournamentRoute(store, id, path, method, body) {
  if (path !== '/api/tournaments' && !/^\/api\/tournaments\/[a-f0-9-]{36}$/.test(path)) return;
  if (method === 'GET') {
    if (path === '/api/tournaments') return {isAdmin:store.isAdmin(id), matchStake:10,
      tournaments:Object.values(store.state.tournaments || {}).sort((a,b)=>b.created-a.created).map(t=>summary(store,t,id))};
    const t = store.state.tournaments?.[path.split('/').at(-1)];
    if (!t) fail('ما لقيناش هاد البطولة');
    return {isAdmin:store.isAdmin(id), matchStake:10, tournament:summary(store,t,id,true)};
  }
  if (method !== 'POST') fail('طلب ما صالحش');
  return store.commit(() => {
    const all = store.state.tournaments ||= {};
    if (path === '/api/tournaments') {
      if (!store.isAdmin(id)) fail('غير الإدارة تقدر تنظم البطولة');
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 3 || name.length > 60 || !kinds.includes(body.kind) || ![4,8,16,32].includes(body.capacity)) fail('معلومات البطولة ما صالحةش');
      if (Object.values(all).filter(ongoing).length >= 16) fail('وصلنا لحد البطولات المفتوحة');
      const startsAt = Number(body.startsAt || 0);
      if (!Number.isFinite(startsAt) || startsAt < 0 || startsAt > Date.now()+90*86400000) fail('موعد ما صالحش');
      // Bound retained history without deleting active competitions.
      for (const old of Object.values(all).filter(t=>!ongoing(t)).sort((a,b)=>b.created-a.created).slice(83)) delete all[old.id];
      const key = randomUUID();
      all[key] = {id:key, name, kind:body.kind, capacity:body.capacity, startsAt, created:Date.now(), owner:id, status:'registration', entrants:[], rounds:[]};
      audit(store,id,'tournament-create',key);
      return {id:key};
    }
    const t = all[path.split('/').at(-1)];
    if (!t) fail('ما لقيناش هاد البطولة');
    const action = body.action;
    if (['start','cancel'].includes(action) && !store.isAdmin(id)) fail('هاد العملية خاصة بالإدارة');
    if (action === 'join') {
      eligible(store,id);
      if (t.status !== 'registration') fail('التسجيل تسد');
      if (t.entrants.includes(id)) return {ok:true};
      if (t.entrants.length >= t.capacity) fail('البطولة عامرة');
      if (Object.values(all).some(x=>x.id!==t.id && ongoing(x) && x.entrants.includes(id))) fail('راك مسجل فبطولة أخرى');
      if (store.state.users[id].coins < 10) fail('خاصك 10 كوينز للجولة');
      t.entrants.push(id);
      return {ok:true};
    }
    if (action === 'leave') {
      if (t.status !== 'registration') fail('البطولة بدات، الانسحاب كيكون من المباراة');
      t.entrants = t.entrants.filter(p=>p!==id);
      return {ok:true};
    }
    if (action === 'start') {
      if (t.status !== 'registration' || t.entrants.length !== t.capacity) fail('خاص جميع المشاركين يتسجلو قبل البداية');
      if (t.startsAt > Date.now()) fail('مازال ما وصلش موعد البطولة');
      for (const p of t.entrants) eligible(store,p);
      const seeds = [...t.entrants];
      for (let n=seeds.length-1;n>0;n--) { const j=randomInt(n+1); [seeds[n],seeds[j]]=[seeds[j],seeds[n]]; }
      t.status='live'; t.started=Date.now(); nextRound(store,t,seeds);
      audit(store,id,'tournament-start',t.id);
      return {ok:true};
    }
    if (action === 'cancel') {
      if (!ongoing(t) || matches(t).some(m=>m.status==='playing')) fail('ما يمكنش نلغي بطولة فيها مباراة جارية');
      t.status='cancelled'; t.finished=Date.now();
      audit(store,id,'tournament-cancel',t.id);
      announce(store,t,t.entrants,'تلغات البطولة',t.name,'cancelled');
      return {ok:true};
    }
    if (action === 'ready') {
      eligible(store,id);
      const m=matches(t).find(m=>m.id===body.match);
      if (t.status!=='live' || !m || !m.players.includes(id)) fail('هاد المباراة ماشي ديالك');
      if (m.status==='playing') return {room:m.room};
      if (m.status!=='ready') fail('سالات المباراة');
      if (body.ready === false) { delete m.ready[id]; return {ok:true}; }
      if (body.ready !== true) fail('أكد الاستعداد');
      if (store.state.gameSettings?.gamesMaintenance) fail('الألعاب موقوفة مؤقتاً للصيانة');
      if (store.active(id)) fail('كمل الطابلة الحالية قبل البطولة');
      if (store.state.users[id].coins < 10) fail('خاصك 10 كوينز للجولة');
      m.ready[id]=Date.now()+120000;
      if (m.players.every(p=>m.ready[p]>Date.now())) {
        for (const p of m.players) {
          eligible(store,p);
          if (store.active(p) || store.state.users[p].coins < 10) fail('شي مشارك مشغول أو الرصيد ديالو ما كافيش');
        }
        let code; do {code=String(randomInt(100000,1000000));} while (store.state.rooms[code]);
        store.state.rooms[code]={id:code,kind:t.kind,capacity:2,players:[...m.players],private:true,
          status:'playing',version:0,created:Date.now(),deadline:Date.now()+90000,pot:20,game:createGame(t.kind,2),tournament:t.id};
        for (const p of m.players) store.state.users[p].coins-=10;
        m.status='playing';m.room=code;m.attempts=[...m.attempts,code].slice(-50);
        return {room:code};
      }
      return {ok:true};
    }
    fail('عملية ما صالحةش');
  });
}
