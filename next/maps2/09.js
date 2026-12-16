// 09 Deposit boxes: a wall of safe-deposit rooms off a thin hallway; the
// seal sits beside the preview instead of on the wall.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 76, STEP = 130, RH = 106, HX = 18;
rooms(kit, {
  style: { hall: 'dots', hallRgb: [1, .72, .25], bolts: true, wallA: .9,
    step: 8, cell: 2.4 },
  place(V, w) {
    const R = new Map(), x0 = HX + 18, x1 = w - 10;
    const pw = 2 * PX + 42, sx = x1 - 32, px = x0 + 10 + pw / 2;
    V.forEach((n, i) => {
      const y = -i * STEP;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2], door: 'left',
        gap: 22, pair: { x: px, y, px: PX }, seal: { x: sx, y, R: 14 },
        stub: [[HX, y], [x0, y]] });
    });
    const top = -(V.length - 1) * STEP;
    return { rooms: R, halls: [hall([[HX, 90], [HX, top]],
      90 + Math.max(0, V.length - 2) * STEP)],
      box: [0, top - RH, w, 80], front: top - RH / 2 - 40 };
  },
  room(g, n, R, t, { s }) {
    // divider between preview and lock
    const sx = R.seal.x - 26, [, y0, , y1] = R.rect;
    kit.dots(g, [[sx, y0 + 10], [sx, y1 - 10]], { gap: 8, cell: 2,
      rgb: n.palette.light, a: .35 * s });
  },
});
