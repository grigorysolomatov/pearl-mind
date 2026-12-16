// 06 District grid: the city of vaults on the background's own ball grid
// (7 columns). Streets are rows of grid balls that light up as you go;
// Learn is the academy street, then three districts. Only lit streets
// and their blocks are drawn: the rest of the city is dark.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'off' });
let P = 56;
const COL = (n) => (n.branch < 0 ? 3 : [1, 3, 5][n.branch]);
const ROW = (n) => (n.branch < 0 ? -n.depth * 2 : -4 - (n.depth - 3) * 2);
kit.world({
  axis: 'y',
  layout(w) {
    P = w / 7;
    const pos = new Map();
    for (const n of kit.visible()) {
      pos.set(n.key, { x: (COL(n) + .5) * P, y: ROW(n) * P, r: P * .5 });
    }
    const top = Math.min(...[...pos.values()].map((p) => p.y));
    return { pos, box: [0, top - 80, w, 80] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible(), lit = new Map();
    const mark = (cx, cy, a, col) => {
      const k = cx + ',' + cy, o = lit.get(k);
      if (!o || o.a < a) lit.set(k, { a, col });
    };
    for (const n of V) {
      const par = kit.parentOf(n); if (!par) continue;
      const u = kit.rv(n.key).p;
      const c0 = COL(par), r0 = ROW(par), c1 = COL(n), r1 = ROW(n);
      const cells = [];
      for (let r = r0; r >= r0 - 1 && r > r1; r--) cells.push([c0, r]);
      const rm = r0 - 1;
      const dc = Math.sign(c1 - c0);
      for (let cc = c0; cc !== c1; cc += dc) cells.push([cc + dc, rm]);
      for (let r = rm - (c0 === c1 ? 0 : 1); r > r1; r--) cells.push([c1, r]);
      cells.forEach(([x, y], i) => {
        const on = Math.max(0, Math.min(1, u * (cells.length + 1) - i));
        mark(x, y, .75 * on, kit.hue((x + y) / 22 + t / 90000));
      });
    }
    // district blocks: dim grid balls near every vault
    for (const n of V) {
      const s = kit.rv(n.key).s;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        mark(COL(n) + dx, ROW(n) + dy, .2 * s, kit.hue((COL(n) + dx
          + ROW(n) + dy) / 22 + t / 90000));
      }
    }
    for (const [k, o] of lit) {
      const [x, y] = k.split(',').map(Number);
      if (x < 0 || x > 6) continue;
      kit.ball(g, (x + .5) * P, y * P, P * .3, o.col, o.a);
    }
    for (const n of V) {
      const q = L.pos.get(n.key), { s } = kit.rv(n.key);
      kit.vault(g, n, q.x, q.y, P * .42, t, { s });
    }
  },
});
