// 01 Side hall: 07 Floor plan with the hallway moved to the left edge so
// every room can be wide enough for its start -> target preview.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 80, STEP = 156, RH = 124, HX = 30;
rooms(kit, {
  style: { hall: 'double', hallRgb: [.35, .9, 1] },
  place(V, w) {
    const R = new Map(), x0 = HX + 34, x1 = w - 12;
    V.forEach((n, i) => {
      const y = -i * STEP, cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2], door: 'left',
        pair: { x: cx, y: y + 6, px: PX }, seal: { x: cx, y: y - RH / 2, R: 13 },
        stub: [[HX + 12, y], [x0, y]] });
    });
    const top = -(V.length - 1) * STEP;
    return { rooms: R, halls: [{ ...hall([[HX, 90], [HX, top]],
      90 + Math.max(0, V.length - 2) * STEP), wd: 12 }],
      box: [0, top - RH, w, 80], front: top - RH / 2 - 40 };
  },
});
