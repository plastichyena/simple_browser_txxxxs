export const COLUMNS = 10;
export const ROWS = 20;

const masks = {
  I: ["....", "IIII", "....", "...."],
  J: ["J..", "JJJ", "..."],
  L: ["..L", "LLL", "..."],
  O: ["OO", "OO"],
  S: [".SS", "SS.", "..."],
  T: [".T.", "TTT", "..."],
  Z: ["ZZ.", ".ZZ", "..."],
};

// Each piece rotates inside its own square, keeping the same pivot on every turn.
const shapes = {};
for (const [type, mask] of Object.entries(masks)) {
  const first = [];
  mask.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== ".") first.push([x, y]);
    }
  });
  const turns = [first];
  while (turns.length < 4) {
    turns.push(turns.at(-1).map(([x, y]) => [mask.length - 1 - y, x]));
  }
  shapes[type] = turns;
}

export function pieceCells(type, rotation = 0) {
  return shapes[type][rotation];
}

function fits(board, { type, x, y, rotation }) {
  return pieceCells(type, rotation).every(([dx, dy]) => {
    const col = x + dx;
    const row = y + dy;
    return col >= 0 && col < COLUMNS && row >= 0 && row < ROWS && board[row][col] === null;
  });
}

export function landingY(board, piece) {
  let y = piece.y;
  while (fits(board, { ...piece, y: y + 1 })) y++;
  return y;
}

function emptyRows(count) {
  return Array.from({ length: count }, () => Array(COLUMNS).fill(null));
}

const linePoints = [0, 40, 100, 300, 1200];

export class Game {
  constructor(random = Math.random) {
    this.random = random;
    this.state = "ready";
    this.board = emptyRows(ROWS);
    this.active = null;
    this.next = null;
    this.bag = [];
    this.lines = 0;
    this.score = 0;
  }

  get level() {
    return 1 + Math.floor(this.lines / 10);
  }

  get gravityMs() {
    if (this.level === 1) return 1000;
    return Math.max(90, Math.round(850 * 0.85 ** (this.level - 1)));
  }

  start() {
    this.board = emptyRows(ROWS);
    this.bag = [];
    this.lines = 0;
    this.score = 0;
    this.state = "playing";
    this.next = this.#drawPiece();
    this.#spawn();
  }

  #drawPiece() {
    if (this.bag.length === 0) {
      this.bag = Object.keys(masks);
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop();
  }

  #spawn() {
    const type = this.next;
    const x = Math.floor((COLUMNS - masks[type].length) / 2);
    const piece = { type, x, y: 0, rotation: 0 };
    this.next = this.#drawPiece();
    if (fits(this.board, piece)) {
      this.active = piece;
    } else {
      this.active = null;
      this.state = "gameover";
    }
  }

  #place(piece) {
    if (!fits(this.board, piece)) return false;
    this.active = piece;
    return true;
  }

  move(dx) {
    if (this.state !== "playing" || (dx !== -1 && dx !== 1)) return false;
    return this.#place({ ...this.active, x: this.active.x + dx });
  }

  rotate() {
    if (this.state !== "playing") return false;
    const rotation = (this.active.rotation + 1) % 4;
    const columns = pieceCells(this.active.type, rotation).map(([dx]) => dx);
    const leftLimit = 0 - Math.min(...columns);
    const rightLimit = COLUMNS - 1 - Math.max(...columns);
    const x = Math.min(rightLimit, Math.max(leftLimit, this.active.x));
    return this.#place({ ...this.active, x, rotation });
  }

  #step(dropPoints) {
    if (this.state !== "playing") return false;
    if (this.#place({ ...this.active, y: this.active.y + 1 })) {
      this.score += dropPoints;
    } else {
      this.#lock();
    }
    return true;
  }

  tick() {
    return this.#step(0);
  }

  softDrop() {
    return this.#step(1);
  }

  hardDrop() {
    if (this.state !== "playing") return false;
    const y = landingY(this.board, this.active);
    this.score += 2 * (y - this.active.y);
    this.active = { ...this.active, y };
    this.#lock();
    return true;
  }

  #lock() {
    const { type, x, y, rotation } = this.active;
    for (const [dx, dy] of pieceCells(type, rotation)) {
      this.board[y + dy][x + dx] = type;
    }
    const remaining = this.board.filter(row => row.includes(null));
    const cleared = ROWS - remaining.length;
    if (cleared > 0) {
      this.board = [...emptyRows(cleared), ...remaining];
      this.score += linePoints[cleared] * this.level;
      this.lines += cleared;
    }
    this.#spawn();
  }

  pause() {
    if (this.state !== "playing") return false;
    this.state = "paused";
    return true;
  }

  resume() {
    if (this.state !== "paused") return false;
    this.state = "playing";
    return true;
  }
}
