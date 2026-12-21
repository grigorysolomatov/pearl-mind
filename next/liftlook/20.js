// 20 Soft porcelain: Sculpted dark enamel with a lit inner lip and generous rounded corners.
import { run } from './lib/harness.js';
import { base, content, color, tube } from './lib/partsB.js';
import { fillCard, slab } from './lib/soft.js';

const look = base('b20', {
  geom: { FH: 166, inset: 15, reward: 62 },
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n);
    slab(K.g, b.x0, b.y0 + 10, b.wd, b.ht, 32,
      [0,0,0], .9, 12, r.p);
    fillCard(K.g, b.x0, b.y0, b.wd, b.ht, 32,
      [[0, K.css(n.pal.dark.map(v => .04 + v*.22), 1)],
        [.32, '#080914'], [1, '#121125']], r.p);
    const pts = K.roundPts(b.x0 + 4, b.y0 + 4,
      b.x1 - 4, b.y1 - 4, 29, 0, 12);
    tube(K, pts.slice(0, 27), c, .44, 3.2, r.p);
    tube(K, pts.slice(28), n.pal.dark, .25, 2.2, r.p);
    content(K, n, k, r);
  },
});
run(look, { n: 20, name: 'Soft porcelain' });
