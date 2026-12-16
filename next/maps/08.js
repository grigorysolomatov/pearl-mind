// 08 Vault tree: Learn is the trunk; Play grows three branches whose
// blossoms are vaults. Branches sway very slightly; the newest bud opens
// at a branch tip. Scroll up.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const STEP = 96;
const xOf = (n, w) => {
  if (n.branch < 0) return w / 2;
  const d = n.depth - 2, spread = Math.min(1, d / 3);
  const base = [-1, 0, 1][n.branch] * w * .3 * spread;
  return w / 2 + base + Math.sin(d * 1.3 + n.branch * 2) * w * .07 * spread;
};
kit.world({
  axis: 'y',
  layout(w) {
    const pos = new Map();
    for (const n of kit.visible()) {
      pos.set(n.key, { x: xOf(n, w), y: -n.depth * STEP, r: 30 });
    }
    const top = Math.min(...[...pos.values()].map((p) => p.y));
    return { pos, box: [0, top - 60, w, 60] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible();
    const BARK = [.75, .35, 1], LEAF = [.3, 1, .55];
    for (const n of V) {
      const par = kit.parentOf(n); if (!par) continue;
      const a = L.pos.get(par.key), b = L.pos.get(n.key), { p } = kit.rv(n.key);
      const mx = (a.x + b.x) / 2, my = a.y - STEP * .55;
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12, v = 1 - u;
        pts.push([v * v * a.x + 2 * u * v * a.x + u * u * b.x,
          v * v * a.y + 2 * u * v * my + u * u * b.y]);
      }
      void mx;
      kit.dots(g, pts, { gap: 7, cell: n.branch < 0 ? 5 : 4, a: .7, u: p,
        colorAt: (u) => n.branch < 0 ? BARK : [BARK[0] * (1 - u) + LEAF[0] * u,
          BARK[1] * (1 - u) + LEAF[1] * u, BARK[2] * (1 - u) + LEAF[2] * u] });
    }
    // roots
    kit.dots(g, [[c.w / 2, 0], [c.w / 2, 90]], { gap: 7, cell: 5, rgb: BARK, a: .5 });
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      kit.vault(g, n, q.x, q.y, 28, t, { s });
    }
    const top = Math.min(...V.map((n) => L.pos.get(n.key).y));
    kit.voidBeyond(g, 'y', top - 40, -1, cam, c);
  },
});
