import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/emerald-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const b=await chromium.launch({channel:'msedge'});
const viewport={width:405,height:878};
const c=await b.newContext({viewport,hasTouch:true,recordVideo:{dir,size:viewport}});
const p=await c.newPage(),errors=[],states=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',e=>{if(/unavailable|error/i.test(e.text()))console.log(e.text().slice(0,180))});
p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
try{
await p.goto('http://127.0.0.1:34130/games/subway-runner/index-648.html?route=kasbah&quality='+(process.env.REVIEW_QUALITY||'high'));
await p.waitForFunction(()=>window.game11RunnerState?.().state==='ready');
await p.tap('#start');
await p.waitForFunction(()=>window.game11RunnerState().distance>6);
for(const [name,key] of [['run',null],['jump','[data-input=jump]'],['boost','#kasbah button:last-child'],['slide','[data-input=slide]']]){
 if(name==='boost')await p.waitForFunction(()=>window.game11RunnerState().character.clip==='Run');
 if(key)await p.tap(key,{timeout:3000});
 await p.waitForTimeout(220);
 const s=await p.evaluate(()=>window.game11RunnerState());
 console.log(name,s.character);states.push(s);
 await p.screenshot({path:dir+'/'+name+'.png'});
 if(name==='boost')assert.equal(s.character.clip,'Sprint');
 assert.equal(s.character.rig,'Emerald review');
 assert.ok(s.character.root.every(v=>Math.abs(v)<.0001));
}
const world=await p.evaluate(()=>window.daylightReport);
writeFileSync(dir+'/world.json',JSON.stringify(world,null,2));
assert.ok(world.loaded['modules/hassan-tower-lod.glb']&&(world.loaded['modules/tram.glb']||world.loaded['modules/tram-lod.glb']));
assert.deepEqual(world.missing,[]);
assert.deepEqual(errors,[]);
}finally{writeFileSync(dir+'/report.json',JSON.stringify({states,errors}));await c.close();await b.close()}

