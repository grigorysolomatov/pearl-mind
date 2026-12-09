// Space ripple (Grigory 12-09): each twist sends out one ring that
// gently pushes everything outward as it passes (pearls, dots, text,
// the wheel), then fades. No colour, only motion; warpfx.js turns it
// into a bending of the whole page. offset(x, y) is the
// push at a point now, in CSS px.

const SPEED = 520;  // ring speed, px per second
const WIDTH = 46;   // ring thickness, px
const AMP = 6;      // largest push, px (gentle)
const LIFE = 1.5;   // seconds until a ring has faded out

let rings = [];
export const warp = {
  add(x, y) { rings.push({ x, y, t0: performance.now() / 1000 }); },
  clear() { rings = []; },
  live(now = performance.now()) {
    const t = now / 1000;
    rings = rings.filter((r) => t - r.t0 < LIFE);
    return rings.length > 0;
  },
  offset(x, y, now = performance.now()) {
    const t = now / 1000; let dx = 0; let dy = 0;
    for (const r of rings) {
      const a = t - r.t0; if (a < 0 || a >= LIFE) continue;
      const vx = x - r.x; const vy = y - r.y;
      const d = Math.hypot(vx, vy) || 1;
      const u = (d - a * SPEED) / WIDTH;
      const env = (1 - a / LIFE) ** 2;
      // one smooth bump: out at the front, slight pull back behind it
      const w = AMP * env * Math.exp(-u * u) * (u + 0.6);
      dx += (vx / d) * w; dy += (vy / d) * w;
    }
    return [dx, dy];
  },
};
