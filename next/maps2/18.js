// 18 Safe doors: each card is a small safe door: the preview on the
// left, the lock on the right (turning dial while open, medal once
// cleared), heavy corner bolts; doors zigzag up a dotted trail.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, 1, 0, -1];
zig(kit, {
  card: () => ({ pair: { px: 74, dir: 'h', gap: 7, aw: 20 }, pad: [12, 14],
    extraW: 46, dx: -21, sealR: 13 }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) =>
      w / 2 + AMP[n.seq % 4] * Math.max(0, (w - c.w) / 2 - 10), { gap: 40 });
    return { at, trails: chain(V, at, { C }), ...extent(V, at, C, 'y', w) };
  },
  sealAt: (cd) => [cd.rect[2] - 26, cd.y],
  frame(g, n, cd, t, { s }) {
    const br = n.current ? .8 + .2 * Math.sin(t / 900) : .55;
    const [x0, y0, x1, y1] = cd.rect;
    tube(g, rrPts(cd.rect, 10, 4), n.palette.light, br * .8, s, 1.8);
    // hinge line before the lock
    kit.dots(g, [[x1 - 50, y0 + 12], [x1 - 50, y1 - 12]], { gap: 8, cell: 2.2,
      rgb: n.palette.light, a: .45 * s });
    if (s > .3) bolts(kit, g, [x0 + 8, y0 + 8, x1 - 8, y1 - 8],
      n.palette.light, .8 * s, 3.6);
  },
});
