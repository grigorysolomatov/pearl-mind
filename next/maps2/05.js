// 05 Long corridor: horizontal scroll. Rooms open above and below one
// long hallway, each stacking start over target.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 74, STEP = 92, RW = 132, RH = 222, HW = 14;
rooms(kit, {
  axis: 'x', frontDir: -1, pad: [16, 24, 0, 0],
  style: { hall: 'double', hallRgb: [.35, .9, 1] },
  place(V, w, h) {
    const R = new Map(), my = h * .54;
    V.forEach((n, i) => {
      const side = i % 2 ? 1 : -1, x = 70 + i * STEP;
      const yi = my + side * (HW + 14), yo = yi + side * RH;
      const y0 = Math.min(yi, yo), y1 = Math.max(yi, yo), cy = (y0 + y1) / 2;
      R.set(n.key, { rect: [x - RW / 2, y0, x + RW / 2, y1],
        door: side > 0 ? 'top' : 'bottom',
        pair: { x, y: cy, px: PX, dir: 'v', gap: 7, aw: 22 },
        seal: { x: side > 0 ? x : x, y: side > 0 ? y1 : y0, R: 12 },
        stub: [[x, my + side * HW], [x, yi]] });
    });
    const right = 70 + (V.length - 1) * STEP;
    return { rooms: R, halls: [{ ...hall([[-60, my], [right, my]],
      130 + Math.max(0, V.length - 2) * STEP), wd: HW }],
      box: [0, 0, right + RW / 2 + 20, h], front: right + RW / 2 + 30,
      focus: null };
  },
});
