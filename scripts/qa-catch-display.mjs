// Deterministic comparison, not a device timing benchmark. Serve web/ locally.
// CATCH_HOST=http://127.0.0.1:3111 node scripts/qa-catch-display.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const host=process.env.CATCH_HOST||'http://127.0.0.1:3111';
const dir='output/playwright/catch-display-'+Date.now();
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
 args:process.env.CATCH_SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]});
async function round(quality,role,frames=false){
 const label=quality+'-'+role+(frames?'-legacy-frames-flag':'');
 const p=await browser.newPage({viewport:{width:360,height:728},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 try{
  await p.goto(host+'/games/catch-run/index.html?route=kasbah&profile=1&seed=23&stats=1&training='+role+'&quality='+quality+'&frames='+Number(frames));
  await p.waitForFunction(()=>window.game11RunnerState?.().state==='ready',null,{timeout:90000});
  assert.equal(await p.locator('#catch-quality').inputValue(),quality);
  await p.evaluate(()=>{
   let time=performance.now(),id=50000;
   const queue=new Map(),cancel=window.cancelAnimationFrame.bind(window);
   performance.now=()=>time;
   window.cancelAnimationFrame=k=>{if(!queue.delete(k))cancel(k)};
   window.requestAnimationFrame=fn=>{queue.set(++id,fn);return id};
   window.advance=ms=>{
    time+=ms;
    const pending=[...queue.values()];queue.clear();
    pending.forEach(fn=>fn(time));
   };
   document.querySelector('#start').click();
  });
  await p.waitForFunction(()=>game11RunnerState().state==='playing',null,{polling:100});
  const data=await p.evaluate(()=>{
   for(let i=0;i<12;i++)advance(17);
   const d=daylightReport;
   return {t:game11RunnerState().elapsed,triangles:d.profile.triangles,draws:d.profile.draws,
    mobile:d.mobile,size:[document.querySelector('canvas').width,document.querySelector('canvas').height],resolution:d.resolution,missing:d.missing,bundle:d.bundle,actors:Object.keys(d.people).filter(k=>d.loaded['assets/'+k+'.glb']===d.people[k]),
    continuous:d.continuousGeometry,atlas:d.atlas,
    clear:d.placements.every(({solid:[a,b]})=>a[1]>=4||b[0]<=-3.55||a[0]>=3.55)};
  });
  assert.equal(data.t,200);
  assert.equal(data.actors.length,4);
  assert.ok(data.clear);
  assert.equal(data.continuous,true);
  if(quality==='smooth'||quality==='adaptive')assert.ok(Math.max(...data.draws)<50,'mobile opening draw budget for '+label);
  assert.deepEqual(data.missing,[]);
  if(quality==='smooth'||quality==='adaptive'){
   assert.deepEqual(data.size,[540,1092]);
   assert.ok(data.atlas.realGeometry&&data.atlas.modules>0);
  }
  if(quality==='adaptive'){
   const r=data.resolution;
   assert.ok(!r.fallback&&!r.shaderError);
   assert.deepEqual([r.width,r.height,r.w,r.h],[540,1092,454,917]);
   assert.equal(r.rendered+r.projected,12);
   assert.equal(r.projected,0);assert.equal(r.projectionEnabled,false);
  }else assert.equal(data.resolution,undefined);
  const capture=await p.evaluate(()=>{
   window.riadCapture=c=>window.snap=c.toDataURL();
   advance(17);
   if(daylightReport.resolution?.projectionEnabled)advance(17);
   delete window.riadCapture;
   return window.snap.split(',')[1];
  });
  writeFileSync(dir+'/'+label+'.png',Buffer.from(capture,'base64'));
  writeFileSync(dir+'/'+label+'.json',JSON.stringify(data,null,2));
  await p.evaluate(()=>document.querySelector('#pause').click());
  assert.equal(await p.evaluate(()=>game11RunnerState().state),'paused');
  await p.evaluate(()=>document.querySelector('#pause').click());
  await p.keyboard.press('ArrowUp');
  const resumed=await p.evaluate(()=>{advance(17);advance(17);return [game11RunnerState().state,daylightReport.resolution]});
  assert.equal(resumed[0],'playing');
  if(frames)assert.equal(resumed[1].projected,0);
  await p.setViewportSize({width:390,height:765});
  if(quality==='adaptive'){
   await p.waitForFunction(()=>daylightReport.resolution.width===585&&daylightReport.resolution.height===1147,null,{polling:100});
   assert.ok(await p.evaluate(()=>!daylightReport.resolution.fallback));
  }
  await p.goto('about:blank');
  assert.deepEqual(errors,[]);
  const mean=data.triangles.reduce((a,b)=>a+b)/data.triangles.length;
  console.log(label,data.bundle.slice(0,16),mean,Math.max(...data.draws),data.resolution);
  return mean;
 }finally{await p.close()}
}
try{
 console.log(dir);
 await round('adaptive','runner',true);
 const high=await round('high','catcher');
 const adaptive=await round('adaptive','catcher');
 assert.ok(adaptive<high);
 await round('adaptive','runner');
 await round('smooth','runner');
 await round('standard','catcher');
}finally{await browser.close()}
