// Look 00: the neon game's lift as it is today (lift.js neon22), drawing
// code verbatim. Versions spread this object and replace hooks:
//   export default { ...LOOK00, room(K, n, k, r) { ... } }
import { PAIR0 } from './lift.js';

export const LOOK00 = {
  pair: PAIR0,
  // canvas wash behind everything (screen coordinates)
  backdrop(K) {
    const { g } = K;
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, K.w, K.h);
  },
  // one open vault; r = { p: frame draw-in 0..1, s: contents 0..1 }
  room(K, n, k, r) {
    const { g, PINK, CYAN, AMBER } = K;
    const [x0, y0, x1, y1] = K.roomRect(k), my = (y0 + y1) / 2;
    const here = K.hereOf(k);
    g.save(); g.fillStyle = `rgba(0,0,0,${.84 * Math.max(r.s, r.p * .6)})`;
    K.rr(g, x0, y0, x1 - x0, y1 - y0, 14); g.fill(); g.restore();
    const gap = 34, pts = [[x0, my - gap / 2], [x0, y0 + 12], [x0 + 12, y0],
      [x1 - 12, y0], [x1, y0 + 12], [x1, y1 - 12], [x1 - 12, y1],
      [x0 + 12, y1], [x0, y1 - 12], [x0, my + gap / 2]];
    const pulse = K.pulse();
    const col = n.current ? PINK : n.pal.light;
    const a = n.current ? .85 + pulse : (here ? .7 : .5);
    K.tube(g, pts, col, a, r.p, n.current ? 2.4 : 2);
    K.tube(g, [[K.sx0, y1 + 10], [x1 + 4, y1 + 10]], CYAN, .26 * r.p, 1, 1.5);
    const P = K.pair(n);
    const cx = (x0 + 8 + x1 - 64) / 2, s = .86 + .14 * r.s;
    g.save(); g.globalAlpha = r.s * (n.current || here ? 1 : .86);
    g.drawImage(P.cv, cx - P.w * s / 2, my - P.h * s / 2, P.w * s, P.h * s);
    g.restore();
    const rx = x1 - 34;
    const lab = n.current ? PINK : AMBER;
    if (n.solved) {
      K.neonText(g, K.floorName(k), rx, my - 34, 24, lab, r.s);
      const im = K.coin(n.medal);
      if (im) {
        g.save(); g.globalAlpha = r.s;
        g.drawImage(im, rx - 17, my - 15, 34, 34); g.restore();
      }
      K.neonText(g, `best ${n.best}`, rx, my + 34, 14, [.86, .95, 1], .8 * r.s);
    } else {
      K.neonText(g, K.floorName(k), rx, my - 12, 26, lab, r.s);
      K.tube(g, K.circle(rx, my + 22, 11), n.current ? PINK : CYAN,
        (n.current ? .7 + pulse : .35) * r.s, 1, 1.4);
    }
  },
  // empty lobby (only without level zero; the game uses ground: true)
  ground(K) {
    const { g, CYAN, AMBER, FH } = K;
    const y = K.yOf(0), [x0, , x1] = K.roomRect(0);
    K.tube(g, [[K.sx0, y + FH * .32], [x1, y + FH * .32]], CYAN, .5, 1, 2);
    K.neonText(g, 'G', x1 - 34, y, 28, AMBER, .9);
    K.neonText(g, 'LOBBY', (x0 + x1 - 64) / 2, y, 19, CYAN, .7);
  },
  shop(K) {
    const { g, PINK, AMBER } = K;
    const [x0, y0, x1, y1] = K.roomRect(K.LO), my = (y0 + y1) / 2;
    const here = K.hereOf(K.LO);
    g.save(); g.fillStyle = 'rgba(0,0,0,.84)';
    K.rr(g, x0, y0, x1 - x0, y1 - y0, 14); g.fill(); g.restore();
    const gap = 34, mid = (x0 + x1 - 64) / 2, pk = y0 - 16;
    const pts = [[x0, my - gap / 2], [x0, y0 + 12], [x0 + 12, y0],
      [mid - 40, y0], [mid, pk], [mid + 40, y0],
      [x1 - 12, y0], [x1, y0 + 12], [x1, y1 - 12], [x1 - 12, y1],
      [x0 + 12, y1], [x0, y1 - 12], [x0, my + gap / 2]];
    K.tube(g, pts, AMBER, here ? .9 : .7, 1, 2.2);
    K.tube(g, [[K.sx0, y1 + 10], [x1 + 4, y1 + 10]], AMBER, .3, 1, 1.5);
    const tx = (x0 + 8 + x1 - 64) / 2;
    K.neonText(g, K.shopName.toUpperCase(), tx, my - 10, 30, PINK, 1);
    K.neonText(g, 'gadgets for the next vault', tx, my + 24, 14,
      [.86, .95, 1], .75);
    const rx = x1 - 34, im = K.coin('gold');
    if (im) g.drawImage(im, rx - 15, my - 34, 30, 30);
    K.neonText(g, String(K.wallet()), rx, my + 18, 18, AMBER, .95);
  },
  shaft(K, fr) {
    const { g, CYAN, FH } = K;
    const y0 = K.yOf(K.LO) - FH * .5;
    for (const xx of [K.sx0, K.sx1]) K.tube(g, [[xx, y0], [xx, fr]], CYAN, .45, 1, 1.8);
    for (let k = K.LO; k <= K.TOP; k++) {
      const y = K.yOf(k); if (y > fr) continue;
      K.dot(g, K.sx0, y, 3, .8); K.dot(g, K.sx1, y, 3, .8);
    }
  },
  car(K) {
    const { g, PINK, FH, SW } = K;
    const cx = (K.sx0 + K.sx1) / 2, cy = K.yOf(K.pos), cw = SW - 14, ch = 62;
    for (let y = K.yOf(K.LO) - FH * .6; y < cy - ch / 2; y += 8) {
      K.dot(g, cx, y, 1.5, .45);
    }
    g.save(); g.fillStyle = 'rgba(0,0,0,.92)';
    K.rr(g, cx - cw / 2, cy - ch / 2, cw, ch, 10); g.fill(); g.restore();
    const op = K.doorU * (cw / 2 - 5);
    for (const sd of [-1, 1]) {
      const ix = cx + sd * (op + 1.5);
      K.tube(g, [[ix, cy - ch / 2 + 8], [ix, cy + ch / 2 - 8]], PINK, .5, 1, 1.4);
    }
    if (K.doorU > .05) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = K.css([1, .9, .7], .35 * K.doorU);
      g.fillRect(cx - op, cy - ch / 2 + 8, 2 * op, ch - 16); g.restore();
    }
    const l = cx - cw / 2, r = cx + cw / 2, t = cy - ch / 2, b = cy + ch / 2;
    K.tube(g, [[l + 10, t], [r - 10, t], [r, t + 10], [r, b - 10], [r - 10, b],
      [l + 10, b], [l, b - 10], [l, t + 10], [l + 10, t]], PINK, .95, 1, 2.4);
  },
  // darkness past the frontier: nothing is said about deeper floors
  frontier(K, fr) {
    const { g } = K;
    const soft = 170, gr = g.createLinearGradient(0, fr, 0, fr + soft);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.96)');
    g.fillStyle = gr; g.fillRect(-K.ox - 10, fr, K.w + 20, soft);
    g.fillStyle = 'rgba(0,0,0,.96)';
    g.fillRect(-K.ox - 10, fr + soft - 1, K.w + 20,
      Math.max(0, K.cam + K.h - fr - soft + 2));
  },
  // screen-space fades under the title and above Back
  chrome(K) {
    const { g } = K;
    const t1 = K.top() - 60;
    let gt = g.createLinearGradient(0, t1 - 40, 0, t1 + 6);
    gt.addColorStop(0, 'rgba(0,0,0,.9)'); gt.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gt; g.fillRect(K.ox + K.SX + K.SW + 4, 0, K.w, t1 + 6);
    const b0 = K.h - 150;
    gt = g.createLinearGradient(0, b0, 0, b0 + 70);
    gt.addColorStop(0, 'rgba(0,0,0,0)'); gt.addColorStop(1, 'rgba(0,0,0,.92)');
    g.fillStyle = gt; g.fillRect(0, b0, K.w, K.h - b0);
  },
  // floor readout above the shaft (content x, screen y)
  hud(K) {
    const { g, AMBER, CYAN } = K;
    const k = Math.round(K.pos), cx = (K.sx0 + K.sx1) / 2, y = K.top() - 34;
    g.save(); g.fillStyle = 'rgba(0,0,0,.85)';
    K.rr(g, cx - 26, y - 17, 52, 34, 12); g.fill(); g.restore();
    K.tube(g, [[cx - 14, y - 17], [cx + 14, y - 17]], AMBER, .5, 1, 1.4);
    K.neonText(g, K.floorName(k), cx, y + 1, 21, AMBER, 1);
    if (K.anim && K.phase === 'ride') {
      const upA = K.anim.to < K.anim.from, ay = upA ? y - 26 : y + 26;
      const d = upA ? -1 : 1;
      K.tube(g, [[cx - 6, ay - 3 * d], [cx, ay + 3 * d], [cx + 6, ay - 3 * d]],
        CYAN, .9, 1, 1.8);
    }
  },
  idleFps: 15,
  css: '',
};
export default LOOK00;
