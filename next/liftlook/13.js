// 13 Neon address: Big quiet floor addresses, small medals, and a luminous doorstep.
import { run } from './lib/harness.js';
import { base, panel, color, line } from './lib/partsB.js';
import { drawPair } from './lib/parts.js';

const look = base('b13', {
  geom: { FH: 164, inset: 15, reward: 66 },
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n), { g } = K;
    panel(K, b, c, 22, r.p, .045);
    K.softText(g, K.floorName(k), b.rx, b.my - 20, 38,
      n.current ? K.PINK : c, .88 * r.s);
    line(K, b.x0 + 15, b.y1 - 9, b.x1 - 15, b.y1 - 9,
      c, .5, 3.5, r.p);
    drawPair(K, n, k, r, {alpha: 1});
    if (n.solved) {
      const im = K.coin(n.medal);
      if (im) { g.save(); g.globalAlpha = r.s;
        g.drawImage(im, b.rx - 12, b.my + 7, 24, 24); g.restore(); }
      K.softText(g, `best ${n.best}`, b.rx, b.my + 44, 12,
        [.65, .76, .85], r.s);
    } else K.dot(g, b.rx, b.my + 26, 5, .75 * r.s,
      n.current ? K.PINK : K.CYAN);
  },
});
run(look, { n: 13, name: 'Neon address' });
