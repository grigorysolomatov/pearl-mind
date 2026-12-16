// 02 Subway lines: Learn is one trunk line; after it three coloured
// lines branch off (Play's three unlock chains). Vault stations sit on
// the lines; every line ends at its open station, beyond is dark.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const STEP = 104;
const LINE = [[1, .32, .78], [.2, .95, 1], [1, .75, .2], [.55, 1, .35]];
kit.world({
  axis: 'y',
  layout(w) {
    const pos = new Map(), X = [w * .5, w * .2, w * .5, w * .8];
    for (const n of kit.visible()) {
      const x = n.branch < 0 ? X[0] : X[n.branch + 1];
      pos.set(n.key, { x, y: -n.depth * STEP, r: 30 });
    }
    const top = Math.min(...[...pos.values()].map((p) => p.y));
    return { pos, box: [0, top - 60, w, 60] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible();
    for (const n of V) {
      const par = kit.parentOf(n); if (!par) continue;
      const a = L.pos.get(par.key), b = L.pos.get(n.key);
      const pts = a.x === b.x ? [[a.x, a.y], [b.x, b.y]]
        : [[a.x, a.y], [a.x, a.y - STEP * .25], [b.x, a.y - STEP * .62],
          [b.x, b.y]];
      kit.dots(g, pts, { gap: 8, cell: 4.6, rgb: LINE[n.branch + 1], a: .8,
        u: kit.rv(n.key).p });
    }
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      kit.vault(g, n, q.x, q.y, 28, t, { s });
    }
    const top = Math.min(...V.map((n) => L.pos.get(n.key).y));
    kit.voidBeyond(g, 'y', top - 40, -1, cam, c);
  },
});
