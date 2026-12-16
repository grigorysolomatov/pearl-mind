import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 09 Pulley: a ring of discs (the Turning-wheel motif) at the head of
// the shaft turns with the car. The car waits at G when the page opens.
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'down', park: 'ground', theme: { car: PINK, rail: CYAN, cable: AMBER },
  over(g, x) {
    const cx = (x.sx0 + x.sx1) / 2, cy = x.yOf(0) - 66, R = 20;
    kit.ring(g, cx, cy, R, 10, 3.4, (i) => kit.hue(i / 10), .9, x.pos * 1.4);
    kit.ball(g, cx, cy, 5, AMBER, .9);
  },
});
