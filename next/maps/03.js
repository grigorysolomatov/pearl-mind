// 03 Constellation: every vault is a star in the night sky. Learn sits
// near the middle; Play spreads outward in three arms. Cleared stars are
// joined by faint neon lines; new stars ignite at the edge of the dark.
// Pan in any direction.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
kit.world({
  axis: 'xy', pad: [140, 140, 200, 160],
  layout() {
    const pos = new Map();
    for (const n of kit.visible()) {
      const j = kit.rand(n.key), k = kit.rand(n.key + 'r');
      let a, r;
      if (n.branch < 0) { a = -Math.PI / 2 + (n.i - 1) * .9; r = n.i * 70; }
      else {
        a = -Math.PI / 2 + (n.branch - 1) * 2.1 + (n.depth - 3) * .16
          + (j - .5) * .5;
        r = 140 + (n.depth - 3) * 74 + (k - .5) * 30;
      }
      pos.set(n.key, { x: r * Math.cos(a), y: r * Math.sin(a) + 30, r: 26 });
    }
    const P = [...pos.values()];
    return { pos, box: [Math.min(...P.map((p) => p.x)), Math.min(...P.map((p) => p.y)),
      Math.max(...P.map((p) => p.x)), Math.max(...P.map((p) => p.y))] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible();
    // the dark beyond the farthest star
    const far = Math.max(...V.map((n) => Math.hypot(L.pos.get(n.key).x,
      L.pos.get(n.key).y - 30)));
    kit.voidRadial(g, 0, 30, far + 40, cam, c, 200);
    for (const n of V) {
      const par = kit.parentOf(n); if (!par) continue;
      const a = L.pos.get(par.key), b = L.pos.get(n.key);
      kit.dots(g, [[a.x, a.y], [b.x, b.y]], { gap: 11, cell: 3.6,
        rgb: n.palette.light, a: .55, u: kit.rv(n.key).p });
    }
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      // a star: one bright core ball + its dial
      kit.ball(g, q.x, q.y, 9 * s, n.palette.light, n.current ? .5 : .25);
      kit.vault(g, n, q.x, q.y, 25, t, { s });
    }
  },
});
