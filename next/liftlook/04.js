// 04 Arches: each vault is a tall rounded arch (a lift lobby doorway)
// drawn as one soft tube; the floor name sits in the keystone, the
// reward column below it. Shaft rails end in rounded caps.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, softFrontier, softChrome, pillHud, shopStop, rails,
  capsuleCar, WHITE, MUTE, SOFTTXT } from './lib/parts.js';
import { pairStyle, slab } from './lib/soft.js';

// arch outline: a shallow elliptical vault on top (rise RISE), straight
// sides, rounded feet, doorway gap on the shaft side
const RISE = 22;
function archPts(x0, y0, x1, y1, rise = RISE, rb = 12, gap = 0) {
  const pts = [], my = (y0 + y1) / 2, n = 40, cx = (x0 + x1) / 2;
  const hw = (x1 - x0) / 2, ys = y0 + rise;
  if (gap) pts.push([x0, my - gap / 2]);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + i / n * Math.PI;
    pts.push([cx + hw * Math.cos(a), ys + rise * Math.sin(a)]);
  }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2;
    pts.push([x1 - rb + rb * Math.cos(a), y1 - rb + rb * Math.sin(a)]); }
  for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + i / 6 * Math.PI / 2;
    pts.push([x0 + rb + rb * Math.cos(a), y1 - rb + rb * Math.sin(a)]); }
  pts.push(gap ? [x0, my + gap / 2] : pts[0]);
  return pts;
}
function body(K, k, col, a, u, wd, fill = .82) {
  const b = K.box(k), { g } = K;
  slab(g, b.x0 + 4, b.y0 + RISE * .6, b.wd - 8, b.ht - RISE * .6, 16,
    [0, 0, 0], fill, 10, u);
  const pts = archPts(b.x0, b.y0, b.x1, b.y1, RISE, 12, 28);
  K.tube(g, pts, col, a, u, wd, { halo: 4.2, ha: .07, heart: .3 });
}
const look = { ...LOOK00,
  geom: { inset: 8, reward: 62 },
  pair: pairStyle('a04', { radius: .2, bg: '#030206' }),
  room(K, n, k, r) {
    const b = K.box(k), here = K.hereOf(k);
    const col = n.current ? K.PINK : n.pal.light;
    body(K, k, col, n.current ? .78 + K.pulse(900, .1) : here ? .55 : .38,
      r.p, n.current ? 1.9 : 1.4);
    drawPair(K, n, k, r, { dy: 9 });
    const rx = b.rx, my = b.my + 4;
    K.neonText(K.g, K.floorName(k), (b.x0 + b.x1) / 2, b.y0 + 13, 15,
      n.current ? K.PINK : WHITE, r.s * .95, 'center', SOFTTXT);
    if (n.solved) {
      const im = K.coin(n.medal);
      if (im) { K.g.save(); K.g.globalAlpha = r.s;
        K.g.drawImage(im, rx - 15, my - 19, 30, 30); K.g.restore(); }
      K.softText(K.g, `best ${n.best}`, rx, my + 22, 12.5, MUTE, .9 * r.s);
    } else {
      K.tube(K.g, K.circle(rx, my + 4, 8, 36), n.current ? K.PINK : K.CYAN,
        (n.current ? .75 + K.pulse(900, .15) : .3) * r.s, 1, 1.3, { halo: 3 });
    }
  },
  shop(K) {
    body(K, K.LO, K.AMBER, .62, 1, 1.6);
    shopStop(K, { fs: 25 });
  },
  shaft(K, fr) {
    rails(K, fr, { a: .26, wd: 1.3, ds: 2.2, da: .5, round: 20 });
    const y0 = K.yOf(K.LO) - K.FH * .5 + 20;
    K.tube(K.g, archPts(K.sx0, y0 - 26, K.sx1, y0 + 30, 22, 0).slice(0, 41),
      K.CYAN, .26, 1, 1.3, { halo: 4, ha: .07, heart: .25 });
  },
  car(K) { capsuleCar(K, { w: 34, h: 58, r: 17 }); },
  frontier(K, fr) { softFrontier(K, fr, 230); },
  chrome(K) { softChrome(K); },
  hud(K) { pillHud(K); },
};
run(look, { n: 4, name: 'Arches' });
