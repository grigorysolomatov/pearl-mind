// Shared quiet chrome for the second set. All blurred surfaces are
// cached sprites; room geometry and input remain the real lift's.
import LOOK00 from './look00.js';
import { drawPair, reward, rails, capsuleCar, softFrontier,
  pillHud, shopStop, WHITE } from './parts.js';
import { pairStyle, slab, fillCard } from './soft.js';

export const QUIET = { halo: 3.5, ha: .055, ma: .13, heart: .2 };
export const color = (K, n) => n.current ? K.PINK
  : K.mix(n.pal.light, [.65, .9, 1], .25);

export function panel(K, b, rgb, r = 26, a = 1, strength = .10) {
  slab(K.g, b.x0, b.y0 + 7, b.wd, b.ht, r, [0, 0, 0], .8, 10, a);
  fillCard(K.g, b.x0, b.y0, b.wd, b.ht, r,
    [[0, K.css(rgb.map(v => v * strength + .025), .97)],
      [1, 'rgba(3,5,12,.98)']], a);
}
export function content(K, n, k, r, opt = {}) {
  drawPair(K, n, k, r, { alpha: .96, ...opt });
  reward(K, n, k, r, { labRgb: WHITE, fs: 20, fsOpen: 24,
    up: 31, down: 30, coin: 28, bs: 12, ...opt.reward });
}
export function tube(K, pts, rgb, alpha = .6, width = 2.2, u = 1) {
  K.tube(K.g, pts, rgb, alpha, u, width, QUIET);
}
export function line(K, x0, y0, x1, y1, rgb, a, w = 2, u = 1) {
  tube(K, [[x0, y0], [x1, y1]], rgb, a, w, u);
}
export function base(key, extra = {}) {
  return { ...LOOK00,
    geom: { inset: 16, reward: 62 },
    pair: pairStyle(key, { radius: .23, bg: '#010207',
      gap: 8, aw: 22, lw: 2, hd: 5 }),
    backdrop(K) {
      K.g.fillStyle = 'rgba(1,3,10,.72)';
      K.g.fillRect(0, 0, K.w, K.h);
    },
    shaft(K, fr) {
      rails(K, fr, { a: .17, wd: 2, ds: 2, da: .32, inset: 3 });
    },
    car(K) {
      capsuleCar(K, { w: 32, h: 56, r: 15, wd: 2.4,
        glowA: .13, trail: false, opt: QUIET });
    },
    shop(K) {
      const b = K.box(K.LO);
      panel(K, b, K.AMBER, 26);
      line(K, b.x0 + 24, b.y0 + 5, b.x1 - 24, b.y0 + 5,
        K.AMBER, .5, 2.6);
      shopStop(K, { fs: 24, sub: 'gadgets for the next vault' });
    },
    frontier(K, fr) { softFrontier(K, fr, 170, 1); },
    chrome(K) {
      // Keep scrolling previews out of the title and Back's reading area.
      const top = K.top() - 56;
      const s = K.cache(`bchrome${K.w}x${K.h}`, K.w, K.h, g => {
        const gr = g.createLinearGradient(0, 0, 0, K.h);
        for (const [y, a] of [[0, 1], [top, 1], [top + 54, 0],
          [K.h - 180, 0], [K.h - 84, 1], [K.h, 1]]) {
          gr.addColorStop(y / K.h, `rgba(1,3,10,${a})`);
        }
        g.fillStyle = gr; g.fillRect(0, 0, K.w, K.h);
      });
      K.g.drawImage(s.cv, 0, 0, K.w, K.h);
    },
    hud(K) { pillHud(K, { a: .22, fs: 17, h: 28, w: 44, dy: 48 }); },
    idleFps: 0,
    ...extra,
  };
}
