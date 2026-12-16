// 11 Zigzag cards: 01's climb, each vault a dark card with its start ->
// target preview side by side, swinging left and right up a dotted
// rainbow trail that stops at the frontier.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, .7, 1, .7, 0, -.7, -1, -.7];
zig(kit, {
  card: () => ({ pair: { px: 76, dir: 'h' }, pad: [12, 16] }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) => {
      const A = Math.max(0, (w - c.w) / 2 - 8);
      return w / 2 + AMP[n.seq % 8] * A; }, { gap: 40 });
    return { at, trails: chain(V, at, { C }), ...extent(V, at, C, 'y', w) };
  },
});
