// node --test shop.test.mjs: wallet payouts, purchases and the hint
// planner (on-path, off-path rewind, done).
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const W = await import('./economy.js?v=neon21');
const H = await import('./hints.js?v=neon21');
const E = await import('./engine.js?v=neon21');
const { LEARN, PLAY, DAILY } = await import('./levels.js?v=neon21');

test('first clear pays by medal, replays pay only the upgrade', () => {
  W.reset();
  assert.deepEqual(W.payClear('a', 'bronze'), { amount: 30, before: 0, after: 30 });
  assert.equal(W.payClear('a', 'bronze').amount, 0);
  assert.equal(W.payClear('a', 'silver').amount, 20);
  assert.equal(W.payClear('a', 'bronze').amount, 0);
  assert.equal(W.payClear('a', 'gold').amount, 50);
  assert.equal(W.payClear('b', 'gold').amount, 100);
  assert.equal(W.coins(), 200);
});

test('buy needs coins, fills inventory, use consumes once', () => {
  W.reset(); W.payClear('x', 'bronze');               // 30
  assert.equal(W.buy('ghost'), false);
  assert.equal(W.coins(), 30);
  assert.equal(W.buy('pick'), true);
  assert.equal(W.coins(), 20); assert.equal(W.owned('pick'), 1);
  assert.equal(W.use('pick'), true); assert.equal(W.use('pick'), false);
  assert.equal(W.owned('pick'), 0);
});

test('corrupt storage starts a fresh wallet', () => {
  localStorage.setItem('bt-neon.wallet', '{not json');
  assert.equal(W.coins(), 0);
});

const all = [...LEARN, ...PLAY, ...DAILY];

test('every stored path ends in the target', () => {
  for (const lv of all) {
    const p = H.optimalPath(lv);
    assert.ok(p.boards.at(-1).every((v, i) => v === E.picture(lv.target)[i]),
      lv.id);
    assert.equal(p.turns.length, lv.optimal, lv.id);
  }
});

test('on-path: following the plan solves in optimal moves', async () => {
  const { decodeTurn } = await import('./vendor/board.js?v=neon21');
  for (const lv of all) {
    const run = E.createRun(lv);
    let guard = 0;
    while (!E.solved(run) && guard++ < 50) {
      const p = H.plan(run);
      assert.equal(p.kind, 'on', lv.id);
      const [t] = H.movesFor(W.item('pick'), p.next);
      const { r, c, q } = decodeTurn(t);
      E.turn(run, r, c, q === 3 ? -1 : q);
    }
    assert.ok(E.solved(run), lv.id);
    assert.equal(run.moves.length, lv.optimal, lv.id);
    assert.equal(H.plan(run).kind, 'done');
  }
});

test('off-path: rewind to the last on-path spot, then continue', async () => {
  const { decodeTurn } = await import('./vendor/board.js?v=neon21');
  let checked = 0;
  for (const lv of all.filter((l) => l.optimal >= 2)) {
    const run = E.createRun(lv);
    const path = H.optimalPath(lv);
    const first = decodeTurn(path.turns[0]);
    E.turn(run, first.r, first.c, first.q === 3 ? -1 : first.q);
    // a detour on some block not in the path's next move
    let detoured = false;
    for (const [r, c] of [[1, 1], [5, 5], [1, 5], [5, 1], [3, 3]]) {
      const save = run.board.slice(), mv = run.moves.slice();
      if (E.turn(run, r, c, 1) && H.plan(run).kind === 'off') {
        detoured = true; break;
      }
      run.board = save; run.moves = mv;
    }
    if (!detoured) continue;
    const p = H.plan(run);
    assert.equal(p.kind, 'off', lv.id);
    // a detour on the first move's own block merges into that move
    // (one block turned = one move), so the last sure spot is the start
    const merged = run.moves.length === 1;
    assert.equal(p.rewind, 1, lv.id);
    assert.equal(p.at, merged ? 0 : 1, lv.id);
    for (let i = 0; i < p.rewind; i++) E.undo(run);
    const q = H.plan(run);
    assert.equal(q.kind, 'on'); assert.equal(q.at, p.at);
    assert.deepEqual(q.next, p.next);
    // ghost key plays everything left
    for (const t of H.movesFor(W.item('ghost'), q.next)) {
      const m = decodeTurn(t); E.turn(run, m.r, m.c, m.q === 3 ? -1 : m.q);
    }
    assert.ok(E.solved(run), lv.id);
    checked++;
  }
  assert.ok(checked >= 5, `only ${checked} detours`);
});

test('decoder plays at most three, capped by what is left', () => {
  assert.equal(H.movesFor(W.item('decoder'), [1, 2, 3, 4, 5]).length, 3);
  assert.equal(H.movesFor(W.item('decoder'), [1]).length, 1);
  assert.equal(H.movesFor(W.item('ghost'), [1, 2, 3, 4]).length, 4);
});
