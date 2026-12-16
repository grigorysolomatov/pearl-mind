// 13 Big open vault: the vault(s) open now get a large card with big
// previews; cleared vaults zigzag below as compact stacked cards.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, -1, 0, 1];
zig(kit, {
  card: (n) => (n.current
    ? { pair: { px: 100, dir: 'v', gap: 8, aw: 22 }, pad: [16, 20], sealR: 15,
      extraH: 6, dy: 3, radius: 16 }
    : { pair: { px: 74, dir: 'v', gap: 6, aw: 18 }, pad: [10, 13] }),
  place(V, w, h, C) {
    const cur = V.filter((n) => n.current);
    const at = stack(V, C, (n, i, c) => {
      if (n.current) {
        const k = cur.indexOf(n), m = cur.length;
        return w / 2 + (k - (m - 1) / 2) * Math.min(c.w + 14, (w - c.w) / Math.max(1, m - 1));
      }
      return w / 2 + AMP[n.seq % 4] * Math.max(0, (w - c.w) / 2 - 12);
    }, { gap: 34, step: 46 });
    return { at, trails: chain(V, at, { C }), ...extent(V, at, C, 'y', w) };
  },
  frame(g, n, cd, t, { s }) {
    const br = n.current ? .8 + .2 * Math.sin(t / 900) : .5;
    kit.dots(g, rrPts(cd.rect, cd.radius ?? 12), { gap: n.current ? 10 : 9,
      cell: n.current ? 3.6 : 2.6, rgb: n.palette.light, a: br, u: s });
  },
});
