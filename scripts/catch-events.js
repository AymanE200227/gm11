// One cursor for the active round. Never replay a persistent lastCollision,
// bot-versus-bot contact, or a backlog of stale hits after a slow frame.
const labels={bus:'طوبيس',car:'طوموبيل',train:'طرام',bar:'حاجز علوي',crate:'صندوق'};
export function createContactFeedback(audio,effects,seat,notice){
 let round=null,seen=0,last=-Infinity,hideAt=0;
 return function feedback(g,reference){
  if(round!==g){
   round=g;seen=0;last=-Infinity;hideAt=0;
   notice.classList.remove('visible');
  }
  if(hideAt&&g.elapsed>=hideAt){notice.classList.remove('visible');hideAt=0}
  if(g.eventId===seen)return;
  let hit=false;
  for(let i=0;i<g.events.length;i++){
   const e=g.events[i];
   if(e.id<=seen)continue;
   seen=e.id;
   if(g.elapsed-e.at>300)continue;
   const p=g.members[e.seat];
   if(e.type==='collision'&&e.seat===seat){
    effects.emit(p.x,.85,0,'hit',22);
    notice.textContent='اصطدام: '+(labels[e.kind]||'حاجز');
    notice.classList.add('visible');hideAt=g.elapsed+1100;
    hit=true;
   }else if(e.type==='grab'||e.type==='hand-hit'){
    effects.emit(p.x,p.y+.9,reference-p.gap,'hit',14);
    if(e.seat===seat||e.source===seat)hit=true;
   }
  }
  if(hit&&g.elapsed-last>=180){audio.play('hit');last=g.elapsed}
 };
}
