// 15 Suspended layers: Offset translucent leaves, deep shadows, and a floating pink car.
import { run } from './lib/harness.js';
import { base, panel, content, color, tube } from './lib/partsB.js';
import { fillCard } from './lib/soft.js';

const look = base('b15', {
  geom: { FH: 164, inset: 22, reward: 62 },
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n);
    for (const d of [10, 5]) {
      fillCard(K.g, b.x0 + d, b.y0 + d, b.wd - d, b.ht, 24,
        [[0, K.css(c, .08)], [1, K.css(c, .035)]], r.p);
    }
    panel(K, b, n.pal.dark, 24, r.p, .15);
    tube(K, [[b.x0 + 24, b.y0 + 2], [b.x1 - 24, b.y0 + 2]],
      c, .45, 2.2, r.p);
    K.glow(K.g, b.x0 + 16, b.my, 44, c, .10 * r.p);
    content(K, n, k, r);
  },
});
run(look, { n: 15, name: 'Suspended layers' });
