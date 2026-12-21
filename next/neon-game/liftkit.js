// Lift drawing kit: neon helpers, cached start -> target pair images and
// medal coins shared by lift.js and its look objects (lift-look-*.js).
// Split out of lift.js so looks can import it without a module cycle.
import { paletteFor } from './palette.js?v=neon23';
import { disc } from './visuals.js?v=neon23';
import { reducedMotion } from './router.js?v=neon23';
import { SHOP_NAME, coins as walletCoins } from './economy.js?v=neon23';

// what the look hooks see as K.env (same shape as the gallery's env.js)
export const env = { seenKey: 'bt-neon.liftseen', shopName: SHOP_NAME,
  wallet: () => walletCoins(), reduced: () => reducedMotion(), frozen: 0 };

export const SHOP_FLOOR = '$';
export const LO = -1;               // the shop stop, above the lobby
export const PINK = [1, .3, .85], CYAN = [.35, .9, 1], AMBER = [1, .72, .25];
export const css = (rgb, a = 1) => `rgba(${rgb.map((v) =>
  Math.round(255 * Math.min(1, Math.max(0, v)))).join()},${a})`;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
export const easeOut = (u) => 1 - (1 - u) ** 3;
export const floorName = (k) => (k < 0 ? SHOP_FLOOR : k === 0 ? 'G'
  : 'B' + k);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2,
    h / 2)));
  else g.rect(x, y, w, h);
}
// polyline cut to share u of its length
export function partial(pts, u) {
  if (u >= 1) return pts;
  let L = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l); L += l;
  }
  let left = L * Math.max(0, u); const out = [pts[0]];
  for (let i = 0; i < seg.length; i++) {
    if (left >= seg[i]) { out.push(pts[i + 1]); left -= seg[i]; continue; }
    const f = seg[i] ? left / seg[i] : 0;
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
      pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
    break;
  }
  return out;
}
// soft neon tube: faint halo, bright core, white heart ('lighter').
// opt: { halo (5), mid (2.4), heart (.45), core (.9) } multipliers
export function tube(g, pts, rgb, a = 1, u = 1, wd = 2, opt = {}) {
  const p = partial(pts, u);
  if (p.length < 2 || a <= 0) return;
  const { halo = 5, mid = 2.4, heart = .45, core = .9, ha = .10, ma = .22 }
    = opt;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };
  if (halo) { path(); g.strokeStyle = css(rgb, ha * a);
    g.lineWidth = wd * halo; g.stroke(); }
  if (mid) { path(); g.strokeStyle = css(rgb, ma * a);
    g.lineWidth = wd * mid; g.stroke(); }
  path(); g.strokeStyle = css(rgb, core * a); g.lineWidth = wd; g.stroke();
  if (heart) { path(); g.strokeStyle = `rgba(255,255,255,${heart * a})`;
    g.lineWidth = wd * .35; g.stroke(); }
  g.restore();
}
// rounded-rect outline as a point list (for tube), corner radius r,
// optional doorway gap on the left side centred at my
export function roundPts(x0, y0, x1, y1, r, gap = 0, seg = 6) {
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  const arc = (cx, cy, a0) => Array.from({ length: seg + 1 }, (_, i) => {
    const a = a0 + i / seg * Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const my = (y0 + y1) / 2, pts = [];
  if (gap) pts.push([x0, my - gap / 2]);
  pts.push(...arc(x0 + r, y0 + r, Math.PI), ...arc(x1 - r, y0 + r, -Math.PI / 2),
    ...arc(x1 - r, y1 - r, 0), ...arc(x0 + r, y1 - r, Math.PI / 2));
  if (gap) pts.push([x0, my + gap / 2]); else pts.push(pts[0]);
  return pts;
}
export function neonText(g, s, x, y, size, rgb, a = 1, align = 'center',
  opt = {}) {
  if (a <= 0) return;
  const { spread = 1.5, halo = .18, heart = .35, core = .95 } = opt;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.font = `${size}px 'Tilt Neon', sans-serif`; g.textAlign = align;
  g.textBaseline = 'middle';
  if (halo) {
    g.fillStyle = css(rgb, halo * a);
    for (const [dx, dy] of [[-spread, 0], [spread, 0], [0, -spread],
      [0, spread]]) g.fillText(s, x + dx, y + dy);
  }
  g.fillStyle = css(rgb, core * a); g.fillText(s, x, y);
  if (heart) { g.fillStyle = `rgba(255,255,255,${heart * a})`;
    g.fillText(s, x, y); }
  g.restore();
}
// plain soft text (no additive glow): for quiet secondary labels
export function softText(g, s, x, y, size, rgb, a = 1, align = 'center') {
  if (a <= 0) return;
  g.save(); g.font = `${size}px 'Tilt Neon', sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = css(rgb, a); g.fillText(s, x, y); g.restore();
}
export const circle = (x, y, R, n = 32) => Array.from({ length: n + 1 },
  (_, i) => [x + R * Math.cos(i / n * 2 * Math.PI),
    y + R * Math.sin(i / n * 2 * Math.PI)]);
// small neon disc (same recipe as the balls), any colour
const dotPals = new Map();
export function dot(g, x, y, cell, a = 1, rgb = CYAN) {
  const key = rgb.join();
  if (!dotPals.has(key)) dotPals.set(key, { key: 'ld' + key, light: rgb,
    dark: rgb });
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  g.drawImage(disc(true, dotPals.get(key)), x - 1.45 * cell, y - 1.45 * cell,
    2.9 * cell, 2.9 * cell);
  g.restore();
}
// offscreen cache: paint(g, w, h) once per key at 2x; returns {cv,w,h}
const caches = new Map();
export function cache(key, w, h, paint) {
  if (caches.has(key)) return caches.get(key);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * 2); cv.height = Math.ceil(h * 2);
  const g = cv.getContext('2d'); g.scale(2, 2); paint(g, w, h);
  const o = { cv, w, h }; caches.set(key, o); return o;
}
// soft round glow sprite (radial gradient), rgb, drawn 'lighter'
export function glow(g, x, y, R, rgb, a = 1, sx = 1, sy = 1) {
  const s = cache('glow' + rgb.join(), 128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, css(rgb, 1)); gr.addColorStop(.35, css(rgb, .38));
    gr.addColorStop(.7, css(rgb, .08)); gr.addColorStop(1, css(rgb, 0));
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  });
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  g.drawImage(s.cv, x - R * sx, y - R * sy, 2 * R * sx, 2 * R * sy);
  g.restore();
}

// ---- start -> target pairs (2x, cached per look) ----------------------
// pair style: { key, radius (share of px), bg, frame (alpha of the 1 px
// rim, 0 = none), gap, aw (arrow length), arrow(g, a, b, y, px), well }
export const PAIR0 = { key: 'p0', radius: .12, bg: '#000', frame: .10,
  gap: 8, aw: 24, cellDiv: 7.5,
  arrow(g, a, b, y) {
    g.strokeStyle = 'rgba(200,248,255,.92)'; g.lineWidth = 3.2;
    g.lineCap = g.lineJoin = 'round'; g.beginPath();
    const hd = 7;
    g.moveTo(a, y); g.lineTo(b, y);
    g.moveTo(b - hd, y - hd); g.lineTo(b, y); g.lineTo(b - hd, y + hd);
    g.stroke();
  } };
function tile(g, pts, x, y, px, pal, P) {
  g.save();
  if (P.tileBg) P.tileBg(g, x, y, px, pal);
  else { g.fillStyle = P.bg; rr(g, x, y, px, px, px * P.radius); g.fill(); }
  rr(g, x, y, px, px, px * P.radius); g.clip();
  g.globalCompositeOperation = 'lighter';
  const cell = px / P.cellDiv, off = (px - 6 * cell) / 2;
  const set = new Set(pts.map(([r, c]) => (r + 3) * 7 + c + 3));
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    g.drawImage(disc(set.has(r * 7 + c), pal), x + off + c * cell - 1.45 * cell,
      y + off + r * cell - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  }
  g.restore();
  if (P.frame) {
    g.save(); g.strokeStyle = typeof P.frame === 'string' ? P.frame
      : `rgba(255,255,255,${P.frame})`;
    g.lineWidth = P.frameW || 1;
    const i = (P.frameW || 1) / 2;
    rr(g, x + i, y + i, px - 2 * i, px - 2 * i, px * P.radius); g.stroke();
    g.restore();
  }
  P.tileOver?.(g, x, y, px, pal);
}
const pairs = new Map();
export function pairImage(level, px, P = PAIR0) {
  const key = P.key + '|' + level.id + '|' + px;
  if (pairs.has(key)) return pairs.get(key);
  const pad = P.pad || 0;
  const len = 2 * P.gap + P.aw, W = 2 * px + len + 2 * pad, H = px + 2 * pad;
  const pal = paletteFor(level.id);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * 2); cv.height = Math.ceil(H * 2);
  const g = cv.getContext('2d'); g.scale(2, 2);
  P.under?.(g, W, H, pal);
  tile(g, level.start, pad, pad, px, pal, P);
  tile(g, level.target, pad + px + len, pad, px, pal, P);
  g.save();
  P.arrow(g, pad + px + P.gap + 1, pad + px + P.gap + P.aw - 1, pad + px / 2,
    px, pal);
  g.restore();
  const o = { cv, w: W, h: H, pad };
  pairs.set(key, o); return o;
}

export const coins = {};
for (const t of ['bronze', 'silver', 'gold', 'diamond']) {
  const im = new Image(); im.src = `medals/coin-${t}.webp`; coins[t] = im;
}
export const coin = (t) => { const im = coins[t];
  return im?.complete && im.naturalWidth ? im : null; };

