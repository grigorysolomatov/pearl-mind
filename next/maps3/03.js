import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 03 Tower: the lift climbs. Floors 1, 2 ... stack above the street
// level G; above the frontier the shaft fades into night, so the height
// of the tower stays unknown. The car waits at G when the page opens.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'up', park: 'ground',
  theme: { car: CYAN, rail: PINK, cable: PINK, slab: PINK,
    labelRgb: () => PINK },
  ground(g, x) {
    const y = x.yOf(0);
    tube(g, [[8, y + 40], [x.sx1 + 4, y + 40]], AMBER, .7, 1, 2.6);
    neonText(g, 'G', 34, y, 30, AMBER, .9);
    neonText(g, 'STREET', (12 + x.sx0) / 2 + 14, y, 19, AMBER, .75);
  },
});
