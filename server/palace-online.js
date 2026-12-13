import { randomInt } from 'node:crypto';
import { createPool, placeCue, shoot, advancePool, drainEvents, nextFrame } from '../web/pool-engine.js';
import { Chess } from 'chess.js';
import { xoFourLines } from '../web/palace-online-modes.js';
import { legalTokens, moveToken, newParcheesi, roll } from '../web/parcheesi-rules.js';

const key = chess => chess.fen().split(' ').slice(0, 4).join(' ');
const illegal = () => { throw Error('حركة ما صالحةش'); };
export function setupPalace(g) {
  if (g.kind === 'pool') g.pool = createPool();
  if (g.kind === 'xo4') g.board = Array(16).fill(null);
  if (g.kind === 'chess') {
    const chess = new Chess();
    g.fen = chess.fen();
    g.positions = { [key(chess)]: 1 };
  }
  if (g.kind === 'parcheesi') g.parcheesi = newParcheesi();
}

export function palaceMove(g, who, action) {
  if (g.kind === 'pool') {
    const { angle, power, side = 0, follow = 0, x, y } = action;
    if (action.type !== 'strike' || who !== g.pool.turn || Math.abs(angle) > Math.PI) illegal();
    const pool = structuredClone(g.pool);
    const stroke = { angle, power, side, follow };
    if (pool.ballInHand) {
      if (!placeCue(pool, x, y)) illegal();
      Object.assign(stroke, { x, y });
    }
    if (!shoot(pool, angle, power, side, follow)) illegal();
    advancePool(pool, 240 * 20);
    if (pool.phase === 'rolling') illegal();
    if (pool.phase === 'frame-end') nextFrame(pool);
    drainEvents(pool);
    Object.assign(g, { pool, stroke, turn: pool.turn, winner: pool.matchWinner });
    return;
  }
  if (g.kind === 'xo4') {
    if (action.type !== 'play' || !Number.isInteger(action.cell) || g.board[action.cell] !== null) illegal();
    g.board[action.cell] = who;
    if (xoFourLines.some(line => line.every(cell => g.board[cell] === who))) g.winner = who;
    else if (g.board.every(cell => cell !== null)) g.draw = true;
    g.turn = 1 - who;
  } else if (g.kind === 'chess') {
    if (action.type !== 'play' || typeof action.from !== 'string' || typeof action.to !== 'string' ||
        !/^[a-h][1-8]$/.test(action.from) || !/^[a-h][1-8]$/.test(action.to) ||
        (action.promotion !== undefined && !['q', 'r', 'b', 'n'].includes(action.promotion))) illegal();
    const chess = new Chess(g.fen);
    let move;
    try { move = chess.move({ from: action.from, to: action.to, promotion: action.promotion }); } catch { illegal(); }
    if (!move) illegal();
    g.fen = chess.fen();
    g.turn = 1 - who;
    if (move.piece === 'p' || move.captured) g.positions = {};
    const position = key(chess);
    g.positions[position] = (g.positions[position] || 0) + 1;
    if (chess.isCheckmate()) g.winner = who;
    else if (chess.isDraw() || g.positions[position] >= 3) g.draw = true;
  } else {
    const p = g.parcheesi;
    p.out = g.out;
    if (action.type === 'roll' && p.die === null) roll(p, randomInt(1, 7));
    else if (action.type === 'token' && legalTokens(p).includes(action.token)) moveToken(p, action.token);
    else illegal();
    g.turn = p.turn;
    g.winner = p.winner;
  }
}

export function continuePalaceAfterForfeit(g, previousTurn) {
  if (g.kind !== 'parcheesi') return;
  g.parcheesi.out = g.out;
  if (g.turn === previousTurn) return;
  g.parcheesi.turn = g.turn;
  g.parcheesi.die = null;
  g.parcheesi.sixes = 0;
}

export function viewPalace(g, who) {
  const live = g.winner === null && !g.draw && g.turn === who && !g.out.includes(who);
  const common = { kind: g.kind, turn: g.turn, out: g.out, winner: g.winner, draw: !!g.draw };
  if (g.kind === 'pool') return { ...common, pool:g.pool, stroke:g.stroke };
  if (g.kind === 'xo4') return { ...common, board: g.board, legalMoves: live ? g.board.flatMap((v, cell) => v === null ? [{ cell }] : []) : [] };
  if (g.kind === 'chess') {
    const chess = new Chess(g.fen);
    return { ...common, board: chess.board().flat(), check: chess.isCheck(),
      legalMoves: live ? chess.moves({verbose: true}).map(({ from, to, promotion }) => ({ from, to, promotion })) : [] };
  }
  return { ...common, parcheesi: g.parcheesi, canRoll: live && g.parcheesi.die === null,
    legalTokens: live ? legalTokens(g.parcheesi) : [] };
}
