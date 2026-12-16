import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
assert.ok(existsSync(new URL('./doors2.js', import.meta.url)),
  'Second-set door geometry must exist');
const { secondDoors, KINDS } = await import('./doors2.js');
assert.equal(KINDS.length, 10);
for (const [W, H] of [[393, 851], [412, 860], [1280, 800]]) {
  const k = { W, H, cx: W / 2, cy: H * .47 };
  for (const kind of KINDS) {
    const leaves = secondDoors(kind, k);
    assert.ok(leaves.length > 0, kind);
    assert.equal(leaves.doubleSeams, true,
      'Bounded leaves must clip both sides of each seam');
    for (const leaf of leaves) {
      assert.ok(leaf.poly.length >= 3);
      for (const u of [0, .25, .5, 1]) {
        for (const v of Object.values(leaf.mv(u))) {
          assert.ok(Number.isFinite(v), kind);
        }
      }
      const m = leaf.mv(0);
      assert.equal(m.dx || 0, 0, kind);
      assert.equal(m.dy || 0, 0, kind);
      assert.equal(m.rot || 0, 0, kind);
      assert.equal(m.sx ?? 1, 1, kind);
    }
  }
}
console.log('10 door geometries: finite motion and closed origins PASS');
