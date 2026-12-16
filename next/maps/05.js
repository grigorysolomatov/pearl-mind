// 05 Turning dial: no scrolling. All vaults sit on the rings of one big
// safe dial: Learn on the inner rings, Play on three spokes. The
// outermost ring is the frontier; the dial turns very slowly. Rings
// tighten as more vaults appear, so it always fits one screen.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
let geo = { R: 1, k: 1 };
kit.world({
  axis: null,
  layout(w, h) {
    const V = kit.visible(), maxD = Math.max(...V.map((n) => n.depth));
    const R = Math.min(w * .46, (h - 330) / 2);
    const k = (R - 30) / Math.max(maxD, 3);
    geo = { R, k, maxD };
    const pos = new Map();
    for (const n of V) pos.set(n.key, { ...polar(n, 0), r: Math.max(14, k * .42) });
    return { pos, focus: [0, 20] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible(), rot = Math.sin(t / 14000) * .12;
    const { k, maxD } = geo;
    // dotted rings up to the frontier
    for (let d = 1; d <= maxD; d++) {
      const R = 30 + d * k, n = Math.round(R * 2 * Math.PI / 13);
      kit.ring(g, 0, 0, R, n, 2.6, (j) => kit.hue(j / n + d * .03), .35,
        rot * (d % 2 ? 1 : -1));
    }
    kit.voidRadial(g, 0, 0, 30 + maxD * k + 22, cam, c, 120);
    for (const n of V) {
      const q = polar(n, rot), { s } = kit.rv(n.key);
      const pos = L.pos.get(n.key); pos.x = q.x; pos.y = q.y;
      kit.vault(g, n, q.x, q.y, Math.max(13, k * .4), t, { s,
        thumb: k * .4 > 18 });
    }
    // hotspots follow the slow turn
    for (const b of document.querySelectorAll('[data-vault]')) {
      const p = L.pos.get(b.dataset.vault); if (!p) continue;
      const r = parseFloat(b.style.width) / 2;
      b.style.left = p.x - r + 'px'; b.style.top = p.y - r + 'px';
    }
  },
});
function polar(n, rot) {
  const { k } = geo;
  const r = 30 + n.depth * k;
  let a;
  if (n.branch < 0) a = -Math.PI / 2 + (n.i - 1) * .35;
  else a = -Math.PI / 2 + (n.branch - 1) * 2.0944 + (n.depth - 3) * .22;
  if (n.depth === 0) return { x: 0, y: 0 };
  return { x: r * Math.cos(a + rot), y: r * Math.sin(a + rot) };
}
