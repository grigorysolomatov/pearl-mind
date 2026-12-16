import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 07 Pressure seals: each floor has a seal across the shaft (two neon
// half-bars with a disc lock) that parts when the car comes near.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'down', theme: { frame: 'dots', car: CYAN, rail: PINK, cable: CYAN },
  over(g, x) {
    for (let k = 1; k <= x.M; k++) {
      const y = x.yOf(k) - 75;
      if (y < x.cam.y - 40 || y > x.cam.y + x.h + 40) continue;
      const d = Math.abs(x.pos - (k - .5));
      const open = Math.max(0, Math.min(1, 1.25 - d * 1.6));
      const cx = (x.sx0 + x.sx1) / 2, half = (x.sx1 - x.sx0) / 2 - 4;
      const col = x.floors[k - 1].palette.light;
      for (const sd of [-1, 1]) {
        const inner = cx + sd * (3 + half * open), outer = cx + sd * half;
        if (Math.abs(outer - inner) > 2) tube(g, [[inner, y], [outer, y]], col, .8, 1, 2.6);
      }
      kit.ball(g, cx - (half * open) * 0, y, 4.5, col, .8 * (1 - open));
    }
  },
});
