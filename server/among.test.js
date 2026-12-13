import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmong, amongMove, amongTick, viewAmong } from './among.js';
import { StoreCore } from './store-core.js';
import { socialRoute } from './social.js';
import { STATIONS, EMERGENCY, pathTo, walkable } from '../web/ship-map.js';

const NOW = 200000;
test('Leaving an ongoing ship round releases the player to another game without changing old participation',()=>{
  const {store:s,code,start}=fixture(4);start();
  s.state.rooms[code].game.members.forEach((p,i)=>{p.role=i===1?'impostor':'crew';});
  s.action('u0',code,{type:'leave'});
  assert.equal(s.state.rooms[code].status,'playing');assert.equal(s.active('u0'),undefined);
  const next=s.create('u0',{kind:'carta',capacity:2}).id;s.join('u4',next);
  assert.equal(s.active('u0').id,next);assert.equal(s.state.users.u0.coins,80);
  assert.throws(()=>s.action('u0',code,{type:'move',x:9,y:3}));
});
function fixture(count = 4) {
  let saved;
  const persistence = { load: () => saved, save: v => { saved = v; } };
  const store = new StoreCore(persistence);
  for (let i = 0; i < 11; i++) store.state.users['u' + i] = { id: 'u' + i, name: 'User' + i, coins: 100, wins: 0, losses: 0, points: 0, history: [] };
  const code = store.create('u0', { kind: 'among', capacity: 10 }).id;
  for (let i = 1; i < count; i++) store.join('u' + i, code);
  return { store, code, persistence, start: () => store.action('u0', code, { type: 'start' }) };
}
function game(count = 4) {
  const g = createAmong(count, NOW);
  g.members.forEach((p, i) => { p.role = i === 0 ? 'impostor' : 'crew'; });
  return g;
}
test('Among lobby is host-start, dynamic, at least four; entry fees only once at start', () => {
  const {store:s,code,start}=fixture(3);
  assert.equal(s.state.rooms[code].status,'waiting');
  assert.throws(start,/4/);
  assert.throws(()=>s.action('u1',code,{type:'start'}),/مول/);
  s.join('u3',code); s.action('u0',code,{type:'capacity',capacity:4});
  assert.equal(s.state.rooms[code].status,'waiting');
  assert.equal(s.state.users.u0.coins,100);
  s.action('u0',code,{type:'capacity',capacity:10}); start();
  assert.equal(s.state.rooms[code].pot,40);
  assert.equal(s.state.users.u0.coins,90);
  assert.throws(start); assert.throws(()=>s.join('u4',code));
  assert.equal(s.state.users.u0.coins,90);
});
test('Waiting host transfer, slot validation and capacity enforcement', () => {
  const {store:s,code}=fixture(4);
  assert.throws(()=>s.action('u0',code,{type:'capacity',capacity:3}));
  assert.throws(()=>s.action('u0',code,{type:'capacity',capacity:11}));
  s.action('u0',code,{type:'leave'});
  s.action('u1',code,{type:'capacity',capacity:4}); s.join('u4',code);
  assert.throws(()=>s.join('u5',code));
  s.action('u1',code,{type:'start'}); assert.equal(s.state.users.u0.coins,100);
  const ten=game(10);assert.equal(new Set(ten.members.map(p=>`${p.x},${p.y}`)).size,10);
  assert(ten.members.every(p=>walkable(p.x,p.y)));
});
test('Roles, votes and distant positions are private; collision and move speed enforced', () => {
  const g=game(); g.members[0].x=2;g.members[0].y=2;
  const view=viewAmong(g,1);
  assert.equal(view.members[0].role,undefined); assert.equal(view.members[0].x,undefined);
  assert.equal(view.members[0].tasks,undefined);
  assert.equal(view.me.role,'crew');
  const p=g.members[1], x=p.x,y=p.y;
  assert.throws(()=>amongMove(g,1,{type:'move',x:0,y:0},NOW+1000));
  amongMove(g,1,{type:'move',x:x+1,y},NOW+1000);
  assert.throws(()=>amongMove(g,1,{type:'move',x,y},NOW+1100));
  amongMove(g,1,{type:'move',x,y},NOW+1300);
  for(const station of STATIONS) assert(pathTo(p,station).every(n=>walkable(n.x,n.y)));
});
test('Kill requires impostor, range, cooldown; bodies report and meeting vote restrictions', () => {
  const g=game(5);
  assert.throws(()=>amongMove(g,1,{type:'kill',target:2},NOW+21000));
  assert.throws(()=>amongMove(g,0,{type:'kill',target:1},NOW+1000));
  g.members[1].x=g.members[0].x;g.members[1].y=g.members[0].y;
  amongMove(g,0,{type:'kill',target:1},NOW+21000);
  assert(!g.members[1].alive); assert.equal(g.bodies.length,1);
  assert.throws(()=>amongMove(g,0,{type:'kill',target:2},NOW+22000));
  amongMove(g,0,{type:'report',target:1},NOW+22000);
  assert.equal(g.phase,'meeting');
  assert.throws(()=>amongMove(g,0,{type:'vote',target:2},NOW+23000));
  assert.throws(()=>amongMove(g,1,{type:'vote',target:0},NOW+38000));
  for (const i of [0,2,3,4]) amongMove(g,i,{type:'vote',target:0},NOW+38000);
  assert.equal(g.winner,'crew');
});
test('Task minigames require location, correct code and elapsed time; ghosts finish tasks', () => {
  const g=game(), p=g.members[1], station=p.tasks[0];
  assert.throws(()=>amongMove(g,1,{type:'task-start',station},NOW));
  Object.assign(p,STATIONS[station]);
  amongMove(g,1,{type:'task-start',station},NOW+1000);
  assert.throws(()=>amongMove(g,1,{type:'task-finish',code:p.task.code},NOW+2000));
  assert.throws(()=>amongMove(g,1,{type:'task-finish',code:[9]},NOW+5000));
  p.alive=false;
  amongMove(g,1,{type:'task-finish',code:p.task.code},NOW+5000);
  assert(p.completed.includes(station));
  assert.throws(()=>amongMove(g,1,{type:'task-start',station},NOW+6000));
  g.members.filter(p=>p.role==='crew').forEach(p=>p.completed=[...p.tasks]);
  amongTick(g,NOW+6000); assert.equal(g.winner,'crew');
});
test('Lights, two-person reactor repair, sabotage timeout and vent authority', () => {
  const g=game();
  assert.throws(()=>amongMove(g,1,{type:'sabotage',kind:'lights'},NOW+21000));
  amongMove(g,0,{type:'sabotage',kind:'lights'},NOW+21000);
  assert.equal(viewAmong(g,1).radius,2); assert.equal(viewAmong(g,0).radius,5);
  assert.throws(()=>amongMove(g,1,{type:'repair'},NOW+22000));
  Object.assign(g.members[1],STATIONS[2]); amongMove(g,1,{type:'repair'},NOW+22000);
  assert.equal(g.sabotage,null);
  amongMove(g,0,{type:'sabotage',kind:'reactor'},NOW+53000);
  Object.assign(g.members[1],STATIONS[0]);Object.assign(g.members[2],STATIONS[0]);
  amongMove(g,1,{type:'repair'},NOW+54000); assert(g.sabotage);
  amongMove(g,1,{type:'repair'},NOW+55000); assert(g.sabotage);
  amongMove(g,2,{type:'repair'},NOW+56000); assert.equal(g.sabotage,null);
  amongMove(g,0,{type:'sabotage',kind:'reactor'},NOW+87000);
  g.members.forEach(p=>p.lastSeen=NOW+147000); amongTick(g,NOW+147000);
  assert.equal(g.winner,'impostor');
  const v=game(); Object.assign(v.members[0],{x:4,y:2});
  amongMove(v,0,{type:'vent'},NOW+21000); assert.equal(v.members[0].x,16);
  assert.throws(()=>amongMove(v,1,{type:'vent'},NOW+21000));
});
test('Tie/skip, emergencies and ejection do not leak roles; ghost chat is separated', () => {
  const {store:s,code,start}=fixture(5);start();
  let g=s.state.rooms[code].game;
  g.members.forEach((p,i)=>{p.role=i===0?'impostor':'crew';});
  Object.assign(g.members[2],EMERGENCY);g.meetingReady=0;
  s.action('u2',code,{type:'emergency'});
  g=s.state.rooms[code].game; g.meeting.discussUntil=0;
  for(let i=0;i<5;i++) s.action('u'+i,code,{type:'vote',target:-1});
  g=s.state.rooms[code].game;
  assert.equal(g.notice.ejected,null);assert.equal(g.phase,'round');
  const call=(who,method,body)=>socialRoute(s,who,`/api/chat/${code}`,method,body);
  assert.throws(()=>call('u0','POST',{text:'spoiler'}),/الاجتماع/);
  g.members[1].alive=false;
  call('u1','POST',{text:'ghost secret'});
  assert.equal(call('u0','GET',{}).messages.length,0);
  assert.equal(call('u1','GET',{}).messages[0].text,'ghost secret');
  assert.throws(()=>socialRoute(s,'u1',`/api/voice/${code}`,'POST',{type:'join'}));
});
test('Team payout conserves pot, includes ghosts, excludes quitters, persists and never doubles', () => {
  const {store:s,code,start,persistence}=fixture(5);start();
  let r=s.state.rooms[code];r.game.members.forEach((p,i)=>{p.role=i===0?'impostor':'crew';});
  r.game.members[1].alive=false;
  s.action('u4',code,{type:'leave'});s.action('u0',code,{type:'leave'});
  r=s.state.rooms[code]; assert.equal(r.status,'finished');
  assert.deepEqual(r.winners,['u1','u2','u3']);
  assert.equal(Object.values(r.payouts).reduce((a,b)=>a+b,0),50);
  assert.equal(s.state.users.u1.coins,107); assert.equal(s.state.users.u3.coins,106);
  assert.equal(s.state.users.u4.coins,90);
  s.settleAmong(r);assert.equal(s.state.users.u1.coins,107);
  const restored=new StoreCore(persistence);assert.equal(restored.state.users.u1.coins,107);
});
test('Disconnect grace and match timeout settle without an active client', () => {
  const {store:s,code,start}=fixture(); start();
  let r=s.state.rooms[code], imp=r.game.members.findIndex(p=>p.role==='impostor');
  const now=Date.now();r.game.members.forEach(p=>p.lastSeen=now);r.game.members[imp].lastSeen=now-120000;r.deadline=now;
  s.tick(now);assert.equal(s.state.rooms[code].game.winner,'crew');
  const g=game();g.members.forEach(p=>p.lastSeen=g.expires);amongTick(g,g.expires);
  assert(g.draw);assert.equal(g.phase,'ended');
});


test('Simultaneous heartbeat expiry draws and cannot be overwritten by expired sabotage', () => {
  const g=game();
  g.sabotage={kind:'reactor',until:NOW+120000,fixes:[]};
  amongTick(g,NOW+120000);
  assert.equal(g.winner,null); assert.equal(g.draw,true);
  assert.equal(g.phase,'ended'); assert.equal(g.out.length,4);
  const snapshot=JSON.stringify(g);
  amongTick(g,NOW+130000); assert.equal(JSON.stringify(g),snapshot);
});
test('All-player timeout refunds each entry exactly once', () => {
  const {store:s,code,start,persistence}=fixture(); start();
  let r=s.state.rooms[code];
  const now=Date.now();
  r.game.members.forEach(p=>p.lastSeen=now-120000);r.deadline=now;
  s.tick(now);r=s.state.rooms[code];
  assert.equal(r.status,'finished');assert.equal(r.game.draw,true);
  assert.equal(r.game.winner,null);assert.deepEqual(r.winners,[]);
  for(const id of r.players) {
    assert.equal(s.state.users[id].coins,100);
    assert.equal(s.state.users[id].history[0].result,'draw');
  }
  s.tick(now+1000);s.settleAmong(r);
  const restored=new StoreCore(persistence);
  for(const id of r.players) {
    assert.equal(restored.state.users[id].coins,100);
    assert.equal(restored.state.users[id].history.length,1);
  }
});
test('Empty or unrelated task completion must not trigger victory', () => {
  const g=game(), crew=g.members.filter(p=>p.role==='crew');
  crew.forEach(p=>{p.completed=[...p.tasks];});
  crew[0].tasks=[];crew[0].completed=[];
  amongTick(g,NOW+1000);assert.equal(g.winner,null);
  crew[0].tasks=[0,1,2];crew[0].completed=[0,0,99];
  amongTick(g,NOW+2000);assert.equal(g.winner,null);
  assert.deepEqual(viewAmong(g,1).progress,{done:7,total:9});
  crew[0].completed=[0,1,2];
  amongTick(g,NOW+3000);assert.equal(g.winner,'crew');
});
test('Lobby heartbeat preserves active ship participation and room returns persisted deadline', () => {
  const {store:s,code,start}=fixture();start();
  let r=s.state.rooms[code];const now=Date.now();
  r.game.members.forEach((p,i)=>{p.lastSeen=now-20000+i*1000;});
  r.deadline=r.game.members[0].lastSeen+120000;
  const old=r.game.members[0].lastSeen, deadline=r.deadline;
  s.home('u0');r=s.state.rooms[code];
  assert(r.game.members[0].lastSeen>old);assert(r.deadline>deadline);
  const next=s.room('u1',code);r=s.state.rooms[code];
  assert.equal(next.deadline,r.deadline);
  assert(r.game.members[1].lastSeen>=now);
  assert.equal(r.status,'playing');
});
test('Heartbeat cannot revive a departed or expired participant', () => {
  const {store:s,code,start}=fixture(5);start();
  let r=s.state.rooms[code];const now=Date.now();
  r.game.members[0].lastSeen=now-120000;
  const expired=r.game.members[0].lastSeen;
  s.touchAmong(r,'u0',now);
  assert.equal(s.state.rooms[code].game.members[0].lastSeen,expired);
  r.game.members[1].left=true;r.game.members[1].alive=false;
  r.game.members[1].lastSeen=now-20000;
  s.touchAmong(r,'u1',now);
  assert.equal(s.state.rooms[code].game.members[1].lastSeen,now-20000);
});

test('Delayed tick settles the earlier reactor deadline once before later disconnects', () => {
  const {store:s,code,start,persistence}=fixture(); start();
  const r=s.state.rooms[code], g=r.game;
  const imp=g.members.findIndex(p=>p.role==='impostor');
  amongMove(g,imp,{type:'sabotage',kind:'reactor'},g.started+20000);
  r.deadline=g.sabotage.until;
  s.tick(g.started+150000);
  s.tick(g.started+160000);
  const saved=new StoreCore(persistence).state;
  assert.deepEqual(saved.rooms[code].winners,[r.players[imp]]);
  assert.equal(saved.users[r.players[imp]].coins,130);
  for (const id of r.players) assert.equal(saved.users[id].history.length,1);
});

test('Match timeout refunds before a later reactor expiry even if the tick is late', () => {
  const g=game();
  g.members.forEach(p=>p.lastSeen=g.expires-30000);
  amongMove(g,0,{type:'sabotage',kind:'reactor'},g.expires-30000);
  amongTick(g,g.expires+31000);
  assert.equal(g.draw,true);
  assert.equal(g.winner,null);
});

function voting() {
  const g=game();
  Object.assign(g.members[1],EMERGENCY);
  amongMove(g,1,{type:'emergency'},NOW+15000);
  amongMove(g,1,{type:'vote',target:0},NOW+30000);
  return g;
}

test('Meeting ballots resolve before later heartbeat losses on delayed tick', () => {
  const g=voting();
  amongTick(g,NOW+160000);
  assert.equal(g.winner,'crew');
  assert.equal(g.notice.ejected,0);
  assert.deepEqual(g.out,[]);
});

test('Tied vote ejects nobody and a delayed tick still processes subsequent abandonment', () => {
  const g=voting();
  amongMove(g,0,{type:'vote',target:1},NOW+31000);
  amongTick(g,NOW+160000);
  assert.deepEqual(g.notice,{ejected:null,at:NOW+60000});
  assert.equal(g.draw,true);
  assert.equal(g.out.length,4);
});

test('Impostor wins only at living parity after two legal kills in a four-seat round', () => {
  const g=game();
  amongMove(g,0,{type:'kill',target:1},NOW+20000);
  assert.equal(g.winner,null);
  amongMove(g,0,{type:'move',x:9,y:3},NOW+39000);
  amongMove(g,0,{type:'kill',target:2},NOW+40000);
  assert.equal(g.winner,'impostor');
  assert.equal(g.phase,'ended');
});

test('Last pending voter leaving resolves the remaining ballots immediately', () => {
  const g=voting();
  amongMove(g,0,{type:'vote',target:-1},NOW+31000);
  amongMove(g,2,{type:'vote',target:0},NOW+32000);
  amongMove(g,3,{type:'leave'},NOW+33000);
  assert.equal(g.winner,'crew');
  assert.equal(g.notice.ejected,0);
});

test('Actions cannot cross a pending deadline or revive an expired seat', () => {
  const g=voting(), until=g.meeting.until;
  assert.throws(()=>amongMove(g,0,{type:'vote',target:-1},until));
  amongTick(g,until);
  assert.equal(g.winner,'crew');
  const h=game();
  assert.throws(()=>amongMove(h,0,{type:'move',x:9,y:3},NOW+120000));
  assert.equal(h.members[0].lastSeen,NOW);
  const r=game();
  amongMove(r,0,{type:'sabotage',kind:'reactor'},NOW+20000);
  assert.throws(()=>amongMove(r,0,{type:'leave'},r.sabotage.until));
  amongTick(r,r.sabotage.until);
  assert.equal(r.winner,'impostor');
});

test('Kill targets must be numeric seats so the body can be reported', () => {
  const g=game();
  for (const target of ['1',[1]]) assert.throws(()=>amongMove(g,0,{type:'kill',target},NOW+20000));
  amongMove(g,0,{type:'kill',target:1},NOW+20000);
  amongMove(g,2,{type:'report',target:1},NOW+21000);
  assert.equal(g.phase,'meeting');
});

test('Truncated, duplicate or nonexistent task assignments cannot award crew victory', () => {
  for (const tasks of [[0],[0,1,1],[0,1,99]]) {
    const g=game();
    g.members[1].tasks=tasks;
    g.members.forEach(p=>p.completed=[...p.tasks]);
    amongTick(g,NOW+1000);
    assert.equal(g.winner,null);
  }
});
