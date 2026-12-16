// 16 Neon tubes: 11's zigzag with the trail as a soft rainbow tube and
// each vault framed by a neon tube in its level's colour.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, .7, 1, .7, 0, -.7, -1, -.7];
zig(kit, {
  trail: 'tube',
  card: () => ({ pair: { px: 76, dir: 'h' }, pad: [13, 17], radius: 14 }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) => {
      const A = Math.max(0, (w - c.w) / 2 - 10);
      return w / 2 + AMP[n.seq % 8] * A; }, { gap: 42 });
    return { at, trails: chain(V, at, { C }), ...extent(V, at, C, 'y', w) };
  },
  frame(g, n, cd, t, { s }) {
    const br = n.current ? .8 + .2 * Math.sin(t / 900) : .5;
    tube(g, rrPts(cd.rect, 14, 6), n.palette.light, br, s, 2);
  },
});
