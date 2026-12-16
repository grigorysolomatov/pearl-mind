// 04 Blueprint: the floor plan as an architect's drawing. Grid paper,
// thin cyan tube walls; the level previews carry all the colour.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'off' });
const PX = 80, STEP = 150, RH = 120, CY = [.4, .85, 1];
rooms(kit, {
  style: { grid: true, gridA: .13, wall: 'tube', wd: 1.6, hall: 'tube',
    hallRgb: CY, wallRgb: () => CY, wallA: .9, floor: .9, radius: 2,
    bolts: false },
  place(V, w) {
    const R = new Map(), HXr = w - 28, x0 = 12, x1 = HXr - 30;
    V.forEach((n, i) => {
      const y = -i * STEP, cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2], door: 'right',
        pair: { x: cx, y: y + 6, px: PX }, seal: { x: cx, y: y - RH / 2, R: 13 },
        stub: [[HXr, y], [x1, y]] });
    });
    const top = -(V.length - 1) * STEP;
    return { rooms: R, halls: [hall([[HXr, 90], [HXr, top]],
      90 + Math.max(0, V.length - 2) * STEP)],
      box: [0, top - RH, w, 80], front: top - RH / 2 - 30 };
  },
  room(g, n, R, t, { s }) {
    // dimension tick under each room, like a drawing annotation
    const [x0, , x1, y1] = R.rect;
    kit.dots(g, [[x0 + 10, y1 + 9], [x1 - 10, y1 + 9]],
      { gap: 7, cell: 1.6, rgb: CY, a: .35 * s });
  },
});
