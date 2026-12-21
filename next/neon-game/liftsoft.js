// Soft primitives shared by the looks: everything expensive (blur,
// gradients) is painted ONCE into cached sprites; per frame only
// drawImage and plain strokes run. No per-frame shadowBlur.
import { cache, css, rr, roundPts, tube, PAIR0, mix } from './liftkit.js?v=neon23';

// blurred rounded slab (soft dark region / drop shadow), cached by size.
// rgb + alpha, corner radius r, blur b (px). Drawn at x,y = slab corner.
export function slab(g, x, y, w, h, r, rgb = [0, 0, 0], a = .8, b = 14,
  alpha = 1) {
  const W = Math.round(w), H = Math.round(h);
  const s = cache(`slab${W}x${H}r${r}b${b}c${rgb}a${a}`, W + 4 * b, H + 4 * b,
    (c) => { c.filter = `blur(${b}px)`; c.fillStyle = css(rgb, a);
      rr(c, 2 * b, 2 * b, W, H, r); c.fill(); });
  g.save(); g.globalAlpha = alpha;
  g.drawImage(s.cv, x - 2 * b, y - 2 * b, s.w, s.h); g.restore();
}
// soft fill: vertical gradient inside a rounded rect (cached)
export function fillCard(g, x, y, w, h, r, stops, alpha = 1, key = '') {
  const W = Math.round(w), H = Math.round(h);
  const s = cache(`card${W}x${H}r${r}${key}${JSON.stringify(stops)}`, W, H,
    (c) => { const gr = c.createLinearGradient(0, 0, 0, H);
      for (const [o, col] of stops) gr.addColorStop(o, col);
      c.fillStyle = gr; rr(c, 0, 0, W, H, r); c.fill(); });
  g.save(); g.globalAlpha = alpha; g.drawImage(s.cv, x, y, W, H); g.restore();
}
// blurred neon outline (a lit tube's halo), cached; drawn 'lighter'
export function haloRect(g, x, y, w, h, r, rgb, a = 1, b = 10, lw = 6,
  alpha = 1) {
  const W = Math.round(w), H = Math.round(h);
  const s = cache(`halo${W}x${H}r${r}b${b}l${lw}c${rgb}a${a}`, W + 4 * b,
    H + 4 * b, (c) => { c.filter = `blur(${b}px)`; c.strokeStyle = css(rgb, a);
      c.lineWidth = lw; rr(c, 2 * b, 2 * b, W, H, r); c.stroke(); });
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha;
  g.drawImage(s.cv, x - 2 * b, y - 2 * b, s.w, s.h); g.restore();
}
// clean stroked rounded rect with optional doorway gap (left side)
export function ring(K, x0, y0, x1, y1, r, rgb, a, u, wd, opt = {},
  gap = 0) {
  K.tube(K.g, roundPts(x0, y0, x1, y1, r, gap, 8), rgb, a, u, wd, opt);
}
// pill (stadium) points, horizontal
export const pillPts = (x0, y0, x1, y1, gap = 0) =>
  roundPts(x0, y0, x1, y1, (y1 - y0) / 2, gap, 12);
// gradient stroke along a rounded rect (cached sprite per colours)
export function gradRing(g, x, y, w, h, r, c0, c1, lw = 2, a = 1, alpha = 1,
  blur = 0) {
  const W = Math.round(w), H = Math.round(h), b = blur || 0;
  const s = cache(`gring${W}x${H}r${r}l${lw}${c0}${c1}a${a}b${b}`,
    W + 4 * b + lw * 2, H + 4 * b + lw * 2, (c) => {
      const o = 2 * b + lw;
      const gr = c.createLinearGradient(o, o, o + W, o + H);
      gr.addColorStop(0, css(c0, a)); gr.addColorStop(1, css(c1, a));
      if (b) c.filter = `blur(${b}px)`;
      c.strokeStyle = gr; c.lineWidth = lw; rr(c, o, o, W, H, r); c.stroke();
    });
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha;
  g.drawImage(s.cv, x - 2 * b - lw, y - 2 * b - lw, s.w, s.h); g.restore();
}
// a row of neon beads (discs) along a polyline, spacing sp
export function beads(K, pts, sp, size, a, rgb) {
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const L = Math.hypot(bx - ax, by - ay);
    let t = carry;
    while (t <= L) { const f = L ? t / L : 0;
      K.dot(K.g, ax + (bx - ax) * f, ay + (by - ay) * f, size, a, rgb);
      t += sp; }
    carry = t - L;
  }
}
// pair styles ---------------------------------------------------------
const softArrow = (rgb, lw = 2.4, hd = 6, a = .85) => (g, x0, x1, y) => {
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = css(rgb, a); g.lineWidth = lw; g.beginPath();
  g.moveTo(x0 + 2, y); g.lineTo(x1 - 1, y);
  g.moveTo(x1 - hd, y - hd); g.lineTo(x1 - 1, y); g.lineTo(x1 - hd, y + hd);
  g.stroke();
};
export const arrows = { soft: softArrow };
// rounded tiles, no rim, soft arrow tinted by colour
export function pairStyle(key, o = {}) {
  return { ...PAIR0, key, radius: .2, frame: 0, gap: 9, aw: 22,
    arrow: softArrow(o.arrowRgb || [.8, .96, 1], o.lw, o.hd, o.aa), ...o };
}
// chevron arrow made of three small discs (game vocabulary)
export function dotArrow(g, x0, x1, y, px, pal) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const x = x0 + 3 + (x1 - x0 - 6) * i / (n - 1), r = 1.6 + i * .7;
    g.fillStyle = css(mix([.8, .95, 1], pal.light, .5), .5 + .22 * i);
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}
export { tube, css, rr, mix };
