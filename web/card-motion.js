const flights = new Set();
const layouts = new WeakMap();
function stopFlights() {
  for(const flight of flights) {flight.motion.cancel();flight.flying.remove();if(flight.target)flight.target.style.visibility='';}
  flights.clear();
}
export function captureCards() {
  stopFlights();
  for(const node of document.querySelectorAll('.original-table [data-card-id]'))layouts.get(node)?.cancel();
  return new Map([...document.querySelectorAll('.original-table [data-card-id]')].map(node => [node.dataset.cardId, {node, rect:node.getBoundingClientRect(),width:node.offsetWidth,height:node.offsetHeight}]));
}

export function restoreCards(previous, event) {
  if(!previous.size)stopFlights();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('quiet-effects') || document.body.dataset.cardMotion==='false';
  for (const fresh of document.querySelectorAll('.original-table [data-card-id]')) {
    const old = previous.get(fresh.dataset.cardId);
    if (!old || old.node.innerHTML !== fresh.innerHTML) continue;
    for (const attr of [...old.node.attributes]) if (!fresh.hasAttribute(attr.name)) old.node.removeAttribute(attr.name);
    for (const attr of fresh.attributes) old.node.setAttribute(attr.name, attr.value);
    fresh.replaceWith(old.node);
    const next = old.node.getBoundingClientRect();
    if (!reduced && old.node.dataset.cardId !== event?.card && Math.hypot(old.rect.x-next.x,old.rect.y-next.y)>1) {
      const base=getComputedStyle(old.node).transform;
      const motion=old.node.animate([{transform:`translate(${old.rect.x-next.x}px,${old.rect.y-next.y}px) ${base==='none'?'':base}`},{transform:base}], {duration:220,easing:'cubic-bezier(.2,.7,.3,1)'});
      layouts.set(old.node,motion);
    }
  }
  if (reduced || !event?.card) return;
  const target = [...document.querySelectorAll('.table-cards [data-card-id]')].find(n => n.dataset.cardId === event.card);
  const old = previous.get(event.card);
  const origin = old?.rect || document.querySelector('.original-opponents')?.getBoundingClientRect();
  if (!origin) return;
  const destination = target || document.querySelector('.table-cards');
  if (!destination) return;
  const end = destination.getBoundingClientRect();
  const flying = (target || old?.node)?.cloneNode(true);
  if (!flying) return;
  const width = target?.offsetWidth || old?.width || 58, height = target?.offsetHeight || old?.height || 93;
  const left=end.x+(end.width-width)/2,top=end.y+(end.height-height)/2;
  Object.assign(flying.style,{position:'fixed',left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`,zIndex:'100',pointerEvents:'none',margin:'0',transformOrigin:'center'});
  flying.setAttribute('aria-hidden','true');
  document.body.append(flying);
  if (target) target.style.visibility='hidden';
  const dx=origin.x+origin.width/2-end.x-end.width/2,dy=origin.y+origin.height/2-end.y-end.height/2,arc=Math.min(70,Math.max(18,Math.hypot(dx,dy)*.14));
  const base=target?getComputedStyle(target).transform:'none';
  const frames=Array.from({length:21},(_,i)=>{
    const t=i/20,remaining=1-t;
    const scale=old?1+(old.width/width-1)*remaining:1;
    return {offset:t,transform:`translate(${dx*remaining}px,${dy*remaining-4*arc*t*remaining}px) rotate(${-12*remaining}deg) scale(${scale}) ${base==='none'?'':base}`,opacity:target?1:Math.min(1,remaining*4)};
  });
  const motion=flying.animate(frames,{duration:400,easing:'linear'});
  const flight={motion,flying,target};flights.add(flight);
  motion.finished.catch(()=>{}).finally(()=>{flights.delete(flight);flying.remove();if(target)target.style.visibility='';});
}
addEventListener('pagehide',stopFlights);
export function captureBoardPieces() {
  return new Map([...document.querySelectorAll('[data-square] .piece')].map(node=>[Number(node.parentElement.dataset.square),node.getBoundingClientRect()]));
}
export function restoreBoardPieces(previous,event) {
  if(!event || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.cardMotion==='false' || document.body.classList.contains('quiet-effects'))return;
  const before=previous.get(event.from),piece=document.querySelector(`[data-square="${event.to}"] .piece`);
  if(before && piece) {
    const after=piece.getBoundingClientRect();piece.style.position='relative';piece.style.zIndex='3';
    piece.animate([{transform:`translate(${before.x+before.width/2-after.x-after.width/2}px,${before.y+before.height/2-after.y-after.height/2}px)`},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.65,.3,1)'});
  }
  if(Number.isInteger(event.cell))document.querySelector(`[data-cell="${event.cell}"]`)?.animate([{transform:'scale(.88)',opacity:.6},{transform:'none',opacity:1}],{duration:170,easing:'ease-out'});
}
