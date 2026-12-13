import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const base=process.argv[2];if(!base?.startsWith('https://'))throw Error('HTTPS base required');
async function request(path,token,body){const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});return {status:r.status,data:await r.json()};}
const users=[];
try {
 for(const path of ['/lounge.js','/lounge.css','/images/fire-avatar.gif','/images/fire-message.gif']){const r=await fetch(base+path,{method:'HEAD',signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,path);if(path.endsWith('.gif'))assert.match(r.headers.get('content-type'),/image\/gif/);}
 for(let i=0;i<3;i++){const name='qc50'+randomBytes(5).toString('hex');const r=await request('register',null,{username:name,password:randomBytes(20).toString('hex')});assert.equal(r.status,200);users.push({...r.data,name});}
 const [a,b,c]=users;const dm=await request('direct',a.token,{user:b.name});assert.equal(dm.status,200);
 assert.equal((await request('chat/'+dm.data.id,a.token,{text:'Private release verification'})).status,200);
 const received=await request('chat/'+dm.data.id,b.token);assert.equal(received.data.messages[0].text,'Private release verification');
 assert.notEqual((await request('chat/'+dm.data.id,c.token)).status,200);
 assert.equal((await request('direct',b.token)).data.conversations[0].unread,1);
 await request('chat/'+dm.data.id,b.token,{type:'read',seq:received.data.messages[0].seq});assert.equal((await request('direct',b.token)).data.conversations[0].unread,0);
 assert.equal((await request('chat/'+dm.data.id,a.token)).data.readSeq,received.data.messages[0].seq);
 await request('presence',b.token,{});assert.equal((await request('chat/'+dm.data.id,a.token)).data.peer.online,true);
 assert.notEqual((await request('chat/'+dm.data.id,b.token,{type:'delete',messageId:received.data.messages[0].id})).status,200);
 assert.equal((await request('chat/'+dm.data.id,a.token,{type:'delete',messageId:received.data.messages[0].id})).status,200);
 assert.equal((await request('chat/'+dm.data.id,b.token)).data.messages[0].deleted,true);
 assert.equal((await request('chat/'+dm.data.id,b.token,{sticker:'victory'})).status,200);
 assert.equal((await request('chat/'+dm.data.id,a.token)).data.messages.at(-1).sticker,'victory');
 assert((await request('collection',a.token)).data.items.some(c=>c.id==='frame-vip'&&c.level===10));
 assert.equal((await request('collection',a.token,{item:'title-player'})).status,200);
 assert.notEqual((await request('collection',a.token,{item:'frame-fire'})).status,200);
 assert.notEqual((await request('admin/self-style',a.token,{badge:'gold'})).status,200);
 const wallet=(await request('wallet',a.token)).data;assert.equal(wallet.balance,100);assert.equal(wallet.entries[0].type,'welcome');assert.equal(wallet.withdrawals,false);
 assert.notEqual((await request('withdrawals',a.token,{amount:10})).status,200);
 assert((await request('news',a.token)).data.items.length>0);
 const search=await request('profiles/search',a.token,{query:b.name});assert.equal(search.data.profiles[0].id,b.name);assert.equal(search.data.profiles[0].hash,undefined);assert(Array.isArray((await request('rankings',a.token)).data.profiles));
 console.log('Public DM isolation, unread receipts, cosmetic locks, admin denial, wallet and feed passed.');
}finally{for(const u of users)await request('logout',u.token,{});}
