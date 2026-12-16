import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 04 Keycard: a cleared vault leaves a small access card next to its
// floor label; the floor below shows a reader light in the same colour,
// as if that card opened it. Only a hint; nothing to collect.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const cardCol = (k) => kit.hue((k * .137) % 1);
lift(kit, {
  dir: 'down',
  extra(g, x, f) {
    const [x0, , , y1] = f.rect, s = f.rv.s, my = (f.rect[1] + y1) / 2;
    if (f.node.solved) {
      const cx = x0 + 30, cy = my - 40, c = cardCol(f.k);
      tube(g, [[cx - 9, cy - 6], [cx + 9, cy - 6], [cx + 9, cy + 6],
        [cx - 9, cy + 6], [cx - 9, cy - 6]], c, .85 * s, 1, 1.4);
      kit.ball(g, cx - 4, cy, 2.2, c, .9 * s);
    }
    if (f.k > 1) {
      const c = cardCol(f.k - 1);
      kit.ball(g, x.sx0 - 18, my, 4, c, (.6 + .3 * Math.sin(x.t / 700)) * s);
    }
  },
});
