import assert from 'node:assert/strict';
import path from 'node:path';
import {writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {startLocalArcade} from '../server/local-arcade.js';

// Run through qa-pr-integration.mjs --hunt with an isolated local database.
export async function huntQA({pages,url,api,dir,existingArcade=false}){
  const arcade=existingArcade?null:startLocalArcade();
  if(arcade)await once(arcade,'listening');
  const [host,runner,third]=pages;
  const shot=(page,name)=>page.screenshot({path:path.join(dir,name+'.png')});
  const preview=process.argv.includes('--preview');
  const rendered=preview?[host]:process.argv.includes('--mixed')?pages.slice(0,3):pages;
  const timers=[];
  try{
    const failures=[];
    for(const page of pages){
      page.on('response',r=>{if(r.status()>=400&&r.url().includes('/games/'))failures.push(r.url())});
      page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});page.setDefaultTimeout(15000);
    }
    await host.goto(url);
    await host.locator('.royal-games').click();
    await host.locator('[data-category="action"]').click();
    await host.locator('[data-game="hunt"]').click();
    await host.locator('[data-create="hunt"]').waitFor();
    await host.waitForTimeout(1500);
    await shot(host,'detail');
    if(process.argv.includes('--training')){
      const balance=(await api(0,'home')).user.coins;
      assert.ok(Number.isFinite(balance));
      for(const role of ['runner','catcher']){
        await host.locator('[data-train="'+role+'"]').click();
        const frame=await (await host.waitForSelector('iframe[src*="training="]')).contentFrame();
        await frame.waitForFunction(()=>window.game11RunnerState?.().state==='ready');
        await frame.click('#start');
        await frame.waitForFunction(()=>window.game11RunnerState().distance>26);
        const state=await frame.evaluate(()=>window.game11RunnerState());
        assert.equal(state.online,false);assert.equal(state.role,role);
        assert.equal(state.actors.length,2);
        if(role==='catcher')await frame.click('[data-input="shoot"]');
        else await frame.click('[data-input="right"]');
        await frame.waitForFunction(()=>window.game11RunnerState().ack>=1);
        await shot(host,'training-'+role);
        await frame.click('#pause');
        await frame.waitForFunction(()=>window.game11RunnerState().state==='paused');
        await frame.click('#start');
        await frame.waitForFunction(d=>window.game11RunnerState().distance>d+4,state.distance);
        await host.click('[data-arcade-close]');
        await host.locator('iframe[src*="training="]').waitFor({state:'detached'});
        assert.equal((await api(0,'home')).user.coins,balance);
      }
      console.log('PASS both practice roles, inputs, pause, wallet');return;
    }
    await host.locator('[data-create="hunt"]').click();
    assert.deepEqual(await host.locator('#capacity option').evaluateAll(els=>els.map(e=>e.value)),['3','2','4','5']);
    await host.selectOption('#capacity',String(pages.length));
    await host.locator('#create .primary').click();
    const id=await host.locator('.waiting .code').innerText();
    const room='rooms/'+id;
    await shot(host,'waiting');
    await api(1,room+'/join',{});
    if(!preview){
    await runner.goto(url);
    await runner.locator('[data-room="'+id+'"]').first().tap();
    if(pages.length>2)await runner.locator('.waiting').waitFor();
    }
    for(let i=2;i<pages.length;i++){
      await api(i,room+'/join',{});
      if(i>=rendered.length)continue;
      await pages[i].goto(url);
      await pages[i].locator('[data-room="'+id+'"]').first().click();
    }
    for(let i=rendered.length;i<pages.length;i++){
      await api(i,room+'/action',{type:'ready'});
      timers.push(setInterval(()=>api(i,room).catch(e=>failures.push(e.message)),3000));
    }
    const frames=await Promise.all(rendered.map(async (page,index)=>{
      const el=await page.waitForSelector('#chase-stage iframe',{timeout:45000});
      const frame=await el.contentFrame();
      await frame.waitForFunction(()=>window.game11RunnerState?.().phase==='running',null,{timeout:65000});
      if(process.argv.includes('--low'))assert.equal(new URL(frame.url()).searchParams.get('quality'),'low');
      if(existingArcade)await shot(page,'seat-'+index);
      return frame;
    }));
    if(preview){
      const act=(seat,command,seq,ms)=>timers.push(setTimeout(()=>api(seat,room+'/action',{type:'input',command,seq}).catch(e=>failures.push(e.message)),ms));
      act(1,'right',1,200);act(2,'left',1,400);act(1,'jump',2,1300);act(0,'right',1,1900);
      act(0,'shoot',2,2670);act(2,'jump',2,3100);act(0,'jump',3,3840);act(1,'left',3,4550);act(0,'left',4,4980);act(0,'catch',5,5500);
    }
    const states=await Promise.all(frames.map(f=>f.evaluate(()=>window.game11RunnerState())));
    assert.deepEqual(states.map(s=>s.role),['catcher',...rendered.slice(1).map(()=>'runner')]);
    assert.ok(states.every(s=>s.actors.length===pages.length));
    console.log('Running',states.map(s=>s.role));
    if(preview){
      const data=await frames[0].evaluate(async()=>{
        const canvas=document.querySelector('#scene canvas');
        const stream=canvas.captureStream(24),chunks=[];
        const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:800000});
        const done=new Promise(resolve=>rec.onstop=resolve);
        rec.ondataavailable=e=>chunks.push(e.data);
        rec.start();
        await new Promise(resolve=>setTimeout(resolve,6200));
        rec.stop();await done;
        stream.getTracks().forEach(t=>t.stop());
        const file=new FileReader();
        const read=new Promise(resolve=>file.onload=()=>resolve(file.result));
        file.readAsDataURL(new Blob(chunks));return read;
      });
      writeFileSync(path.join(dir,'hunt.webm'),Buffer.from(data.split(',')[1],'base64'));
      return;
    }
    await frames[1].tap('[data-input="right"]');
    if(third){
      assert.ok(await third.evaluate(()=>document.activeElement===document.querySelector('#chase-stage iframe')),'game should receive keyboard focus');
      await third.keyboard.press('ArrowLeft');
    }
    await host.waitForTimeout(2700);console.log('steering',(await api(0,room)).game.members.map(m=>m.lastCommand));
    await frames[0].click('[data-input="shoot"]');
    if(existingArcade){
      await frames[0].waitForFunction(()=>window.game11RunnerState().hands>0);
      await host.waitForTimeout(290);
      await shot(host,'brass');
    }
    await host.waitForTimeout(350);
    const view=await api(0,room);
    console.log('Inputs',view.game.members.map(m=>[m.seq,m.lastCommand]),view.game.events.map(e=>e.type));
    assert.deepEqual(view.game.members.slice(0,3).map(m=>m.lastCommand),['shoot','right','left'].slice(0,pages.length));
    assert.ok(view.game.events.some(e=>e.type==='shoot'));
    await Promise.all([shot(host,'catcher'),shot(runner,'runner')]);
    await frames[0].click('[data-input="catch"]');
    await host.waitForTimeout(400);
    assert.equal((await api(0,room)).game.members[0].lastCommand,'catch');
    if(process.argv.includes('--round')){
      // Interrupt only this isolated runner's poll requests. Other clients
      // continue to play the server's normal clock through the outage.
      let dropped=0,polls=0,delayed=0;
      const route=url+'/api/'+room;
      const jitter=async r=>{
        if(dropped<5){dropped++;await r.abort('connectionreset');return}
        await new Promise(resolve=>setTimeout(resolve,[160,35,285,60][polls++%4]));
        // A poll may have been cancelled by the client before its delay elapsed.
        try{await r.continue()}catch(e){if(!e.message.includes('Route is already handled'))throw e}
      };
      await runner.route(route,jitter);
      await runner.locator('#chase-connection').filter({hasText:'كنرجعو'}).waitFor();
      await shot(runner,'offline');
      await runner.waitForFunction(()=>document.querySelector('#chase-connection')?.textContent==='');
      const ack=await frames[1].evaluate(()=>window.game11RunnerState().ack);
      await runner.route(route+'/action',async r=>{
        delayed++;
        await new Promise(resolve=>setTimeout(resolve,360));await r.continue();
      },{times:1});
      await frames[1].tap('[data-input="left"]');
      await frames[1].waitForFunction(n=>window.game11RunnerState().ack>n,ack);
      await runner.waitForTimeout(1500);
      await runner.unroute(route,jitter,{behavior:'wait'});
      assert.ok(polls>1&&dropped===5&&delayed===1);
      await shot(runner,'reconnected');
      await Promise.all(pages.map(p=>p.locator('#chase-rematch').waitFor({timeout:105000})));
      const end=await api(0,room);
      assert.equal(end.status,'finished');
      assert.ok(['caught-all','survived'].includes(end.game.reason));
      assert.equal(Object.values(end.payouts).reduce((a,b)=>a+b,0),10*pages.length);
      for(const [i,p] of pages.entries()){
        const final=await api(i,room);
        assert.deepEqual(final.payouts,end.payouts);
        assert.deepEqual(final.game.scores,end.game.scores);
        await shot(p,'finish-'+i);
      }
      const summary={dropped,polls,delayed,reason:end.game.reason,elapsed:end.game.elapsed,scores:end.game.scores,payouts:Object.values(end.payouts)};
      writeFileSync(path.join(dir,'round.json'),JSON.stringify(summary,null,2));
      assert.deepEqual(failures,[]);
      console.log('PASS',summary);return;
    }
    await host.locator('[data-do="leave"]').click();
    await host.locator('[data-do="confirm-leave"]').click();
    await runner.locator('#chase-rematch').waitFor();
    await shot(runner,'result');
    const end=await api(1,room);
    assert.equal(end.status,'finished');
    assert.deepEqual(Object.values(end.payouts).sort(),pages.length===2?[20]:pages.length===3?[15,15]:[12,12,13,13]);
    await frames[1].locator('#status').filter({hasText:'نصيبك'}).waitFor();
    assert.deepEqual(failures,[]);
    console.log('PASS Hunt: keyboard, touch, shoot, grab, shared payouts');
  }catch(e){
    await Promise.allSettled(pages.map((p,i)=>shot(p,'failure-'+i)));
    throw e;
  }finally{timers.forEach(clearInterval);arcade?.close()}
}
