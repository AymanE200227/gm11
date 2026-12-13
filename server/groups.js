import {randomUUID} from 'node:crypto';
const fail=()=>{throw Error('المجموعة ما متوفراش ولا ما عندكش الصلاحية');};
const visible=(store,id,peer)=>!store.state.users[id].blocked?.includes(peer)&&!store.state.users[peer]?.blocked?.includes(id);
export function groupList(store,id) {
  return Object.values(store.state.groups || {}).filter(g=>g.players.includes(id)).map(g=>{
    const messages=(g.chat || []).filter(m=>visible(store,id,m.user)),last=messages.at(-1);
    return {id:g.id,name:g.name,count:g.players.length,owner:g.owner,preview:last?.audio?'رسالة صوتية':last?.text || '',last:last?.at || g.created,
      unread:messages.filter(m=>!m.deleted&&m.user!==id&&m.seq>(g.read?.[id] || 0)).length};
  }).sort((a,b)=>b.last-a.last);
}
export function groupRoute(store,id,path,method,body) {
  if(path==='/api/groups'&&method==='GET')return {groups:groupList(store,id)};
  if(path==='/api/groups'&&method==='POST')return store.commit(()=>{
    store.canChat(id);
    if(typeof body.name!=='string'||body.name.trim().length<2||body.name.length>40||/[\x00-\x1f]/.test(body.name))throw Error('اسم المجموعة بين 2 و40 حرف');
    if(!Array.isArray(body.members)||body.members.length<1||body.members.length>7||new Set(body.members).size!==body.members.length)throw Error('اختار من 1 حتى 7 صحاب');
    const players=[id,...body.members];
    for(const peer of body.members) {
      if(peer===id||!Object.hasOwn(store.state.users,peer)||store.restricted(peer,'ban')||!visible(store,id,peer)||store.state.users[id].friendLinks?.[peer]?.status!=='friend')throw Error('تقدر تزيد غير الصحاب اللي قبلو الطلب');
    }
    if(players.some(p=>groupList(store,p).length>=20))throw Error('وصلتي لحد المجموعات');
    const key='group-'+randomUUID();store.state.groups ||= {};
    store.state.groups[key]={id:key,name:body.name.trim(),owner:id,players,created:Date.now(),chat:[],read:{}};
    return {id:key};
  });
  const key=path.match(/^\/api\/groups\/(group-[a-f0-9-]{36})$/)?.[1];if(!key)return;
  const group=store.state.groups?.[key];if(!group?.players.includes(id))fail();
  if(method==='GET')return {id:key,name:group.name,owner:group.owner,members:group.players.filter(p=>visible(store,id,p)).map(p=>({id:p,name:store.state.users[p]?.name || p}))};
  if(method!=='POST')fail();
  return store.commit(()=>{
    const current=store.state.groups[key];
    const peer=body.action==='leave'?id:body.user;
    if(!['leave','remove'].includes(body.action)||!current.players.includes(peer)||(body.action==='remove'&&current.owner!==id))fail();
    current.players=current.players.filter(p=>p!==peer);
    delete current.voice?.[peer];current.signals=(current.signals || []).filter(s=>s.from!==peer&&s.to!==peer);
    if(!current.players.length)delete store.state.groups[key];
    else if(current.owner===peer)current.owner=current.players[0];
    return {ok:true};
  });
}
