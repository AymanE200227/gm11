import {randomUUID} from 'node:crypto';
import {fullRounds} from './qa-full-rounds.mjs';
import assert from 'node:assert/strict';

// Dedicated local QA server and accounts. Discard each HTTP session's client
// state at reconnect, retaining only its own login as on a browser reload.
const url='http://127.0.0.1:3112';
const sessions=[],ids=new Set();
function connect(token){
  return async(route,body)=>{
    const r=await fetch(url+'/api/'+route,{method:body?'POST':'GET',
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
      body:body?JSON.stringify(body):undefined});
    const data=await r.json();
    if(!r.ok)throw Error(route+' '+data.error);
    return data;
  };
}
const reconnect=[];
for(let i=0;i<4;i++){
  const {token}=await connect()('register',{username:'qa'+Date.now()+i,password:randomUUID()});
  assert.ok(token);
  const reset=()=>{sessions[i]=connect(token)};
  reset();
  reconnect.push({goto:async()=>{reset();assert.ok((await sessions[i]('home')).active)}});
}
const api=async(i,path,body)=>{
  const data=await sessions[i](path,body);
  if(path==='rooms'&&body){
    assert.ok(data.id&&!ids.has(data.id));
    ids.add(data.id);
  }
  return data;
};
for(let round=1;round<=2;round++){
  await fullRounds({api,pages:reconnect,url});
  for(const call of sessions)assert.equal((await call('home')).active,null);
  console.log('PASS series',round,ids.size,'unique rooms');
}
