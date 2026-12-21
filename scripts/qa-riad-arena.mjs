import {createRequire} from 'node:module';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/arena-comparison-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
try{
for(const file of (process.argv.includes('--weapon')?['haft']:['index-648','index-duel'])){
 const p=await browser.newPage({viewport:{width:920,height:510},hasTouch:true});
 p.setDefaultTimeout(18000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 try{
  const review=file==='haft';
  await p.goto('http://127.0.0.1:'+(review?34131:3113)+'/games/game11-arena/'+(review?'index-duel':file)+'.html?bots=0');
  await p.waitForFunction(()=>window.game11ArenaState?.().state==='ready');
  await p.selectOption('#weapon','axe');await p.tap('#start');
  await p.waitForFunction(()=>window.game11ArenaState().phase==='running');
  if(review)await p.screenshot({path:dir+'/stance.png'});
  await p.keyboard.down('d');
  await p.waitForFunction(()=>{const [a,b]=window.game11ArenaState().members;return Math.abs(b.x-a.x)<1.32});
  await p.keyboard.up('d');
  await p.keyboard.press('j');await p.waitForTimeout(review?300:168);
  await p.screenshot({path:dir+'/'+file+'.png'});
  await p.waitForTimeout(450);
  const g=await p.evaluate(()=>window.game11ArenaState());
  console.log(file,g.members.map(m=>[m.hp,m.x]),g.drawCalls,g.events.map(e=>e.type),errors);
  writeFileSync(dir+'/'+file+'.json',JSON.stringify({g,errors},null,2));
  assert.equal(g.events.filter(e=>e.type==='hit').length,1);
  assert.deepEqual(errors,[]);
 }catch(e){console.error(file,e.message,errors);process.exitCode=1;await p.screenshot({path:dir+'/'+file+'-error.png'})}
 finally{await p.close()}
}
}finally{await browser.close()}
