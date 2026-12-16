// 10 Side scroller: a horizontal heist route across a skyline of neon
// balls. Swipe sideways; the route climbs over rooftops, every rooftop a
// vault. The right edge stays dark until you get there.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'off' });
const STEP = 118;
let H = 800;
const roof = (n) => H * .7 - (90 + 190 * kit.rand(n.key + 'h')) - 30;
kit.world({
  axis: 'x', pad: [60, 160, 0, 0],
  layout(w, h) {
    H = h;
    const pos = new Map();
    for (const n of kit.visible()) {
      pos.set(n.key, { x: 80 + n.seq * STEP, y: roof(n), r: 30 });
    }
    const right = 80 + (kit.visible().length - 1) * STEP;
    return { pos, box: [0, 0, right + 40, h], focus: null };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible(), cell = 17, base = H * .7;
    for (const n of V) {
      const q = L.pos.get(n.key), { p } = kit.rv(n.key);
      const top = q.y + 34, col = kit.hue(n.seq / 13 + .55);
      // a building: columns of balls from the ground up to the roof
      for (const dx of [-2, -1, 0, 1, 2]) {
        for (let y = base; y > top; y -= cell * 1.4) {
          const lit = kit.rand(n.key + dx + ',' + Math.round(y)) > .55;
          const on = Math.max(0, Math.min(1, p * 1.6 - (base - y) / (base - top)));
          kit.ball(g, q.x + dx * cell * 1.4, y, cell * .5, col,
            (lit ? .8 : .3) * on);
        }
      }
    }
    for (const n of V) {
      if (!n.seq) continue;
      const a = L.pos.get(V[n.seq - 1].key), b = L.pos.get(n.key);
      const mid = Math.min(a.y, b.y) - 50;
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10, v = 1 - u;
        pts.push([a.x + (b.x - a.x) * u, v * v * a.y + 2 * u * v * mid + u * u * b.y]);
      }
      kit.dots(g, pts, { gap: 12, cell: 4, rgb: [1, .9, .55], a: .6,
        u: kit.rv(n.key).p });
    }
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      kit.vault(g, n, q.x, q.y, 28, t, { s });
    }
    const right = L.pos.get(V[V.length - 1].key).x;
    kit.voidBeyond(g, 'x', right + 50, 1, cam, c, 130);
  },
});
