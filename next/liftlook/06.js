// 06 Lantern: warm light. Each vault is lit from a small amber lamp at
// its top edge (a soft cone, cached); the car is a lantern that warms
// the floor it reaches. Pink stays the 'you are here' accent.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, roomSlab, roomRing, softFrontier, softChrome,
  pillHud, shopStop, rails } from './lib/parts.js';
import { pairStyle, slab } from './lib/soft.js';

const WARM = [1, .78, .48], CREAM = [1, .93, .8];
const look = { ...LOOK00,
  pair: pairStyle('l06', { radius: .2, bg: '#040203', arrowRgb: CREAM }),
  backdrop(K) { K.g.fillStyle = 'rgba(6,2,0,.5)'; K.g.fillRect(0, 0, K.w, K.h); },
  room(K, n, k, r) {
    const b = K.box(k), here = K.hereOf(k), near = K.near(k);
    roomSlab(K, k, .86, 22, 10, [.03, .015, .01], r.p);
    K.glow(K.g, b.x0 + b.wd * .42, b.y0 + 4, b.wd * .55, WARM,
      (.1 + .14 * near) * r.p, 1, .55);
    roomRing(K, k, 22, n.current ? K.PINK : WARM, n.current ? .7 + K.pulse(900, .1)
      : .24 + .2 * near, r.p, n.current ? 1.7 : 1.2,
      { halo: 4, ha: .06, heart: .2 }, 28);
    // the lamp: a short warm tube on the top edge
    K.tube(K.g, [[b.x0 + b.wd * .42 - 14, b.y0], [b.x0 + b.wd * .42 + 14, b.y0]],
      WARM, (.5 + .4 * near) * r.p, 1, 2.2);
    drawPair(K, n, k, r);
    reward(K, n, k, r, { labRgb: CREAM, bestRgb: [.85, .72, .6] });
  },
  shop(K) {
    const b = K.box(K.LO);
    roomSlab(K, K.LO, .86, 22, 10, [.03, .015, .01]);
    K.glow(K.g, b.x0 + b.wd * .42, b.y0 + 4, b.wd * .6, WARM, .22, 1, .6);
    roomRing(K, K.LO, 22, WARM, .55, 1, 1.4, { halo: 4, ha: .07 }, 28);
    shopStop(K, { titleRgb: K.PINK });
  },
  shaft(K, fr) {
    rails(K, fr, { rgb: WARM, a: .2, wd: 1.2, ds: 2, da: .45, drgb: WARM });
  },
  car(K) {
    const { g } = K, cx = (K.sx0 + K.sx1) / 2, cy = K.yOf(K.pos);
    const w = 34, h = 54;
    K.glow(g, cx + 30, cy, 90, WARM, .14, 1.2, .7);
    K.glow(g, cx, cy, 42, WARM, .3);
    slab(g, cx - w / 2, cy - h / 2, w, h, 14, [.05, .025, .01], .96, 3);
    K.glow(g, cx, cy, 16 + 8 * K.doorU, CREAM, .35 + .45 * K.doorU, 1, 1.4);
    K.tube(g, K.roundPts(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 14, 0, 8),
      WARM, .9, 1, 2);
    K.tube(g, [[cx - 6, cy - h / 2 - 5], [cx + 6, cy - h / 2 - 5]], WARM, .7, 1, 1.6);
  },
  frontier(K, fr) { softFrontier(K, fr, 230); },
  chrome(K) { softChrome(K, .86, .9, '4,2,0'); },
  hud(K) { pillHud(K, { rgb: WARM, txt: CREAM, arrowRgb: WARM }); },
};
run(look, { n: 6, name: 'Lantern' });
