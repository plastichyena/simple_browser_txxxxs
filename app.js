import { COLUMNS, ROWS, Game, landingY, pieceCells } from "./engine.js";

const game = new Game();
const board = document.getElementById("board");
const next = document.getElementById("next");

function buildGrid(element, count) {
  const cells = Array.from({ length: count }, () => {
    const cell = document.createElement("div");
    cell.className = "cell";
    return cell;
  });
  element.replaceChildren(...cells);
  return cells;
}

const boardCells = buildGrid(board, COLUMNS * ROWS);
const nextCells = buildGrid(next, 8);
const score = document.getElementById("score");
const lines = document.getElementById("lines");
const level = document.getElementById("level");
const best = document.getElementById("best");
const finalScore = document.getElementById("final-score");
const newBest = document.getElementById("new-best");
const bestKey = "blockdrop.best";

function readBest() {
  try {
    const value = Number(localStorage.getItem(bestKey));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

let bestScore = readBest();
let bestAtStart = bestScore;

function showNumber(element, value) {
  const text = String(value);
  if (element.textContent !== text) element.textContent = text;
}

function paint(cells, tiles) {
  cells.forEach((cell, index) => {
    const tile = tiles[index];
    const className = tile ? `cell ${tile.kind}` : "cell";
    if (cell.className !== className) cell.className = className;
    if (cell.dataset.piece === tile?.type) return;
    if (tile) cell.dataset.piece = tile.type;
    else delete cell.dataset.piece;
  });
}

function render() {
  const tiles = game.board.flat().map(type => type && { type, kind: "is-fill" });
  if (game.active) {
    const { type, rotation, x, y } = game.active;
    const offsets = pieceCells(type, rotation);
    for (const [dx, dy] of offsets) {
      tiles[(y + dy) * COLUMNS + x + dx] = { type, kind: "is-cur" };
    }
    if (game.state === "playing") {
      const landing = landingY(game.board, game.active);
      for (const [dx, dy] of offsets) {
        tiles[(landing + dy) * COLUMNS + x + dx] ??= { type, kind: "is-ghost" };
      }
    }
  }
  paint(boardCells, tiles);

  if ((next.dataset.k || null) !== game.next) {
    const preview = Array(8).fill(null);
    if (game.next) {
      next.dataset.k = game.next;
      for (const [x, y] of pieceCells(game.next)) {
        preview[y * 4 + x] = { type: game.next, kind: "is-fill" };
      }
    } else {
      delete next.dataset.k;
    }
    paint(nextCells, preview);
  }

  if (game.score > bestScore) {
    bestScore = Math.max(game.score, readBest());
    try {
      localStorage.setItem(bestKey, String(bestScore));
    } catch {
      // The best score still works for this visit if storage is unavailable.
    }
  }
  showNumber(score, game.score);
  showNumber(lines, game.lines);
  showNumber(level, game.level);
  showNumber(best, bestScore);

  const previousState = document.body.dataset.state;
  if (game.state === previousState) return;
  document.body.dataset.state = game.state;
  if (game.state === "gameover") {
    showNumber(finalScore, game.score);
    newBest.hidden = game.score <= bestAtStart || game.score < bestScore;
  }
  if (game.state === "playing") {
    newBest.hidden = true;
  }
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
}

let gravityTimer;
const repeats = new Map();

function endHold(id) {
  clearTimeout(repeats.get(id));
  repeats.delete(id);
}

function releaseControls() {
  for (const id of repeats.keys()) endHold(id);
}

function scheduleGravity() {
  clearTimeout(gravityTimer);
  if (game.state === "playing") {
    gravityTimer = setTimeout(() => {
      game.tick();
      render();
      scheduleGravity();
    }, game.gravityMs);
  } else {
    releaseControls();
  }
}

function changeState(action) {
  switch (action) {
    case "start":
    case "restart":
      if (action === "start" && game.state !== "ready") return;
      if (action === "restart" && game.state !== "paused" && game.state !== "gameover") return;
      bestAtStart = bestScore = Math.max(bestScore, readBest());
      game.start();
      break;
    case "pause":
      if (!game.pause()) return;
      break;
    case "resume":
      if (!game.resume()) return;
      break;
    default:
      return;
  }
  releaseControls();
  scheduleGravity();
  render();
}

const playActions = {
  left: () => game.move(-1),
  right: () => game.move(1),
  down: () => game.softDrop(),
  rotate: () => game.rotate(),
  drop: () => game.hardDrop(),
};

function play(action) {
  if (game.state !== "playing" || !playActions[action]()) return;
  // A newly spawned piece gets a full gravity interval, including after a manual lock.
  if (action === "drop" || (action === "down" && game.active?.y === 0) || game.state === "gameover") {
    scheduleGravity();
  }
  render();
}

function press(action, id) {
  if (game.state !== "playing") return;
  endHold(id);
  play(action);
  if (game.state !== "playing" || !["left", "right", "down"].includes(action)) return;
  const repeat = () => {
    play(action);
    if (repeats.has(id)) repeats.set(id, setTimeout(repeat, 50));
  };
  repeats.set(id, setTimeout(repeat, action === "down" ? 50 : 170));
}

const keys = new Map([
  ["ArrowLeft", "left"], ["ArrowRight", "right"], ["ArrowDown", "down"],
  ["ArrowUp", "rotate"], ["x", "rotate"], ["X", "rotate"], [" ", "drop"],
]);

window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const key = event.key;
  const action = keys.get(key);
  if (action && game.state === "playing") {
    event.preventDefault();
    if (!event.repeat) press(action, key);
    return;
  }

  let stateAction;
  if (key === "Enter") {
    // Preserve native activation when a keyboard user tabs to an overlay button.
    if (event.target instanceof HTMLButtonElement && event.target.closest("[data-overlay]")?.dataset.overlay === game.state) {
      if (event.repeat) event.preventDefault();
      return;
    }
    stateAction = { ready: "start", paused: "resume", gameover: "restart" }[game.state];
  } else if (key === "Escape" || key.toLowerCase() === "p") {
    if (game.state === "playing") stateAction = "pause";
    if (game.state === "paused") stateAction = "resume";
  }
  if (stateAction) {
    event.preventDefault();
    if (!event.repeat) changeState(stateAction);
  }
});

window.addEventListener("keyup", event => endHold(event.key));
window.addEventListener("blur", releaseControls);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) changeState("pause");
});
window.addEventListener("pagehide", () => changeState("pause"));

for (const button of document.querySelectorAll("button[data-action]")) {
  const action = button.dataset.action;
  if (!Object.hasOwn(playActions, action)) {
    button.addEventListener("click", () => changeState(action));
    continue;
  }
  button.addEventListener("pointerdown", event => {
    if (event.button !== 0 || game.state !== "playing") return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    press(action, event.pointerId);
  });
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(eventName, event => endHold(event.pointerId));
  }
  button.addEventListener("contextmenu", event => event.preventDefault());
  // Assistive technology can activate a button with a click alone.
  button.addEventListener("click", event => {
    if (event.detail === 0) play(action);
  });
}
board.addEventListener("contextmenu", event => event.preventDefault());
// The well has no gestures. Consume a board drag so it cannot swallow the next button tap.
board.addEventListener("touchstart", event => event.preventDefault(), { passive: false });

render();
