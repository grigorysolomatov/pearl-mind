// 07 Magnifier: rooms swell as they pass the centre of the screen (a
// lens), so the vault you look at is the biggest; nothing per-frame is
// re-rendered, the pre-rendered preview is only scaled.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 78, STEP = 172, RH = 118, HX = 26;
const lens = (y, cam, c) => {
  const d = Math.abs(y - (cam.y + c.h * .55)) / (c.h * .32);
  return 1 + .16 * Math.max(0, 1 - d * d);
};
const w0 = rooms(kit, {
  style: { hall: 'dots', hallRgb: [.35, .9, 1] },
  zoom: (n, R, cam, c) => lens((R.rect[1] + R.rect[3]) / 2, cam, c),
  place(V, w) {
    const R = new Map(), x0 = HX + 38, x1 = w - 36;
    V.forEach((n, i) => {
      const y = -i * STEP, cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2], door: 'left',
        pair: { x: cx, y: y + 6, px: PX }, seal: { x: cx, y: y - RH / 2, R: 12 },
        stub: [[HX, y], [x0, y]] });
    });
    const top = -(V.length - 1) * STEP;
    return { rooms: R, halls: [hall([[HX, 90], [HX, top]],
      90 + Math.max(0, V.length - 2) * STEP,
      { colorAt: (u) => kit.hue(.55 + u * .35) })],
      box: [0, top - RH, w, 80], front: top - RH / 2 - 50 };
  },
});
// the lens depends on scroll: keep redrawing while the camera moves
void w0;
