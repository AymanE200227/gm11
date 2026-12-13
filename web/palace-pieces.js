// One transparent atlas baked from the board models in Blender. Using one
// image keeps the complete 3D styling independent of gameplay hitboxes.
const sprite = (index, kind) => `<span aria-hidden="true" class="palace-sprite ${kind} piece-col-${index%6} piece-row-${Math.floor(index/6)}"></span>`;
export function chessPiece(type,color){
  const index='prnbqk'.indexOf(type);
  return index<0?'':sprite((color==='w'?0:6)+index,'chess-piece');
}
export function xoPiece(value){return value===null?'':sprite(12+value,'xo-piece');}
export const damaPiece=(seat,king)=>sprite(14+seat*2+Number(king),'dama-piece');
export const parcheesiPiece=seat=>sprite(18+seat,'parcheesi-piece');
