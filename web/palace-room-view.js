import { chess8, xo4, palaceStage, parcheesiBases, parcheesiCell, pointStyle, polygonStyle } from './palace-layout.js';
import { chessPiece, xoPiece, parcheesiPiece } from './palace-pieces.js';
import { tokenCell } from './parcheesi-rules.js';

const colors = ['الحمر','الزرق','الصفر','الخضر'];
const pieces = {p:'بيدق',r:'رخ',n:'حصان',b:'فيل',q:'وزير',k:'ملك'};
export function palaceRoomBoard(r, selected, promotion, escape) {
  const g = r.game;
  if (g.kind === 'xo4') return palaceStage('palace-xo-4x4.png', xo4.map((poly, i) =>
    `<button class="palace-cell" data-position="${polygonStyle(poly)}" data-cell="${i}" aria-label="الخانة ${i+1}" ${g.legalMoves.some(move=>move.cell===i)?'':'disabled'}>${xoPiece(g.board[i])}</button>`).join(''));
  if (g.kind === 'chess') {
    const active = promotion?.room === r.id && promotion.version === r.version;
    const board = palaceStage('palace-chess-corrected-v2.png', chess8.map((poly, visual) => {
      const i = r.seat === 1 ? 63 - visual : visual;
      const square = 'abcdefgh'[i%8]+(8-Math.floor(i/8)), piece = g.board[i];
      const target = g.legalMoves.some(m=>m.from===selected&&m.to===square);
      const source = g.legalMoves.some(m=>m.from===square);
      return `<button class="palace-cell ${selected===square?'is-selected':''} ${target?'is-target':''}" data-position="${polygonStyle(poly)}" data-chess-square="${square}" aria-label="${square} ${pieces[piece?.type] || ''}" ${source||target?'':'disabled'}>${piece?chessPiece(piece.type,piece.color):''}</button>`;
    }).join(''));
    const choices = active ? `<div class="practice-status"><strong>ترقية البيدق</strong>${['q','r','b','n'].map(type=>`<button class="secondary" data-chess-promote="${type}" aria-label="${pieces[type]}">${pieces[type]}</button>`).join('')}</div>` : '';
    return (g.check?'<p class="practice-status" role="status">كش!</p>':'')+choices+board;
  }
  const p = g.parcheesi;
  const tokens = p.tokens.flatMap((group, seat) => g.out.includes(seat) ? [] : group.map((position, index) => {
    let point = position < 0 ? parcheesiBases[seat][index] : position === 57
      ? {x:445+seat%2*36,y:852+Math.floor(seat/2)*32} : parcheesiCell(tokenCell(seat,position));
    if (position>=0&&position<57) {
      const stack=group.map((value,i)=>value===position?i:-1).filter(i=>i>=0);
      if(stack.length>1){const slot=stack.indexOf(index);point={x:point.x+(slot%2-.5)*19,y:point.y+(Math.floor(slot/2)-.5)*17};}
    }
    const enabled = seat === r.seat && g.legalTokens.includes(index);
    return `<button class="parcheesi-token token-${seat} ${enabled?'can-move':''}" data-position="${pointStyle(point,42,44)}" data-parch-token="${index}" aria-label="${colors[seat]} حجرة ${index+1}" ${enabled?'':'disabled'}>${parcheesiPiece(seat)}</button>`;
  })).join('');
  return `<section class="practice-status"><strong>${colors[g.turn]}${p.die?' · النرد '+p.die:''}</strong><span>${escape(p.last)}</span><button class="primary" data-parch-roll ${g.canRoll?'':'disabled'}>نرمي النرد</button></section>`+palaceStage('palace-parcheesi.png', tokens);
}
