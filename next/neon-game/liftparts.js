// Reusable look parts (each takes K, see lib/lift.js). Versions mix
// these with their own hooks; all options are plain numbers/colours.
import { slab, haloRect, fillCard } from './liftsoft.js?v=neon23';
import { roundPts } from './liftkit.js?v=neon23';

const SOFTTXT = { spread: 1.1, halo: .12, heart: .3 };
export const WHITE = [.88, .96, 1], MUTE = [.62, .76, .84];

// start -> target preview, centred at the box's pair anchor
export function drawPair(K, n, k, r, o = {}) {
  const { g } = K, b = K.box(k), P = K.pair(n);
  const cx = o.cx ?? b.px, s = (o.s0 ?? .9) + (1 - (o.s0 ?? .9)) * r.s;
  const a = r.s * (o.alpha ?? (n.current || K.hereOf(k) ? 1 : .86));
  g.save(); g.globalAlpha = a;
  const dw = P.w * s, dh = P.h * s;
  g.drawImage(P.cv, cx - dw / 2, b.my + (o.dy || 0) - dh / 2, dw, dh);
  g.restore();
}
// reward column: floor name, medal coin, best moves / open marker
export function reward(K, n, k, r, o = {}) {
  const { g } = K, b = K.box(k), rx = o.rx ?? b.rx, my = b.my;
  const lab = n.current ? (o.curRgb || K.PINK) : (o.labRgb || K.AMBER);
  const t = { ...SOFTTXT, ...(o.text || {}) };
  if (n.solved) {
    K.neonText(g, K.floorName(k), rx, my - (o.up ?? 32), o.fs ?? 21, lab,
      r.s * (o.labA ?? .95), 'center', t);
    const im = K.coin(n.medal), cs = o.coin ?? 30;
    if (im) { g.save(); g.globalAlpha = r.s;
      g.drawImage(im, rx - cs / 2, my - cs / 2 + (o.coinDy ?? 1), cs, cs);
      g.restore(); }
    K.softText(g, o.bestFmt ? o.bestFmt(n.best) : `best ${n.best}`, rx,
      my + (o.down ?? 31), o.bs ?? 13, o.bestRgb || MUTE, .9 * r.s);
  } else {
    K.neonText(g, K.floorName(k), rx, my - (o.upOpen ?? 11), o.fsOpen ?? 25,
      lab, r.s, 'center', t);
    if (o.marker) o.marker(K, n, rx, my + 21, r);
    else {
      const p = n.current ? .75 + K.pulse(900, .15) : .3;
      K.tube(g, K.circle(rx, my + 21, o.ringR ?? 9, 40),
        n.current ? (o.curRgb || K.PINK) : K.CYAN, p * r.s, 1, 1.3,
        { halo: 3.5, ha: .08 });
    }
  }
}
// soft dark slab behind a room (blurred once, cached)
export function roomSlab(K, k, a = .78, r = 22, blur = 12, rgb = [0, 0, 0],
  alpha = 1) {
  const b = K.box(k);
  slab(K.g, b.x0, b.y0, b.wd, b.ht, r, rgb, a, blur, alpha);
}
export function roomFill(K, k, r, stops, alpha = 1, key = '') {
  const b = K.box(k); fillCard(K.g, b.x0, b.y0, b.wd, b.ht, r, stops, alpha, key);
}
export function roomHalo(K, k, r, rgb, a, blur = 10, lw = 6, alpha = 1) {
  const b = K.box(k);
  haloRect(K.g, b.x0, b.y0, b.wd, b.ht, r, rgb, a, blur, lw, alpha);
}
// rounded outline with a doorway on the shaft side
export function roomRing(K, k, r, rgb, a, u = 1, wd = 1.6, opt = {}, gap = 30) {
  const b = K.box(k);
  K.tube(K.g, roundPts(b.x0, b.y0, b.x1, b.y1, r, gap, 8), rgb, a, u, wd, opt);
}
// the classic shaft rails + floor dots, softened
export function rails(K, fr, o = {}) {
  const { g, FH } = K, y0 = K.yOf(K.LO) - FH * .5;
  const rgb = o.rgb || K.CYAN, inset = o.inset ?? 0;
  for (const xx of [K.sx0 + inset, K.sx1 - inset]) {
    K.tube(g, [[xx, y0 + (o.round ?? 0)], [xx, fr]], rgb, o.a ?? .3, 1,
      o.wd ?? 1.4, o.opt || { halo: 4, ha: .07, heart: .25 });
  }
  if (o.dots !== false) for (let k = K.LO; k <= K.TOP; k++) {
    const y = K.yOf(k); if (y > fr) continue;
    const near = K.near(k);
    if (o.center) K.dot(g, (K.sx0 + K.sx1) / 2, y, o.ds ?? 2.4,
      (o.da ?? .5) + .4 * near, o.drgb || rgb);
    else { K.dot(g, K.sx0 + inset, y, o.ds ?? 2.4, o.da ?? .6, o.drgb || rgb);
      K.dot(g, K.sx1 - inset, y, o.ds ?? 2.4, o.da ?? .6, o.drgb || rgb); }
  }
}
// pill-shaped car with a soft light inside, sliding doors as two tubes
export function capsuleCar(K, o = {}) {
  const { g } = K, rgb = o.rgb || K.PINK;
  const cx = (K.sx0 + K.sx1) / 2, cy = K.yOf(K.pos);
  const w = o.w ?? K.SW - 16, h = o.h ?? 60, r = o.r ?? w / 2;
  if (o.trail !== false) for (let y = K.yOf(K.LO) - K.FH * .6;
    y < cy - h / 2 - 4; y += o.trailSp ?? 9) {
    K.dot(g, cx, y, 1.2, .3, o.cable || K.CYAN);
  }
  K.glow(g, cx, cy, h * .95, rgb, o.glowA ?? .22, .9, 1);
  g.save(); g.fillStyle = o.fill || 'rgba(6,2,10,.94)';
  K.rr(g, cx - w / 2, cy - h / 2, w, h, r); g.fill(); g.restore();
  const op = K.doorU * (w / 2 - 6);
  if (K.doorU > .02) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    gr.addColorStop(0, K.css([1, .85, .7], 0));
    gr.addColorStop(.5, K.css([1, .88, .72], .42 * K.doorU));
    gr.addColorStop(1, K.css([1, .85, .7], 0));
    g.fillStyle = gr; g.fillRect(cx - op, cy - h / 2 + 8, 2 * op, h - 16);
    g.restore();
  }
  for (const sd of [-1, 1]) {
    const ix = cx + sd * (op + 1.6);
    K.tube(g, [[ix, cy - h / 2 + 12], [ix, cy + h / 2 - 12]], o.doorRgb || rgb,
      .55, 1, 1.3, { halo: 3, ha: .08 });
  }
  K.tube(g, roundPts(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, r, 0, 10),
    rgb, o.a ?? .95, 1, o.wd ?? 2.2, o.opt || {});
}
// frontier: a long soft fade into darkness
export function softFrontier(K, fr, soft = 220, a = .97) {
  const { g } = K, gr = g.createLinearGradient(0, fr - 30, 0, fr + soft);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(.55, `rgba(0,0,0,${a * .72})`);
  gr.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = gr; g.fillRect(-K.ox - 10, fr - 30, K.w + 20, soft + 30);
  g.fillStyle = `rgba(0,0,0,${a})`;
  g.fillRect(-K.ox - 10, fr + soft - 1, K.w + 20,
    Math.max(0, K.cam + K.h - fr - soft + 2));
}
// screen-space fades under the title and above Back (full width)
export function softChrome(K, topA = .88, botA = .9, rgb = '0,0,0') {
  const { g } = K, t1 = K.top() - 56;
  let gt = g.createLinearGradient(0, 0, 0, t1 + 18);
  gt.addColorStop(0, `rgba(${rgb},${topA})`);
  gt.addColorStop(.6, `rgba(${rgb},${topA * .6})`);
  gt.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gt; g.fillRect(0, 0, K.w, t1 + 18);
  const b0 = K.h - 170;
  gt = g.createLinearGradient(0, b0, 0, K.h);
  gt.addColorStop(0, `rgba(${rgb},0)`); gt.addColorStop(.55, `rgba(${rgb},${botA * .75})`);
  gt.addColorStop(1, `rgba(${rgb},${botA})`);
  g.fillStyle = gt; g.fillRect(0, b0, K.w, K.h - b0);
}
// floor readout: a small rounded pill above the shaft
export function pillHud(K, o = {}) {
  const { g } = K, k = Math.round(K.pos), cx = (K.sx0 + K.sx1) / 2;
  const y = K.top() - (o.dy ?? 36), w = o.w ?? 46, h = o.h ?? 30;
  slab(g, cx - w / 2, y - h / 2, w, h, h / 2, [0, 0, 0], .8, 6);
  K.tube(g, roundPts(cx - w / 2, y - h / 2, cx + w / 2, y + h / 2, h / 2, 0, 10),
    o.rgb || K.AMBER, o.a ?? .45, 1, 1.2, { halo: 3, ha: .06, heart: .2 });
  K.neonText(g, K.floorName(k), cx, y + 1, o.fs ?? 18, o.txt || K.AMBER, 1,
    'center', SOFTTXT);
  if (K.anim && K.phase === 'ride') {
    const up = K.anim.to < K.anim.from, d = up ? -1 : 1;
    const ay = y + d * (h / 2 + 9);
    K.tube(g, [[cx - 5, ay - 2.5 * d], [cx, ay + 2.5 * d], [cx + 5, ay - 2.5 * d]],
      o.arrowRgb || K.CYAN, .85, 1, 1.6, { halo: 3, ha: .08 });
  }
}
// shop stop: same hooks for every look, styled by options
export function shopStop(K, o = {}) {
  const { g } = K, b = K.box(K.LO), here = K.hereOf(K.LO);
  o.under?.(K, b, here);
  const tx = b.px;
  K.neonText(g, K.shopName.toUpperCase(), tx, b.my - 10, o.fs ?? 27,
    o.titleRgb || K.PINK, 1, 'center', { ...SOFTTXT, ...(o.text || {}) });
  K.softText(g, o.sub ?? 'gadgets for the next vault', tx, b.my + 22,
    13, MUTE, .9);
  const im = K.coin('gold'), rx = b.rx;
  if (im) g.drawImage(im, rx - 14, b.my - 32, 28, 28);
  K.neonText(g, String(K.wallet()), rx, b.my + 16, 17, K.AMBER, .95, 'center',
    SOFTTXT);
}
export { SOFTTXT };
