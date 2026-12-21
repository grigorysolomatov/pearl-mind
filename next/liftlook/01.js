// 01 Frosted glass: every vault is a pane of the result screen's
// 'Luminous glass' (real backdrop blur on a DOM layer under the canvas),
// with a soft light rim; pill car; quiet rails.
import { run } from './lib/harness.js';
import LOOK00 from './lib/look00.js';
import { drawPair, reward, rails, capsuleCar, softFrontier, softChrome,
  pillHud, shopStop, roomRing, WHITE } from './lib/parts.js';
import { pairStyle, gradRing } from './lib/soft.js';

const R = 26;
const look = { ...LOOK00,
  geom: { inset: 12 },
  pair: pairStyle('g01', { radius: .22, bg: 'rgba(0,0,0,.72)' }),
  under: true,
  backdrop(K) { K.g.fillStyle = 'rgba(0,0,0,.18)'; K.g.fillRect(0, 0, K.w, K.h); },
  room(K, n, k, r) {
    const b = K.box(k), here = K.hereOf(k);
    gradRing(K.g, b.x0, b.y0, b.wd, b.ht, R, [.85, .98, 1],
      n.current ? K.PINK : n.pal.light, 1.1, .55, r.p);
    if (n.current) roomRing(K, k, R, K.PINK, .5 + K.pulse(900, .12), r.p,
      1.4, { halo: 4, ha: .07, heart: .3 }, 0);
    drawPair(K, n, k, r, { alpha: here || n.current ? 1 : .9 });
    reward(K, n, k, r, { labRgb: WHITE, curRgb: K.PINK });
  },
  shop(K) {
    const b = K.box(K.LO);
    gradRing(K.g, b.x0, b.y0, b.wd, b.ht, R, [1, .85, .5], K.PINK, 1.1, .65);
    shopStop(K);
  },
  shaft(K, fr) { rails(K, fr, { a: .22, wd: 1.2, ds: 2, da: .45 }); },
  car(K) { capsuleCar(K, { w: 34, h: 58, r: 17, glowA: .2 }); },
  frontier(K, fr) { softFrontier(K, fr, 230); },
  chrome(K) { softChrome(K, .8, .88); },
  hud(K) { pillHud(K, { rgb: WHITE, txt: K.AMBER }); },
  css: `
.liftunder .uroom { border-radius:${R}px;
  background:radial-gradient(ellipse at 0 0,rgba(120,60,120,.30),transparent 70%),
    linear-gradient(150deg,rgba(40,80,105,.24),rgba(10,24,40,.40));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.16),
    inset 0 0 22px rgba(200,240,255,.06),0 16px 40px rgba(0,0,0,.35);
  -webkit-backdrop-filter:blur(14px) saturate(1.5);
          backdrop-filter:blur(14px) saturate(1.5); }
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))) {
  .liftunder .uroom { background:radial-gradient(ellipse at 0 0,#63365c99,transparent 70%),
    linear-gradient(150deg,#1a3543e0,#0b1827e8); } }
`,
};
run(look, { n: 1, name: 'Frosted glass' });
