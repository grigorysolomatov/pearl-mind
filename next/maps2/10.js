// 10 Three wings: Learn rooms along the entrance hall, then the three
// Play chains as three parallel wings. Each wing ends at its own open
// vault; nothing beyond the frontier is drawn.
import { mapKit } from './lib/kit.js?v=maps2a';
import { rooms, hall, NEON } from './lib/rooms.js?v=maps2a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
const PX = 74, LSTEP = 128, WSTEP = 238, RH = 222;
rooms(kit, {
  style: { hall: 'dots', hallRgb: [.35, .9, 1], radius: 10 },
  place(V, w) {
    const R = new Map(), halls = [];
    const learn = V.filter((n) => n.branch < 0);
    const cw = (w - 16) / 3, colX = (b) => 8 + cw * (b + .5);
    learn.forEach((n, i) => {
      const y = -i * LSTEP, x0 = 50, x1 = w - 12, cx = (x0 + x1) / 2;
      R.set(n.key, { rect: [x0, y - 50, x1, y + 50], door: 'left',
        gap: 22, pair: { x: cx, y, px: PX },
        seal: { x: x1, y, R: 12 }, stub: [[24, y], [x0, y]] });
    });
    const ltop = -(learn.length - 1) * LSTEP;
    halls.push({ pts: [[24, 80], [24, ltop - 70]], rgb: [.35, .9, 1] });
    const base = ltop - 70;
    let front = ltop - 60;
    halls.push({ pts: [[24, base], [colX(2), base]], rgb: [.35, .9, 1] });
    for (let b = 0; b < 3; b++) {
      const wing = V.filter((n) => n.branch === b);
      if (!wing.length) continue;
      const x = colX(b);
      wing.forEach((n, k) => {
        const y = base - 30 - RH / 2 - k * WSTEP;
        R.set(n.key, { rect: [x - cw / 2 + 6, y - RH / 2, x + cw / 2 - 6,
          y + RH / 2], door: 'bottom', gap: 20,
          pair: { x, y: y - 6, px: PX, dir: 'v', gap: 7, aw: 22 },
          seal: { x, y: y - RH / 2, R: 12 } });
        front = Math.min(front, y - RH / 2 - 30);
      });
      // wing corridor: short stairs between rooms of one wing
      for (let k = 1; k < wing.length; k++) {
        const y = base - 30 - (k - 1) * WSTEP - RH;
        const n = wing[k];
        halls.push({ pts: [[x, y], [x, y - (WSTEP - RH)]], key: n.key,
          rgb: n.palette.light });
      }
    }
    return { rooms: R, halls, box: [0, front - 20, w, 80], front };
  },
});
