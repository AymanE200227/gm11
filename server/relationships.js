import { randomUUID } from 'node:crypto';
import { addActivity } from './engagement.js';

export function relationship(user,peer) {return user.friendLinks?.[peer]?.status || 'none';}
export function relationshipRoute(store,id,path,method,body,profile) {
  if(!['/api/friends','/api/friends/respond','/api/invitations/game'].includes(path))return;
  const me=store.state.users[id];
  const available=peer=>peer && peer.id!==id && !store.restricted(peer.id,'ban') && !store.restricted(id,'ban') && !me.blocked?.includes(peer.id) && !peer.blocked?.includes(id);
  if(path==='/api/friends' && method==='GET')return {profiles:Object.keys(me.friendLinks || {}).map(key=>store.state.users[key]).filter(peer=>available(peer) && ['friend','incoming','outgoing'].includes(relationship(me,peer.id))).map(profile)};
  if(method!=='POST')throw Error('طلب ما صالحش');
  return store.commit(()=>{
    const user=store.state.users[id],peer=typeof body.user==='string' && Object.hasOwn(store.state.users,body.user) ? store.state.users[body.user] : null;
    if(!available(peer))throw Error('هاد اللاعب ما متوفرش');
    store.canChat(id);
    const at=Date.now();
    if(path==='/api/invitations/game') {
      const room=store.active(id);
      if(!room || room.lab || room.status!=='waiting' || room.players.includes(peer.id) || room.players.length>=room.capacity || store.restricted(id,'gameBan') || store.restricted(peer.id,'gameBan'))throw Error('فتح طابلة كتسنى اللعابة باش تصيفط دعوة');
      if(store.active(peer.id))throw Error('هاد اللاعب راه فطابلة');
      const key=`invite:${room.id}:${id}`;
      if(peer.activity?.some(e=>e.id===key && e.at>at-60000))throw Error('الدعوة راه تصيفطات، تسنى شوية');
      addActivity(peer,{id:key,kind:'invitations',actor:id,at,expires:at+600000,room:room.id,title:'دعوة للعب',text:`${user.name} كيتسناك فالطابلة`,icon:'Gamepad2'});
      return {ok:true};
    }
    user.friendLinks ||= {};peer.friendLinks ||= {};
    const previous=user.friendLinks[peer.id];
    if(path==='/api/friends') {
      if(['outgoing','friend'].includes(previous?.status))return {ok:true};
      if(previous?.status==='incoming')throw Error('عندك طلب من هاد اللاعب، قبلو من الطلبات');
      if(previous?.at>at-86400000)throw Error('تسنى 24 ساعة قبل طلب جديد');
      if(Object.values(user.friendLinks).filter(r=>['outgoing','friend'].includes(r.status)).length>=200 || Object.values(peer.friendLinks).filter(r=>['incoming','friend'].includes(r.status)).length>=200)throw Error('وصلتي لحد طلبات الصحاب');
      user.friendLinks[peer.id]={status:'outgoing',at};peer.friendLinks[id]={status:'incoming',at};
      addActivity(peer,{id:`friend:${id}`,kind:'friends',actor:id,at,title:'طلب صداقة',text:`${user.name} بغا يولي من صحابك`,icon:'UserPlus'});
    } else {
      if(!['accept','decline','cancel','remove'].includes(body.action))throw Error('اختيار ما صالحش');
      if(body.action==='accept' || body.action==='decline') {
        if(previous?.status!=='incoming' || relationship(peer,id)!=='outgoing')throw Error('الطلب ما بقاش متوفر');
        const status=body.action==='accept'?'friend':'declined';
        user.friendLinks[peer.id]={status,at};peer.friendLinks[id]={status,at};
        if(status==='friend')addActivity(peer,{id:randomUUID(),kind:'friends',actor:id,at,title:'وليتي من الصحاب',text:`${user.name} قبل طلب الصداقة`,icon:'Users'});
      } else {
        if(previous?.status!==(body.action==='cancel'?'outgoing':'friend'))throw Error('الطلب ما بقاش متوفر');
        user.friendLinks[peer.id]={status:'declined',at};peer.friendLinks[id]={status:'declined',at};
      }
    }
    return {ok:true};
  });
}
