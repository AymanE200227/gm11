import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const base = process.argv[2];
if (!base?.startsWith('http')) throw Error('Pass the server URL');
const api = async (path, token, body, status = 200) => {
  const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {}) }, body:body ? JSON.stringify(body) : undefined, signal:AbortSignal.timeout(20000) });
  const data=await r.json(); assert.equal(r.status,status,JSON.stringify(data));return data;
};
const health=await api('/health');assert.equal(health.version,'5.3');assert(health.games.includes('among'));
const version=await fetch(base+'/version.json',{headers:{Origin:'https://app.game11.local'}});
assert.equal(version.headers.get('access-control-allow-origin'),'https://app.game11.local');assert.equal((await version.json()).versionCode, 18);
const users=[], suffix=String(Date.now()).slice(-9), password='QA-ship-smoke-43';
let roomId;
try {
  for(let i=0;i<4;i++)users.push(await api('/api/register',null,{username:`ShipQA${i}_${suffix}`,password}));
  roomId=(await api('/api/rooms',users[0].token,{kind:'among',capacity:10,private:true})).id;
  for(let i=1;i<4;i++)await api(`/api/rooms/${roomId}/join`,users[i].token,{});
  assert.equal((await api(`/api/rooms/${roomId}`,users[0].token)).status,'waiting');
  assert.equal((await api('/api/home',users[0].token)).user.coins,100);
  await api(`/api/rooms/${roomId}/action`,users[1].token,{type:'start'},400);
  await api(`/api/rooms/${roomId}/action`,users[0].token,{type:'start'});
  const rooms=[];for(const u of users)rooms.push(await api(`/api/rooms/${roomId}`,u.token));
  const imp=rooms.findIndex(r=>r.game.me.role==='impostor'), crew=rooms.findIndex(r=>r.game.me.role==='crew');
  assert.equal(rooms.filter(r=>r.game.me.role==='impostor').length,1);
  assert.equal(rooms[crew].game.members[imp].role,undefined);
  const p=rooms[crew].game.me;
  await api(`/api/rooms/${roomId}/action`,users[crew].token,{type:'move',x:p.x,y:p.y-1});
  assert.equal((await api(`/api/rooms/${roomId}`,users[crew].token)).game.me.y,p.y-1);
  await api(`/api/rooms/${roomId}/action`,users[imp].token,{type:'leave'});
  const result=await api(`/api/rooms/${roomId}`,users[crew].token);
  assert.equal(result.status,'finished');assert.equal(result.winners.length,3);
  let coins=0;for(const u of users)coins+=(await api('/api/home',u.token)).user.coins;
  assert.equal(coins,400);
  console.log('Public four-account lobby, host start, private roles, movement and team settlement passed.');
  for(const path of ['/audio/lobby.mp3','/downloads/game11.apk']) {
    const response=await fetch(base+path,{signal:AbortSignal.timeout(20000)});assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),path.endsWith('.mp3')?/audio\/mpeg/:/application\/vnd.android.package-archive/);
    const reader=response.body.getReader();const {value}=await reader.read();await reader.cancel();
    assert(value.length>0);const local=readFileSync('web'+path);
    assert.deepEqual(Buffer.from(value.subarray(0,32)),local.subarray(0,32));
    console.log(path+' content type and streamed prefix verified.');
  }
} finally {
  for(const u of users) {
    try { if(roomId) {const r=await api(`/api/rooms/${roomId}`,u.token);if(r.status==='waiting'||r.status==='playing')await api(`/api/rooms/${roomId}/action`,u.token,{type:'leave'});} }
    catch {}
    await api('/api/logout',u.token,{}).catch(()=>{});
  }
}
