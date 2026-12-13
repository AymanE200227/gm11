// Find the first audible transient once at decode time. Never play a whole SFX reel.
export function pickupWindow(buffer){
  const data=buffer.getChannelData(0),rate=buffer.sampleRate;let peak=0;
  for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
  let onset=0;const threshold=Math.max(.004,peak*.035);
  while(onset<data.length&&Math.abs(data[onset])<threshold)onset++;
  const offset=Math.max(0,onset/rate-.008);
  return {offset,duration:Math.min(.32,Math.max(0,buffer.duration-offset))};
}
export class GameAudio {
  constructor(){this._enabled=true;this.active=true;this.samples=new Map();this.rawSamples=new Map();this.voices=[];this.windows=new Map();this.noiseBuffers=new Map();}
  get enabled(){return this._enabled;}
  set enabled(value){this._enabled=!!value;if(!value)this.stopVoices();if(this.master&&this.context)this.master.gain.setTargetAtTime(value ? .14 : 0,this.context.currentTime,.02);}
  stopVoices(){for(const source of this.voices.splice(0)){source.stop();source.disconnect();}}
  loadSample(name,url){this.rawSamples.set(name,fetch(url).then(r=>{if(!r.ok)throw Error('Sound unavailable');return r.arrayBuffer();}).catch(()=>null));}
  async unlock(){if(!this.context){this.context=new (window.AudioContext||window.webkitAudioContext)();this.master=this.context.createGain();this.master.gain.value=this.enabled ? .14 : 0;this.master.connect(this.context.destination);for(const [name,p] of this.rawSamples)p.then(bytes=>bytes&&this.context.decodeAudioData(bytes)).then(buffer=>{if(buffer)this.samples.set(name,buffer);}).catch(()=>{});}if(this.active)await this.context.resume();if(!this.active)await this.context.suspend();}
  startAmbience(){if(!this.context||this.ambience)return;const c=this.context,buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buffer.getChannelData(0);let low=0;
    for(let i=0;i<data.length;i++){low=(low+.02*(Math.random()*2-1))/1.02;data[i]=low*3.5;}
    const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain(),sway=c.createOscillator(),depth=c.createGain();
    source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=540;gain.gain.value=.14;sway.frequency.value=.13;depth.gain.value=.045;sway.connect(depth);depth.connect(gain.gain);source.connect(filter);filter.connect(gain);gain.connect(this.master);source.start();sway.start();this.ambience={source,filter,gain,sway,depth};
  }
  tone(frequency,duration=.1,type='sine',end=frequency){if(!this.enabled||this.context?.state!=='running')return;const c=this.context,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);g.gain.setValueAtTime(.5,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(this.master);o.onended=()=>{o.disconnect();g.disconnect();};o.start(t);o.stop(t+duration);}
  noise(duration=.12,frequency=600,gain=.4){if(!this.enabled||this.context?.state!=='running')return;const c=this.context;let b=this.noiseBuffers.get(duration);if(!b){b=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);this.noiseBuffers.set(duration,b);}const s=c.createBufferSource(),filter=c.createBiquadFilter(),volume=c.createGain();s.buffer=b;filter.type='lowpass';filter.frequency.value=frequency;volume.gain.value=gain;s.connect(filter);filter.connect(volume);volume.connect(this.master);s.onended=()=>{s.disconnect();filter.disconnect();volume.disconnect();};s.start();}
  play(kind){if(!this.enabled)return;if(this.samples.has(kind)&&this.context?.state==='running'){
    const c=this.context,buffer=this.samples.get(kind),s=c.createBufferSource(),g=c.createGain(),t=c.currentTime;
    if(!this.windows.has(kind))this.windows.set(kind,kind==='coin'?pickupWindow(buffer):{offset:0,duration:Math.min(.8,buffer.duration)});
    const {offset,duration}=this.windows.get(kind);if(duration<=0)return;
    while(this.voices.length>=3){const old=this.voices.shift();old.stop();}
    s.buffer=buffer;s.connect(g);g.connect(this.master);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.004);g.gain.setValueAtTime(1,t+Math.max(.005,duration-.04));g.gain.linearRampToValueAtTime(0,t+duration);
    this.voices.push(s);s.onended=()=>{this.voices=this.voices.filter(v=>v!==s);s.disconnect();g.disconnect();};s.start(t,offset,duration);s.stop(t+duration+.005);return;
  }if(kind==='jump')this.tone(220,.16,'sine',620);else if(kind==='coin')this.tone(1100,.13,'sine',1600);else if(kind==='hit'){this.noise(.2,1400,.8);this.tone(90,.18,'triangle',35);}else if(kind==='slide')this.noise(.23,1600,.25);else if(kind==='step')this.noise(.055,380,.4);else if(kind==='attack'){this.noise(.1,2800,.4);this.tone(180,.08,'triangle',70);}}
  setActive(active){this.active=!!active;if(!active)this.stopVoices();if(!this.context)return;active?this.context.resume():this.context.suspend();}
  diagnostics(){return {enabled:this.enabled,context:this.context?.state,voices:this.voices.length,noiseBuffers:this.noiseBuffers.size,ambienceNodes:this.ambience?5:0,pickup:this.windows.get('coin')};}
  dispose(){if(this.ambience){this.ambience.source.stop();this.ambience.sway.stop();Object.values(this.ambience).forEach(n=>n.disconnect());this.ambience=null;}this.noiseBuffers.clear();this.context?.close();}
}
