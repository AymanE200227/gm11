import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {board8,chess8,xo4,center,cellAt,containRect,imagePoint,parcheesiCell} from '../web/palace-layout.js';
import {newParcheesi,legalTokens,roll,moveToken,tokenCell,TRACK,validParcheesi,START} from '../web/parcheesi-rules.js';
test('Image-space board centers round-trip at portrait, landscape and safe-area offsets',()=>{
 for(const cells of [board8,chess8,xo4])for(const [w,h] of [[320,740],[390,844],[844,390],[1280,720]]){
  const r=containRect(w,h);const rect={left:r.x+17,top:r.y+39,width:r.width,height:r.height};
  cells.forEach((poly,i)=>{const p=center(poly),screen={x:rect.left+p.x*r.scale,y:rect.top+p.y*r.scale};assert.equal(cellAt(imagePoint(screen,rect),cells),i);});
  assert.equal(cellAt({x:0,y:0},cells),-1);
 }
});
test('Independent chess engine preserves castling, en passant, promotions and checkmate after save',()=>{
 const c=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Nf6','O-O'])c.move(m);assert.equal(c.get('g1').type,'k');assert.equal(c.get('f1').type,'r');
 const loaded=new Chess();loaded.loadPgn(c.pgn());assert.equal(loaded.fen(),c.fen());assert.equal(loaded.history().length,7);
 const ep=new Chess();for(const m of ['e4','a6','e5','d5','exd6'])ep.move(m);assert.equal(ep.get('d5'),undefined);assert.equal(ep.get('d6').color,'w');
 const p=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');p.move({from:'a7',to:'a8',promotion:'n'});assert.equal(p.get('a8').type,'n');
 const mate=new Chess();for(const m of ['f3','e5','g4','Qh4#'])mate.move(m);assert.equal(mate.isCheckmate(),true);
});
test('Parcheesi entry needs six, six repeats and third consecutive six forfeits',()=>{
 const s=newParcheesi();roll(s,2);assert.equal(s.turn,1);assert.deepEqual(legalTokens(s),[]);roll(s,6);assert.deepEqual(legalTokens(s),[0,1,2,3]);moveToken(s,0);assert.equal(s.turn,1);assert.equal(s.tokens[1][0],0);roll(s,6);moveToken(s,0);roll(s,6);assert.equal(s.turn,2);assert.equal(s.tokens[1][0],6);
});
test('Parcheesi captures opponents but never on safe entry cells',()=>{
 const s=newParcheesi();s.tokens[0][0]=0;s.tokens[1][0]=(START[0]+2-START[1]+52)%52;roll(s,2);moveToken(s,0);assert.equal(s.tokens[1][0],-1);
 const safe=newParcheesi();safe.tokens[0][0]=11;safe.tokens[1][0]=0;roll(safe,2);moveToken(safe,0);assert.equal(safe.tokens[1][0],0);
});
test('Parcheesi exact finish, winner and illegal actions',()=>{
 const s=newParcheesi();s.tokens[0]=[57,57,57,55];roll(s,3);assert.equal(s.turn,1);s.turn=0;roll(s,2);moveToken(s,3);assert.equal(s.winner,0);assert.throws(()=>roll(s,6));assert.throws(()=>moveToken(s,0));assert.equal(validParcheesi(s),true);assert.equal(validParcheesi({...s,turn:9}),false);
});
test('Parcheesi complete track and home cells stay inside the actual image',()=>{
 assert.equal(TRACK.length,52);assert.equal(new Set(TRACK.map(p=>p.join(','))).size,52);
 for(let p=0;p<4;p++)for(let i=0;i<57;i++){const pos=parcheesiCell(tokenCell(p,i));assert.ok(pos.x>0&&pos.x<941&&pos.y>=650&&pos.y<1222);}
});
