import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({channel:'msedge'});
const dir='output/playwright/catalog-'+Date.now();
const url=process.argv[2]||'http://127.0.0.1:3111';
mkdirSync(dir,{recursive:true});console.log(dir);
const p=await browser.newPage({viewport:{width:414,height:896},hasTouch:true});
const errors=[],network=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,180))});
p.on('response',r=>{
 const path=new URL(r.url()).pathname;
 if(path.includes('catch-run'))network.push([path,r.status(),r.headers()['cache-control']]);
 if(r.status()>=400){errors.push([path,r.status()]);console.log(path,r.status())}
});
p.setDefaultTimeout(45000);
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'});
try{
 await p.goto(url);
 await p.locator('#username').waitFor();await shot('signed-out');
 await p.fill('#username','ri'+Date.now());await p.fill('#password',randomUUID());await p.tap('#auth .primary');
 await p.locator('.royal-games').click();await p.locator('[data-category="action"]').click();
 const tile=p.locator('[data-arcade="catch-run"]');await tile.scrollIntoViewIfNeeded();
 await p.waitForTimeout(450);await shot('catalog');
 assert.equal(network.filter(([s])=>s.endsWith('.glb')).length,0);
 for(let i=0;i<2;i++){
  await tile.click();
  const el=await p.waitForSelector('iframe[src*="catch-run"]');
  const f=await el.contentFrame();
  await f.waitForFunction(()=>window.game11RunnerState?.().state==='ready');
  await p.waitForSelector('.arcade-ready');
  assert.equal(await p.evaluate(()=>document.body.dataset.catchFocus),'true');
  if(!i)await shot('setup');
  if(i){
   await f.click('#switch-role');
   await f.waitForURL(/training=catcher/);
   await f.waitForFunction(()=>window.game11RunnerState?.().state==='ready');
  }
  await f.tap('#start');
  await f.waitForFunction(()=>window.game11RunnerState().elapsed>1500);
  const state=await f.evaluate(()=>({g:window.game11RunnerState(),w:window.daylightReport}));
  console.log(state.g.role,state.g.state,state.g.character,state.w.triangles,state.w.missing);
  assert.equal(state.g.seat,i?0:1);
  assert.ok(Object.keys(state.w.loaded).length>=20);
  if(state.w.quality!=='low'){
   assert.ok(Object.keys(state.w.loaded).some(path=>path.startsWith('modules/teal-door-facade.')));
  }
  await shot(i?'catcher':'runner');
  await f.tap('#pause');await f.waitForFunction(()=>window.game11RunnerState().state==='paused');
  await f.tap('#start');await f.waitForFunction(()=>window.game11RunnerState().state==='playing');
  await p.tap('[data-arcade-close]');
  await p.waitForFunction(()=>!document.body.dataset.catchFocus&&!document.querySelector('.arcade-dialog iframe'));
  await tile.waitFor();
 }
 await shot('returned');
 console.log('exited, requests',network.length,'errors',errors);
 assert.equal(errors.filter(e=>typeof e==='string'||e[0].includes('catch-run')).length,0);
} catch(e){await shot('error').catch(()=>{});throw e}
finally{writeFileSync(dir+'/network.json',JSON.stringify({network,errors},null,2));await browser.close()}
