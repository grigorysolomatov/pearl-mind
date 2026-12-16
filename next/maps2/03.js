// 03 Big open door: the open vaults get a large room (big previews);
// cleared vaults are compact rooms with the medal on their top wall.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const HX = 26;
const size = (n) => (n.current ? { px: 104, h: 156 } : { px: 74, h: 112 });
rooms(kit, {
  style: { hall: 'dots', hallRgb: [.35, .9, 1], clearedA: .7 },
  place(V, w) {
    const R = new Map(), x0 = HX + 26, x1 = w - 10, cx = (x0 + x1) / 2;
    let y = 0, prev = 0, ys = [];
    V.forEach((n, i) => {
      const { px, h } = size(n);
      if (i) y -= (size(V[i - 1]).h + h) / 2 + 30;
      ys.push(y);
      R.set(n.key, { rect: [x0, y - h / 2, x1, y + h / 2], door: 'left',
        pair: { x: cx, y: y + (n.current ? 4 : 6), px, gap: n.current ? 6 : 9,
          aw: n.current ? 22 : 24 },
        seal: { x: cx, y: y - h / 2, R: n.current ? 15 : 12 },
        stub: [[HX, y], [x0, y]] });
    });
    const top = ys[ys.length - 1] ?? 0;
    prev = 90 - (ys[ys.length - 2] ?? 0);
    return { rooms: R, halls: [hall([[HX, 90], [HX, top]], prev,
      { colorAt: (u) => kit.hue(.5 + u * .4) })],
      box: [0, top - 120, w, 80], front: top - 120 };
  },
});
