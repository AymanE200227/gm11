import { randomUUID } from 'node:crypto';
import { addActivity } from './engagement.js';

export const gemPacks = [
  {id:'g10',gems:10,coins:25}, {id:'g20',gems:20,coins:40},
  {id:'g50',gems:50,coins:75}, {id:'g100',gems:100,coins:160},
];
const day=86400000;
export function gemAllowance(user, at=Date.now()) {
  return 100-(user.gemTransfers || []).filter(t=>t.at>at-day).reduce((n,t)=>n+t.amount,0);
}
export function appendGemLedger(user, entry) {
  user.gemLedger=[...(user.gemLedger || []),entry].slice(-500);
}
export function gemShopRoute(store,id,path,method,body,progress) {
  if(!['/api/gem-shop','/api/gems/transfer'].includes(path))return;
  const current=store.state.users[id];
  if(method==='GET')return {packs:gemPacks,coins:current.coins,gems:progress(current).gems,remaining:gemAllowance(current),ledger:(current.gemLedger || []).slice(-100).reverse()};
  if(method!=='POST')throw Error('طلب ما صالحش');
  return store.commit(()=>{
    const me=store.state.users[id], at=Date.now();
    if(store.restricted(id,'ban'))throw Error('هاد الحساب محظور');
    if(typeof body.requestId!=='string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(body.requestId))throw Error('عاود فتح الطلب');
    const transfer=path==='/api/gems/transfer';
    const records=transfer ? me.gemTransfers || [] : me.gemPurchases || [];
    const prior=records.find(r=>r.requestId===body.requestId);
    if(prior) {
      if(transfer ? prior.to!==body.user || prior.amount!==body.amount : prior.pack!==body.pack)throw Error('الطلب تبدل');
      return {ok:true,duplicate:true,gems:progress(me).gems,coins:me.coins};
    }
    const entry={id:randomUUID(),requestId:body.requestId,at};
    if(!transfer) {
      const pack=gemPacks.find(p=>p.id===body.pack);
      if(!pack || me.coins<pack.coins)throw Error('الكوينز ما كافياش ولا الباقة ما صالحةش');
      if(records.filter(r=>r.at>at-day).length>=100)throw Error('وصلتي لحد شراء الباقات اليوم');
      me.coins-=pack.coins;me.gemCredits=(me.gemCredits || 0)+pack.gems;
      me.gemPurchases=[...records,{...entry,pack:pack.id,gems:pack.gems,coins:pack.coins}];
      appendGemLedger(me,{...entry,type:'exchange',amount:pack.gems,coins:-pack.coins,balance:progress(me).gems});
    } else {
      store.canChat(id);
      const peer=typeof body.user==='string' && Object.hasOwn(store.state.users,body.user) ? store.state.users[body.user] : null;
      if(!peer || peer.id===id || store.restricted(peer.id,'ban') || me.blocked?.includes(peer.id) || peer.blocked?.includes(id))throw Error('هاد اللاعب ما متوفرش');
      const amount=body.amount;
      if(!Number.isSafeInteger(amount) || amount<1 || amount>100 || amount>gemAllowance(me,at) || amount>progress(me).gems)throw Error('الجواهر ما كافياش أو تجاوزتي 100 جوهرة فـ24 ساعة');
      me.gemsSpent=(me.gemsSpent || 0)+amount;peer.gemCredits=(peer.gemCredits || 0)+amount;
      me.gemTransfers=[...records,{...entry,to:peer.id,amount}];
      peer.giftCount=(peer.giftCount || 0)+1;
      appendGemLedger(me,{...entry,type:'sent',user:peer.id,name:peer.name,amount:-amount,balance:progress(me).gems});
      appendGemLedger(peer,{...entry,type:'received',user:id,name:me.name,amount,balance:progress(peer).gems});
      for(const [user,actor,text] of [[me,peer.id,`صيفطتي ${amount} جوهرة لـ ${peer.name}`],[peer,id,`${me.name} هداك ${amount} جوهرة`]])addActivity(user,{id:entry.id,kind:'gifts',actor,at,title:'هدية جواهر',text,icon:'Gem'});
      const announcement={id:entry.id,user:id,at,seq:store.state.chatSeq=(store.state.chatSeq || store.state.chat?.length || 0)+1,text:`مبروك ${peer.name}! ${me.name} هداك ${amount} جوهرة`,gemGift:{amount,to:peer.id,name:peer.name}};
      store.state.chat=[...(store.state.chat || []),announcement].slice(-50);
    }
    return {ok:true,gems:progress(me).gems,coins:me.coins,remaining:gemAllowance(me)};
  });
}
