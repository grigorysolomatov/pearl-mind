// 19 Pocket vaults: Compact paired previews under a tidy floor-and-medal heading.
import { run } from './lib/harness.js';
import { base, panel, color, line } from './lib/partsB.js';
import { drawPair, shopStop } from './lib/parts.js';

const look = base('b19', {
  geom: { FH: 134, inset: 10, reward: 24, pairMax: 74 },
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n), {g} = K;
    panel(K, b, n.pal.dark, 20, r.p, .10);
    K.softText(g, K.floorName(k), b.x0 + 18, b.y0 + 17,
      16, n.current ? K.PINK : [.8,.9,1], r.s, 'left');
    if (n.solved) {
      const im = K.coin(n.medal);
      if (im) {g.save(); g.globalAlpha = r.s;
        g.drawImage(im, b.x1 - 84, b.y0 + 6, 21, 21); g.restore();}
      K.softText(g, `best ${n.best}`, b.x1 - 16, b.y0 + 17,
        12, [.7,.8,.9], r.s, 'right');
    } else K.dot(g, b.x1 - 22, b.y0 + 17, 3, r.s,
      n.current ? K.PINK : K.CYAN);
    drawPair(K, n, k, r, {cx: (b.x0+b.x1)/2, dy: 14, alpha: 1});
    line(K, b.x0 + 12, b.y0 + 12, b.x0 + 12, b.y1 - 12,
      c, .48, 2.6, r.p);
  },
  shop(K) {
    panel(K, K.box(K.LO), K.AMBER, 20);
    shopStop(K, {fs: 22});
  },
});
run(look, { n: 19, name: 'Pocket vaults' });
