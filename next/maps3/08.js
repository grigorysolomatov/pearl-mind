import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 08 Depth gauge: B labels plus the depth in metres; frames cool from
// cyan toward violet the deeper the floor (no scale beyond the frontier).
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const deep = (k) => kit.hue((.5 + Math.min(k, 30) * .009) % 1);
lift(kit, {
  dir: 'down',
  theme: { roomRgb: (n, k) => deep(k), labelRgb: (n, k) => deep(k),
    rail: CYAN, car: PINK },
  extra(g, x, f) {
    const [x0, y0, , y1] = f.rect, my = (y0 + y1) / 2;
    neonText(g, `-${f.k * 12} m`, x0 + 30, my + 48, 12, AMBER, .75 * f.rv.s);
  },
});
