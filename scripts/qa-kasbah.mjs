import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/kasbah-play-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
const viewport={width:405,height:878};
const context=await browser.newContext({viewport,hasTouch:true,recordVideo:{dir,size:viewport}});
const p=await context.newPage(),report=[],errors=[];
const shot=n=>p.screenshot({path:dir+'/'+n+'.png'});
p.on('pageerror',e=>errors.push(e.message));
p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])});
try{
  await p.goto('http://localhost:3111/');
  await p.waitForSelector('#auth');await shot('localhost');
  await p.goto('http://127.0.0.1:3112/');
  await p.fill('#username','r'+Date.now());await p.fill('#password',randomUUID());
  await p.tap('#auth .primary');
  await p.tap('.royal-games');await p.tap('[data-category=action]');
  const tile=p.locator('[data-arcade=kasbah]');await tile.scrollIntoViewIfNeeded();await shot('tile');await tile.tap();
  const f=await (await p.waitForSelector('iframe[src*="route=kasbah"]')).contentFrame();
  const state=()=>f.evaluate(()=>window.game11RunnerState());
  await f.waitForFunction(()=>window.game11RunnerState?.().state==='ready');
  await p.locator('.arcade-loading').waitFor({state:'hidden'});
  await shot('menu');
  await f.tap('#start');
  await f.waitForFunction(()=>window.game11RunnerState().distance>6);
  let s=await state();
  assert.equal(s.character.rig,'Rodin');assert.equal(s.actors.length,4);
  await shot('run');
  await f.tap('#kasbah button:first-child');
  s=await state();assert.ok(s.street[1][1]>s.elapsed);
  await shot('shield');
  await f.tap('#kasbah button:last-child');
  s=await state();assert.ok(s.street[1][2]>s.elapsed);
  await f.tap('[data-input=jump]');await shot('jump');
  await f.tap('#pause');assert.equal((await state()).state,'paused');await f.tap('#start');
  const frames=await f.evaluate(()=>new Promise(resolve=>{
    let last=performance.now(),dt=[];
    function tick(t){if(t>last)dt.push(t-last);last=t;
      if(dt.length>=55||window.game11RunnerState().state!=='playing')resolve(dt);
      else requestAnimationFrame(tick)}
    requestAnimationFrame(tick)
  }));
  frames.sort((a,b)=>a-b);
  report.push({role:s.role,draws:s.drawCalls,pixelRatio:s.pixelRatio,frames:frames.length,median:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)]});
  await f.waitForFunction(()=>window.game11RunnerState().state==='over',null,{timeout:102000});
  await shot('result');await f.tap('#switch-role');
  await f.waitForFunction(()=>location.search.includes('catcher')&&window.game11RunnerState?.().state==='ready');
  await f.tap('#start');await f.waitForFunction(()=>window.game11RunnerState().elapsed>2600);
  await f.tap('[data-input=shoot]');
  await f.waitForFunction(()=>window.game11RunnerState().hands>0);
  await shot('glove');s=await state();assert.equal(s.role,'catcher');
  report.push({role:s.role,draws:s.drawCalls,rig:s.character});
  await p.tap('[data-arcade-close]');await p.locator('iframe').waitFor({state:'detached'});
  assert.deepEqual(errors,[]);console.log('PASS',report);
}catch(e){await shot('failure');throw e}
finally{writeFileSync(dir+'/report.json',JSON.stringify({report,errors},null,2));await context.close();await browser.close()}
