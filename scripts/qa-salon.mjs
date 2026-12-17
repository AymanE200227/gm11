// Run via node scripts/qa-pr-integration.mjs --salon. All accounts and chat are local.
import assert from 'node:assert/strict';

function geometry() {
  const bounds = el => el.getBoundingClientRect();
  const hand = document.querySelector('.hand');
  const row = bounds(hand);
  const cards = [...hand.children].map(bounds);
  const outside = (b, r) => b.left < r.left-1 || b.right > r.right+1 || b.top < r.top-1 || b.bottom > r.bottom+1;
  const viewport = {left:0,top:0,right:innerWidth,bottom:innerHeight};
  const overlaps = (a,b) => Math.min(a.right,b.right)>Math.max(a.left,b.left) &&
    Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
  const selectors = '.salon-bar button,.seat,.original-stock,.salon-stat,.salon-foot button,.salon-turn,.salon-self';
  const targets = [...document.querySelectorAll(selectors)].filter(el=>el.offsetWidth);
  return {
    clipped:cards.filter(c=>outside(c,row)||outside(c,viewport)).length,
    hidden:targets.filter(t=>outside(bounds(t),viewport)).map(t=>t.className),
    clashes:targets.flatMap((a,i)=>targets.slice(i+1).filter(b=>overlaps(bounds(a),bounds(b))).map(b=>[a.className,b.className])),
    bottom:Math.round(row.bottom), width:Math.round(cards[0].width), step:Math.round(cards[1].left-cards[0].left)
  };
}

export async function salonQA({pages,url,api,dir}){
  const p=pages[1];
  const shot=async name=>{
    await p.waitForTimeout(480);
    await p.screenshot({path:dir+'/salon-'+name+'.png'});
  };
  await p.goto(url+'/');
  await p.waitForSelector('.royal-lobby');
  await shot('home');
  await p.locator('[data-feature="1"]').tap();
  await shot('cards');
  await p.locator('.royal-avatar').tap();
  await shot('profile');
  await p.locator('.app-navigation [data-page=games]').tap();
  for(const [key,n] of [['cards',2],['board',6],['action',4],['all',12]]){
    await p.locator('[data-category="'+key+'"]').tap();
    assert.equal(await p.locator('.games [data-game]').count(),n);
  }
  await shot('catalog');
  const {id}=await api(1,'rooms',{kind:'carta',private:true,capacity:4});
  for(const i of [2,3,0])await api(i,'rooms/'+id+'/join',{});
  await p.reload();
  await p.locator('[data-room="'+id+'"]').first().click();
  await p.waitForSelector('.salon');
  await p.waitForTimeout(1200);
  for(const [width,height] of [[390,844],[844,390],[568,320],[1280,720],[932,430],[320,568],[768,1024]]){
    await p.setViewportSize({width,height});
    await shot(width);
    const metrics=await p.evaluate(geometry);
    console.log(width,height,JSON.stringify(metrics));
    assert.equal(metrics.clipped,0);
    assert.deepEqual(metrics.hidden,[]);
    assert.deepEqual(metrics.clashes,[]);
  }
  await p.setViewportSize({width:844,height:390});
  await p.locator('.salon-self').tap();
  await p.locator('.table-quick-reply input').fill('مرحبا باللمة');
  await p.locator('.quick-send').tap();
  await p.waitForFunction(()=>document.querySelector('.preview-messages').textContent.includes('مرحبا باللمة'));
  await p.locator('.salon-self').tap();
  await p.locator('[data-do="card-sort"]').tap();
  assert.equal(await p.locator('[data-do="card-sort"]').getAttribute('aria-pressed'),'true');
  await p.locator('[data-do="card-rules"]').tap();
  await p.locator('#modal [data-do="close"]').tap();
  await p.locator('.salon-bar [data-do="table-chat"]').tap();
  await p.waitForSelector('#chat-modal[open]');
  await shot('chat');
  await p.keyboard.press('Escape');
  await p.locator('[data-do="card-video"]').tap();
  await p.locator('[data-call-close]').tap();
  console.log('Sort, rules, quick message, full chat and call panel OK');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('[data-do="card-sort"]').tap();
  assert.equal(await p.locator('.card-flight').count(),0);
  await p.emulateMedia({reducedMotion:'no-preference'});
  const stats=await p.evaluate(async()=>{
    const frames=[];
    let previous;
    const tick=()=>new Promise(resolve=>requestAnimationFrame(t=>{
      if(previous)frames.push(t-previous);
      previous=t;
      resolve();
    }));
    for(let i=0;i<=100;i++){
      if(i===4||i===44)document.querySelector('[data-do="card-sort"]').click();
      await tick();
    }
    frames.sort((a,b)=>a-b);
    return {frames:frames.length,p50:frames[49],p95:frames[94],over33:frames.filter(t=>t>33.4).length};
  });
  console.log('Four-seat fan, two reorders, frame intervals in ms',JSON.stringify(stats));
}
