// 10 Quiet gallery: museum calm. Generous spacing (taller floors), no
// frames; each vault is a dark rounded plinth with the pair floating on
// it, the floor name small above, the medal beside. One thin pink line
// marks the current vault.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, roomSlab, softFrontier, softChrome, pillHud, shopStop,
  rails, capsuleCar, MUTE, WHITE, SOFTTXT } from './lib/parts.js';
import { pairStyle } from './lib/soft.js';

const look = { ...LOOK00,
  geom: { FH: 170, inset: 18, reward: 58 },
  pair: pairStyle('q10', { radius: .16, bg: '#000', gap: 11, aw: 18,
    arrowRgb: [.7, .8, .88], lw: 1.8, hd: 5 }),
  backdrop(K) { K.g.fillStyle = 'rgba(0,0,0,.5)'; K.g.fillRect(0, 0, K.w, K.h); },
  room(K, n, k, r) {
    const b = K.box(k), { g } = K;
    roomSlab(K, k, .9, 18, 10, [.02, .015, .03], r.p);
    drawPair(K, n, k, r, { dy: 8 });
    K.softText(g, K.floorName(k), b.x0 + 18, b.y0 + 14, 14,
      n.current ? K.PINK : MUTE, r.s, 'left');
    K.softText(g, n.lv.name || '', b.x0 + 48, b.y0 + 14, 13, [.5, .6, .68],
      .75 * r.s, 'left');
    if (n.current) {
      K.tube(g, [[b.x0 + 18, b.y1 - 8], [b.x1 - 18, b.y1 - 8]], K.PINK,
        .75 + K.pulse(900, .12), r.p, 1.4, { halo: 4, ha: .07, heart: .3 });
    }
    const rx = b.rx, my = b.my + 8;
    if (n.solved) {
      const im = K.coin(n.medal);
      if (im) { g.save(); g.globalAlpha = r.s;
        g.drawImage(im, rx - 15, my - 22, 30, 30); g.restore(); }
      K.softText(g, String(n.best), rx, my + 20, 15, WHITE, .85 * r.s);
    } else {
      K.dot(g, rx, my, 4.6, (n.current ? .8 + K.pulse(900, .15) : .35) * r.s,
        n.current ? K.PINK : K.CYAN);
    }
  },
  shop(K) {
    roomSlab(K, K.LO, .9, 18, 10, [.02, .015, .03]);
    const b = K.box(K.LO);
    K.tube(K.g, [[b.x0 + 18, b.y1 - 8], [b.x1 - 18, b.y1 - 8]], K.AMBER, .5,
      1, 1.2, { halo: 4, ha: .07 });
    shopStop(K, { fs: 24, text: SOFTTXT });
  },
  shaft(K, fr) { rails(K, fr, { a: .14, wd: 1, ds: 1.8, da: .35, inset: 6 }); },
  car(K) { capsuleCar(K, { w: 28, h: 50, r: 9, wd: 1.8, glowA: .18,
    trailSp: 12 }); },
  frontier(K, fr) { softFrontier(K, fr, 260); },
  chrome(K) { softChrome(K, .9, .92); },
  hud(K) { pillHud(K, { a: .22, fs: 16, w: 40, h: 26 }); },
};
run(look, { n: 10, name: 'Quiet gallery' });
