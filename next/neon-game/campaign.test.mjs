import test from 'node:test';
import assert from 'node:assert/strict';

// tree.js runs migrateSeen() on import and pulls in DOM modules, so the
// migration is checked here on its source with a stub storage.
import { readFileSync } from 'node:fs';
import { LEARN } from './levels.js';
const src = readFileSync(new URL('./tree.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('export function migrateSeen'),
  src.indexOf('migrateSeen();'));
function stub(init) {
  const m = new Map(Object.entries(init));
  return { getItem: k => m.has(k) ? m.get(k) : null,
    setItem: (k, v) => m.set(k, String(v)), m };
}
function migrate(store, solved) {
  const f = new Function('LEARN', 'LEAD', 'isSolved', 'store',
    body.replace('export ', '') + '; migrateSeen(store);');
  f(LEARN, LEARN.length, id => solved.has(id), store);
}
test('old lift keys shift past the lead levels; open Learn counts seen',
  () => {
  const s = stub({ 'bt-neon.liftseen': JSON.stringify(['play:0', 'play:4']) });
  migrate(s, new Set(['line']));
  assert.deepEqual(JSON.parse(s.m.get('bt-neon.liftseen')).sort(),
    ['play:0', 'play:1', 'play:3', 'play:7']);
  assert.equal(s.m.get('bt-neon.campaign'), '1');
  // runs once
  migrate(s, new Set(['line']));
  assert.equal(JSON.parse(s.m.get('bt-neon.liftseen')).length, 4);
});
test('fresh player: nothing seen yet stays unseen', () => {
  const s = stub({});
  migrate(s, new Set());
  assert.equal(s.m.has('bt-neon.liftseen'), false);
  assert.equal(s.m.get('bt-neon.campaign'), '1');
});
