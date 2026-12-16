import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 02 Bank vault: rooms are vault doors (dotted frame, corner bolts,
// hinge bars on the left); amber car.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'down',
  theme: { car: AMBER, rail: PINK, cable: PINK, slab: PINK, frame: 'dots',
    labelRgb: () => CYAN },
  extra(g, x, f) {
    const [x0, y0, x1, y1] = f.rect, s = f.rv.s, col = f.node.palette.light;
    for (const [bx, by] of [[x0 + 10, y0 + 10], [x1 - 10, y0 + 10],
      [x0 + 10, y1 - 10], [x1 - 10, y1 - 10]]) kit.ball(g, bx, by, 4, col, .8 * s);
    for (const hy of [y0 + 30, y1 - 30]) {
      tube(g, [[x0 - 5, hy - 9], [x0 - 5, hy + 9]], col, .7 * s, 1, 3);
    }
  },
});
