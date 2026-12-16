// Zigzag-trail engine for maps2 versions 11-20 (based on maps/01 Zigzag
// trail). Every visible vault is a card holding its start -> target
// preview (pre-rendered once by plan.js pairImage, only blitted per
// frame); a rainbow trail links the vaults in unlock order and stops at
// the frontier, where the unexplored dark begins.
//
//   zig(kit, {
//     axis: 'y'|'x',
//     card(n) -> { pair: {px, dir, gap, aw}, pad: [px, py], extraW?,
//                  extraH?, dx?, dy?, sealR?, radius? }
//     place(V, w, h, C) -> { at: Map key -> [x, y], trails: [{ key, pts,
//                  h0? }], box, front, frontDir?, focus? }
//                  C: Map key -> card size { w, h, ... }
//     trail: 'dots' | 'tube' | fn(g, tr, u, t)
//     frame(g, n, card, t, rv)   default: dotted rounded outline
//     floor(g, n, card, rv)      default: dark rounded rect
//     sealAt(card, n) -> [x, y]  default: top centre
//     zoom(n, card, cam, c) -> scale (draw only)
//     round: true  -> circular hotspot of r = card.w / 2
//     under / over (g, t, cam, L, c)
//   })
import { pairImage, drawPair, seal, tube, floor as darkFloor, onScreen }
  from './plan.js?v=maps2a';

// Rounded-rect outline starting and ending at the top centre, clockwise.
export function rrPts([x0, y0, x1, y1], r = 12, n = 5) {
  const cx = (x0 + x1) / 2, pts = [[cx, y0]];
  const corner = (ax, ay, a0) => {
    for (let k = 0; k <= n; k++) {
      const a = a0 + k / n * Math.PI / 2;
      pts.push([ax + r * Math.cos(a), ay + r * Math.sin(a)]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  pts.push([cx, y0]);
  return pts;
}
// Circle outline starting at the top, clockwise.
export function circlePts(x, y, R, n = 48) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const a = -Math.PI / 2 + k / n * Math.PI * 2;
    pts.push([x + R * Math.cos(a), y + R * Math.sin(a)]);
  }
  return pts;
}
// Cubic S curve from a to b; 'v' leaves and arrives vertically, 'h'
// horizontally.
export function curve(a, b, dir = 'v', n = 22) {
  const m = dir === 'v' ? [(a[1] + b[1]) / 2] : [(a[0] + b[0]) / 2];
  const c1 = dir === 'v' ? [a[0], m[0]] : [m[0], a[1]];
  const c2 = dir === 'v' ? [b[0], m[0]] : [m[0], b[1]];
  const out = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n, v = 1 - u;
    out.push([0, 1].map((i) => v * v * v * a[i] + 3 * v * v * u * c1[i]
      + 3 * v * u * u * c2[i] + u * u * u * b[i]));
  }
  return out;
}

const css = (rgb, a) => `rgba(${rgb.map((v) => Math.round(255 * Math.min(1, v)))
  .join()},${a})`;

// Rainbow neon tube: the polyline in short chunks, hue along its length.
export function rainbowTube(kit, g, pts, h0, dh, a = .55, u = 1, wd = 2.2) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) {
    L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0],
      pts[i][1] - pts[i - 1][1]));
  }
  const end = L[L.length - 1] * u;
  for (let i = 1; i < pts.length; i++) {
    if (L[i - 1] >= end) break;
    let b = pts[i];
    if (L[i] > end) {
      const f = (end - L[i - 1]) / (L[i] - L[i - 1] || 1);
      b = [pts[i - 1][0] + (b[0] - pts[i - 1][0]) * f,
        pts[i - 1][1] + (b[1] - pts[i - 1][1]) * f];
    }
    tube(g, [pts[i - 1], b], kit.hue(h0 + dh * L[i] / L[L.length - 1]), a,
      1, wd);
  }
}

export function zig(kit, o) {
  const size = (n) => {
    const c = o.card(n), P = pairImage(n, c.pair);
    const [px, py] = c.pad || [12, 14];
    return { ...c, P, w: P.w + 2 * px + (c.extraW || 0),
      h: P.h + 2 * py + (c.extraH || 0) };
  };
  const defFrame = (g, n, cd, t, { s }) => {
    const br = n.current ? .75 + .2 * Math.sin(t / 900) : .55;
    kit.dots(g, rrPts(cd.rect, cd.radius ?? 12), { gap: 9, cell: 2.8,
      rgb: n.palette.light, a: br, u: s });
  };
  const defFloor = (g, n, cd, { s, p }) =>
    darkFloor(g, cd.rect, .86 * Math.max(s, p * .5), cd.radius ?? 12);
  return kit.world({
    axis: o.axis || 'y',
    pad: o.pad || [0, 0, 150, 120],
    layout(w, h) {
      const V = kit.visible();
      const C = new Map(V.map((n) => [n.key, size(n)]));
      const P = o.place(V, w, h, C);
      const pos = new Map(), cards = new Map();
      for (const n of V) {
        const [x, y] = P.at.get(n.key), c = C.get(n.key);
        const rect = [x - c.w / 2, y - c.h / 2, x + c.w / 2, y + c.h / 2];
        cards.set(n.key, { ...c, x, y, rect });
        pos.set(n.key, o.round ? { x, y, r: c.w / 2 }
          : { x, y, r: Math.min(c.w, c.h) / 2, hw: c.w / 2, hh: c.h / 2 });
      }
      return { pos, box: P.box, focus: P.focus, P, cards };
    },
    draw(g, t, cam, L, c) {
      const P = L.P, V = kit.visible();
      o.under?.(g, t, cam, L, c);
      for (const tr of P.trails) {
        const u = kit.rv(tr.key).p;
        if (typeof o.trail === 'function') o.trail(g, tr, u, t);
        else if (o.trail === 'tube') {
          rainbowTube(kit, g, tr.pts, tr.h0 ?? 0, 1 / 14, .5, u, 2.2);
        } else {
          kit.dots(g, tr.pts, { gap: 14, cell: 5.2, u, a: .6,
            colorAt: (s) => kit.hue((tr.h0 ?? 0) + s / 14) });
        }
      }
      for (const n of V) {
        const cd = L.cards.get(n.key);
        const [x0, y0, x1, y1] = cd.rect;
        if (!onScreen(cam, c, y0 - 40, y1 + 40, x0 - 40, x1 + 40)) continue;
        const rv = kit.rv(n.key), { s } = rv;
        const z = o.zoom ? o.zoom(n, cd, cam, c) : 1;
        g.save();
        if (z !== 1) {
          g.translate(cd.x, cd.y); g.scale(z, z); g.translate(-cd.x, -cd.y);
        }
        (o.floor || defFloor)(g, n, cd, rv);
        (o.frame || defFrame)(g, n, cd, t, rv);
        drawPair(g, n, cd.x + (cd.dx || 0), cd.y + (cd.dy || 0), cd.pair,
          s * (n.current ? 1 : (o.clearedA ?? .8)), .85 + .15 * s);
        const [sx, sy] = o.sealAt ? o.sealAt(cd, n) : [cd.x, y0];
        seal(kit, g, n, sx, sy, cd.sealR ?? 13, t, s);
        o.deco?.(g, n, cd, t, rv);
        g.restore();
      }
      o.over?.(g, t, cam, L, c);
      kit.voidBeyond(g, o.axis || 'y', P.front, P.frontDir ?? -1, cam, c,
        o.soft || 180);
    },
  });
}
export { css };

// Pack cards in unlock order along the scroll axis: card i sits one
// `step` beyond card i-1, pushed further until it clears every earlier
// card it overlaps across the axis (gap). axis 'y' grows upward (y < 0),
// axis 'x' grows to the right. across(n, i) gives the cross-axis centre.
export function stack(V, C, across, { axis = 'y', gap = 22, step = 60 } = {}) {
  const at = new Map(), placed = [];
  V.forEach((n, i) => {
    const c = C.get(n.key), u = across(n, i, c);
    const along = (q) => (axis === 'y' ? q.h : q.w);
    const wide = (q) => (axis === 'y' ? q.w : q.h);
    let v = i ? placed[i - 1].v + (axis === 'y' ? -step : step) : 0;
    for (const p of placed) {
      if (Math.abs(u - p.u) >= (wide(c) + wide(p.c)) / 2 + gap) continue;
      const need = (along(c) + along(p.c)) / 2 + gap;
      v = axis === 'y' ? Math.min(v, p.v - need) : Math.max(v, p.v + need);
    }
    placed.push({ u, v, c });
    at.set(n.key, axis === 'y' ? [u, v] : [v, u]);
  });
  return at;
}
// Trails in unlock order (vault seq-1 -> seq), each revealed with its
// destination vault, running edge to edge so no card hides them.
// by: 'seq' or 'parent'. C (card sizes) enables edge anchoring.
export function chain(V, at, { dir = 'v', by = 'seq', shape = curve, C = null,
  round = false } = {}) {
  const out = [];
  for (const n of V) {
    const from = by === 'parent' ? V.find((v) => v.key === n.parent)
      : V[n.seq - 1];
    if (!from) continue;
    let a = at.get(from.key), b = at.get(n.key), d = dir;
    if (C) {
      const ca = C.get(from.key), cb = C.get(n.key);
      if (round) {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        a = [a[0] + dx / l * ca.w / 2, a[1] + dy / l * ca.w / 2];
        b = [b[0] - dx / l * cb.w / 2, b[1] - dy / l * cb.w / 2];
      } else {
        const sy = Math.sign(b[1] - a[1]) || -1, sx = Math.sign(b[0] - a[0]) || 1;
        const vgap = Math.abs(b[1] - a[1]) - (ca.h + cb.h) / 2;
        const hgap = Math.abs(b[0] - a[0]) - (ca.w + cb.w) / 2;
        if (vgap >= 14 && (dir === 'v' || hgap < 14)) {
          d = 'v';
          a = [a[0], a[1] + sy * ca.h / 2]; b = [b[0], b[1] - sy * cb.h / 2];
        } else {
          d = 'h';
          a = [a[0] + sx * ca.w / 2, a[1]]; b = [b[0] - sx * cb.w / 2, b[1]];
        }
      }
    }
    out.push({ key: n.key, pts: shape(a, b, d), h0: (n.seq - 1) / 14 });
  }
  return out;
}
// World extent of the placed cards (+ margins) and the frontier edge.
export function extent(V, at, C, axis = 'y', w = 0, h = 0) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const n of V) {
    const [x, y] = at.get(n.key), c = C.get(n.key);
    x0 = Math.min(x0, x - c.w / 2); x1 = Math.max(x1, x + c.w / 2);
    y0 = Math.min(y0, y - c.h / 2); y1 = Math.max(y1, y + c.h / 2);
  }
  if (axis === 'y') {
    return { box: [0, y0 - 90, w, y1 + 50], front: y0 - 40, frontDir: -1 };
  }
  return { box: [x0 - 50, 0, x1 + 90, h], front: x1 + 40, frontDir: 1 };
}
