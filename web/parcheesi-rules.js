// Local four-player, one-die Ludo/Parcheesi practice. No wallet/network effects.
// Variant is disclosed in the UI; no claim to implement every regional rule.
export const TRACK=[
 [6,0],[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],
 [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],
 [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],
 [14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0]
];
export const START=[14,27,40,1];
export const HOME=[Array.from({length:6},(_,i)=>[i+1,7]),Array.from({length:6},(_,i)=>[7,13-i]),Array.from({length:6},(_,i)=>[13-i,7]),Array.from({length:6},(_,i)=>[7,i+1])];
export const SAFE=new Set([...START,9,22,35,48]);
export const newParcheesi=()=>({version:1,turn:0,die:null,tokens:Array.from({length:4},()=>[-1,-1,-1,-1]),winner:null,sixes:0,last:''});
export function validParcheesi(s){return s?.version===1&&Number.isInteger(s.turn)&&s.turn>=0&&s.turn<4&&(s.die===null||Number.isInteger(s.die)&&s.die>=1&&s.die<=6)&&Array.isArray(s.tokens)&&s.tokens.length===4&&s.tokens.every(a=>Array.isArray(a)&&a.length===4&&a.every(n=>Number.isInteger(n)&&n>=-1&&n<=57))&&(s.winner===null||Number.isInteger(s.winner)&&s.winner>=0&&s.winner<4);}
export function destination(s,token){const p=s.tokens[s.turn][token];return p===-1?(s.die===6?0:null):p+s.die<=57?p+s.die:null;}
export function legalTokens(s){return s.die===null||s.winner!==null?[]:s.tokens[s.turn].flatMap((p,t)=>p<57&&destination(s,t)!==null?[t]:[]);}
function next(s){do{s.turn=(s.turn+1)%4;}while(s.out?.includes(s.turn));s.die=null;s.sixes=0;}
export function roll(s,die){
 if(s.winner!==null||s.die!==null||!Number.isInteger(die)||die<1||die>6)throw Error('Invalid roll');
 s.die=die;s.sixes=die===6?s.sixes+1:0;
 if(s.sixes===3){s.last='3 مرات 6: دازت النوبة';next(s);return;}
 if(!legalTokens(s).length){s.last=`خرج ${die}، ما كايناش حركة`;if(die!==6)next(s);else s.die=null;}
}
export function moveToken(s,token){
 if(!legalTokens(s).includes(token))throw Error('Illegal token');
 const who=s.turn,die=s.die,pos=destination(s,token);s.tokens[who][token]=pos;s.last='تحركات الحجرة';
 if(pos<51){const index=(START[who]+pos)%52;if(!SAFE.has(index))for(let p=0;p<4;p++)if(p!==who)for(let t=0;t<4;t++){const other=s.tokens[p][t];if(other>=0&&other<51&&(START[p]+other)%52===index){s.tokens[p][t]=-1;s.last='شدّيتي حجرة ورجعات للدار';}}}
 if(s.tokens[who].every(p=>p===57)){s.winner=who;s.last='ربحتي الجولة!';}
 if(die===6){s.die=null;}else next(s);
}
export function tokenCell(player,position){return position<0||position===57?null:position<51?TRACK[(START[player]+position)%52]:HOME[player][position-51];}
