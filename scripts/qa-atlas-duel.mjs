import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/atlas-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
const p=await browser.newPage({viewport:{width:900,height:500},hasTouch:true});
const errors=[],network=[],pending=[];
p.setDefaultTimeout(18000);
p.on('pageerror',e=>errors.push(e.message));
const sha=b=>createHash('sha256').update(b).digest('hex');
p.on('response',r=>{
  const path=new URL(r.url()).pathname;
  if(r.status()>=400)errors.push([path,r.status()]);
  if(path.startsWith('/api/')||!path.match(/\.(html|js|css)$|^\/$/))return;
  pending.push(r.body().then(b=>{
    const local=readFileSync('web'+(path==='/'?'/index.html':path));
    network.push({path,mime:r.headers()['content-type'],sha:sha(b),matches:sha(local)===sha(b)});
  }).catch(e=>errors.push([path,e.message])));
});
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'});
try{
  // Observe the existing master output in QA. No second playback path.
  await p.addInitScript(()=>{
    if(!location.pathname.endsWith('/index-duel.html'))return;
    const connect=AudioNode.prototype.connect;
    const audio=window.outputProbe={contexts:0,peak:0};
    AudioNode.prototype.connect=function(destination,...rest){
      if(destination===this.context.destination){
        audio.contexts++;
        const meter=this.context.createAnalyser();
        meter.fftSize=1024;
        const pcm=new Float32Array(meter.fftSize);
        connect.call(this,meter);
        const measure=()=>{
          if(this.context.state==='closed')return;
          meter.getFloatTimeDomainData(pcm);
          for(const v of pcm)audio.peak=Math.max(audio.peak,Math.abs(v));
          requestAnimationFrame(measure);
        };
        measure();
      }
      return connect.call(this,destination,...rest);
    };
  });
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  await p.goto('http://localhost:3112/');
  await p.fill('#username','a'+Date.now());
  await p.fill('#password',randomUUID());
  await p.locator('#auth .primary').tap();
  await p.locator('.royal-lobby').waitFor();await p.reload();
  await p.locator('.royal-games').click();
  await p.locator('[data-category="action"]').click();
  const tile=p.locator('[data-arcade="atlas-duel"]');
  await tile.scrollIntoViewIfNeeded();await p.waitForTimeout(550);await shot('catalog');
  await tile.click();
  const frame=await (await p.waitForSelector('iframe[src*="index-duel"]')).contentFrame();
  const state=()=>frame.evaluate(()=>window.game11ArenaState());
  await frame.waitForFunction(()=>window.game11ArenaState?.().state==='ready');
  await frame.locator('#weapon').selectOption('axe');
  await p.locator('.arcade-loading').waitFor({state:'hidden'});await shot('setup');
  await frame.locator('#start').tap();
  await frame.waitForFunction(()=>window.game11ArenaState().phase==='running');
  await frame.locator('canvas').click();
  await p.keyboard.down('d');
  await frame.waitForFunction(()=>{const [a,b]=window.game11ArenaState().members;return b.x-a.x<1.28});
  await p.keyboard.up('d');await p.keyboard.press('j');
  await p.waitForTimeout(155);await shot('swing');
  const first=await state();
  console.log('start',first.phase,first.members.map(m=>[m.x,m.hp,m.weapon]));
  await frame.locator('#pause').tap();assert.equal((await state()).state,'paused');
  await frame.locator('#start').tap();
  for(let i=0;i<30;i++){
    const s=await state();
    if(s.state==='finished')break;
    const [a,b]=s.members;
    if(Math.abs(a.x-b.x)>1.32)await p.keyboard.down(a.x<b.x?'d':'a');
    else{await p.keyboard.up('d');await p.keyboard.up('a')}
    if(await frame.locator('[data-command=attack]').isEnabled())await p.keyboard.press('j');
    await p.waitForTimeout(450);
  }
  await p.keyboard.up('d');await p.keyboard.up('a');
  await frame.waitForFunction(()=>window.game11ArenaState().state==='finished',null,{timeout:22000});
  const end=await state();console.log('result',end.phase,end.winner,end.members.map(m=>m.hp));
  const audio=await frame.evaluate(()=>window.outputProbe);
  console.log('Duel audio',audio);
  assert.equal(audio.contexts,1);
  assert.ok(audio.peak>0 && audio.peak<1);
  await shot('result');assert.ok(end.members.some(m=>m.hp===0));
  await frame.locator('#start').tap();
  await frame.waitForFunction(()=>window.game11ArenaState().phase==='running');
  assert.deepEqual((await state()).members.map(m=>m.hp),[100,100]);
  await p.locator('[data-arcade-close]').click();
  await p.locator('iframe').waitFor({state:'detached'});
  await p.locator('[data-arcade="game11-arena"]').click();
  const old=await (await p.waitForSelector('iframe[src*="game11-arena/index-648"]')).contentFrame();
  await old.waitForFunction(()=>window.game11ArenaState?.().state==='ready');
  await p.locator('[data-arcade-close]').click();
  await p.locator('iframe').waitFor({state:'detached'});
  await Promise.all(pending);
  assert.equal(network.filter(r=>!r.matches).length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS fresh login, reload, duel, pause, KO, replay, original Arena, exit, hashes',network.length);
} catch(e){await shot('failure');console.error(errors.slice(0,5));throw e}
finally{writeFileSync(dir+'/network.json',JSON.stringify({network,errors},null,2));await browser.close()}
