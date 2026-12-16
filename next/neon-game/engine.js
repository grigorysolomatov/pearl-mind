// Presentation-free adapter around the existing game's board operation.
import { twist, sameBoard, encodeTurn, decodeTurn, applyTurn,
  inverseTurn, pushTurn } from './vendor/board.js?v=neon22';

export function picture(points) {
  const b = new Uint8Array(49);
  for (const [r, c] of points) b[(r + 3) * 7 + c + 3] = 1;
  return b;
}
export function createRun(level) {
  return { level, board: picture(level.start), target: picture(level.target),
    moves: [], undos: 0, redo: [] };
}
export function turn(run, r, c, q) {
  if (r < 1 || r > 5 || c < 1 || c > 5) return false;
  const count = ((q % 4) + 4) % 4;
  if (!count) return false;
  const t = encodeTurn(r, c, count);
  const probe = run.board.slice();
  twist(probe, r, c, 1);
  const free = sameBoard(probe, run.board);
  applyTurn(run.board, t);
  // REDO (12-16): a real new turn forgets the undone line; a free
  // (no-op) turn leaves the board as it was, so redo stays valid.
  if (!free) { pushTurn(run.moves, t); run.redo.length = 0; }
  return !free;
}
export function undo(run) {
  const t = run.moves.pop();
  if (t === undefined) return null;
  applyTurn(run.board, inverseTurn(t)); run.undos++;
  (run.redo ||= []).push(t);
  return decodeTurn(inverseTurn(t));
}
// Redo replays the last undone move. It counts as a move exactly like
// the original turn (it goes back onto run.moves); run.undos is not
// reduced, so the receipt still shows every undo pressed.
export function redo(run) {
  const t = run.redo?.pop();
  if (t === undefined) return null;
  applyTurn(run.board, t); pushTurn(run.moves, t);
  return decodeTurn(t);
}
export const solved = run => sameBoard(run.board, run.target);
// LEVEL_ZERO (12-16): the campaign starts with `lead` tutorial-sized
// levels opening one after another; after the last of them the old
// branch-by-three Play rule applies. lead 0 = the old rule exactly.
// A player who already solved a Play level keeps its first row open.
export function available(list, levels, isSolved, god = false, lead = 0) {
  const stride = list === 'play' ? 3 : 1;
  const anyLater = lead > 0 && levels.slice(lead).some(l => isSolved(l.id));
  return levels.filter((lv, i) => {
    if (god || list === 'daily' || isSolved(lv.id)) return true;
    if (i < lead) return i === 0 || isSolved(levels[i - 1].id);
    if (i - lead < stride) return !lead || anyLater
      || isSolved(levels[lead - 1].id);
    return isSolved(levels[i - stride].id);
  });
}
export function stepsOf(moves) {
  return moves.flatMap(t => {
    const { r, c, q } = decodeTurn(t);
    return q === 3 ? [[r, c, -1]] : Array.from({ length: q }, () => [r,c,1]);
  });
}
export const dailyIndex = (date, length) =>
  Math.floor(date.getTime() / 864e5) % length;