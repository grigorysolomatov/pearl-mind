// 16 Observatory: Paired circular observation windows held in a softly lit vault.
import { run } from './lib/harness.js';
import { base, panel, content, color, tube } from './lib/partsB.js';
import { pairStyle } from './lib/soft.js';

const look = base('b16', {
  geom: { FH: 176, inset: 17, reward: 62 },
  pair: pairStyle('b16', {radius: .24, bg: '#010309', gap: 12,
    aw: 20, lw: 2, hd: 5, cellDiv: 8.8}),
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n), P = K.pair(n);
    panel(K, b, n.pal.dark, 36, r.p, .08);
    const px = K.pairPx(), len = P.w - 2 * px;
    for (const sd of [-1, 1]) {
      const x = b.px + sd * (px + len) / 2;
      K.glow(K.g, x, b.my, px * .85, c, .09 * r.p);
      tube(K, K.circle(x, b.my, px * .59, 64),
        sd < 0 ? n.pal.dark : c, .58, 2.5, r.p);
    }
    content(K, n, k, r);
  },
});
run(look, { n: 16, name: 'Observatory' });
