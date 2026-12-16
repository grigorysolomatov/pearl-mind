// Floor-plan engine for maps2 versions 01-10 (based on maps/07 'Floor
// plan'). A version supplies only geometry and style:
//
//   rooms(kit, {
//     axis: 'y' | 'x',
//     place(V, w, h) -> { rooms: Map key -> Room, halls: [[x, y]...][],
//                         box: [x0, y0, x1, y1], front: number }
//       Room = { rect: [x0,y0,x1,y1], door, at?, gap?, pair: {x, y, px,
//                dir, gap?, aw?}, seal?: {x, y, R}, stub?: [[x,y],...] }
//       front = coordinate of the frontier along axis (map ends there)
//     style: { wall: 'dots'|'tube', wallRgb(node)|null, hallRgb, hall:
//              'dots'|'tube'|'double', floor: alpha, grid: bool,
//              bolts: bool, cur: extra draw for the open room }
//     under(g, t, cam, L, c), over(g, t, cam, L, c)   optional extras
//     room(g, node, Room, t, {p, s}, c)   extra per-room drawing
//     zoom(node, Room, cam, c) -> scale of that room around its centre
//   })
//
// Reveal of a new vault (kit.rv): p draws the corridor stub and the walls
// out of the doorway, s fades and grows the preview and the seal.
import { drawPair, wall, tube, bolts, seal, onScreen, floor, grid, partial }
  from './plan.js?v=maps2a';

export function rooms(kit, o) {
  const st = { wall: 'dots', hall: 'dots', hallRgb: [.35, .9, 1], floor: .8,
    grid: false, bolts: false, ...o.style };
  return kit.world({
    axis: o.axis || 'y',
    pad: o.pad || [0, 0, 150, 120],
    layout(w, h) {
      const P = o.place(kit.visible(), w, h);
      const pos = new Map();
      for (const [k, R] of P.rooms) {
        const [x0, y0, x1, y1] = R.rect;
        pos.set(k, { x: (x0 + x1) / 2, y: (y0 + y1) / 2,
          r: Math.min(x1 - x0, y1 - y0) / 2, hw: (x1 - x0) / 2,
          hh: (y1 - y0) / 2 });
      }
      return { pos, box: P.box, P, focus: P.focus };
    },
    draw(g, t, cam, L, c) {
      const P = L.P, V = kit.visible();
      if (st.grid) grid(g, cam, c, 24, st.gridRgb || [.3, .7, 1], st.gridA ?? .14);
      o.under?.(g, t, cam, L, c);
      // halls: drawn fully, the newest stretch grows with its reveal
      const last = V[V.length - 1];
      const hp = last ? kit.rv(last.key).p : 1;
      for (const hl of P.halls || []) {
        // hl.key: grows with that vault's own reveal (wing corridors)
        const pts = hl.key ? partial(hl.pts, kit.rv(hl.key).p)
          : hl.grow ? partial(hl.pts, hl.base + (1 - hl.base) * hp) : hl.pts;
        drawHall(kit, g, pts, st, hl);
      }
      for (const n of V) {
        const R = P.rooms.get(n.key);
        if (!R) continue;
        const [x0, y0, x1, y1] = R.rect;
        if (!onScreen(cam, c, y0 - 40, y1 + 40, x0 - 40, x1 + 40)) continue;
        const { p, s } = kit.rv(n.key);
        const z = o.zoom ? o.zoom(n, R, cam, c) : 1;
        g.save();
        if (z !== 1) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
          g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy); }
        const col = st.wallRgb ? st.wallRgb(n) : n.palette.light;
        if (st.floor && s > 0) floor(g, R.rect, st.floor * Math.max(s, p * .6),
          st.radius ?? 8);
        if (R.stub) {
          if (st.hall === 'tube') tube(g, R.stub, st.hallRgb, .5, p, 1.6);
          else kit.dots(g, R.stub, { gap: 9, cell: 2.4, rgb: st.hallRgb,
            a: .4, u: p });
        }
        const wa = n.current ? (.7 + .2 * Math.sin(t / 900)) : .55;
        wall(kit, g, R.rect, { door: R.door, at: R.at ?? .5, gap: R.gap ?? 26,
          rgb: col, a: wa * (st.wallA ?? 1), u: p, style: st.wall,
          wd: st.wd ?? 2, cell: st.cell ?? 2.8, step: st.step ?? 10 });
        if (st.bolts) bolts(kit, g, R.rect, col, .7 * s, 3.4);
        o.room?.(g, n, R, t, { p, s }, c);
        const pr = R.pair;
        drawPair(g, n, pr.x, pr.y, pr, s * (n.current ? 1 : (st.clearedA ?? .78)),
          .85 + .15 * s);
        if (R.seal) seal(kit, g, n, R.seal.x, R.seal.y, R.seal.R, t, s);
        if (n.current && st.cur) st.cur(g, n, R, t, s);
        g.restore();
      }
      o.over?.(g, t, cam, L, c);
      const ax = o.axis || 'y';
      kit.voidBeyond(g, ax, P.front, -1 * (o.frontDir || 1), cam, c,
        o.soft || 190);
    },
  });
}
function drawHall(kit, g, pts, st, hl) {
  const rgb = hl.rgb || st.hallRgb;
  if (st.hall === 'tube') { tube(g, pts, rgb, .55, 1, 2); return; }
  if (st.hall === 'double') {
    const off = hl.wd || 20;
    for (const sx of [-1, 1]) {
      const q = offset(pts, sx * off);
      kit.dots(g, q, { gap: 9, cell: 2.6, rgb, a: .5 });
    }
    return;
  }
  kit.dots(g, pts, { gap: 13, cell: 4.4, rgb, a: .55, colorAt: hl.colorAt });
}
// parallel polyline (simple miter-free offset of each segment's normal)
function offset(pts, d) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    out.push([pts[i][0] - dy / l * d, pts[i][1] + dx / l * d]);
  }
  return out;
}

const lenOf = (pts) => pts.slice(1).reduce((L, q, i) =>
  L + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
// Hall whose last stretch (beyond prevLen) grows in with the newest
// vault's reveal. pts: full polyline; prevLen: length already explored.
export function hall(pts, prevLen, extra = {}) {
  const L = lenOf(pts) || 1;
  return { pts, grow: true, base: Math.min(1, prevLen / L), ...extra };
}
export { lenOf };
// Menu neons (pink, cyan, amber) for walls that are not level-coloured.
export const NEON = [[1, .3, .85], [.35, .9, 1], [1, .72, .25]];
