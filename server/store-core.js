import { randomBytes, scryptSync, timingSafeEqual, randomInt } from 'node:crypto';
import { createGame, move, forfeit, viewGame } from './games.js';
import { expireVisit } from '../web/pool-engine.js';
import { createAmong, amongMove, amongTick, amongDeadline, viewAmong } from './among.js';
import { badgeFor, badgeSource, gamesPlayed, winRate } from './badges.js';
import { progress, recordWalletChanges } from './rewards.js';
import { socialMetrics } from './engagement.js';
import {reconcileTournaments} from './tournaments.js';
import {createChase,createRace,advanceChase,chaseInput,chaseView} from '../web/chase-simulation.js';
import {validRunnerCharacter,DEFAULT_RUNNER,runnerSkin} from '../web/runner-character-catalog.js';
import {createArena,advanceArena,arenaInput,arenaView,arenaWeapons,arenaGear,arenaStyles} from '../web/arena-simulation.js';
import {HUNT,createHunt,advanceHunt,huntInput,huntView,huntLeave,startHuntIfReady} from '../web/hunt-simulation.js';
import {medinaAnimations} from '../web/medina-animation-catalog.js';
import { transferRecipients } from './coin-payments.js';
import { isPalaceOnline, palaceOnlineModes } from '../web/palace-online-modes.js';
const realtime={
  chase:{create:()=>createChase(randomInt(1,0x7fffffff),randomInt(2)),advance:advanceChase,input:chaseInput,view:chaseView},
  race:{create:()=>createRace(randomInt(1,0x7fffffff)),advance:advanceChase,input:chaseInput,view:chaseView},
  arena:{create:()=>createArena(),advance:advanceArena,input:arenaInput,view:arenaView},
  hunt:{create:n=>createHunt(randomInt(1,0x7fffffff),Date.now(),false,n),advance:advanceHunt,input:huntInput,view:huntView}
};

function advanceRealtime(r,now){
  const g=r.game;
  if(g.startedAt===null&&now-(r.started||r.created)>120000){
    g.draw=true;g.reason='loading-timeout';
    if(r.kind==='hunt')g.phase='finished';
    return;
  }
  realtime[r.kind].advance(g,now);
}

const fail = message => { throw Error(message); };
export class StoreCore {
  constructor(persistence, options = {}) {
    this.persistence = persistence;
    this.ownerSetup = options.ownerSetup;
    this.coinRecipients = transferRecipients(options.coinTransferRecipients, options.coinTransfersEnabled);
    this.admins = new Set(String(options.adminUsers || '').split(',').map(s => s.trim().toLowerCase()).filter(s => /^[a-z0-9_-]{3,20}$/.test(s)));
    this.state = JSON.parse(persistence.load() || '{"users":{},"sessions":{},"rooms":{}}');
  }
  isAdmin(id) { return this.admins.has(id); }
  restricted(id, kind) { const rule = this.state.users[id]?.[kind]; return rule && (!rule.until || rule.until > Date.now()) ? rule : null; }
  canChat(id) { if (this.restricted(id, 'mute')) fail('الدردشة موقوفة لهاد الحساب. تواصل مع الدعم من حسابك.'); }
  commit(fn) {
    const old = this.state;
    this.state = structuredClone(old);
    try {
      const result = fn();
      reconcileTournaments(this);
      recordWalletChanges(old, this.state);
      this.persistence.save(JSON.stringify(this.state));
      return result;
    } catch (e) { this.state = old; throw e; }
  }
  auth({ username, password }, register) {
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_-]{3,20}$/.test(username)) fail('Pseudo: 3-20 lettres, chiffres, _ ou -');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) fail('Mot de passe: 8-128 caracteres');
    const key = username.toLowerCase();
    return this.commit(() => {
      let u = this.state.users[key];
      if (register) {
        if (this.isAdmin(key)) fail('اسم محجوز. إلا كنت مول التطبيق استعمل رابط التفعيل الخاص، ومن بعد اختار الدخول ماشي فتح حساب.');
        if (u) fail('Ce pseudo existe deja');
        const salt = randomBytes(16).toString('hex');
        u = this.state.users[key] = { id: key, name: username, salt,
          hash: scryptSync(password, salt, 64).toString('hex'), coins: 100, wins: 0, losses: 0, points: 0, history: [] };
      } else {
        const hash = scryptSync(password, u?.salt || 'invalid-user-salt', 64);
        if (!u || !timingSafeEqual(hash, Buffer.from(u.hash, 'hex'))) fail('Pseudo ou mot de passe incorrect');
      }
      if (this.restricted(key, 'ban')) fail('هاد الحساب محظور.');
      const token = randomBytes(32).toString('hex');
      u.loginEffect = randomBytes(12).toString('hex');
      u.blacianMessageSent = false;
      this.state.sessions[token] = { user: key, expires: Date.now() + 30 * 86400000 };
      return { token, user: this.publicUser(u) };
    });
  }
  user(token) {
    const session = this.state.sessions[token];
    if (!session || session.expires < Date.now()) fail('Connexion requise');
    if (this.restricted(session.user, 'ban')) fail('هاد الحساب محظور.');
    return session.user;
  }
  publicUser(u) { return { progression: progress(u, this.isAdmin(u.id)), id: u.id, name: u.name, coins: u.coins, wins: u.wins, losses: u.losses, gamesPlayed: gamesPlayed(u), winRate: Math.round(winRate(u) * 100), badge: badgeFor(u), badgeSource: badgeSource(u), points: u.points, history: u.history, avatar: u.avatar || '', bio: u.bio || '', avatarColor: u.avatarColor || 'teal', avatarIcon: u.avatarIcon || 'UserRound', streak: u.streak || 0, blocked: u.blocked || [], isAdmin: this.isAdmin(u.id), mute: this.restricted(u.id, 'mute') }; }
  active(id) { return Object.values(this.state.rooms).find(r => r.players.includes(id) && r.status !== 'finished' && r.status !== 'cancelled' && !(['among','hunt'].includes(r.kind) && r.game?.members[r.players.indexOf(id)]?.left)); }
  summary(r) { return { id: r.id, kind: r.kind, capacity: r.capacity, count: r.players.length, status: r.status, host: this.state.users[r.players[0]]?.name, private: r.private, ...(isPalaceOnline(r.kind) ? { free: true } : {}) }; }
  // Visible lobby/navigation polling also confirms presence in a running ship round.
  // An explicit departure or an expired heartbeat cannot be undone by a later poll.
  touchAmong(r, id, now = Date.now()) {
    if (r?.kind !== 'among' || r.status !== 'playing') return;
    const seat = r.players.indexOf(id), p = r.game.members[seat];
    if (!p || p.left || now - p.lastSeen < 15000 || now - p.lastSeen >= 120000) return;
    this.commit(() => {
      const current = this.state.rooms[r.id];
      current.game.members[seat].lastSeen = now;
      current.deadline = amongDeadline(current.game);
    });
  }
  home(id) {
    this.touchAmong(this.active(id), id);
    return { user: {...this.publicUser(this.state.users[id]),...socialMetrics(this.state.users[id],id),runnerTrack:this.state.runnerRadio?.track||'night-market',practiceBots:this.state.gameSettings?.practiceBots!==false,gamesMaintenance:this.state.gameSettings?.gamesMaintenance===true,medinaAnimations:medinaAnimations(this.state.gameSettings?.medinaAnimations),runnerCharacter:runnerSkin(this.state.users[id].runnerCharacter),blacianVoice:this.state.users[id].blacianVoice || 'first',cosmeticSettings:this.state.users[id].cosmeticSettings || {quality:'auto',finish:'soft',motion:true}}, active: this.active(id)?.id || null,
      rooms: Object.values(this.state.rooms).filter(r => r.status === 'waiting' && !r.private).map(r => this.summary(r)) };
  }
  room(id, code) {
    let r = this.state.rooms[code];
    if (!r || !r.players.includes(id)) fail('Table introuvable');
    if(realtime[r.kind]&&r.status==='playing') {
      const seat=r.players.indexOf(id),now=Date.now();
      if(now-r.game.members[seat].seen>5000&&!r.game.members[seat].left)this.commit(()=>{
        const current=this.state.rooms[code];
        // Never resurrect an expired Hunt seat with the first late heartbeat.
        if(current.kind==='hunt'){
          advanceRealtime(current,now);
          this.settle(current,current.game.reason);
          if(current.status!=='playing'||current.game.members[seat].left)return;
        }
        current.game.members[seat].seen=now;
      });
    }
    this.touchAmong(r, id);
    // commit() replaces the state object; return the current deadline and snapshot.
    r = this.state.rooms[code];
    return { ...this.summary(r), players: r.players.map(p => ({ progression: progress(this.state.users[p], this.isAdmin(p)), id: p, name: this.state.users[p].name, avatar: this.state.users[p].avatar || '', avatarColor: this.state.users[p].avatarColor || 'teal', avatarIcon: this.state.users[p].avatarIcon || 'UserRound', badge: badgeFor(this.state.users[p]) })), events: r.events || [],
      version: r.version, seat: r.players.indexOf(id), deadline: r.deadline, serverNow: Date.now(), pot: r.pot || 0, tournament:r.tournament || null,runnerTrack:this.state.runnerRadio?.track||'night-market',
      winner: r.winner, winners: r.winners, payouts: r.payouts, reason: r.reason, game: r.game ? (realtime[r.kind]?realtime[r.kind].view(this.state.rooms[code].game):r.kind === 'among' ? viewAmong(r.game, r.players.indexOf(id)) : viewGame(r.game, r.players.indexOf(id))) : null };
  }
  create(id, body) {
    return this.commit(() => {
      if(this.state.gameSettings?.gamesMaintenance)fail('الألعاب موقوفة مؤقتاً للصيانة');
      if (this.restricted(id, 'gameBan')) fail('اللعب موقوف لهاد الحساب. تواصل مع الدعم.');
      if (this.active(id)) fail('Vous avez deja une table');
      const free = isPalaceOnline(body.kind);
      if (!free && !['carta', 'ronda', 'dama', 'tictactoe', 'among','chase','race','arena','hunt'].includes(body.kind)) fail('Jeu inconnu');
      const capacity = Number(body.capacity);
      if (free ? capacity !== palaceOnlineModes[body.kind] : body.kind === 'among' ? !Number.isInteger(capacity) || capacity < 4 || capacity > 10 : body.kind === 'hunt' ? !Number.isInteger(capacity) || capacity < HUNT.minCapacity || capacity > HUNT.maxCapacity : ![2, 3, 4].includes(capacity) || (body.kind !== 'carta' && capacity !== 2)) fail('Nombre de joueurs invalide');
      if (!free && this.state.users[id].coins < 10) fail('Il faut 10 pieces');
      let code; do { code = randomInt(100000, 1000000).toString(); } while (this.state.rooms[code]);
      if(body.kind==='pool' && !['direct','indirect','7-8'].includes(body.poolRule??'direct'))throw Error('قانون غير صالح');
      this.state.rooms[code] = { id: code, kind: body.kind, capacity, ...(body.kind==="pool"?{poolRule:body.poolRule??"direct"}:{}), players: [id], private: !!body.private,
        status: 'waiting', version: 0, created: Date.now(), deadline: null };
      return { id: code };
    });
  }
  join(id, code) {
    return this.commit(() => {
      if (this.restricted(id, 'gameBan')) fail('اللعب موقوف لهاد الحساب. تواصل مع الدعم.');
      const r = this.state.rooms[code];
      if(r?.banned?.includes(id))fail('ما تقدرش ترجع لهاد الطابلة');
      if (r?.players.includes(id)) return { id: code };
      if(this.state.gameSettings?.gamesMaintenance)fail('الألعاب موقوفة مؤقتاً للصيانة');
      if (this.active(id)) fail('Vous avez deja une table');
      if (!r || r.status !== 'waiting' || r.players.length >= r.capacity) fail('Table indisponible');
      const free = isPalaceOnline(r.kind);
      if (!free && this.state.users[id].coins < 10) fail('Il faut 10 pieces');
      r.players.push(id); r.version++;
      if (r.kind !== 'among' && r.players.length === r.capacity) {
        if (!free && r.players.some(p => this.state.users[p].coins < 10)) fail('Solde insuffisant');
        if (!free) r.players.forEach(p => { this.state.users[p].coins -= 10; });
        r.pot = free ? 0 : 10 * r.capacity; r.status = 'playing';r.started=Date.now();
        r.game = realtime[r.kind]?realtime[r.kind].create(r.capacity):createGame(r.kind, r.capacity);
        if(r.kind==='pool') r.game.pool.rule=r.poolRule;
        if(realtime[r.kind])r.game.members.forEach((p,i)=>{
          p.seen=Date.now();
          if(['chase','race','hunt'].includes(r.kind)){
            p.runnerCharacter=runnerSkin(this.state.users[r.players[i]].runnerCharacter);
            p.character=['catcher','police'].includes(p.role)?'classic':p.runnerCharacter;
          }
        });
        r.deadline = Date.now() + (realtime[r.kind]?500:90000);
      }
      return { id: code };
    });
  }
  settle(r, reason) {
    if (r.kind === 'among') return this.settleAmong(r);
    if (r.kind === 'hunt') return this.settleSharedPot(r, r.game.winners.map(i => r.players[i]));
    if (r.status !== 'playing' || (r.game.winner === null && !r.game.draw)) return;
    r.status = 'finished'; r.reason = reason; r.deadline = null;
    r.winner = r.game.winner === null ? null : r.players[r.game.winner];
    if (isPalaceOnline(r.kind)) return;
    if (r.winner) this.state.users[r.winner].coins += r.pot;
    r.players.forEach((id, i) => {
      const u = this.state.users[id], won = id === r.winner;
      if (!r.winner) u.coins += 10;
      else if (won) u.wins++; else u.losses++;
      u.streak = won ? (u.streak || 0) + 1 : 0;
      const points = r.kind === 'ronda' ? r.game.scores[i] : won ? 10 : 0;
      u.points += points;
      u.history.unshift({ room: r.id, kind: r.kind, result: !r.winner ? 'draw' : won ? 'win' : 'loss',
        coins: !r.winner ? 0 : won ? r.pot - 10 : -10, points, at: Date.now() });
      u.history = u.history.slice(0, 50);
    });
  }
  settleAmong(r) {
    return this.settleSharedPot(r, r.players.filter((id, i) => r.game.members[i].role === r.game.winner && !r.game.members[i].left));
  }
  settleSharedPot(r, winners) {
    if (r.status !== 'playing' || (r.game.winner === null && !r.game.draw)) return;
    r.status = 'finished'; r.reason = r.game.reason; r.deadline = null;
    r.winners = r.game.draw ? [] : winners;
    r.winner = r.winners[0] || null; r.payouts = {};
    // Integer shares preserve every coin, with remainder coins assigned in seat order.
    const recipients = r.game.draw || !r.winners.length ? r.players : r.winners;
    recipients.forEach((id, i) => { r.payouts[id] = Math.floor(r.pot / recipients.length) + (i < r.pot % recipients.length ? 1 : 0); });
    r.players.forEach(id => {
      const u = this.state.users[id], won = r.winners.includes(id), draw = r.game.draw || !r.winners.length;
      const payout = r.payouts[id] || 0; u.coins += payout;
      if (!draw) { if (won) u.wins++; else u.losses++; }
      u.streak = won ? (u.streak || 0) + 1 : 0;
      const points = won ? 10 : 0; u.points += points;
      u.history.unshift({ room: r.id, kind: r.kind, result: draw ? 'draw' : won ? 'win' : 'loss', coins: payout - 10, points, at: Date.now() });
      u.history = u.history.slice(0, 50);
    });
  }
  action(id, code, body) {
    return this.commit(() => {
      if (this.restricted(id, 'gameBan')) fail('اللعب موقوف لهاد الحساب. تواصل مع الدعم.');
      const r = this.state.rooms[code];
      if (!r || !r.players.includes(id)) fail('Table introuvable');
      if (!['among','chase','race','arena','hunt'].includes(r.kind) && body.version !== r.version) fail('La partie a change. Reessayez.');
      if (r.kind === 'among' && r.status === 'waiting' && ['start', 'capacity'].includes(body.type)) {
        if(body.type==='start'&&this.state.gameSettings?.gamesMaintenance)fail('الألعاب موقوفة مؤقتاً للصيانة');
        if (r.players[0] !== id) fail('غير مول الطابلة يقدر يبدا ولا يبدل البلايص');
        if (body.type === 'capacity') {
          if (!Number.isInteger(body.capacity) || body.capacity < Math.max(4, r.players.length) || body.capacity > 10) fail('اختار من 4 حتى 10 بلايص');
          r.capacity = body.capacity;
        } else {
          if (r.players.length < 4) fail('خاص على الأقل 4 لعابة');
          if (r.players.some(p => this.state.users[p].coins < 10)) fail('Solde insuffisant');
          r.players.forEach(p => { this.state.users[p].coins -= 10; });
          r.pot = r.players.length * 10; r.status = 'playing'; r.game = createAmong(r.players.length);
          r.deadline = amongDeadline(r.game);
        }
        r.version++; return { ok: true };
      }
      if (r.status === 'waiting' && body.type === 'leave') {
        r.players = r.players.filter(p => p !== id); r.version++;
        if (!r.players.length) r.status = 'cancelled';
        return { left: true };
      }
      if (r.status !== 'playing') fail('Partie terminee');
      if(realtime[r.kind]) {
        const now=Date.now(),who=r.players.indexOf(id),g=r.game;
        advanceRealtime(r,now);
        if(g.winner!==null||g.draw){this.settle(r,g.reason);return {ok:true};}
        if(body.type==='leave'){if(r.kind==='hunt')huntLeave(g,who,now);else{g.winner=1-who;g.reason='abandon';}}
        else if(body.type==='ready') {
          if(r.kind==='arena'&&!g.ready[who]){if(!Object.hasOwn(arenaWeapons,body.weapon)||!Object.hasOwn(arenaGear,body.gear)||body.style!==undefined&&!Object.hasOwn(arenaStyles,body.style))fail('Invalid arena loadout');g.members[who].weapon=body.weapon;g.members[who].gear=body.gear;g.members[who].style=body.style||'atlas';}
          g.ready[who]=true;g.members[who].seen=now;
          if(r.kind==='hunt')startHuntIfReady(g,now);
          else if(g.ready.every(Boolean)&&g.startedAt===null)g.startedAt=now+3500;
        } else if(body.type==='input')realtime[r.kind].input(g,who,body.command,body.seq,now);
        else if(body.type==='inputs'){
          if(!Array.isArray(body.inputs)||body.inputs.length<1||body.inputs.length>4)fail('Invalid input batch');
          for(const input of body.inputs){
            if(!input||typeof input!=='object')fail('Invalid input batch');
            realtime[r.kind].input(g,who,input.command,input.seq,now);
            // A final grab settles immediately. Trailing gestures cannot undo it.
            if(r.kind==='hunt'&&g.phase==='finished')break;
          }
        }
        else fail('Invalid chase action');
        r.version++;r.deadline=now+500;this.settle(r,g.reason);return {ok:true};
      }
      if (r.kind === 'among') {
        amongMove(r.game, r.players.indexOf(id), body);
        r.version++; r.deadline = amongDeadline(r.game); this.settleAmong(r);
        return { ok: true };
      }
      if (Date.now() >= r.deadline) fail('Tour expire');
      const who = r.players.indexOf(id);
      if (body.type === 'leave') forfeit(r.game, who); else move(r.game, who, body);
      if(r.kind==='pool')r.missedVisits=0;
      r.version++;
      r.deadline = Date.now() + 90000;
      this.settle(r, body.type === 'leave' ? 'abandon' : 'partie');
      const event = { id: r.version, who, type: body.type === 'leave' ? 'leave' : (r.game.effect || 'move'), at: Date.now(), card: body.card || null, from: body.from ?? null, to: body.to ?? null, cell: body.cell ?? null };
      if (r.status === 'finished') { event.result = true; event.winner = r.winner; event.streak = r.winner ? this.state.users[r.winner].streak : 0; }
      if(r.kind==='parcheesi'&&body.type==='token')event.token=body.token;
      r.events = [...(r.events || []), event].slice(-12);
      return { ok: true };
    });
  }
  tick(now = Date.now()) {
    const due = Object.values(this.state.rooms).some(r => (r.status === 'playing' && r.deadline <= now) || (r.status === 'waiting' && r.created + 3600000 <= now));
    if (!due) return;
    this.commit(() => {
      for (const r of Object.values(this.state.rooms)) {
        if (r.status === 'playing' && r.deadline <= now) {
          if(realtime[r.kind]) {
            const g=r.game;advanceRealtime(r,now);
            if(g.winner===null&&!g.draw&&g.startedAt!==null&&r.kind!=='hunt') {
              // Hunt resolves its own N-seat disconnect grace inside advanceHunt.
              const missing=g.members.map(p=>now-p.seen>20000);
              if(missing.every(Boolean)){g.draw=true;g.reason='disconnect';}
              else if(missing.some(Boolean)){g.winner=missing[0]?1:0;g.reason='disconnect';}
            }
            r.version++;r.deadline=now+500;this.settle(r,g.reason);
          }
          else if (r.kind === 'among') { amongTick(r.game, now); r.version++; r.deadline = amongDeadline(r.game); this.settleAmong(r); }
          else if(r.kind==='pool'){
            const g=r.game;
            // Both players absent for a full turn each. Close the free room without a winner.
            if(r.missedVisits)g.draw=true;
            else{
              expireVisit(g.pool);
              g.turn=g.pool.turn;
              g.stroke=null;
              r.missedVisits=1;
            }
            r.version++;r.deadline=now+90000;
            this.settle(r,'temps ecoule');
          }
          else { forfeit(r.game, r.game.turn); r.version++; r.deadline = now + 90000; this.settle(r, 'temps ecoule'); }
        } else if (r.status === 'waiting' && r.created + 3600000 <= now) { r.status = 'cancelled'; r.version++; }
      }
    });
  }
}
