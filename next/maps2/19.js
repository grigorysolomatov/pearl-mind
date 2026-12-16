// 19 Switchback: the trail climbs as a staircase of straight runs with
// rounded elbows; vaults (start over target) hang off it left and right.
import { mapKit } from './lib/kit.js?v=maps2a';
import { zig, stack, chain, extent, curve, rrPts, circlePts, rainbowTube }
  from './lib/zig.js?v=maps2a';
import { tube, bolts } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
// Square run: across to the middle, up, across; corners rounded by a
// quadratic fillet of radius r.
const fillet = (p, c, q, r, n = 5) => {
  const l1 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1;
  const l2 = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1;
  const rr = Math.min(r, l1 / 2, l2 / 2);
  const s = [c[0] + (p[0] - c[0]) / l1 * rr, c[1] + (p[1] - c[1]) / l1 * rr];
  const e = [c[0] + (q[0] - c[0]) / l2 * rr, c[1] + (q[1] - c[1]) / l2 * rr];
  return Array.from({ length: n + 1 }, (_, k) => {
    const u = k / n, v = 1 - u;
    return [0, 1].map((i) => v * v * s[i] + 2 * v * u * c[i] + u * u * e[i]);
  });
};
const elbow = (a, b, d) => {
  const corners = d === 'v'
    ? [[a[0], (a[1] + b[1]) / 2], [b[0], (a[1] + b[1]) / 2]]
    : [[(a[0] + b[0]) / 2, a[1]], [(a[0] + b[0]) / 2, b[1]]];
  const P = [a, ...corners, b], out = [a];
  for (let i = 1; i < P.length - 1; i++) out.push(...fillet(P[i - 1], P[i], P[i + 1], 16));
  out.push(b); return out;
};
zig(kit, {
  card: () => ({ pair: { px: 78, dir: 'v', gap: 7, aw: 20 }, pad: [11, 14],
    extraH: 6, dy: 3, radius: 12 }),
  place(V, w, h, C) {
    const at = stack(V, C, (n, i, c) => {
      const m = 12 + c.w / 2;
      return n.seq % 2 ? w - m : m; }, { gap: 24, step: 64 });
    return { at, trails: chain(V, at, { shape: elbow, C }),
      ...extent(V, at, C, 'y', w) };
  },
  trail(g, tr, u) {
    kit.dots(g, tr.pts, { gap: 12, cell: 4.6, u, a: .6,
      colorAt: (s) => kit.hue(tr.h0 + s / 14) });
  },
});
