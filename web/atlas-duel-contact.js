import {duelSounds} from './atlas-duel-audio.js';
import {dressRing} from './atlas-gallery.js';
import {createArenaContactLayer as baseLayer} from './arena-contact.js';

export function createArenaContactLayer(low,motion){
  const sound=duelSounds();
  const base=baseLayer(low,motion);
  const feedback=document.querySelector('#feedback');
  let lastId=0,lastGame,hide,dressed=false;
  return (scene,fighters,g,confirmed)=>{
    if(!dressed){dressRing(scene,fighters,low);dressed=true}
    base(scene,fighters,g,confirmed);
    if(!g)return;
    sound(g);
    // A short view impulse never changes simulation positions or the DOM HUD.
    if(lastGame!==g){
      let offset=0;
      scene.onBeforeRender=(_renderer,_scene,camera)=>{
        const impact=g.events.findLast(e=>e.type==='hit');
        if(!impact||motion.matches||g.phase!=='running')return;
        const age=g.elapsed-impact.at;
        if(age>170)return;
        offset=(impact.seat?1:-1)*.046*Math.sin((age+10)*.061)*Math.exp(-age/60);
        camera.position.x+=offset;camera.updateMatrixWorld();
      };
      scene.onAfterRender=(_renderer,_scene,camera)=>{
        if(offset){camera.position.x-=offset;camera.updateMatrixWorld();offset=0}
      };
    }
    if(lastGame!==g){
      lastGame=g;lastId=0;feedback.textContent='';
      document.querySelector('#mode-label').textContent=new URLSearchParams(location.search).get('bots')==='0'?'تدريب بلا روبو':'تدريب ضد الروبو · بلا كوينز';
    }
    for(const [i,p] of g.members.entries()){
      const f=fighters[i],left=p.downUntil-g.elapsed;
      if(left>0&&p.hp>0){
        const amount=Math.max(0,Math.min(1,(590-left)/125,left/190));
        f.body.rotation.x=-.2+amount*1.35;
        f.body.position.y=-amount*.19;
      }
    }
    for(const e of g.events){
      if(e.id<=lastId)continue;
      lastId=e.id;
      if(!['hit','block'].includes(e.type))continue;
      feedback.textContent=e.parry?'ردّيت الضربة!':e.type==='block'?'صدّ ناجح':g.members[e.seat].downUntil>g.elapsed?'طيحة · −'+e.damage:'−'+e.damage;
      clearTimeout(hide);hide=setTimeout(()=>feedback.textContent='',1650);
    }
  };
}
