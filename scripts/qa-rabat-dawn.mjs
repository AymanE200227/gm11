import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/dawn-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
const errors=[],report=[];
const hi=process.argv.includes('--high');
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:hi?2:1});
page.setDefaultTimeout(30000);
page.on('pageerror',err=>errors.push(err.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))});
page.on('response',r=>{if(r.status()>=400)errors.push([new URL(r.url()).pathname,r.status()])});
const shot=name=>page.screenshot({path:dir+'/'+name+'.png',scale:'device'});
try{
  await page.goto(hi?'http://127.0.0.1:3112/':'http://localhost:3112/');
  await page.locator('[data-preview-control]').waitFor();
  await page.fill('#username','d'+Date.now());await page.fill('#password',randomUUID());
  await page.locator('#auth .primary').tap();
  await page.locator('.royal-lobby').waitFor();
  if(hi){
    await page.evaluate(async()=>{
      const r=await fetch('/api/cosmetic-settings',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('game11-token:'+location.origin)},body:JSON.stringify({quality:'high',finish:'soft',motion:true})});
      if(!r.ok)throw Error('quality failed');
    });
    await page.reload();
  }
  await page.locator('.royal-games').tap();
  await page.locator('[data-category="action"]').tap();
  const tile=page.locator('[data-arcade="rabat-dawn"]');
  await tile.scrollIntoViewIfNeeded();await page.waitForTimeout(400);await shot('tile');await tile.tap();
  const f=await (await page.waitForSelector('iframe[src*="route=dawn"]')).contentFrame();
  const state=()=>f.evaluate(()=>{const {state,distance,drawCalls,geometries,textures,pixelRatio,lane,y}=window.game11RunnerState();
    const {width,height}=document.querySelector('canvas');return {state,distance,drawCalls,geometries,textures,pixelRatio,lane,y,width,height}});
  await f.waitForFunction(()=>window.game11RunnerState?.().state==='ready');
  await page.locator('.arcade-loading').waitFor({state:'hidden'});
  console.log('CSS sizes',await page.locator('iframe').boundingBox(),await f.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]));await shot('menu');console.log('layout after',await state());
  await f.locator('#start').tap();
  await f.waitForFunction(()=>window.game11RunnerState().distance>8);
  await shot('run');
  const running=await state();report.push(running);console.log(running);
  if(hi)assert.equal(running.pixelRatio,2);
  await f.tap('[data-input=right]');
  await f.waitForFunction(()=>window.game11RunnerState().lane===1);
  await f.tap('[data-input=jump]');
  await f.waitForFunction(()=>window.game11RunnerState().y>.3);
  await shot('jump');
  await f.tap('#pause');assert.equal((await state()).state,'paused');
  await f.tap('#start');
  await page.setViewportSize({width:1120,height:650});
  await page.waitForTimeout(650);await shot('wide');
  await f.tap('#audio-toggle');await f.tap('#audio-toggle');
  await page.setViewportSize({width:390,height:844});
  await f.waitForFunction(()=>window.game11RunnerState().state==='over',null,{timeout:65000});
  await shot('end');
  await f.tap('#start');await f.waitForFunction(()=>window.game11RunnerState().state==='playing');
  report.push(await state());
  await page.locator('[data-arcade-close]').tap();
  await page.locator('iframe').waitFor({state:'detached'});
  await tile.waitFor();assert.deepEqual(errors,[]);
  console.log('PASS launch, controls, pause, rotate, mute toggle, result, replay, exit');
}catch(e){await shot('failure');console.error(errors.slice(0,5));throw e}
finally{writeFileSync(dir+'/report.json',JSON.stringify({report,errors},null,2));await browser.close()}


