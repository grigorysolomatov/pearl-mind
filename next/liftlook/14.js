// 14 Satin ribbon: A broad folded light ribbon gathers each pair without a hard frame.
import { run } from './lib/harness.js';
import { base, panel, content, color, tube } from './lib/partsB.js';

const look = base('b14', {
  geom: { FH: 156, inset: 16, reward: 62 },
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n);
    panel(K, b, n.pal.dark, 28, r.p, .14);
    const pts = Array.from({length: 65}, (_, i) => {
      const u = i / 64;
      return [b.x0 + 15 + (b.wd - 30) * u,
        b.y1 - 8 - 4 * Math.exp(-(((u - .82) / .2) ** 2))];
    });
    K.tube(K.g, pts, c, .18 * r.p, 1, 12,
      {halo: 0, mid: 0, heart: 0, core: 1});
    tube(K, pts.map(([x,y]) => [x,y-3]), c, .65, 2.5, r.p);
    content(K, n, k, r, {dy: -5});
  },
});
run(look, { n: 14, name: 'Satin ribbon' });
