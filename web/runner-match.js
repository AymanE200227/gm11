import {DEFAULT_RUNNER} from './runner-character-catalog.js';
import {arenaCommands} from './arena-simulation.js';
export function chaseShell(icon,room) {
  const title={hunt:'مطاردة الفرقة',arena:'حلبة الأطلس',race:'سباق النقط',chase:'مطاردة المدينة'}[room.kind];
  return `<main class="chase-page ${room.kind==='arena'?'arena-page':''}"><div class="table-top"><button class="icon-button" data-page="home" aria-label="نرجع" title="نرجع">${icon('ArrowRight')}</button><div><h2>${title}</h2><small dir="ltr">${room.id} · 1 vs ${room.kind==='hunt'?room.players.length-1:1}</small></div><span class="pot-badge"><game-coin></game-coin>${room.pot}</span><button class="icon-button" data-do="leave" title="ننسحب" aria-label="ننسحب">${icon('LogOut')}</button></div><div id="chase-stage"></div><div class="chase-footer"><button class="secondary" data-do="table-chat">${icon('MessagesSquare')}دردشة الطابلة</button><button class="secondary" data-game="${room.kind}" id="chase-rematch" hidden>${icon('RotateCcw')}جولة جديدة</button><span id="chase-connection" role="status"></span></div></main>`;
}
export class RunnerMatch {
  constructor({api,onRoom,notify}) {
    Object.assign(this,{api,onRoom,notify});this.generation=0;this.queue=[];
    addEventListener('message',e=>{
      if(!this.frame||e.source!==this.frame.contentWindow||e.origin!==this.origin)return;
      if(e.data?.type===`game11-${this.kind}-ready`)this.ready(e.data);
      if(e.data?.type===`game11-${this.kind}-input`&&(this.kind==='arena'?arenaCommands:this.kind==='hunt'?['left','right','jump','slide','catch','shoot']:['left','right','jump','slide','catch']).includes(e.data.command)&&Number.isSafeInteger(e.data.seq)) {
        if(this.queue.length>=8)return;
        this.queue.push({type:'input',command:e.data.command,seq:e.data.seq});if(!this.flushTimer)this.flushTimer=setTimeout(()=>{this.flushTimer=null;this.flush();},8);
      }
      if(e.data?.type==='game11-arcade-ready'){
        this.update(this.room);
        if(this.kind==='hunt'&&document.activeElement===document.body)this.frame.focus({preventScroll:true});
      }
      if(e.data?.type==='game11-arcade-error')this.notify('ما قدرناش نشغلو الرسومات. تقدر تنسحب ولا تعاود تفتح الجولة.');
    });
  }
  mount(room) {
    this.stop();this.room=room;this.id=room.id;this.kind=room.kind;
    this.origin=['localhost','127.0.0.1'].includes(location.hostname)?'http://127.0.0.1:3113':'https://game11-downloads.game11.workers.dev';
    this.frame=document.createElement('iframe');this.frame.title=this.kind==='hunt'?'مطاردة الفرقة':this.kind==='arena'?'حلبة الأطلس · جوج لعابة':'مطاردة المدينة · جوج لعابة';
    const quality=['low','high'].includes(document.body.dataset.graphicsQuality)?document.body.dataset.graphicsQuality:'auto';
    const character=room.game.members[room.seat].character||DEFAULT_RUNNER;
    this.frame.src=this.origin+`/games/${this.kind==='arena'?'game11-arena':'subway-runner'}/index-648.html?online=1&mode=${this.kind}&quality=`+quality+'&character='+encodeURIComponent(character)+'&track='+encodeURIComponent(this.getSettings?.()?.runnerTrack||'night-market');
    this.frame.setAttribute('sandbox','allow-scripts allow-same-origin');this.frame.allow='autoplay; fullscreen';this.frame.referrerPolicy='no-referrer';
    document.querySelector('#chase-stage').replaceChildren(this.frame);this.frame.onload=()=>this.update(this.room);
    this.poll(this.generation);this.update(room);
  }
  update(room) {
    if(!room||room.id!==this.id||room.version<this.room.version||
       (room.version===this.room.version&&room.game.serverNow<this.room.game.serverNow))return false;
    this.room=room;
    this.frame?.contentWindow?.postMessage({type:`game11-${this.kind}-state`,room},this.origin);
    const rematch=document.querySelector('#chase-rematch');if(rematch)rematch.hidden=room.status!=='finished';
    const leave=document.querySelector('.chase-page [data-do="leave"]');
    if(leave)leave.hidden=room.status==='finished';
    return true;
  }
  async ready(data={}){
    if(this.readySent||!this.id||this.room.status!=='playing')return;
    const generation=this.generation;this.readySent=true;clearTimeout(this.readyTimer);
    try{await this.api(`/rooms/${this.id}/action`,{type:'ready',...(this.kind==='arena'?{weapon:data.weapon,gear:data.gear,style:data.style}:{})});}catch(e){
      if(generation!==this.generation)return;
      this.readySent=false;this.notify(e.message);
      clearTimeout(this.readyTimer);
      this.readyTimer=setTimeout(()=>this.ready(data),1500);
    }
  }
  async flush() {
    if(this.sendingGeneration===this.generation||!this.id)return;const id=this.id,generation=this.generation;this.sendingGeneration=generation;
    let current;
    try {while(this.queue.length&&generation===this.generation){current=this.queue.splice(0,4);await this.api(`/rooms/${id}/action`,current.length===1?current[0]:{type:'inputs',inputs:current.map(({command,seq})=>({command,seq}))});}}
    catch(e){if(generation===this.generation){const sequences=[...(current||[]).map(p=>p.seq),...this.queue.map(p=>p.seq)];this.queue=[];this.frame?.contentWindow?.postMessage({type:`game11-${this.kind}-input-rejected`,sequences},this.origin);this.notify(e.message);}}
    finally{if(this.sendingGeneration===generation)this.sendingGeneration=null;}
  }
  async poll(generation) {
    if(generation!==this.generation||!this.id)return;
    try {
      if(!document.hidden) {
        const sent=performance.now(),room=await this.api(`/rooms/${this.id}`);if(generation!==this.generation)return;
        room.transport={rtt:performance.now()-sent};
        if(this.update(room))this.onRoom(room);
        const status=document.querySelector('#chase-connection');if(status)status.textContent='';
        if(this.room.status==='finished')return;
      }
    }catch {const status=document.querySelector('#chase-connection');if(status)status.textContent='كنرجعو الاتصال…';}
    if(generation===this.generation)this.timer=setTimeout(()=>this.poll(generation),150);
  }
  stop(){this.generation++;clearTimeout(this.timer);clearTimeout(this.readyTimer);clearTimeout(this.flushTimer);this.flushTimer=null;this.frame?.remove();this.frame=null;this.id=null;this.queue=[];this.readySent=false;}
}
