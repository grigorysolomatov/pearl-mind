// 09 Bubble shaft: the shaft is a wide soft glass tube (rounded ends,
// gentle inner light) and the car a glowing bead that floats in it.
// Vaults are capsule-ended, outlined in a fine cyan-white tube.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, roomSlab, roomRing, softFrontier, softChrome,
  pillHud, shopStop, WHITE } from './lib/parts.js';
import { pairStyle, fillCard, slab } from './lib/soft.js';

const R = 34, ICE = [.8, .95, 1];
const look = { ...LOOK00,
  geom: { inset: 12 },
  pair: pairStyle('b09', { radius: .26, bg: '#020205' }),
  room(K, n, k, r) {
    const here = K.hereOf(k);
    roomSlab(K, k, .84, R, 10, [0, 0, 0], r.p);
    roomRing(K, k, R, n.current ? K.PINK : ICE, n.current ? .72 + K.pulse(900, .1)
      : here ? .45 : .22, r.p, n.current ? 1.8 : 1.1,
      { halo: 4, ha: .06, heart: .2 }, 0);
    if (!n.current) {
      const b = K.box(k);       // level colour as a soft dot by the doorway
      K.dot(K.g, b.x0 + 12, b.my, 2.6, .6 * r.s, n.pal.light);
    }
    drawPair(K, n, k, r, { cx: K.box(k).px + 4 });
    reward(K, n, k, r, { labRgb: WHITE });
  },
  shop(K) {
    roomSlab(K, K.LO, .84, R, 10);
    roomRing(K, K.LO, R, K.AMBER, .55, 1, 1.4, { halo: 4, ha: .07 }, 0);
    shopStop(K);
  },
  shaft(K, fr) {
    const { g } = K, x = K.sx0 + 6, w = K.SW - 12;
    const y0 = K.yOf(K.LO) - K.FH * .5, h = Math.max(w, fr - y0 + 40);
    fillCard(g, x, y0, w, Math.min(h, 4000), w / 2, [[0, 'rgba(120,220,255,.16)'],
      [.5, 'rgba(120,220,255,.10)'], [1, 'rgba(120,220,255,.05)']], 1, 's9');
    K.tube(g, [[x + 6, y0 + w / 2], [x + 6, fr]], ICE, .18, 1, 1.6,
      { halo: 3, ha: .05, heart: .4 });
    const cap = K.roundPts(x, y0, x + w, y0 + w, w / 2, 0, 12).slice(0, 26);
    K.tube(g, [[x, fr], ...cap, [x + w, fr]], ICE, .34, 1, 1.2,
      { halo: 3.5, ha: .06, heart: .15 });
    for (let k = K.LO; k <= K.TOP; k++) {
      const y = K.yOf(k); if (y > fr) continue;
      K.tube(g, [[x + w - 9, y], [x + w - 3, y]], ICE, .35, 1, 1.2, { halo: 2 });
    }
  },
  car(K) {
    const { g } = K, cx = (K.sx0 + K.sx1) / 2, cy = K.yOf(K.pos);
    const R0 = 15;
    K.glow(g, cx, cy, 46, K.PINK, .3, 1, 1.3);
    slab(g, cx - R0, cy - R0 - 6, 2 * R0, 2 * R0 + 12, R0, [.04, 0, .05], .96, 2);
    if (K.doorU > .02) {
      K.glow(g, cx, cy, 18, [1, .9, .75], K.doorU, 1, 1.6);
      K.dot(g, cx, cy, 3.5 * K.doorU, .9 * K.doorU, [1, .9, .75]);
    }
    K.tube(g, K.roundPts(cx - R0, cy - R0 - 6, cx + R0, cy + R0 + 6, R0, 0, 12),
      K.PINK, .95, 1, 2.2);
    K.dot(g, cx - 5, cy - 11, 1.6, .6, [1, .9, 1]);
  },
  frontier(K, fr) { softFrontier(K, fr, 230); },
  chrome(K) { softChrome(K); },
  hud(K) { pillHud(K, { rgb: ICE, a: .35 }); },
};
run(look, { n: 9, name: 'Bubble shaft' });
