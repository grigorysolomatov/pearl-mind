// 18 Dusk descent: Each floor settles into a deeper blue-violet wash, edged with soft light.
import { run } from './lib/harness.js';
import { base, panel, content, line } from './lib/partsB.js';

const look = base('b18', {
  geom: { FH: 158, inset: 14, reward: 62 },
  room(K, n, k, r) {
    const b = K.box(k), t = (k % 12) / 11;
    const c = K.mix([.55,.25,.78], [.05,.48,.62], t);
    panel(K, b, c, 30, r.p, .26);
    K.glow(K.g, b.x0 + 15, b.y0 + 14, b.wd * .7,
      c, .16 * r.p, 1, .32);
    line(K, b.x0 + 26, b.y0 + 3, b.x1 - 26, b.y0 + 3,
      n.current ? K.PINK : K.mix(c, [.8,.9,1], .3), .65, 2.4, r.p);
    content(K, n, k, r);
  },
});
run(look, { n: 18, name: 'Dusk descent' });
