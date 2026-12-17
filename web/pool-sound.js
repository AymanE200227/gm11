// Short modal resonances and filtered transients. One mix bus, no audio downloads.
const tones={
  strike:[170,462,1180,.086,.026],
  contact:[940,1970,3250,.055,.008],
  rail:[148,286,580,.085,.019],
  pocket:[92,196,386,.165,.063],
  frame:[523,659,784,.31,0]
};
export class TableSound{
  constructor(){
    this.volume=.45;this.enabled=true;this.recent={};
    try{
      this.enabled=localStorage.getItem('lama-pool-audio')!=='off'&&localStorage.getItem('game11-sound')!=='off';
      const value=Number(localStorage.getItem('game11-volume')??.45);
      if(Number.isFinite(value))this.volume=Math.max(0,Math.min(1,value));
    }catch{}
  }
  unlock(){
    if(!this.enabled||this.unavailable||document.hidden)return;
    try{
      if(!this.ctx){
        const a=this.ctx=new (window.AudioContext||window.webkitAudioContext)();
        this.bus=a.createGain();this.bus.gain.value=this.volume;this.bus.connect(a.destination);
        this.noise=a.createBuffer(1,Math.ceil(a.sampleRate*.08),a.sampleRate);
        const samples=this.noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{this.unavailable=true;}
  }
  toggle(){
    this.enabled=!this.enabled;
    try{localStorage.setItem('lama-pool-audio',this.enabled?'on':'off')}catch{}
    if(this.bus)this.bus.gain.value=this.enabled?this.volume:0;
    this.unlock();
  }
  play(events,lead=0){
    const a=this.ctx;
    if(!this.enabled||a?.state!=='running'||!this.volume||document.hidden)return;
    const loudest={};
    for(const e of events)if(e.force>(loudest[e.type]?.force||0))loudest[e.type]=e;
    for(const {type,force} of Object.values(loudest)){
      const t=a.currentTime+(type==='strike'?lead:0);
      if(!tones[type]||t-(this.recent[type]??-1)<.036)continue;
      this.recent[type]=t;
      const [low,mid,hi,duration,noise]=tones[type],amp=.22*Math.sqrt(force);
      const voice=(node,at,length,level)=>{
        const g=a.createGain();g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+length);
        node.connect(g);g.connect(this.bus);
      };
      [low,mid,hi].forEach((frequency,i)=>{
        const o=a.createOscillator(),at=t+(type==='frame'?.085*i:type==='pocket'?.018*i:0);
        o.frequency.value=frequency*(type==='frame'?1:.93+force*.09);
        voice(o,at,duration,amp/(1+i));o.start(at);o.stop(at+duration);
      });
      if(noise){
        const transient=a.createBufferSource(),filter=a.createBiquadFilter();
        filter.frequency.value=hi;transient.buffer=this.noise;transient.connect(filter);
        voice(filter,t,noise,amp*.88);transient.start(t);transient.stop(t+noise);
      }
    }
  }
}
