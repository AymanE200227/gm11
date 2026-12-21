// Isolated HTTP regression. This exercises paid Hunt and never points at the user's database.
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=mkdtempSync(resolve('output/riad/http-'));
const report={samples:[],commands:[]};
const child=spawn(process.execPath,['--experimental-sqlite','server/index.js'],{
 env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
try{
 const [line]=await once(child.stdout,'data',{signal:AbortSignal.timeout(18000)});
 const url='http://127.0.0.1:'+String(line).match(/localhost:(\d+)/)[1]+'/api/';
 const tokens=[];
 async function api(i,path,body){
  const res=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Connection:'close',
   ...(tokens[i]?{Authorization:'Bearer '+tokens[i]}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error(path+' '+res.status+' '+(await res.json()).error);
  return res.json();
 }
 for(let i=0;i<2;i++)tokens.push((await api(i,'register',{username:'test_riad'+i,password:randomUUID()})).token);
 const balance=async()=>Promise.all([0,1].map(async i=>(await api(i,'home')).user.coins));
 report.before=await balance();
 const room='rooms/'+(await api(0,'rooms',{kind:'hunt',capacity:2,private:true})).id;
 await api(1,room+'/join',{});
 for(let i=0;i<2;i++)await api(i,room+'/action',{type:'ready'});
 const {game:g}=await api(0,room);
 await sleep(Math.max(0,g.startedAt-Date.now()+125));
 async function delayed(seq,command,delay){
  await sleep(delay);
  await api(1,room+'/action',{type:'input',seq,command});
  report.commands.push({seq,command,delay});
 }
 await Promise.all([delayed(1,'left',384),delayed(2,'right',35)]);
 const first=await api(1,room);
 assert.equal(first.game.members[1].seq,2);
 assert.equal(first.game.members[1].lastCommand,'right');
 let last=first.game.elapsed,round=0,back=false,view=first;
 while(view.game.phase!=='finished'&&round<110){
  const jitter=[370,920,1550,1630,780,1180][round++%6];
  await sleep(jitter);
  view=await api(0,room);
  assert.ok(view.game.elapsed>=last);last=view.game.elapsed;
  if(last>6100&&view.game.phase==='running'){
   const reconnect=await api(1,room);
   assert.equal(reconnect.seat,1);
   if(!back){
    assert.equal(reconnect.game.members[1].seq,2);
    assert.equal(reconnect.game.members[1].left,false);
    await delayed(3,'jump',110);
    const sync=await api(1,room);
    assert.equal(sync.game.members[1].seq,3);
    report.returnedAt=sync.game.elapsed;back=true;
   }
  }
  report.samples.push({jitter,elapsed:last,hp:view.game.members[1].hp,phase:view.game.phase});
 }
 assert.ok(back);assert.equal(view.game.phase,'finished');
 report.reason=view.game.reason;
 report.after=await balance();
 for(let i=0;i<2;i++)await api(i,room);
 assert.deepEqual(await balance(),report.after);
 assert.equal(report.after[0]+report.after[1],report.before[0]+report.before[1]);
 console.log(dir,report.reason,report.returnedAt,last,report.before,report.after);
}finally{
 child.kill();
 writeFileSync(resolve(dir,'report.json'),JSON.stringify(report,null,2));
}
