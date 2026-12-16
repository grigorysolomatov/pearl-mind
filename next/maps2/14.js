// 14 Round vault doors: each vault is a round door, a ring of neon balls
// in the level's colour around a dark disc holding start -> target. The
// doors zigzag up the trail; the open door's ring turns slowly.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const AMP = [0, .8, 0, -.8];
zig(kit, {
  round: true,
  card: () => ({ pair: { px: 74, dir: 'h', gap: 7, aw: 20 }, pad: [16, 66],
    sealR: 12 }),
  place(V, w, h, C) {
    for (const c of C.values()) c.h = c.w;
    const at = stack(V, C, (n, i, c) =>
      w / 2 + AMP[n.seq % 4] * Math.max(0, (w - c.w) / 2 - 6),
    { gap: 10, step: 60 });
    // circles may interlock more tightly than their boxes
    const ks = V.map((n) => n.key);
    for (let i = 1; i < ks.length; i++) {
      const a = at.get(ks[i - 1]), b = at.get(ks[i]), R = C.get(ks[i]).w / 2;
      const want = 2 * R + 34, dx = b[0] - a[0];
      const dy = Math.sqrt(Math.max(0, want * want - dx * dx));
      let y = Math.max(b[1], a[1] - dy);
      for (let j = 0; j < i - 1; j++) {
        const q = at.get(ks[j]), ex = b[0] - q[0];
        if (Math.abs(ex) < want) y = Math.min(y, q[1] - Math.sqrt(want * want - ex * ex));
      }
      at.set(ks[i], [b[0], y]);
    }
    return { at, trails: chain(V, at, { C, round: true }), ...extent(V, at, C, 'y', w) };
  },
  floor(g, n, cd, { s, p }) {
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = `rgba(0,0,0,${.88 * Math.max(s, p * .5)})`;
    g.beginPath(); g.arc(cd.x, cd.y, cd.w / 2, 0, 7); g.fill(); g.restore();
  },
  frame(g, n, cd, t, { s }) {
    if (s <= 0) return;
    const R = cd.w / 2 - 4, br = n.current ? .8 + .2 * Math.sin(t / 900) : .55;
    kit.ring(g, cd.x, cd.y, R * s, 40, 3.2 * s, () => n.palette.light, br,
      n.current ? t / 9000 : 0);
  },
  sealAt: (cd) => [cd.x, cd.y + cd.w / 2 - 34],
});
