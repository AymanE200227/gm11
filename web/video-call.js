import {TableVoice} from './voice.js';
import {avatar} from './social.js';

export class VideoCall {
  constructor(api,icon,notify,getUser,beforeStart,esc) {
    Object.assign(this,{api,icon,notify,getUser,beforeStart,esc});
    this.dialog=document.createElement('dialog');
    this.dialog.className='video-call-dialog';
    this.dialog.setAttribute('aria-labelledby','video-call-title');
    document.body.append(this.dialog);
    this.voice=new TableVoice(api,()=>this.paint(),notify);
    this.dialog.addEventListener('close',()=>{if(!this.dialog.open){this.attempt++;this.joining=false;this.voice.leave();}});
    this.dialog.addEventListener('click',e=>e.stopPropagation());
    addEventListener('game11-native-pause',()=>this.close());
    this.attempt=0;
  }
  async open(scope) {
    if(this.dialog.open)return;
    this.error='';this.joining=false;
    this.dialog.innerHTML=`<header class="panel-heading"><div><h2 id="video-call-title">مكالمة الفيديو</h2><p class="call-status" role="status" aria-live="polite"></p></div><button class="icon-button" data-call-close aria-label="نسد المكالمة" title="نسد المكالمة">${this.icon('X')}</button></header><div class="video-call-grid"><section class="video-tile local-tile"><video class="local-video" muted autoplay playsinline hidden></video><div class="video-placeholder"><span class="avatar">${avatar(this.getUser(),this.esc,this.icon)}</span><strong>الكاميرا مطفية</strong></div><span class="video-name">أنت</span></section></div><p class="call-waiting">دخل للمكالمة باش يشوفوك ويسمعوك صحاب الدردشة.</p><div class="video-call-actions"><button class="primary" data-call-start>${this.icon('Video')} ندخل بالفيديو</button><button class="call-control" data-call-mute hidden></button><button class="call-control" data-call-camera hidden></button><button class="call-control call-leave" data-call-leave hidden>${this.icon('PhoneOff')}<span>نخرج</span></button></div><p class="call-network-note" hidden>الاتصال بين الشبكات يقدر يحتاج سيرفر TURN.</p>`;
    this.dialog.showModal();
    this.dialog.querySelector('[data-call-close]').onclick=()=>this.close();
    this.dialog.querySelector('[data-call-leave]').onclick=()=>this.close();
    this.dialog.querySelector('[data-call-start]').onclick=async()=>{
      if(this.joining)return;
      const attempt=++this.attempt;
      this.joining=true;this.error='';this.paint();
      try {
        await this.beforeStart?.();
        if(attempt!==this.attempt || !this.dialog.open)return;
        await this.voice.join(scope,this.getUser().id,{video:true,host:this.dialog.querySelector('.video-call-grid')});
        if(attempt!==this.attempt || !this.dialog.open)return;
        this.dialog.querySelector('.local-video').srcObject=this.voice.stream;
      }catch(error){if(attempt===this.attempt)this.error=error.message;}
      finally {if(attempt===this.attempt){this.joining=false;this.paint();}}
    };
    this.dialog.querySelector('[data-call-mute]').onclick=()=>this.voice.toggleMute();
    this.dialog.querySelector('[data-call-camera]').onclick=()=>{
      for(const track of this.voice.stream?.getVideoTracks() || [])track.enabled=!track.enabled;
      this.paint();this.voice.poll();
    };
    this.paint();
  }
  paint() {
    if(!this.dialog.open)return;
    const live=!!this.voice.stream, cameraOn=this.voice.stream?.getVideoTracks().some(t=>t.enabled && t.readyState==='live');
    const status=this.dialog.querySelector('.call-status');
    status.textContent=this.error || this.voice.failure || this.voice.status || 'الكاميرا والميكرو مطفيين';
    status.dataset.error=String(!!(this.error || this.voice.failure));
    const start=this.dialog.querySelector('[data-call-start]');
    start.hidden=live;start.disabled=this.joining;
    start.innerHTML=this.icon(this.joining?'LoaderCircle':'Video')+(this.joining?' كنربطو…':this.error?' نعاود نجرب':' ندخل بالفيديو');
    const mic=this.dialog.querySelector('[data-call-mute]'),camera=this.dialog.querySelector('[data-call-camera]');
    mic.hidden=camera.hidden=this.dialog.querySelector('[data-call-leave]').hidden=!live;
    mic.innerHTML=this.icon(this.voice.muted?'MicOff':'Mic')+`<span>${this.voice.muted?'نشعل الميكرو':'نكتم الميكرو'}</span>`;
    mic.setAttribute('aria-pressed',String(this.voice.muted));
    camera.innerHTML=this.icon(cameraOn?'Video':'VideoOff')+`<span>${cameraOn?'نطفي الكاميرا':'نشعل الكاميرا'}</span>`;
    camera.setAttribute('aria-pressed',String(!cameraOn));
    this.dialog.querySelector('.local-video').hidden=!cameraOn;
    this.dialog.querySelector('.local-tile .video-placeholder').hidden=!!cameraOn;
    const grid=this.dialog.querySelector('.video-call-grid');
    const peers=[...this.voice.peers.values()];
    for(const tile of grid.querySelectorAll('[data-peer]'))if(!this.voice.peers.has(tile.dataset.peer))tile.remove();
    for(const peer of peers) {
      let tile=[...grid.querySelectorAll('[data-peer]')].find(t=>t.dataset.peer===peer.id);
      if(!tile) {
        tile=document.createElement('section');tile.className='video-tile';tile.dataset.peer=peer.id;
        tile.innerHTML=`<div class="video-placeholder">${this.icon('VideoOff')}<strong></strong></div><span class="video-name"></span>`;
        grid.append(tile);tile.prepend(peer.audio);
      }
      tile.querySelector('.video-name').textContent=peer.name+(peer.muted?' · الميكرو مطفي':'');
      const connected=peer.pc.connectionState==='connected';
      const showing=connected && peer.camera!==false && peer.audio.srcObject?.getVideoTracks().some(t=>t.readyState==='live');
      peer.audio.hidden=!showing;
      tile.querySelector('.video-placeholder').hidden=showing;
      tile.querySelector('.video-placeholder strong').textContent=connected?'الكاميرا مطفية':'كنربطو الاتصال…';
    }
    grid.dataset.peers=String(peers.length);
    const waiting=this.dialog.querySelector('.call-waiting');
    waiting.hidden=peers.length>0;
    waiting.textContent=live?'راك فالمكالمة. كنتسناو صحاب الدردشة يدخلو.':'دخل للمكالمة باش يشوفوك ويسمعوك صحاب الدردشة.';
    this.dialog.querySelector('.call-network-note').hidden=!live || this.voice.relay;
  }
  close(){if(this.dialog.open)this.dialog.close();this.attempt++;this.joining=false;this.voice.leave();}
}
