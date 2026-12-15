// Board state and the twist operation. No DOM, no clock, no storage.
//
// A board is a Uint8Array of rows*cols cells, row-major, each a small
// value (puzzles: 0 or 1, two ball colours). A twist on an inner cell
// rotates its eight neighbours by two steps of their 8-cycle; the pivot
// ball stays. Every twist keeps each ball on its checkerboard colour
// class, so a scramble made by twists from a target can always be
// undone by twists.
//
// grid(rows, cols) gives the geometry of one board size; the plain
// exports below are the default 7x7 board. Moves and turns pack a cell
// index, so they only mean something on the grid that made them.

export const CW = 1;
export const CCW = -1;

// Neighbour cycle, clockwise, starting at the top-left corner.
const OFFSETS = [
  [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1],
];

export function grid(rows = 7, cols = rows) {
  if (!(rows >= 3 && cols >= 3)) throw new Error('board too small');
  const CELLS = rows * cols;
  const g = { ROWS: rows, COLS: cols, CELLS };

  g.canTwist = (r, c) => r >= 1 && r <= rows - 2 && c >= 1 && c <= cols - 2;
  g.cellIndex = (r, c) => r * cols + c;

  // All pivots a twist may use, row-major.
  g.twistCells = () => {
    const out = [];
    for (let r = 1; r <= rows - 2; r++) {
      for (let c = 1; c <= cols - 2; c++) out.push([r, c]);
    }
    return out;
  };

  // The eight ring cells around a pivot as [row, col], clockwise from
  // the top-left corner; empty for an edge pivot.
  g.ringCells = (r, c) => (g.canTwist(r, c)
    ? OFFSETS.map(([dr, dc]) => [r + dr, c + dc]) : []);

  // [fromIndex, toIndex] pairs describing where each neighbour goes.
  g.twistPairs = (r, c, dir) => {
    if (!g.canTwist(r, c)) return [];
    const idx = OFFSETS.map(([dr, dc]) => g.cellIndex(r + dr, c + dc));
    const shift = dir > 0 ? 2 : 6;
    return idx.map((from, i) => [from, idx[(i + shift) % 8]]);
  };

  // Apply a twist in place. Returns false for an edge pivot.
  g.twist = (board, r, c, dir) => {
    const pairs = g.twistPairs(r, c, dir);
    if (pairs.length === 0) return false;
    const old = pairs.map(([from]) => board[from]);
    pairs.forEach(([, to], i) => { board[to] = old[i]; });
    return true;
  };

  // Moves are small integers so a solution is a plain list of numbers.
  g.encodeMove = (r, c, dir) => g.cellIndex(r, c) * 2 + (dir < 0 ? 1 : 0);
  g.decodeMove = (move) => {
    const cell = move >> 1;
    return {
      r: Math.floor(cell / cols), c: cell % cols, dir: move & 1 ? CCW : CW,
    };
  };
  g.inverseMove = (move) => move ^ 1;
  g.applyMove = (board, move) => {
    const { r, c, dir } = g.decodeMove(move);
    return g.twist(board, r, c, dir);
  };

  // 'X' is colour 1, anything else colour 0. Rows may be joined or not.
  g.boardFromString = (text) => {
    const flat = text.replace(/\s+/g, '');
    if (flat.length !== CELLS) throw new Error('bad board length');
    const board = new Uint8Array(CELLS);
    for (let i = 0; i < CELLS; i++) board[i] = flat[i] === 'X' ? 1 : 0;
    return board;
  };
  g.boardToString = (board) => {
    let out = '';
    for (let i = 0; i < CELLS; i++) out += board[i] ? 'X' : '.';
    return out;
  };
  g.sameBoard = (a, b) => {
    for (let i = 0; i < CELLS; i++) if (a[i] !== b[i]) return false;
    return true;
  };
  g.countCorrect = (board, target) => {
    let n = 0;
    for (let i = 0; i < CELLS; i++) if (board[i] === target[i]) n++;
    return n;
  };

  // A turn is a normalised move: a pivot and 1-3 clockwise quarter
  // turns, packed as cell * 4 + quarters. Consecutive turns of one pivot
  // merge.
  g.encodeTurn = (r, c, quarters) =>
    g.cellIndex(r, c) * 4 + (((quarters % 4) + 4) % 4);
  g.decodeTurn = (turn) => {
    const cell = turn >> 2;
    return { r: Math.floor(cell / cols), c: cell % cols, q: turn & 3 };
  };
  g.inverseTurn = inverseTurn;
  g.applyTurn = (board, turn) => {
    const { r, c, q } = g.decodeTurn(turn);
    for (let i = 0; i < q; i++) g.twist(board, r, c, CW);
  };
  g.pushTurn = pushTurn;

  // Quarter-turn moves (encodeMove) to a normalised turn list.
  g.toTurns = (quarterMoves) => {
    const list = [];
    for (const m of quarterMoves) {
      const { r, c, dir } = g.decodeMove(m);
      pushTurn(list, g.encodeTurn(r, c, dir));
    }
    return list;
  };
  return g;
}

export function inverseTurn(turn) {
  return (turn & ~3) | ((4 - (turn & 3)) & 3);
}

// Merge a turn onto the end of a normalised list, in place: the same
// pivot as the last entry adds up, and a net zero removes the entry.
export function pushTurn(list, turn) {
  const last = list.length ? list[list.length - 1] : -1;
  if (last >= 0 && (last >> 2) === (turn >> 2)) {
    const q = ((last & 3) + (turn & 3)) & 3;
    list.pop();
    if (q) list.push((turn & ~3) | q);
    return list;
  }
  list.push(turn);
  return list;
}

// Board size of a mode or level: `size: 5` or `size: [rows, cols]`;
// default 7x7. Returns [rows, cols].
export function sizeOf(spec) {
  const s = spec && spec.size;
  if (Array.isArray(s)) return [s[0], s[1]];
  if (Number.isInteger(s)) return [s, s];
  return [7, 7];
}

// One shared grid object per size.
const GRIDS = new Map();
export function gridFor(spec) {
  const [rows, cols] = sizeOf(spec);
  const k = `${rows}x${cols}`;
  if (!GRIDS.has(k)) GRIDS.set(k, grid(rows, cols));
  return GRIDS.get(k);
}

// The default 7x7 board.
export const DEFAULT = gridFor(null);
export const SIZE = 7;
export const { CELLS, canTwist, cellIndex, twistCells, ringCells,
  twistPairs, twist, encodeMove, decodeMove, inverseMove, applyMove,
  boardFromString, boardToString, sameBoard, countCorrect, encodeTurn,
  decodeTurn, applyTurn, toTurns } = DEFAULT;
