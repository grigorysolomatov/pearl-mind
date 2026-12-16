import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 06 Freight lift: the car is a cage with a scissor gate that folds
// to the sides when the doors open.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'down', SW: 62,
  theme: { car: AMBER, rail: AMBER, slab: AMBER, cable: AMBER,
    labelRgb: () => CYAN },
  car(g, x) {
    const cx = (x.sx0 + x.sx1) / 2, cy = x.carY, w = 50, h = 66;
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.92)'; rr(g, cx - w / 2, cy - h / 2, w, h, 6);
    g.fill(); g.restore();
    const gw = (w - 10) * (1 - .8 * x.doors), n = 4;
    const L = cx - (w - 10) / 2, T = cy - h / 2 + 8, B = cy + h / 2 - 8;
    for (let i = 0; i < n; i++) {
      const a = L + gw * i / n, b = L + gw * (i + 1) / n;
      tube(g, [[a, T], [b, B]], CYAN, .55, 1, 1.2);
      tube(g, [[b, T], [a, B]], CYAN, .55, 1, 1.2);
    }
    tube(g, [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2],
      [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2],
      [cx - w / 2, cy - h / 2]], AMBER, .95, 1, 2.6);
  },
});
