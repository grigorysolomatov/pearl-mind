// 09 Spiral descent: the vaults wind outward from the centre along a
// spiral staircase of balls. The open vault sits at the spiral's end,
// beyond it the void. Pan when the spiral outgrows the screen.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const A = 34, B = 24, ARC = 84;
// arc-length parametrised Archimedean spiral r = A + B*theta
const spot = (sq) => {
  let th = 0, s = 0;
  while (s < sq * ARC) { const r = A + B * th; th += 2 / r; s += 2; }
  const r = A + B * th;
  return { x: r * Math.cos(th - Math.PI / 2), y: r * Math.sin(th - Math.PI / 2), th };
};
kit.world({
  axis: 'xy', pad: [60, 60, 190, 140],
  layout() {
    const pos = new Map();
    for (const n of kit.visible()) pos.set(n.key, { ...spot(n.seq), r: 28 });
    const P = [...pos.values()];
    return { pos, box: [Math.min(...P.map((p) => p.x)) - 40,
      Math.min(...P.map((p) => p.y)) - 40, Math.max(...P.map((p) => p.x)) + 40,
      Math.max(...P.map((p) => p.y)) + 40] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible(), last = V[V.length - 1];
    const end = L.pos.get(last.key).th, { p } = kit.rv(last.key);
    const prev = V.length > 1 ? L.pos.get(V[V.length - 2].key).th : 0;
    const stop = prev + (end - prev) * p;
    const pts = [];
    for (let th = 0; th <= stop; th += .08) {
      const r = A + B * th;
      pts.push([r * Math.cos(th - Math.PI / 2), r * Math.sin(th - Math.PI / 2)]);
    }
    if (pts.length > 1) {
      kit.dots(g, pts, { gap: 10, cell: 3.6, a: .65,
        colorAt: (u) => kit.hue(u * stop / 9 + .8) });
    }
    const R = A + B * end;
    kit.voidRadial(g, 0, 0, R + 30, cam, c, 160);
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      kit.vault(g, n, q.x, q.y, 26, t, { s });
    }
  },
});
