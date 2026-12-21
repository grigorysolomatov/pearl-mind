// Lift look 'twin' (liftlook 08 Twin tones, his pick 12-21): every vault
// is outlined by a gradient tube that runs from the level's dark colour
// to its light colour (the two tones of its balls), on a deep tinted
// card. Shaft and car in pink and cyan.
import LOOK00 from './lift-look-old.js?v=neon23';
import { drawPair, reward, roomFill, softFrontier, softChrome, pillHud,
  shopStop, rails, capsuleCar, WHITE } from './liftparts.js?v=neon23';
import { pairStyle, gradRing } from './liftsoft.js?v=neon23';

const R = 20;
const tint = (rgb) => [[0, `rgba(${rgb.map((v) => Math.round(v * 34)).join()},.9)`],
  [1, 'rgba(2,1,4,.92)']];
const look = { ...LOOK00,
  pair: pairStyle('t08', { radius: .18, bg: 'rgba(0,0,0,.8)' }),
  room(K, n, k, r) {
    const b = K.box(k), here = K.hereOf(k);
    roomFill(K, k, R, tint(n.pal.dark), r.p, n.pal.key);
    const c0 = n.current ? K.PINK : n.pal.dark, c1 = n.current ? K.CYAN
      : n.pal.light;
    gradRing(K.g, b.x0, b.y0, b.wd, b.ht, R, c0, c1, 3, .5, r.p * (here ? 1 : .8), 5);
    gradRing(K.g, b.x0, b.y0, b.wd, b.ht, R, c0, c1, 1.4, .95, r.p *
      (n.current ? .9 + K.pulse(900, .1) : here ? .85 : .6));
    drawPair(K, n, k, r);
    reward(K, n, k, r, { labRgb: WHITE });
  },
  shop(K) {
    const b = K.box(K.LO);
    roomFill(K, K.LO, R, tint([1, .7, .2]), 1, 'shop');
    gradRing(K.g, b.x0, b.y0, b.wd, b.ht, R, K.PINK, K.AMBER, 3, .5, .9, 5);
    gradRing(K.g, b.x0, b.y0, b.wd, b.ht, R, K.PINK, K.AMBER, 1.4, .95, .85);
    shopStop(K);
  },
  shaft(K, fr) {
    rails(K, fr, { a: .24, wd: 1.2, ds: 2, da: .45 });
    const { g } = K, y0 = K.yOf(K.LO) - K.FH * .5;
    const gr = g.createLinearGradient(K.sx0, 0, K.sx1, 0);
    gr.addColorStop(0, 'rgba(255,80,220,.05)'); gr.addColorStop(1, 'rgba(90,230,255,.05)');
    g.fillStyle = gr; g.fillRect(K.sx0, y0, K.SW, fr - y0);
  },
  car(K) { capsuleCar(K, { w: 36, h: 58, r: 14, doorRgb: K.CYAN }); },
  frontier(K, fr) { softFrontier(K, fr, 220); },
  chrome(K) { softChrome(K); },
  hud(K) { pillHud(K, { rgb: K.CYAN, a: .4 }); },
};
export default look;
