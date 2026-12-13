import test from "node:test";
import assert from "node:assert/strict";
import { createGame, move, viewGame, forfeit } from "./games.js";
import { boardMoves } from "./boards.js";
import { StoreCore } from "./store-core.js";

const play = (g, cell) => move(g, g.turn, { type: "play", cell });
const jump = (g, from, to) => move(g, g.turn, { type: "play", from, to });
function position(pieces) {
  const g = createGame("dama", 2);
  g.board.fill(null);
  for (const [i, player, king = false] of pieces) g.board[i] = { player, king };
  return g;
}
test("XO validates turn, cell and occupancy; winner before full-board draw", () => {
  const g = createGame("tictactoe", 2);
  assert.throws(() => move(g, 1, { type: "play", cell: 0 }));
  for (const cell of [-1, 9, "0", 0.5, null])
    assert.throws(() => play(g, cell));
  play(g, 0);
  assert.throws(() => play(g, 0));
  for (const cell of [1, 2, 3, 4, 5, 7, 6, 8]) play(g, cell);
  assert.equal(g.winner, 0);
  assert.ok(!g.draw);
  assert.throws(() => play(g, 0));
  assert.deepEqual(viewGame(g, 0).legalMoves, []);
});
test("XO full board without a winning line is a draw", () => {
  const g = createGame("tictactoe", 2);
  for (const cell of [0, 1, 2, 4, 3, 5, 7, 6, 8]) play(g, cell);
  assert.equal(g.winner, null);
  assert.equal(g.draw, true);
  assert.throws(() => play(g, 1));
});
test("Dama starts with 12 pieces each, seven moves and no backward simple moves", () => {
  const g = createGame("dama", 2);
  assert.deepEqual(viewGame(g, 0).counts, [12, 12]);
  assert.equal(boardMoves(g, 0).length, 7);
  assert.deepEqual(boardMoves(g, 1), []);
  jump(g, 17, 24);
  assert.equal(g.turn, 1);
  assert.throws(() => move(g, 0, { type: "play", from: 24, to: 17 }));
});
test("Dama forces captures and same-piece chains; backward captures work", () => {
  const g = position([
    [17, 0],
    [21, 0],
    [26, 1],
    [44, 1],
    [62, 1],
  ]);
  assert.throws(() => jump(g, 21, 28));
  jump(g, 17, 35);
  assert.equal(g.chain, 35);
  assert.equal(g.turn, 0);
  assert.equal(g.board[26], null);
  assert.throws(() => jump(g, 21, 28));
  jump(g, 35, 53);
  assert.equal(g.chain, null);
  assert.equal(g.turn, 1);
  const back = position([
    [35, 0],
    [26, 1],
    [62, 1],
  ]);
  jump(back, 35, 17);
  assert.equal(back.board[26], null);
});
test("Dama promotes, supports flying kings, and ends when no opponent moves", () => {
  const g = position([
    [49, 0],
    [58, 1],
  ]);
  jump(g, 49, 56);
  assert.equal(g.board[56].king, true);
  const king = position([
    [56, 0, true],
    [35, 1],
    [1, 1],
  ]);
  assert.ok(boardMoves(king, 0).some((m) => m.to === 14 && m.captured === 35));
  jump(king, 56, 14);
  assert.equal(king.board[35], null);
  const win = position([
    [17, 0],
    [26, 1],
  ]);
  jump(win, 17, 35);
  assert.equal(win.winner, 0);
});
test("Dama quiet-move draw and serialization preserve rules", () => {
  const g = position([
    [56, 0, true],
    [7, 1, true],
  ]);
  // Move the opponent off the same diagonal to avoid a mandatory capture.
  g.board[7] = null;
  g.board[5] = { player: 1, king: true };
  g.quiet = 79;
  const restored = JSON.parse(JSON.stringify(g));
  jump(restored, 56, 49);
  assert.equal(restored.draw, true);
  assert.deepEqual(boardMoves(restored, 1), []);
});
test("Dama threefold repetition is a draw and promotion ends a capture turn", () => {
  const g = position([[56, 0, true], [5, 1, true]]);
  g.positions = { [JSON.stringify([g.board, g.turn])]: 1 };
  for (let cycle = 0; cycle < 2; cycle++) {
    for (const [from, to] of [[56, 49], [5, 12], [49, 56], [12, 5]]) jump(g, from, to);
  }
  assert.equal(g.draw, true);
  const promoted = position([[42, 0], [51, 1], [53, 1]]);
  jump(promoted, 42, 60);
  assert.equal(promoted.board[60].king, true);
  assert.equal(promoted.chain, null);
  assert.equal(promoted.turn, 1);
});

test("Board forfeits and durable coin settlement work without duplicate payouts", () => {
  let saved;
  const persistence = {
    load: () => saved,
    save: (value) => {
      saved = value;
    },
  };
  const store = new StoreCore(persistence);
  for (const username of ["boardone", "boardtwo"])
    store.auth({ username, password: "test-password" }, true);
  for (const kind of ["dama", "tictactoe"]) {
    assert.throws(() => store.create("boardone", { kind, capacity: 3 }));
    const { id } = store.create("boardone", {
      kind,
      capacity: 2,
      private: true,
    });
    store.join("boardtwo", id);
    let r = store.room("boardone", id);
    if (kind === "tictactoe") {
      for (const cell of [0, 1, 2, 4, 3, 5, 7, 6, 8]) {
        const who = r.game.turn === 0 ? "boardone" : "boardtwo";
        store.action(who, id, { type: "play", cell, version: r.version });
        r = store.room("boardone", id);
      }
      assert.equal(r.winner, null);
    } else store.action("boardtwo", id, { type: "leave", version: r.version });
    assert.equal(store.home("boardone").user.coins, 110);
    assert.equal(store.home("boardtwo").user.coins, 90);
    assert.throws(() =>
      store.action("boardtwo", id, { type: "leave", version: r.version }),
    );
  }
  const restored = new StoreCore(persistence);
  assert.equal(restored.home("boardone").user.history.length, 2);
  assert.equal(restored.home("boardone").user.coins, 110);
  const g = createGame("dama", 2);
  forfeit(g, 0);
  assert.equal(g.winner, 1);
});
