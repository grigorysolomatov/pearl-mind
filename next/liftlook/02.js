// 02 Velvet: no outlines at all. Vaults are soft dark pools with
// blurred edges; the level's own colour breathes as a faint underglow
// below each pool; the current vault carries a pink one.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, roomSlab, rails, capsuleCar, softFrontier,
  softChrome, pillHud, shopStop, WHITE } from './lib/parts.js';
import { pairStyle } from './lib/soft.js';

const look = { ...LOOK00,
  geom: { inset: 10 },
  pair: pairStyle('v02', { radius: .24, bg: '#050308' }),
  backdrop(K) { K.g.fillStyle = 'rgba(0,0,0,.55)'; K.g.fillRect(0, 0, K.w, K.h); },
  room(K, n, k, r) {
    const b = K.box(k), here = K.hereOf(k);
    const tint = n.current ? K.PINK : n.pal.light;
    K.glow(K.g, b.x0 + b.wd * .5, b.y1 - 2, b.wd * .62, tint,
      (n.current ? .34 : here ? .24 : .16) * r.p, 1, .3);
    roomSlab(K, k, .93, 30, 9, [.045, .025, .075], r.p);
    K.glow(K.g, b.x0 + b.wd * .3, b.y0 + 10, b.wd * .4, [.7, .6, 1],
      .05 * r.p, 1, .25);
    drawPair(K, n, k, r);
    reward(K, n, k, r, { labRgb: WHITE });
  },
  shop(K) {
    const b = K.box(K.LO);
    K.glow(K.g, b.x0 + b.wd * .45, b.y1 - 6, b.wd * .55, K.AMBER, .16, 1, .24);
    roomSlab(K, K.LO, .93, 30, 9, [.045, .025, .075]);
    shopStop(K);
  },
  shaft(K, fr) {
    const { g } = K, cx = (K.sx0 + K.sx1) / 2, y0 = K.yOf(K.LO) - K.FH * .5;
    const gr = g.createLinearGradient(0, y0, 0, fr);
    gr.addColorStop(0, 'rgba(90,230,255,.0)'); gr.addColorStop(.08, 'rgba(90,230,255,.07)');
    gr.addColorStop(1, 'rgba(90,230,255,.05)');
    g.fillStyle = gr; K.rr(g, K.sx0 + 4, y0, K.SW - 8, fr - y0, 22); g.fill();
    for (let k = K.LO; k <= K.TOP; k++) {
      const y = K.yOf(k); if (y > fr) continue;
      K.dot(g, cx, y, 2.2, .25 + .5 * K.near(k));
    }
  },
  car(K) { capsuleCar(K, { w: 36, h: 56, glowA: .28, trail: false }); },
  frontier(K, fr) { softFrontier(K, fr, 260); },
  chrome(K) { softChrome(K, .85, .9); },
  hud(K) { pillHud(K, { a: .3 }); },
};
run(look, { n: 2, name: 'Velvet' });
