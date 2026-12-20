import {GameAudio as Mixer} from './game-audio-source.js';
import {arenaWeapons} from './arena-simulation.js';

// One mixer per isolated duel frame. Use the host's audio unlock, mute,
// background and disposal paths. No separate AudioContext or audio downloads.
const colour={axe:[1150,99,42],sword:[3250,154,66],spear:[2200,197,78]};
let current;
export class GameAudio extends Mixer {
  constructor(){super();current=this}
  play(kind){
    // In this practice host 'coin' denotes a block. The contact layer below
    // has the actual weapon, parry and accepted attack timing for both seats.
    if(!['attack','coin','hit'].includes(kind))super.play(kind);
  }
  dispose(){if(current===this)current=null;super.dispose()}
}

export function duelSounds(){
  let last,through=0;
  const swung=[0,0];
  return (game,mixer=current)=>{
    if(!game)return;
    if(last!==game){last=game;through=0;swung.fill(0)}
    const audible=mixer?.enabled&&mixer.active&&mixer.context?.state==='running';
    for(const [i,p] of game.members.entries()){
      if(p.attackId<=swung[i])continue;
      const age=game.elapsed-p.attackAt-arenaWeapons[p.weapon].windup;
      if(age < -85)continue;
      swung[i]=p.attackId;
      if(!audible||age>40)continue;
      const [filter,pitch]=colour[p.weapon];
      mixer.noise(.115,filter,.34);
      mixer.tone(pitch*1.5,.095,'triangle',pitch*.65);
    }
    for(const e of game.events){
      if(e.id<=through)continue;
      through=e.id;
      if(!audible||game.elapsed-e.at>180||!['hit','block'].includes(e.type))continue;
      const [filter,pitch,bass]=colour[game.members[e.source].weapon];
      if(e.type==='block'){
        const ring=e.parry?1570:830;
        mixer.noise(.055,4300,.41);
        mixer.tone(ring,e.parry?.29:.13,'sine',ring*.96);
        mixer.tone(ring*1.49,.085,'sine',ring*1.43);
      }else{
        mixer.noise(.14,filter*.75,.66);
        mixer.tone(pitch,.19,'triangle',bass);
      }
    }
  };
}
