// 11 Tide pools: Sculpted wave edges and submerged light; vaults feel like still pools.
import { run } from './lib/harness.js';
import { base, panel, content, color, tube } from './lib/partsB.js';

const look = base('b11', {
  geom: { FH: 158, inset: 17, reward: 62 },
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n), { g } = K;
    panel(K, b, c, 32, r.p, .08);
    const wave = (y, sign) => Array.from({length: 41}, (_, i) => {
      const u = i / 40;
      return [b.x0 + 22 + (b.wd - 44) * u,
        y + sign * 7 * Math.sin(u * Math.PI * 2)];
    });
    tube(K, wave(b.y0 + 10, 1), c, .55, 3, r.p);
    tube(K, wave(b.y1 - 10, -1), c, .23, 2, r.p);
    K.glow(g, b.x0 + 18, b.my, 54, c, .12 * r.p, .45, 1);
    content(K, n, k, r);
  },
});
run(look, { n: 11, name: 'Tide pools' });
