// 01 Zigzag trail: a Duolingo-style climb. Vaults zigzag up a dotted
// rainbow trail; the trail stops at the frontier and the top fades into
// the unexplored dark. Vertical scroll.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const STEP = 112, AMP = [0, .7, 1, .7, 0, -.7, -1, -.7];
kit.world({
  axis: 'y',
  layout(w) {
    const pos = new Map(), A = Math.min(110, w * .28);
    for (const n of kit.visible()) {
      pos.set(n.key, { x: w / 2 + AMP[n.seq % 8] * A, y: -n.seq * STEP, r: 36 });
    }
    const top = -(kit.visible().length - 1) * STEP;
    return { pos, box: [0, top - 60, w, 60] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible();
    for (const n of V) {
      if (!n.seq) continue;
      const a = L.pos.get(V[n.seq - 1].key), b = L.pos.get(n.key);
      const { p } = kit.rv(n.key);
      kit.dots(g, [[a.x, a.y], [b.x, b.y]], { gap: 15, cell: 6, u: p,
        colorAt: (u) => kit.hue((n.seq - 1 + u) / 14), a: .65 });
    }
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      kit.vault(g, n, q.x, q.y, 34, t, { s });
    }
    const top = Math.min(...V.map((n) => L.pos.get(n.key).y));
    kit.voidBeyond(g, 'y', top - 50, -1, cam, c, 170);
  },
});
