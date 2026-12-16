import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from './engine.js';

import { LEARN, PLAY, DAILY } from './levels.js';

const line = { start: [[0,-1],[0,0],[0,1]],
  target: [[-1,0],[0,0],[1,0]] };

test('real line quarter-turn solves and undo restores exact start', () => {
  const run = engine.createRun(line);
  const start = [...run.board];
  engine.turn(run, 3, 3, 1);
  assert.equal(engine.solved(run), true);
  assert.equal(run.moves.length, 1);
  engine.undo(run);
  assert.deepEqual([...run.board], start);
  assert.equal(run.moves.length, 0);
});
test('net full turns cancel; monochrome no-op turns are free', () => {
  const run = engine.createRun(line);
  for (const expected of [1, 1, 1, 0]) {
    engine.turn(run, 3, 3, 1);
    assert.equal(run.moves.length, expected);
  }
  engine.turn(run, 1, 1, 1);
  assert.equal(run.moves.length, 0);
});
test('only available Learn and branch-by-three Play levels appear', () => {
  const done = new Set();
  const yes = id => done.has(id);
  assert.deepEqual(engine.available('learn', LEARN, yes), [LEARN[0]]);
  done.add(LEARN[0].id);
  assert.deepEqual(engine.available('learn', LEARN, yes), LEARN.slice(0,2));
  assert.deepEqual(engine.available('play', PLAY, yes), PLAY.slice(0,3));
  done.add(PLAY[1].id);
  assert.deepEqual(engine.available('play', PLAY, yes),
    [...PLAY.slice(0,3), PLAY[4]]);
  assert.equal(engine.available('play', PLAY, yes, true).length, PLAY.length);
});
test('campaign: Line alone first, lead levels one by one, then by three',
  () => {
  const C = [...LEARN, ...PLAY], L = LEARN.length;
  const done = new Set(), yes = id => done.has(id);
  const open = () => engine.available('play', C, yes, false, L);
  assert.deepEqual(open(), [C[0]]);
  done.add(C[0].id); assert.deepEqual(open(), C.slice(0, 2));
  done.add(C[1].id); assert.deepEqual(open(), C.slice(0, 3));
  done.add(C[2].id); assert.deepEqual(open(), C.slice(0, L + 3));
  done.add(C[L + 1].id);
  assert.deepEqual(open(), [...C.slice(0, L + 3), C[L + 4]]);
  // old progress: Play solved, Learn not -> first Play row still open
  done.clear(); done.add(PLAY[0].id);
  assert.deepEqual(open(), [C[0], ...C.slice(L, L + 3), C[L + 3]]);
});
test('all shipped solutions replay and serialize in the server format', () => {
  for (const lv of [...LEARN, ...PLAY, ...DAILY]) {
    const run = engine.createRun(lv);
    for (const [r,c,d] of lv.solution) engine.turn(run,r,c,d);
    assert.ok(engine.solved(run), lv.id);
    const replay = engine.createRun(lv);
    for (const [r,c,d] of engine.stepsOf(run.moves)) engine.turn(replay,r,c,d);
    assert.ok(engine.solved(replay), lv.id);
    assert.ok(run.moves.length <= lv.optimal, lv.id);
  }
});
test('Daily uses the same UTC epoch cycle as the current game', () => {
  assert.equal(engine.dailyIndex(new Date('2026-12-15T23:59:00Z'), 7),
    Math.floor(Date.parse('2026-12-15T00:00:00Z') / 864e5) % 7);
});

test('redo replays undone moves and counts them like turns', () => {
  const run = engine.createRun(line);
  const start = [...run.board];
  engine.turn(run, 3, 3, 1); engine.turn(run, 2, 2, -1);
  const after = [...run.board], moves = [...run.moves];
  assert.equal(run.moves.length, 2);
  assert.equal(engine.redo(run), null);          // nothing undone yet
  engine.undo(run); engine.undo(run);
  assert.deepEqual([...run.board], start);
  assert.equal(run.redo.length, 2);
  assert.deepEqual(engine.redo(run), { r: 3, c: 3, q: 1 });
  assert.equal(run.moves.length, 1);
  assert.deepEqual(engine.redo(run), { r: 2, c: 2, q: 3 });
  assert.deepEqual([...run.board], after);
  assert.deepEqual(run.moves, moves);
  assert.equal(run.undos, 2);                    // undos are not refunded
  assert.equal(run.redo.length, 0);
});
test('a new turn clears redo; a free no-op turn keeps it', () => {
  const run = engine.createRun(line);
  engine.turn(run, 3, 3, 1); engine.turn(run, 3, 4, 1);
  engine.undo(run);
  assert.equal(run.redo.length, 1);
  engine.turn(run, 1, 1, 1);                     // all-dark block: free
  assert.equal(run.redo.length, 1);
  engine.turn(run, 2, 3, 1);
  assert.equal(run.redo.length, 0);
  assert.equal(engine.redo(run), null);
});
test('undo/redo of a half turn and a merged move round-trip', () => {
  const run = engine.createRun(line);
  engine.turn(run, 3, 3, 1); engine.turn(run, 3, 3, 1);   // one half-turn move
  const half = [...run.board];
  assert.equal(run.moves.length, 1);
  engine.undo(run); engine.redo(run);
  assert.deepEqual([...run.board], half);
  assert.equal(run.moves.length, 1);
});
