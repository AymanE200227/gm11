import { randomInt } from 'node:crypto';
import { isBoard, setupBoard, boardMove, boardMoves } from './boards.js';
import {chaseView} from '../web/chase-simulation.js';
import {advanceHunt,huntLeave,huntView} from '../web/hunt-simulation.js';
import {arenaView} from '../web/arena-simulation.js';
import { isPalaceOnline } from '../web/palace-online-modes.js';
import { continuePalaceAfterForfeit, palaceMove, setupPalace, viewPalace } from './palace-online.js';

export const ranks = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
export const suits = ['bastos', 'copas', 'espadas', 'oros'];
export const rank = c => Number(c.split('_')[1]);
export const suit = c => c.split('_')[0];
export function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
const deck = () => shuffle(suits.flatMap(s => ranks.map(r => `${s}_${r}`)));
const assert = (condition, message) => { if (!condition) throw Error(message); };
const next = (g, from = g.turn, steps = 1) => {
  let i = from;
  while (steps > 0) { i = (i + 1) % g.hands.length; if (!g.out.includes(i)) steps--; }
  return i;
};

export function createGame(kind, count) {
  const g = { kind, hands: Array.from({ length: count }, () => []), scores: Array(count).fill(0),
    captured: Array.from({ length: count }, () => []), out: [], turn: 0, dealer: count - 1,
    round: 0, winner: null, log: [], debt: 0, passes: 0 };
  if (isBoard(kind)) { setupBoard(g); return g; }
  if (isPalaceOnline(kind)) { setupPalace(g); return g; }
  if (kind === 'carta') {
    g.rulesVersion = 2;
    g.deck = deck(); g.table = []; g.discard = [];
    g.hands.forEach(h => h.push(...g.deck.splice(0, 5)));
    const start = g.deck.findIndex(c => ![1, 2, 7].includes(rank(c)));
    g.discard.push(...g.deck.splice(start, 1)); g.suit = suit(g.discard[0]);
  } else newRondaRound(g);
  return g;
}
function record(g, message) { g.log = [...g.log, message].slice(-8); }
function dealRonda(g) {
  g.hands.forEach(h => h.push(...g.deck.splice(0, 3)));
  g.last = null;
  // Resolve automatic declarations only after the batch, avoiding hidden-rank leaks.
  g.declarations = g.hands.map(h => {
    const counts = ranks.map(r => ({ rank: r, count: h.filter(c => rank(c) === r).length }));
    return counts.find(x => x.count >= 2) || { rank: 0, count: 0 };
  });
  const announced = g.declarations.map((d, i) => d.count ? `P${i + 1}: ${d.count === 3 ? 'Tringa' : 'Ronda'}` : '').filter(Boolean);
  if (announced.length) record(g, announced.join(' / '));
}
function awardDeclarations(g) {
  const best = Math.max(...g.declarations.map(d => d.count * 100 + d.rank));
  if (!best) return;
  const total = g.declarations.reduce((n, d) => n + (d.count === 3 ? 5 : d.count === 2 ? 1 : 0), 0);
  const winners = g.declarations.map((d, i) => d.count * 100 + d.rank === best ? i : -1).filter(i => i >= 0);
  winners.forEach(i => { g.scores[i] += Math.floor(total / winners.length); });
  g.declarations = [];
}
function newRondaRound(g) {
  g.round++; g.deck = deck(); g.table = []; g.captured = [[], []]; g.lastCapture = null;
  // Opening table has unique ranks and cannot be a four-card run.
  while (g.table.length < 4) {
    const c = g.deck.shift();
    const indices = [...g.table, c].map(x => ranks.indexOf(rank(x))).sort((a, b) => a - b);
    if (g.table.some(x => rank(x) === rank(c)) || (indices.length === 4 && indices[3] - indices[0] === 3)) {
      g.deck.push(c); shuffle(g.deck);
    } else g.table.push(c);
  }
  g.turn = (g.dealer + 1) % 2;
  dealRonda(g); record(g, `Manche ${g.round}`);
}
function take(g, who, count) {
  let taken = 0;
  for (let i = 0; i < count; i++) {
    if (!g.deck.length && g.discard.length > 1) {
      const top = g.discard.pop(); g.deck = shuffle(g.discard); g.discard = [top];
    }
    if (g.deck.length) { g.hands[who].push(g.deck.pop()); taken++; }
  }
  return taken;
}
export function legalCards(g, who) {
  if (isBoard(g.kind)) return [];
  if (g.winner !== null || g.turn !== who || g.out.includes(who)) return [];
  if (g.kind === 'ronda') return [...g.hands[who]];
  const top = g.discard.at(-1);
  return g.hands[who].filter(c => g.debt ? rank(c) === 2 : g.rest ? rank(c) === 1 : (rank(c) === rank(top) || suit(c) === g.suit));
}
export function move(g, who, action) {
  assert(g.winner === null && !g.draw, 'Partie terminee');
  assert(g.turn === who && !g.out.includes(who), 'Ce n\'est pas votre tour');
  g.effect = 'move';
  if (isBoard(g.kind)) return boardMove(g, who, action);
  if (isPalaceOnline(g.kind)) return palaceMove(g, who, action);
  if (g.kind === 'carta') {
    if (action.type === 'draw') {
      // The APK's REST response passes without drawing; another ace can counter it.
      if (g.rulesVersion === 2 && g.rest) {
        g.rest = false;
        record(g, `P${who + 1} passe`);
        g.turn = next(g);
        return;
      }
      const amount = g.debt || 1;
      const taken = take(g, who, amount); g.debt = 0;
      g.passes = taken ? 0 : g.passes + 1;
      record(g, `P${who + 1} pioche ${taken}`);
      const empty = g.hands.findIndex((h, i) => !h.length && !g.out.includes(i));
      if (empty >= 0) g.winner = empty;
      if (g.passes >= g.hands.length - g.out.length) g.draw = true;
      g.turn = next(g); return;
    }
    assert(action.type === 'play' && legalCards(g, who).includes(action.card), 'Carte non jouable');
    const r = rank(action.card);
    if (r === 7) assert(suits.includes(action.suit), 'Choisissez une couleur');
    g.hands[who].splice(g.hands[who].indexOf(action.card), 1); g.discard.push(action.card);
    g.suit = r === 7 ? action.suit : suit(action.card); g.passes = 0;
    record(g, `P${who + 1} joue ${r}`);
    if (r === 2) { g.debt += 2; g.effect = 'hit'; }
    if (g.rulesVersion === 2) {
      g.rest = r === 1;
      if (!g.hands[who].length && r !== 2) { g.winner = who; return; }
      g.turn = next(g);
      if (!g.hands[g.turn].length && !g.debt) g.winner = g.turn;
      return;
    }
    // A final two wins once its penalty is accepted; a final ten must draw.
    if (!g.hands[who].length && ![2, 10].includes(r)) { g.winner = who; return; }
    if (r === 10) { if (!g.hands[who].length) take(g, who, 1); }
    else g.turn = next(g, who, r === 12 && g.hands.length - g.out.length > 2 ? 2 : 1);
    if (!g.hands[g.turn].length && !g.debt) g.winner = g.turn;
    return;
  }
  assert(action.type === 'play' && g.hands[who].includes(action.card), 'Carte non jouable');
  const c = action.card, r = rank(c);
  g.hands[who].splice(g.hands[who].indexOf(c), 1);
  const match = g.table.find(x => rank(x) === r);
  if (match) {
    g.effect = 'capture';
    const captured = [c];
    for (let i = ranks.indexOf(r); i < ranks.length; i++) {
      const index = g.table.findIndex(x => rank(x) === ranks[i]);
      if (index < 0) break;
      captured.push(...g.table.splice(index, 1));
    }
    if (g.last === match) g.scores[who]++;
    if (!g.table.length && (g.deck.length || g.hands.some(h => h.length))) g.scores[who]++;
    if (!g.table.length) g.effect = 'sweep';
    g.captured[who].push(...captured); g.lastCapture = who; g.last = null;
    record(g, `P${who + 1} capture ${captured.length} cartes`);
  } else { g.table.push(c); g.last = c; record(g, `P${who + 1} joue ${r}`); }
  if (g.scores[who] >= 41) { g.winner = who; return; }
  g.turn = next(g);
  if (g.hands.every(h => !h.length)) {
    awardDeclarations(g);
    if (!g.deck.length) {
      if (g.lastCapture !== null) { if (g.table.length) g.effect = 'sweep'; g.captured[g.lastCapture].push(...g.table.splice(0)); }
      g.captured.forEach((pile, i) => { g.scores[i] += Math.max(0, pile.length - 20); });
    }
    const best = Math.max(...g.scores);
    if (best >= 41 && g.scores.filter(s => s === best).length === 1) { g.winner = g.scores.indexOf(best); return; }
    if (g.deck.length) dealRonda(g);
    else { g.dealer = (g.dealer + 1) % 2; newRondaRound(g); }
  }
}
export function forfeit(g, who) {
  if(g.kind==='hunt'){
    const now=Date.now();
    advanceHunt(g,now);
    huntLeave(g,who,now);
    return;
  }
  if(['chase','race','arena'].includes(g.kind)){if(g.winner===null&&!g.draw){g.winner=1-who;g.reason='abandon';g.out.push(who);}return;}
  assert(!g.out.includes(who), 'Vous avez deja quitte');
  g.out.push(who);
  if (g.kind === 'carta') g.deck.push(...g.hands[who].splice(0));
  record(g, `P${who + 1} abandonne`);
  const remaining = g.hands.map((_, i) => i).filter(i => !g.out.includes(i));
  const previousTurn = g.turn;
  if (remaining.length === 1) g.winner = remaining[0];
  else if (g.turn === who) g.turn = next(g);
  if (isPalaceOnline(g.kind)) continuePalaceAfterForfeit(g, previousTurn);
}
export function viewGame(g, who) {
  if(g.kind==='hunt')return huntView(g);
  if(['chase','race'].includes(g.kind))return chaseView(g);
  if(g.kind==='arena')return arenaView(g);
  if(isPalaceOnline(g.kind))return viewPalace(g, who);
  if (isBoard(g.kind)) return { kind: g.kind, board: g.board, legalMoves: boardMoves(g, who), turn: g.turn,
    scores: g.scores, out: g.out, winner: g.winner, draw: !!g.draw, chain: g.chain, log: [],
    counts: [0, 1].map(p => g.board.filter(v => v?.player === p).length) };
  return { kind: g.kind, hand: g.hands[who], counts: g.hands.map(h => h.length), scores: g.scores,
    captured: g.captured.map(c => c.length), table: g.kind === 'carta' ? [g.discard.at(-1)] : g.table,
    remaining: g.deck.length, turn: g.turn, out: g.out, round: g.round, winner: g.winner,
    legal: legalCards(g, who), suit: g.suit, debt: g.debt, rest: !!g.rest,
    rulesVersion: g.rulesVersion || 1, log: g.log, draw: !!g.draw };
}
