import { randomUUID } from "node:crypto";
import { badgeFor } from './badges.js';
import { engagementRoute, socialMetrics, addActivity } from './engagement.js';
import { gemShopRoute, appendGemLedger } from './gem-shop.js';
import { relationship, relationshipRoute } from './relationships.js';
import {groupList} from './groups.js';
import {validRunnerCharacter} from '../web/runner-character-catalog.js';

export const collectibles = [
  {id:'deck-classic',slot:'deck',name:'الكارطة الأصلية',level:1,rarity:'common',preview:'/cards/s_oros_12.png'},
  {id:'deck-antique',slot:'deck',name:'التراث المغربي',level:1,rarity:'rare',preview:'/cards/antique/atlas.png'},
  {id:'deck-emerald',slot:'deck',name:'نقش الزمرد',level:1,rarity:'rare',preview:'/images/card-back-emerald-v2.png'},
  {id:'deck-royal',slot:'deck',name:'الحافة الملكية',price:25,rarity:'legendary',preview:'/images/card-back-emerald-v2.png'},
  {id:'table-heritage',slot:'table',name:'الطابلة التراثية',level:1,rarity:'common',preview:'/images/emerald-frame.png'},
  {id:'table-emerald',slot:'table',name:'بساط الزمرد',level:1,rarity:'rare',preview:'/images/table-felt-v2.png'},
  {id:'table-amethyst',slot:'table',name:'بساط الجمشت',price:30,rarity:'epic',preview:'/images/table-amethyst.png'},
  { id: 'avatar-blacian', slot: 'portrait', name: 'Blacian', giftOnly: true, rarity: 'legendary' },
  { id: 'frame-blacian', slot: 'frame', name: 'إطار الجوكر', giftOnly: true, rarity: 'legendary' },
  { id: 'frame-emerald-gem', slot: 'frame', name: 'تاج الجواهر', price: 50, rarity: 'epic' },
  { id: 'avatar-silver-gem', slot: 'portrait', name: 'رحالة اللمة', price: 35, rarity: 'rare' },
  { id: 'frame-jade', slot: 'frame', name: 'إطار الزمرد', level: 2, rarity: 'uncommon' },
  { id: 'frame-sapphire', slot: 'frame', name: 'إطار الياقوت الأزرق', level: 3, rarity: 'rare' },
  { id: 'frame-ruby', slot: 'frame', name: 'إطار الياقوت الأحمر', level: 6, rarity: 'epic' },
  { id: 'frame-vip', slot: 'frame', name: 'تاج VIP', level: 10, rarity: 'legendary' },
  {
    id: "title-player",
    slot: "title",
    name: "ولد اللمة",
    level: 1,
    rarity: "common",
  },
  {
    id: "avatar-fez",
    slot: "portrait",
    name: "فارس اللمة",
    level: 2,
    rarity: "uncommon",
  },
  {
    id: "title-strategist",
    slot: "title",
    name: "المعلم",
    level: 3,
    rarity: "rare",
  },
  {
    id: "frame-fire",
    slot: "frame",
    name: "تاج الشعلة",
    level: 4,
    rarity: "epic",
  },
  {
    id: "message-fire",
    slot: "message",
    name: "هضرة شاعلة",
    level: 5,
    rarity: "legendary",
  },
];
export function progress(user, admin = false) {
  const xp = Math.max(0, (user.wins || 0) * 30 + (user.losses || 0) * 10 + (user.blacianBoost ? 1000 : 0));
  const level = Math.floor(xp / 100) + 1;
  const owned = collectibles
    .filter((item) => item.giftOnly ? user.gifts?.includes(item.id) : admin || user.purchased?.includes(item.id) || level >= item.level)
    .map((item) => item.id);
  const equipped = Object.fromEntries(
    Object.entries(user.equipped || {}).filter(
      ([slot, id]) =>
        owned.includes(id) &&
        collectibles.some((c) => c.id === id && c.slot === slot),
    ),
  );
  const gems = Math.max(0, (user.wins || 0) * 5 + (user.gemCredits || 0) - (user.gemsSpent || 0));
  return { xp, level, gems, next: level * 100, owned, equipped, ...(equipped.portrait === 'avatar-blacian' ? {effectKey:user.loginEffect} : {}) };
}
export function recordWalletChanges(old, state) {
  for (const [id, user] of Object.entries(state.users)) {
    const before = old.users[id];
    if (before) {
      const previous=progress(before).owned;
      const unlocked=progress(user).owned;
      for(const item of collectibles.filter(c=>unlocked.includes(c.id) && !previous.includes(c.id))) {
        addActivity(user,{id:`unlock:${item.id}`,kind:'collection',at:Date.now(),title:'مقتنى جديد',text:item.name,icon:item.slot==='frame'?'Crown':item.slot==='portrait'?'UserRound':'Sparkles'});
      }
    }
    if (!before || before.coins !== user.coins) {
      const entries = user.wallet || [];
      if (before && !entries.length)
        entries.push({
          id: randomUUID(),
          at: Date.now(),
          amount: before.coins,
          balance: before.coins,
          type: "opening",
        });
      const settled =
        before &&
        user.history?.[0] !== before.history?.[0] &&
        user.history?.[0]?.at !== before.history?.[0]?.at;
      entries.push({
        id: randomUUID(),
        at: Date.now(),
        amount: user.coins - (before?.coins || 0),
        balance: user.coins,
        type: !before
          ? "welcome"
          : user.lastCoinPayment !== before.lastCoinPayment ? 'coin-payment'
            : user.adminCredits?.coins !== before.adminCredits?.coins && user.adminCredits?.coins
              ? 'admin-credit'
            : user.gemPurchases?.length !== before.gemPurchases?.length && user.gemPurchases?.length
              ? 'gem-exchange'
            : settled
            ? "game-result"
            : Object.values(state.rooms).some(
                  (r) =>
                    r.status === "playing" &&
                    old.rooms[r.id]?.status === "waiting" &&
                    r.players.includes(id),
                )
              ? "game-entry"
              : "adjustment",
      });
      user.wallet = entries;
    }
  }
}
export function extrasRoute(store, id, path, method, body) {
  const user = store.state.users[id];
  const shop=gemShopRoute(store,id,path,method,body,progress);
  if(shop!==undefined)return shop;
  const engagement=engagementRoute(store,id,path,method,body,progress);
  if(engagement!==undefined)return engagement;
  if(path==='/api/runner-character' && method==='POST')return store.commit(()=>{
    if(!validRunnerCharacter(body.character))throw Error('Unknown runner character');
    store.state.users[id].runnerCharacter=body.character;return {ok:true};
  });
  if(path==='/api/cosmetic-settings' && method==='POST')return store.commit(()=>{
    if(!['auto','low','high'].includes(body.quality) || !['soft','foil'].includes(body.finish) || typeof body.motion!=='boolean')throw Error('إعدادات المظهر ما صالحاش');
    store.state.users[id].cosmeticSettings={quality:body.quality,finish:body.finish,motion:body.motion};
    return {ok:true};
  });
  if (path === '/api/collection/buy' && method === 'POST') return store.commit(() => {
    const current = store.state.users[id], item = collectibles.find(c => c.id === body.item);
    const p = progress(current, store.isAdmin(id));
    if (!item?.price || item.giftOnly || p.owned.includes(item.id) || p.gems < item.price) throw Error('الجواهر ما كافياش ولا القطعة ما متوفراش');
    current.gemsSpent = (current.gemsSpent || 0) + item.price;
    current.purchased = [...(current.purchased || []), item.id];
    appendGemLedger(current,{id:randomUUID(),at:Date.now(),type:'collectible',name:item.name,amount:-item.price,balance:progress(current).gems});
    return { ok: true };
  });
  const discoverable = u => !store.restricted(u.id,'ban') && !user.blocked?.includes(u.id) && !u.blocked?.includes(id);
  const profile = u => ({...socialMetrics(u,id),relationship:relationship(user,u.id),canInvite:!!(store.active(id)?.status==='waiting' && !store.active(u.id)),online:(store.presence?.get(u.id)||0)>Date.now(),id:u.id,name:u.name,bio:u.bio || '',avatar:u.avatar || '',badge:badgeFor(u),avatarColor:u.avatarColor,avatarIcon:u.avatarIcon,wins:u.wins,losses:u.losses,points:u.points,progression:progress(u,store.isAdmin(u.id))});
  const friends=relationshipRoute(store,id,path,method,body,profile);
  if(friends!==undefined)return friends;
  const profileId=path.match(/^\/api\/profiles\/([a-z0-9_-]{3,20})$/)?.[1];
  if(profileId && method==='GET') {
    const peer=Object.hasOwn(store.state.users,profileId)?store.state.users[profileId]:null;
    if(!peer || !discoverable(peer))throw Error('هاد اللاعب ما متوفرش');
    return {profile:profile(peer)};
  }
  if(path === '/api/profiles/search' && method === 'POST') {
    const query=typeof body.query==='string'?body.query.trim().toLowerCase():'';
    if(query.length<2 || query.length>24)throw Error('كتب بين 2 و24 حرف');
    return {profiles:Object.values(store.state.users).filter(u=>discoverable(u) && (u.id.includes(query) || u.name.toLowerCase().includes(query))).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,20).map(profile)};
  }
  if(path === '/api/rankings' && method === 'GET') return {profiles:Object.values(store.state.users).filter(u=>discoverable(u) && (u.wins || u.losses)).sort((a,b)=>b.points-a.points || b.wins-a.wins || a.id.localeCompare(b.id)).slice(0,50).map((u,index)=>({...profile(u),rank:index+1}))};
  if(path === '/api/direct-status' && method === 'GET') {
    const {conversations}=extrasRoute(store,id,'/api/direct','GET',{});
    const all=[...conversations,...groupList(store,id)];
    const newest=all.filter(c=>c.unread).sort((a,b)=>b.last-a.last)[0];
    const activity=(user.activity || []).filter(e=>e.at>(user.activityReadAt || 0) && (!e.expires || e.expires>Date.now()) && (!e.actor || discoverable(store.state.users[e.actor] || {id:e.actor})));
    return {unread:all.reduce((n,c)=>n+c.unread,0),latest:newest?.last || 0,scope:newest?.id || null,preview:newest?{title:newest.name,text:newest.preview}:null,activityUnread:activity.length,activityLatest:Math.max(0,...activity.map(e=>e.at))};
  }
  if(path==='/api/news/read' && method==='POST')return store.commit(()=>{
    if(!Number.isFinite(body.at) || body.at<0)throw Error('وقت ما صالحش');
    store.state.users[id].activityReadAt=Math.max(user.activityReadAt || 0,Math.min(body.at,Date.now()));return {ok:true};
  });
  if (path === "/api/collection" && method === "GET")
    return {
      ...progress(user, store.isAdmin(id)),
      items: collectibles,
      admin: store.isAdmin(id),
      badge: user.badgeOverride || "auto",
      cosmeticSettings:user.cosmeticSettings || {quality:'auto',finish:'soft',motion:true},
    };
  if (path === "/api/collection" && method === "POST")
    return store.commit(() => {
      const item = collectibles.find((c) => c.id === body.item);
      if (!item || !progress(user, store.isAdmin(id)).owned.includes(item.id))
        throw Error("هاد القطعة مازال مقفولة");
      const current = store.state.users[id];
      current.equipped ||= {};
      if (body.remove === true) delete current.equipped[item.slot];
      else current.equipped[item.slot] = item.id;
      return { ok: true };
    });
  if (path === "/api/admin/self-style" && method === "POST")
    return store.commit(() => {
      if (!store.isAdmin(id)) throw Error("ما عندكش الصلاحية");
      if (!["auto", "none", "gold", "silver"].includes(body.badge))
        throw Error("إطار ما صالحش");
      if (body.badge === "auto") delete store.state.users[id].badgeOverride;
      else store.state.users[id].badgeOverride = body.badge;
      // An explicit frame choice replaces the visible frame, not its ownership.
      if(store.state.users[id].equipped)delete store.state.users[id].equipped.frame;
      store.state.audit = [
        ...(store.state.audit || []),
        {
          id: randomUUID(),
          actor: id,
          action: "self-style",
          target: id,
          reason: body.badge,
          at: Date.now(),
        },
      ].slice(-500);
      return { ok: true };
    });
  if (path === "/api/wallet" && method === "GET")
    return {
      balance: user.coins,
      gems:progress(user,store.isAdmin(id)).gems,
      gemLedger:(user.gemLedger || []).slice(-100).reverse(),
      gifts:(user.sentGifts || []).slice(-50).reverse(),
      entries: (user.wallet || []).slice(-200).reverse(),
      purchases: false,
      withdrawals: false,
      currency: "virtual",
      legacy: !user.wallet?.length,
    };
  if (["/api/purchases", "/api/withdrawals"].includes(path))
    throw Error(
      "الشراء والسحب ما متوفرينش. الكوينز ديال اللعب ماشي فلوس قابلة للسحب.",
    );
  if (path === "/api/news" && method === "GET")
    return {
      items: [
        {id:'graphics-59',kind:'news',date:'2026-10-24',title:'لمة جديدة وأركيد',text:'رسومات جديدة للألعاب، لوبي مرتب، صور بروفايل أوضح ومظهر موحد للدردشة والمتجر. Gladihoppers وSubway Runner فالأركيد، بلعب فردي بلا رهان. نسخة Android كتجهز موارد الألعاب قبل الدخول، وكتستعمل الملفات المحفوظة فالتحديث.'},
        {id:'tournaments-58',kind:'news',date:'2026-10-24',title:'بطولات الإقصاء',text:'بطولات الرونضة، هز جوج، الضامة وإكس أو من 4 حتى 32 لاعب. مسار كامل بالعرض فالتطبيق، تكبير وتصغير، ومباريات حقيقية بموافقة اللاعبين على 10 كوينز لكل جولة. الإدارة كتفتح التسجيل وكتبدا البطولة ملي تكمل.'},
        {id:'design-57',kind:'news',date:'2026-10-23',title:'حساب ودردشة أوضح',text:'بروفايل منظم وأفاتارات بأسماء وعلامة الاختيار. إعدادات مقسمة، رجوع للصفحة السابقة، وإعادة المحاولة ملي يتقطع الاتصال. مكالمة الفيديو كتبين حالة الكاميرا والأذونات، مع أزرار واضحة للميكرو والخروج.'},
        {id:'social-56',date:'2026-10-23',title:'لمة جديدة مع الصحاب',text:'Blacian بإطار مستقل، متجر الجواهر، هدايا حتى 100 جوهرة فالنهار، طلبات الصداقة ودعوات اللعب. مجموعات خاصة، فيديو الدردشة، وراديو بأربع موسيقات. تحديثات تلقائية بالإشعار واختيار إظهار كلمة السر.'},
        ...(user.activity || []).filter(e=>!e.actor || discoverable(store.state.users[e.actor] || {id:e.actor})).slice().reverse().map(e=>({...e,date:new Date(e.at).toISOString().slice(0,10)})),
        {id:'social-55',kind:'news',date:'2026-10-22',title:'لمة جديدة وهدايا بين الصحاب',text:'إعجابات للبروفايل، هدايا بالجواهر، جديدك الشخصي، وتصميم أوضح للدردشة والمقتنيات.'},
        {id:'cards-53',date:'2026-10-20',title:'كارطات التراث وكوينز متحركة',text:'تصميم جديد ديال 40 كارطة. تقدر ترجع للتصميم السابق من الإعدادات. كوينز كتدور وكتنزل، وطابلة جديدة بهضرة ورسائل صوتية.'},
        {id:'chat-52',date:'2026-10-17',title:'هضرة أوضح ولعب أسهل',text:'العامة كتفتح مباشرة. إشعارات، حالة الاتصال، قراءة الرسائل الخاصة، حذف رسائلك وستيكرات اللمة. إطار VIP وإطارات المستويات، وإصلاح المختبر.'},
        {id:'navigation-51',date:'2026-10-17',title:'تنقل جديد فاللمة',text:'اللوبي، الطابلات، الخاصة، حسابي والعامة. قلب على اللعابة فالخاصة وشوف الترتيب فالعامة.'},
        {
          id: "community-50",
          date: "2026-10-16",
          title: "جديد اللمة",
          text: "دردشة خاصة، مستويات XP ومقتنيات كتتحل مع اللعب، وسجل الكوينز.",
        },
        {
          id: "premium-49",
          date: "2026-10-16",
          title: "حلة مغربية جديدة",
          text: "بروفايل جديد، أفاتارات وإطارات ذهبية وفضية، ودردشة بألوان اللمة.",
        },
      ],
    };
  if (path === "/api/direct" && method === "GET")
    return {
      conversations: Object.values(store.state.direct || {})
        .filter((r) => r.players.includes(id))
        .map((r) => {
          const peer = r.players.find((p) => p !== id),
            u = store.state.users[peer];
          const blocked =
              user.blocked?.includes(peer) || u.blocked?.includes(id),
            last = r.chat?.at(-1);
          return {
            id: r.id,
            peer,
            name: u.name,
            avatar: u.avatar || "",
            badge: badgeFor(u),
            avatarColor: u.avatarColor,
            avatarIcon: u.avatarIcon,
            progression: progress(u, store.isAdmin(peer)),
            blocked: !!blocked,
            online: !blocked && (store.presence?.get(peer) || 0) > Date.now(),
            receipt: !blocked && last?.user===id ? ((r.read?.[peer] || 0)>=(last.seq || 0)?'read':'sent') : null,
            preview: blocked
              ? "محادثة مكتومة"
              : last?.audio
                ? "رسالة صوتية"
                : last?.text || "",
            unread: blocked
              ? 0
              : (r.chat || []).filter(
                  (m) => !m.deleted && m.user !== id && m.seq > (r.read?.[id] || 0),
                ).length,
            last: last?.at || r.created,
          };
        })
        .sort((a, b) => b.last - a.last),
    };
  if (path === "/api/direct" && method === "POST")
    return store.commit(() => {
      store.canChat(id);
      const peer =
        typeof body.user === "string" ? body.user.trim().toLowerCase() : "";
      if (
        !Object.hasOwn(store.state.users, peer) ||
        peer === id ||
        store.restricted(peer, "ban") ||
        user.blocked?.includes(peer) ||
        store.state.users[peer].blocked?.includes(id)
      )
        throw Error("ما قدرناش نفتحو هاد المحادثة");
      const rooms = (store.state.direct ||= {});
      const existing = Object.values(rooms).find(
        (r) => r.players.includes(id) && r.players.includes(peer),
      );
      if (existing) return { id: existing.id };
      if (
        [id, peer].some(
          (p) =>
            Object.values(rooms).filter((r) => r.players.includes(p)).length >=
            100,
        )
      )
        throw Error("وصلتي لحد المحادثات");
      const key = "dm-" + randomUUID();
      rooms[key] = {
        id: key,
        players: [id, peer],
        created: Date.now(),
        chat: [],
      };
      return { id: key };
    });
}
