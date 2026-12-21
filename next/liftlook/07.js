// 07 Halo cards: dark rounded cards that carry their light as a soft
// blurred halo around them (cached), not as a hard line. The current
// card glows pink, the one the car stands at glows in its own colour.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, roomFill, roomHalo, softFrontier, softChrome,
  pillHud, shopStop, rails, capsuleCar, WHITE } from './lib/parts.js';
import { pairStyle } from './lib/soft.js';

const R = 24;
const FILL = [[0, 'rgba(18,12,26,.94)'], [1, 'rgba(6,4,10,.94)']];
const look = { ...LOOK00,
  geom: { inset: 14 },
  pair: pairStyle('h07', { radius: .2, bg: '#000' }),
  room(K, n, k, r) {
    const here = K.hereOf(k), near = K.near(k);
    const col = n.current ? K.PINK : n.pal.light;
    roomHalo(K, k, R, col, .9, 9, 5, (n.current ? .5 + K.pulse(900, .08)
      : .12 + .28 * near) * r.p);
    roomFill(K, k, R, FILL, r.p);
    // fine inner rim in the light's colour, very faint
    K.tube(K.g, K.roundPts(...Object.values(K.box(k)).slice(0, 4), R, 0, 8),
      col, (n.current ? .38 : .14 + .2 * near) * r.p, 1, 1,
      { halo: 0, mid: 0, heart: 0 });
    drawPair(K, n, k, r, { alpha: here || n.current ? 1 : .9 });
    reward(K, n, k, r, { labRgb: WHITE });
  },
  shop(K) {
    roomHalo(K, K.LO, R, K.AMBER, .9, 9, 5, .42);
    roomFill(K, K.LO, R, FILL);
    shopStop(K);
  },
  shaft(K, fr) { rails(K, fr, { a: .2, wd: 1.2, center: true, dots: true,
    ds: 2.2, da: .3 }); },
  car(K) { capsuleCar(K, { w: 36, h: 58, glowA: .3 }); },
  frontier(K, fr) { softFrontier(K, fr, 230); },
  chrome(K) { softChrome(K); },
  hud(K) { pillHud(K, { a: .3 }); },
};
run(look, { n: 7, name: 'Halo cards' });
