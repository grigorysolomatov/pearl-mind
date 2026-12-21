// 12 Moon recess: Cool recessed vaults with a crescent of light at each rounded end.
import { run } from './lib/harness.js';
import { base, panel, content, tube } from './lib/partsB.js';

const look = base('b12', {
  room(K, n, k, r) {
    const b = K.box(k), c = n.current ? K.PINK : [.52, .78, 1];
    panel(K, b, c, 34, r.p, .08);
    for (const sd of [-1, 1]) {
      const cx = sd < 0 ? b.x0 + 34 : b.x1 - 34;
      const a0 = sd < 0 ? Math.PI / 2 : -Math.PI / 2;
      const pts = Array.from({length: 33}, (_, i) => {
        const a = a0 + i / 32 * Math.PI;
        return [cx + 29 * Math.cos(a), b.my + (b.ht/2 - 10)*Math.sin(a)];
      });
      tube(K, pts, c, sd < 0 ? .75 : .24, sd < 0 ? 3 : 2, r.p);
    }
    content(K, n, k, r, {reward: {labRgb: [.7, .84, 1]}});
  },
});
run(look, { n: 12, name: 'Moon recess' });
