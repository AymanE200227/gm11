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
  const browser=await chromium.launch({channel:process.env.QA_BROWSER||'msedge'});
  try{
    const polish=process.argv.includes('--polish');
    for(const old of polish||process.argv.includes('--pool')?[false]:[true,false]){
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
        env:{...process.env,PORT:'0',HOST:'127.0.0.1',DATA_DIR:path.join(dir,old?'old':'current'),QA_ENTRY:path.join(root,'server/index.js')}});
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
        const poolOnly=polish||process.argv.includes('--pool');
        const errors=[];
        for(let i=0;i<(poolOnly?2:10);i++){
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
        if(polish)await polishQA({pages,url,api,dir,step});
        else if(!old&&!process.argv.includes('--among'))await poolQA({pages,url,api,dir});
        assert.deepEqual(errors,[]);
      }finally{child.kill();await Promise.all(pages.map(p=>p.close()))}
    }
  }finally{await browser.close()}
}

async function poolQA({pages,url,api,dir}){
  const pair=pages.slice(0,2);
  for(const [i,p] of (process.argv.includes('--online')?[]:pair.entries())){
    p.setDefaultTimeout(8000);
    await p.goto(url+'/pool-practice.html');
    const click=selector=>i?p.tap(selector):p.click(selector);
    await p.selectOption('#mode','local');
    await click('#reset');
    if(i)await click('#view');
    await click('#placement');
    const slider=await p.locator('#side').boundingBox();
    await (i?p.touchscreen.tap(slider.x+slider.width*.7,slider.y+slider.height/2):p.mouse.click(slider.x+slider.width*.7,slider.y+slider.height/2));
    assert.ok(Number(await p.inputValue('#side'))>0);
    await click('#sound');
    // A tilted table's bounding box is asymmetric. Project a painted point
    // through the browser's actual layer matrix, independently of tablePoint.
    const project=(x,y)=>p.locator('#table').evaluate((el,[x,y])=>{
      const box=el.parentElement.getBoundingClientRect();
      const m=new DOMMatrix(getComputedStyle(el).transform==='none'?undefined:getComputedStyle(el).transform);
      const v=m.transformPoint(new DOMPoint((x-500)*el.clientWidth/1100,(y-250)*el.clientHeight/600));
      return {x:box.x+box.width/2+v.x/v.w,y:box.y+box.height/2+v.y/v.w};
    },[x,y]);
    const {x,y}=await project(705,250);
    if(i){
      for(const target of [70,430]){
        const pos=await project(650,target);
        await p.touchscreen.tap(pos.x,pos.y);
        assert.ok(Math.abs(Number(await p.inputValue('#aim'))-Math.atan2(target-250,450)*180/Math.PI)<1);
      }
      await p.touchscreen.tap(x,y);
    }
    else{
      await p.mouse.move(x,y-18);await p.mouse.down();
      await p.mouse.move(x,y,{steps:6});await p.mouse.up();
    }
    assert.ok(Math.abs(Number(await p.inputValue('#aim')))<1);
    await p.screenshot({path:path.join(dir,'practice'+i+'.png')});
    await click('#shoot');
    await p.waitForSelector('#shoot:disabled');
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
  await b.selectOption('#level','strong');
  const worker=b.waitForEvent('worker',{timeout:18000});
  await b.tap('#placement');
  await b.tap('#shoot');
  await a.goto(url+'/');
  await a.click('[data-page="games"]');
  const kinds=await a.locator('.game-tile[data-game]').evaluateAll(items=>items.map(e=>e.dataset.game));
  assert.equal(kinds.length,12);
  for(const kind of kinds){
    await a.click('[data-game="'+kind+'"]');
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
  await b.waitForFunction(()=>!document.querySelector('#shoot').disabled||document.querySelector('#status').textContent.includes('ربح'),null,{timeout:30000});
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
  assert.ok(await guest.locator('#shoot').isDisabled());
  await host.locator('#placement').click();
  await host.locator('#shoot').click();
  await Promise.all([host,guest].map(f=>f.locator('#status').filter({hasText:'كيتحركو'}).waitFor()));
  await pair[1].screenshot({path:path.join(dir,'guest.png')});
  const states=await Promise.all(pair.map((_,i)=>api(i,'rooms/'+id)));
  assert.deepEqual(states[0].game.pool,states[1].game.pool);
  assert.equal(states[0].game.pool.strokes,1);
  assert.equal(states[0].game.pool.rule,'indirect');
  assert.equal(states[0].game.turn,1);
  await guest.locator('#shoot:enabled').waitFor({timeout:20000});
  await guest.locator('#shoot').tap();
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
    await f.locator('#placement').click();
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
          if(performance.now()-start<250)requestAnimationFrame(sample);
        }
        sample();
      }
      return connect.apply(this,args);
    };
  });
  await a.click('#sound');
  await a.selectOption('#mode','local');
  await a.click('#reset');await a.click('#placement');
  const channel=await a.locator('#pull').boundingBox();
  const x=channel.x+channel.width/2,y=channel.y+8;
  for(const cancel of [true,false]){
    await a.mouse.move(x,y);await a.mouse.down();
    await a.mouse.move(x,y+channel.height*.72,{steps:8});
    if(cancel)await a.mouse.move(x,y,{steps:4});
    await a.mouse.up();
    assert.equal(await a.isDisabled('#shoot'),!cancel);
  }
  await a.locator('#retry:enabled').waitFor({timeout:20000});
  const peak=await a.evaluate(()=>window.peak);
  assert.ok(peak>0);console.log('Web Audio sample peak',peak);
  await a.click('#retry');
  assert.ok(await a.isEnabled('#shoot')&&await a.isDisabled('#retry'));
  if(await a.getAttribute('#view','aria-pressed')==='false')await a.click('#view');
  await a.waitForTimeout(300);await shot(a,'tilted');
  console.log('Lobby, pool launch, cancel, pull, retry OK');
  const original=await a.inputValue('#power');
  await a.click('#help');await a.click('#learn');
  for(let i=1;i<=3;i++){
    assert.equal(await a.textContent('#match'),i+' / 3');
    await shot(a,'drill-'+i);
    await a.click('#shoot');
    await a.locator('#status').filter({hasText:'برافو'}).waitFor({timeout:15000});
    await a.click('#next');
  }
  assert.equal(await a.inputValue('#power'),original);
  assert.equal(await a.locator('.learning').count(),0);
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
