// 02 Two wings: 07's centre hallway kept; rooms on both sides are tall,
// and each stacks its start picture over its target picture.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 74, STEP = 124, RH = 222, HW = 16;
rooms(kit, {
  style: { hall: 'double', hallRgb: [.35, .9, 1] },
  place(V, w) {
    const R = new Map(), mid = w / 2, rw = Math.min(160, mid - HW - 30);
    V.forEach((n, i) => {
      const side = i % 2 ? 1 : -1, y = -i * STEP;
      const xi = mid + side * (HW + 14), xo = xi + side * rw;
      const x0 = Math.min(xi, xo), x1 = Math.max(xi, xo), cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2],
        door: side > 0 ? 'left' : 'right', at: .5,
        pair: { x: cx, y: y + 4, px: PX, dir: 'v', gap: 7, aw: 22 },
        seal: { x: cx, y: y - RH / 2, R: 12 },
        stub: [[mid + side * HW, y], [xi, y]] });
    });
    const top = -(V.length - 1) * STEP;
    return { rooms: R, halls: [{ ...hall([[mid, 150], [mid, top]],
      150 + Math.max(0, V.length - 2) * STEP), wd: HW }],
      box: [0, top - RH / 2 - 20, w, 150], front: top - RH / 2 - 40 };
  },
});
