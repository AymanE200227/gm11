import './coin-view.js';
import {salonTable} from './card-salon.js';
import {board8,polygonStyle,palaceStage} from './palace-layout.js';
import {isPalaceOnline,palaceOnlineModes} from './palace-online-modes.js';
import {palaceRoomBoard} from './palace-room-view.js';
import {damaPiece,xoPiece} from './palace-pieces.js';
import { captureCards, restoreCards, captureBoardPieces, restoreBoardPieces } from './card-motion.js';
import { antiqueCard, cardSkin, setCardSkin, suitEmblem, syncCosmetics } from './card-skins.js';
import {lesson,lessons} from './game-coach.js';
import { SoundBank, soundForEvent } from "./sounds.js";
import {poolOrientation,poolPlayer} from './pool-host.js';
import { TableVoice } from "./voice.js";
import { ChatPanel, avatar, preparePhoto } from "./social.js";
import { ChatAlerts } from "./chat-alerts.js";
import { APP_VERSION, showUpdate, automaticUpdate } from "./updates.js";
import { LobbyMusic } from "./lobby-music.js";
import {settingsView} from './settings-view.js';
import {VideoCall} from './video-call.js';
import { AmongView, amongShell } from "./among.js";
import { CommunityPanel } from "./moderation.js";
import { Lounge } from './lounge.js';
import {Tournaments} from './tournaments.js';
import {Arcade,arcadeGames} from './arcade.js';
import {gameFocus} from './game-focus.js';
addEventListener('pagehide',event=>{if(!event.persisted)gameFocus.dispose()});
import {mountWelcome} from './lama-welcome.js';
import {mountSpotlight} from './spotlight.js';
import {royalLobby, formatNumber, levelMeter} from './royal-lobby.js';
import {enhanceTableStock} from './cosmetics.js';
import {RunnerMatch,chaseShell} from './runner-match.js';
import {selectableRunnerCharacters as runnerCharacters} from './runner-character-catalog.js';
const $ = (s) => document.querySelector(s);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name) =>
  name === 'Coins' ? '<img class="coin-icon" src="/images/coin-ten.png" alt="">' : name === 'Gem' ? '<img class="gem-icon" src="/images/gem-purple.png" alt="">' : lucide.createElement(lucide[name], {
    "aria-hidden": "true",
    "stroke-width": 1.7,
  }).outerHTML;
const games = {
  pool:{title:'بيار اللمة',subtitle:'بيار القهوة · بلا كوينز',players:'جوج',theme:'jade'},
  xo4:{title:'إكس أو 4 × 4',subtitle:'ربعة فالصف · بلا كوينز',players:'جوج',theme:'jade'},
  chess:{title:'الشطرنج',subtitle:'مواجهة مباشرة · بلا كوينز',players:'جوج',theme:'amber'},
  parcheesi:{title:'البارشيسي',subtitle:'4 ألوان · بلا كوينز',players:'ربعة',theme:'ruby'},
  hunt:{title:'مطاردة الفرقة',subtitle:'شدّ الهاربين · واحد ضد 1 حتى 4',players:'2 حتى 5',theme:'jade'},
  race:{title:'سباق النقط',subtitle:'جري شفاف · كل واحد وكويناتو',players:'جوج',theme:'jade'},
  arena:{title:'حلبة الأطلس',subtitle:'Lama marocaine Arena · مبارزة مباشرة',players:'جوج',theme:'jade'},
  chase: {title:'مطاردة المدينة',subtitle:'هارب وبوليسي · 1 ضد 1',players:'جوج',theme:'jade'},
  among: {
    title: "المخرب",
    subtitle: "Among Us · كشف المخرب",
    players: "4 حتى 10",
    theme: "cosmic",
  },
  carta: {
    title: "هز جوج",
    subtitle: "الكارطة المغربية",
    players: "2 حتى 4",
    theme: "ruby",
  },
  ronda: {
    title: "الرونضة",
    subtitle: "شكون يوصل لـ 41؟",
    players: "جوج",
    theme: "sapphire",
  },
  tictactoe: {
    title: "إكس أو",
    subtitle: "ثلاثة فالصف تربح",
    players: "جوج",
    theme: "jade",
  },
  dama: {
    title: "الضامة",
    subtitle: "خطط مزيان وربح",
    players: "جوج",
    theme: "amber",
  },
};
const suits = {
  bastos: "الزراوط",
  copas: "الكيسان",
  espadas: "السيوف",
  oros: "الدراهم",
};
const errors = {
  "Pseudo: 3-20 lettres, chiffres, _ ou -":
    "السميّة خاصها 3 حتى 20 حرف لاتيني، رقم، _ ولا -",
  "Mot de passe: 8-128 caracteres": "كلمة السر خاصها 8 حتى 128 حرف",
  "Ce pseudo existe deja": "هاد السميّة مستعملة، اختار وحدة خرى",
  "Pseudo ou mot de passe incorrect": "السميّة ولا كلمة السر ما صحيحاش",
  "Connexion requise": "دخل لحسابك من جديد",
  "Vous avez deja une table": "راك ديجا داخل لشي طابلة",
  "Jeu inconnu": "هاد اللعبة ما كايناش",
  "Nombre de joueurs invalide": "عدد اللعابة ما صحيحش",
  "Il faut 10 pieces": "خاصك 10 كوينز باش تلعب",
  "Solde insuffisant": "ما عندكش كوينز كافيين",
  "Table indisponible": "هاد الطابلة ما بقاتش متاحة",
  "Table introuvable": "ما لقيناش هاد الطابلة",
  "La partie a change. Reessayez.": "تبدلات الجولة، عاود جرّب",
  "Partie terminee": "سالات الجولة",
  "Tour expire": "سالا الوقت ديالك",
  "Ce n'est pas votre tour": "مازال ما وصلاتك النوبة",
  "Carte non jouable": "ما تقدرش تلعب هاد الكارطة دابا",
  "Choisissez une couleur": "اختار النوع",
  "Vous avez deja quitte": "راك خرجتي من الجولة",
};
let endpoint =
  localStorage.getItem("game11-server") ||
  (location.hostname === "app.game11.local"
    ? (window.Game11Native?.serverUrl?.() || "https://broad-hall-8f9c.nomdutilisateur2q.workers.dev")
    : location.origin);
let token = localStorage.getItem(`game11-token:${endpoint}`) || "";
let home = null,
  room = null,
  roomId = null,
  page = "home",
  chosen = "carta",
  selected = null;
let busy = false,
  lastView = "",
  authMode = "register",
  online = true;
let lastCoins = null;
const pageTrail = [];
let navigatingBack = false;
let pendingCoinDelta = 0;
const sounds = new SoundBank();
const music = new LobbyMusic();
const blacianAudio = new Audio('/audio/blacian.mp3');
blacianAudio.preload = 'none';
blacianAudio.hidden = true;
document.body.append(blacianAudio);
function playBlacian(key) {
  if (!key || !sounds.enabled || document.hidden || voice.stream || chat.call?.voice.stream || chat.call?.joining || chat.recorder?.active || chatAlerts.quickRecorder?.active) return;
  const storageKey = `game11-blacian:${key}`;
  if (sessionStorage.getItem(storageKey)) return;
  sessionStorage.setItem(storageKey,'played');
  blacianAudio.volume = sounds.volume;
  blacianAudio.currentTime = 0;
  blacianAudio.play().catch(() => sessionStorage.removeItem(storageKey));
}
addEventListener('game11-chat-effects', e => {
  for (const message of e.detail || []) if (!message.deleted && message.effect === 'blacian' && Date.now()-message.at < 15000) playBlacian(message.effectKey);
});
addEventListener('game11-native-pause', () => blacianAudio.pause());
const voice = new TableVoice(api, updateVoiceUI, notify);
const chat = new ChatPanel(api, icon, esc, notify, () => home?.user);
chat.call=new VideoCall(api,icon,notify,()=>home?.user,async()=>{chat.recorder?.cancel();chatAlerts.quickRecorder?.cancel();music.update(false,true);await voice.leave();},esc);
chat.onVideo=scope=>chat.call.open(scope);
const community = new CommunityPanel(api, icon, esc, notify, () => home?.user, () => endpoint);
const lounge = new Lounge(api,icon,esc,chat,refresh,()=>home?.user);
const tournaments = new Tournaments({api,icon,esc,getUser:()=>home?.user,enter,refresh});
const arcade = new Arcade(icon,async()=>{await voice.leave();music.update(false,true);},()=>musicState());
arcade.canLaunch=async()=>{
  try{
    const settings=await api('/game-settings');
    if(!settings?.gamesMaintenance)return true;
    notify('الألعاب موقوفة مؤقتاً للصيانة');
  }catch(error){notify(error.message);}
  return false;
};
arcade.getUser=()=>home?.user;
arcade.getCharacter=()=>home?.user.runnerCharacter;
arcade.getBots=()=>home?.user.practiceBots;
arcade.getRunnerTrack=()=>home?.user.runnerTrack;
arcade.getMedinaAnimations=()=>home?.user.medinaAnimations;
arcade.onCharacter=character=>api('/runner-character',{character}).then(()=>{home.user.runnerCharacter=character;}).catch(e=>notify(e.message));
lounge.onTournament=id=>tournaments.open(id);
chat.onProfile = id => {chat.close();lounge.profileId=id;lounge.open('player').catch(error=>notify(error.message));};
lounge.onJoin = async id => {const joined=await api(`/rooms/${id}/join`,{});await enter(joined.id);};
chat.onRankings = () => { chat.close(); lounge.open('rankings').catch(error=>notify(error.message)); };
chat.onInbox = scope => { chat.close(); lounge.open(scope === 'global' ? 'global' : 'direct').catch(error=>notify(error.message)); };
document.body.classList.toggle('quiet-effects',localStorage.getItem('game11-quiet-effects')==='true');
document.body.classList.toggle('native-effects',location.hostname==='app.game11.local');
chat.onReport = (scope, user, messageId) => { chat.close(); community.report(scope, user, messageId); };
chat.beforeRecord = () => { chat.call.close();music.update(false, true); return voice.leave(); };
const chatAlerts = new ChatAlerts(
  api,
  chat,
  esc,
  privateMessage => { if(!voice.stream && !chat.call.voice.stream && !chat.call.joining && !chat.recorder?.active) sounds.play(privateMessage?'private-message':'message'); },
  icon,
);
let pendingCard = null,
  pendingEvent = null,
  refreshing = false,
  renderedPage = "";
chatAlerts.onActivity=()=>lounge.open('news').catch(error=>notify(error.message));
chatAlerts.onSettings=()=>settings('notifications');
const portrait = (user) => avatar(user, esc, icon);
chat.onIncoming = privateMessage => { if (localStorage.getItem('game11-chat-notifications') !== 'off' && !voice.stream && !chat.call.voice.stream && !chat.recorder?.active) sounds.play(privateMessage ? 'private-message' : 'message'); };
chat.onGift = peer => { chat.close(); lounge.giftTarget=peer; lounge.open('gifts').catch(error=>notify(error.message)); };
const title = (kind) => games[kind]?.title || kind;
const boardGame = (kind) => ["dama", "tictactoe"].includes(kind) || isPalaceOnline(kind);
let chessPromotion=null;
const amongView = new AmongView({ icon, esc, notify, sound: name => sounds.play(name), send: async body => {
  const id = room?.id;
  if (!id || room.kind !== 'among') return null;
  await api(`/rooms/${id}/action`, body);
  const next = await api(`/rooms/${id}`);
  if (roomId === id && (!room || next.version >= room.version)) { room = next; render(); }
  return next;
} });
function playTrailer() {
  if (document.querySelector('#seals-player')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'seals-player';
  dialog.setAttribute('aria-labelledby', 'seals-title');
  dialog.innerHTML = `<header><strong id="seals-title">سرّ الأربعين ورقة</strong>
    <button aria-label="سدّ الإعلان" autofocus>${icon('X')}</button></header>
    <video controls playsinline poster="/forty/cover.webp" aria-labelledby="seals-title"></video>
    <p role="alert" hidden>تعذّر تشغيل الإعلان. <a href="/forty/index.html">جرّب تفتحو بوحدو</a></p>`;
  document.body.append(dialog);
  const movie = dialog.querySelector('video');
  const pause = () => movie.pause();
  const onVisibility = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('game11-native-pause', pause);
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclose = () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('game11-native-pause', pause);
    movie.onerror = null;
    pause();
    movie.removeAttribute('src');
    movie.load();
    dialog.remove();
    musicState();
  };
  dialog.showModal();
  blacianAudio.pause();
  musicState();
  movie.onerror = () => { dialog.querySelector('p').hidden = false; };
  movie.src = '/forty/seals.webm';
  // Native controls stay available if the browser requires another gesture.
  movie.play().catch(() => { if (dialog.open) movie.focus(); });
}
function musicState() {
  if(token && home && page!=='table')automaticUpdate(endpoint,()=>{
    if(document.querySelector('[data-auto-update]'))return;
    const button=document.createElement('button');button.dataset.autoUpdate='true';button.className='update-available';button.innerHTML=icon('Download')+' كاين تحديث جديد';
    button.onclick=()=>{button.remove();showUpdate(endpoint,openDialog,icon,esc).catch(e=>notify(e.message));};document.body.append(button);
  });
  if (voice.stream || chat.call.voice.stream || chat.call.joining || chat.recorder?.active || chatAlerts.quickRecorder?.active) blacianAudio.pause();
  const microphone=!!(voice.stream||voice.status||chat.recorder?.active||chatAlerts.quickRecorder?.active||chat.call?.voice.stream||chat.call?.joining);
  if(runnerMatch?.frame)runnerMatch.frame.contentWindow?.postMessage({type:'game11-game-audio-duck',active:microphone},runnerMatch.origin);
  music.update(!!token && !!home, !!arcade.dialog.open || !!runnerMatch?.frame || microphone || !!$('#seals-player')?.open);
  if(token && home && (!music.lastFetch || Date.now()-music.lastFetch>60000)) {
    music.lastFetch=Date.now();api('/radio').then(data=>music.applyDefault(data)).catch(()=>{});
  }
}
const runnerMatch=new RunnerMatch({api,notify,onRoom:next=>{
  if(roomId!==next.id)return;
  if(!room||next.version>=room.version)room=next;
}});
runnerMatch.getSettings=()=>home?.user;
function notify(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => ($("#toast").hidden = true), 4500);
}
let roomClockOffset=0;
async function api(route, body) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(endpoint + "/api" + route, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await res.json();
    // A phone clock can differ from the room's authoritative clock. Keep the
    // sample out of the view diff so each poll doesn't restart UI animations.
    if(route.startsWith('/rooms/')&&Number.isFinite(data?.serverNow)){
      roomClockOffset=data.serverNow-Date.now();
      delete data.serverNow;
    }
    if (res.status === 401) {
      chat.call.close();
      voice.leave();
      chat.close();
      community.close();
      token = "";
      localStorage.removeItem(`game11-token:${endpoint}`);
      home = null;
      roomId = null;
      render();
    }
    if (!res.ok)
      throw Error(
        errors[data.error] ||
          (/^[\u0600-\u06ff]/.test(data.error)
            ? data.error
            : "ما قدرناش نكملو الطلب. عاود جرّب."),
      );
    online = true;
    return data;
  } catch (e) {
    if (e.name === "AbortError" || e instanceof TypeError) {
      online = false;
      throw Error("تقطع الاتصال. كنعاودو نتاصلو…");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
function header() {
  return `<header><button class="icon-button" data-do="settings" aria-label="الإعدادات" title="الإعدادات">${icon("Settings")}</button><button class="icon-button notification-bell" data-do="notifications" title="الإشعارات" aria-label="الإشعارات">${icon("Bell")}</button><div class="brand">${icon("Crown")}<strong>لمة مغربية</strong><small>Lama marocaine · نلعبو مجموعين</small></div><button class="icon-button" data-do="toggle-music" aria-label="موسيقى اللوبي" title="موسيقى اللوبي" aria-pressed="${music.enabled}">${icon(music.enabled ? "Music2" : "VolumeX")}</button></header>`;
}
function nav() {
  const current = page === 'detail' ? 'games' : page;
  return `<nav class="app-navigation" aria-label="التنقل الرئيسي">${[
    ["home", "House", "الرئيسية"],
    ["games","Gamepad2","الألعاب"],
    ["tables", "Users", "الطابلات"],
    ["chat", "MessagesSquare", "الرسائل"],
    ["profile", "UserRound", "حسابي"],
    ["global", "Globe", "العامة"],
  ]
    .map(
      ([id, ic, label]) =>
        `<button data-page="${id}" ${current === id ? 'class="active" aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></button>`,
    )
    .join("")}</nav>`;
}
function art(kind) {
  if(isPalaceOnline(kind))return `<img class="arcade-cover" src="${palaceArcade(kind).image}" alt="" loading="lazy">`;
  if(kind==='chase'||kind==='race'||kind==='hunt')return `<img class="arcade-cover" src="${arcadeGames['subway-runner'].image}" alt="مطاردة المدينة">`;
  if(kind==='arena')return `<img class="arcade-cover" src="${arcadeGames['game11-arena'].image}" alt="حلبة الأطلس">`;
  return Object.hasOwn(games,kind)?`<div class="game-cover cover-${kind}" aria-hidden="true"></div>`:'';
}
const palaceArcadeKey = kind => kind==='pool'?'moroccan-pool':'palace-'+(kind==='xo4'?'xo':kind);
const palaceArcade = kind => arcadeGames[palaceArcadeKey(kind)];
const palaceSeatLabel = (kind, i) => kind==='pool'?String(i+1):(kind==='xo4'?['X','O']:kind==='chess'?['ذهبي','خضر']:['الحمر','الزرق','الصفر','الخضر'])[i];
function auth() {
  return `<main class="auth"><div class="auth-art">${art("carta")}</div><h1>${authMode === "register" ? "مرحبا بيك فاللمة" : "توحشناك!"}</h1><p class="muted">هز جوج، الرونضة، الضامة وإكس أو</p><p class="welcome-coins">${icon("Coins")} 100 كوينز هدية ملي تسجّل</p><form id="auth"><label for="username">السميّة ديالك</label><input id="username" name="username" dir="ltr" autocomplete="username" minlength="3" maxlength="20" required><label for="password">كلمة السر</label><input id="password" name="password" dir="ltr" type="password" autocomplete="${authMode === "register" ? "new-password" : "current-password"}" minlength="8" maxlength="128" required><p id="auth-error" class="error" role="alert"></p><button class="primary full">${icon("LogIn")}${authMode === "register" ? "نفتح حساب" : "ندخل لحسابي"}</button></form><button class="text-button full" data-do="auth-switch">${authMode === "register" ? "عندك حساب؟ دخل من هنا" : "جديد معانا؟ فتح حساب"}</button><small class="muted">كوينز غير للعب، ماشي فلوس حقيقية</small></main>`;
}
function stats() {
  const u = home.user;
  return `<section class="stats" aria-label="الإحصائيات"><div>${icon("Trophy")}<strong>${u.wins}</strong><small>ربحتي</small></div><div>${icon("Flag")}<strong>${u.losses}</strong><small>خسرتي</small></div><div>${icon("Star")}<strong>${u.points}</strong><small>النقاط</small></div></section>`;
}
let featuredGame=0, category='all';
let detachSpotlight;
const categories=[
  ['all','الكل','LayoutGrid'],
  ['cards','الكارطة','Spade',['ronda','carta']],
  ['board','الطابلة','Dice5',['pool','dama','chess','parcheesi','xo4','tictactoe','moroccan-pool','palace-chess','palace-parcheesi','palace-xo']],
  ['action','الحركة','Footprints',['catch-run','chase','hunt','race','arena','among','gladihoppers','game11-arena','atlas-duel','sale-tram-unity','subway-runner','rabat-dawn','kasbah']]
];
function dashboard() {
  return royalLobby({feature:featuredGame,user:home.user,active:home.active,esc,portrait,icon,art,musicEnabled:music.enabled});
}
const tableModes = ['ronda', 'pool', 'carta', 'dama', 'tictactoe', 'xo4', 'chess', 'parcheesi', 'among', 'chase', 'hunt', 'race', 'arena'];

function gameCatalog() {
  const user = home.user;
  const filter=categories.find(([id])=>id===category)[3];
  const included=id=>(id!=='catch-run'||home.user.practiceBots!==false)&&(!filter||filter.includes(id));
  return `<main class="page premium-dashboard">
    <div class="royal-page-heading"><div><h1>الألعاب</h1><p>لعب مع الصحاب ولا تدرّب فابور</p></div>
      <button class="secondary" data-page="tables">${icon('Users')} الطابلات</button>
    </div>
    <div class="catalog-tools royal-panel">
      <button class="balance" data-lounge="wallet">${icon('Coins')} <bdi id="coin-balance">${formatNumber(user.coins)}</bdi><span>المحفظة</span></button>
      <button data-lounge="shop">${icon('Gem')} <bdi>${formatNumber(user.progression?.gems)}</bdi><span>المتجر</span></button>
    </div>
    ${home.active ? `<button class="primary full resume" data-room="${esc(home.active)}">${icon('Play')} نكمل الجولة ديالي</button>` : ''}
    <button class="tournament-entry tournament-banner" data-tournaments="">
      <span><strong>بطولات الإقصاء</strong><small>اكتشف البطولات ${icon('ArrowLeft')}</small></span>
    </button>
    <div class="catalog-filters" role="group" aria-label="صنف اللعبة">${categories.map(([id,label,symbol])=>`<button data-category="${id}" aria-pressed="${category===id}">${icon(symbol)}${label}</button>`).join('')}</div>
    <section aria-labelledby="paid-games-title">
      <div class="section-head"><h2 id="paid-games-title">نلعبو مع الصحاب</h2><small>طابلات مجانية وطابلات بالكوينز</small></div>
      <div class="games">${tableModes.filter(included).map(kind => {
        const game = games[kind];
        const count = home.rooms.filter(room => room.kind === kind).length;
        return `<button class="game-tile ${game.theme}" data-game="${kind}">${art(kind)}
          <div class="tile-label"><div><h3>${game.title}</h3><small>${game.subtitle}</small><small>${formatNumber(count)} طابلات محلولين</small></div>
          <span class="tile-play" aria-hidden="true">${icon('Play')}</span></div></button>`;
      }).join('')}</div>
    </section>
    <section aria-labelledby="practice-games-title" ${category==="cards"?"hidden":""}>
      <div class="practice-heading"><img src="/images/practice-badge.png" alt="" loading="lazy" decoding="async">
        <div><h2 id="practice-games-title">تدريب فابور</h2><small>جرب وتمرن بلا كوينز</small></div>
      </div>
      <div class="games arcade-games">${Object.keys(arcadeGames).filter(included).map(id => arcade.tile(id)).join('')}</div>
    </section>
    ${stats()}
    <button class="hub-news" data-lounge="news"><span>${icon('Sparkles')}</span><div><strong>شنو جديد فاللمة؟</strong><small>الهدايا · المقتنيات · أخبارك</small></div>${icon('ChevronLeft')}</button>
  </main>`;
}

function tables() {
  return `<main class="page tables-page">
    <div class="royal-page-heading"><div><h1>الطابلات</h1><p>اختار طابلة محلولة ولا دخل بالكود</p></div>
      <button class="icon-button" data-do="refresh-tables" title="نحدث الطابلات" aria-label="نحدث الطابلات">${icon('RefreshCw')}</button>
    </div>
    ${home.active ? `<button class="primary full resume" data-room="${esc(home.active)}">${icon('Play')} نكمل طابلتي</button>` : ''}
    <section class="table-join-card royal-panel">
      <form id="join" class="join"><label for="table-code">كود الطابلة الخاصة</label>
        <input id="table-code" name="code" inputmode="numeric" dir="ltr" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required>
        <button class="secondary">${icon('ArrowLeft')} ندخل</button>
      </form>
      <button class="primary full" data-page="games">${icon('Plus')} اختار لعبة وفتح طابلة</button>
    </section>
    <div class="section-head"><h2>متاحة دابا</h2><span class="status">${formatNumber(home.rooms.length)} طابلة</span></div>
    <section class="open-tables" aria-label="الطابلات المتاحة">${home.rooms.length ? home.rooms.map(room => `
      <div class="list-row royal-panel"><div><strong>${title(room.kind)}</strong>
        <p><bdi>${esc(room.host)}</bdi> · <bdi>${formatNumber(room.count)}/${formatNumber(room.capacity)}</bdi> لعابة</p></div>
        <button class="secondary" data-join="${esc(room.id)}" ${home.active ? 'disabled' : ''}>نلعب</button>
      </div>`).join('') : `<div class="royal-empty royal-panel">${icon('UsersRound')}<p>ما كاينة حتى طابلة دابا</p></div>`}
    </section>
  </main>`;
}
function detail() {
  if(chosen==='hunt')return `<main class="detail jade hunt-detail">
    <button class="icon-button back" data-page="games" aria-label="نرجع">${icon('ArrowRight')}</button>
    <div class="detail-title">${icon('Footprints')}<h1>${games.hunt.title}</h1><p>مطارد واحد ضد واحد حتى لربعة ديال الهاربين</p></div>
    <div class="detail-art">${art('hunt')}</div>
    <div class="match-info"><span>${icon('Users')}2 حتى 5 لعابة</span><span>${icon('Coins')}10 كوينز لكل واحد</span></div>
    <p class="chase-rules"><strong>مول الطابلة هو المطارد.</strong> قرّب وشدّ الهارب ولا طلّق القبضة فالخط ديالو. كل هارب عندو 100 ديال الصحة. تفادى الحواجز وقفز فوق القبضة باش تنجا.</p>
    <p class="chase-rules">إلى شدّهم كاملين كيربح الكيس. من بعد 90 ثانية، اللي بقاو كيتقاسموه. الانسحاب خسارة.</p>
    ${home.active?`<button class="primary full" data-room="${esc(home.active)}">نكمل طابلتي</button>`:`<button class="primary full" data-create="hunt" ${home.user.coins<10?'disabled':''}>${icon('Users')} نفتح مطاردة بـ10 كوينز</button>`}
    <button class="secondary full" data-page="tables">ندخل كَهارب</button>
    ${home.user.practiceBots!==false?`<div class="actions"><button class="secondary" data-arcade="subway-runner" data-train="catcher">تدريب ضد روبو · نطارد</button><button class="secondary" data-arcade="subway-runner" data-train="runner">تدريب ضد روبو · نهرب</button></div><small>تدريب مجاني · بلا كوينز</small>`:''}
  </main>`;
  if(chosen==='race')return `<main class="detail jade"><button class="icon-button back" data-page="home" aria-label="نرجع" title="نرجع">${icon('ArrowRight')}</button><div class="detail-title">${icon('Flag')}<h1>سباق النقط</h1><p>كل واحد وكويناتو · 1 ضد 1</p></div><div class="detail-art">${art('race')}</div><p class="chase-rules">90 ثانية فنفس المسار. كل متر نقطة وكل كوين 25 نقطة. عندك 3 محاولات؛ الاصطدام كينقص محاولة، والكوينز مستقلين لكل لاعب. المنافس شفاف وتقدرو تدوزو من بعضياتكم. اللي يجمع أكثر نقط كيربح 20 كوينز؛ التعادل كيرجع الدخول.</p><div class="match-info"><span>${icon('Users')}جوج لعابة</span><span>${icon('Coins')}10 + 10</span></div><button class="primary full" data-create="race" ${home.user.coins<10||home.active?'disabled':''}>${icon('Flag')}نفتح سباق</button><button class="secondary full" data-arcade="subway-runner">${icon('Play')}تدريب مجاني</button></main>`;
  const g = games[chosen];
  if(isPalaceOnline(chosen))return `<main class="detail ${g.theme}"><button class="icon-button back" data-page="home" aria-label="نرجع">${icon('ArrowRight')}</button><div class="detail-title"><h1>${g.title}</h1><p>${g.subtitle}</p></div><div class="detail-art">${art(chosen)}</div><div class="match-info"><span>${icon('Users')} ${palaceOnlineModes[chosen]} لاعبين</span><span>بلا كوينز</span></div><button class="primary full" data-create="${chosen}" ${home.active?'disabled':''}>${icon('Users')} نفتح طابلة أونلاين</button><button class="secondary full" data-arcade="${palaceArcadeKey(chosen)}">${icon('Play')} تدريب فنفس الجهاز</button>${home.active?`<button class="menu-row" data-room="${home.active}">نكمل طابلتي</button>`:''}</main>`;
  if(chosen==='chase'||chosen==='arena')return `<main class="detail jade"><button class="icon-button back" data-page="home" aria-label="نرجع" title="نرجع">${icon('ArrowRight')}</button><div class="detail-title">${icon(chosen==='arena'?'Swords':'Footprints')}<h1>${g.title}</h1><p>${g.subtitle}</p></div><div class="detail-art">${art(chosen)}</div>${chosen==='chase'?`<label class="runner-character-setting">الشخصية<select id="runner-character">${runnerCharacters.map(c=>`<option value="${c.id}" ${home.user.runnerCharacter===c.id?'selected':''}>${c.name}</option>`).join('')}</select></label>`:''}<div class="match-info"><span>${icon('Users')}جوج لعابة</span><span>${icon('Coins')}10 + 10</span></div><p class="chase-rules">${chosen==='chase'?'جوج جولات فنفس المسار، وكل واحد كيلعب هارب وبوليسي. الهارب يجمع النقط وينجا 45 ثانية. البوليسي يقرب لـ1.45 متر ويشد من بعد جوج ثواني. الاصطدام كيحسم الجولة؛ أكثر نقط كيربح المبارزة.':'سيف، رمح ولا فاس وعتاد محلولين للجميع. ضرب، صد وتفادى باستعمال الطاقة. اللي يسقط الأول كييخسر؛ من بعد 90 ثانية الحياة المتبقية كتحسم. هادي Lama marocaine Arena، والنسخة الأصلية ديال Gladihoppers باقية فالأركيد.'} الانسحاب كيتحسب خسارة.</p><button class="primary full" data-create="${chosen}" ${home.user.coins<10||home.active?'disabled':''}>${icon('Users')}نفتح ${chosen==='arena'?'مبارزة':'مطاردة'}</button><button class="secondary full" data-arcade="${chosen==='arena'?'game11-arena':'subway-runner'}">${icon('Play')}تدريب · بلا كوينز</button>${home.active?`<button class="menu-row" data-room="${home.active}">نكمل طابلتي${icon('ArrowLeft')}</button>`:''}</main>`;
  return `<main class="detail ${g.theme}"><button class="icon-button back" data-page="home" aria-label="نرجع" title="نرجع">${icon("ArrowRight")}</button><div class="detail-title">${icon("Crown")}<h1>${g.title}</h1><p>${g.subtitle}</p></div><div class="detail-art">${art(chosen)}</div><div class="match-info"><span>${icon("Users")} ${g.players} لعابة</span><span>${icon("Coins")} 10 كوينز</span></div><button class="primary full" data-create="${chosen}" ${home.user.coins < 10 || home.active ? "disabled" : ""}>${icon("Play")}يلا نلعبو</button>${home.active ? `<button class="secondary full" data-room="${home.active}">نكمل الطابلة اللي بديت</button>` : home.user.coins < 10 ? '<p class="error">خاصك 10 كوينز باش تبدا جولة</p>' : ""}<button class="menu-row" data-page="rules">${icon("BookOpen")}قواعد اللعب${icon("ChevronLeft")}</button><button class="menu-row" data-do="settings">${icon("Settings")}الإعدادات${icon("ChevronLeft")}</button></main>`;
}
function history() {
  return `<main class="page salon-history"><h1>الجولات ديالي</h1>${stats()}${home.user.history.length ? home.user.history.map((h) => `<div class="list-row"><span class="history-game">${art(h.kind)}</span><div><strong>${title(h.kind)} · ${h.result === "win" ? "ربحتي" : h.result === "draw" ? "تعادل" : "خسرتي"}</strong><p>${new Date(h.at).toLocaleDateString("ar-MA-u-nu-latn")} · ${h.points} نقطة</p></div><strong class="${h.coins >= 0 ? "positive" : "negative"}"><bdi>${h.coins > 0 ? "+" : ""}${h.coins}</bdi> كوينز</strong></div>`).join("") : '<p class="empty">أول جولة كتسناك!</p>'}</main>`;
}
const avatarPresets = [
  ["Crown", "gold", "التاج"],
  ["Shield", "teal", "الدرع"],
  ["Sparkles", "violet", "البريق"],
  ["Flame", "rose", "الشعلة"],
  ["Star", "sky", "النجمة"],
  ["UserRound", "mint", "الشخص"],
];
function badgeTitle(user) {
  if (user.badge === "gold") return "نخبة ذهبية";
  if (user.badge === "silver") return "نخبة فضية";
  return "لاعب مؤكد";
}
let profileTab = "avatars";
function profile() {
  const u = home.user;
  const total = u.gamesPlayed ?? u.wins + u.losses;
  const rate = u.winRate ?? (total ? Math.round(u.wins / total * 100) : 0);
  const specialAvatars=(u.progression?.owned || []).filter(id=>id.startsWith('avatar-'));
  const avatarChoice=(label,selected,attributes,art)=>`<button class="avatar-choice ${selected?'selected':''}" ${attributes} aria-pressed="${selected}" aria-label="نختار ${esc(label)}"><span class="avatar">${art}</span><span class="avatar-label">${esc(label)}</span>${selected?`<span class="selection-mark">${icon('Check')}</span>`:''}</button>`;
  const gallery = avatarPresets.map(([avatarIcon,avatarColor,label])=>avatarChoice(label,!u.progression?.equipped.portrait && !u.avatar && u.avatarIcon===avatarIcon,`data-avatar-icon="${avatarIcon}" data-avatar-color="${avatarColor}"`,portrait({avatarIcon,avatarColor}))).join('') + specialAvatars.map(id=>avatarChoice(id==='avatar-blacian'?'Blacian':id==='avatar-fez'?'فارس اللمة':'رحالة اللمة',u.progression.equipped.portrait===id,`data-avatar-item="${id}"`,portrait({progression:{equipped:{...u.progression.equipped,portrait:id}}}))).join('');
  const awards = ["gold", "silver"].map(badge => `<div class="frame-award ${u.badge === badge ? "unlocked" : "locked"}"><span class="award-art"><img src="/images/badge-${badge}.png" alt="${badge === "gold" ? "الإطار الذهبي" : "الإطار الفضي"}"></span><div><strong>${badge === "gold" ? "النخبة الذهبية" : "النخبة الفضية"}</strong><small>${badge === "gold" ? "250 مباراة · أكثر من 70% ربح" : "100 مباراة · 60% ربح"}</small><span>${u.badge === badge ? (u.badgeSource === "admin" ? "هدية من الإدارة" : "الإطار ديالك") : "ما مفعلش"}</span></div>${icon(u.badge === badge ? "Check" : "LockKeyhole")}</div>`).join("");
  return `<main class="page profile premium-profile"><div class="profile-heading"><button class="icon-button" data-page="home" title="نرجع" aria-label="نرجع">${icon("ArrowRight")}</button><div>${icon("Crown")}<h1>حسابي</h1><small>لمة مغربية</small></div><button class="icon-button" data-do="settings" title="الإعدادات" aria-label="الإعدادات">${icon("Settings")}</button></div>
  <div class="profile-layout"><section class="profile-overview royal-panel" aria-label="نظرة عامة"><section class="profile-persona"><div class="profile-frame"><div class="profile-avatar">${portrait(u)}</div><button class="profile-camera icon-button" data-do="choose-photo" title="نبدل الصورة" aria-label="نبدل الصورة">${icon("Pencil")}</button></div><div class="profile-identity"><h2><bdi>${esc(u.name)}</bdi>${u.badge ? icon("Crown") : ""}</h2><p class="profile-rank">${badgeTitle(u)} · المستوى ${formatNumber(u.progression?.level || 1)}${u.progression?.equipped?.title ? ` · ${u.progression.equipped.title === "title-strategist" ? "المعلم" : "ولد اللمة"}` : ""}</p><p class="profile-bio" dir="auto">${esc(u.bio || "اللعب زوين بين الصحاب")}</p></div><input type="file" id="profile-photo" accept="image/jpeg,image/png,image/webp" hidden></section>
  ${levelMeter(u.progression, 'profile-xp')}<section class="profile-stat-strip"><div>${icon("Star")}<strong>${formatNumber(total)}</strong><small>مباراة لعبتي</small></div><div>${icon("Trophy")}<strong>${formatNumber(rate)}٪</strong><small>نسبة الربح</small></div><div>${icon("Flame")}<strong>${formatNumber(u.streak)}</strong><small>ربحات متتابعين</small></div></section><div class="profile-popularity"><span>${icon('Heart')} ${formatNumber(u.likes)} إعجاب</span><span>${icon('Gift')} ${formatNumber(u.giftsReceived)} هدية</span></div>
    <div class="profile-funds">
      <button data-lounge="wallet">${icon('Coins')} <bdi>${formatNumber(u.coins)}</bdi> <span>المحفظة</span></button>
      <button data-lounge="shop">${icon('Gem')} <bdi>${formatNumber(u.progression?.gems)}</bdi> <span>المتجر</span></button>
    </div>
  </section><div class="profile-customization royal-panel">
  <div class="profile-tabs" role="tablist" aria-label="ملفي"><button role="tab" aria-selected="${profileTab === "avatars"}" data-profile-tab="avatars">${icon("UserRound")}أفاتارات</button><button role="tab" aria-selected="${profileTab === "stats"}" data-profile-tab="stats">${icon("ChartNoAxesColumnIncreasing")}إحصائيات</button><button role="tab" aria-selected="${profileTab === "awards"}" data-profile-tab="awards">${icon("Trophy")}إنجازات</button></div>
  <section class="profile-tab-content" role="tabpanel">${profileTab === "avatars" ? `<div class="section-head"><h2>${icon("UserRound")} الأفاتارات ديالي</h2><small>${6+specialAvatars.length} أفاتارات</small></div><div class="avatar-gallery">${gallery}</div><div class="profile-actions"><button class="secondary" data-do="edit-profile">${icon("Pencil")}نخصص الحساب</button>${u.avatar ? `<button class="icon-button" data-do="remove-photo" title="نحيد الصورة" aria-label="نحيد الصورة">${icon("ImageMinus")}</button>` : ""}</div>` : profileTab === "stats" ? stats() + `<button class="menu-row" data-page="history">${icon("History")}الجولات ديالي${icon("ChevronLeft")}</button>` : `<div class="section-head"><h2>إطارات النخبة</h2></div>${awards}`}</section>
  </div><section class="profile-links royal-panel">${communityLinks()}<button class="menu-row" data-page="rules">${icon("BookOpen")}قواعد اللعب${icon("ChevronLeft")}</button><button class="menu-row danger" data-do="logout">${icon("LogOut")} نخرج من الحساب</button></section></div></main>`;
}
function rules() {
return `<main class="page rules"><h1>كيفاش كنلعبو</h1><h2>الكيس والربح</h2><p>كتبدأ بـ100 كوينز. كل لاعب كيدخل بـ10 ملي كتعمّر الطابلة. الرابح كياخد الكيس كامل، وفالتعادل كل واحد كيرجع ليه 10. اللي خرج ولا دازت عليه 90 ثانية بلا ما يلعب كيخسر.</p><h2>هز جوج</h2><p>من جوج حتى ربعة، كل واحد كياخد 5 كارطات. لعب نفس النوع ولا نفس الرقم. 2 كتزيد جوج للسحبة، 7 كتبدّل النوع، و1 كتوقف نوبة الآخر إلا ما ردّش بـ1. 10 و12 كارطات عادية.</p><p>اللي يسالي كارطاتو الأول كيربح. إلا سالّيتي بـ2 خاص الآخر يقبل السحبة. ملي كتهز كتسالي نوبتك.</p><h2>الرونضة</h2><p>جوج لعابة، 3 كارطات لكل توزيعة. كتشد نفس الرقم والتسلسل اللي موراه فالطابلة، 10 كتجي مورا 7. آخر كارطة تلعبات إلا شدّيتيها كتربح نقطة، والطابلة إلا فرغتيها نقطة، إلا فآخر ضربة.</p><p>الرونضة بنقطة والترينڭة بـ5 كيتحسبو أوتوماتيكياً فآخر التوزيعة، والتركيبة القوية كتربح النقط. فآخر الدورة، كل كارطة فوق 20 كتزيد نقطة. اللي يوصل لـ41 كيربح. هادي نسخة مبسطة بلا بلّوف ولا الردّ بـ5 و10.</p><h2>إكس أو</h2><p>مول الطابلة كيلعب بالدائرة وكيبدا الأول. كل واحد كيحط علامتو فخانة خاوية. ثلاثة فالصف، فالعمود ولا فالقطر كتربح. إلا تعمرات بلا رابح كتكون تعادل.</p><h2>الضامة</h2><p>كل واحد عندو 12 حجرة. الحجرة العادية كتمشي قطرياً خطوة لقدّام، وكتاكل لقدّام وللور. الماكلة إجبارية، وإلا بقات ماكلة بنفس الحجرة خاصك تكملها. فآخر صف كتولي ضامة وكتسالي النوبة.</p><p>الضامة كتمشي وكتاكل قطرياً من بعيد. اللي ما بقا عندو حتى حركة كيخسر. نفس الوضعية 3 مرات، ولا 80 حركة بلا ماكلة، كتعطي تعادل.</p></main>`;
}
function amongRules() {
  return '<h2>المخرب · Among Us</h2><p>من 4 حتى 10 لعابة، مول الطابلة كيقدر يبدل الحد الأقصى ويبدا بلا ما يتسنى تعمر. كل واحد كيخلص 10 ملي كتبدا الجولة. كاين مخرب واحد والآخرين طاقم. هادي نسخة ويب مستقلة بخريطة صغيرة ورسوم أصلية.</p><p>الطاقم كيربح ملي يكمل المهام كاملة ولا يقصي المخرب بالتصويت. حتى الشبح يقدر يكمل مهامو. المخرب كيربح ملي يبقى قد عدد الطاقم الحي، ولا يسالي وقت المفاعل. بين كل إقصاء وإقصاء 20 ثانية.</p><p>بلاغ على مقصي كيبدا اجتماع، ولا اجتماع طارئ واحد لكل لاعب من القاعة. النقاش 15 ثانية والتصويت 30. فالتعادل ولا التخطي ما كيتقصى حتى واحد. الأحياء كيهضرو غير فالاجتماعات، والأشباح عندهم رسائل ما كيشوفوهاش الأحياء.</p><p>المخرب يقدر يستعمل التهوية، يقطع الضو ولا يخرب المفاعل. الضو كيتصلح فالكهرباء. المفاعل خاص جوج لعابة يصلحوه فنفس البلاصة بفارق أقل من 10 ثواني، قبل ما تسالي دقيقة.</p><p>الكيس كيتقسم بالتساوي على الفريق الرابح، حتى المقصيين، ولكن ماشي اللي انسحب. الكوينز اللي بقاو كيتقسمو بترتيب البلايص. اللي انقطع عليه الاتصال جوج دقايق كيتحسب منساحب. الجولة كتتعادل بعد 20 دقيقة وكترجع 10 لكل واحد.</p>';
}
function card(c, playable = false) {
  const [family, value] = c.split("_");
  const index = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12].indexOf(Number(value));
  if (!Object.hasOwn(suits, family) || index < 0) return "";
  const art = cardSkin() === 'antique' ? antiqueCard(c) : room?.kind === 'carta' ? `<img src="/cards/s_${c}.png" alt="">` : `<span class="card-art suit-${family} rank-${value}" aria-hidden="true"></span>`;
  return `<button data-card-id="${c}" class="playing-card ${playable ? "playable" : ""} ${pendingCard === c ? "selected-card" : ""}" ${playable ? `data-card="${c}"` : "disabled"} aria-label="${value} ${suits[family]}">${art}</button>`;
}
let sortHand = false;
function recoveredTable(r) {
  return salonTable(r,{user:home.user, icon,portrait,esc,suits,card,title,sorted:sortHand,sound:sounds.enabled});
}
function board(g, r) {
  if(r.kind==='pool')return '';
  if(isPalaceOnline(r.kind))return palaceRoomBoard(r,selected,chessPromotion,esc);
  const active = r.status === "playing";
  const winning =
    g.kind === "tictactoe" && g.winner !== null
      ? [
          [0, 1, 2],
          [3, 4, 5],
          [6, 7, 8],
          [0, 3, 6],
          [1, 4, 7],
          [2, 5, 8],
          [0, 4, 8],
          [2, 4, 6],
        ].find((line) => line.every((i) => g.board[i] === g.winner)) || []
      : [];
  if (g.kind === "tictactoe")
    return `<div class="xo-board" dir="ltr">${g.board.map((v, i) => `<button data-cell="${i}" aria-label="الخانة ${i + 1}${v === null ? "" : v === 0 ? " دائرة" : " إكس"}" ${!active || !g.legalMoves.some((m) => m.cell === i) ? "disabled" : ""} class="mark-${v} ${winning.includes(i) ? "winning-cell" : ""}">${v === null ? "" : xoPiece(1-v)}</button>`).join("")}</div>`;
  if (g.chain !== null) selected = g.chain;
  const indices = Array.from({ length: 64 }, (_, i) =>
    r.seat === 0 ? (7 - Math.floor(i / 8)) * 8 + i % 8 : Math.floor(i / 8) * 8 + 7 - i % 8,
  );
  return palaceStage('palace-board-8x8.png',indices
    .map((i, visual) => {
      const p = g.board[i],
        target = g.legalMoves.some((m) => m.from === selected && m.to === i),
        source = g.legalMoves.some((m) => m.from === i);
      return `<button data-square="${i}" data-position="${polygonStyle(board8[visual])}" class="palace-cell ${(Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : ""} ${selected === i ? "selected" : ""} ${target ? "target" : ""}" aria-label="الخانة ${i + 1}${p ? `، ${p.player === r.seat ? "حجرتك" : "حجرة الخصم"}${p.king ? " ضامة" : ""}` : ""}" ${!active || (!source && !target) ? "disabled" : ""}>${p ? damaPiece(p.player,p.king) : ""}</button>`;
    })
    .join(""), "palace-dama");
}
function voiceControls() {
  return `<div class="table-tools"><button class="secondary" data-do="table-chat">${icon("MessagesSquare")} هضرة الطابلة</button><button class="icon-button" data-page="global" title="الدردشة العامة" aria-label="الدردشة العامة">${icon("MessagesSquare")}</button><div id="voice-controls"></div><button class="icon-button" data-do="toggle-sound" aria-label="الصوت" title="الصوت">${icon(sounds.enabled ? "Volume2" : "VolumeX")}</button></div><div id="voice-status" role="status"></div><section id="table-chat-preview" aria-label="رسائل الطابلة" aria-live="polite" hidden></section>`;
}
function updateVoiceUI() {
  musicState();
  syncPoolComms();
  const controls = $("#voice-controls"),
    status = $("#voice-status");
  if (controls)
    controls.innerHTML = voice.stream
      ? `<button class="icon-button ${voice.muted ? "" : "mic-live"}" data-do="mute-mic" title="${voice.muted ? "نشعل الميكرو" : "نكتم الميكرو"}" aria-label="${voice.muted ? "نشعل الميكرو" : "نكتم الميكرو"}">${icon(voice.muted ? "MicOff" : "Mic")}</button><button class="icon-button" data-do="stop-voice" title="نخرج من المكالمة" aria-label="نخرج من المكالمة">${icon("PhoneOff")}</button><button class="icon-button" data-do="hear-voice" title="نسمع الصوت" aria-label="نسمع الصوت">${icon("Headphones")}</button>`
      : `<button class="secondary" data-do="start-voice">${icon("Mic")} ندخل بالصوت</button>`;
  if (controls?.closest('.salon')) {
    const mic=controls.querySelector('[data-do="start-voice"]');
    if(mic){mic.innerHTML=icon('Phone');mic.setAttribute('aria-label','ندخل بالصوت');mic.title='ندخل بالصوت'}
  }
  if (status) status.textContent = voice.status;
}
function players(r, g) {
  return `<div class="players">${r.players.map((p, i) => `<div class="player ${g.turn === i && r.status === "playing" ? "current" : ""}"><span class="avatar">${portrait(p)}</span><div><strong><bdi>${esc(p.name)}</bdi>${i === r.seat ? " (نتا)" : ""}</strong><small>${g.out.includes(i) ? "خرج" : r.free ? palaceSeatLabel(r.kind,i) : r.kind === "tictactoe" ? (i === 0 ? "○" : "×") : r.kind === "dama" ? `${i === 0 ? "●" : "○"} · ${g.counts[i]} حجرة` : `${g.counts[i]} كارطات${r.kind === "ronda" ? ` · ${g.scores[i]} نقطة` : ""}`}</small></div>${g.turn === i && r.status === "playing" ? '<span class="turn-dot"></span>' : ""}</div>`).join("")}</div>`;
}
function table() {
  const r = room;
  if (!r) return '<main class="page"><p>كنوجدو الطابلة…</p></main>';
  const g = r.game;
  if(['chase','hunt','race','arena'].includes(r.kind)&&g)return chaseShell(icon,r);
  if (r.kind === 'among' && g) return amongShell(icon).replace('</main>', voiceControls() + '</main>');
  const top = `<div class="table-top"><button class="icon-button" data-page="home" aria-label="الدار" title="الدار">${icon("ArrowRight")}</button><div><h2>${title(r.kind)}</h2><small>طابلة <bdi>${r.id}</bdi></small></div>${r.tournament?`<button class="icon-button" data-tournaments="${r.tournament}" aria-label="مسار البطولة" title="مسار البطولة">${icon('Trophy')}</button>`:''}<span class="pot-badge">${r.free?"بلا كوينز":`<game-coin></game-coin>${r.pot || r.capacity * 10}`}</span></div>`;
  if(r.kind==='pool' && g && (r.status==='playing'||g.pool?.phase==='match-end'))return `<main class="table-page pool-room"><iframe id="online-pool" title="بيار اللمة" data-room-id="${esc(r.id)}" src="/pool-practice.html?online=1"></iframe><button hidden ${r.status==='playing'?'data-do="leave"':'data-game="pool"'}>نخرج</button></main>`;
  if (r.status === "cancelled")
    return `<main class="table-page">${top}<section class="result"><h2>تسدّات الطابلة</h2><button class="primary" data-page="home">نرجع للدار</button></section></main>`;
  if (!g)
    return `<main class="table-page ${r.kind === 'among' ? 'among-waiting' : ''}">${top}${voiceControls()}<div class="waiting">${icon("Users")}<h1>كنتسناو اللعابة</h1>${r.kind==='hunt'?`<p>${r.seat===0?'نتا المطارد · شدّ الفرقة كاملة':'نتا هارب · بقى حي 90 ثانية'}</p>`:''}<p>${r.private ? "طابلة خاصة" : "طابلة محلولة"}</p><div class="code" dir="ltr">${r.id}</div><button class="secondary" data-do="copy">${icon("Copy")}ننسخ الكود</button><div class="seats">${Array.from({ length: r.capacity }, (_, i) => `<div><span class="avatar">${portrait(r.players[i])}</span><bdi>${r.players[i] ? esc(r.players[i].name) : "بلاصة خاوية"}</bdi></div>`).join("")}</div><p>${r.count}/${r.capacity} · ${r.kind === 'among' ? 'مول الطابلة كيبدا ملي يكونو 4 ولا كثر' : 'كتبدا الجولة ملي نكملو'}</p>${r.kind === 'among' && r.seat === 0 ? `<div class="host-controls"><label for="among-capacity">البلايص</label><select id="among-capacity">${Array.from({length:7},(_,i)=>i+4).map(n=>`<option value="${n}" ${n===r.capacity?'selected':''} ${n<r.count?'disabled':''}>${n}</option>`).join('')}</select><button class="primary" data-do="among-start" ${r.count<4?'disabled':''}>${icon('Play')}نبداو</button></div>` : ''}<button class="text-button" data-do="leave">نخرج من الطابلة</button></div></main>`;
  return `<main class="table-page ${boardGame(r.kind) ? "board-table" : "card-table"}">${boardGame(r.kind)?top+players(r,g)+voiceControls():''}${r.status === "finished" ? `<section class="result">${icon(r.winner === home.user.id ? "Crown" : "Flag")}<h1>${r.winner === null ? "تعادل!" : r.winner === home.user.id ? "ربحتي! برافو" : "الجولة الجاية ديالك"}</h1><p>${r.free ? "جولة مجانية · الرصيد بقى كيف كان" : r.winner === null ? "رجعات ليك 10 كوينز" : r.winner === home.user.id ? `ربح صافي: ${r.pot - 10} كوينز` : "خسرتي 10 كوينز"}</p>${r.tournament ? `<button class="primary" data-tournaments="${r.tournament}">${icon("Trophy")}مسار البطولة</button>` : `<button class="primary" data-game="${r.kind}">${icon("RotateCcw")}نعاود نلعب</button>`}</section>` : ""}${boardGame(r.kind)?`<div class="turn-line"><strong>${r.status === "finished" ? "سالات الجولة" : g.out.includes(r.seat) ? "خرجتي من الجولة" : g.turn === r.seat ? "النوبة ديالك" : `النوبة ديال ${esc(r.players[g.turn].name)}`}</strong><span id="clock"></span></div><div id="game-announcement" aria-live="polite"></div>`:""}${
    boardGame(r.kind)
      ? board(g, r)
      : recoveredTable(r)
  }${boardGame(r.kind) && r.status === "playing" && !g.out.includes(r.seat) ? '<button class="text-button full" data-do="leave">ننسحب من الجولة</button>' : ""}</main>`;
}
function animateEvent() {
  if (!pendingEvent) return;
  const event = pendingEvent;
  pendingEvent = null;
  const name = soundForEvent(event, room.kind, home.user.id);
  if (name) sounds.playGame(room.kind, event, home.user.id, name);
  const surface = $(".table-page");
  surface?.classList.add("move-arrived");
  const announcement = $("#game-announcement");
  const label =
    event.result && event.winner === home.user.id
      ? event.streak % 5 === 0
        ? "خمسة ربحات! نتا معلّم"
        : "ربحتي الجولة!"
      : event.type === "sweep"
        ? "كلّيتي الطابلة!"
        : event.type === "hit"
          ? "ضربة واعرة!"
          : event.type === "capture"
            ? "شدّيتي الكارطات!"
            : "";
  if (announcement && label) {
    announcement.textContent = label;
    announcement.classList.add("show");
    setTimeout(() => announcement.classList.remove("show"), 2200);
  }
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const target=room.kind==='chess'&&/^[a-h][1-8]$/.test(event.to)?$('[data-chess-square="'+event.to+'"] > *'):
      room.kind==='parcheesi'&&Number.isInteger(event.token)?$('.token-'+event.who+'[data-parch-token="'+event.token+'"] > *'):
      room.kind==='parcheesi'?$('.practice-status strong'):null;
    target?.animate([{translate:'0 -12px',scale:'1.14'},{translate:'0 2px'},{translate:'0 0',scale:'1'}],{duration:330});
  }
  if (Number.isInteger(event.cell))
    $('[data-cell="' + event.cell + '"]')?.classList.add("landed");
  if (Number.isInteger(event.to))
    $('[data-square="' + event.to + '"] .piece')?.classList.add("landed");
  if (event.result && event.winner === home.user.id)
    surface?.classList.add("celebrating");
}
async function playSelected() {
  const c = pendingCard;
  if (!c || !room?.game?.legal.includes(c)) return;
  if (room.kind === "carta" && c.endsWith("_7"))
    openDialog(
      `<h2>اختار النوع</h2><div class="suits salon-suits">${Object.entries(suits)
        .map(
          ([s, label]) =>
            `<button data-suit="${s}" data-choice="${c}">${suitEmblem(s)}${label}</button>`,
        )
        .join(
          "",
        )}</div><button class="text-button full" data-do="close">نلغي</button>`,
    );
  else await action({ type: "play", card: c });
}
function poolWindow(){
  const frame=$('#online-pool');
  return page==='table'&&room?.kind==='pool'&&frame?.dataset.roomId===room.id?frame.contentWindow:null;
}
function syncPoolComms(){
  const target=poolWindow();
  if(target)target.postMessage({type:'pool-comms',id:room.id,unread:chatAlerts.unread(room.id).length,
    canCall:room.status==='playing'&&!!navigator.mediaDevices?.getUserMedia&&!!window.RTCPeerConnection,
    connected:!!voice.stream,muted:voice.muted,voiceStatus:voice.status},location.origin);
}
chatAlerts.onPaint=syncPoolComms;
addEventListener('message',async e=>{
  const m=e.data;
  if(e.origin!==location.origin||!e.source||e.source!==poolWindow()||m?.id!==room.id)return;
  try{
    if(m.type==='pool-exit')return $('.pool-room button')?.click();
    if(m.type==='pool-chat')return await chat.open(room.id);
    if(room.status!=='playing')return;
    if(m.type==='pool-video')await chat.call.open(room.id);
    if(m.type==='pool-voice'){
      if(voice.stream||voice.status)await voice.leave();
      else {chat.call.close();await voice.join(room.id,home.user.id);}
    }
    if(m.type==='pool-mute'&&voice.stream)voice.toggleMute();
    if(m.type==='pool-listen'&&voice.stream)voice.resumeAudio();
  }catch(error){notify(error.message);syncPoolComms();}
});
function syncPool(retry=false){
  const frame=$('#online-pool');
  if(!frame||page!=='table'||room?.kind!=='pool'||frame.dataset.roomId!==room.id)return;
  const {id,seat,version,game,players}=room;
  syncPoolComms();
  frame.contentWindow.postMessage({type:'pool-state',id,seat,version,profiles:players.map(poolPlayer),deadline:room.deadline?room.deadline-roomClockOffset:null,pool:game.pool,stroke:game.stroke,names:players.map(p=>p.name),retry},location.origin);
}
window.addEventListener('message',async e=>{
  const frame=$('#online-pool'),m=e.data;
  if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow||m?.type!=='pool-shot'||
     page!=='table'||room?.kind!=='pool'||m.id!==room.id||frame.dataset.roomId!==room.id)return;
  if(m.version!==room.version)return syncPool(true);
  const {angle,power,side,follow,x,y}=m;
  try{await action({type:'strike',angle,power,side,follow,x,y})}
  catch(error){notify(error.message);syncPool(true)}
});
function render() {
  if(token&&home&&page==='table'&&room?.kind==='pool'&&(room.status==='playing'||room.game?.pool?.phase==='match-end')&&$('#online-pool')?.dataset.roomId===room.id){
    if(room.status==='finished'){
      const exit=$('.table-page [data-do="leave"]');
      if(exit){delete exit.dataset.do;exit.dataset.game='pool';exit.textContent='نعاود نلعب'}
      if(voice.stream||voice.status)voice.leave();
      if(chat.call.dialog.open)chat.call.close();
      if(pendingEvent)animateEvent();
    }
    pendingEvent=null;syncPool();lastView=JSON.stringify({home,room,page});return;
  }
  syncCosmetics(home?.user);
  const previousCoins = lastCoins,
    pageChanged = renderedPage !== page;
  if (pageChanged && renderedPage && !navigatingBack) { pageTrail.push(renderedPage); if (pageTrail.length > 30) pageTrail.shift(); }
  navigatingBack = false;
  const ship = !!(token && home && page === 'table' && room?.kind === 'among' && room.game);
  const chase=!!(token&&home&&page==='table'&&['chase','hunt','race','arena'].includes(room?.kind)&&room.game);
  if(chase&&document.querySelector('#chase-stage iframe')&&runnerMatch.id===room.id) {
    runnerMatch.update(room);lastView=JSON.stringify({home,room,page});musicState();return;
  }
  runnerMatch.stop();
  if (!ship && document.body.classList.contains('ship-mode')) { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen?.().catch(()=>{}); }
  document.body.classList.toggle('ship-mode', ship);
  const salon=!!(token&&home&&page==='table'&&['ronda','carta'].includes(room?.kind)&&room.game&&room.status!=='cancelled');
  if (!salon && $('.salon') && chat.call.dialog.open) chat.call.close();
  document.body.classList.toggle('in-salon',salon);
  const billiards=!!(token&&home&&page==='table'&&room?.kind==='pool'&&(room.status==='playing'||room.game?.pool?.phase==='match-end'));
  const practicing=arcade.dialog.open&&arcade.selected==='moroccan-pool';
  if(!billiards&&$('#online-pool'))chat.call.close();
  const wasPool=!!$('#online-pool');
  poolOrientation(billiards||practicing);
  document.body.classList.toggle('in-pool',billiards);
  if (window.Game11Native&&!billiards&&!practicing&&!wasPool) window.Game11Native.setLandscape(salon || ship || (chase&&room.kind==='arena') || !!tournaments.fullView || !!(arcade.dialog.open && arcadeGames[arcade.selected]?.landscape));
  if (ship && document.querySelector('#ship-canvas')) {
    amongView.update(room);
    lastView = JSON.stringify({ home, room, page });
    updateVoiceUI(); syncShipChat(); musicState();
    return;
  }
  amongView.stop();
  const scroll = renderedPage === page ? $("#app > main")?.scrollTop || 0 : 0;
  const content = !token
    ? auth()
    : !home
      ? '<main class="page"><p>كنتصالو…</p></main>'
      : (
          { home: dashboard, games:gameCatalog, tables, detail, history, profile, rules: () => rules().replace('</main>', amongRules() + '</main>'), table }[
            page
          ] || dashboard
        )();
  const retainedCoin = document.querySelector('game-coin');
  const retainedStock = !pageChanged ? document.querySelector('pack-preview[stock]') : null;
  const quickOpen=salon && !pageChanged && $('.salon-self')?.getAttribute('aria-expanded')==='true';
  const cardsBefore = page === 'table' && !pageChanged ? captureCards() : new Map();
  const piecesBefore = page === 'table' && !pageChanged ? captureBoardPieces() : new Map();
  $("#app").classList.toggle('has-app-navigation', !!(token && home && page !== 'table'));
  detachSpotlight?.();
  $("#app").innerHTML =
    (billiards || salon ? "" : header()) + content + (token && home && page !== "table" ? nav() : "");
  detachSpotlight=mountSpotlight($('.royal-hero')) ?? mountWelcome($('#app'));
  if(quickOpen) $('.salon-self')?.setAttribute('aria-expanded','true');
  if(page==='detail'&&lessons[chosen])$('.detail .match-info')?.insertAdjacentHTML('beforebegin',
    '<button class="secondary full lesson-start" data-lesson="0"><img src="/images/blacian-portrait.png" alt="" width="34" height="34">كيفاش نلعب؟</button>');
  $('#online-pool')?.addEventListener('load',()=>syncPool());
  const newCoin = document.querySelector('game-coin');
  if (retainedCoin && newCoin && renderedPage === page) newCoin.replaceWith(retainedCoin);
  if(page==='table' && room?.game && ['ronda','carta'].includes(room.kind))enhanceTableStock(retainedStock,cardSkin(),room.game.remaining);
  const tools=document.querySelector('.table-tools');
  if(tools && !salon && room?.kind!=='among') {
    const styleButton=document.createElement('button');styleButton.className='icon-button';styleButton.dataset.openCosmetics='';
    styleButton.title='مظهر الطابلة';styleButton.setAttribute('aria-label','مظهر الطابلة');styleButton.innerHTML=icon('Palette');tools.append(styleButton);
  }
  const brand = document.querySelector('.brand > svg');
  if (brand) { const logo = document.createElement('img'); logo.src='/images/lama.png'; logo.alt='Lama marocaine'; logo.className='brand-logo'; brand.replaceWith(logo); }
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  if (pageChanged && !reducedMotion) {
    const app = $("#app");
    app.classList.remove("screen-enter");
    void app.offsetWidth;
    app.classList.add("screen-enter");
  }
  const delta = home?.user && previousCoins !== null ? home.user.coins - previousCoins : 0;
  if (delta) pendingCoinDelta += delta;
  const visibleDelta = pendingCoinDelta,
    balance = $(".balance");
  if (visibleDelta && balance && !reducedMotion) {
    pendingCoinDelta = 0;
    balance.classList.add("coin-transaction", visibleDelta > 0 ? "coin-up" : "coin-down");
    const change = document.createElement("span");
    change.className = `coin-delta ${visibleDelta > 0 ? "positive" : "negative"}`;
    change.textContent = `${visibleDelta > 0 ? "+" : ""}${visibleDelta} كوينز`;
    balance.append(change);
    balance.querySelector('game-coin')?.drop?.();
    setTimeout(() => {
      balance.classList.remove("coin-transaction", "coin-up", "coin-down");
      change.remove();
    }, 1100);
  }
  if (visibleDelta && reducedMotion) pendingCoinDelta = 0;
  if (!home?.user) {
    lastCoins = null;
    pendingCoinDelta = 0;
  }
  lastCoins = home?.user?.coins ?? null;
  lastView = JSON.stringify({ home, room, page });
  renderedPage = page;
  if ($("#app > main")) $("#app > main").scrollTop = scroll;
  restoreCards(cardsBefore, pageChanged ? null : pendingEvent);
  restoreBoardPieces(piecesBefore, pageChanged ? null : pendingEvent);
  updateClock();
  updateVoiceUI();
  chatAlerts.watch(
    token && home ? home.user : null,
    page === "table" ? roomId : home?.active,
    endpoint,
  );
  if (pendingEvent && page === "table") animateEvent();
  if (ship) { amongView.mount(room); syncShipChat(); }
  if(chase)runnerMatch.mount(room);
  musicState();
}
function syncShipChat() {
  if (room?.kind !== 'among' || !room.game) return;
  const g = room.game, canText = room.status !== 'playing' || !g.me.alive || g.phase === 'meeting';
  document.querySelector('.among-page')?.classList.toggle('ship-silent', !canText || g.me.left);
  const canVoice = room.status !== 'playing' || (g.me.alive && !g.me.left && g.phase === 'meeting');
  if (!canVoice && voice.stream) voice.leave();
  const mic = document.querySelector('[data-do="start-voice"]');
  if (mic) mic.disabled = !canVoice;
  const chatButton = document.querySelector('[data-do="table-chat"]');
  if (chatButton) chatButton.disabled = !canText || g.me.left;
  const preview = document.querySelector('#table-chat-preview');
  if (preview) preview.hidden = !canText || g.me.left;
  if (!canText && chat.dialog.open) chat.close();
  chatAlerts.watch(home.user, room.id, endpoint);
  if (preview && (!canText || g.me.left)) preview.hidden = true;
}
function updateClock() {
  const el = $("#clock");
  if (el)
    el.textContent =
      room?.deadline && room.status === "playing"
        ? `${Math.max(0, Math.ceil((room.deadline - Date.now() - roomClockOffset) / 1000))} ث`
        : "";
}
async function refresh(force = false) {
  if (!token || refreshing) return;
  refreshing = true;
  try {
    if (force || room?.kind !== 'among' || Date.now() - (refresh.lastHome || 0) > 5000) { home = await api("/home"); refresh.lastHome = Date.now(); }
    if (page === "table" && roomId) {
      const next = await api(`/rooms/${roomId}`);
      if (page !== "table" || roomId !== next.id || (room?.id === next.id && room.version > next.version)) return;
      if (next.version !== room?.version) {
        selected = null;
        pendingCard = null;
        if (room && next.id === room.id) {
          pendingEvent =
            next.events?.filter((e) => e.id > room.version).at(-1) || null;
          if (
            !pendingEvent &&
            next.status === "finished" &&
            room.status === "playing"
          )
            pendingEvent = {
              type: "end",
              result: true,
              winner: next.winner,
              streak: home.user.streak,
              cell: null,
              to: null,
            };
        }
      }
      if (!room || room.id !== next.id || next.version >= room.version) room = next;
      if (
        voice.stream &&
        (room.status === "cancelled" || room.game?.out?.includes(room.seat))
      )
        voice.leave();
    }
    if (force || JSON.stringify({ home, room, page }) !== lastView) {
      if (!document.activeElement?.matches("#app input,#app select") || force)
        render();
    }
  } catch (e) {
    if (force) notify(e.message);
  } finally {
    refreshing = false;
  }
  const status = $(".status");
  if (status) status.textContent = online ? "متاصل" : "كنعاودو نتاصلو…";
}
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    notify(e.message);
  } finally {
    busy = false;
  }
}
function openDialog(content) {
  $("#modal").innerHTML = content;
  $("#modal").showModal();
}
function profileSettings() {
  const user = home.user;
  openDialog(
    `<h2>نخصص الحساب</h2><form id="profile-settings"><label for="display-name">السمية اللي كتبان</label><input id="display-name" name="name" maxlength="24" minlength="2" value="${esc(user.name)}" required><label for="profile-bio">نبذة عليا</label><input id="profile-bio" name="bio" maxlength="80" value="${esc(user.bio || "")}"><fieldset class="avatar-options"><legend>الأفاتار</legend>${[
      ["UserRound", "شخص"],
      ["Crown", "تاج"],
      ["Flame", "شعلة"],
      ["Star", "نجمة"],
      ["Sparkles", "بريق"],
      ["Shield", "درع"],
    ]
      .map(
        ([value, label]) =>
          `<label title="${label}"><input type="radio" name="avatarIcon" value="${value}" ${(user.avatarIcon || "UserRound") === value ? "checked" : ""}><span class="avatar">${portrait({avatarIcon:value})}</span><span class="sr-only">${label}</span></label>`,
      )
      .join(
        "",
      )}</fieldset><fieldset class="avatar-options"><legend>اللون</legend>${[
      ["teal", "فيروزي"],
      ["gold", "ذهبي"],
      ["rose", "وردي"],
      ["sky", "سماوي"],
      ["violet", "بنفسجي"],
      ["mint", "نعناعي"],
    ]
      .map(
        ([value, label]) =>
          `<label title="${label}"><input type="radio" name="avatarColor" value="${value}" ${(user.avatarColor || "teal") === value ? "checked" : ""}><span class="color-swatch avatar-${value}"></span><span class="sr-only">${label}</span></label>`,
      )
      .join(
        "",
      )}</fieldset><div class="actions"><button type="button" class="secondary" data-do="close">نلغي</button><button class="primary">${icon("Save")} نحفظ</button></div></form>`,
  );
  if(user.progression?.owned.includes('avatar-blacian'))$('#profile-settings .actions').insertAdjacentHTML('beforebegin',`<label for="blacian-voice">ضحكة Blacian</label><select id="blacian-voice" name="blacianVoice"><option value="first" ${user.blacianVoice!=='each'?'selected':''}>غير أول رسالة من بعد الدخول</option><option value="each" ${user.blacianVoice==='each'?'selected':''}>مع كل رسالة كنصيفطها</option></select>`);
}
function communityLinks() {
  if (!home) return '';
  const row=(symbol,label,attribute)=>`<button class="menu-row" ${attribute}>${icon(symbol)}<span>${label}</span>${icon('ChevronLeft')}</button>`;
  return `<div class="account-group"><h3>المقتنيات والمحفظة</h3>${row('Gem','المقتنيات والمستوى','data-lounge="collection"')}${row('Store','متجر الجواهر','data-lounge="shop"')}${row('Wallet','المحفظة','data-lounge="wallet"')}</div><div class="account-group"><h3>حسابي والمساعدة</h3>${row('Newspaper','شنو جديد','data-lounge="news"')}${row('Headset','الدعم الخاص','data-do="support"')}${home.user.isAdmin?row('ShieldCheck','الإدارة','data-do="admin"'):''}</div>`;
}
function settings(section='main') {
  openDialog(settingsView(section,{icon,esc,music,sounds,user:home?.user,portrait,endpoint,version:APP_VERSION}));
}
async function enter(id) {
  sortHand = false;
  await voice.leave();
  pendingCard = null;
  roomId = id;
  room = null;
  selected = null;
  page = "table";
  render();
  await refresh(true);
}
async function action(body) {
  if (!room) return;
  await api(`/rooms/${room.id}/action`, { ...body, version: room.version });
  selected = null;
  pendingCard = null;
  await refresh(true);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled || b.dataset.card) return;
  sounds.play("click");
}, true);
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  if (b.hasAttribute('data-trailer')) return playTrailer();
  if(b.dataset.lesson!==undefined&&page==='detail'){
    openDialog(lesson(chosen,Number(b.dataset.lesson)));return;
  }
  run(async () => {
    if (b.dataset.feature !== undefined) {
      const next=Number(b.dataset.feature);
      if (next===featuredGame) return;
      featuredGame=next;
      render();
      document.querySelector('[data-feature="'+next+'"]')?.focus({preventScroll:true});
      return;
    }
    if (b.dataset.category) {
      category=b.dataset.category;
      render();
      document.querySelector('[data-category="'+category+'"]')?.focus({preventScroll:true});
      return;
    }
    if(b.hasAttribute('data-royal-more')){openDialog(`<h2>المزيد فاللمة</h2><button class="menu-row" data-page="chat">${icon('MessagesSquare')}الدردشات الخاصة</button><button class="menu-row" data-page="tables">${icon('Users')}الطابلات</button><button class="menu-row" data-page="profile">${icon('UserRound')}حسابي</button><button class="menu-row" data-do="settings">${icon('Settings')}الإعدادات</button><button class="menu-row" data-do="close">${icon('X')}نسد</button>`);return;}
    if(b.hasAttribute('data-open-cosmetics')){lounge.collectionSlot='deck';lounge.rarity='';await lounge.open('collection');return;}
    if(b.hasAttribute('data-tournaments')){await tournaments.open(b.dataset.tournaments || null);return;}
    if(b.dataset.arcade){await arcade.open(b.dataset.arcade,b.dataset.train);return;}
    if(b.dataset.settingsPage){settings(b.dataset.settingsPage);return;}
    if (b.dataset.avatarIcon) {
      await api("/profile", { avatar: "", avatarIcon: b.dataset.avatarIcon, avatarColor: b.dataset.avatarColor });
      await refresh(true);
      notify("تبدل الأفاتار ديالك");
      return;
    }
    if(b.dataset.avatarItem){await api('/collection',{item:b.dataset.avatarItem});await refresh(true);return;}
    if (b.dataset.profileTab) {
      profileTab = b.dataset.profileTab;
      render();
      return;
    }
    if (b.dataset.page === "chat") {
      $('#modal').close();
      await lounge.open('direct');
      return;
    }
    if(b.dataset.page === 'global'){$('#modal').close();chat.open('global');return;}
    if(b.dataset.lounge){ $('#modal').close(); await lounge.open(b.dataset.lounge);return; }
    if (b.dataset.page) {
      $('#modal').close();
      await voice.leave();
      pendingCard = null;
      page = b.dataset.page;
      roomId = null;
      room = null;
      selected = null;
      render();
      await refresh();
    } else if (b.dataset.game) {
      await voice.leave();
      pendingCard = null;
      chosen = b.dataset.game;
      page = "detail";
      roomId = null;
      room = null;
      render();
      await refresh();
    } else if (b.dataset.room) await enter(b.dataset.room);
    else if (b.dataset.join) {
      const r = await api(`/rooms/${b.dataset.join}/join`, {});
      await enter(r.id);
    } else if (b.dataset.create)
      openDialog(
        `<h2>${title(b.dataset.create)}</h2><form id="create"><input type="hidden" name="kind" value="${b.dataset.create}"><label for="capacity">${b.dataset.create === 'among' ? 'الحد الأقصى للبلايص' : 'شحال من لاعب؟'}</label><select id="capacity" name="capacity">${isPalaceOnline(b.dataset.create) ? `<option value="${palaceOnlineModes[b.dataset.create]}">${palaceOnlineModes[b.dataset.create]} لاعبين · مجاناً</option>` : b.dataset.create === 'hunt' ? [3,2,4,5].map(n=>`<option value="${n}">1 ضد ${n-1} · الكيس ${10*n} كوينز</option>`).join('') : b.dataset.create === 'among' ? Array.from({length:7},(_,i)=>i+4).map(n=>`<option value="${n}" ${n===10?'selected':''}>${n} بلايص</option>`).join('') : `<option value="2">جوج · الكيس 20 كوينز</option>${b.dataset.create === "carta" ? '<option value="3">ثلاثة · الكيس 30 كوينز</option><option value="4">ربعة · الكيس 40 كوينز</option>' : ""}`}</select>${b.dataset.create==='pool'?'<label for="poolRule">قانون الكحلة</label><select id="poolRule" name="poolRule"><option value="direct">ديريكت</option><option value="indirect">أندريكت</option><option value="7-8">7-8</option></select>':''}<label for="visibility">نوع الطابلة</label><select id="visibility" name="visibility"><option value="public">محلولة للكل</option><option value="private">خاصة · بالكود</option></select><div class="actions"><button type="button" class="secondary" data-do="close">نلغي</button><button class="primary">${isPalaceOnline(b.dataset.create)?"نفتح طابلة مجانية":"نفتح بـ10 كوينز"}</button></div></form>`,
      );
    else if (b.dataset.cell !== undefined)
      await action({ type: "play", cell: Number(b.dataset.cell) });
    else if (b.hasAttribute('data-parch-roll')) await action({type:'roll'});
    else if (b.dataset.parchToken !== undefined) await action({type:'token',token:Number(b.dataset.parchToken)});
    else if (b.dataset.chessSquare) {
      const to=b.dataset.chessSquare;
      const move=room.game.legalMoves.find(m=>m.from===selected&&m.to===to);
      if(move?.promotion){
        chessPromotion={room:room.id,version:room.version,from:move.from,to};
        render();
      } else if(move) await action({type:'play',from:move.from,to});
      else {selected=to;chessPromotion=null;render();}
    } else if(b.dataset.chessPromote) {
      const move=chessPromotion;
      if(move?.room===room?.id&&move.version===room.version) {
        chessPromotion=null;
        await action({type:'play',from:move.from,to:move.to,promotion:b.dataset.chessPromote});
      }
    }
    else if (b.dataset.square !== undefined) {
      const to = Number(b.dataset.square);
      if (room.game.legalMoves.some((m) => m.from === selected && m.to === to))
        await action({ type: "play", from: selected, to });
      else {
        selected = to;
        render();
      }
    } else if (b.dataset.card) {
      pendingCard = b.dataset.card;
      await playSelected();
      render();
    } else if (b.dataset.suit) {
      $("#modal").close();
      await action({
        type: "play",
        card: b.dataset.choice,
        suit: b.dataset.suit,
      });
    } else
      switch (b.dataset.do) {
        case 'radio-next': music.next(); $('#radio-track').value=music.track; break;
        case 'radio-default': await api('/radio',{track:music.track}); notify('تسجلات موسيقى اللعب'); break;
        case 'runner-radio-default': {const track=$('#runner-radio-track').value;await api('/runner-radio',{track});home.user.runnerTrack=track;notify('تسجلات موسيقى الجري');break;}
        case 'medina-animations-save': {
          const medinaAnimations=Object.fromEntries([...document.querySelectorAll('[data-medina-animation]')].map(select=>[select.dataset.medinaAnimation,select.value]));
          const saved=await api('/game-settings',{medinaAnimations});
          home.user.medinaAnimations=saved.medinaAnimations;
          notify('تسجلات حركات عدّاء السكة');
          break;
        }
        case 'among-start':
          await action({type:'start'});
          break;
        case 'notifications': chatAlerts.openNotifications(); break;
        case 'toggle-music':
          music.setEnabled(!music.enabled); render();
          break;
        case 'support':
          $('#modal').close(); await community.support();
          break;
        case 'admin':
          $('#modal').close(); await community.admin();
          break;
        case "confirm-card":
          await playSelected();
          break;
        case "cancel-card":
          pendingCard = null;
          render();
          break;
        case "quick-chat": {
          const open=b.getAttribute('aria-expanded')==='true';
          if(open)chatAlerts.quickRecorder?.cancel();
          b.setAttribute('aria-expanded',String(!open));
          if(!open)$('#table-chat-preview input')?.focus();
          break;
        }
        case "card-sort":
          sortHand=!sortHand;
          render();
          break;
        case "card-rules":
          openDialog(`<h2>${title(room.kind)}</h2>${lessons[room.kind].map(line=>`<p>${line}</p>`).join('')}
            <p>${room.kind==='ronda'?'شدّ أكبر عدد من الوراق. اللول اللي يوصل لـ41 نقطة كيربح.':'2 كتزيد جوج للسحبة، 7 كتبدّل النوع، و1 كتوقف النوبة إلا ما ردّيتيش بـ1.'}</p>
            <button class="menu-row" data-page="global">${icon('Globe')} الدردشة العامة</button>
            <button class="primary full" data-do="close">نرجع للطبلة</button>`);
          break;
        case "card-video":
          await chat.call.open(room.id);
          break;
        case "table-chat":
          chat.open(room.id);
          break;
        case "start-voice":
          chat.call.close();
          await voice.join(room.id, home.user.id);
          break;
        case "mute-mic":
          voice.toggleMute();
          break;
        case "stop-voice":
          await voice.leave();
          break;
        case "hear-voice":
          voice.resumeAudio();
          break;
        case "toggle-sound":
          sounds.setEnabled(!sounds.enabled);
          render();
          break;
        case "choose-photo":
          $("#profile-photo")?.click();
          break;
        case "remove-photo":
          await api("/profile", { avatar: "" });
          await refresh(true);
          break;
        case "edit-profile":
          profileSettings();
          break;
        case "refresh-tables":
          await refresh(true);
          break;
        case "update-app":
          try {
            await showUpdate(endpoint, openDialog, icon, esc);
          } catch (error) {
            openDialog(
              `<h2>تحديث التطبيق</h2><p role="alert">${esc(error.message)}</p><button class="secondary" data-do="update-app">نعاود نجرب</button><button class="text-button" data-do="close">نسد</button>`,
            );
          }
          break;
        case "reload-app":
          await voice.leave();
          chat.close();
          location.replace(location.pathname + "?updated=" + Date.now());
          break;
        case "settings":
          settings();
          $('#modal').insertAdjacentHTML('beforeend', communityLinks());
          break;
        case "close":
          $("#modal").close();
          break;
        case "auth-switch":
          authMode = authMode === "register" ? "login" : "register";
          render();
          break;
        case "copy":
          try {
            await navigator.clipboard.writeText(room.id);
            notify("تنسخ الكود");
          } catch {
            notify(`كود الطابلة: ${room.id}`);
          }
          break;
        case "draw":
          await action({ type: "draw" });
          break;
        case "leave":
          openDialog(
            `<h2>${room.status === "waiting" ? "تخرج من الطابلة؟" : "تنسحب من الجولة؟"}</h2><p>${room.free || room.status === "waiting" ? "ما غادي ينقصو ليك حتى كوينز." : "غادي تخسر 10 كوينز ديال الدخول."}</p><div class="actions"><button class="secondary" data-do="close">نبقى</button><button class="danger secondary" data-do="confirm-leave">نخرج</button></div>`,
          );
          break;
        case "confirm-leave":
          await voice.leave();
          chat.close();
          $("#modal").close();
          await action({ type: "leave" });
          page = "home";
          roomId = null;
          room = null;
          await refresh(true);
          break;
        case "logout":
          chat.call.close();
          await voice.leave();
          chat.close();
          community.close();
          sounds.stop();
          await api("/logout", {});
          localStorage.removeItem(`game11-token:${endpoint}`);
          token = "";
          home = null;
          room = null;
          roomId = null;
          page = "home";
          render();
          break;
      }
  });
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
  run(async () => {
    const data = Object.fromEntries(new FormData(form));
    if (form.id === "auth") {
      const button = form.querySelector("button.primary");
      button.disabled = true;
      try {
        const result = await api(
          authMode === "register" ? "/register" : "/login",
          data,
        );
        token = result.token;
        localStorage.setItem(`game11-token:${endpoint}`, token);
        page = "home";
        await refresh(true);
      } catch (err) {
        $("#auth-error").textContent = err.message;
      } finally {
        button.disabled = false;
      }
    } else if (form.id === "profile-settings") {
      await api("/profile", data);
      $("#modal").close();
      await refresh(true);
    } else if (form.id === "settings") {
      const url = new URL(data.server);
      if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.pathname !== "/" ||
        url.search ||
        url.hash
      )
        throw Error("دخل عنوان HTTP(S) بلا مسار");
      if (
        url.protocol === "http:" &&
        !/^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
          url.hostname,
        )
      )
        throw Error("السيرفر العمومي خاصو HTTPS");
      await voice.leave();
      chat.close();
      endpoint = url.origin;
      localStorage.setItem("game11-server", endpoint);
      token = localStorage.getItem(`game11-token:${endpoint}`) || "";
      home = null;
      room = null;
      roomId = null;
      page = "home";
      $("#modal").close();
      render();
      await refresh(true);
    } else if (form.id === "create") {
      const result = await api("/rooms", {
        kind: data.kind, poolRule:data.poolRule,
        capacity: Number(data.capacity),
        private: data.visibility === "private",
      });
      $("#modal").close();
      await enter(result.id);
    } else if (form.id === "join") {
      const result = await api(`/rooms/${data.code}/join`, {});
      await enter(result.id);
    }
  });
});
document.addEventListener("change", async (e) => {
  if(['runner-character','runner-character-setting'].includes(e.target.id))await run(async()=>{await api('/runner-character',{character:e.target.value});await refresh(true);});
  if (e.target.id === 'card-skin') {
    const value=e.target.value;
    run(async()=>{await api('/collection',{item:'deck-'+value});setCardSkin(value);await refresh(true);});
  }
  if(e.target.id === 'quiet-effects'){document.body.classList.toggle('quiet-effects',e.target.checked);localStorage.setItem('game11-quiet-effects',String(e.target.checked));}
  if (e.target.id === 'among-capacity') await run(() => action({type:'capacity', capacity:Number(e.target.value)}));
  if (e.target.id === 'music-toggle') music.setEnabled(e.target.checked);
  if(e.target.id==='practice-bots')try{await api('/game-settings',{practiceBots:e.target.checked});home.user.practiceBots=e.target.checked;notify('تسجلات إعدادات التدريب');}catch(error){e.target.checked=home.user.practiceBots!==false;notify(error.message);}
  if(e.target.id==='games-maintenance'){
    const toggle=e.target, enabled=toggle.checked;
    toggle.disabled=true;
    try{
      await api('/game-settings',{gamesMaintenance:enabled});
      if(home?.user)home.user.gamesMaintenance=enabled;
      notify(enabled?'تسدّو الألعاب للصيانة':'تحلّو الألعاب');
    }catch(error){toggle.checked=!enabled;notify(error.message);}
    finally{toggle.disabled=false;}
  }
  if (e.target.id === 'radio-track') music.select(e.target.value);
  if (e.target.id === 'auto-update') localStorage.setItem('game11-auto-update',e.target.checked?'on':'off');
  if (['chat-notifications','notification-preview','phone-notifications'].includes(e.target.id)) {
    localStorage.setItem(`game11-${e.target.id}`,e.target.checked?'on':'off');
    if(e.target.id==='phone-notifications' && e.target.checked)window.Game11Native?.requestNotifications?.();
  }
  if (e.target.id === "sound-toggle") sounds.setEnabled(e.target.checked);
  if (e.target.id === "profile-photo" && e.target.files?.length)
    await run(async () => {
      const avatar = await preparePhoto(e.target.files[0]);
      await api("/profile", { avatar });
      await refresh(true);
      notify("تبدلات الصورة ديالك");
    });
});
document.addEventListener("input", (e) => {
  if (e.target.id === 'music-volume') music.setVolume(e.target.value);
  if (e.target.id === "sound-volume") sounds.setVolume(e.target.value);
});
addEventListener("game11-native-pause", () => voice.leave());
window.game11Back = () => {
  const dialog = document.activeElement?.closest('dialog[open]') || [...document.querySelectorAll('dialog[open]')].at(-1);
  if (dialog) {
    const settingsPage=dialog.querySelector('[data-settings-root]')?.dataset.settingsRoot;
    if(dialog.game11Back)dialog.game11Back();
    else if(settingsPage && settingsPage!=='main')settings('main');
    else dialog.close();
    return true;
  }
  const billiards=poolWindow();
  if(billiards){
    billiards.postMessage({type:'pool-back'},location.origin);
    return true;
  }
  if (page !== 'home') {
    const previous = pageTrail.pop();
    page = previous && (previous !== 'table' || room) ? previous : 'home';
    navigatingBack = true;
    render();
    return true;
  }
  return false;
};
$("#toast").hidden = true;
render();
refresh(true);
setInterval(() => {
  if(gameFocus.exclusive&&!roomId){
    // Retain account updates, chat notifications and server-side maintenance.
    if(!busy&&!document.hidden&&Date.now()-(gameFocus.lastSync||0)>5000){
      gameFocus.lastSync=Date.now();refresh();
    }
    return;
  }
  // The iframe bridge already polls the same room every 150 ms during play.
  if (!busy && !document.hidden && !(runnerMatch.id && runnerMatch.id===roomId && room?.status==='playing')) refresh();
  updateClock();
  if (page === 'table' && room?.kind === 'among') syncShipChat();
  musicState();
}, 650);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
