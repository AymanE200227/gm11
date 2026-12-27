// Run on an idle host. This samples real animation callbacks without
// screenshots, injected clocks, synthetic frames or GPU readbacks.
// CATCH_HOST=http://localhost:3111/games/catch-run/ node scripts/qa-catch-pacing.mjs
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const software=!!process.env.CATCH_SOFTWARE;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
 args:software?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]});
const base=process.env.CATCH_HOST||'http://localhost:3111/games/catch-run/';
const urls=process.env.CATCH_BEFORE?[process.env.CATCH_BEFORE,base]:[base];
const duration=Number(process.env.CATCH_MS||15000);
try{
 for(const role of ['runner','catcher'])for(const url of urls){
  const p=await browser.newPage({viewport:{width:360,height:728},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await p.goto(url+'?route=kasbah&quality=smooth&training='+role+'&seed=23&profile=1&frames=0');
  await p.waitForFunction(()=>window.game11RunnerState?.().state==='ready',null,{timeout:90000});
  await p.evaluate(()=>document.querySelector('#start').click());
  await p.waitForFunction(()=>window.game11RunnerState().elapsed>=2500,null,{timeout:90000});
  const data=await p.evaluate(async duration=>{
   const d=daylightReport,stats=d.profile,first=stats.dt.length;
   await new Promise(resolve=>setTimeout(resolve,duration));
   const dt=stats.dt.slice(first);
   const draws=stats.draws.slice(first+1);
   const sum=dt.reduce((a,b)=>a+b,0);
   const canvas=document.querySelector('#scene canvas');
   return {bundle:d.bundle.slice(0,16),width:canvas.width,height:canvas.height,
    frames:dt.length,fps:dt.length*1000/sum,p95:dt.sort((a,b)=>a-b)[Math.ceil(dt.length*.95)-1],
    over50ms:dt.filter(ms=>ms>50).length,
    meanDraws:draws.reduce((a,b)=>a+b,0)/draws.length,peakDraws:Math.max(...draws),
    missing:d.missing,state:game11RunnerState().state};
  },duration);
  console.log(JSON.stringify({software,role,...data}));
  assert.deepEqual(errors,[]);assert.deepEqual(data.missing,[]);
  assert.ok(data.frames>0);assert.equal(data.state,'playing');
  await p.close();
 }
}finally{await browser.close()}
