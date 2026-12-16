import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 10 Night tower: climbing; the car's light brightens nearby floors,
// the others sink into the dark. Above the frontier only night.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'up', theme: { car: AMBER, rail: PINK, cable: PINK, slab: PINK,
    labelRgb: () => AMBER },
  extra(g, x, f) {
    const d = Math.abs(x.pos - f.k), a = Math.min(.6, Math.max(0, d - .6) * .3);
    if (a <= 0) return;
    const [x0, y0, x1, y1] = f.rect;
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = `rgba(0,0,0,${a})`; rr(g, x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16, 16);
    g.fill(); g.restore();
  },
});
