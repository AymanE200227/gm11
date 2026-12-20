// One active slide. Each lobby render tears down its observers and decoder.
export function mountSpotlight(hero){
  if(!hero)return;
  const dots=[...hero.querySelectorAll('[data-feature]')];
  const select=step=>{
    if(!dots.length)return;
    const index=dots.findIndex(b=>b.getAttribute('aria-pressed')==='true');
    dots[(index+step+dots.length)%dots.length]?.click();
  };
  let start;
  hero.addEventListener('pointerdown',e=>{
    start=e.isPrimary&&e.button===0&&!e.target.closest('button')?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
    if(start)hero.setPointerCapture(e.pointerId);
  });
  hero.addEventListener('pointercancel',()=>{start=null});
  hero.addEventListener('pointerup',e=>{
    if(start?.id!==e.pointerId)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    start=null;
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.5)select(dx>0?1:-1);
  });
  hero.addEventListener('keydown',e=>{
    if(!e.target.matches('[data-feature]')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();select(e.key==='ArrowLeft'?1:-1);
  });

  const clip=hero.querySelector('video[data-preview]');
  if(!clip)return;
  const control=hero.querySelector('[data-preview-control]');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController(),options={signal:events.signal};
  let visible=false,nativePaused=false,manual=null;
  clip.muted=true;
  function label(){
    control.textContent=clip.paused?'▶':'Ⅱ';
    control.setAttribute('aria-label',clip.paused?'نشغّل اللقطة':'نوقف اللقطة');
  }
  function sync(){
    const auto=!clip.hasAttribute("data-manual")&&!motion.matches&&!document.body.classList.contains('quiet-effects')&&!navigator.connection?.saveData;
    if(!visible||nativePaused||document.hidden||document.querySelector('dialog[open]')||!(manual??auto)){
      clip.pause();
      return;
    }
    if(!clip.hasAttribute('src'))clip.src=clip.dataset.preview;
    if(clip.paused)clip.play().catch(label);
  }
  control.hidden=false;
  control.onclick=()=>{manual=clip.paused;sync()};
  clip.onplay=clip.onpause=label;
  clip.onerror=()=>{control.hidden=true};
  const viewport=new IntersectionObserver(([entry])=>{visible=entry.intersectionRatio>=.35;sync()},{threshold:[0,.35]});
  viewport.observe(clip);
  const changes=new MutationObserver(sync);
  changes.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  const dialogs=new MutationObserver(sync);
  dialogs.observe(document.body,{childList:true});
  document.addEventListener('change',e=>{if(e.target.id==='quiet-effects'){manual=null;sync()}},options);
  document.addEventListener('visibilitychange',sync,options);
  motion.addEventListener('change',()=>{manual=null;sync()},options);
  window.addEventListener('game11-native-pause',()=>{nativePaused=true;sync()},options);
  window.addEventListener('game11-native-resume',()=>{nativePaused=false;sync()},options);
  return ()=>{
    events.abort();viewport.disconnect();changes.disconnect();dialogs.disconnect();
    clip.pause();clip.removeAttribute('src');clip.load();
  };
}
