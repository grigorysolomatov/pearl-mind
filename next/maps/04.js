// 04 Tower floors: one tall vault building. Each vault is a floor, its
// slab a row of neon balls; cleared floors are lit, the open floor glows
// on top, above it only the dark. Scroll up.
import { mapKit } from './lib/kit.js?v=maps1';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const STEP = 96;
kit.world({
  axis: 'y',
  layout(w) {
    const pos = new Map();
    for (const n of kit.visible()) {
      pos.set(n.key, { x: w * (n.seq % 2 ? .66 : .34), y: -n.seq * STEP - 40,
        r: 30 });
    }
    const top = -(kit.visible().length) * STEP;
    return { pos, box: [0, top - 40, w, 60] };
  },
  draw(g, t, cam, L, c) {
    const V = kit.visible(), w = c.w, cell = w / 9;
    for (const n of V) {
      const y = -n.seq * STEP, { p, s } = kit.rv(n.key);
      const col = kit.hue(n.seq / 18);
      // floor slab: 9 balls, lit from the centre outward on reveal
      for (let k = 0; k < 9; k++) {
        const d = Math.abs(k - 4) / 4;
        const on = Math.max(0, Math.min(1, (p * 1.3 - d) * 3));
        kit.ball(g, cell * (k + .5), y, cell * .32, col,
          (n.current ? .9 : .55) * on);
      }
      // wall balls at both ends between floors
      for (const x of [cell * .5, w - cell * .5]) {
        kit.ball(g, x, y - STEP / 2, cell * .22, col, .35 * p);
      }
      const q = L.pos.get(n.key);
      kit.vault(g, n, q.x, q.y, 28, t, { s });
    }
    const top = -(V.length - 1) * STEP - STEP;
    kit.voidBeyond(g, 'y', top + 20, -1, cam, c, 200);
  },
});
