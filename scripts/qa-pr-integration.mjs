// Isolated local API, accelerated server clock. No production endpoints.
import fs from 'node:fs';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
if(process.env.QA_ENTRY){
  const now=Date.now;
  let elapsed=0;
  Date.now=()=>now()+elapsed;
  process.on('message',ms=>{elapsed+=ms;process.send('advanced')});
  await import(pathToFileURL(process.env.QA_ENTRY));
}else{
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
  fs.mkdirSync('output/playwright',{recursive:true});
  const dir=fs.mkdtempSync(path.resolve('output/playwright/pr-'));
  console.log(dir);
  const lama=process.argv.includes('--lama');
  const browser=await chromium.launch({channel:process.env.QA_BROWSER||'msedge',
    args:lama?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']:[]});
  try{
    const polish=process.argv.includes('--polish');
    const rounds=process.argv.includes('--rounds');
    const hunt=process.argv.includes('--hunt');
    const salon=process.argv.includes('--salon');
    for(const old of rounds||hunt||salon||lama||polish||process.argv.includes('--pool')?[false]:[true,false]){
      const root=old?dir:process.cwd();
      if(old){
        for(const folder of ['server','web']){
          fs.mkdirSync(path.join(root,folder));
          for(const file of fs.readdirSync(folder).filter(f=>f.endsWith('.js'))){
            const name=folder+'/'+file;
            fs.writeFileSync(path.join(root,name),['server/store-core.js','server/among.js'].includes(name)?
              execFileSync('git',['show','13c41c8:'+name]):fs.readFileSync(name));
          }
        }
        fs.copyFileSync('web/pool-cover.svg',path.join(root,'web/pool-cover.svg'));
      }
      const child=fork(new URL(import.meta.url),[],{silent:true,execArgv:['--experimental-sqlite'],
        env:{...process.env,PORT:hunt?'3112':'0',HOST:'127.0.0.1',DATA_DIR:path.join(dir,old?'old':'current'),QA_ENTRY:path.join(root,'server/index.js')}});
      child.stderr.pipe(process.stderr);
      const pages=[];
      try{
        const line=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('QA server stopped')})]);
        const url='http://127.0.0.1:'+String(line[0]).match(/localhost:(\d+)/)[1];
        const step=async ms=>{child.send(ms);await once(child,'message')};
        const api=(i,route,body)=>pages[i].evaluate(async([route,body])=>{
          const result=await fetch('/api/'+route,{headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('game11-token:'+location.origin)},method:body?'POST':'GET',body:JSON.stringify(body)});
          const data=await result.json();
          if(!result.ok)throw Error(route+' '+data.error);
          if(data.token)localStorage.setItem('game11-token:'+location.origin,data.token);
          return data;
        },[route,body]);
        const poolOnly=rounds||hunt||salon||lama||polish||process.argv.includes('--pool');
        const errors=[];
        for(let i=0;i<(hunt?(process.argv.includes("--five")?5:3):rounds||salon?4:poolOnly?2:10);i++){
          const p=await browser.newPage({hasTouch:i===1,viewport:{width:412,height:890}});
          pages.push(p);
          p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
          await p.goto(url+'/pool-cover.svg');
          await api(i,'register',{username:'qa_user'+i,password:crypto.randomUUID()});
        }
        for(let n=4;!poolOnly&&n<=10;n++){
          const {id}=await api(0,'rooms',{kind:'among',capacity:n,private:true});
          const room='rooms/'+id;
          for(let i=1;i<n;i++)await api(i,room+'/join',{});
          await api(0,room+'/action',{type:'start'});
          await step(60000);
          await Promise.all(pages.slice(0,n).map((_,i)=>api(i,'home')));
          await step(62000);
          const active=await api(0,room);
          console.log(old?'baseline':'current',n,active.status,active.reason);
          assert.equal(active.status,old?'finished':'playing');
          if(!old){
            await step(121000);
            const end=await api(0,room);
            assert.equal(end.status,'finished');
            assert.deepEqual(end.winners,[]);
            assert.ok(Object.values(end.payouts).every(v=>v===10));
          }
        }
        if(rounds)await (await import('./qa-full-rounds.mjs')).fullRounds({api,pages,url});
        else if(hunt)await (await import('./qa-hunt.mjs')).huntQA({pages,url,api,dir});
        else if(salon)await (await import('./qa-salon.mjs')).salonQA({pages,url,api,dir});
        else if(lama)await (await import('./qa-lama.mjs')).matchQA({pages,url,api,dir});
        else if(polish)await polishQA({pages,url,api,dir,step});
        else if(!old&&!process.argv.includes('--among'))await poolQA({pages,url,api,dir});
        assert.deepEqual(errors,[]);
      }finally{child.kill();await Promise.all(pages.map(p=>p.close()))}
    }
  }finally{await browser.close()}
}

// Drive the real canvas in screen pixels, including clockwise portrait fallback.
async function projected(root,x,y){
  const box=await root.locator('.table-frame').boundingBox();
  const [m,rotated]=await root.locator('#table').evaluate(el=>{
    const v=new DOMMatrix(getComputedStyle(el).transform==='none'?undefined:getComputedStyle(el).transform);
    return [[v.m11,v.m22,v.m24*el.clientHeight],matchMedia('(orientation:portrait)').matches];
  });
  const u=(x-500)/1100,v=(y-250)/600,k=1+m[2]*v;
  const a=.5+u*m[0]/k,b=.5+v*m[1]/k;
  return {x:box.x+(rotated?1-b:a)*box.width,y:box.y+(rotated?a:b)*box.height};
}
async function dragPath(p,points,touch=false){
  if(touch){
    const session=await p.context().newCDPSession(p);
    for(const [i,point] of points.entries())
      await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[point]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();
  }else{
    await p.mouse.move(points[0].x,points[0].y);await p.mouse.down();
    for(const pt of points.slice(1))await p.mouse.move(pt.x,pt.y,{steps:5});
    await p.mouse.up();
  }
}
async function pullCue(p,root=p,touch=false,cancel=false){
  const [x,y]=(await root.locator('#table').getAttribute('data-cue')).split(',').map(Number);
  const angle=Number(await root.locator('#table').getAttribute('data-angle'))*Math.PI/180;
  const onStick=d=>projected(root,x-d*Math.cos(angle),y-d*Math.sin(angle));
  const path=[await onStick(65),await onStick(162.5)];
  if(cancel)path.push(path[0]);
  await dragPath(p,path,touch);
}
async function poolQA({pages,url,api,dir}){
  const pair=pages.slice(0,2);
  for(const [i,p] of (process.argv.includes('--online')?[]:pair.entries())){
    p.setDefaultTimeout(8000);
    await p.goto(url+'/pool-practice.html');
    const click=selector=>i?p.tap(selector):p.click(selector);
    if(!i)await p.setViewportSize({width:844,height:390});
    await click('#settings');
    await p.selectOption('#mode','local');
    if(i)await click('#view');
    await click('#reset');
    await click('#spin-open');
    const tip=await p.locator('#tip').boundingBox();
    const sx=tip.x+tip.width*(i?.5:.7),sy=tip.y+tip.height*(i?.7:.5);
    await (i?p.touchscreen.tap(sx,sy):p.mouse.click(sx,sy));
    assert.ok(parseFloat(await p.locator('#spin-open').evaluate(e=>e.style.getPropertyValue('--x')))>60);
    await click('#spin-done');
    const project=(x,y)=>projected(p,x,y);
    await dragPath(p,[await project(200,250),await project(180,200)],!!i);
    const after=(await p.getAttribute('#table','data-cue')).split(',').map(Number);
    assert.ok(Math.hypot(after[0]-180,after[1]-200)<4);
    await dragPath(p,[await project(...after),await project(200,250)],!!i);
    const {x,y}=await project(705,250);
    if(i){
      for(const target of [70,430]){
        const pos=await project(650,target);
        await p.touchscreen.tap(pos.x,pos.y);
        assert.ok(Math.abs(Number(await p.getAttribute('#table','data-angle'))-Math.atan2(target-250,450)*180/Math.PI)<1);
      }
      await p.touchscreen.tap(x,y);
    }
    else{
      await p.mouse.move(x,y-18);await p.mouse.down();
      await p.mouse.move(x,y,{steps:6});await p.mouse.up();
    }
    assert.ok(Math.abs(Number(await p.getAttribute('#table','data-angle')))<1);
    await p.screenshot({path:path.join(dir,'practice'+i+'.png')});
    await pullCue(p,p,!!i);
    await p.waitForSelector('#table[data-phase="rolling"]');
    const times=await p.evaluate(()=>new Promise(resolve=>{
      const t=[];
      function sample(now){t.push(now);if(t.length<100)requestAnimationFrame(sample);else resolve(t.slice(1).map((v,j)=>v-t[j]).sort((a,b)=>a-b))}
      requestAnimationFrame(sample);
    }));
    await p.waitForFunction(()=>!document.querySelector('#status').textContent.includes('كيتحركو'),null,{timeout:22000});
    console.log(i?'touch':'mouse','frame intervals ms p50/p95',times[49],times[94],await p.textContent('#status'));
  }
  const [a,b]=pair;
  await b.goto(url+'/pool-practice.html');
  await b.tap('#settings');await b.selectOption('#level','strong');await b.tap('#reset');
  const worker=b.waitForEvent('worker',{timeout:18000});
  await pullCue(b,b,true);
  await a.setViewportSize({width:412,height:890});
  await a.goto(url+'/');
  await a.click('[data-page="games"]');
  const kinds=await a.locator('.game-tile[data-game]').evaluateAll(items=>items.map(e=>e.dataset.game));
  assert.equal(kinds.length,12);
  for(const kind of kinds){
    console.log('tutorial',kind);
    await a.click('.game-tile[data-game="'+kind+'"]');
    await a.waitForTimeout(220);
    await a.click('[data-lesson="0"]');
    await a.click('[data-lesson="1"]');
    assert.ok(await a.locator('.game-coach img').evaluate(img=>img.naturalWidth>0));
    await a.click('#modal [data-do="close"]');
    await a.click('.detail .back');
    await a.click('[data-page="games"]');
  }
  console.log('two tutorial steps:',kinds);
  assert.ok((await worker).url().endsWith('pool-bot.js'));
  await b.waitForFunction(()=>document.querySelector('#table').dataset.human==='true'||document.querySelector('#status').textContent.includes('ربح'),null,{timeout:30000});
  console.log('strong bot replied');
  await a.goto(url+'/');
  await a.click('[data-page="games"]');
  await a.click('[data-game="pool"]');
  await a.waitForTimeout(400);
  await a.click('[data-lesson="0"]');
  await a.click('[data-lesson="1"]');
  await a.screenshot({path:path.join(dir,'coach.png')});
  await a.click('#modal [data-do="close"]');
  await a.click('[data-create="pool"]');
  await a.selectOption('#poolRule','indirect');
  await a.selectOption('#visibility','private');
  await a.click('#create .primary');
  await a.waitForSelector('.waiting .code');
  const id=(await api(0,'home')).active;
  await api(1,'rooms/'+id+'/join',{});
  for(const p of pair){
    await p.goto(url+'/');
    await p.waitForTimeout(900);
    await p.waitForSelector('[data-room]');
    if(!await p.locator('[data-room="'+id+'"]').count())await p.locator('[data-page="games"]:visible').first().click();
    await p.locator('[data-room="'+id+'"]').first().click();
    await p.frameLocator('#online-pool').getByText('qa_user1',{exact:true}).first().waitFor();
  }
  const [host,guest]=pair.map(p=>p.frameLocator('#online-pool'));
  for(const f of [host,guest]){
    const seconds=parseInt(await f.locator('#time').textContent(),10);
    assert.ok(seconds>0&&seconds<=90);
  }
  assert.equal(await guest.locator('#table').getAttribute('data-human'),'false');
  await pullCue(a,host);
  await Promise.all([host,guest].map(f=>f.locator('#status').filter({hasText:'كيتحركو'}).waitFor()));
  await pair[1].screenshot({path:path.join(dir,'guest.png')});
  const states=await Promise.all(pair.map((_,i)=>api(i,'rooms/'+id)));
  assert.deepEqual(states[0].game.pool,states[1].game.pool);
  assert.equal(states[0].game.pool.strokes,1);
  assert.equal(states[0].game.pool.rule,'indirect');
  assert.equal(states[0].game.turn,1);
  await guest.locator('#table[data-human=true]').waitFor({timeout:20000});
  await pullCue(b,guest,true);
  await host.locator('#status').filter({hasText:'كيتحركو'}).waitFor();
  await a.reload();
  await a.locator('[data-room="'+id+'"]').first().click();
  await host.getByText('qa_user1',{exact:true}).first().waitFor();
  assert.equal((await api(0,'rooms/'+id)).game.pool.strokes,2);
  console.log('pool sync OK, host reconnected after guest shot');
}

async function polishQA({pages,url,api,dir,step}){
  const [a,b]=pages;
  for(const p of pages)p.setDefaultTimeout(9500);
  const shot=(p,name)=>p.screenshot({path:path.join(dir,name+'.png')});
  for(const p of pages){
    if(p===a)await p.setViewportSize({width:1280,height:720});
    await p.goto(url+'/');
    await p.locator('.royal-billiards').waitFor();
    await p.waitForTimeout(500);
    await shot(p,p===a?'lobby-wide':'lobby-mobile');
    await p.locator('.royal-billiards').click();
    await p.locator('[data-arcade="moroccan-pool"]').click();
    const f=p.frameLocator('.arcade-stage iframe');
    await f.locator('#table').waitFor();
    await p.locator('.arcade-loading').waitFor({state:'hidden'});
    await f.locator('#table[data-human=true]').waitFor();
    await shot(p,p===a?'pool-wide':'pool-mobile');
  }
  await a.goto(url+'/pool-practice.html');
  // Measure the actual Web Audio signal without using a microphone.
  await a.evaluate(()=>{
    const connect=AudioNode.prototype.connect;
    window.peak=0;
    AudioNode.prototype.connect=function(...args){
      if(args[0]===this.context.destination){
        const analyser=this.context.createAnalyser();
        connect.call(this,analyser);
        const wave=new Float32Array(analyser.fftSize);
        const start=performance.now();
        function sample(){
          analyser.getFloatTimeDomainData(wave);
          for(const n of wave)window.peak=Math.max(window.peak,Math.abs(n));
          if(performance.now()-start<4500)requestAnimationFrame(sample);
        }
        sample();
      }
      return connect.apply(this,args);
    };
  });
  await a.click('#settings');
  await a.selectOption('#mode','local');
  await a.click('#reset');
  await pullCue(a,a,false,true);
  assert.equal(await a.getAttribute('#table','data-strokes'),'0');
  await pullCue(a);
  await a.locator('#table[data-phase=rolling]').waitFor();
  await a.locator('#table[data-phase=aim]').waitFor({timeout:20000});
  const peak=await a.evaluate(()=>window.peak);
  assert.ok(peak>0);console.log('Web Audio sample peak',peak);
  await a.click('#settings');await a.click('#undo');
  assert.equal(await a.getAttribute('#table','data-strokes'),'0');
  await a.click('#settings');await a.click('#view');await a.click('#close');
  await a.waitForTimeout(300);await shot(a,'tilted');
  console.log('Lobby, pool launch, cancel, pull, retry OK');
  const original=await a.getAttribute('#table','data-cue');
  await a.click('#settings');await a.click('#help');await a.click('#learn');
  for(let i=1;i<=3;i++){
    assert.equal(await a.textContent('#round'),i+'/3');
    await shot(a,'drill-'+i);
    await a.keyboard.press('Space');
    assert.equal(await a.getAttribute('#table','data-phase'),'rolling');
    await a.locator('#status').filter({hasText:'برافو'}).waitFor({timeout:15000});
    await a.click('#next');
  }
  assert.equal(await a.getAttribute('#table','data-cue'),original);
  assert.equal(await a.getAttribute('#table','data-strokes'),'0');
  console.log('3 practice shots and restore OK');
  for(const game of ['xo','chess','parcheesi']){
    await b.goto(url+'/palace-practice.html?game='+game);
    await b.tap('[data-audio]');assert.equal(await b.getAttribute('[data-audio]','aria-pressed'),'false');
    await b.tap('[data-audio]');
    if(game==='xo'){
      for(const cell of [0,4,1,5,2,6,3])await b.tap('[data-xo="'+cell+'"]');
      assert.equal(await b.locator('[data-xo]:enabled').count(),0);
      assert.match(await b.textContent('.practice-status strong'),/X/);
    }else if(game==='chess'){
      await b.tap('[data-square="e2"]');await b.tap('[data-square="e4"]');
      await b.locator('[data-square="e4"] .chess-piece').waitFor();
      await b.tap('[data-undo]');
      await b.locator('[data-square="e2"] .chess-piece').waitFor();
    }else{
      for(let i=0;i<80&&!await b.locator('[data-token]:enabled').count();i++)await b.tap('[data-roll]');
      await b.locator('[data-token]:enabled').first().tap();
    }
    await b.waitForTimeout(400);
    assert.equal(await b.locator('.palace-stage > .palace-sprite').count(),0);
    await shot(b,game);console.log(game,'touch OK');
  }
  for(const kind of ['ronda','carta']){
    const {id}=await api(0,'rooms',{kind,private:true,capacity:2});
    const route='rooms/'+id;
    await api(1,route+'/join',{});
    for(const p of pages){
      await p.goto(url+'/');
      await p.locator('[data-room="'+id+'"]').first().click();
      await p.locator('.original-table').waitFor();
      await p.waitForTimeout(900);
      const seconds=parseInt(await p.locator('#clock').textContent(),10);
      assert.ok(seconds>0&&seconds<=90,'room timer should follow the server after simulated time changes');
      await shot(p,kind+(p===a?'Wide':'Mobile'));
    }
    for(let i=0;i<5;i++){
      const before=await api(0,route);
      const p=pages[before.game.turn];
      await p.locator('.original-table.local-turn').waitFor();
      const card=p.locator('.hand [data-card]').first();
      if(await card.count()){
        const seven=kind==='carta'&&(await card.getAttribute('data-card')).endsWith('_7');
        await card.click();if(seven)await p.locator('[data-suit]').first().click();
      }else await p.click('.original-stock:enabled');
      await p.waitForTimeout(750);
      assert.ok((await api(0,route)).version>before.version);
    }
    await b.waitForTimeout(1200);
    assert.equal(await b.locator('.card-flight').count(),0);
    await shot(b,kind+'Played');console.log(kind,'5 turns OK');
    await Promise.all(pages.map(p=>p.goto(url+'/pool-cover.svg')));
    await step(92000);await api(0,route);
  }
}
