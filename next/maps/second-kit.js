// Shared geometry for the second map set. Only visible vaults enter here.
import { mapKit } from './lib/kit.js?v=maps1';

export const TAU = Math.PI * 2;
export function arc(x, y, rx, ry, a = 0, b = TAU, steps = 48) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = a + (b - a) * i / steps;
    return [x + Math.cos(t) * rx, y + Math.sin(t) * ry];
  });
}
export function tube(g, pts, rgb, alpha = 1, width = 3) {
  if (pts.length < 2 || alpha <= 0) return;
  g.save();
  g.lineCap = g.lineJoin = 'round';
  const color = rgb.map(x => Math.round(x * 255)).join(',');
  for (const [scale, gain] of [[4, .04], [2, .12], [1, .8]]) {
    g.strokeStyle = `rgba(${color},${alpha * gain})`;
    g.lineWidth = width * scale;
    g.beginPath();
    pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.stroke();
  }
  g.restore();
}
export async function scene({ axis = 'y', place, paint, links }) {
  const kit = await mapKit({ title: 'Vaults', bg: 'off' });
  kit.world({
    axis,
    pad: axis === 'x' ? [120, 120, 0, 0] : [30, 30, 170, 150],
    layout(w, h) {
      const V = kit.visible();
      const pos = new Map(V.map(n => [n.key, {
        ...place(n, w, h, V), r: 35,
      }]));
      const P = [...pos.values()];
      const box = [Math.min(...P.map(p => p.x)) - 85,
        Math.min(...P.map(p => p.y)) - 85,
        Math.max(...P.map(p => p.x)) + 85,
        Math.max(...P.map(p => p.y)) + 85];
      if (axis === 'y') { box[0] = 0; box[2] = w; }
      return { pos, box };
    },
    draw(g, t, cam, L, c) {
      const V = kit.visible();
      for (const n of V) {
        const q = L.pos.get(n.key), phase = kit.rv(n.key);
        const parent = kit.parentOf(n);
        const a = parent && L.pos.get(parent.key);
        if (a && links) links({ g, kit, n, q, a, phase, L, c });
      }
      for (const n of V) {
        const q = L.pos.get(n.key);
        if (q.x < cam.x - 190 || q.x > cam.x + c.w + 190 ||
            q.y < cam.y - 190 || q.y > cam.y + c.h + 190) continue;
        const phase = kit.rv(n.key);
        paint({ g, kit, n, q, phase, L, c, t });
        kit.vault(g, n, q.x, q.y, 29, t, { s: phase.s });
      }
    },
  });
}
