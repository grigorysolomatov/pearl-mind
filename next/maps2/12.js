// 12 Tall cards: start stacked over target (down arrow) in narrow
// cards, so the zigzag has room to swing across three lanes and the
// cards interlock.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const LANE = [0, 1, 2, 1];
zig(kit, {
  card: () => ({ pair: { px: 78, dir: 'v', gap: 7, aw: 20 }, pad: [11, 14],
    extraH: 8, dy: 4, radius: 14 }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) => {
      const m = 14 + c.w / 2, span = w - 2 * m;
      return m + span * LANE[n.seq % 4] / 2; }, { gap: 34, step: 50 });
    return { at, trails: chain(V, at, { C }), ...extent(V, at, C, 'y', w) };
  },
});
