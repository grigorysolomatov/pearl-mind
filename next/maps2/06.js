// 06 Neon tubes: the 01 plan drawn with rounded neon tubes like the
// Tilt Neon lettering; rooms glow in their level's light colour.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
import { tube } from './lib/plan.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 80, STEP = 156, RH = 124, HX = 26;
rooms(kit, {
  style: { wall: 'tube', wd: 2.2, wallA: .9, hall: 'tube', floor: .86,
    radius: 14 },
  place(V, w) {
    const R = new Map(), x0 = HX + 30, x1 = w - 14;
    V.forEach((n, i) => {
      const y = -i * STEP, cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - RH / 2, x1, y + RH / 2], door: 'left',
        gap: 30, pair: { x: cx, y: y + 6, px: PX },
        seal: { x: cx, y: y - RH / 2, R: 13 },
        stub: [[HX, y], [x0, y]] });
    });
    const top = -(V.length - 1) * STEP;
    return { rooms: R, halls: [], top, box: [0, top - RH, w, 80],
      front: top - RH / 2 - 40 };
  },
  under(g, t, cam, L) {
    // rainbow hallway tube, segment colour climbs the hue wheel
    const V = kit.visible(), P = L.P;
    const last = V[V.length - 1], hp = last ? kit.rv(last.key).p : 1;
    for (let i = 0; i < V.length; i++) {
      const y = -i * STEP, y1 = i ? -(i - 1) * STEP : 90;
      const u = i === V.length - 1 && i ? hp : 1;
      tube(g, [[HX, y1], [HX, y]], kit.hue(i / 14), .7, u, 2.4);
    }
    void P;
  },
});
