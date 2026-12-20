import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {huntQA} from './qa-hunt.mjs';

// Requires the isolated scripts/lama-review.mjs server and its arcade listener.
const url='http://127.0.0.1:3112';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const dir='output/playwright/hunt-review-'+Date.now();
mkdirSync(dir,{recursive:true});console.log(dir);
const browser=await chromium.launch({channel:'msedge'});
const pages=[],errors=[],profiles=[];
const api=(i,route,body)=>pages[i].evaluate(async([route,body])=>{
  const result=await fetch('/api/'+route,{headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('game11-token:'+location.origin)},method:body?'POST':'GET',body:JSON.stringify(body)});
  const data=await result.json();
  if(!result.ok)throw Error(route+' '+data.error);
  if(data.token)localStorage.setItem('game11-token:'+location.origin,data.token);
  return data;
},[route,body]);
try{
  const count=process.argv.includes('--training')?1:process.argv.includes('--duel')?2:process.argv.includes('--five')?5:3;
  for(let i=0;i<count;i++){
    const p=await browser.newPage({hasTouch:i===1,viewport:{width:412,height:890}});
    pages.push(p);
    const timing={seat:i,resources:[],events:[]};
    profiles.push(timing);
    p.on('request',r=>{
      const u=new URL(r.url());
      if(u.pathname==='/games/subway-runner/index-648.html'){
        timing.start=Date.now();timing.quality=u.searchParams.get('quality');
      }
    });
    p.on('requestfinished',r=>{
      const path=new URL(r.url()).pathname;
      if(timing.start&&path.startsWith('/games/'))timing.resources.push({path,ms:Date.now()-timing.start});
    });
    p.on('console',m=>{
      if(m.text().startsWith('QA readiness ')&&timing.start)timing.events.push({signal:m.text().slice(13),ms:Date.now()-timing.start});
    });
    await p.addInitScript(()=>{
      if(top!==window)return;
      addEventListener('message',e=>{
        if(e.origin==='http://127.0.0.1:3113'&&['game11-arcade-ready','game11-hunt-ready','game11-arcade-error'].includes(e.data?.type))console.debug('QA readiness '+e.data.type);
      });
    });
    p.on('pageerror',e=>errors.push(e.message));
    p.on('requestfailed',r=>{
      const path=new URL(r.url()).pathname;
      if(path.endsWith('.glb'))console.log('model network',i,path,r.failure()?.errorText);
    });
    await p.goto(url+'/pool-cover.svg');
    await api(i,'register',{username:'h'+Date.now(),password:randomUUID()});
    if(process.argv.includes('--red')&&i===1)await api(i,'runner-character',{character:'moroccan-red'});
    if(process.argv.includes('--interrupt')&&i===0)await p.route('**/classic-runner.glb',route=>route.abort('connectionreset'),{times:1});
    if(process.argv.includes('--low'))await api(i,'cosmetic-settings',{quality:'low',finish:'soft',motion:true});
  }
  await huntQA({pages,url,api,dir,existingArcade:true});
  assert.deepEqual(errors,[]);
}finally{
  writeFileSync(dir+'/timings.json',JSON.stringify(profiles,null,2));
  for(const {seat,quality,events,resources} of profiles)console.log(seat,quality,events.slice(0,3),resources.length);
  await browser.close();
}
