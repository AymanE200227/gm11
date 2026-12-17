// Isolated local test only. Two authenticated browsers, synthetic microphones/cameras.
import assert from 'node:assert/strict';
import path from 'node:path';
import {botShot} from '../web/pool-engine.js';

export async function matchQA({pages,url,api,dir}){
  const [a,b]=pages;
  for(const [width,height] of [[568,320],[640,360],[844,390],[932,430],[1280,720],[390,844],[1024,768]]){
    await a.setViewportSize({width,height});
    await a.goto(url+'/pool-practice.html');
    await a.locator('#table[data-human=true]').waitFor();
    await a.waitForTimeout(370);
    const table=await a.locator('#table').boundingBox();
    const top=await a.locator('header').boundingBox();
    const rotated=height>width;
    const aspect=rotated?table.height/table.width:table.width/table.height;
    assert.ok(Math.abs(aspect-11/6)<.002);
    assert.ok(rotated?top.x>=table.x+table.width:top.y+top.height<=table.y);
    const overflow=await a.locator('header').evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(overflow<=1,'header overflow '+width+' '+overflow);
    assert.equal(await a.locator('input[type=range]').count(),0);
    assert.ok(await a.isDisabled('#voice')&&await a.isDisabled('#video'));
    if(width===844){
      await a.locator('.coach').waitFor({timeout:1000});
      await a.waitForTimeout(1400);assert.ok(await a.isVisible('.coach'));
      await a.screenshot({path:path.join(dir,'bilal.png')});
      await a.waitForTimeout(800);assert.ok(!await a.isVisible('.coach'));
      await a.click('#messages');assert.ok((await a.textContent('#tips')).includes('جر العصا'));
      await a.click('#close');assert.ok(!await a.isVisible('#badge'));
    }
    await a.screenshot({path:path.join(dir,'landscape-'+width+'.png')});
    await a.click('#settings');await a.click('#help');await a.click('#close');
    assert.deepEqual(await a.locator('#table').boundingBox(),table);
    console.log(width,height,'table',Math.round(table.width),Math.round(table.height),'header, overlay, exit geometry OK');
  }
  // Record bridge requests without pretending the browser can rotate hardware.
  await a.addInitScript(()=>{
    window.lockLog=[];
    window.Game11Native={setBilliards:v=>window.lockLog.push(v),setLandscape:()=>{}};
  });
  await a.setViewportSize({width:844,height:390});
  await a.goto(url+'/');
  await a.locator('.royal-billiards').click();
  await a.locator('[data-arcade="moroccan-pool"]').click();
  const practice=a.frameLocator('.arcade-stage iframe');
  await practice.locator('#table').waitFor();
  await a.locator('.arcade-loading').waitFor({state:'hidden'});
  await practice.locator('#settings').click();
  await a.evaluate(()=>window.game11Back());
  await practice.locator('#options').waitFor({state:'hidden'});
  await practice.locator('#exit').click();
  await a.waitForFunction(()=>window.lockLog.length===2);
  assert.deepEqual(await a.evaluate(()=>window.lockLog),[true,false]);
  console.log('Practice bridge lock, Back and restore OK');
  const {id}=await api(0,'rooms',{kind:'pool',poolRule:'7-8',private:true,capacity:2});
  const route='rooms/'+id;
  await api(1,route+'/join',{});
  const frames=pages.map(p=>p.frameLocator('#online-pool'));
  const [host,guest]=frames;
  for(const [i,p] of pages.entries()){
    p.setDefaultTimeout(14000);
    await p.setViewportSize(i?{width:390,height:844}:{width:1024,height:520});
    await p.goto(url+'/');
    await p.locator('[data-room="'+id+'"]').first().click();
    await frames[i].locator('#table[data-phase=aim]').waitFor();
    await frames[i].getByText('qa_user1',{exact:true}).first().waitFor();
  }
  const initial=await host.locator('#table').boundingBox();
  await host.locator('#messages').click();
  await host.locator('#chat').click();
  await a.fill('#chat-modal textarea','Lama local cue check');
  await a.click('#chat-modal .chat-compose .primary');
  await a.locator('#chat-modal .chat-messages').filter({hasText:'Lama local cue check'}).waitFor();
  await a.click('.chat-close');
  await guest.locator('#messages').tap();
  await guest.locator('#chat').filter({hasText:'1'}).waitFor();
  await guest.locator('#chat').tap();
  await b.locator('#chat-modal .chat-messages').filter({hasText:'Lama local cue check'}).waitFor();
  await b.tap('.chat-close');
  await guest.locator('#badge').waitFor({state:'hidden'});
  console.log('Chat, unread, read OK');
  for(const f of frames)await f.locator('#voice').click();
  for(const p of pages)await p.waitForFunction(()=>document.querySelector('audio[data-voice]')?.srcObject?.getAudioTracks().some(t=>!t.muted&&t.readyState==='live'),null,{timeout:24000});
  await host.locator('#messages').click();
  await host.locator('#mute').click();
  await host.locator('#mute').filter({hasText:'نشعل'}).waitFor();
  await host.locator('#close').click();
  for(const f of frames)await f.locator('#voice').click();
  console.log('Two-way WebRTC audio + mute OK');
  for(const [i,f] of frames.entries()){
    await f.locator('#video').click();await pages[i].click('[data-call-start]');
  }
  for(const p of pages)await p.waitForFunction(()=>document.querySelector('video[data-voice]')?.videoWidth>0,null,{timeout:24000});
  await a.screenshot({path:path.join(dir,'video.png')});
  for(const p of pages)await p.click('[data-call-leave]');
  assert.deepEqual(await host.locator('#table').boundingBox(),initial);
  console.log('Remote WebRTC video decoded in both browsers, table bounds unchanged');
  // Submit every legal stroke to the ordinary authenticated API. Let the clients
  // receive snapshots at their own rate, including the last stroke and result.
  let room=await api(0,route);
  while(room.status==='playing'&&room.game.pool.strokes<40){
    const s=room.game.pool,move=botShot(s,'strong'),{x,y}=s.balls[0];
    await api(s.turn,route+'/action',{type:'strike',angle:move.angle,power:move.power,side:0,follow:0,x,y,version:room.version});
    room=await api(0,route);
  }
  const final=room.game.pool;
  assert.equal(final.phase,'match-end');
  assert.equal(final.notice,'black-win');
  assert.equal(final.rule,'7-8');
  assert.deepEqual((await api(1,route)).game.pool,final);
  for(const [i,f] of frames.entries()){
    await f.locator('#result').waitFor({timeout:25000});
    assert.equal(await f.locator('#result').getAttribute('data-loss'),String(final.matchWinner!==i));
    assert.equal(await f.locator('#score'+final.matchWinner).innerText(),'1');
    await pages[i].screenshot({path:path.join(dir,'result-'+i+'.png')});
    await f.locator('#next').click();await pages[i].locator('#online-pool').waitFor({state:'detached'});
  }
  assert.deepEqual(await a.evaluate(()=>window.lockLog),[true,false]);
  console.log('Completed 7-8 with',final.strokes,'shots, score',final.scores,'both outcomes and exits OK');
}
