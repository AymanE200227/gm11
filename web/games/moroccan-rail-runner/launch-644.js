const runtime=document.createElement('script');
runtime.addEventListener('error',()=>{
  document.querySelector('#status').textContent='ملف تشغيل اللعبة ما وصلش. عاود التحميل.';
  document.querySelector('#progress').hidden=true;
  const retry=document.querySelector('#start');
  retry.textContent='نعاود التحميل';
  retry.disabled=false;
  retry.addEventListener('click',()=>location.reload(),{once:true});
  if(parent!==window)parent.postMessage({type:'game11-arcade-error',reason:'assets'},'*');
},{once:true});
runtime.src='game-644.js';
document.head.append(runtime);
