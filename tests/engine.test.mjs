import assert from "node:assert/strict";
import test from "node:test";
import { COLUMNS, ROWS, Game, landingY, pieceCells } from "../engine.js";

const types = [..."IJLOSTZ"];

function started() {
  let seed = 42;
  const game = new Game(() => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  game.start();
  return game;
}

function occupied(game) {
  return game.board.flat().filter(Boolean).length;
}

function place(game, type, x, y, rotation = 0) {
  game.active = { type, x, y, rotation };
}

function absoluteCells(piece) {
  return pieceCells(piece.type, piece.rotation)
    .map(([dx, dy]) => [piece.x + dx, piece.y + dy].join(",")).sort();
}

function assertInputsFrozen(game) {
  const before = JSON.stringify(game);
  assert.equal(game.move(-1), false);
  assert.equal(game.rotate(), false);
  assert.equal(game.softDrop(), false);
  assert.equal(game.hardDrop(), false);
  assert.equal(game.tick(), false);
  assert.equal(JSON.stringify(game), before);
}

test("the game waits for start, then opens a fresh 10 × 20 well with a preview", () => {
  const game = new Game();
  assert.equal(game.state, "ready");
  assertInputsFrozen(game);
  game.start();
  assert.equal(game.state, "playing");
  assert.equal(game.board.length, 20);
  assert.equal(COLUMNS, 10);
  assert.ok(game.board.every(row => row.length === 10 && row.every(cell => cell === null)));
  assert.ok(types.includes(game.active.type));
  assert.ok(types.includes(game.next));
  assert.equal(game.score, 0);
  assert.equal(game.lines, 0);
  assert.equal(game.level, 1);
});

test("each bag has all seven pieces and the preview becomes the next active piece", () => {
  const game = started();
  const drawn = [];
  for (let i = 0; i < 21; i++) {
    drawn.push(game.active.type);
    const preview = game.next;
    game.hardDrop();
    assert.equal(game.active.type, preview);
    for (const row of game.board) row.fill(null);
  }
  for (let i = 0; i < drawn.length; i += 7) {
    assert.deepEqual(drawn.slice(i, i + 7).sort(), types);
  }
});

test("all seven pieces spawn centered at row zero in their initial orientation", () => {
  const game = started();
  const seen = new Set();
  for (let i = 0; i < 7; i++) {
    const { type, x, y, rotation } = game.active;
    seen.add(type);
    assert.equal(x, type === "O" ? 4 : 3);
    assert.equal(y, 0);
    assert.equal(rotation, 0);
    game.hardDrop();
    for (const row of game.board) row.fill(null);
  }
  assert.equal(seen.size, 7);
});

test("every piece has four distinct cells and returns to its original position in four turns", () => {
  const game = started();
  for (const type of types) {
    place(game, type, 3, 5);
    const original = absoluteCells(game.active);
    for (let turn = 0; turn < 4; turn++) {
      assert.equal(new Set(absoluteCells(game.active)).size, 4);
      assert.equal(game.rotate(), true);
      if (type === "O") assert.deepEqual(absoluteCells(game.active), original);
    }
    assert.deepEqual(absoluteCells(game.active), original);
  }
});

test("horizontal moves stop at both walls and at a locked cell", () => {
  const game = started();
  place(game, "O", 0, 5);
  assert.equal(game.move(-1), false);
  for (let x = 1; x <= COLUMNS - 2; x++) {
    assert.equal(game.move(1), true);
    assert.equal(game.active.x, x);
  }
  assert.equal(game.move(1), false);
  game.board[5][7] = "T";
  assert.equal(game.move(-1), false);
  assert.equal(game.active.x, 8);
  assert.equal(occupied(game), 1);
});

test("a clockwise turn fits against either wall but never turns through a stack or the floor", () => {
  const game = started();
  for (const [origin, expected] of [[-2, 0], [7, 6]]) {
    place(game, "I", origin, 5, 1);
    assert.equal(game.rotate(), true);
    assert.equal(game.active.x, expected);
  }
  place(game, "T", 3, 5);
  game.board[7][4] = "S";
  const before = { ...game.active };
  assert.equal(game.rotate(), false);
  assert.deepEqual(game.active, before);
  place(game, "I", 3, ROWS - 2);
  assert.equal(game.rotate(), false);
  assert.equal(game.active.rotation, 0);
});

test("gravity moves one row and locks on contact without adding drop points", () => {
  const game = started();
  place(game, "O", 4, ROWS - 3);
  game.tick();
  assert.equal(game.active.y, ROWS - 2);
  assert.equal(occupied(game), 0);
  const next = game.next;
  game.tick();
  assert.equal(occupied(game), 4);
  assert.equal(game.board[ROWS - 1][5], "O");
  assert.equal(game.active.type, next);
  assert.equal(game.score, 0);
});

test("manual drops award only the distance traveled and land on the first obstacle", () => {
  const game = started();
  place(game, "O", 2, 3);
  game.board[15][3] = "L";
  game.softDrop();
  assert.equal(game.active.y, 4);
  assert.equal(game.score, 1);
  game.hardDrop();
  assert.equal(game.score, 1 + 2 * 9);
  assert.equal(occupied(game), 5);
  assert.equal(game.board[14][3], "O");
  assert.equal(game.board[15][3], "L");
  place(game, "O", 0, ROWS - 2);
  game.softDrop();
  assert.equal(game.score, 19);
  assert.equal(occupied(game), 9);
});

test("the landing row matches a hard drop at the wall without changing the board or active piece", () => {
  const game = started();
  place(game, "I", -2, 3, 1); // The rotated piece occupies column zero.
  game.board[8][1] = "J";
  assert.equal(landingY(game.board, game.active), ROWS - 4);

  game.board[12][0] = "S";
  const before = JSON.stringify(game);
  const y = landingY(game.board, game.active);
  assert.equal(y, 8);
  assert.equal(JSON.stringify(game), before);

  game.hardDrop();
  assert.deepEqual(game.board.slice(y, y + 5).map(row => row[0]), ["I", "I", "I", "I", "S"]);
  assert.equal(game.score, 10);
});

test("a resting piece projects to its current row and hard drops for zero points", () => {
  const game = started();
  place(game, "O", 4, ROWS - 2);
  assert.equal(landingY(game.board, game.active), game.active.y);
  game.hardDrop();
  assert.equal(game.score, 0);
  assert.equal(occupied(game), 4);
  assert.equal(game.board[ROWS - 1][5], "O");
});

function prepareClear(game, rows) {
  for (const y of rows) {
    game.board[y].fill("J");
    game.board[y][4] = null;
  }
  place(game, "I", 2, ROWS - 4, 1);
}

for (const [count, points] of [[1, 40], [2, 100], [3, 300], [4, 1200]]) {
  test(`clearing ${count} row(s) collapses the stack and awards ${points} points at level one`, () => {
    const game = started();
    game.board[ROWS - 5][8] = "Z";
    prepareClear(game, Array.from({ length: count }, (_, i) => ROWS - 1 - i));
    game.tick();
    assert.equal(game.board.length, ROWS);
    assert.equal(game.lines, count);
    assert.equal(game.score, points);
    assert.equal(game.board[ROWS - 5 + count][8], "Z");
    assert.equal(occupied(game), 1 + 4 - count);
    assert.ok(game.board.slice(0, count).every(row => row.every(cell => cell === null)));
  });
}

test("nonadjacent complete rows clear together while intervening rows retain their order", () => {
  const game = started();
  prepareClear(game, [ROWS - 4, ROWS - 2]);
  game.board[ROWS - 3][0] = "T";
  game.board[ROWS - 1][0] = "O";
  game.tick();
  assert.equal(game.lines, 2);
  assert.deepEqual(game.board.slice(-2).map(row => row[0]), ["T", "O"]);
});

test("ten lines advance the level, speed up gravity and use the pre-clear level for scoring", () => {
  const game = started();
  const initialDelay = game.gravityMs;
  game.lines = 9;
  prepareClear(game, [ROWS - 1]);
  game.tick();
  assert.equal(game.level, 2);
  assert.ok(game.gravityMs < initialDelay);
  assert.equal(game.score, 40);
  game.board.forEach(row => row.fill(null));
  prepareClear(game, [ROWS - 1]);
  game.tick();
  assert.equal(game.score, 120);
});

test("gravity starts at 1000 ms, follows the level curve and bottoms out at 90 ms", () => {
  const game = started();
  for (const [cleared, delay] of [[0, 1000], [9, 1000], [10, 723], [20, 614], [140, 90], [250, 90]]) {
    game.lines = cleared;
    assert.equal(game.gravityMs, delay);
  }
});

test("pause freezes all inputs and gravity, and resume continues the same piece", () => {
  const game = started();
  game.softDrop();
  const before = { ...game.active };
  assert.equal(game.pause(), true);
  assert.equal(game.pause(), false);
  assertInputsFrozen(game);
  assert.equal(game.resume(), true);
  assert.equal(game.resume(), false);
  assert.deepEqual(game.active, before);
  game.tick();
  assert.equal(game.active.y, before.y + 1);
});

test("a blocked spawn ends play without overwriting the stack, then restart resets the game", () => {
  const game = started();
  place(game, "O", 0, ROWS - 2);
  game.next = "O";
  game.board[0][4] = "Z";
  game.score = 200;
  game.lines = 12;
  game.tick();
  assert.equal(game.state, "gameover");
  assert.equal(game.active, null);
  assert.equal(game.board[0][4], "Z");
  assert.equal(occupied(game), 5);
  assertInputsFrozen(game);
  assert.equal(game.resume(), false);
  game.start();
  assert.equal(game.state, "playing");
  assert.equal(occupied(game), 0);
  assert.equal(game.score, 0);
  assert.equal(game.lines, 0);
  assert.equal(game.level, 1);
  assert.ok(game.active);
});
