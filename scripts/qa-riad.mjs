import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,renameSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/riad-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const b=await chromium.launch({channel:'msedge'});
const host=process.env.CATCH_HOST||'http://127.0.0.1:3111';
async function round(role,seed,quality){
 const viewport=role==='runner'?{width:405,height:878}:{width:390,height:844};
 const c=await b.newContext({viewport,hasTouch:true,recordVideo:{dir,size:viewport}});
 const p=await c.newPage(),errors=[],shots=[],start=Date.now(),stem=dir+'/'+role;
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 const write=(file,data)=>writeFileSync(stem+file+'.json',JSON.stringify(data,null,2));
 try{
  await p.goto(host+'/games/catch-run/index.html?route=kasbah&profile=1&training='+role+'&quality='+quality+'&seed='+seed);
  await p.waitForFunction(()=>window.game11RunnerState?.().state==='ready',null,{timeout:90000});
  const readyMs=Date.now()-start;

  await p.evaluate(role=>{
   const qa=window.riadQA={events:[],states:[],maxHands:0,frames:[]};
   const marks=[0,10000,30000,60000];
   window.riadPixels={};
   window.riadCapture=(canvas,t)=>{
    if(!window.riadPixels.gauntlet&&window.daylightReport.spring?.length>4&&window.game11RunnerState().hands){
     qa.gauntlet=t;window.riadPixels.gauntlet=canvas.toDataURL('image/png');
    }
    if(marks.length&&t>=marks[0]){
     const mark=marks.shift();qa.frames.push([mark,t]);
     window.riadPixels[mark]=canvas.toDataURL('image/png');
    }
   };
   let last=-500,lastLane=-500,lastAbility=-10000,lastShot=-4000;
   const key=k=>window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));
   const timer=setInterval(()=>{
    const g=window.game11RunnerState(),t=g.elapsed;
    if(['result','over'].includes(g.state)){clearInterval(timer);return}
    if(g.state!=='playing')return;
    qa.maxHands=Math.max(qa.maxHands,g.hands);
    if(t-last>=400){
     qa.states.push([t,g.hp,g.lane,g.character.clip,g.drawCalls,g.geometries,g.textures,g.pixelRatio,performance.memory?.usedJSHeapSize]);last=t;
    }
    const input=k=>{key(k);qa.events.push([t,k])};
    if(role==='runner'&&t-lastAbility>=10000&&t>600){input('q');lastAbility=t}
    if(role==='runner'&&t-lastShot>=8100&&t>4600){input('w');lastShot=t}
    if(role==='catcher'&&t<16000&&t-lastShot>2400){input(t%7200<2250?'e':'f');lastShot=t}
    if(role==='runner'&&g.hands&&t-lastLane>190&&g.y<.05){input('ArrowUp');lastLane=t}
    if(t-lastLane<240)return;
    const near=g.obstacles.filter(o=>o.z<1&&o.z> -13);
    if(near.some(o=>Math.abs(o.x-g.lane*g.laneSpacing)<1)){
     const safe=[0,-1,1].filter(l=>!near.some(o=>Math.abs(o.x-l*g.laneSpacing)<1));
     if(safe.length)input(safe[0]<g.lane?'ArrowLeft':'ArrowRight');
     else input('ArrowUp');
     lastLane=t;
    }else if(role==='runner'&&t>1800&&t%950<185){input('ArrowUp');lastLane=t}
    else if(t%8900>8480){input('ArrowDown');lastLane=t}
   },70);
  },role);
  await p.tap('#start',{timeout:30000});
  for(const mark of [0,10000,30000,60000,90000]){
   await p.waitForFunction(ms=>{const s=window.game11RunnerState();return (s.state==='playing'&&s.elapsed>=ms)||['over','result'].includes(s.state)},mark,{timeout:75000});
   const g=await p.evaluate(()=>window.game11RunnerState());
   const name=mark===90000?'end':String(mark/1000);
   const id=g.state==='playing'?name:'end';
   await p.screenshot({path:stem+'-'+id+'.png',timeout:30000});
   const png=await p.evaluate(k=>window.riadPixels[k],mark);
   if(png)writeFileSync(stem+'-canvas-'+name+'.png',Buffer.from(png.split(',')[1],'base64'));
   shots.push({mark,g,after:await p.evaluate(()=>window.game11RunnerState().elapsed)});
   const {world,qa}=await p.evaluate(()=>({world:window.daylightReport,qa:window.riadQA}));
   const frames=world.frames.filter(Number.isFinite).sort((a,b)=>a-b);
   const timing=[.5,.95,.99].map(q=>frames[Math.floor(q*frames.length)]);
   write('-world',world);write('-run',{role,seed,quality,readyMs,shots,qa,timing,errors});
   console.log(role,name,g.elapsed,g.hp,g.state,g.drawCalls,world.triangles,timing,errors.slice(0,2));
   if(g.state!=='playing')break;
  }
  const world=await p.evaluate(()=>window.daylightReport);
  const glove=await p.evaluate(()=>window.riadPixels.gauntlet);
  if(glove)writeFileSync(stem+'-gauntlet.png',Buffer.from(glove.split(',')[1],'base64'));
  assert.ok(['guard','blue','yellow','emerald'].every(id=>world.loaded['assets/'+id+'.glb']));
  assert.ok(Object.keys(world.loaded).some(p=>p.startsWith('modules/tram')));
  assert.equal(world.loaded['assets/emerald.glb'],world.people.emerald);
  if(quality==='high')assert.ok(Object.keys(world.loaded).some(path=>path.startsWith('modules/teal-door-facade.')));
  assert.ok(world.profile.dt.length>0&&world.profile.cpu.length>0&&world.profile.draws.some(n=>n>0));
  assert.deepEqual(world.missing,[]);
  assert.ok(world.placements.every(({solid:[min,max]})=>min[1]>=4||max[0]<=-3.55||min[0]>=3.55));
  assert.ok(world.maxError<.00001&&world.retracted);
  assert.deepEqual(errors,[]);
  await p.waitForFunction(()=>window.game11RunnerState().state==='over',null,{timeout:12000});
  await p.tap('#start',{timeout:15000});
  await p.waitForFunction(()=>window.game11RunnerState().state==='playing'&&window.game11RunnerState().elapsed<8000);
  console.log(role,'replay started');
  write('-replay',await p.evaluate(()=>window.game11RunnerState()));
 }finally{
  write('-errors',errors);
  const video=p.video();await c.close();renameSync(await video.path(),stem+'.webm');
 }
}
try{
 const results=[];
 for(const args of [['runner',23,'high'],['catcher',37,'low']])results.push(...await Promise.allSettled([round(...args)]));
 for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
}finally{await b.close()}
