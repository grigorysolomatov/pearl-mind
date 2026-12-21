// 03 Pearl string: the shaft is a single strand of small neon pearls,
// the car a large glowing pearl ring threaded on it; vaults are softly
// rounded with a fine tube in the level's colour.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, roomSlab, roomRing, softFrontier, softChrome,
  shopStop, WHITE, SOFTTXT } from './lib/parts.js';
import { pairStyle, beads, slab } from './lib/soft.js';

const R = 24;
const look = { ...LOOK00,
  pair: pairStyle('p03', { radius: .5 * .36, bg: '#020104' }),
  room(K, n, k, r) {
    const b = K.box(k), here = K.hereOf(k);
    roomSlab(K, k, .8, R, 10, [0, 0, 0], r.p);
    const col = n.current ? K.PINK : n.pal.light;
    roomRing(K, k, R, col, (n.current ? .75 + K.pulse(900, .12) : here ? .55
      : .36), r.p, n.current ? 1.8 : 1.3, { halo: 4, ha: .07, heart: .3 }, 26);
    // a short thread from the strand to the doorway
    K.tube(K.g, [[(K.sx0 + K.sx1) / 2 + 8, b.my], [b.x0 - 4, b.my]], col,
      .3 * r.p, 1, 1, { halo: 3, ha: .05, heart: 0 });
    drawPair(K, n, k, r);
    reward(K, n, k, r, { labRgb: WHITE });
  },
  shop(K) {
    roomSlab(K, K.LO, .8, R, 10);
    roomRing(K, K.LO, R, K.AMBER, .6, 1, 1.5, { halo: 4, ha: .07 }, 26);
    shopStop(K);
  },
  shaft(K, fr) {
    const cx = (K.sx0 + K.sx1) / 2, y0 = K.yOf(K.LO) - K.FH * .45;
    beads(K, [[cx, y0], [cx, fr]], 11, 1.3, .38, K.CYAN);
    for (let k = K.LO; k <= K.TOP; k++) {
      const y = K.yOf(k); if (y > fr) continue;
      K.dot(K.g, cx, y, 3.6, .55 + .4 * K.near(k), k === K.LO ? K.AMBER : K.CYAN);
    }
  },
  car(K) {
    const { g } = K, cx = (K.sx0 + K.sx1) / 2, cy = K.yOf(K.pos);
    const R0 = 21 + 2 * K.doorU;
    K.glow(g, cx, cy, 44, K.PINK, .3);
    slab(g, cx - R0, cy - R0, 2 * R0, 2 * R0, R0, [.02, 0, .03], .95, 3);
    if (K.doorU > .02) {
      K.glow(g, cx, cy, R0 * 1.4, [1, .88, .72], K.doorU);
      K.dot(g, cx, cy, 4 * K.doorU, .9 * K.doorU, [1, .9, .75]);
    }
    K.tube(g, K.circle(cx, cy, R0, 48), K.PINK, .95, 1, 2.4);
    K.tube(g, K.circle(cx, cy, R0 - 6, 40), K.PINK, .25 + .2 * (1 - K.doorU), 1,
      1, { halo: 0, heart: 0 });
  },
  frontier(K, fr) { softFrontier(K, fr, 220); },
  chrome(K) { softChrome(K, .86, .9); },
  hud(K) {
    const { g } = K, cx = (K.sx0 + K.sx1) / 2, y = K.top() - 38;
    K.dot(g, cx, y, 7.5, .45, K.AMBER);
    K.neonText(g, K.floorName(Math.round(K.pos)), cx, y + 1, 16, [1, .95, .85],
      1, 'center', SOFTTXT);
  },
};
run(look, { n: 3, name: 'Pearl string' });
