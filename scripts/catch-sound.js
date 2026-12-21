export const catchSoundNames=['step','jump','slide','shield','boost','attack','hit','shoot','escape'];

export function prepareCatchSound(audio){
  for(const name of catchSoundNames)audio.loadSample(name,'assets/sfx/'+name+'.wav');
}

export function cueCatchSound(audio,name,frequency,duration,type,end){
  if(audio.samples.has(name))audio.play(name);
  else audio.tone(frequency,duration,type,end);
}
