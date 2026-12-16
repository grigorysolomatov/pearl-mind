// Shared disc recipe for board, header, thumbnails and celebrations.
// Same radius, exponential skirt and tone mapping as bg.js look().
import { paletteFor } from './palette.js?v=neon22';
export const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const sprites = new Map();
export function disc(lit, palette) {
  const key = palette.key + ':' + lit;
  if (sprites.has(key)) return sprites.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 160;
  const g = cv.getContext('2d'), data = g.createImageData(160, 160);
  const color = lit ? palette.light : palette.dark;
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const d = Math.hypot(x - 79.5, y - 79.5) / 160 * 2.9;
    const u = Math.max(0, Math.min(1, (1.45 - d) / .55));
    const aa = Math.max(0, Math.min(1, (.32 - d) / .02));
    const e = (aa * .85 + .55 * Math.exp(-Math.max(d - .31, 0) * 6))
      * u * u * (3 - 2 * u);
    const j = (y * 160 + x) * 4;
    for (let k = 0; k < 3; k++) {
      data.data[j + k] = 255 * (1 - Math.exp(-color[k] * e * 1.2));
    }
    // Premultiplied light with a transparent skirt, not black squares.
    const alpha = Math.max(...data.data.slice(j, j + 3));
    for (let k = 0; k < 3; k++) {
      data.data[j + k] = alpha ? data.data[j + k] * 255 / alpha : 0;
    }
    data.data[j + 3] = alpha;
  }
  g.putImageData(data, 0, 0); sprites.set(key, cv); return cv;
}
export function paintBall(g, x, y, cell, lit, palette) {
  g.save(); g.globalCompositeOperation = 'lighter';
  g.drawImage(disc(lit, palette), x - 1.45 * cell, y - 1.45 * cell,
    2.9 * cell, 2.9 * cell); g.restore();
}
const thumbnails = new Map();
export function thumb(pts, px, palette) {
  const key = palette.key + ':' + JSON.stringify(pts) + ':' + px;
  if (!thumbnails.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = px * 2;
    const g = cv.getContext('2d'); g.scale(2, 2);
    const cell = px / 7.5, off = (px - 6 * cell) / 2;
    const set = new Set(pts.map(([r,c]) => (r+3)*7+c+3));
    g.fillStyle = '#000'; g.fillRect(0,0,px,px);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      paintBall(g, off+c*cell, off+r*cell, cell, set.has(r*7+c), palette);
    }
    thumbnails.set(key, cv.toDataURL());
  }
  const img = el('img', 'thumb'); img.src = thumbnails.get(key);
  img.width = img.height = px; img.alt = ''; img.draggable = false;
  return img;
}
export function pair(level, px) {
  const node = el('span', 'pair');
  const palette = paletteFor(level.id);
  node.dataset.palette = palette.key;
  const arrow = el('span', 'arr');
  arrow.innerHTML = '<svg class="arrow" viewBox="0 0 40 16" '
    + 'aria-hidden="true"><path d="M2 8H35M28 2L36 8L28 14" '
    + 'fill="none" stroke="currentColor" stroke-width="3.2" '
    + 'stroke-linecap="round" stroke-linejoin="round"/></svg>';
  node.append(thumb(level.start, px, palette), arrow, thumb(level.target, px, palette));
  return node;
}
export function action(label, name, cls = 'action') {
  const b = el('button', 'item ' + cls, label); b.dataset.action = name;
  return b;
}
export function back() {
  const b = el('button', 'back', 'Back'); b.dataset.back = ''; return b;
}
export function medal(tier, cls = 'medal') {
  const img = el('img', cls); img.src = `medals/coin-${tier}.webp`;
  img.alt = tier; img.width = img.height = 96; return img;
}
