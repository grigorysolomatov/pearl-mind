// 07 Floor plan: a blueprint of one vault complex seen from above. A
// winding hallway (double line of small balls) leads up; each vault is a
// room off the hallway, its doorway a gap. Unexplored rooms are black.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const STEP = 118, HALL = [.5, .5, .38, .62];
const CYAN = [.35, .9, 1];
kit.world({
  axis: 'y',
  layout(w) {
    const pos = new Map();
    for (const n of kit.visible()) {
      const side = n.seq % 2 ? 1 : -1;
      pos.set(n.key, { x: w / 2 + side * w * .26, y: -n.seq * STEP, r: 40 });
    }
    const top = -(kit.visible().length - 1) * STEP;
    return { pos, box: [0, top - 80, w, 60] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible(), w = c.w, hw = 22;
    const top = -(V.length - 1) * STEP;
    // hallway walls up to the newest room
    const cut = V.length > 1 ? kit.rv(V[V.length - 1].key).p : 1;
    const y0 = 80, y1 = top - STEP * .3 * cut + STEP * (1 - cut);
    for (const sx of [-1, 1]) {
      kit.dots(g, [[w / 2 + sx * hw, y0], [w / 2 + sx * hw, y1]],
        { gap: 9, cell: 2.6, rgb: CYAN, a: .5 });
    }
    for (const n of V) {
      const q = L.pos.get(n.key), { s, p } = kit.rv(n.key);
      const side = q.x > w / 2 ? 1 : -1, R = 46;
      // room outline: square of small balls with a doorway toward the hall
      const x0 = q.x - R, x1 = q.x + R, ya = q.y - R, yb = q.y + R;
      const door = side > 0 ? x0 : x1, col = n.palette.light;
      const pts = side > 0
        ? [[x0, q.y - 14], [x0, ya], [x1, ya], [x1, yb], [x0, yb], [x0, q.y + 14]]
        : [[x1, q.y - 14], [x1, ya], [x0, ya], [x0, yb], [x1, yb], [x1, q.y + 14]];
      kit.dots(g, pts, { gap: 10, cell: 2.8, rgb: col, a: .6, u: p });
      // corridor stub from the hall to the doorway
      kit.dots(g, [[w / 2 + side * hw, q.y], [door, q.y]], { gap: 9, cell: 2.4,
        rgb: CYAN, a: .35, u: p });
      kit.vault(g, n, q.x, q.y, 27, t, { s });
    }
    kit.voidBeyond(g, 'y', top - 70, -1, cam, c, 200);
  },
});
void HALL;
