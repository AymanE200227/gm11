import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/lama-routes-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
const errors=[],network=[],pending=[];
p.setDefaultTimeout(18000);
p.on('pageerror',e=>errors.push(e.message));
const sha=b=>createHash('sha256').update(b).digest('hex');
async function digest(stream){
  const hash=createHash('sha256');
  for await(const chunk of stream)hash.update(chunk);
  return hash.digest('hex');
}
const large=new Map();
p.on('response',r=>{
  const path=new URL(r.url()).pathname;
  if(r.status()>=400)errors.push([path,r.status()]);
  if(r.request().method()!=='GET'||path.startsWith('/api/')||!path.match(/\.(html|js|css|data|wasm|glb|webp)$|^\/$/))return;
  if(/\.(wasm|data|glb|webp)$/.test(path)){
    if(r.status()===200&&new URL(r.url()).origin==='http://127.0.0.1:3113')large.set(path,r.url());
    return;
  }
  pending.push(r.body().then(b=>{
    const local=readFileSync('web'+(path==='/'?'/index.html':path));
    network.push({path,mime:r.headers()['content-type'],sha:sha(b),matches:sha(local)===sha(b)});
  }).catch(e=>errors.push([path,e.message])));
});
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'});
async function boards(){
  await p.locator('[data-category="board"]').tap();
  for(const game of ['xo','chess','parcheesi']){
    const tile=p.locator('[data-arcade="palace-'+game+'"]');
    await tile.tap();
    const f=await (await p.waitForSelector('iframe[src*="palace-practice.html"]')).contentFrame();
    await p.locator('.arcade-loading').waitFor({state:'hidden'});
    const status=f.locator('.practice-status strong');
    if(game==='xo'){
      for(const cell of [0,4,1,5,2,6,3])await f.tap('[data-xo="'+cell+'"]');
      assert.match(await status.innerText(),/ربح X/);
    }else if(game==='chess'){
      for(const sq of ['f2','f3','e7','e5','g2','g4','d8','h4'])await f.tap('[data-square="'+sq+'"]');
      assert.match(await status.innerText(),/كش مات/);
    }else{
      // Real roll source and legal UI moves. Exercise the long round through
      // DOM buttons without waiting for every cosmetic die animation.
      await f.tap('[data-roll]');
      const actions=await f.evaluate(async()=>{
        for(let n=0;n<2500;n++){
          const button=document.querySelector('[data-token]:enabled')||document.querySelector('[data-roll]:enabled');
          if(!button)return n;
          button.click();
          if(n%10===0)await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        throw Error('Round did not end');
      });
      console.log('Parcheesi button actions',actions);
      assert.match(await status.innerText(),/ربح/);
    }
    await p.waitForTimeout(950);
    console.log(game,await status.innerText());
    await shot(game+'-end');
    await f.tap('[data-reset]');await f.tap('[data-new]');
    assert.match(await status.innerText(),/النوبة/);
    if(game==='xo')assert.equal(await f.locator('[data-xo]:enabled').count(),16);
    if(game==='chess')assert.equal(await f.locator('.chess-piece').count(),32);
    if(game==='parcheesi')assert.ok(await f.locator('[data-roll]').isEnabled());
    await p.locator('[data-arcade-close]').tap();
    await p.locator('iframe').waitFor({state:'detached'});
    await tile.waitFor();
  }
}
try{
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  await p.goto('http://localhost:3112/');
  await p.fill('#username','a'+Date.now());
  await p.fill('#password',randomUUID());
  await p.locator('#auth .primary').tap();
  await p.locator('.royal-lobby').waitFor();await p.reload();
  await p.locator('.royal-games').click();
  if(process.argv.includes('--boards')){
    await boards();
    await Promise.all(pending);
    assert.ok(network.every(r=>r.matches));assert.deepEqual(errors,[]);
    console.log('PASS board end, replay and exit',network.length);
  }else{
  await p.locator('[data-category="action"]').click();
  for(const [id,entry] of [
    ['subway-runner','subway-runner/index-648.html'],
    ['sale-tram-unity','moroccan-rail-runner/unity-sale/index.html']
  ]){
    const tile=p.locator('[data-arcade="'+id+'"]');
    await tile.click();
    const frame=await (await p.waitForSelector('iframe[src*="'+entry+'"]')).contentFrame();
    assert.equal(new URL(frame.url()).origin,'http://127.0.0.1:3113');
    console.log(id,frame.url().split('?')[0]);
    assert.equal(p.frames().length,2);
    await p.locator('.arcade-loading').waitFor({state:'hidden',timeout:90000});
    if(id==='subway-runner'){
      await frame.locator('#start:enabled').tap();
      await frame.waitForFunction(()=>window.game11RunnerState?.().state==='playing');
      await frame.locator('canvas').first().focus();
      await p.keyboard.press('ArrowLeft');
      await frame.waitForFunction(()=>window.game11RunnerState().x<-.3);
      await p.keyboard.press('ArrowUp');
      await frame.waitForFunction(()=>window.game11RunnerState().y>.3);
    }else{
      await frame.waitForFunction(()=>!!window.game11Unity);
      await p.waitForTimeout(2200);
      await shot('unity-menu');
      await frame.locator('#unity-canvas').tap({position:{x:154,y:717}});
      await p.waitForTimeout(3000);
    }
    await shot(id);
    await Promise.race([Promise.all(pending),delay(10000,'timeout',{ref:false})]).then(value=>assert.notEqual(value,'timeout'));
    await p.locator('[data-arcade-close]').click();
    await p.locator('iframe').waitFor({state:'detached'});
    await tile.waitFor();
    console.log('Returned from',id);
  }
  for(const [path,url] of large){
    const r=await fetch(url,{signal:AbortSignal.timeout(45000)});
    assert.ok(r.ok);
    const [remote,local]=await Promise.all([digest(r.body),digest(createReadStream('web'+path))]);
    network.push({path,mime:r.headers.get('content-type'),sha:remote,matches:local===remote,method:'separate streamed GET'});
  }
  for(const ext of ['wasm','data'])assert.ok([...large.keys()].some(path=>path.endsWith('SaleTram.'+ext)));
  assert.equal(network.filter(r=>!r.matches).length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS practice, Unity, return, hashes',network.length);
  }
} catch(e){await shot('failure');console.error(errors.slice(0,5));throw e}
finally{writeFileSync(dir+'/network.json',JSON.stringify({network,errors},null,2));await browser.close()}
