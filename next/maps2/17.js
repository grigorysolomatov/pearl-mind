// 17 Lens: zigzag of compact cards; the card nearest the middle of the
// screen swells under a lens (up to 1.18x) as you scroll past it.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, .7, 1, .7, 0, -.7, -1, -.7];
zig(kit, {
  card: () => ({ pair: { px: 74, dir: 'h', gap: 8, aw: 22 }, pad: [11, 15] }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) => {
      const A = Math.max(0, (w - c.w * 1.18) / 2 - 4);
      return w / 2 + AMP[n.seq % 8] * A; }, { gap: 44 });
    return { at, trails: chain(V, at, { C }), ...extent(V, at, C, 'y', w) };
  },
  zoom(n, cd, cam, c) {
    const d = Math.abs(cd.y - (cam.y + c.h * .52)) / (c.h * .32);
    return 1 + .18 * Math.max(0, 1 - d * d);
  },
});
