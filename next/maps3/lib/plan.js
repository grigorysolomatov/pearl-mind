// Floor-plan helpers for the preview maps (design/maps2). Every vault room
// shows its level as start picture -> arrow -> target picture. Each pair
// is pre-rendered ONCE into a canvas at 2x and then only blitted, so a
// frame never redraws boards ball by ball.
//
//   pairImage(node, { px, dir: 'h'|'v', gap, aw }) -> { cv, w, h, px }
//   drawPair(g, node, cx, cy, opts, a, s)   blit centred (CSS px)
//   ballPx(px)       drawn core diameter of one ball in a px thumbnail
//   measureBall(node, px)  same, measured from the rendered pixels
//   wall(kit, g, rect, opts)    room outline with a doorway (dots|tube)
//   tube(g, pts, rgb, a, u, wd) neon tube polyline (partial u)
//   bolts(kit, g, rect, rgb, a, cell)   corner bolts
//   seal(kit, g, node, x, y, R, t, s)   medal coin (cleared) or a slowly
//                                       turning dial (open now)
//   onScreen(cam, c, y0, y1, x0, x1)    culling test
import { disc } from './visuals.js?v=maps3a';

export const ballPx = (px) => +(0.64 * px / 7.5).toFixed(2);

function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function tile(g, pts, x, y, px, pal) {
  g.save(); g.fillStyle = '#000'; rr(g, x, y, px, px, px * .12); g.fill();
  g.clip(); g.globalCompositeOperation = 'lighter';
  const cell = px / 7.5, off = (px - 6 * cell) / 2;
  const set = new Set(pts.map(([r, c]) => (r + 3) * 7 + c + 3));
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    g.drawImage(disc(set.has(r * 7 + c), pal), x + off + c * cell - 1.45 * cell,
      y + off + r * cell - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  }
  g.restore();
  g.save(); g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1;
  rr(g, x + .5, y + .5, px - 1, px - 1, px * .12); g.stroke(); g.restore();
}
const cache = new Map();
export function pairImage(node, { px = 76, dir = 'h', gap = 9, aw = 24 } = {}) {
  const key = [node.key, px, dir, gap, aw].join('|');
  if (cache.has(key)) return cache.get(key);
  const h = dir === 'h', len = 2 * gap + aw;
  const W = h ? 2 * px + len : px, H = h ? px : 2 * px + len;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * 2); cv.height = Math.ceil(H * 2);
  const g = cv.getContext('2d'); g.scale(2, 2);
  tile(g, node.level.start, 0, 0, px, node.palette);
  tile(g, node.level.target, h ? px + len : 0, h ? 0 : px + len, px,
    node.palette);
  // arrow, same shape as the game's (thick round strokes)
  g.strokeStyle = 'rgba(200,248,255,.92)'; g.lineWidth = 3.4;
  g.lineCap = g.lineJoin = 'round'; g.beginPath();
  const hd = Math.min(7, aw * .32);
  if (h) {
    const y = px / 2, a = px + gap + 1, b = px + gap + aw - 1;
    g.moveTo(a, y); g.lineTo(b, y);
    g.moveTo(b - hd, y - hd); g.lineTo(b, y); g.lineTo(b - hd, y + hd);
  } else {
    const x = px / 2, a = px + gap + 1, b = px + gap + aw - 1;
    g.moveTo(x, a); g.lineTo(x, b);
    g.moveTo(x - hd, b - hd); g.lineTo(x, b); g.lineTo(x + hd, b - hd);
  }
  g.stroke();
  const o = { cv, w: W, h: H, px };
  cache.set(key, o); return o;
}
// preview sizes this page has rendered (QA: smallest one is reported)
export const usedPx = () => [...new Set([...cache.values()].map((o) => o.px))];
export function drawPair(g, node, cx, cy, opts, a = 1, s = 1) {
  const P = pairImage(node, opts);
  if (a <= 0.003 || s <= 0.003) return P;
  g.save(); g.globalCompositeOperation = 'source-over';
  g.globalAlpha = Math.min(1, a);
  g.drawImage(P.cv, cx - P.w * s / 2, cy - P.h * s / 2, P.w * s, P.h * s);
  g.restore(); return P;
}
// Measure: render one lit ball of a px thumbnail at 2x and count the
// pixels across its centre brighter than 60 % of its peak (the solid core,
// not the soft skirt). Returns CSS px.
export function measureBall(node, px) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px * 2;
  const g = cv.getContext('2d'); g.scale(2, 2);
  tile(g, [[0, 0]], 0, 0, px, node.palette);
  const row = g.getImageData(0, px, px * 2, 1).data;
  const lum = (i) => Math.max(row[i * 4], row[i * 4 + 1], row[i * 4 + 2]);
  const mid = px; let peak = 0;
  for (let i = mid - 3; i <= mid + 3; i++) peak = Math.max(peak, lum(i));
  let a = mid, b = mid;
  while (a > 0 && lum(a - 1) > peak * .6) a--;
  while (b < px * 2 - 1 && lum(b + 1) > peak * .6) b++;
  return +((b - a + 1) / 2).toFixed(2);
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
const css = (rgb, a) => `rgba(${rgb.map((v) => Math.round(255 * Math.min(1, v)))
  .join()},${a})`;
// Soft neon tube: wide faint halo + bright core + white heart ('lighter').
export function tube(g, pts, rgb, a = 1, u = 1, wd = 2.4) {
  const p = partial(pts, u);
  if (p.length < 2 || a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };
  path(); g.strokeStyle = css(rgb, .10 * a); g.lineWidth = wd * 5; g.stroke();
  path(); g.strokeStyle = css(rgb, .22 * a); g.lineWidth = wd * 2.4; g.stroke();
  path(); g.strokeStyle = css(rgb, .9 * a); g.lineWidth = wd; g.stroke();
  path(); g.strokeStyle = `rgba(255,255,255,${.45 * a})`; g.lineWidth = wd * .35;
  g.stroke(); g.restore();
}
// Room outline that starts and ends at the doorway (so a reveal draws it
// out of the door). rect = [x0, y0, x1, y1]; door: 'left'|'right'|'top'|
// 'bottom'; at = 0..1 position of the doorway along that side.
export function roomPath([x0, y0, x1, y1], door = 'left', gap = 26, at = .5) {
  const cx = x0 + (x1 - x0) * at, cy = y0 + (y1 - y0) * at, h = gap / 2;
  switch (door) {
    case 'right': return [[x1, cy - h], [x1, y0], [x0, y0], [x0, y1], [x1, y1],
      [x1, cy + h]];
    case 'top': return [[cx + h, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0],
      [cx - h, y0]];
    case 'bottom': return [[cx - h, y1], [x0, y1], [x0, y0], [x1, y0], [x1, y1],
      [cx + h, y1]];
    default: return [[x0, cy - h], [x0, y0], [x1, y0], [x1, y1], [x0, y1],
      [x0, cy + h]];
  }
}
export function wall(kit, g, rect, { door = 'left', gap = 26, at = .5,
  rgb = [.4, .9, 1], a = .6, u = 1, style = 'dots', cell = 2.8, step = 10,
  wd = 2 } = {}) {
  const pts = roomPath(rect, door, gap, at);
  if (style === 'tube') tube(g, pts, rgb, a, u, wd);
  else kit.dots(g, pts, { gap: step, cell, rgb, a, u });
  return pts;
}
export function bolts(kit, g, [x0, y0, x1, y1], rgb, a = .8, cell = 4) {
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    kit.ball(g, x, y, cell, rgb, a);
  }
}
// Seal of a room: cleared -> medal coin; open now -> a dial of 10 balls
// turning slowly with a dark centre (the lock still to crack).
export function seal(kit, g, node, x, y, R, t, s = 1) {
  if (s <= 0) return;
  const col = node.palette.light;
  if (node.current) {
    const br = .75 + .25 * Math.sin(t / 900);
    // black disc so the dial reads over the wall dots it sits on
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.9)'; g.beginPath();
    g.arc(x, y, R * 1.35 * s, 0, 7); g.fill(); g.restore();
    kit.ring(g, x, y, R * s, 10, R * .3 * s, () => col, br, t / 5000);
    kit.ball(g, x, y, R * .42 * s, [1, 1, 1], .35 * br);
  } else if (node.medal) {
    const sa = kit.solvedAt(node.key);
    const m = sa == null ? 1 : Math.max(0, Math.min(1, (kit.now() - sa) / 700));
    if (m < 1) kit.ring(g, x, y, R * s, 10, R * .2 * s, () => col, 1 - m);
    kit.drawMedal(g, node.medal, x, y, R * 2.1 * s * (1 + .25 * (1 - m)), s * m);
  }
}
export const onScreen = (cam, c, y0, y1, x0 = -1e9, x1 = 1e9) =>
  y1 > cam.y - 60 && y0 < cam.y + c.h + 60 && x1 > cam.x - 60
  && x0 < cam.x + c.w + 60;
// Dark floor of a room (keeps previews legible over the background).
export function floor(g, [x0, y0, x1, y1], a = .82, r = 8) {
  g.save(); g.globalCompositeOperation = 'source-over';
  g.fillStyle = `rgba(0,0,0,${a})`; rr(g, x0, y0, x1 - x0, y1 - y0, r); g.fill();
  g.restore();
}
// Blueprint grid pattern (pre-rendered tile), world-anchored.
let pat = null;
export function grid(g, cam, c, pitch = 24, rgb = [.3, .7, 1], a = .16) {
  if (!pat) {
    const t = document.createElement('canvas'); t.width = t.height = pitch * 2;
    const q = t.getContext('2d'); q.scale(2, 2);
    q.fillStyle = css(rgb, a); q.fillRect(0, 0, pitch, .6);
    q.fillRect(0, 0, .6, pitch);
    q.fillStyle = css(rgb, a * 2.4); q.beginPath();
    q.arc(.3, .3, 1.1, 0, 7); q.fill();
    pat = g.createPattern(t, 'repeat');
    pat.setTransform?.(new DOMMatrix().scale(.5));
  }
  g.save(); g.globalCompositeOperation = 'source-over'; g.fillStyle = pat;
  g.fillRect(cam.x - 30, cam.y - 30, c.w + 60, c.h + 60); g.restore();
}
