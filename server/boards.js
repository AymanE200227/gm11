// Adapted from gartz/draughtsjs and mirokrastanov/TicTacToe (MIT).
// See THIRD_PARTY.md. State is plain JSON for durable online matches.
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
export const isBoard = (kind) => ["dama", "tictactoe"].includes(kind);
export function setupBoard(g) {
  g.board = Array(g.kind === "dama" ? 64 : 9).fill(null);
  g.quiet = 0;
  g.chain = null;
  g.positions = {};
  if (g.kind === "dama")
    g.board.forEach((_, i) => {
      const row = Math.floor(i / 8),
        col = i % 8;
      if ((row + col) % 2 && (row < 3 || row > 4))
        g.board[i] = { player: row < 3 ? 0 : 1, king: false };
    });
  if (g.kind === "dama") g.positions[JSON.stringify([g.board, g.turn])] = 1;
}
function movesFrom(g, from) {
  const piece = g.board[from],
    result = [];
  if (!piece) return result;
  for (const dr of [-1, 1])
    for (const dc of [-1, 1]) {
      let r = Math.floor(from / 8) + dr,
        c = (from % 8) + dc,
        captured = null,
        distance = 1;
      while (r >= 0 && r < 8 && c >= 0 && c < 8) {
        const to = r * 8 + c,
          target = g.board[to];
        if (target) {
          if (target.player === piece.player || captured !== null) break;
          captured = to;
        } else {
          if (captured !== null) result.push({ from, to, captured });
          else if (piece.king || dr === (piece.player === 0 ? 1 : -1))
            result.push({ from, to, captured: null });
          if (!piece.king) break;
        }
        if (!piece.king && distance >= 2) break;
        r += dr;
        c += dc;
        distance++;
      }
    }
  return result;
}
export function boardMoves(g, who) {
  if (g.winner !== null || g.draw || who !== g.turn || g.out.includes(who))
    return [];
  if (g.kind === "tictactoe")
    return g.board.flatMap((v, cell) => (v === null ? [{ cell }] : []));
  const moves = g.board.flatMap((p, i) =>
    p?.player === who && (g.chain === null || g.chain === i)
      ? movesFrom(g, i)
      : [],
  );
  const captures = moves.filter((m) => m.captured !== null);
  return captures.length || g.chain !== null ? captures : moves;
}
export function boardMove(g, who, action) {
  const legal = boardMoves(g, who).find((m) =>
    g.kind === "tictactoe"
      ? m.cell === action.cell
      : m.from === action.from && m.to === action.to,
  );
  if (action.type !== "play" || !legal) throw Error("حركة ما صالحةش");
  if (g.kind === "tictactoe") {
    g.board[legal.cell] = who;
    // Check wins before a full board: the ninth move can still win.
    if (lines.some((line) => line.every((i) => g.board[i] === who)))
      g.winner = who;
    else if (g.board.every((v) => v !== null)) g.draw = true;
    g.turn = 1 - who;
    return;
  }
  const piece = g.board[legal.from];
  g.board[legal.from] = null;
  g.board[legal.to] = piece;
  const promoted =
    !piece.king && Math.floor(legal.to / 8) === (who === 0 ? 7 : 0);
  if (promoted) piece.king = true;
  if (legal.captured !== null) {
    g.effect = 'hit';
    g.board[legal.captured] = null;
    g.scores[who]++;
    g.quiet = 0;
    g.chain = legal.to;
    if (!promoted && boardMoves(g, who).length) return;
  } else g.quiet++;
  g.chain = null;
  g.turn = 1 - who;
  if (!boardMoves(g, g.turn).length) {
    g.winner = who;
    return;
  }
  const key = JSON.stringify([g.board, g.turn]);
  g.positions[key] = (g.positions[key] || 0) + 1;
  if (g.quiet >= 80 || g.positions[key] >= 3) g.draw = true;
}
