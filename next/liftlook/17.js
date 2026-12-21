// 17 Light inlay: Rounded neon inlays on the vault ends echo the game’s flat discs.
import { run } from './lib/harness.js';
import { base, panel, content, color, line } from './lib/partsB.js';

const look = base('b17', {
  room(K, n, k, r) {
    const b = K.box(k), c = color(K, n);
    panel(K, b, n.pal.dark, 29, r.p, .12);
    for (const sd of [-1, 1]) {
      const x = sd < 0 ? b.x0 + 7 : b.x1 - 7;
      for (let j = -2; j <= 2; j++) {
        const cc = j % 2 ? n.pal.dark : c;
        const yy = b.my + j * 15;
        line(K, x, yy - 3, x, yy + 3, cc,
          (j === 0 ? .85 : .45) * r.p, 4.4);
      }
    }
    content(K, n, k, r);
  },
});
run(look, { n: 17, name: 'Light inlay' });
