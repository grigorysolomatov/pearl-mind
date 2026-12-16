// Solver hints from the stored optimal solution (levels.js). No live
// solving: a hint knows only the boards on the level's one stored
// optimal path. A board on that path gets its next moves; a board off
// it first rewinds (undo) to the last position of this run that was on
// the path.
import { picture } from './engine.js?v=neon21';
import { encodeTurn, applyTurn, pushTurn, sameBoard }
  from './vendor/board.js?v=neon21';

const cache = new Map();
// The optimal path as boards[0..n] (boards[0] = start) and turns[0..n-1]
// (normalised moves: one block, 1-3 clockwise quarters).
export function optimalPath(level) {
  if (cache.has(level.id)) return cache.get(level.id);
  const turns = [];
  for (const [r, c, dir] of level.solution || []) {
    pushTurn(turns, encodeTurn(r, c, dir));
  }
  const boards = [picture(level.start)];
  for (const t of turns) {
    const b = boards.at(-1).slice(); applyTurn(b, t); boards.push(b);
  }
  const p = { turns, boards };
  cache.set(level.id, p); return p;
}
const indexOn = (path, board) => {
  for (let i = path.boards.length - 1; i >= 0; i--) {
    if (sameBoard(path.boards[i], board)) return i;
  }
  return -1;
};
// What a hint would do now:
//   { kind: 'done' }                          picture already right
//   { kind: 'on', at, next }                  on the path at step `at`
//   { kind: 'off', rewind, at, next }         undo `rewind` moves first
// `next` = the remaining optimal turns from that position.
export function plan(run) {
  const path = optimalPath(run.level);
  const n = path.turns.length;
  let at = indexOn(path, run.board);
  if (at === n || sameBoard(run.board, run.target)) return { kind: 'done' };
  if (at >= 0) return { kind: 'on', at, next: path.turns.slice(at) };
  // replay this run's own moves from the start; keep the last on-path
  const b = picture(run.level.start);
  let best = { j: 0, at: 0 };
  run.moves.forEach((t, j) => {
    applyTurn(b, t);
    const i = indexOn(path, b);
    if (i >= 0 && i < n) best = { j: j + 1, at: i };
  });
  return { kind: 'off', rewind: run.moves.length - best.j, at: best.at,
    next: path.turns.slice(best.at) };
}
// Moves a gadget plays: its `moves` count, capped by what is left.
export const movesFor = (item, next) =>
  next.slice(0, Number.isFinite(item.moves) ? item.moves : next.length);
