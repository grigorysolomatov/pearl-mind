import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
import { tube } from './lib/plan.js?v=maps3a';
// 05 Glass capsule: wide glass tube, a round capsule for the car, each
// floor's frame takes the next hue of the rainbow (menu background).
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, {
  dir: 'down', SW: 60,
  theme: { roomRgb: (n, k) => kit.hue((.83 + k * .09) % 1), roomA: .7,
    labelRgb: (n, k) => kit.hue((.83 + k * .09) % 1), cable: false },
  shaft(g, x) {
    const y0 = x.yOf(0) - 70, y1 = x.front;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(90,230,255,.05)';
    rr(g, x.sx0, Math.min(y0, y1), x.sx1 - x.sx0, Math.abs(y1 - y0), 26);
    g.fill(); g.restore();
    for (const xx of [x.sx0 + 2, x.sx1 - 2]) tube(g, [[xx, y0], [xx, y1]], CYAN, .35, 1, 1.4);
  },
  car(g, x) {
    const cx = (x.sx0 + x.sx1) / 2, cy = x.carY, R = 23;
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.9)'; g.beginPath(); g.arc(cx, cy, R, 0, 7);
    g.fill(); g.restore();
    const pts = []; for (let i = 0; i <= 40; i++) {
      const a = i / 40 * Math.PI * 2; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
    tube(g, pts, PINK, .95, 1, 2.4);
    kit.ball(g, cx, cy, 6 + 4 * x.doors, PINK, .9);
  },
});
