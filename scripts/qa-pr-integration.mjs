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
    for(const old of process.argv.includes('--pool')?[false]:[true,false]){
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
        const poolOnly=process.argv.includes('--pool');
        for(let i=0;i<(poolOnly?2:10);i++){
          const p=await browser.newPage({hasTouch:i===1,viewport:{width:412,height:890}});
          pages.push(p);
          p.on('pageerror',e=>console.error(e.message));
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
        if(!old&&!process.argv.includes('--among'))await poolQA({pages,url,api,dir});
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
    const b=await p.locator('#table').boundingBox();
    const x=b.x+b.width*(i?(715*.88-.12*300+96)/1100:.65),y=b.y+b.height*.5;
    if(i)await p.touchscreen.tap(x,y);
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
