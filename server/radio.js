import {randomUUID} from 'node:crypto';
import {radioTracks} from '../web/radio-catalog.js';
import {runnerRadioTracks} from '../web/runner-radio-catalog.js';
export function radioRoute(store,id,path,method,body) {
  if(!['/api/radio','/api/runner-radio'].includes(path))return;
  const key=path==='/api/runner-radio'?'runnerRadio':'radio',catalog=key==='radio'?radioTracks:runnerRadioTracks;
  if(method==='GET')return {track:store.state[key]?.track || (key==='radio'?'lobby':'night-market'),revision:store.state[key]?.revision || 0};
  if(method!=='POST' || !store.isAdmin(id))throw Error('هاد الاختيار غير للإدارة');
  if(!catalog.some(t=>t.id===body.track))throw Error('موسيقى ما صالحةش');
  return store.commit(()=>{
    store.state[key]={track:body.track,revision:(store.state[key]?.revision || 0)+1};
    store.state.audit=[...(store.state.audit || []),{id:randomUUID(),actor:id,action:key==='radio'?'radio':'runner-radio',target:body.track,reason:'Game music selection',at:Date.now()}].slice(-500);
    return store.state[key];
  });
}
