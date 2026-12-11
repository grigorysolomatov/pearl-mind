// WOOD_BOARD (12-11, Grigory: make it feel physical): one dark-wood
// texture, shared by the thumbnail boxes (CSS var --wood) and the board
// behind a level's balls (#woodboard). Darker than the walnut balls
// (#1a110a-#2a1a10), low-contrast grain, no glow. Same recipe as the
// balls: fixed ring spacing, stretched rings, a little wobble.
export function woodTexture(px = 384) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'); const im = g.createImageData(px, px);
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s); };
  const vn = (x, y) => { const xi = Math.floor(x); const yi = Math.floor(y);
    const fx = x - xi; const fy = y - yi; const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v)
      + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const x = i / px; const y = j / px;
    const w = vn(x * 3 + 7, y * 3) * 0.35 + vn(x * 9, y * 9 + 3) * 0.08;
    const d = Math.hypot(x * 0.3 + 0.6, (y - 0.3) * 3.2) + w;
    const ring = 0.5 + 0.5 * Math.sin(d * 28);
    const late = ring * ring * ring;
    const fl = vn(x * 120, y * 8) * 0.12;
    const k = 1 - 0.3 * late - fl; // 0.6 .. 1
    const o = (j * px + i) * 4;
    im.data[o] = 42 * k; im.data[o + 1] = 27 * k; im.data[o + 2] = 16 * k;
    im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}
