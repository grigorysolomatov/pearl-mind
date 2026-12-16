// 15 Sideways trail: the zigzag turned on its side. Cards with start
// over target swing up and down while the map scrolls to the right; the
// trail ends at the frontier on the right edge.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, 1, 0, -1];
zig(kit, {
  axis: 'x', pad: [60, 60, 0, 0],
  card: () => ({ pair: { px: 80, dir: 'v', gap: 7, aw: 20 }, pad: [12, 15],
    extraH: 6, dy: 3, radius: 14 }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) => {
      const top = 150, bot = h - 120, mid = (top + bot) / 2;
      return mid + AMP[n.seq % 4] * Math.max(0, (bot - top - c.h) / 2);
    }, { axis: 'x', gap: 40, step: 70 });
    return { at, trails: chain(V, at, { dir: 'h', C }),
      ...extent(V, at, C, 'x', w, h), focus: undefined };
  },
});
