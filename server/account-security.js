import {randomBytes, scryptSync, timingSafeEqual, createHash} from 'node:crypto';

const digest=value=>createHash('sha256').update(String(value||'')).digest();
export function setPassword(store,user,password) {
  if(typeof password!=='string'||password.length<12||password.length>128)throw Error('كلمة السر خاصها تكون بين 12 و128 حرف');
  user.salt=randomBytes(16).toString('hex');user.hash=scryptSync(password,user.salt,64).toString('hex');
  delete user.passwordReset;
  for(const [token,session] of Object.entries(store.state.sessions))if(session.user===user.id)delete store.state.sessions[token];
}
export function securityRoute(store,path,body) {
  if(!['/api/owner-setup','/api/password-reset'].includes(path))return undefined;
  return store.commit(()=>{
    if(path==='/api/owner-setup') {
      let config;try{config=JSON.parse(store.ownerSetup||'null');}catch{}
      const fingerprint=digest(body.key).toString('hex');
      if(!config?.token||config.expires<Date.now()||!Number.isFinite(config.expires)||!timingSafeEqual(digest(body.key),digest(config.token))||store.state.usedOwnerSetup===fingerprint)throw Error('رابط التفعيل ما صالحش ولا سالات المدة ديالو');
      const id=[...store.admins][0];if(!id)throw Error('الإدارة ما مهيّاش');
      const user=store.state.users[id]||{id,name:id,coins:100,wins:0,losses:0,points:0,history:[]};
      setPassword(store,user,body.password);store.state.users[id]=user;store.state.usedOwnerSetup=fingerprint;
    } else {
      const user=typeof body.username==='string'&&Object.hasOwn(store.state.users,body.username)?store.state.users[body.username]:null;
      const reset=user?.passwordReset;
      if(!reset||reset.expires<Date.now()||!timingSafeEqual(digest(body.key),Buffer.from(reset.hash,'hex')))throw Error('رابط كلمة السر ما صالحش ولا سالات المدة ديالو');
      setPassword(store,user,body.password);
    }
    return {ok:true};
  });
}
export function issuePasswordReset(store,user) {
  const key=randomBytes(32).toString('hex');
  user.passwordReset={hash:digest(key).toString('hex'),expires:Date.now()+3600000};
  for(const [token,session] of Object.entries(store.state.sessions))if(session.user===user.id)delete store.state.sessions[token];
  return {key,expires:user.passwordReset.expires};
}
