// Only suspend work owned by the lobby. Chat, calls, authentication and room
// heartbeats must continue. Iframe pagehide owns the game's renderer and mixer.
export class GameFocus {
  state='resumed';
  #paused=new Set();
  #media=new Set();
  #listener=()=>{this.state=document.hidden?'suspended':'active'};
  get exclusive(){return this.state==='active'||this.state==='suspended'}
  enter(dialog){
    if(this.exclusive||this.state==='disposed')return;
    this.#listener();
    document.addEventListener('visibilitychange',this.#listener);
    for(const a of document.getAnimations()){
      const target=a.effect?.target;
      if(a.playState==='running'&&target?.closest('main,.royal-lobby')&&!dialog.contains(target)){
        a.pause();this.#paused.add(a);
      }
    }
    for(const el of document.querySelectorAll('main video,main audio')){
      if(!el.paused&&!el.srcObject&&!el.closest('dialog')){
        this.#media.add(el);el.pause();
      }
    }
    // IntersectionObserver stops the lobby WebGL previews, including previews
    // added by a later account refresh while the game is running.
    document.body.dataset.catchFocus='true';
  }
  resume(){
    if(!this.exclusive)return;
    document.removeEventListener('visibilitychange',this.#listener);
    delete document.body.dataset.catchFocus;
    this.state='resumed';
    for(const a of this.#paused)if(a.playState==='paused'&&a.effect?.target?.isConnected)a.play();
    for(const el of this.#media)if(el.isConnected&&!document.hidden)el.play().catch(()=>{});
    this.#paused.clear();this.#media.clear();
  }
  dispose(){this.resume();this.state='disposed'}
}
export const gameFocus=new GameFocus();
