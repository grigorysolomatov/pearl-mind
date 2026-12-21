// 05 Open line: almost no boxes. Each floor is a single soft neon line
// that leaves the shaft, curves gently under the vault and fades out at
// the right; the vault itself is just a dark soft region. Very airy.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, roomSlab, softFrontier, softChrome, pillHud,
  shopStop, capsuleCar, WHITE } from './lib/parts.js';
import { pairStyle } from './lib/soft.js';

function sill(K, k, col, a, u, wd) {
  const b = K.box(k), cx = (K.sx0 + K.sx1) / 2, y = b.y1 + 4, r = 14;
  const pts = [[cx, K.yOf(k)]];
  for (let i = 0; i <= 8; i++) {           // quarter turn down-right
    const t = i / 8 * Math.PI / 2;
    pts.push([cx + r - r * Math.cos(t), K.yOf(k) + (y - K.yOf(k)) * Math.sin(t)]);
  }
  pts.push([b.x1 - 40, y]);
  K.tube(K.g, pts, col, a, u, wd, { halo: 4.5, ha: .07, heart: .3 });
  // the last stretch fades out softly
  for (let i = 0; i < 6; i++) {
    K.tube(K.g, [[b.x1 - 40 + i * 6, y], [b.x1 - 34 + i * 6, y]], col,
      a * (1 - (i + 1) / 7), u, wd, { halo: 4.5, ha: .07, heart: .2 });
  }
}
const look = { ...LOOK00,
  geom: { inset: 16 },
  pair: pairStyle('o05', { radius: .2, bg: '#020104' }),
  backdrop(K) { K.g.fillStyle = 'rgba(0,0,0,.4)'; K.g.fillRect(0, 0, K.w, K.h); },
  room(K, n, k, r) {
    const here = K.hereOf(k);
    roomSlab(K, k, .72, 26, 16, [0, 0, 0], r.p);
    sill(K, k, n.current ? K.PINK : n.pal.light, n.current ? .8 + K.pulse(900, .1)
      : here ? .6 : .38, r.p, n.current ? 2 : 1.5);
    drawPair(K, n, k, r);
    reward(K, n, k, r, { labRgb: WHITE });
  },
  shop(K) {
    roomSlab(K, K.LO, .72, 26, 16);
    sill(K, K.LO, K.AMBER, .65, 1, 1.7);
    shopStop(K);
  },
  shaft(K, fr) {
    const cx = (K.sx0 + K.sx1) / 2, y0 = K.yOf(K.LO) - K.FH * .45;
    K.tube(K.g, [[cx, y0], [cx, fr]], K.CYAN, .22, 1, 1.4,
      { halo: 5, ha: .06, heart: .2 });
  },
  car(K) { capsuleCar(K, { w: 32, h: 54, trail: false, glowA: .26 }); },
  frontier(K, fr) { softFrontier(K, fr, 240); },
  chrome(K) { softChrome(K, .82, .88); },
  hud(K) { pillHud(K, { a: .28 }); },
};
run(look, { n: 5, name: 'Open line' });
