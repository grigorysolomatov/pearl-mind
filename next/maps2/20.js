// 20 Three trails: Learn zigzags up the middle, then the three Play
// chains climb as three side-by-side zigzags (narrow start-over-target
// cards), each trail starting from the vault that opened it.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
zig(kit, {
  card: () => ({ pair: { px: 74, dir: 'v', gap: 6, aw: 18 }, pad: [9, 12],
    extraH: 4, dy: 2, radius: 12 }),
  place(V, w, h, C) {
    const cw = [...C.values()][0].w, lane = (w - cw) / 2 - 8;
    const at = new Map();
    let ly = 0;
    for (const n of V.filter((v) => v.branch < 0)) {
      at.set(n.key, [w / 2 + [0, -.3, .3][n.i % 3] * lane, ly]);
      ly -= C.get(n.key).h + 40;
    }
    for (const n of V.filter((v) => v.branch >= 0)) {
      const c = C.get(n.key), k = Math.floor(n.i / 3), b = n.branch;
      at.set(n.key, [w / 2 + (b - 1) * lane,
        ly + 10 - (b === 1 ? 46 : 0) - k * (c.h + 44)]);
    }
    return { at, trails: chain(V, at, { by: 'parent', C }),
      ...extent(V, at, C, 'y', w) };
  },
});
