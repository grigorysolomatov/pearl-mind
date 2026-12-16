// 08 Staggered plan: the hallway winds; rooms alternate sides, each
// shifted toward the hall, previews side by side.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 76, STEP = 146, RH = 118, RW = 236;
rooms(kit, {
  style: { hall: 'double', hallRgb: [.35, .9, 1], bolts: true },
  place(V, w) {
    const R = new Map(), pts = [];
    const hx = (i) => (i % 2 ? w - 44 : 44);
    V.forEach((n, i) => {
      const y = -i * STEP, side = i % 2 ? -1 : 1, x = hx(i);
      const xi = x + side * 30, xo = xi + side * RW;
      const x0 = Math.min(xi, xo), x1 = Math.max(xi, xo), cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2],
        door: side > 0 ? 'left' : 'right', pair: { x: cx, y: y + 6, px: PX },
        seal: { x: cx, y: y - RH / 2, R: 12 }, stub: [[x + side * 12, y], [xi, y]] });
      if (i) pts.push([hx(i - 1), y + STEP - RH / 2 - 14], [hx(i), y + RH / 2 + 14]);
      pts.push([x, y + (i ? RH / 2 + 14 : 90)], [x, y]);
    });
    const top = -(V.length - 1) * STEP;
    const L = (a) => a.slice(1).reduce((s, q, i) =>
      s + Math.hypot(q[0] - a[i][0], q[1] - a[i][1]), 0);
    const prev = pts.slice(0, Math.max(2, pts.length - 4));
    return { rooms: R, halls: [{ ...hall(pts, L(prev)), wd: 11 }],
      box: [0, top - RH, w, 80], front: top - RH / 2 - 40 };
  },
});
