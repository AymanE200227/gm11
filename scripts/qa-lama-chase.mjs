import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const mode=process.argv[2]||'chase';
assert.ok(['chase','arena','race'].includes(mode));
const arena=mode==='arena',folder=arena?'game11-arena':'subway-runner';
const dir='output/playwright/lama-'+mode+'-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
const pages=[],errors=[],matches=[],pending=[];
const shot=(i,name)=>pages[i].screenshot({path:dir+'/'+name+'-'+i+'.png'});
const sha=b=>createHash('sha256').update(b).digest('hex');
const api=(page,route,body)=>page.evaluate(async([route,body])=>{
  const r=await fetch('/api/rooms/'+route,{headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('game11-token:'+location.origin)},method:body?'POST':'GET',body:JSON.stringify(body)});
  if(!r.ok)throw Error('Room request '+r.status);
  return r.json();
},[route,body]);
try{
  for(let i=0;i<2;i++){
    const p=await browser.newPage({viewport:arena?{width:900,height:500}:{width:390,height:844},hasTouch:true});
    pages.push(p);p.setDefaultTimeout(25000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{
      const path=new URL(r.url()).pathname;
      if(r.status()>=400)errors.push([path,r.status()]);
      if(!['game.js','index-648.html'].some(name=>path==='/games/'+folder+'/'+name))return;
      pending.push(r.body().then(b=>matches.push({i,path,mime:r.headers()['content-type'],sha:sha(b),match:sha(b)===sha(readFileSync('web'+path))})).catch(e=>errors.push(e.message)));
    });
    await p.goto('http://localhost:3112/');
    await p.fill('#username','c'+Date.now());
    await p.fill('#password',randomUUID());
    await p.locator('#auth .primary').tap();
    await p.locator('.royal-lobby').waitFor();
  }
  const [host,guest]=pages;
  for(const selector of ['.royal-games','[data-category="action"]','[data-game="'+mode+'"]','[data-create="'+mode+'"]','#create .primary'])await host.locator(selector).tap();
  const id=await host.locator('.waiting .code').innerText();
  await api(guest,id+'/join',{});
  await guest.reload();
  await guest.locator('[data-room="'+id+'"]').first().tap();
  const frames=await Promise.all(pages.map(async p=>{
    const frame=await (await p.waitForSelector('#chase-stage iframe')).contentFrame();
    if(arena)await frame.locator('#start:enabled').tap();
    await frame.waitForFunction(a=>(a?window.game11ArenaState:window.game11RunnerState)?.().phase==='running',arena,{timeout:70000});
    const url=new URL(frame.url());
    assert.equal(url.pathname,'/games/'+folder+'/index-648.html');
    assert.equal(url.searchParams.get('mode'),mode);
    assert.equal(url.searchParams.get('online'),'1');
    return frame;
  }));
  const seats=[];
  if(mode!=='chase'){
    const state=()=>Promise.all(frames.map(f=>f.evaluate(a=>(a?window.game11ArenaState:window.game11RunnerState)(),arena)));
    const start=await state();
    assert.deepEqual(start.map(s=>s.seat),[0,1]);
    assert.ok(start.every(s=>s.online));
    if(arena){
      await frames[0].locator('canvas').first().click();
      await host.keyboard.down('d');
      await frames[0].waitForFunction(()=>{const [a,b]=window.game11ArenaState().members;return Math.abs(b.x-a.x)<1.3});
      await host.keyboard.up('d');
      await frames[0].tap('[data-command=attack]');
      await frames[1].waitForFunction(()=>window.game11ArenaState().members[1].hp<100);
      seats.push(...(await state()).map(s=>({seat:s.seat,hp:s.members.map(m=>m.hp)})));
    }else{
      await frames[0].tap('[data-input="right"]');
      await frames[1].tap('[data-input="left"]');
      await Promise.all(frames.map(f=>f.waitForFunction(()=>window.game11RunnerState().ack>0)));
      const {game}=await api(host,id);
      assert.deepEqual(game.members.map(m=>m.lane),[1,-1]);
      seats.push(...game.members.map(m=>({role:m.role,health:m.health,lane:m.lane})));
    }
    console.log(mode,seats);
    await Promise.all(pages.map((_,i)=>shot(i,'playing')));
    await host.locator('[data-do="leave"]').click();
    await host.locator('[data-do="confirm-leave"]').click();
    await guest.locator('#chase-rematch').waitFor();
  }else for(let leg=0;leg<2;leg++){
    const states=await Promise.all(frames.map(f=>f.evaluate(()=>window.game11RunnerState())));
    const r=states[0].runner;
    assert.deepEqual(states.map(s=>s.seat),[0,1]);
    assert.equal(states[1].runner,r);
    assert.ok(states.every(s=>s.online));
    const game=(await api(host,id)).game;
    assert.equal(game.members[1-r].character,'classic');
    seats.push({leg:game.leg,runner:r,characters:game.members.map(m=>m.character)});
    console.log(seats.at(-1));
    const ack=states[r].ack||0;
    await frames[r].tap('[data-input="right"]');
    await frames[r].waitForFunction(n=>window.game11RunnerState().ack>n,ack);
    await Promise.all(pages.map((_,i)=>shot(i,'leg'+game.leg)));
    if(!leg)await Promise.all(frames.map(f=>f.waitForFunction(old=>{const g=window.game11RunnerState();return g.phase==='running'&&g.runner!==old},r,{timeout:58000})));
  }
  if(mode==='chase')await Promise.all(pages.map(p=>p.locator('#chase-rematch').waitFor({timeout:53000})));
  const end=await api(guest,id);
  assert.equal(end.status,'finished');
  if(mode==='chase')assert.equal(end.game.legResults.length,2);
  else assert.equal(end.game.winner,1);
  await shot(1,'finish');
  await Promise.all(pending);
  assert.ok(matches.length>=4&&matches.every(m=>m.match));
  assert.deepEqual(errors,[]);
  writeFileSync(dir+'/results.json',JSON.stringify({seats,matches,results:end.game.legResults,errors},null,2));
  console.log('PASS',mode,end.game.reason);
}catch(e){
  console.error(errors.slice(0,4));
  await Promise.allSettled(pages.map((_,i)=>shot(i,'failure')));
  throw e;
}finally{await browser.close()}
