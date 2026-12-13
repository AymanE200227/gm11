import { randomUUID } from 'node:crypto';

export const giftCatalog = [
  {id:'spark', name:'نجمة اللمة', price:10, icon:'Sparkles'},
  {id:'crown', name:'تاج الصحاب', price:25, icon:'Crown'},
  {id:'royal', name:'هدية ملكية', price:50, icon:'Gem'},
];
export function socialMetrics(user, viewer) {
  return {likes:(user.likedBy || []).length, liked:!!user.likedBy?.includes(viewer), giftsReceived:user.giftCount || 0};
}
export function addActivity(user, entry) {
  user.activity = [...(user.activity || []).filter(e=>e.id!==entry.id), entry].slice(-200);
}
export function engagementRoute(store, id, path, method, body, progression) {
  if (path === '/api/gifts' && method === 'GET') return {items:giftCatalog, gems:progression(store.state.users[id],store.isAdmin(id)).gems};
  if (method !== 'POST' || !['/api/profiles/like','/api/gifts'].includes(path)) return;
  return store.commit(() => {
    const me=store.state.users[id], peer=typeof body.user==='string' && Object.hasOwn(store.state.users,body.user) ? store.state.users[body.user] : null;
    if (!peer || peer.id===id || store.restricted(id,'ban') || store.restricted(peer.id,'ban') || me.blocked?.includes(peer.id) || peer.blocked?.includes(id)) throw Error('هاد اللاعب ما متوفرش');
    store.canChat(id);
    if (path === '/api/profiles/like') {
      if (typeof body.liked !== 'boolean') throw Error('اختيار ما صالحش');
      const previous=peer.likedBy || [];
      peer.likedBy=previous.filter(u=>u!==id);
      if(body.liked) {
        peer.likedBy.push(id);
        if(!previous.includes(id))addActivity(peer,{id:`like:${id}`,kind:'likes',at:Date.now(),actor:id,title:'إعجاب جديد',text:`${me.name} عجبو البروفايل ديالك`});
      }
      return socialMetrics(peer,id);
    }
    const gift=giftCatalog.find(g=>g.id===body.gift);
    if (!gift || typeof body.requestId!=='string' || !/^[a-f0-9-]{36}$/.test(body.requestId)) throw Error('هدية ما صالحةش');
    const prior=(me.sentGifts || []).find(g=>g.requestId===body.requestId);
    if(prior) {
      if(prior.to!==peer.id || prior.gift!==gift.id)throw Error('الطلب تبدل، عاود المحاولة');
      return {ok:true,duplicate:true,gems:progression(me,store.isAdmin(id)).gems};
    }
    if(progression(me,store.isAdmin(id)).gems<gift.price)throw Error('الجواهر ما كافياش');
    if((me.sentGifts || []).filter(g=>g.at>Date.now()-86400000).length>=50)throw Error('وصلتي لحد هدايا اليوم');
    me.gemsSpent=(me.gemsSpent || 0)+gift.price;
    const receipt={id:randomUUID(),requestId:body.requestId,to:peer.id,gift:gift.id,price:gift.price,at:Date.now()};
    me.sentGifts=[...(me.sentGifts || []),receipt];
    peer.giftCount=(peer.giftCount || 0)+1;
    addActivity(peer,{id:receipt.id,kind:'gifts',actor:id,at:receipt.at,title:gift.name,text:`هدية من ${me.name}`,icon:gift.icon});
    addActivity(me,{id:receipt.id,kind:'gifts',actor:peer.id,at:receipt.at,title:'صيفطتي هدية',text:`${gift.name} لـ ${peer.name} · ${gift.price} جوهرة`,icon:gift.icon});
    return {ok:true,gems:progression(me,store.isAdmin(id)).gems};
  });
}
