import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RunnerMatch} from '../web/runner-match.js';

function bridge(t,api){
  const sent=[];
  let receive;
  globalThis.addEventListener=(type,fn)=>{if(type==='message')receive=fn};
  globalThis.document={querySelector:()=>null};
  const match=new RunnerMatch({api,onRoom:()=>{},notify:()=>{}});
  const source={postMessage:m=>sent.push(m)};
  const room={id:'abcdef',kind:'hunt',version:3,status:'playing',game:{serverNow:123}};
  Object.assign(match,{room,id:room.id,kind:room.kind,frame:{contentWindow:source,remove(){}},origin:'http://127.0.0.1:3113'});
  t.after(()=>{match.stop();delete globalThis.addEventListener;delete globalThis.document});
  return {match,room,sent,input:extra=>receive({origin:match.origin,source,data:{type:'game11-hunt-input',seq:1,command:'shoot'},...extra})};
}
test('Runner bridge only accepts commands from its current arcade window and mode',async t=>{
  const actions=[];
  const {match,input}=bridge(t,async(_,body)=>actions.push(body));
  input({origin:'https://example.org'});
  input({source:{}});
  input({data:{type:'game11-race-input',seq:1,command:'left'}});
  input({data:{type:'game11-hunt-input',seq:1,command:'award'}});
  assert.equal(match.queue.length,0);
  input({});
  await match.flush();
  assert.deepEqual(actions,[{type:'input',seq:1,command:'shoot'}]);
});
test('Older snapshots cannot roll back a runner match or undo settlement',t=>{
  const {room,match,sent}=bridge(t);
  assert.equal(match.update({...room,version:2,game:{serverNow:150}}),false);
  assert.equal(match.update({...room,game:{serverNow:122}}),false);
  assert.equal(match.update({...room,version:4,status:'finished'}),true);
  assert.equal(match.update(room),false);
  assert.equal(sent.length,1);
});
test('A failed ready request is retried and a closed frame cancels retries',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let attempts=0;
  const {match}=bridge(t,async()=>{if(++attempts===1)throw Error('interrupted')});
  await match.ready();
  t.mock.timers.tick(1500);
  assert.equal(attempts,2);
  match.stop();
  t.mock.timers.tick(5000);
  assert.equal(attempts,2);
});
